"use strict";

  function getBioCarbParams() {
    const mode = document.getElementById("bioCarbMode").value;
    const tempC = Math.max(15, Math.min(55, parseFloat(document.getElementById("bioCarbTempNum").value) || 30));
    const ph = Math.max(2.0, Math.min(10.0, parseFloat(document.getElementById("bioCarbPhNum").value) || 5.0));
    const showArrh = Boolean(document.getElementById("bioCarbShowArrh").checked);
    const R = 8.3144626;
    const tk = tempC + 273.15;

    function rateAt(tempValC) {
      const tKVal = tempValC + 273.15;
      if (mode === "mutarotation") {
        const ea = 71200;
        const phCat = 1 + 1.8 * Math.pow(10, (4.5 - ph) * 0.45) + 3.2 * Math.pow(10, (ph - 7.5) * 0.55);
        return 0.024 * phCat * Math.exp((-ea / R) * (1 / tKVal - 1 / 298.15));
      }
      const sub = document.getElementById("bioCarbSubstrate").value;
      const dose = Math.max(0.5, parseFloat(document.getElementById("bioCarbEnzDose").value) || 2.0);
      const ea = sub === "sucrose" ? 48500 : 54000;
      const optPh = sub === "sucrose" ? 4.8 : 6.8;
      const phFactor = Math.exp(-Math.pow((ph - optPh) / 1.85, 2));
      const baseK = (sub === "sucrose" ? 0.065 : 0.048) * (dose / 2.0) * phFactor;
      return baseK * Math.exp((-ea / R) * (1 / tKVal - 1 / 298.15));
    }

    const temps = [20, 25, 30, 35, 40];
    const pts = temps.map(function(tc) {
      const kv = rateAt(tc);
      return { tc: tc, invT: 1000 / (tc + 273.15), lnK: Math.log(kv), k: kv };
    });
    let sx = 0, sy = 0, sxy = 0, sx2 = 0;
    pts.forEach(function(p) { sx += p.invT; sy += p.lnK; sxy += p.invT * p.lnK; sx2 += p.invT * p.invT; });
    const n = pts.length;
    const slope = (n * sxy - sx * sy) / (n * sx2 - sx * sx);
    const intercept = (sy - slope * sx) / n;
    const eaExtractedKj = (-slope * 1000 * R) / 1000;
    const kCur = rateAt(tempC);

    return {
      mode: mode, tempC: tempC, tk: tk, ph: ph, showArrh: showArrh,
      kCur: kCur, tHalf: Math.LN2 / kCur, arrhPts: pts,
      slope: slope, intercept: intercept, eaKj: eaExtractedKj
    };
  }

  const BIO_COUPLED_RXNS = {
    hk:       { name: "Glucose + Pᵢ → G6P", dg0: 13.8,  coupledName: "Hexokinase (+ATP)" },
    pep:      { name: "PEP → Pyruvate + Pᵢ", dg0: -61.9, coupledName: "Pyruvate Kinase (ATP Synth.)" },
    gln:      { name: "Glu + NH₄⁺ → Gln",   dg0: 14.2,  coupledName: "Glutamine Synthetase" },
    atp_only: { name: "ATP + H₂O → ADP + Pᵢ", dg0: 0.0, coupledName: "ATP Hydrolysis Only" }
  };

  function computeBioAtpDg0(ph, pmg) {
    const RkJ = 8.3144626e-3, T = 298.15;
    function poly(pk, kMg, kMgH) {
      return 1 + Math.pow(10, pk - ph) + Math.pow(10, kMg - pmg) + Math.pow(10, pk - ph + kMgH - pmg);
    }
    function term(p, pm) {
      return Math.log(poly(6.38, 3.17, 1.56) * poly(6.75, 1.65, 0.0) / poly(6.48, 4.06, 2.13));
    }
    const lnRatio = Math.log(poly(6.38, 3.17, 1.56) * poly(6.75, 1.65, 0.0) / poly(6.48, 4.06, 2.13));
    const lnRef = Math.log(
      (1 + Math.pow(10, 6.38 - 7) + Math.pow(10, 3.17 - 3) + Math.pow(10, 6.38 - 7 + 1.56 - 3)) *
      (1 + Math.pow(10, 6.75 - 7) + Math.pow(10, 1.65 - 3) + Math.pow(10, 6.75 - 7 - 3)) /
      (1 + Math.pow(10, 6.48 - 7) + Math.pow(10, 4.06 - 3) + Math.pow(10, 6.48 - 7 + 2.13 - 3))
    );
    return -30.50 - RkJ * T * (lnRatio - lnRef) - RkJ * T * Math.LN10 * (ph - 7.0);
  }

  function computeBioenergeticsState() {
    const mode = document.getElementById("bioBeMode")?.value || "coupled";
    const ph = Math.max(5.5, Math.min(8.5, parseFloat(document.getElementById("bioBePhNum")?.value) || 7.0));
    const pmg = Math.max(1.0, Math.min(5.0, parseFloat(document.getElementById("bioBePmgNum")?.value) || 3.0));
    const ratioLog = Math.max(-2.0, Math.min(4.0, parseFloat(document.getElementById("bioBeRatioNum")?.value) || 2.5));
    const rxnKey = document.getElementById("bioBeReaction")?.value || "hk";
    const coupledView = document.getElementById("bioBeCoupledView")?.value || "q";
    const rxn = BIO_COUPLED_RXNS[rxnKey] || BIO_COUPLED_RXNS.hk;

    const dg0Atp = computeBioAtpDg0(ph, pmg);
    const RTln10 = 8.3144626e-3 * 298.15 * Math.LN10;
    const dgAtp = dg0Atp - RTln10 * ratioLog;
    // PEP makes ATP (+30.5 reversal), uphill reactions consume ATP (-30.5)
    const isAtpSynth = rxnKey === "pep";
    const dgUncoupled = rxn.dg0;
    const dgNet = rxnKey === "atp_only" ? dgAtp : (isAtpSynth ? (dgUncoupled - dgAtp) : (dgUncoupled + dgAtp));

    const donor = document.getElementById("bioBeDonor")?.value || "nadh";
    const agent = document.getElementById("bioBeAgent")?.value || "none";
    const dPsiRaw = Math.max(0, Math.min(220, parseFloat(document.getElementById("bioBeDpsiNum")?.value) || 160));
    const dPhRaw = Math.max(0, Math.min(1.5, parseFloat(document.getElementById("bioBeDphNum")?.value) || 0.8));

    const blockedCI = agent === "rotenone";
    const blockedCIII = agent === "antimycin";
    const blockedCIV = agent === "cyanide";
    const uncoupled = agent === "dnp";
    const oligomycin = agent === "oligomycin";
    const etcBlocked = (donor === "nadh" && blockedCI) || blockedCIII || blockedCIV;

    const effPsi = uncoupled ? dPsiRaw * 0.18 : (etcBlocked ? dPsiRaw * 0.35 : dPsiRaw);
    const effDph = uncoupled ? dPhRaw * 0.10 : (etcBlocked ? dPhRaw * 0.25 : dPhRaw);
    const pmfMv = effPsi + 59.16 * effDph;
    const dgProtonKj = -(96.485 * pmfMv) / 1000;

    const baseH = donor === "nadh" ? 10 : 6;
    const activeH = blockedCIV ? 0 : (blockedCIII ? (donor === "nadh" ? 4 : 0) : (blockedCI && donor === "nadh" ? 0 : baseH));
    const poRatio = (uncoupled || oligomycin || etcBlocked) ? 0 : (activeH / 4.0) * Math.min(1.1, pmfMv / 180);
    const o2Rate = (etcBlocked || oligomycin) ? 0.08 : (uncoupled ? 2.4 : 1.0);

    const eDonor = donor === "nadh" ? -0.320 : 0.020;
    const dE = 0.815 - eDonor;
    const dgRedox = -(2 * 96.485 * dE) / 1000;

    return {
      mode: mode, ph: ph, pmg: pmg, ratioLog: ratioLog, rxnKey: rxnKey, rxn: rxn, coupledView: coupledView,
      dg0Atp: dg0Atp, dgAtp: dgAtp, dgUncoupled: dgUncoupled, dgNet: dgNet, isAtpSynth: isAtpSynth,
      donor: donor, agent: agent, effPsi: effPsi, effDph: effDph, pmfMv: pmfMv, dgProtonKj: dgProtonKj,
      activeH: activeH, poRatio: poRatio, o2Rate: o2Rate, dE: dE, dgRedox: dgRedox,
      etcBlocked: etcBlocked, uncoupled: uncoupled, oligomycin: oligomycin
    };
  }

  function renderBiomoleculesLab(ctx, W, H, textColor, gridColor) {
    const sub = vlabState.bioSub || "carbs";
    const out = document.getElementById("bioReadout");
    const linkBtn = document.getElementById("bioContextLinkerBtn");
    const conceptTitle = document.getElementById("labConceptTitle");
    const conceptText = document.getElementById("labConceptText");

    if (sub === "carbs") {
      const p = getBioCarbParams();
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const span = linkBtn.querySelector("span");
        if (span) span.textContent = p.mode === "mutarotation" ? "Open in Polarimetry" : "Open in UV-Vis Lab";
      }

      if (p.mode === "mutarotation") {
        const anomer = document.getElementById("bioMutAnomer").value;
        const conc = Math.max(0.01, parseFloat(document.getElementById("bioMutConc").value) || 0.10);
        const alpha0 = anomer === "alpha" ? 112.2 : 18.7;
        const alphaEq = 52.7;
        const obs0 = alpha0 * conc, obsEq = alphaEq * conc;
        const catBadge = p.ph < 4.5
          ? '<span class="lab-status-pill warn">Acid-Catalyzed</span>'
          : (p.ph > 7.5 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Base-Catalyzed</span>" : '<span class="lab-status-pill ok">Neutral Equilibrium (~36% α : 64% β)</span>');

        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Mutarotation</span>' + catBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Rate k<sub>obs</sub></div><div class="res-metric-val">' + p.kCur.toFixed(4) + " min⁻¹</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">E<sub>a</sub></div><div class="res-metric-val">' + p.eaKj.toFixed(1) + " kJ/mol</div></div>" +
          "</div>";

        setLabDynamicEq(
          p.showArrh
            ? "<span><strong>Arrhenius:</strong> ln k<sub>obs</sub> = ln A − (E<sub>a</sub>/R)·(1/T)</span><span class='mono'>t<sub>1/2</sub> = " + p.tHalf.toFixed(1) + " min • α<sub>0</sub>→α<sub>eq</sub>: " + obs0.toFixed(2) + "°→" + obsEq.toFixed(2) + "°</span>"
            : "<span><strong>Anomer Eq.:</strong> α-D-Glc (+112.2°) ⇌ β-D-Glc (+18.7°)</span><span class='mono'>[α]<sub>eq</sub> = +52.7° • t<sub>1/2</sub> = " + p.tHalf.toFixed(1) + " min • α<sub>0</sub>→α<sub>eq</sub>: " + obs0.toFixed(2) + "°→" + obsEq.toFixed(2) + "°</span>"
        );
        conceptTitle.innerHTML = "Glucose Mutarotation &amp; Arrhenius Catalysis";
        conceptText.innerHTML =
          "Ring-chain tautomerism equilibrates α-D-glucose and β-D-glucose to +52.7° (36% α : 64% β) with k<sub>obs</sub> = k<sub>α</sub> + k<sub>β</sub>. Pin the curve at neutral pH, then raise pH above 8 or increase temperature to watch base catalysis accelerate equilibrium.";
      } else {
        const subKey = document.getElementById("bioCarbSubstrate").value;
        const a0 = subKey === "sucrose" ? 0.000 : 0.085;
        const baseBadge = subKey === "sucrose"
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " True Zero Baseline (Non-Reducing)</span>"
          : '<span class="lab-status-pill warn">Reducing-End Baseline (+0.085)</span>';

        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">DNS Baseline</span>' + baseBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Baseline A<sub>540</sub></div><div class="res-metric-val">' + a0.toFixed(3) + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">E<sub>a</sub></div><div class="res-metric-val">' + p.eaKj.toFixed(1) + " kJ/mol</div></div>" +
          "</div>";

        setLabDynamicEq(
          p.showArrh
            ? "<span><strong>Arrhenius Fit:</strong> ln k<sub>obs</sub> = " + p.slope.toFixed(2) + "·(1000/T) + " + p.intercept.toFixed(2) + "</span><span class='mono'>k<sub>obs</sub> = " + p.kCur.toFixed(4) + " min⁻¹ • t<sub>1/2</sub> = " + p.tHalf.toFixed(1) + " min</span>"
            : "<span><strong>Hydrolysis:</strong> A<sub>540</sub>(t) = A<sub>0</sub> + (A<sub>max</sub> − A<sub>0</sub>)(1 − e<sup>−k·t</sup>)</span><span class='mono'>k<sub>obs</sub> = " + p.kCur.toFixed(4) + " min⁻¹ • t<sub>1/2</sub> = " + p.tHalf.toFixed(1) + " min</span>"
        );
        conceptTitle.innerHTML = "DNS Reducing Sugar Assay &amp; Arrhenius E<sub>a</sub>";
        conceptText.innerHTML =
          "Sucrose links both anomeric carbons (α1↔β2), giving a zero baseline (A<sub>540</sub> = 0.000) before invertase cleavage; starch starts with a positive signal from existing free reducing ends. Toggle Arrhenius Fit to extract E<sub>a</sub> from ln k<sub>obs</sub> vs. 1/T.";
      }

      setLabChallenge(
        "Pin <strong>Sucrose + Invertase</strong>, switch to <strong>Starch + α-Amylase</strong> to compare their t=0 reducing-end baselines, then toggle <strong>Arrhenius Fit</strong> to extract E<sub>a</sub>.",
        "Load Starch + Arrhenius",
        function() {
          document.getElementById("bioCarbMode").value = "dns";
          document.getElementById("bioCarbDnsBox").style.display = "block";
          document.getElementById("bioCarbMutBox").style.display = "none";
          document.getElementById("bioCarbSubstrate").value = "starch";
          document.getElementById("bioCarbShowArrh").checked = true;
          vlabState.ghost = null;
          syncVlabPinBtn();
          renderActiveVLab();
        }
      );

      const padL = 56, padR = 24, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";

      if (p.showArrh) {
        const curInvRaw = 1000 / p.tk;
        const minX = Math.min(3.15, +(curInvRaw - 0.03).toFixed(2));
        const maxX = Math.max(3.45, +(curInvRaw + 0.03).toFixed(2));
        const ys = p.arrhPts.map(function(pt) { return pt.lnK; }).concat([Math.log(p.kCur)]);
        const minY = Math.min.apply(null, ys) - 0.5, maxY = Math.max.apply(null, ys) + 0.5;
        const toX = function(invT) { return padL + ((invT - minX) / (maxX - minX)) * plotW; };
        const toY = function(lnk) { return padT + plotH - ((lnk - minY) / (maxY - minY)) * plotH; };

        ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const yv = minY + ((maxY - minY) / 4) * i, y = toY(yv);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText(yv.toFixed(1), padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let i = 0; i <= 3; i++) {
          const xv = minX + ((maxX - minX) / 3) * i;
          const x = toX(xv);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(xv.toFixed(2), x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "1000 / T (K⁻¹)", "ln k(obs)", textColor);

        drawLabGhostCurve(ctx, toX, toY);
        vlabState.ghostCandidate = {
          lab: "biomolecules", label: "Arrhenius Fit",
          points: [{ x: minX, y: p.slope * minX + p.intercept }, { x: maxX, y: p.slope * maxX + p.intercept }]
        };

        ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.4; ctx.beginPath();
        ctx.moveTo(toX(minX), toY(p.slope * minX + p.intercept));
        ctx.lineTo(toX(maxX), toY(p.slope * maxX + p.intercept));
        ctx.stroke();

        ctx.fillStyle = "#2563eb";
        p.arrhPts.forEach(function(pt) {
          ctx.beginPath(); ctx.arc(toX(pt.invT), toY(pt.lnK), 4.5, 0, Math.PI * 2); ctx.fill();
        });
        const curInv = Math.max(minX, Math.min(maxX, 1000 / p.tk));
        ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
        ctx.beginPath(); ctx.arc(toX(curInv), toY(Math.log(p.kCur)), 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = textColor;
        ctx.fillText("Slope = −Eₐ/R  →  Eₐ = " + p.eaKj.toFixed(1) + " kJ/mol", padL + 4, 14);

        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const hInv = Math.max(minX, Math.min(maxX, minX + ((px - padL) / plotW) * (maxX - minX)));
          const hTc = 1000 / hInv - 273.15;
          const hLnK = p.slope * hInv + p.intercept;
          return {
            x: toX(hInv), y: toY(hLnK), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["T = " + hTc.toFixed(1) + " °C (1000/T=" + hInv.toFixed(2) + ")", "ln k = " + hLnK.toFixed(2) + " • k = " + Math.exp(hLnK).toFixed(4) + " min⁻¹"]
          };
        };
        return;
      }

      if (p.mode === "mutarotation") {
        const anomer = document.getElementById("bioMutAnomer").value;
        const conc = Math.max(0.01, parseFloat(document.getElementById("bioMutConc").value) || 0.10);
        const alpha0 = anomer === "alpha" ? 112.2 : 18.7;
        const alphaEq = 52.7;
        const maxT = Math.max(1, Math.min(180, p.tHalf * 5));
        const maxRot = 120 * conc;
        const toX = function(t) { return padL + (t / maxT) * plotW; };
        const toY = function(r) { return padT + plotH - (r / maxRot) * plotH; };

        ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const v = (maxRot / 4) * i, y = toY(v);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText(v.toFixed(1) + "°", padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let i = 0; i <= 4; i++) {
          const tv = (maxT / 4) * i, x = toX(tv);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(tv.toFixed(0), x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Time (min)", "Observed Rotation (°)", textColor);

        const eqY = toY(alphaEq * conc);
        ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "#d97706";
        ctx.beginPath(); ctx.moveTo(padL, eqY); ctx.lineTo(padL + plotW, eqY); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#d97706"; ctx.fillText("--- Equilibrium (+52.7° specific)", padL + 4, 14);

        drawLabGhostCurve(ctx, toX, toY);
        const mutPts = [];
        ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const t = (maxT / 60) * i;
          const rot = (alphaEq + (alpha0 - alphaEq) * Math.exp(-p.kCur * t)) * conc;
          mutPts.push({ x: t, y: rot });
          if (i === 0) ctx.moveTo(toX(t), toY(rot)); else ctx.lineTo(toX(t), toY(rot));
        }
        ctx.stroke();
        vlabState.ghostCandidate = { lab: "biomolecules", label: "Mutarotation Baseline", points: mutPts };

        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const ht = Math.max(0, Math.min(maxT, ((px - padL) / plotW) * maxT));
          const specRot = alphaEq + (alpha0 - alphaEq) * Math.exp(-p.kCur * ht);
          const obsRot = specRot * conc;
          const pctAlpha = ((specRot - 18.7) / (112.2 - 18.7)) * 100;
          return {
            x: toX(ht), y: toY(obsRot), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["t = " + ht.toFixed(1) + " min • α(obs) = " + obsRot.toFixed(2) + "°", "[α] = +" + specRot.toFixed(1) + "° (" + pctAlpha.toFixed(0) + "% α-anomer)"]
          };
        };
      } else {
        const subKey = document.getElementById("bioCarbSubstrate").value;
        const a0 = subKey === "sucrose" ? 0.000 : 0.085;
        const aMax = 1.42, maxT = 40;
        const toX = function(t) { return padL + (t / maxT) * plotW; };
        const toY = function(a) { return padT + plotH - (a / 1.6) * plotH; };

        ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const av = (1.6 / 4) * i, y = toY(av);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText(av.toFixed(1), padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let i = 0; i <= 4; i++) {
          const tv = (maxT / 4) * i, x = toX(tv);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(String(tv), x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Time (min)", "Absorbance at 540 nm (AU)", textColor);

        const y0 = toY(a0);
        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#d97706";
        ctx.beginPath(); ctx.moveTo(padL, y0); ctx.lineTo(padL + plotW, y0); ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.fillStyle = "#d97706";
        ctx.textAlign = "right";
        ctx.fillText("t=0 Baseline (" + a0.toFixed(3) + ")", padL + plotW - 6, y0 - 7);
        ctx.restore();

        drawLabGhostCurve(ctx, toX, toY);
        const dnsPts = [];
        ctx.strokeStyle = ptState.darkMode ? "#4ade80" : "#1b5e20"; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const t = (maxT / 60) * i;
          const abs = a0 + (aMax - a0) * (1 - Math.exp(-p.kCur * t));
          dnsPts.push({ x: t, y: abs });
          if (i === 0) ctx.moveTo(toX(t), toY(abs)); else ctx.lineTo(toX(t), toY(abs));
        }
        ctx.stroke();
        vlabState.ghostCandidate = { lab: "biomolecules", label: "DNS Hydrolysis", points: dnsPts };
        ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
        ctx.fillText("— A₅₄₀ (" + (subKey === "sucrose" ? "Sucrose" : "Starch") + ")", padL + 4, 14);

        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const ht = Math.max(0, Math.min(maxT, ((px - padL) / plotW) * maxT));
          const hAbs = a0 + (aMax - a0) * (1 - Math.exp(-p.kCur * ht));
          const pctHyd = (1 - Math.exp(-p.kCur * ht)) * 100;
          return {
            x: toX(ht), y: toY(hAbs), dotColor: "#1b5e20", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["t = " + ht.toFixed(1) + " min • A₅₄₀ = " + hAbs.toFixed(3), pctHyd.toFixed(1) + "% hydrolyzed"]
          };
        };
      }
      return;
    }

    if (sub === "lipids") {
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const span = linkBtn.querySelector("span");
        if (span) span.textContent = "Fats & Oils Analysis";
      }
      const chain = parseInt(document.getElementById("bioLipChain").value, 10) || 16;
      const db = parseInt(document.getElementById("bioLipDb").value, 10) || 0;
      const chol = Math.max(0, Math.min(45, parseFloat(document.getElementById("bioLipCholNum").value) || 0));
      const tCur = parseFloat(document.getElementById("bioLipTempNum").value) || 37;

      const baseTmMap = { 12: -2.0, 14: 24.0, 16: 41.5, 18: 55.0, 20: 66.0 };
      const tm = (baseTmMap[chain] || 41.5) - (db === 1 ? 43 : (db === 2 ? 68 : 0)) - chol * 0.14;
      const dHvH = Math.max(18, (320 - db * 75) * Math.exp(-chol / 20)) * 1000;
      const R = 8.3144626, tmK = tm + 273.15;

      function fracFluid(tc) {
        const tk = tc + 273.15;
        return 1 / (1 + Math.exp((dHvH / R) * (1 / tk - 1 / tmK)));
      }
      function cpRel(tc) {
        const f = fracFluid(tc), tk = tc + 273.15;
        return (f * (1 - f) * dHvH * dHvH) / (R * tk * tk);
      }

      const fCur = fracFluid(tCur);
      const stateHtml = chol >= 32
        ? "Liquid-Ordered (L<sub>o</sub>)"
        : (fCur < 0.15 ? "Gel Phase (L<sub>β</sub>)" : (fCur > 0.85 ? "Fluid (L<sub>α</sub>)" : "Coexistence (L<sub>β</sub>/L<sub>α</sub>)"));
      const lipBadge = chol >= 32
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Buffered Fluidity (Chol.)</span>"
        : (fCur > 0.85
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Fluid Bilayer</span>"
          : (fCur < 0.15 ? '<span class="lab-status-pill warn">Rigid Gel Phase</span>' : '<span class="lab-status-pill warn">Transition Window</span>'));

      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Membrane Phase</span>' + lipBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">T<sub>m</sub></div><div class="res-metric-val">' + tm.toFixed(1) + " °C</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">At ' + tCur.toFixed(0) + ' °C</div><div class="res-metric-val" style="font-size:0.84rem;">' + stateHtml + "</div></div>" +
        "</div>";

      setLabDynamicEq(
        "<span><strong>Cooperativity:</strong> f<sub>fluid</sub> = [1 + exp((ΔH<sub>vH</sub>/R)(1/T − 1/T<sub>m</sub>))]<sup>−1</sup></span>" +
        '<span class="mono">C' + chain + ":" + db + " • ΔH<sub>vH</sub> = " + (dHvH / 1000).toFixed(0) + " kJ/mol • Chol " + chol + " mol% • " + (fCur * 100).toFixed(0) + "% fluid</span>"
      );

      setLabChallenge(
        "Pure <strong>DPPC (C16:0, 0% Chol)</strong> is a rigid gel at 37 °C (T<sub>m</sub> = 41.5 °C). Pin DPPC, then introduce <strong>1 cis-double bond</strong> or raise cholesterol to fluidize the membrane at body temperature.",
        "Load Body-Temp DPPC",
        function() {
          document.getElementById("bioLipChain").value = "16";
          document.getElementById("bioLipDb").value = "0";
          document.getElementById("bioLipChol").value = "0";
          document.getElementById("bioLipCholNum").value = "0";
          document.getElementById("bioLipTemp").value = "37";
          document.getElementById("bioLipTempNum").value = "37";
          renderActiveVLab();
        }
      );

      conceptTitle.innerHTML = "Bilayer Phase Transition (T<sub>m</sub>) &amp; Cholesterol Modulation";
      conceptText.innerHTML =
        "Longer saturated chains raise T<sub>m</sub>, <em>cis</em>-double bonds lower T<sub>m</sub>, and cholesterol broadens the shaded transition window (DSC C<sub>p</sub> peak).";

      const minT = Math.min(-40, Math.floor((tm - 25) / 10) * 10);
      const maxT = Math.max(80, Math.ceil((tm + 25) / 10) * 10);
      const padL = 56, padR = 50, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
      const toX = function(tv) { return padL + ((tv - minT) / (maxT - minT)) * plotW; };
      const toY = function(f) { return padT + plotH - f * plotH; };

      // Shade cooperative melting window (15% - 85% fluid)
      let xWinL = null, xWinR = null;
      for (let i = 0; i <= 120; i++) {
        const tv = minT + ((maxT - minT) / 120) * i, fv = fracFluid(tv);
        if (xWinL === null && fv >= 0.15) xWinL = toX(tv);
        if (fv <= 0.85) xWinR = toX(tv);
      }
      if (xWinL !== null && xWinR !== null && xWinR > xWinL) {
        ctx.fillStyle = "rgba(217, 119, 6, 0.08)";
        ctx.fillRect(xWinL, padT, xWinR - xWinL, plotH);
      }

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "right";
      for (let i = 0; i <= 4; i++) {
        const y = toY(i / 4);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
        ctx.fillText((i * 25) + "%", padL - 7, y + 3.5);
      }
      ctx.textAlign = "center";
      for (let i = 0; i <= 6; i++) {
        const tv = minT + ((maxT - minT) / 6) * i, x = toX(tv);
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(tv.toFixed(0), x, padT + plotH + 15);
      }
      ctx.textAlign = "left";
      drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Temperature (°C)", "Fluid Fraction (%)", textColor);

      const maxCp = Math.max(1e4, cpRel(tm));
      drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, 0, 1.0, "Rel. DSC Cₚ", ptState.darkMode ? "#f87171" : "#7b1113", 4);

      drawLabGhostCurve(ctx, toX, toY);

      ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const tv = minT + ((maxT - minT) / 80) * i, x = toX(tv), y = padT + plotH - (cpRel(tv) / maxCp) * (plotH * 0.85);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const fluidPts = [];
      ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2.5; ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const tv = minT + ((maxT - minT) / 80) * i, fv = fracFluid(tv);
        fluidPts.push({ x: tv, y: fv });
        if (i === 0) ctx.moveTo(toX(tv), toY(fv)); else ctx.lineTo(toX(tv), toY(fv));
      }
      ctx.stroke();
      vlabState.ghostCandidate = { lab: "biomolecules", label: "Baseline Lipid", points: fluidPts };

      const curX = toX(Math.max(minT, Math.min(maxT, tCur)));
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "#d97706";
      ctx.beginPath(); ctx.moveTo(curX, padT); ctx.lineTo(curX, padT + plotH); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
      ctx.beginPath(); ctx.arc(curX, toY(fCur), 5.5, 0, Math.PI * 2); ctx.fill();
      drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
        { color: "#2563eb", text: "— Fluid %" },
        { color: ptState.darkMode ? "#f87171" : "#7b1113", text: "— DSC Cₚ" },
        { color: "#d97706", text: "Tₘ = " + tm.toFixed(1) + "°C" }
      ]);

      vlabState.hoverSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
        const ht = Math.max(minT, Math.min(maxT, minT + ((px - padL) / plotW) * (maxT - minT)));
        const hf = fracFluid(ht), hcp = cpRel(ht) / maxCp;
        const phTxt = chol >= 32 ? "Lₒ" : (hf < 0.15 ? "Gel (Lᵦ)" : (hf > 0.85 ? "Fluid (Lₐ)" : "Transition"));
        return {
          x: toX(ht), y: toY(hf), dotColor: "#2563eb", padL: padL, padR: padR, padT: padT, padB: padB,
          lines: ["T = " + ht.toFixed(1) + " °C (" + phTxt + ")", "Fluid = " + (hf * 100).toFixed(1) + "% • Rel. Cₚ = " + hcp.toFixed(2)]
        };
      };
      vlabState.clickSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
        const ht = Math.round(Math.max(-20, Math.min(80, minT + ((px - padL) / plotW) * (maxT - minT))));
        document.getElementById("bioLipTemp").value = String(ht);
        document.getElementById("bioLipTempNum").value = String(ht);
        renderActiveVLab();
      };
      return;
    }

    if (sub === "enzymes") {
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const span = linkBtn.querySelector("span");
        if (span) span.textContent = "Buffer Prep";
      }
      const inhType = document.getElementById("bioEnzInhType").value;
      const vmax = parseFloat(document.getElementById("bioEnzVmaxNum").value) || 100;
      const km = parseFloat(document.getElementById("bioEnzKmNum").value) || 2.0;
      const inhRatio = inhType === "none" ? 0 : (parseFloat(document.getElementById("bioEnzInhRatioNum").value) || 0);
      const nH = Math.max(1.0, Math.min(3.0, parseFloat(document.getElementById("bioEnzHill").value) || 1.0));

      let alpha = 1, alphaP = 1;
      if (inhType === "comp") alpha = 1 + inhRatio;
      else if (inhType === "uncomp") alphaP = 1 + inhRatio;
      else if (inhType === "noncomp") { alpha = 1 + inhRatio; alphaP = 1 + inhRatio; }
      else if (inhType === "mixed") { alpha = 1 + inhRatio; alphaP = 1 + 0.45 * inhRatio; }

      const vmaxApp = vmax / alphaP;
      const kmApp = km * Math.pow(alpha / alphaP, 1 / nH);
      const vel = function(s, a, ap) { return (vmax * Math.pow(s, nH)) / (ap * Math.pow(s, nH) + a * Math.pow(km, nH)); };

      const enzBadge = inhType === "none"
        ? (nH > 1.05 ? '<span class="lab-status-pill warn">Allosteric Hill (n<sub>H</sub>=' + nH.toFixed(1) + ")</span>" : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Uninhibited</span>")
        : '<span class="lab-status-pill warn">' + ({ comp: "Competitive (↑Kₘ)", uncomp: "Uncompetitive (Parallel)", noncomp: "Non-Competitive (↓Vₘₐₓ)", mixed: "Mixed Inhibition" }[inhType]) + "</span>";

      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Enzyme Mode</span>' + enzBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">App. V<sub>max</sub></div><div class="res-metric-val">' + vmaxApp.toFixed(1) + " µM/min</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">App. K<sub>m</sub></div><div class="res-metric-val">' + kmApp.toFixed(2) + " mM</div></div>"
        "</div>";

      const effApp = vmaxApp / kmApp;
      const sTerm = Math.abs(nH - 1.0) > 0.05 ? ("[S]<sup>" + nH.toFixed(1) + "</sup>") : "[S]";
      const kTerm = Math.abs(nH - 1.0) > 0.05 ? ("K<sub>m</sub><sup>" + nH.toFixed(1) + "</sup>") : "K<sub>m</sub>";
      const apPrefix = Math.abs(alphaP - 1.0) > 0.01 ? (alphaP.toFixed(2) + "·") : "";
      const aPrefix = Math.abs(alpha - 1.0) > 0.01 ? (alpha.toFixed(2) + "·") : "";
      setLabDynamicEq(
        "<span><strong>Rate Law:</strong> v<sub>0</sub> = V<sub>max</sub>" + sTerm + " / (" + apPrefix + sTerm + " + " + aPrefix + kTerm + ")</span>" +
        '<span class="mono">V<sub>max</sub>/K<sub>m</sub> = ' + effApp.toFixed(1) + " min⁻¹ • Uninh. V<sub>max</sub> = " + vmax.toFixed(1) + " • α=" + alpha.toFixed(2) + ", α'=" + alphaP.toFixed(2) + "</span>"
      );
      
      setLabChallenge(
        "Pin <strong>Competitive</strong> ([I]/K<sub>i</sub> = 2.0), then switch to <strong>Uncompetitive</strong> to see Lineweaver–Burk shift from y-axis intersection to parallel lines.",
        "Load Competitive [I]/Kᵢ = 2",
        function() {
          document.getElementById("bioEnzInhType").value = "comp";
          document.getElementById("bioEnzInhRatio").value = "2.0";
          document.getElementById("bioEnzInhRatioNum").value = "2.0";
          document.getElementById("bioEnzHill").value = "1.0";
          renderActiveVLab();
        }
      );

      conceptTitle.innerHTML = "Michaelis–Menten &amp; Lineweaver–Burk Inhibition";
      conceptText.innerHTML =
        "Dashed gray curves show the uninhibited baseline. Hover either the hyperbolic Michaelis–Menten plot or the Lineweaver–Burk double-reciprocal plot to inspect velocity and intercept shifts.";

      const maxS = Math.max(10, km * 5);
      const isNarrow = W < 460;
      const enzPts = [];
      for (let i = 0; i <= 50; i++) {
        const s = (maxS / 50) * i;
        enzPts.push({ x: s, y: vel(s, alpha, alphaP) });
      }
      vlabState.ghostCandidate = { lab: "biomolecules", label: "Baseline v₀", points: enzPts };

      const drawMM = function(L1, topY, plotW, plotH) {
        const toX1 = function(s) { return L1 + (s / maxS) * plotW; };
        const toY1 = function(v) { return topY + plotH - (v / (vmax * 1.1)) * plotH; };
        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
        ctx.fillText("Michaelis–Menten (v₀ vs [S])", L1, topY - 10);
        ctx.font = "600 10px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const y = topY + (plotH / 4) * i;
          ctx.beginPath(); ctx.moveTo(L1, y); ctx.lineTo(L1 + plotW, y); ctx.stroke();
          ctx.fillText(((vmax * 1.1) * (1 - i / 4)).toFixed(0), L1 - 6, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let i = 0; i <= 4; i++) {
          const sv = (maxS / 4) * i, x = toX1(sv);
          ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x, topY + plotH); ctx.stroke();
          ctx.fillText(sv.toFixed(0), x, topY + plotH + 14);
        }
        ctx.textAlign = "left";
        drawLabGhostCurve(ctx, toX1, toY1);
        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.8; ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const s = (maxS / 50) * i;
          if (i === 0) ctx.moveTo(toX1(s), toY1(vel(s, 1, 1))); else ctx.lineTo(toX1(s), toY1(vel(s, 1, 1)));
        }
        ctx.stroke(); ctx.restore();
        ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.4; ctx.beginPath();
        enzPts.forEach(function(pt, idx) {
          if (idx === 0) ctx.moveTo(toX1(pt.x), toY1(pt.y)); else ctx.lineTo(toX1(pt.x), toY1(pt.y));
        });
        ctx.stroke();
        // Mark KmApp at VmaxApp/2
        if (kmApp <= maxS) {
          ctx.fillStyle = "#d97706";
          ctx.beginPath(); ctx.arc(toX1(kmApp), toY1(vmaxApp / 2), 4.5, 0, Math.PI * 2); ctx.fill();
        }
      };

      const drawLBPanel = function(L2, topY, plotW, plotH) {
        ctx.fillStyle = textColor; ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
        ctx.fillText(nH > 1.05 ? "Hill Double-Reciprocal" : "Lineweaver–Burk (1/v₀ vs 1/[S])", L2, topY - 10);
        const isHill = Math.abs(nH - 1.0) > 0.05;
        const minInvS = isHill ? 0 : -1 / km, maxInvS = 2 / km;
        const maxInvV = (alphaP / vmax) + (alpha * Math.pow(km, nH) / vmax) * Math.pow(maxInvS, nH);
        const toX2 = function(invS) { return L2 + ((invS - minInvS) / (maxInvS - minInvS)) * plotW; };
        const toY2 = function(invV) { return topY + plotH - (invV / (maxInvV * 1.05)) * plotH; };
        const zeroX = toX2(0);
        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const ivVal = (maxInvV * 1.05) * (1 - i / 4);
          const y = topY + (plotH / 4) * i;
          ctx.beginPath(); ctx.moveTo(L2, y); ctx.lineTo(L2 + plotW, y); ctx.stroke();
          ctx.fillText(ivVal.toFixed(3), L2 - 5, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let i = 0; i <= 3; i++) {
          const isVal = minInvS + ((maxInvS - minInvS) / 3) * i;
          const x = toX2(isVal);
          ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x, topY + plotH); ctx.stroke();
          ctx.fillText(isVal.toFixed(2), x, topY + plotH + 14);
        }
        ctx.textAlign = "left";
        ctx.strokeStyle = textColor; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(zeroX, topY); ctx.lineTo(zeroX, topY + plotH); ctx.stroke();
        function drawLB(a, ap, col, dashed) {
          ctx.save(); if (dashed) ctx.setLineDash([4, 3]);
          ctx.strokeStyle = col; ctx.lineWidth = dashed ? 1.8 : 2.4; ctx.beginPath();
          let started = false;
          for (let i = 0; i <= 40; i++) {
            const invS = minInvS + ((maxInvS - minInvS) / 40) * i;
            if (isHill && invS <= 0.001) continue;
            const invV = invS >= 0
              ? (ap / vmax) + (a * Math.pow(km, nH) / vmax) * Math.pow(invS, nH)
              : (ap / vmax) + (a * km / vmax) * invS;
            if (invV < 0 || invV > maxInvV * 1.05) continue;
            if (!started) { ctx.moveTo(toX2(invS), toY2(invV)); started = true; } else ctx.lineTo(toX2(invS), toY2(invV));
          }
          ctx.stroke(); ctx.restore();
        }
        drawLB(1, 1, "#94a3b8", true);
        drawLB(alpha, alphaP, "#2563eb", false);
        // Intercept markers (y-int: 1/VmaxApp, x-int: -1/KmApp)
        ctx.fillStyle = "#2563eb";
        ctx.beginPath(); ctx.arc(zeroX, toY2(alphaP / vmax), 4, 0, Math.PI * 2); ctx.fill();
        if (!isHill && -1 / kmApp >= minInvS) {
          ctx.fillStyle = "#d97706";
          ctx.beginPath(); ctx.arc(toX2(-1 / kmApp), toY2(0), 4, 0, Math.PI * 2); ctx.fill();
        }
        return { minInvS: minInvS, maxInvS: maxInvS, maxInvV: maxInvV, toX2: toX2, toY2: toY2 };
      };

      if (isNarrow) {
        const pL = 52, pR = 16, pW = W - pL - pR;
        const h1 = (H - 110) / 2;
        const top1 = 24, top2 = top1 + h1 + 52;
        drawMM(pL, top1, pW, h1);
        const lbMeta = drawLBPanel(pL, top2, pW, h1);
        ctx.save();
        ctx.fillStyle = textColor;
        ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Substrate [S] (mM)", pL + pW / 2, top1 + h1 + 26);
        ctx.fillText("1 / [S] (mM⁻¹)", pL + pW / 2, top2 + h1 + 26);
        ctx.textBaseline = "middle";
        ctx.save();
        ctx.translate(12, top1 + h1 / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText("v₀ (µM/min)", 0, 0);
        ctx.restore();
        ctx.save();
        ctx.translate(12, top2 + h1 / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText("1 / v₀", 0, 0);
        ctx.restore();
        ctx.restore();
        vlabState.hoverSolver = function(px, py) {
          if (px < pL || px > W - pR) return null;
          if (py >= top1 && py <= top1 + h1) {
            const hs = Math.max(0, Math.min(maxS, ((px - pL) / pW) * maxS));
            const hv = vel(hs, alpha, alphaP);
            return { x: pL + (hs / maxS) * pW, y: top1 + h1 - (hv / (vmax * 1.1)) * h1, dotColor: "#7b1113", padL: pL, padR: pR, padT: top1, padB: H - (top1 + h1), lines: ["[S] = " + hs.toFixed(2) + " mM", "v₀ = " + hv.toFixed(1) + " µM/min (uninh. " + vel(hs, 1, 1).toFixed(1) + ")"] };
          }
          if (py >= top2 && py <= top2 + h1) {
            const hInvS = lbMeta.minInvS + ((px - pL) / pW) * (lbMeta.maxInvS - lbMeta.minInvS);
            const hInvV = hInvS >= 0 ? (alphaP / vmax) + (alpha * Math.pow(km, nH) / vmax) * Math.pow(hInvS, nH) : (alphaP / vmax) + (alpha * km / vmax) * hInvS;
            return { x: px, y: Math.max(top2, Math.min(top2 + h1, lbMeta.toY2(hInvV))), dotColor: "#2563eb", padL: pL, padR: pR, padT: top2, padB: H - (top2 + h1), lines: ["1/[S] = " + hInvS.toFixed(2) + " mM⁻¹", "1/v₀ = " + hInvV.toFixed(4)] };
          }
          return null;
        };
      } else {
        const L1 = 54, gap = 44, halfW = (W - L1 - gap - 20) / 2, topY = 28, padB = 40, plotH = H - topY - padB;
        const L2 = L1 + halfW + gap;
        drawMM(L1, topY, halfW, plotH);
        const lbMeta = drawLBPanel(L2, topY, halfW, plotH);
        drawLabAxesTitles(ctx, W, H, L1, W - L1 - halfW, topY, padB, "[S] (mM)", "Rate v₀ (µM/min)", textColor);
        drawLabAxesTitles(ctx, W, H, L2, 20, topY, padB, "1 / [S] (mM⁻¹)", "", textColor);

        vlabState.hoverSolver = function(px, py) {
          if (py < topY || py > topY + plotH) return null;
          if (px >= L1 && px <= L1 + halfW) {
            const hs = Math.max(0, Math.min(maxS, ((px - L1) / halfW) * maxS));
            const hv = vel(hs, alpha, alphaP), hu = vel(hs, 1, 1);
            const pctInh = hu > 0 ? Math.max(0, (1 - hv / hu) * 100) : 0;
            return {
              x: L1 + (hs / maxS) * halfW, y: topY + plotH - (hv / (vmax * 1.1)) * plotH,
              dotColor: "#7b1113", padL: L1, padR: W - L1 - halfW, padT: topY, padB: padB,
              lines: ["[S] = " + hs.toFixed(2) + " mM • v₀ = " + hv.toFixed(1) + " µM/min", "Uninhibited = " + hu.toFixed(1) + (inhType !== "none" ? " (" + pctInh.toFixed(0) + "% inh.)" : "")]
            };
          }
          if (px >= L2 && px <= L2 + halfW) {
            const hInvS = lbMeta.minInvS + ((px - L2) / halfW) * (lbMeta.maxInvS - lbMeta.minInvS);
            const hInvV = hInvS >= 0 ? (alphaP / vmax) + (alpha * Math.pow(km, nH) / vmax) * Math.pow(hInvS, nH) : (alphaP / vmax) + (alpha * km / vmax) * hInvS;
            return {
              x: px, y: Math.max(topY, Math.min(topY + plotH, lbMeta.toY2(hInvV))),
              dotColor: "#2563eb", padL: L2, padR: 20, padT: topY, padB: padB,
              lines: ["1/[S] = " + hInvS.toFixed(2) + " mM⁻¹", "1/v₀ = " + hInvV.toFixed(4) + " min/µM"]
            };
          }
          return null;
        };
      }
      return;
    }

    if (sub === "bioenergetics") {
      const be = computeBioenergeticsState();
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const sp = linkBtn.querySelector("span");
        if (sp) sp.textContent = be.mode === "etc" ? "Electrochemistry (Nernst)" : "Buffer Prep";
      }
      const beBadge = be.mode === "coupled"
        ? (be.dgNet < 0 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Spontaneous (ΔG′ &lt; 0)</span>" : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Endergonic (ΔG′ &gt; 0)</span>")
        : (be.uncoupled ? '<span class="lab-status-pill warn">Uncoupled (Heat ↑, ATP 0)</span>' : (be.etcBlocked || be.oligomycin ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " OXPHOS Blocked</span>" : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Coupled OXPHOS</span>"));

      out.innerHTML = be.mode === "coupled"
        ? '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Thermodynamics</span>' + beBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Net ΔG′</div><div class="res-metric-val">' + be.dgNet.toFixed(1) + " kJ/mol</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">ATP ΔG′°</div><div class="res-metric-val">' + be.dg0Atp.toFixed(1) + " kJ/mol</div></div>" +
          "</div>"
        : '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Chemiosmosis</span>' + beBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">PMF Δp</div><div class="res-metric-val">' + be.pmfMv.toFixed(0) + " mV</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">P / O Ratio</div><div class="res-metric-val">' + be.poRatio.toFixed(2) + "</div></div>" +
          "</div>";

      setLabDynamicEq(be.mode === "coupled"
        ? "<span><strong>Alberty Coupling:</strong> ΔG′ = ΔG′°(pH, pMg) + RT ln Q</span><span class='mono'>pH " + be.ph.toFixed(1) + " • pMg " + be.pmg.toFixed(1) + " • ΔG′<sub>ATP</sub> = " + be.dgAtp.toFixed(1) + " kJ/mol</span>"
        : "<span><strong>Mitchell PMF:</strong> Δp = Δψ + 59.2·ΔpH &nbsp;|&nbsp; ΔG<sub>H⁺</sub> = −FΔp</span><span class='mono'>ΔE′° = +" + be.dE.toFixed(2) + " V • ΔG<sub>H⁺</sub> = " + be.dgProtonKj.toFixed(1) + " kJ/mol • O₂ " + Math.round(be.o2Rate * 100) + "%</span>");

      if (be.mode === "coupled") {
        setLabChallenge(
          "Pin <strong>Hexokinase (+ATP)</strong> at <strong>pH 7.0, pMg 3.0</strong>, then switch Plot Axis to <strong>Alberty ΔG′° vs. pH</strong> and raise <strong>pMg</strong> to <strong>5.0</strong> (low Mg²⁺) to see ATP stability shift.",
          "Load Low-Mg²⁺ Alberty View",
          function() {
            document.getElementById("bioBeMode").value = "coupled";
            document.getElementById("bioBeCoupledBox").style.display = "block";
            document.getElementById("bioBeEtcBox").style.display = "none";
            document.getElementById("bioBeCoupledView").value = "alberty";
            document.getElementById("bioBePmg").value = "5.0";
            document.getElementById("bioBePmgNum").value = "5.0";
            vlabState.ghost = null;
            syncVlabPinBtn();
            renderActiveVLab();
          }
        );

        const padL = 54, padR = 20, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";

        if (be.coupledView === "alberty") {
          conceptTitle.innerHTML = "Alberty Thermodynamics: ΔG′°(pH, pMg) of ATP Hydrolysis";
          conceptText.innerHTML =
            "ATP⁴⁻ chelates Mg²⁺ ~8× more tightly than ADP³⁻; lowering [Mg²⁺] (higher pMg) or raising pH shifts ATP hydrolysis more negative. Click the curve to move intracellular pH.";

          const minY = -44, maxY = -18;
          const toX = function(p) { return padL + ((p - 5.5) / 3.0) * plotW; };
          const toY = function(dg) { return padT + plotH - ((Math.max(minY, Math.min(maxY, dg)) - minY) / (maxY - minY)) * plotH; };

          ctx.textAlign = "right";
          for (let dg = -42; dg <= -18; dg += 6) {
            const y = toY(dg);
            ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
            ctx.fillText(String(dg), padL - 7, y + 3.5);
          }
          ctx.textAlign = "center";
          for (let p = 5.5; p <= 8.51; p += 0.5) {
            const x = toX(p);
            ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
            ctx.fillText(p.toFixed(1), x, padT + plotH + 15);
          }
          ctx.textAlign = "left";
          drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Intracellular pH", "ATP ΔG′° (kJ/mol)", textColor);

          drawLabGhostCurve(ctx, toX, toY);

          ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 1.6; ctx.beginPath();
          for (let i = 0; i <= 30; i++) {
            const pv = 5.5 + (3.0 / 30) * i, y = toY(computeBioAtpDg0(pv, 1.0));
            if (i === 0) ctx.moveTo(toX(pv), y); else ctx.lineTo(toX(pv), y);
          }
          ctx.stroke(); ctx.restore();

          ctx.save(); ctx.setLineDash([2, 3]); ctx.strokeStyle = "#d97706"; ctx.lineWidth = 1.6; ctx.beginPath();
          for (let i = 0; i <= 30; i++) {
            const pv = 5.5 + (3.0 / 30) * i, y = toY(computeBioAtpDg0(pv, 5.0));
            if (i === 0) ctx.moveTo(toX(pv), y); else ctx.lineTo(toX(pv), y);
          }
          ctx.stroke(); ctx.restore();

          const albPts = [];
          ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.6; ctx.beginPath();
          for (let i = 0; i <= 40; i++) {
            const pv = 5.5 + (3.0 / 40) * i, dg = computeBioAtpDg0(pv, be.pmg);
            albPts.push({ x: pv, y: dg });
            if (i === 0) ctx.moveTo(toX(pv), toY(dg)); else ctx.lineTo(toX(pv), toY(dg));
          }
          ctx.stroke();
          vlabState.ghostCandidate = { lab: "biomolecules", label: "Alberty pMg " + be.pmg.toFixed(1), points: albPts };

          ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
          ctx.beginPath(); ctx.arc(toX(be.ph), toY(be.dg0Atp), 6, 0, Math.PI * 2); ctx.fill();

          drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
            { color: ptState.darkMode ? "#f87171" : "#7b1113", text: "— pMg " + be.pmg.toFixed(1) },
            { color: "#2563eb", text: "--- pMg 1 (High Mg)" },
            { color: "#d97706", text: "··· pMg 5 (Low Mg)" }
          ]);

          vlabState.hoverSolver = function(px, py) {
            if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
            const hp = Math.max(5.5, Math.min(8.5, 5.5 + ((px - padL) / plotW) * 3.0));
            const hdg = computeBioAtpDg0(hp, be.pmg);
            return {
              x: toX(hp), y: toY(hdg), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
              lines: ["pH = " + hp.toFixed(2) + " • pMg = " + be.pmg.toFixed(1), "ΔG′°(ATP) = " + hdg.toFixed(2) + " kJ/mol"]
            };
          };
          vlabState.clickSolver = function(px, py) {
            if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
            const hp = Math.max(5.5, Math.min(8.5, 5.5 + ((px - padL) / plotW) * 3.0));
            document.getElementById("bioBePh").value = hp.toFixed(1);
            document.getElementById("bioBePhNum").value = hp.toFixed(1);
            renderActiveVLab();
          };
          return;
        }

        // Coupled Reaction ΔG′ vs. log10([ATP]/[ADP][Pi])
        conceptTitle.innerHTML = "Coupled ATP Hydrolysis &amp; Cellular Phosphorylation Potential";
        conceptText.innerHTML =
          "Cells maintain [ATP]/([ADP][Pᵢ]) near 10²·⁵ M⁻¹, driving ΔG′<sub>ATP</sub> down to ~−45 kJ/mol so uphill biosynthesis becomes spontaneous (shaded green ΔG′ &lt; 0). Click the plot to shift the ratio.";

        const RTln10 = 8.3144626e-3 * 298.15 * Math.LN10;
        const minY = -75, maxY = 25;
        const toX = function(r) { return padL + ((r + 2.0) / 6.0) * plotW; };
        const toY = function(dg) { return padT + plotH - ((Math.max(minY, Math.min(maxY, dg)) - minY) / (maxY - minY)) * plotH; };
        const netAtRatio = function(r) {
          const dAtp = be.dg0Atp - RTln10 * r;
          return be.rxnKey === "atp_only" ? dAtp : (be.isAtpSynth ? (be.dgUncoupled - dAtp) : (be.dgUncoupled + dAtp));
        };

        const yZero = toY(0);
        ctx.fillStyle = "rgba(22, 163, 74, 0.08)";
        ctx.fillRect(padL, yZero, plotW, padT + plotH - yZero);
        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 11px 'IBM Plex Sans', sans-serif";

        ctx.textAlign = "right";
        for (let dg = -75; dg <= 25; dg += 25) {
          const y = toY(dg);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText(String(dg), padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let r = -2; r <= 4; r += 1) {
          const x = toX(r);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText((r >= 0 ? "+" : "") + r, x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "log₁₀([ATP] / [ADP][Pᵢ])", "Actual ΔG′ (kJ/mol)", textColor);

        ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = "#16a34a";
        ctx.beginPath(); ctx.moveTo(padL, yZero); ctx.lineTo(padL + plotW, yZero); ctx.stroke();
        ctx.restore();

        if (be.rxnKey !== "atp_only") {
          const yUnc = toY(be.dgUncoupled);
          ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(padL, yUnc); ctx.lineTo(padL + plotW, yUnc); ctx.stroke();
          ctx.restore();

          ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 1.9; ctx.beginPath();
          for (let i = 0; i <= 30; i++) {
            const rv = -2.0 + (6.0 / 30) * i, y = toY(be.dg0Atp - RTln10 * rv);
            if (i === 0) ctx.moveTo(toX(rv), y); else ctx.lineTo(toX(rv), y);
          }
          ctx.stroke(); ctx.restore();
        }

        drawLabGhostCurve(ctx, toX, toY);
        const netPts = [];
        ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const rv = -2.0 + (6.0 / 40) * i, dg = netAtRatio(rv);
          netPts.push({ x: rv, y: dg });
          if (i === 0) ctx.moveTo(toX(rv), toY(dg)); else ctx.lineTo(toX(rv), toY(dg));
        }
        ctx.stroke();
        vlabState.ghostCandidate = { lab: "biomolecules", label: be.rxn.coupledName, points: netPts };

        const curX = toX(be.ratioLog);
        ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = "#d97706";
        ctx.beginPath(); ctx.moveTo(curX, padT); ctx.lineTo(curX, padT + plotH); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
        ctx.beginPath(); ctx.arc(curX, toY(be.dgNet), 6, 0, Math.PI * 2); ctx.fill();

        const cLeg = [{ color: ptState.darkMode ? "#f87171" : "#7b1113", text: "— Net ΔG′" }];
        if (be.rxnKey !== "atp_only") {
          cLeg.push({ color: "#2563eb", text: "--- ΔG′(ATP)" });
          cLeg.push({ color: "#94a3b8", text: "--- Uncoupled" });
        }
        drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, cLeg);
        ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#15803d"; ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText("Spontaneous (ΔG′ < 0)", padL + 6, yZero + 12);

        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const hr = Math.max(-2.0, Math.min(4.0, -2.0 + ((px - padL) / plotW) * 6.0));
          const hNet = netAtRatio(hr), hAtp = be.dg0Atp - RTln10 * hr;
          return {
            x: toX(hr), y: toY(hNet), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["Ratio 10^" + hr.toFixed(2) + " • ΔG′(ATP) = " + hAtp.toFixed(1) + " kJ", "Net ΔG′ = " + hNet.toFixed(1) + " kJ/mol (" + (hNet < 0 ? "Spont." : "Endergonic") + ")"]
          };
        };
        vlabState.clickSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
          const hr = Math.max(-2.0, Math.min(4.0, -2.0 + ((px - padL) / plotW) * 6.0));
          document.getElementById("bioBeRatio").value = hr.toFixed(1);
          document.getElementById("bioBeRatioNum").value = hr.toFixed(1);
          renderActiveVLab();
        };
        return;
      }

      // Mode 2: ETC Redox Staircase + PMF Breakdown
      setLabChallenge(
        "Compare <strong>DNP / FCCP (Proton Uncoupler)</strong> against <strong>Cyanide (Complex IV)</strong> on NADH: both collapse ATP yield (P/O → 0), yet O₂ consumption surges to <strong>240%</strong> with DNP and arrests at <strong>8%</strong> with Cyanide.",
        "Load DNP Uncoupler Test",
        function() {
          document.getElementById("bioBeMode").value = "etc";
          document.getElementById("bioBeCoupledBox").style.display = "none";
          document.getElementById("bioBeEtcBox").style.display = "block";
          document.getElementById("bioBeDonor").value = "nadh";
          document.getElementById("bioBeAgent").value = "dnp";
          renderActiveVLab();
        }
      );

      conceptTitle.innerHTML = "Mitochondrial ETC Free-Energy Waterfall &amp; Proton Motive Force";
      conceptText.innerHTML =
        "Exergonic electron drops across Complexes I, III, and IV pump H⁺ to build PMF (Δp = Δψ + 59.2·ΔpH). Uncouplers dissipate Δp as heat while speeding O₂ reduction; Complex blockers halt both e⁻ flow and H⁺ pumping.";

      const isNarrow = W < 470;
      const g1 = isNarrow
        ? { pL: 50, pR: 16, pT: 28, pW: W - 66, pH: Math.max(96, (H - 150) * 0.62) }
        : { pL: 54, pR: W * 0.39, pT: 28, pW: W * 0.61 - 68, pH: H - 68 };
      const g2 = isNarrow
        ? { x: 50, y: 28 + Math.max(96, (H - 150) * 0.62) + 46, w: W - 66, h: Math.max(76, H - (28 + Math.max(96, (H - 150) * 0.62) + 56)) }
        : { x: g1.pL + g1.pW + 24, y: 28, w: W - (g1.pL + g1.pW + 42), h: H - 68 };

      const eDonor = be.donor === "nadh" ? -0.320 : 0.020;
      const stages = be.donor === "nadh"
        ? [
            { id: "donor", name: "NADH",  e0: -0.320, hPump: 0, blocked: false },
            { id: "ci",    name: "CI",    e0: 0.045,  hPump: 4, blocked: be.agent === "rotenone" },
            { id: "ciii",  name: "CIII",  e0: 0.254,  hPump: 4, blocked: be.agent === "antimycin" },
            { id: "civ",   name: "CIV·O₂",e0: 0.815,  hPump: 2, blocked: be.agent === "cyanide" }
          ]
        : [
            { id: "donor", name: "FADH₂", e0: 0.020,  hPump: 0, blocked: false },
            { id: "cii",   name: "CII·Q", e0: 0.045,  hPump: 0, blocked: false },
            { id: "ciii",  name: "CIII",  e0: 0.254,  hPump: 4, blocked: be.agent === "antimycin" },
            { id: "civ",   name: "CIV·O₂",e0: 0.815,  hPump: 2, blocked: be.agent === "cyanide" }
          ];

      let stopAfter = stages.length;
      stages.forEach(function(st, i) {
        st.cumDg = -(2 * 96.485 * (st.e0 - eDonor)) / 1000;
        if (st.blocked && stopAfter === stages.length) stopAfter = i;
      });

      const minDg = -240, maxDg = 20;
      const toX = function(idx) { return g1.pL + (idx / (stages.length - 1)) * g1.pW; };
      const toY = function(dg) { return g1.pT + g1.pH - ((dg - minDg) / (maxDg - minDg)) * g1.pH; };

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "right";
      for (let dg = -240; dg <= 0; dg += 60) {
        const y = toY(dg);
        ctx.beginPath(); ctx.moveTo(g1.pL, y); ctx.lineTo(g1.pL + g1.pW, y); ctx.stroke();
        ctx.fillText(String(dg), g1.pL - 6, y + 3.5);
      }
      ctx.textAlign = "center";
      stages.forEach(function(st, idx) {
        const x = toX(idx);
        ctx.beginPath(); ctx.moveTo(x, g1.pT); ctx.lineTo(x, g1.pT + g1.pH); ctx.stroke();
        ctx.fillText(st.name, x, g1.pT + g1.pH + 15);
      });
      ctx.textAlign = "left";
      drawLabAxesTitles(ctx, W, H, g1.pL, W - g1.pL - g1.pW, g1.pT, H - (g1.pT + g1.pH), isNarrow ? "" : "Mitochondrial Redox Carrier", "Cumul. ΔG′ (kJ/mol)", textColor);

      drawLabGhostCurve(ctx, toX, toY);
      const etcPts = stages.map(function(st, i) { return { x: i, y: st.cumDg }; });
      vlabState.ghostCandidate = { lab: "biomolecules", label: be.donor.toUpperCase() + " Staircase", points: etcPts };

      ctx.lineWidth = 2.8;
      for (let i = 0; i < stages.length - 1; i++) {
        const isCut = (i + 1) >= stopAfter;
        ctx.save();
        if (isCut) ctx.setLineDash([4, 4]);
        ctx.strokeStyle = isCut ? "#94a3b8" : (be.uncoupled ? "#d97706" : (ptState.darkMode ? "#f87171" : "#7b1113"));
        ctx.beginPath();
        ctx.moveTo(toX(i), toY(stages[i].cumDg));
        ctx.lineTo(toX(i + 1), toY(stages[i].cumDg));
        ctx.lineTo(toX(i + 1), toY(stages[i + 1].cumDg));
        ctx.stroke();
        ctx.restore();
      }

      stages.forEach(function(st, i) {
        const sx = toX(i), sy = toY(st.cumDg);
        ctx.fillStyle = st.blocked ? "#dc2626" : (i >= stopAfter ? "#94a3b8" : "#2563eb");
        ctx.beginPath(); ctx.arc(sx, sy, st.blocked ? 6.2 : 5.0, 0, Math.PI * 2); ctx.fill();
        if (st.blocked) {
          ctx.fillStyle = "#dc2626"; ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText("✕ BLOCKED", Math.max(g1.pL + 32, Math.min(g1.pL + g1.pW - 32, sx)), sy - 11);
          ctx.textAlign = "left";
        } else if (st.hPump > 0 && i < stopAfter) {
          ctx.fillStyle = "#16a34a"; ctx.font = "700 9.5px 'IBM Plex Mono', monospace"; ctx.textAlign = "center";
          ctx.fillText("+" + st.hPump + "H⁺", sx, Math.min(g1.pT + g1.pH - 6, sy + 15));
          ctx.textAlign = "left";
        }
      });

      drawLabTopLegend(ctx, g1.pL + 4, 13, g1.pW - 4, [
        { color: be.uncoupled ? "#d97706" : (ptState.darkMode ? "#f87171" : "#7b1113"), text: "— " + be.donor.toUpperCase() + (be.uncoupled ? " (Heat!)" : " e⁻ Cascade") },
        { color: "#16a34a", text: "+H⁺ Pumped (" + be.activeH + "H⁺)" }
      ]);

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.2;
      ctx.strokeRect(g2.x, g2.y, g2.w, g2.h);
      ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
      ctx.fillText("PMF Δp = " + be.pmfMv.toFixed(0) + " mV (Min 180)", g2.x + 6, g2.y - 8);

      const maxMv = 280;
      const psiFrac = Math.min(1, be.effPsi / maxMv);
      const dphMv = 59.16 * be.effDph;
      const dphFrac = Math.min(1 - psiFrac, dphMv / maxMv);
      const thrFrac = 180 / maxMv;

      if (isNarrow) {
        const bw = g2.w - 20, bh = 16, bx = g2.x + 10, by = g2.y + 12;
        ctx.fillStyle = gridColor; ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = "#2563eb"; ctx.fillRect(bx, by, bw * psiFrac, bh);
        ctx.fillStyle = "#16a34a"; ctx.fillRect(bx + bw * psiFrac, by, bw * dphFrac, bh);
        const tx = bx + bw * thrFrac;
        ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(tx, by - 3); ctx.lineTo(tx, by + bh + 3); ctx.stroke();

        ctx.font = "600 9px 'IBM Plex Mono', monospace";
        ctx.fillStyle = "#2563eb"; ctx.fillText("Δψ " + be.effPsi.toFixed(0) + "mV", bx, by + bh + 13);
        ctx.fillStyle = "#16a34a"; ctx.fillText("ΔpH " + dphMv.toFixed(0) + "mV", bx + 84, by + bh + 13);
        ctx.fillStyle = textColor; ctx.fillText("O₂: " + Math.round(be.o2Rate * 100) + "% • P/O: " + be.poRatio.toFixed(2), bx, by + bh + 28);
      } else {
        const barW = Math.min(44, Math.max(28, g2.w * 0.19));
        const barH = Math.max(80, g2.h - 46);
        const bx = g2.x + 38, by = g2.y + 16;

        ctx.font = "600 9px 'IBM Plex Mono', monospace";
        ctx.textAlign = "right";
        [0, 100, 180, 280].forEach(function(mv) {
          const yy = by + barH * (1 - mv / maxMv);
          ctx.strokeStyle = mv === 180 ? "#dc2626" : gridColor;
          ctx.lineWidth = mv === 180 ? 1.6 : 1;
          ctx.beginPath(); ctx.moveTo(bx - 4, yy); ctx.lineTo(bx + barW + 4, yy); ctx.stroke();
          ctx.fillStyle = mv === 180 ? "#dc2626" : textColor;
          ctx.fillText(String(mv), bx - 7, yy + 3);
        });
        ctx.textAlign = "left";

        ctx.fillStyle = gridColor;
        ctx.fillRect(bx, by, barW, barH);
        const psiH = barH * psiFrac, dphH = barH * dphFrac;
        ctx.fillStyle = "#2563eb"; ctx.fillRect(bx, by + barH - psiH, barW, psiH);
        ctx.fillStyle = "#16a34a"; ctx.fillRect(bx, by + barH - psiH - dphH, barW, dphH);
        const ty = by + barH * (1 - thrFrac);
        ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.moveTo(bx - 5, ty); ctx.lineTo(bx + barW + 5, ty); ctx.stroke();
        ctx.fillStyle = textColor; ctx.font = "700 9px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("Δp (mV)", bx + barW / 2, by + barH + 16);
        ctx.textAlign = "left";

        const rx = bx + barW + 16;
        const rw = Math.max(54, g2.x + g2.w - rx - 12);
        const mH = 12;
        const rowsG2 = [
          { lbl: "Δψ (Elec.)", val: be.effPsi.toFixed(0) + " mV", frac: Math.min(1, be.effPsi / 220), col: "#2563eb" },
          { lbl: "59·ΔpH", val: dphMv.toFixed(0) + " mV", frac: Math.min(1, dphMv / 100), col: "#16a34a" },
          { lbl: "O₂ Rate", val: Math.round(be.o2Rate * 100) + "%", frac: Math.min(1, be.o2Rate / 2.4), col: be.uncoupled ? "#d97706" : (be.o2Rate < 0.25 ? "#dc2626" : "#0ea5e9") },
          { lbl: "P / O Yield", val: be.poRatio.toFixed(2), frac: Math.min(1, be.poRatio / 2.5), col: be.poRatio <= 0 ? "#dc2626" : "#16a34a" }
        ];
        const rStep = Math.min(50, (g2.h - 24) / rowsG2.length);
        rowsG2.forEach(function(item, idx) {
          const ry = g2.y + 18 + idx * rStep;
          ctx.fillStyle = textColor; ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
          ctx.fillText(item.lbl, rx, ry);
          ctx.font = "700 9.5px 'IBM Plex Mono', monospace"; ctx.textAlign = "right";
          ctx.fillText(item.val, rx + rw, ry);
          ctx.textAlign = "left";
          ctx.fillStyle = gridColor;
          ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(rx, ry + 5, rw, mH, 3); else ctx.rect(rx, ry + 5, rw, mH); ctx.fill();
          ctx.fillStyle = item.col;
          ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(rx, ry + 5, Math.max(4, rw * item.frac), mH, 3); else ctx.rect(rx, ry + 5, Math.max(4, rw * item.frac), mH); ctx.fill();
        });
      }

      vlabState.hoverSolver = function(px, py) {
        if (px < g1.pL || px > g1.pL + g1.pW || py < g1.pT || py > g1.pT + g1.pH) return null;
        let bestIdx = 0, minD = Infinity;
        stages.forEach(function(st, i) { const d = Math.abs(px - toX(i)); if (d < minD) { minD = d; bestIdx = i; } });
        const st = stages[bestIdx];
        return {
          x: toX(bestIdx), y: toY(st.cumDg), dotColor: st.blocked ? "#dc2626" : "#2563eb",
          padL: g1.pL, padR: W - (g1.pL + g1.pW), padT: g1.pT, padB: H - (g1.pT + g1.pH),
          lines: [st.name + " (E′° = " + (st.e0 >= 0 ? "+" : "") + st.e0.toFixed(3) + " V)", "Cumul. ΔG′ = " + st.cumDg.toFixed(1) + " kJ/mol" + (st.hPump ? (" • " + st.hPump + "H⁺") : "")]
        };
      };
      return;
    }

    // Sub-Lab 4: Nucleic Acids (DNA Melting Curve & Purity)
    if (linkBtn) {
      linkBtn.style.display = "inline-flex";
      const span = linkBtn.querySelector("span");
      if (span) span.textContent = "Convert / Dilute DNA";
    }
    const gc = Math.max(20, Math.min(80, parseFloat(document.getElementById("bioNaGcNum").value) || 52));
    const saltMm = Math.max(10, parseFloat(document.getElementById("bioNaSalt").value) || 150);
    const bp = Math.max(12, parseFloat(document.getElementById("bioNaLen").value) || 40);
    const form = Math.max(0, Math.min(50, parseFloat(document.getElementById("bioNaForm").value) || 0));
    const a260 = Math.max(0.01, parseFloat(document.getElementById("bioNaA260").value) || 1.20);
    const a280 = Math.max(0.01, parseFloat(document.getElementById("bioNaA280").value) || 0.65);
    const showDeriv = Boolean(document.getElementById("bioNaShowDeriv").checked);

    const tm = 81.5 + 16.6 * Math.log10(saltMm / 1000) + 0.41 * gc - 500 / bp - 0.63 * form;
    const tmK = tm + 273.15;
    const dH = (7.5 + 0.025 * gc) * Math.min(bp, 45) * 1000;
    const dG37 = (dH / 1000) * (1 - 310.15 / tmK);
    const ratio260280 = a260 / a280;
    const dnaConc = a260 * 50;
    const purityTag = ratio260280 < 1.7 ? "Protein contam." : (ratio260280 > 2.0 ? "RNA-rich" : "Pure dsDNA");
    const naBadge = ratio260280 >= 1.75 && ratio260280 <= 2.0
      ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Pure dsDNA (A₂₆₀/A₂₈₀)</span>"
      : '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " " + purityTag + "</span>";

    function thetaAt(tc) {
      const tk = tc + 273.15;
      return 1 / (1 + Math.exp((dH / 8.3144626) * (1 / tk - 1 / tmK)));
    }

    out.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Sample Purity</span>' + naBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">T<sub>m</sub></div><div class="res-metric-val">' + tm.toFixed(1) + " °C</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">[dsDNA]</div><div class="res-metric-val">' + dnaConc.toFixed(0) + " µg/mL</div></div>" +
      "</div>";

    setLabDynamicEq(
      "<span><strong>T<sub>m</sub> =</strong> 81.5 + 16.6·log<sub>10</sub>[Na<sup>+</sup>] + 0.41(%GC) − 500/N − 0.63(%Form)</span>" +
      '<span class="mono">ΔG°<sub>37</sub> = ' + dG37.toFixed(1) + " kJ/mol • A₂₆₀/A₂₈₀ = " + ratio260280.toFixed(2) + "</span>"
    );

    setLabChallenge(
      "Pin a <strong>52% GC</strong> duplex in <strong>150 mM Na⁺</strong>, then add <strong>30% Formamide</strong> (or lower [Na⁺] to 15 mM) to observe how destabilizing cosolvents shift T<sub>m</sub>.",
      "Load 30% Formamide Shift",
      function() {
        document.getElementById("bioNaForm").value = "30";
        renderActiveVLab();
      }
    );

    conceptTitle.innerHTML = "DNA UV Hyperchromic Shift &amp; T<sub>m</sub> Thermodynamics";
    conceptText.innerHTML =
      "Denaturing dsDNA unstacks bases (~38% A<sub>260</sub> hyperchromicity); higher %GC and [Na⁺] stabilize the duplex while formamide lowers T<sub>m</sub>.";

    const minT = Math.min(20, Math.floor((tm - 20) / 10) * 10);
    const maxT = Math.max(105, Math.ceil((tm + 15) / 10) * 10);
    const padL = 56, padR = showDeriv ? 50 : 22, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
    const toX = function(tv) { return padL + ((tv - minT) / (maxT - minT)) * plotW; };
    const toY = function(relA) { return padT + plotH - ((relA - 1.0) / 0.4) * plotH; };

    // Shaded cooperative melt window (Tm +- 4 C)
    ctx.fillStyle = "rgba(217, 119, 6, 0.08)";
    const mxL = Math.max(padL, toX(tm - 4)), mxR = Math.min(padL + plotW, toX(tm + 4));
    if (mxR > mxL) ctx.fillRect(mxL, padT, mxR - mxL, plotH);

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const y = padT + plotH - (i / 4) * plotH;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
      ctx.fillText((1.0 + 0.1 * i).toFixed(1), padL - 7, y + 3.5);
    }
    ctx.textAlign = "center";
    for (let i = 0; i <= 4; i++) {
      const tv = minT + ((maxT - minT) / 4) * i, x = toX(tv);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(tv.toFixed(0), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Temperature (°C)", "Relative Absorbance (A₂₆₀)", textColor);

    let maxD = 1e-4;
    if (showDeriv) {
      const dPts = [];
      for (let i = 0; i <= 80; i++) {
        const tv = minT + ((maxT - minT) / 80) * i;
        const d = (0.38 * (thetaAt(tv + 0.4) - thetaAt(tv - 0.4))) / 0.8;
        dPts.push({ t: tv, d: d });
        if (d > maxD) maxD = d;
      }
      ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2.0; ctx.beginPath();
      dPts.forEach(function(pt, idx) {
        const x = toX(pt.t), y = padT + plotH - (pt.d / maxD) * (plotH * 0.82);
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, 0, maxD / 0.82, "dA₂₆₀/dT", "#2563eb", 4);
    }

    drawLabGhostCurve(ctx, toX, toY);
    const dnaPts = [];
    ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.6; ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const tv = minT + ((maxT - minT) / 80) * i, relA = 1.0 + 0.38 * thetaAt(tv);
      dnaPts.push({ x: tv, y: relA });
      if (i === 0) ctx.moveTo(toX(tv), toY(relA)); else ctx.lineTo(toX(tv), toY(relA));
    }
    ctx.stroke();
    vlabState.ghostCandidate = { lab: "biomolecules", label: "Baseline Melt", points: dnaPts };

    const tmX = toX(Math.max(minT, Math.min(maxT, tm)));
    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "#d97706";
    ctx.beginPath(); ctx.moveTo(tmX, padT); ctx.lineTo(tmX, padT + plotH); ctx.stroke();
    ctx.restore();
    const naLeg = [{ color: ptState.darkMode ? "#f87171" : "#7b1113", text: "— Rel. A₂₆₀" }];
    if (showDeriv) naLeg.push({ color: "#2563eb", text: "— dA₂₆₀/dT" });
    naLeg.push({ color: "#d97706", text: "Tₘ = " + tm.toFixed(1) + "°C" });
    drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, naLeg);

    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const ht = Math.max(minT, Math.min(maxT, minT + ((px - padL) / plotW) * (maxT - minT)));
      const th = thetaAt(ht), relA = 1.0 + 0.38 * th;
      const dVal = (0.38 * (thetaAt(ht + 0.4) - thetaAt(ht - 0.4))) / 0.8;
      return {
        x: toX(ht), y: toY(relA), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
        lines: ["T = " + ht.toFixed(1) + " °C • Rel. A₂₆₀ = " + relA.toFixed(3), (th * 100).toFixed(1) + "% melted" + (showDeriv ? " • dA/dT=" + dVal.toFixed(3) : "")]
      };
    };
  }
