"use strict";

  const CHROM_COMPOUNDS = {
    hexane:        { name: "n-Hexane",       short: "Hex",  pol: 8,  color: "#2563eb" },
    anthracene:    { name: "Anthracene",     short: "Anth", pol: 15, color: "#1e40af" },
    naphthalene:   { name: "Naphthalene",    short: "Naph", pol: 18, color: "#1d4ed8" },
    toluene:       { name: "Toluene",        short: "Tol",  pol: 26, color: "#2563eb" },
    o_xylene:      { name: "o-Xylene",       short: "Xyl",  pol: 27, color: "#0284c7" },
    anisole:       { name: "Anisole",        short: "Anis", pol: 36, color: "#0891b2" },
    nitrobenzene:  { name: "Nitrobenzene",   short: "NBz",  pol: 43, color: "#0d9488" },
    ethyl_acetate: { name: "Ethyl Acetate",  short: "EtOAc",pol: 48, color: "#16a34a" },
    acetone:       { name: "Acetone",        short: "Acet", pol: 58, color: "#059669" },
    phenol:        { name: "Phenol",         short: "PhOH", pol: 72, color: "#d97706" },
    aspirin:       { name: "Aspirin",        short: "ASA",  pol: 75, color: "#ea580c" },
    caffeine:      { name: "Caffeine",       short: "Caff", pol: 78, color: "#dc2626" },
    benzoic_acid:  { name: "Benzoic Acid",   short: "BzOH", pol: 88, color: "#b91c1c" },
    fructose:      { name: "D-Fructose",     short: "Fru",  pol: 93, color: "#9333ea" },
    glucose:       { name: "D-Glucose",      short: "Glc",  pol: 94, color: "#7c3aed" },
    sucrose:       { name: "Sucrose",        short: "Suc",  pol: 97, color: "#6d28d9" }
  };

  function getDrawnStructurePolarity() {
    if (!molState.atoms.length) return null;
    let tpsa = 0, heavy = molState.atoms.length;
    const bondSum = {};
    molState.atoms.forEach(function(a) { bondSum[a.id] = 0; });
    molState.bonds.forEach(function(b) {
      const o = typeof b.order === "number" ? b.order : 1;
      bondSum[b.a] = (bondSum[b.a] || 0) + o;
      bondSum[b.b] = (bondSum[b.b] || 0) + o;
    });
    molState.atoms.forEach(function(a) {
      const impH = Math.max(0, (VALENCES[a.element] || 4) - (bondSum[a.id] || 0) + (a.charge || 0));
      if (a.element === "O") tpsa += impH > 0 ? 20.23 : 17.07;
      if (a.element === "N") tpsa += impH > 0 ? 26.02 : 12.03;
    });
    const polIdx = Math.max(8, Math.min(95, Math.round(15 + (tpsa / Math.max(1, heavy)) * 3.8)));
    const name = (document.getElementById("iupacNameOut").textContent || "Drawn").slice(0, 18);
    return { name: name + " (★)", short: "★", pol: polIdx, color: "#dc2626" };
  }

  function getChromAnalytes() {
    const keyA = document.getElementById("chromAnalyteA")?.value || "toluene";
    const keyB = document.getElementById("chromAnalyteB")?.value || "ethyl_acetate";
    const keyC = document.getElementById("chromAnalyteC")?.value || "caffeine";

    const list = [];
    const a = CHROM_COMPOUNDS[keyA] || CHROM_COMPOUNDS.toluene;
    const b = CHROM_COMPOUNDS[keyB] || CHROM_COMPOUNDS.ethyl_acetate;
    list.push({ slot: "A", name: a.name, pol: a.pol, color: "#2563eb" });
    list.push({ slot: "B", name: b.name, pol: b.pol, color: "#16a34a" });

    if (keyC === "drawn") {
      const drawn = getDrawnStructurePolarity();
      if (drawn) list.push({ slot: "★", name: drawn.name, pol: drawn.pol, color: "#dc2626" });
    } else if (keyC !== "none" && CHROM_COMPOUNDS[keyC]) {
      const c = CHROM_COMPOUNDS[keyC];
      list.push({ slot: "C", name: c.name, pol: c.pol, color: "#dc2626" });
    }
    return list;
  }

  function computeChromData() {
    const mode = document.getElementById("chromStationary").value;
    const elutionMode = document.getElementById("chromElutionMode")?.value || "isocratic";
    const isGrad = elutionMode === "gradient";
    const solvPol = parseFloat(document.getElementById("chromSolvNum").value) || 45;
    const gradStart = parseFloat(document.getElementById("chromGradStartNum")?.value) || 15;
    const gradEnd = parseFloat(document.getElementById("chromGradEndNum")?.value) || 90;
    const gradTime = Math.max(3, parseFloat(document.getElementById("chromGradTimeNum")?.value) || 12);
    const colLen = parseFloat(document.getElementById("chromLenNum").value) || 25;
    const flow = parseFloat(document.getElementById("chromFlowNum").value) || 1.0;

    const analytes = getChromAnalytes();
    const t0 = (colLen * 0.25) / flow;
    const platesN = Math.round((colLen * 320) / (1 + 0.25 * Math.pow(flow - 1.2, 2)));

    function rfAt(pol, eluPol) {
      const raw = mode === "normal"
        ? (0.08 + 0.84 * (eluPol / (eluPol + pol * 0.9)))
        : (0.08 + 0.84 * ((eluPol + pol) / 200));
      return Math.max(0.05, Math.min(0.95, raw));
    }

    function polAtTime(t) {
      if (!isGrad) return solvPol;
      const frac = Math.max(0, Math.min(1, t / gradTime));
      return gradStart + (gradEnd - gradStart) * frac;
    }

    const computed = analytes.map(function(a) {
      const tlcPol = isGrad ? gradStart : solvPol;
      const rf = rfAt(a.pol, tlcPol);
      let tr = t0 / rf;
      let widthScale = 1.0;

      if (isGrad) {
        let dist = 0, t = 0;
        const dt = 0.04;
        while (dist < 1.0 && t < 180) {
          dist += (rfAt(a.pol, polAtTime(t + dt * 0.5)) / t0) * dt;
          t += dt;
        }
        tr = t;
        const rfElute = rfAt(a.pol, polAtTime(tr));
        widthScale = Math.max(0.48, Math.min(1.15, rf / Math.max(0.05, rfElute)));
      }
      return { slot: a.slot, name: a.name, pol: a.pol, rf: rf, tr: tr, widthScale: widthScale, color: a.color };
    });

    const sortedByTr = computed.slice().sort(function(a, b) { return a.tr - b.tr; });
    function pairRs(p1, p2) {
      const w1 = ((4 * p1.tr) / Math.sqrt(platesN)) * p1.widthScale;
      const w2 = ((4 * p2.tr) / Math.sqrt(platesN)) * p2.widthScale;
      return (2 * (p2.tr - p1.tr)) / ((w1 + w2) || 0.1);
    }
    let rs = Infinity;
    for (let k = 0; k < sortedByTr.length - 1; k++) rs = Math.min(rs, pairRs(sortedByTr[k], sortedByTr[k + 1]));
    if (!Number.isFinite(rs)) rs = 0;

    return {
      mode: mode, elutionMode: elutionMode, isGrad: isGrad,
      solvPol: solvPol, gradStart: gradStart, gradEnd: gradEnd, gradTime: gradTime,
      colLen: colLen, flow: flow, t0: t0, platesN: platesN,
      computed: computed, sortedByTr: sortedByTr, rs: rs, polAtTime: polAtTime
    };
  }

  function getKineticsParams() {
    const order = parseInt(document.getElementById("kinOrder").value, 10);
    const catOn = document.getElementById("kinCatalyst").value === "on";
    const kBase = parseFloat(document.getElementById("kinKNum").value) || 0.05;
    const temp = parseFloat(document.getElementById("kinTempNum").value) || 298;
    const a0 = parseFloat(document.getElementById("kinA0Num").value) || 1.0;
    const ea = catOn ? 42000 : 65000;
    const kEff = kBase * Math.exp((-ea / 8.314) * (1 / temp - 1 / 298));
    const halfLife = order === 0 ? a0 / (2 * kEff) : (order === 1 ? Math.LN2 / kEff : 1 / (kEff * a0));
    const maxT = order === 0
      ? Math.max(5, Math.min(200, halfLife * 2.0))
      : Math.max(10, Math.min(200, halfLife * 4));
    return { order: order, ea: ea, kEff: kEff, a0: a0, halfLife: halfLife, maxT: maxT };
  }

  function renderChromatographyLab(ctx, W, H, textColor, gridColor) {
    if (vlabState.chromSub === "gc") { renderGcLab(ctx, W, H, textColor, gridColor); return; }
    if (vlabState.chromSub === "affinity") { renderAffinityLab(ctx, W, H, textColor, gridColor); return; }
    if (vlabState.chromSub === "sec") { renderSecLab(ctx, W, H, textColor, gridColor); return; }
    const cd = computeChromData();
    const isGrad = cd.isGrad, platesN = cd.platesN, computed = cd.computed, sortedByTr = cd.sortedByTr, rs = cd.rs;
    const flow = cd.flow, t0 = cd.t0;
    const drawnMissing = document.getElementById("chromAnalyteC")?.value === "drawn" && !molState.atoms.length;

    const sepBadge = rs >= 1.5
      ? '<span class="lab-status-pill ok"><span>Baseline Resolved (R<sub>s</sub> ≥ 1.5) ✓</span></span>'
      : (rs >= 1.0
        ? '<span class="lab-status-pill warn">Partial Overlap ⚠</span>'
        : '<span class="lab-status-pill bad"><span>Inconclusive / Co-Eluting (R<sub>s</sub> &lt; 1.0) ✕</span></span>');
    
    document.getElementById("chromReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Resolution</span>' + sepBadge +
      "</div>" +
      '<div class="res-grid" style="grid-template-columns:1fr;">' +
        '<div class="res-metric"><div class="res-metric-label">TLC R<sub>f</sub> (' + (isGrad ? cd.gradStart + "%" : cd.solvPol + "%") + ')</div><div class="res-metric-val">' +
          computed.map(function(c) { return c.rf.toFixed(2); }).join(" / ") + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">N / Min R<sub>s</sub></div><div class="res-metric-val">' +
          platesN.toLocaleString() + " / " + rs.toFixed(2) + "</div></div>" +
      "</div>" +
      '<div class="res-note">Retention (t<sub>r</sub>): ' +
      computed.map(function(c) {
        return '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + c.color + ';margin-right:3px;"></span><strong>' + c.slot + " (" + c.name + ")</strong> " + c.tr.toFixed(2) + "m";
      }).join(" &nbsp;•&nbsp; ") +
      (rs < 1.0 ? '<br><span style="color:#d97706;">Co-eluting pair: adjust polarity, lengthen column, switch phase, or use Gradient/specialized media.</span>' : "") +
      (drawnMissing ? '<br><span style="color:#d97706;">Draw a molecule in Structure Builder to plot Analyte ★.</span>' : "") + "</div>";

    setLabDynamicEq(
      "<span><strong>" + (isGrad ? "Gradient Column:" : "Van Deemter:") + "</strong> N = " + platesN.toLocaleString() + " • t<sub>0</sub> = " + t0.toFixed(2) + " min" + (isGrad ? (" • Ramp " + cd.gradStart + "%→" + cd.gradEnd + "%") : "") + "</span>" +
      '<span class="mono">R<sub>s,min</sub> = ' + rs.toFixed(2) + " • u = " + flow.toFixed(1) + " mL/min</span>"
    );

    setLabChallenge(
      "<strong>Challenge:</strong> Compare closely-eluting <strong>Toluene &amp; o-Xylene</strong> or <strong>D-Glucose &amp; D-Fructose</strong>, or try separating <strong>Naphthalene + Benzoic Acid</strong> with Gradient Elution.",
      "Load Co-Eluting Pair",
      function() {
        document.getElementById("chromStationary").value = "normal";
        document.getElementById("chromElutionMode").value = "isocratic";
        document.getElementById("chromIsoMobileWrap").style.display = "block";
        document.getElementById("chromGradMobileWrap").style.display = "none";
        document.getElementById("chromAnalyteA").value = "naphthalene";
        document.getElementById("chromAnalyteB").value = "toluene";
        document.getElementById("chromAnalyteC").value = "none";
        document.getElementById("chromSolv").value = "25";
        document.getElementById("chromSolvNum").value = "25";
        setChromMoreExpanded(true);
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").innerHTML = "Partitioning, Retention Factor (R<sub>f</sub>) &amp; Gradient Elution";
    document.getElementById("labConceptText").innerHTML =
      "Standard TLC runs isocratically at a fixed mobile phase (Start % during column gradient mode), while Column Gradient Elution ramps solvent strength over time to sharpen and elute strongly retained bands.";

    const prog = vlabState.chromProgress;
    const isNarrow = W < 440;

    if (isNarrow) {
      const tlcX = 16, tlcY = 24, tlcW = W - 32, tlcH = 92;
      ctx.strokeStyle = textColor; ctx.lineWidth = 1.6;
      ctx.strokeRect(tlcX, tlcY, tlcW, tlcH);

      const originX = tlcX + 26;
      const frontX = originX + (tlcW - 44) * prog;
      ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#38bdf8";
      ctx.beginPath(); ctx.moveTo(frontX, tlcY + 6); ctx.lineTo(frontX, tlcY + tlcH - 6); ctx.stroke();
      ctx.strokeStyle = textColor;
      ctx.beginPath(); ctx.moveTo(originX, tlcY + 6); ctx.lineTo(originX, tlcY + tlcH - 6); ctx.stroke();
      ctx.restore();

      ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif"; ctx.fillStyle = textColor;
      ctx.fillText(isGrad ? ("TLC (ISOCRATIC " + cd.gradStart + "%)") : "TLC PLATE (HORIZONTAL)", tlcX, tlcY - 7);

      computed.forEach(function(c, idx) {
        const spotY = tlcY + 16 + idx * ((tlcH - 32) / Math.max(1, computed.length - 1));
        const spotX = originX + (frontX - originX) * c.rf;
        ctx.fillStyle = c.color;
        ctx.beginPath(); ctx.arc(spotX, spotY, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = textColor; ctx.fillText(c.slot, tlcX + 8, spotY + 3.5);
      });

      const padL = 32, padR = isGrad ? 38 : 16, padT = 148, padB = 40;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const maxT = Math.max(15, sortedByTr[sortedByTr.length - 1].tr * 1.25);

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
      ctx.fillText(isGrad ? "GRADIENT ELUTION" : "ELUTION CHROMATOGRAM", padL, padT - 8);

      ctx.textAlign = "center"; ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
      for (let i = 0; i <= 4; i++) {
        const tVal = (maxT / 4) * i;
        const x = padL + (tVal / maxT) * plotW;
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(tVal.toFixed(1), x, padT + plotH + 15);
      }
      ctx.textAlign = "left";
      drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Retention Time (min)", "Signal", textColor);

      if (isGrad) {
        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#d97706"; ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let px = 0; px <= plotW; px += 4) {
          const t = (px / plotW) * maxT;
          const y = padT + plotH - (cd.polAtTime(t) / 100) * (plotH * 0.85);
          if (px === 0) ctx.moveTo(padL + px, y); else ctx.lineTo(padL + px, y);
        }
        ctx.stroke(); ctx.restore();
        drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, 0, 100, "% Pol", "#d97706", 2);
      }

      const curMaxTime = maxT * prog;
      computed.forEach(function(c) {
        const sigma = (c.tr / Math.sqrt(platesN)) * c.widthScale;
        ctx.strokeStyle = c.color; ctx.lineWidth = 2.3; ctx.beginPath();
        let started = false;
        for (let px = 0; px <= plotW; px += 2) {
          const t = (px / plotW) * maxT;
          if (t > curMaxTime) break;
          const height = Math.exp(-0.5 * Math.pow((t - c.tr) / Math.max(0.14, sigma), 2));
          const y = padT + plotH - height * (plotH * 0.85);
          if (!started) { ctx.moveTo(padL + px, y); started = true; } else ctx.lineTo(padL + px, y);
        }
        ctx.stroke();
      });
      const toMobX = function(t) { return padL + (t / maxT) * plotW; };
      const toMobY = function(h) { return padT + plotH - h * (plotH * 0.85); };
      vlabState.hoverSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
        const ht = Math.max(0, Math.min(maxT, ((px - padL) / plotW) * maxT));
        let best = computed[0], bestDist = Infinity;
        computed.forEach(function(c) { const d = Math.abs(c.tr - ht); if (d < bestDist) { bestDist = d; best = c; } });
        const sig = (best.tr / Math.sqrt(platesN)) * best.widthScale;
        const valH = Math.exp(-0.5 * Math.pow((ht - best.tr) / Math.max(0.14, sig), 2));
        return {
          x: toMobX(ht), y: toMobY(valH), dotColor: best.color, padL: padL, padR: padR, padT: padT, padB: padB,
          lines: [best.slot + " (" + best.name + "): Rf=" + best.rf.toFixed(2), "t=" + ht.toFixed(2) + "m (tr=" + best.tr.toFixed(2) + "m)" + (isGrad ? (" • " + cd.polAtTime(ht).toFixed(0) + "%") : "")]
        };
      };
      return;
    }

    const tlcX = 16, tlcY = 24, tlcW = 115, tlcH = H - 64;
    ctx.strokeStyle = textColor; ctx.lineWidth = 1.6;
    ctx.strokeRect(tlcX, tlcY, tlcW, tlcH);

    const originY = tlcY + tlcH - 22;
    const frontY = originY - (tlcH - 36) * prog;
    ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#38bdf8";
    ctx.beginPath(); ctx.moveTo(tlcX + 6, frontY); ctx.lineTo(tlcX + tlcW - 6, frontY); ctx.stroke();
    ctx.strokeStyle = textColor;
    ctx.beginPath(); ctx.moveTo(tlcX + 6, originY); ctx.lineTo(tlcX + tlcW - 6, originY); ctx.stroke();
    ctx.restore();

    ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif"; ctx.fillStyle = textColor;
    ctx.fillText(isGrad ? ("TLC (" + cd.gradStart + "% ISO)") : "TLC PLATE", tlcX + (isGrad ? 16 : 28), tlcY - 7);

    computed.forEach(function(c, idx) {
      const spotX = tlcX + 22 + idx * ((tlcW - 44) / Math.max(1, computed.length - 1));
      const spotY = originY - (originY - frontY) * c.rf;
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(spotX, spotY, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = textColor; ctx.fillText(c.slot, spotX - 4, originY + 13);
    });

    const padL = 165, padR = isGrad ? 44 : 20, padT = 24, padB = 40;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxT = Math.max(15, sortedByTr[sortedByTr.length - 1].tr * 1.25);

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText(isGrad ? "COLUMN GRADIENT CHROMATOGRAM" : "ELUTION CHROMATOGRAM", padL, tlcY - 7);

    ctx.textAlign = "center"; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
    for (let i = 0; i <= 5; i++) {
      const tVal = (maxT / 5) * i;
      const x = padL + (tVal / maxT) * plotW;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(tVal.toFixed(1), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Retention Time (min)", "", textColor);

    if (isGrad) {
      ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#d97706"; ctx.lineWidth = 1.7;
      ctx.beginPath();
      for (let px = 0; px <= plotW; px += 4) {
        const t = (px / plotW) * maxT;
        const y = padT + plotH - (cd.polAtTime(t) / 100) * (plotH * 0.85);
        if (px === 0) ctx.moveTo(padL + px, y); else ctx.lineTo(padL + px, y);
      }
      ctx.stroke(); ctx.restore();
      drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, 0, 100, "Gradient (%)", "#d97706", 4);
    }

    const curMaxTime = maxT * prog;
    computed.forEach(function(c) {
      const sigma = (c.tr / Math.sqrt(platesN)) * c.widthScale;
      ctx.strokeStyle = c.color; ctx.lineWidth = 2.4; ctx.beginPath();
      let started = false;
      for (let px = 0; px <= plotW; px += 2) {
        const t = (px / plotW) * maxT;
        if (t > curMaxTime) break;
        const height = Math.exp(-0.5 * Math.pow((t - c.tr) / Math.max(0.14, sigma), 2));
        const y = padT + plotH - height * (plotH * 0.85);
        if (!started) { ctx.moveTo(padL + px, y); started = true; } else ctx.lineTo(padL + px, y);
      }
      ctx.stroke();
    });

    const toChX = function(t) { return padL + (t / maxT) * plotW; };
    const toChY = function(h) { return padT + plotH - h * (plotH * 0.85); };
    drawLabGhostCurve(ctx, toChX, toChY);

    const ghostCh = [];
    for (let i = 0; i <= 80; i++) {
      const t = (maxT / 80) * i;
      let sumH = 0;
      computed.forEach(function(c) {
        const sigma = (c.tr / Math.sqrt(platesN)) * c.widthScale;
        sumH = Math.max(sumH, Math.exp(-0.5 * Math.pow((t - c.tr) / Math.max(0.14, sigma), 2)));
      });
      ghostCh.push({ x: t, y: sumH });
    }
    vlabState.ghostCandidate = { lab: "chrom", label: "Baseline Elution", points: ghostCh };

    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const ht = Math.max(0, Math.min(maxT, ((px - padL) / plotW) * maxT));
      let best = computed[0], bestDist = Infinity;
      computed.forEach(function(c) { const d = Math.abs(c.tr - ht); if (d < bestDist) { bestDist = d; best = c; } });
      const sig = (best.tr / Math.sqrt(platesN)) * best.widthScale;
      const valH = Math.exp(-0.5 * Math.pow((ht - best.tr) / Math.max(0.14, sig), 2));
      return {
        x: toChX(ht), y: toChY(valH), dotColor: best.color, padL: padL, padR: padR, padT: padT, padB: padB,
        lines: [
          best.slot + " (" + best.name + "): Rf=" + best.rf.toFixed(2),
          "t=" + ht.toFixed(2) + "m (tr=" + best.tr.toFixed(2) + "m, w=" + (4 * sig).toFixed(2) + "m)" + (isGrad ? (" • " + cd.polAtTime(ht).toFixed(0) + "%") : "")
        ]
      };
    };
  }
  
  function renderKineticsLab(ctx, W, H, textColor, gridColor) {
    const kp = getKineticsParams();
    const order = kp.order, ea = kp.ea, kEff = kp.kEff, a0 = kp.a0, halfLife = kp.halfLife, maxT = kp.maxT;
    const catOn = document.getElementById("kinCatalyst").value === "on";
    const temp = parseFloat(document.getElementById("kinTempNum").value) || 298;

    function concAt(t) {
      if (order === 0) return Math.max(0, a0 - kEff * t);
      if (order === 1) return a0 * Math.exp(-kEff * t);
      return a0 / (1 + kEff * a0 * t);
    }
    function rateAt(c) { return kEff * Math.pow(Math.max(0, c), order); }

    const tHalf2 = order === 0 ? (halfLife * 1.5) : (order === 1 ? (halfLife * 2) : (halfLife * 3));
    const speedBadge = halfLife < 10
      ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Fast (t₁/₂ &lt; 10 s)</span>"
      : (halfLife <= 60
        ? '<span class="lab-status-pill warn">Moderate Half-Life</span>'
        : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Slow Decay</span>");

    document.getElementById("kinReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Kinetics Regime (' + (catOn ? "Catalyzed" : "Uncatalyzed") + ")</span>" + speedBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Rate k(T)</div><div class="res-metric-val">' + formatLabNumberHtml(kEff, 3) + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Half-Life</sub></div><div class="res-metric-val">' + halfLife.toFixed(2) + " s</div></div>" +
      "</div>";

    const eqStr = order === 0
      ? "[A]<sub>t</sub> = [A]<sub>0</sub> − kt"
      : (order === 1 ? "[A]<sub>t</sub> = [A]<sub>0</sub>·e<sup>−kt</sup>" : "1/[A]<sub>t</sub> = 1/[A]<sub>0</sub> + kt");
    setLabDynamicEq(
      "<span><strong>Integrated Law (" + order + "°):</strong> " + eqStr + "</span>" +
      '<span class="mono">r₀ = ' + formatLabNumberHtml(rateAt(a0), 3) + " M/s • E<sub>a</sub> = " + (ea / 1000) + " kJ/mol • " + temp + " K • 2nd t₁/₂ = " + (tHalf2 - halfLife).toFixed(1) + " s</span>"
    );

    setLabChallenge(
      "Pin <strong>1st-Order</strong> at [A]₀ = 1.0 M, then switch to <strong>2nd-Order</strong> with the same k₀ to observe how the 2nd half-life stretches relative to the 1st.",
      "Load 2nd-Order Comparison",
      function() {
        document.getElementById("kinOrder").value = "2";
        document.getElementById("kinCatalyst").value = "off";
        document.getElementById("kinTemp").value = "298";
        document.getElementById("kinTempNum").value = "298";
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "Integrated Rate Laws, Half-Life Scaling & Arrhenius Dependence";
    document.getElementById("labConceptText").textContent =
      "Dashed amber lines mark the 1st and 2nd half-lives (50% and 25% remaining); the right plot confirms linearity for the selected reaction order.";

    const isNarrow = W < 460;
    const animT = Math.min(maxT, vlabState.kinTime);
    const curA = concAt(animT);
    const rightTitle = order === 0 ? "[A] vs. Time (Linear)" : (order === 1 ? "ln[A] vs. Time (Linear)" : "1/[A] vs. Time (Linear)");

    const kinPts = [];
    for (let i = 0; i <= 60; i++) {
      const t = (maxT / 60) * i;
      kinPts.push({ x: t, y: concAt(t) });
    }
    vlabState.ghostCandidate = { lab: "kinetics", label: "Baseline [A]", points: kinPts };

    if (isNarrow) {
      const pL = 52, pR = 16, pW = W - pL - pR;
      const h1 = (H - 104) / 2;
      const t1 = 22, t2 = t1 + h1 + 42;
      const toX1 = function(t) { return pL + (t / maxT) * pW; };
      const toY1 = function(c) { return t1 + h1 - (c / a0) * h1; };

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
      ctx.fillText("[A] vs. Time (t=" + animT.toFixed(1) + "s, " + ((curA / a0) * 100).toFixed(0) + "% left)", pL, 12);
      ctx.font = "600 10px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
      for (let i = 0; i <= 3; i++) {
        const y = t1 + (h1 / 3) * i;
        ctx.beginPath(); ctx.moveTo(pL, y); ctx.lineTo(pL + pW, y); ctx.stroke();
        ctx.fillText((a0 * (1 - i / 3)).toFixed(2), pL - 6, y + 3.5);
      }
      ctx.textAlign = "left";
      drawLabGhostCurve(ctx, toX1, toY1);
      ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.4; ctx.beginPath();
      kinPts.forEach(function(pt, idx) {
        if (idx === 0) ctx.moveTo(toX1(pt.x), toY1(pt.y)); else ctx.lineTo(toX1(pt.x), toY1(pt.y));
      });
      ctx.stroke();
      ctx.fillStyle = "#d97706";
      ctx.beginPath(); ctx.arc(toX1(animT), toY1(curA), 5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = textColor; ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
      ctx.fillText(rightTitle, pL, t2 - 8);
      const vals = [];
      for (let i = 0; i <= 50; i++) {
        const t = (maxT / 50) * i, c = Math.max(1e-4, concAt(t));
        vals.push(order === 0 ? c : (order === 1 ? Math.log(c) : 1 / c));
      }
      const minV = Math.min.apply(null, vals), maxV = Math.max.apply(null, vals), spanV = Math.max(0.1, maxV - minV);
      ctx.strokeStyle = gridColor; ctx.font = "600 10px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
      for (let i = 0; i <= 3; i++) {
        const y = t2 + (h1 / 3) * i;
        ctx.beginPath(); ctx.moveTo(pL, y); ctx.lineTo(pL + pW, y); ctx.stroke();
        ctx.fillText((maxV - (spanV / 3) * i).toFixed(1), pL - 6, y + 3.5);
      }
      ctx.textAlign = "left";
      ctx.strokeStyle = ptState.darkMode ? "#4ade80" : "#1b5e20"; ctx.lineWidth = 2.4; ctx.beginPath();
      vals.forEach(function(v, idx) {
        const x = pL + (idx / 50) * pW, y = t2 + h1 - ((v - minV) / spanV) * h1;
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.textAlign = "center";
      for (let k = 0; k <= 4; k++) {
        ctx.fillStyle = textColor;
        ctx.fillText(((maxT / 4) * k).toFixed(0), pL + (k / 4) * pW, t2 + h1 + 13);
      }
      ctx.fillStyle = textColor; ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
      ctx.fillText("Time (s)", pL + pW / 2, t2 + h1 + 27);
      ctx.textBaseline = "middle";
      ctx.save();
      ctx.translate(12, t1 + h1 / 2); ctx.rotate(-Math.PI / 2);
      ctx.fillText("[A] (M)", 0, 0);
      ctx.restore();
      ctx.save();
      ctx.translate(12, t2 + h1 / 2); ctx.rotate(-Math.PI / 2);
      ctx.fillText(order === 0 ? "[A] (M)" : (order === 1 ? "ln[A]" : "1/[A]"), 0, 0);
      ctx.restore();
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
      
      vlabState.hoverSolver = function(px, py) {
        if (px < pL || px > pL + pW) return null;
        const ht = Math.max(0, Math.min(maxT, ((px - pL) / pW) * maxT));
        const hc = concAt(ht);
        if (py >= t1 && py <= t1 + h1) {
          return { x: toX1(ht), y: toY1(hc), dotColor: "#7b1113", padL: pL, padR: pR, padT: t1, padB: H - (t1 + h1), lines: ["t = " + ht.toFixed(1) + " s", "[A] = " + hc.toFixed(3) + " M (" + ((hc / a0) * 100).toFixed(0) + "%)"] };
        }
        if (py >= t2 && py <= t2 + h1) {
          const cSafe = Math.max(1e-4, hc);
          const lv = order === 0 ? cSafe : (order === 1 ? Math.log(cSafe) : 1 / cSafe);
          const ly = t2 + h1 - ((lv - minV) / spanV) * h1;
          const lbl = order === 0 ? "[A]" : (order === 1 ? "ln[A]" : "1/[A]");
          return { x: pL + (ht / maxT) * pW, y: ly, dotColor: "#1b5e20", padL: pL, padR: pR, padT: t2, padB: H - (t2 + h1), lines: ["t = " + ht.toFixed(1) + " s", lbl + " = " + lv.toFixed(3)] };
        }
        return null;
      };
      vlabState.clickSolver = function(px, py) {
        if (px >= pL && px <= pL + pW && py >= t1 && py <= t1 + h1) {
          vlabState.kinTime = Math.max(0, Math.min(maxT, ((px - pL) / pW) * maxT));
          renderActiveVLab();
        }
      };
      return;
    }

    const L1 = 54, gap = 58, halfW = (W - L1 - gap - 20) / 2;
    const padT = 28, padB = 40, plotH = H - padT - padB;
    const toX1 = function(t) { return L1 + (t / maxT) * halfW; };
    const toY1 = function(c) { return padT + plotH - (c / a0) * plotH; };

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText("[A] vs. Time (" + animT.toFixed(1) + "s → " + curA.toFixed(3) + " M)", L1, 14);
    ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH / 4) * i;
      ctx.beginPath(); ctx.moveTo(L1, y); ctx.lineTo(L1 + halfW, y); ctx.stroke();
      ctx.fillText((a0 * (1 - i / 4)).toFixed(2), L1 - 7, y + 3.5);
    }
    ctx.textAlign = "center";
    for (let k = 0; k <= 4; k++) {
      const x = L1 + (k / 4) * halfW;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(((maxT / 4) * k).toFixed(0), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";

    // Half-life vertical reference markers
    [halfLife, tHalf2].forEach(function(th, idx) {
      if (th <= maxT) {
        const hx = toX1(th);
        ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = "#d97706";
        ctx.beginPath(); ctx.moveTo(hx, padT); ctx.lineTo(hx, padT + plotH); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#d97706"; ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
        ctx.fillText(idx === 0 ? "t₁/₂" : "50%→25%", Math.min(L1 + halfW - 36, hx + 3), padT + 11 + idx * 12);
      }
    });

    drawLabGhostCurve(ctx, toX1, toY1);

    ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    kinPts.forEach(function(pt, idx) {
      if (idx === 0) ctx.moveTo(toX1(pt.x), toY1(pt.y)); else ctx.lineTo(toX1(pt.x), toY1(pt.y));
    });
    ctx.stroke();

    ctx.fillStyle = "#d97706";
    ctx.beginPath(); ctx.arc(toX1(animT), toY1(curA), 5.5, 0, Math.PI * 2); ctx.fill();

    const L2 = L1 + halfW + gap;
    ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText(rightTitle, L2, 14);

    const vals = [];
    for (let i = 0; i <= 50; i++) {
      const t = (maxT / 50) * i;
      const c = Math.max(1e-4, concAt(t));
      vals.push(order === 0 ? c : (order === 1 ? Math.log(c) : 1 / c));
    }
    const minV = Math.min.apply(null, vals);
    const maxV = Math.max.apply(null, vals);
    const spanV = Math.max(0.1, maxV - minV);

    ctx.strokeStyle = gridColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH / 4) * i;
      ctx.beginPath(); ctx.moveTo(L2, y); ctx.lineTo(L2 + halfW, y); ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.fillText((maxV - (spanV / 4) * i).toFixed(1), L2 - 7, y + 3.5);
    }
    ctx.textAlign = "center";
    for (let k = 0; k <= 4; k++) {
      const x = L2 + (k / 4) * halfW;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(((maxT / 4) * k).toFixed(0), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";

    ctx.strokeStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    vals.forEach(function(v, idx) {
      const x = L2 + (idx / 50) * halfW;
      const y = padT + plotH - ((v - minV) / spanV) * plotH;
      if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    drawLabAxesTitles(ctx, W, H, L1, W - L1 - halfW, padT, padB, "Time (s)", "[A] (M)", textColor);
    drawLabAxesTitles(ctx, W, H, L2, 20, padT, padB, "Time (s)", "", textColor);

    vlabState.hoverSolver = function(px, py) {
      if (py < padT || py > padT + plotH) return null;
      if (px >= L1 && px <= L1 + halfW) {
        const ht = Math.max(0, Math.min(maxT, ((px - L1) / halfW) * maxT));
        const hc = concAt(ht);
        return {
          x: toX1(ht), y: toY1(hc), dotColor: "#7b1113", padL: L1, padR: W - L1 - halfW, padT: padT, padB: padB,
          lines: ["t = " + ht.toFixed(1) + " s • [A] = " + hc.toFixed(3) + " M", ((hc / a0) * 100).toFixed(1) + "% left • Rate = " + rateAt(hc).toExponential(2) + " M/s"]
        };
      }
      if (px >= L2 && px <= L2 + halfW) {
        const ht = Math.max(0, Math.min(maxT, ((px - L2) / halfW) * maxT));
        const hc = Math.max(1e-4, concAt(ht));
        const lv = order === 0 ? hc : (order === 1 ? Math.log(hc) : 1 / hc);
        const ly = padT + plotH - ((lv - minV) / spanV) * plotH;
        const lbl = order === 0 ? "[A]" : (order === 1 ? "ln[A]" : "1/[A]");
        return {
          x: L2 + (ht / maxT) * halfW, y: ly, dotColor: "#1b5e20", padL: L2, padR: 20, padT: padT, padB: padB,
          lines: ["t = " + ht.toFixed(1) + " s", lbl + " = " + lv.toFixed(3)]
        };
      }
      return null;
    };
    vlabState.clickSolver = function(px, py) {
      if (px >= L1 && px <= L1 + halfW && py >= padT && py <= padT + plotH) {
        vlabState.kinTime = Math.max(0, Math.min(maxT, ((px - L1) / halfW) * maxT));
        renderActiveVLab();
      }
    };
  }
  
  function renderCftLab(ctx, W, H, textColor) {
    const preset = document.getElementById("cftPreset").value;
    if (preset === "fe_h2o") {
      document.getElementById("cftMetal").value = "Fe";
      document.getElementById("cftOx").value = "2";
      document.getElementById("cftLigand").value = "H2O";
      document.getElementById("cftGeom").value = "oct";
    } else if (preset === "fe_cn") {
      document.getElementById("cftMetal").value = "Fe";
      document.getElementById("cftOx").value = "2";
      document.getElementById("cftLigand").value = "CN";
      document.getElementById("cftGeom").value = "oct";
    } else if (preset === "cu_nh3") {
      document.getElementById("cftMetal").value = "Cu";
      document.getElementById("cftOx").value = "2";
      document.getElementById("cftLigand").value = "NH3";
      document.getElementById("cftGeom").value = "sqp";
      } else if (preset === "ti_h2o") {
      document.getElementById("cftMetal").value = "Ti";
      document.getElementById("cftOx").value = "3";
      document.getElementById("cftLigand").value = "H2O";
      document.getElementById("cftGeom").value = "oct";
    } else if (preset === "co_nh3") {
      document.getElementById("cftMetal").value = "Co";
      document.getElementById("cftOx").value = "3";
      document.getElementById("cftLigand").value = "NH3";
      document.getElementById("cftGeom").value = "oct";
    } else if (preset === "co_cl") {
      document.getElementById("cftMetal").value = "Co";
      document.getElementById("cftOx").value = "2";
      document.getElementById("cftLigand").value = "Cl";
      document.getElementById("cftGeom").value = "tet";
    } else if (preset === "ni_cn") {
      document.getElementById("cftMetal").value = "Ni";
      document.getElementById("cftOx").value = "2";
      document.getElementById("cftLigand").value = "CN";
      document.getElementById("cftGeom").value = "sqp";
    }

    const metal = document.getElementById("cftMetal").value;
    const ox = parseInt(document.getElementById("cftOx").value, 10);
    const ligand = document.getElementById("cftLigand").value;
    const geom = document.getElementById("cftGeom").value;

    const zMap = { Ti: 22, V: 23, Cr: 24, Mn: 25, Fe: 26, Co: 27, Ni: 28, Cu: 29 };
    const dCount = Math.max(1, Math.min(9, (zMap[metal] || 26) - 18 - ox));
    const ligStrength = { I: 7500, Cl: 9200, F: 11500, H2O: 13800, NH3: 21500, en: 23500, CN: 32000 };
    let deltaCm = (ligStrength[ligand] || 13800) * (ox === 3 ? 1.35 : 1.0);
    if (geom === "tet") deltaCm *= 0.44;
    if (geom === "sqp") deltaCm *= 1.30;

    const pairingEnergy = 17500;
    const isLowSpin = geom === "sqp" || (geom === "oct" && deltaCm > pairingEnergy && dCount >= 4 && dCount <= 7);

    let lowerCount = 0, upperCount = 0, unpaired = 0, cfseDelta = 0;
    if (geom === "oct") {
      if (isLowSpin) {
        lowerCount = Math.min(6, dCount);
        upperCount = Math.max(0, dCount - 6);
      } else {
        lowerCount = Math.min(3, dCount) + Math.max(0, Math.min(3, dCount - 5));
        upperCount = dCount - lowerCount;
      }
      const lowerUnpaired = lowerCount <= 3 ? lowerCount : 6 - lowerCount;
      const upperUnpaired = upperCount <= 2 ? upperCount : 4 - upperCount;
      unpaired = lowerUnpaired + upperUnpaired;
      cfseDelta = (-0.4 * lowerCount + 0.6 * upperCount);
    } else if (geom === "tet") {
      lowerCount = Math.min(2, dCount) + Math.max(0, Math.min(2, dCount - 5));
      upperCount = dCount - lowerCount;
      unpaired = (lowerCount <= 2 ? lowerCount : 4 - lowerCount) + (upperCount <= 3 ? upperCount : 6 - upperCount);
      cfseDelta = (-0.6 * lowerCount + 0.4 * upperCount);
    } else {
      lowerCount = Math.min(8, dCount);
      upperCount = Math.max(0, dCount - 8);
      const e1 = Math.min(4, dCount);
      const e2 = Math.max(0, Math.min(2, dCount - 4));
      const e3 = Math.max(0, Math.min(2, dCount - 6));
      const e4 = Math.max(0, dCount - 8);
      unpaired = (e1 <= 2 ? e1 : 4 - e1) + (e2 === 1 ? 1 : 0) + (e3 === 1 ? 1 : 0) + (e4 === 1 ? 1 : 0);
      cfseDelta = -0.51 * e1 - 0.43 * e2 + 0.23 * e3 + 1.23 * e4;
    }

    const lambdaNm = Math.round(1e7 / deltaCm);
    let colorHex = "#38bdf8", colorDesc = "Sky Blue";
    if (lambdaNm > 720) { colorHex = "#86efac"; colorDesc = "Pale Green (NIR abs. ~" + lambdaNm + " nm)"; }
    else if (lambdaNm >= 620) { colorHex = "#2563eb"; colorDesc = "Deep Blue (λₘₐₓ ≈ " + lambdaNm + " nm)"; }
    else if (lambdaNm >= 560) { colorHex = "#7c3aed"; colorDesc = "Violet-Purple (λₘₐₓ ≈ " + lambdaNm + " nm)"; }
    else if (lambdaNm >= 490) { colorHex = "#ec4899"; colorDesc = "Rose / Pink (λₘₐₓ ≈ " + lambdaNm + " nm)"; }
    else if (lambdaNm >= 430) { colorHex = "#f59e0b"; colorDesc = "Amber / Orange (λₘₐₓ ≈ " + lambdaNm + " nm)"; }
    else { colorHex = "#fef08a"; colorDesc = "Pale Yellow (λₘₐₓ ≈ " + lambdaNm + " nm)"; }

    const magText = unpaired > 0 ? "Paramagnetic (" + unpaired + " e⁻)" : "Diamagnetic (0 e⁻)";
    const spinText = geom === "tet" ? "High-Spin (Tᵈ)" : (isLowSpin ? "Low-Spin" : "High-Spin");

    const jtActive = geom === "oct" && ((upperCount === 1 || upperCount === 3) || (lowerCount !== 0 && lowerCount !== 3 && lowerCount !== 6));
    const jtStr = geom === "oct" ? (upperCount === 1 || upperCount === 3 ? "Strong Jahn–Teller" : (jtActive ? "Weak Jahn–Teller" : "No Jahn–Teller")) : (geom === "sqp" ? "D₄ₕ Tetragonal" : "Td Distortion Check");
    const cftBadge = isLowSpin
      ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Low-Spin (Δ &gt; P)</span>"
      : (geom === "tet"
        ? '<span class="lab-status-pill warn">Always High-Spin (Δₜ &lt; P)</span>'
        : '<span class="lab-status-pill warn">High-Spin (Δ₀ &lt; P)</span>');

    document.getElementById("cftReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Spin &amp; Pairing</span>' + cftBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Splitting Δ</div><div class="res-metric-val">' + Math.round(deltaCm).toLocaleString() + " cm⁻¹</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">CFSE</div><div class="res-metric-val">' + cfseDelta.toFixed(2) + " Δ</div></div>" +
      "</div>";

    const muSo = Math.sqrt(unpaired * (unpaired + 2));
    const cfseFormula = geom === "oct"
      ? "CFSE = (−0.4·" + lowerCount + " + 0.6·" + upperCount + ")Δ<sub>o</sub>"
      : (geom === "tet" ? "CFSE = (−0.6·" + lowerCount + " + 0.4·" + upperCount + ")Δ<sub>t</sub>" : "CFSE = (−0.51·" + Math.min(4, dCount) + " − 0.43·" + Math.max(0, Math.min(2, dCount - 4)) + " + 0.23·" + Math.max(0, Math.min(2, dCount - 6)) + " + 1.23·" + upperCount + ")Δ<sub>0</sub>");
    setLabDynamicEq(
      "<span><strong>" + cfseFormula + "</strong> = " + cfseDelta.toFixed(2) + " Δ</span>" +
      '<span class="mono">d<sup>' + dCount + "</sup> • P = 17,500 cm⁻¹ • μ<sub>so</sub> = " + muSo.toFixed(2) + " μ<sub>B</sub> • " + magText + " • " + jtStr + "</span>"
    );

    setLabChallenge(
      "Keep <strong>Fe²⁺ (d⁶)</strong> fixed in Octahedral geometry, and climb the spectrochemical series (H₂O → NH₃ → CN⁻) until Δ₀ exceeds P (17,500 cm⁻¹) to switch High-Spin → Low-Spin!",
      "Load [Fe(H₂O)₆]²⁺",
      function() {
        document.getElementById("cftPreset").value = "fe_h2o";
        renderActiveVLab();
      }
    );

    const orb = document.getElementById("cftColorOrb");
    const lbl = document.getElementById("cftColorLabel");
    if (orb) { orb.style.backgroundColor = colorHex; orb.style.boxShadow = "0 0 14px " + colorHex; }
    if (lbl) lbl.textContent = colorDesc;

    document.getElementById("labConceptTitle").textContent = "Crystal Field Splitting (Δ), Spin Pairing & Complementary Color";
    document.getElementById("labConceptText").textContent =
      "Ligand field strength determines Δ relative to pairing energy P (17,500 cm⁻¹). Hover any d-orbital level on the diagram to inspect its symmetry, energy shift, and electron occupancy.";

    const midX = W / 2 - 22, midY = H / 2 + 4;
    const gapPx = Math.max(48, Math.min(132, deltaCm / 255));
    ctx.strokeStyle = textColor;
    ctx.fillStyle = textColor;
    ctx.font = "700 12px 'IBM Plex Sans', sans-serif";
    ctx.fillText("d" + toSuperscriptStr(String(dCount)) + " Orbital Energy Splitting (" + geom.toUpperCase() + ")", 20, 22);

    // Pairing Energy (P) vs Splitting (Delta) mini gauge on right side
    const gaugeX = W - 82, gaugeTop = 44, gaugeH = H - 84;
    const pFrac = Math.min(1, pairingEnergy / 42000), dFrac = Math.min(1, deltaCm / 42000);
    ctx.strokeStyle = "rgba(148,163,184,0.4)"; ctx.lineWidth = 1.2;
    ctx.strokeRect(gaugeX, gaugeTop, 16, gaugeH);
    ctx.fillStyle = isLowSpin ? "#16a34a" : "#d97706";
    ctx.fillRect(gaugeX + 2, gaugeTop + gaugeH * (1 - dFrac), 12, gaugeH * dFrac);
    const pY = gaugeTop + gaugeH * (1 - pFrac);
    ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(gaugeX - 4, pY); ctx.lineTo(gaugeX + 20, pY); ctx.stroke();
    ctx.fillStyle = textColor; ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText("Δ", gaugeX + 4, gaugeTop - 7);
    ctx.fillStyle = "#dc2626";
    ctx.fillText("P", gaugeX + 23, pY + 3);
    ctx.fillStyle = colorHex;
    ctx.beginPath(); ctx.arc(gaugeX + 8, gaugeTop + gaugeH + 20, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = textColor; ctx.lineWidth = 1.2; ctx.stroke();

    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = "rgba(148,163,184,0.45)";
    ctx.beginPath(); ctx.moveTo(32, midY); ctx.lineTo(W - 110, midY); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "rgba(148,163,184,0.85)"; ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText("Barycenter", 32, midY - 6);

    function drawOrbitalSlot(x, y, electrons) {
      ctx.strokeStyle = textColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x - 24, y); ctx.lineTo(x + 24, y); ctx.stroke();
      if (electrons >= 1) {
        ctx.strokeStyle = "#dc2626";
        ctx.beginPath(); ctx.moveTo(x - 7, y + 10); ctx.lineTo(x - 7, y - 14); ctx.lineTo(x - 11, y - 9); ctx.stroke();
      }
      if (electrons >= 2) {
        ctx.strokeStyle = "#2563eb";
        ctx.beginPath(); ctx.moveTo(x + 7, y - 14); ctx.lineTo(x + 7, y + 10); ctx.lineTo(x + 11, y + 5); ctx.stroke();
      }
    }

    function drawCanvasSubParts(parts, x, y) {
      let cx = x;
      parts.forEach(function(p) {
        ctx.font = p.sub ? "600 8.5px 'IBM Plex Sans', sans-serif" : "600 11px 'IBM Plex Sans', sans-serif";
        ctx.fillText(p.txt, cx, y + (p.sub ? 3.5 : 0));
        cx += ctx.measureText(p.txt).width;
      });
    }

    const lowerSlots = geom === "tet" ? 2 : (geom === "sqp" ? 4 : 3);
    const upperSlots = 5 - lowerSlots;
    const slotW = Math.min(64, (W - 180) / Math.max(3, lowerSlots));
    const hoverZones = [];

    if (geom === "sqp") {
      const levels = [
        { y: midY - gapPx * 0.72, slots: 1, e: upperCount, name: "dx²−y²", eTxt: "+1.23 Δ", parts: [{ txt: "d" }, { txt: "x²−y²", sub: true }] },
        { y: midY - gapPx * 0.05, slots: 1, e: Math.max(0, Math.min(2, lowerCount - 6)), name: "dxy", eTxt: "+0.23 Δ", parts: [{ txt: "d" }, { txt: "xy", sub: true }] },
        { y: midY + gapPx * 0.35, slots: 1, e: Math.max(0, Math.min(2, lowerCount - 4)), name: "dz²", eTxt: "−0.43 Δ", parts: [{ txt: "d" }, { txt: "z²", sub: true }] },
        { y: midY + gapPx * 0.72, slots: 2, e: Math.min(4, lowerCount), name: "dxz, dyz", eTxt: "−0.51 Δ", parts: [{ txt: "d" }, { txt: "xz", sub: true }, { txt: ", d" }, { txt: "yz", sub: true }] }
      ];
      levels.forEach(function(lv) {
        for (let i = 0; i < lv.slots; i++) {
          const sx = midX - 18 + (i - (lv.slots - 1) / 2) * slotW;
          const eInSlot = lv.e > i + lv.slots ? 2 : (lv.e > i ? 1 : 0);
          drawOrbitalSlot(sx, lv.y, eInSlot);
        }
        ctx.fillStyle = textColor;
        drawCanvasSubParts(lv.parts, midX + 50, lv.y + 4);
        hoverZones.push({ y: lv.y, x: midX - 18, lines: [lv.name + " (" + lv.eTxt + ")", lv.e + " electron(s)"] });
      });
    } else {
      const lowerY = midY + gapPx * 0.45;
      const upperY = midY - gapPx * 0.55;

      for (let i = 0; i < upperSlots; i++) {
        const sx = midX - 18 + (i - (upperSlots - 1) / 2) * slotW;
        const eInSlot = upperCount > i + upperSlots ? 2 : (upperCount > i ? 1 : 0);
        drawOrbitalSlot(sx, upperY, eInSlot);
      }
      for (let i = 0; i < lowerSlots; i++) {
        const sx = midX - 18 + (i - (lowerSlots - 1) / 2) * slotW;
        const eInSlot = lowerCount > i + lowerSlots ? 2 : (lowerCount > i ? 1 : 0);
        drawOrbitalSlot(sx, lowerY, eInSlot);
      }

      ctx.fillStyle = textColor;
      const upperParts = geom === "oct" ? [{ txt: "e" }, { txt: "g", sub: true }] : [{ txt: "t" }, { txt: "2", sub: true }];
      const lowerParts = geom === "oct" ? [{ txt: "t" }, { txt: "2g", sub: true }] : [{ txt: "e" }];
      const lblX = Math.min(W - 140, midX - 18 + (Math.max(upperSlots, lowerSlots) / 2) * slotW + 18);
      drawCanvasSubParts(upperParts, lblX, upperY + 4);
      drawCanvasSubParts(lowerParts, lblX, lowerY + 4);

      hoverZones.push({
        y: upperY, x: midX - 18,
        lines: [(geom === "oct" ? "eg (+0.60 Δ₀)" : "t₂ (+0.40 Δₜ)"), upperCount + " electron(s)"]
      });
      hoverZones.push({
        y: lowerY, x: midX - 18,
        lines: [(geom === "oct" ? "t₂g (−0.40 Δ₀)" : "e (−0.60 Δₜ)"), lowerCount + " electron(s)"]
      });
    }

    vlabState.hoverSolver = function(px, py) {
      if (px < 20 || px > W - 105) return null;
      let hit = null, minDy = 24;
      hoverZones.forEach(function(z) {
        const dy = Math.abs(py - z.y);
        if (dy < minDy) { minDy = dy; hit = z; }
      });
      if (!hit) return null;
      return { x: hit.x, y: hit.y, dotColor: "#7b1113", padL: 20, padR: 20, padT: 20, padB: 20, lines: hit.lines };
    };
  }

  const EC_CELLS = {
    Mg: { e0: -2.37, n: 2, ion: "Mg²⁺", color: "rgba(226,232,240,0.45)", metalCol: "#94a3b8" },
    Al: { e0: -1.66, n: 3, ion: "Al³⁺", color: "rgba(226,232,240,0.45)", metalCol: "#cbd5e1" },
    Zn: { e0: -0.76, n: 2, ion: "Zn²⁺", color: "rgba(226,232,240,0.45)", metalCol: "#64748b" },
    Fe: { e0: -0.44, n: 2, ion: "Fe²⁺", color: "rgba(134,239,172,0.45)", metalCol: "#475569" },
    Ni: { e0: -0.25, n: 2, ion: "Ni²⁺", color: "rgba(74,222,128,0.45)", metalCol: "#94a3b8" },
    Pb: { e0: -0.13, n: 2, ion: "Pb²⁺", color: "rgba(226,232,240,0.45)", metalCol: "#475569" },
    H2: { e0: 0.00,  n: 2, ion: "H⁺",   color: "rgba(226,232,240,0.35)", metalCol: "#cbd5e1" },
    Cu: { e0: 0.34,  n: 2, ion: "Cu²⁺", color: "rgba(56,189,248,0.52)", metalCol: "#c2410c" },
    Ag: { e0: 0.80,  n: 1, ion: "Ag⁺",  color: "rgba(226,232,240,0.45)", metalCol: "#e2e8f0" }
  };

  function getElectrochemData() {
    const anKey = document.getElementById("ecAnode").value;
    const catKey = document.getElementById("ecCathode").value;
    const anConc = Math.max(1e-5, parseFloat(document.getElementById("ecAnConc").value) || 1.0);
    const catConc = Math.max(1e-5, parseFloat(document.getElementById("ecCatConc").value) || 1.0);
    const T = Math.max(200, parseFloat(document.getElementById("ecTempK").value) || 298.15);
    const an = EC_CELLS[anKey], cat = EC_CELLS[catKey];
    const n = (an.n === cat.n) ? an.n : (an.n * cat.n);
    const nuA = n / an.n, nuC = n / cat.n;
    const e0Cell = cat.e0 - an.e0;
    const Q = Math.pow(anConc, nuA) / Math.pow(catConc, nuC);
    const R = 8.3144626, F = 96485.332;
    const eCell = e0Cell - ((R * T) / (n * F)) * Math.log(Q);
    const dGkJ = -(n * F * eCell) / 1000;
    const log10K = (n * F * e0Cell) / (R * T * Math.LN10);
    return { anKey: anKey, catKey: catKey, an: an, cat: cat, anConc: anConc, catConc: catConc, T: T, n: n, e0Cell: e0Cell, eCell: eCell, Q: Q, dGkJ: dGkJ, log10K: log10K };
  }

  function renderElectrochemLab(ctx, W, H, textColor, gridColor) {
    const d = getElectrochemData();
    const spont = d.eCell > 0.0005;
    const isConcCell = d.anKey === d.catKey;
    const cellTag = isConcCell ? "Concentration Cell" : (spont ? "Spontaneous" : "Non-spontaneous");
    const anSym = d.anKey === "H2" ? "H₂" : d.anKey;
    const catSym = d.catKey === "H2" ? "H₂" : d.catKey;

    const ecBadge = Math.abs(d.eCell) < 0.001
      ? '<span class="lab-status-pill warn">At Equilibrium (E = 0 V)</span>'
      : (spont
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Spontaneous Galvanic</span>"
        : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Non-Spontaneous (Needs Power)</span>");

    document.getElementById("ecReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Cell Status</span>' + ecBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">E<sub>cell</sub></div><div class="res-metric-val">' + (d.eCell >= 0 ? "+" : "") + d.eCell.toFixed(3) + " V</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">ΔG</div><div class="res-metric-val">' + d.dGkJ.toFixed(1) + " kJ</div></div>" +
      "</div>" +
      '<div class="res-note mono" style="font-size:0.72rem;">' + anSym + " | " + d.an.ion + "(" + d.anConc + " M) || " + d.cat.ion + "(" + d.catConc + " M) | " + catSym + "</div>";

    const nernstSlope = (8.3144626 * d.T * Math.LN10) / (d.n * 96485.332);
    setLabDynamicEq(
      "<span><strong>Nernst:</strong> E = E° − (" + nernstSlope.toFixed(4) + " V)·log<sub>10</sub>(Q)</span>" +
      '<span class="mono">E° = ' + (d.e0Cell >= 0 ? "+" : "") + d.e0Cell.toFixed(2) + " V (n=" + d.n + ") • Q = " + (d.Q >= 100 || d.Q < 0.01 ? formatLabNumberHtml(d.Q, 2) : d.Q.toFixed(3)) + " • log₁₀K = " + d.log10K.toFixed(1) + (isConcCell ? " • Concentration Cell" : "") + "</span>"
    );

    setLabChallenge(
      "Build a <strong>Concentration Cell</strong> (Cu | Cu²⁺ || Cu²⁺ | Cu, E° = 0 V) and generate a spontaneous voltage strictly from a 100× concentration gradient!",
      "Load Cu Concentration Cell",
      function() {
        document.getElementById("ecAnode").value = "Cu";
        document.getElementById("ecCathode").value = "Cu";
        document.getElementById("ecAnConc").value = "0.01";
        document.getElementById("ecCatConc").value = "1.00";
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "Galvanic Cell Potential, Salt Bridge & Nernst Equation";
    document.getElementById("labConceptText").innerHTML =
      "Electrons flow from the oxidizing anode to the reducing cathode while salt-bridge ions balance charge. Lowering Q ([Anode] / [Cathode]) shifts E<sub>cell</sub> higher; hover the Nernst plot to inspect E across reaction quotient Q.";

    const isNarrow = W < 480;
    const splitX = isNarrow ? W : Math.round(W * 0.52);
    const bW = Math.min(96, (splitX - 64) / 2);
    const bH = isNarrow ? Math.min(68, Math.max(52, H * 0.17)) : 108;
    const cellTopPad = isNarrow ? 0 : Math.max(8, Math.round((H - (bH + 160)) / 2));
    const bY = isNarrow ? 78 : (cellTopPad + 126);
    const ax = 24;
    const cx = splitX - 24 - bW;

    const halfCells = [
      { x: ax, hc: d.an, lbl: anSym + "/" + d.an.ion, role: "Anode (−) Oxid.", roleCol: ptState.darkMode ? "#f87171" : "#b91c1c", elecFrac: 0.28 },
      { x: cx, hc: d.cat, lbl: catSym + "/" + d.cat.ion, role: "Cathode (+) Red.", roleCol: ptState.darkMode ? "#4ade80" : "#15803d", elecFrac: 0.58 }
    ];

    halfCells.forEach(function(item) {
      const x = item.x, hc = item.hc;
      ctx.fillStyle = hc.color;
      ctx.fillRect(x + 2, bY + (isNarrow ? 14 : 20), bW - 4, bH - (isNarrow ? 16 : 22));
      ctx.strokeStyle = textColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, bY); ctx.lineTo(x, bY + bH); ctx.lineTo(x + bW, bY + bH); ctx.lineTo(x + bW, bY);
      ctx.stroke();

      const ex = x + bW * item.elecFrac;
      const elTop = bY - (isNarrow ? 16 : 22);
      ctx.fillStyle = hc.metalCol;
      ctx.fillRect(ex, elTop, 13, bH * 0.78);
      ctx.strokeRect(ex, elTop, 13, bH * 0.78);

      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = textColor;
      ctx.font = isNarrow ? "700 11px 'IBM Plex Sans', sans-serif" : "700 12px 'IBM Plex Sans', sans-serif";
      ctx.fillText(item.lbl, x + bW / 2, bY + bH + (isNarrow ? 14 : 17));

      ctx.fillStyle = item.roleCol;
      ctx.font = isNarrow ? "700 9.5px 'IBM Plex Sans', sans-serif" : "700 10.5px 'IBM Plex Sans', sans-serif";
      ctx.fillText(item.role, x + bW / 2, bY + bH + (isNarrow ? 26 : 32));
    });

    const sbL = ax + bW * 0.74, sbR = cx + bW * 0.26;
    ctx.strokeStyle = ptState.darkMode ? "#94a3b8" : "#64748b";
    ctx.lineWidth = isNarrow ? 7 : 9;
    ctx.beginPath();
    ctx.moveTo(sbL, bY + (isNarrow ? 24 : 34)); ctx.lineTo(sbL, bY - 6); ctx.lineTo(sbR, bY - 6); ctx.lineTo(sbR, bY + (isNarrow ? 24 : 34));
    ctx.stroke();
    ctx.textAlign = "center"; ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
    ctx.fillText("Salt Bridge", (sbL + sbR) / 2, isNarrow ? (bY + 12) : (bY - 17));

    const wL = ax + bW * 0.28 + 6.5;
    const wR = cx + bW * 0.58 + 6.5;
    const vmX = (wL + wR) / 2;
    const vmY = isNarrow ? 34 : (bY - 82);
    const vmR = isNarrow ? 22 : 27;

    ctx.strokeStyle = textColor; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(wL, bY - (isNarrow ? 16 : 22)); ctx.lineTo(wL, vmY); ctx.lineTo(wR, vmY); ctx.lineTo(wR, bY - (isNarrow ? 16 : 22)); ctx.stroke();

    ctx.fillStyle = ptState.darkMode ? "#1e293b" : "#ffffff";
    ctx.beginPath(); ctx.arc(vmX, vmY, vmR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = spont ? "#16a34a" : "#dc2626";
    ctx.font = isNarrow ? "700 8.5px 'IBM Plex Mono', monospace" : "700 10.5px 'IBM Plex Mono', monospace";
    ctx.fillText((d.eCell >= 0 ? "+" : "") + d.eCell.toFixed(2) + (isNarrow ? "V" : " V"), vmX, vmY + 0.5);

    ctx.fillStyle = "#2563eb"; ctx.font = isNarrow ? "700 10px 'IBM Plex Sans', sans-serif" : "700 11px 'IBM Plex Sans', sans-serif";
    ctx.fillText(spont ? "e⁻ →" : "← e⁻", vmX, vmY - vmR - (isNarrow ? 5 : 9));
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";

    const pL = isNarrow ? 50 : splitX + 44, pR = 20, pW = W - pL - pR;
    const pT = isNarrow ? (bY + bH + 54) : 28, padB = 38, pH = Math.max(84, H - pT - padB);
    const rawLq = Math.log10(d.Q);
    const minLq = Math.min(-6, Math.floor(rawLq) - 1);
    const maxLq = Math.max(6, Math.ceil(rawLq) + 1);
    const lqSpan = maxLq - minLq;
    const nernstAt = function(lq) { return d.e0Cell - nernstSlope * lq; };
    const eLo = Math.min(nernstAt(minLq), nernstAt(maxLq), d.eCell);
    const eHi = Math.max(nernstAt(minLq), nernstAt(maxLq), d.eCell);
    const minE = Math.min(-0.5, Math.floor((eLo - 0.2) * 2) / 2);
    const maxE = Math.max(1.2, Math.ceil((eHi + 0.2) * 2) / 2);
    const spanE = maxE - minE;
    const toNX = function(lq) { return pL + ((lq - minLq) / lqSpan) * pW; };
    const toNY = function(ev) { return pT + pH - ((ev - minE) / spanE) * pH; };
  
    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
    ctx.fillText("Nernst Plot (E vs log₁₀Q)", pL, pT - 10);
    ctx.font = "600 10px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const ev = minE + (spanE / 4) * i, y = pT + pH - (i / 4) * pH;
      ctx.beginPath(); ctx.moveTo(pL, y); ctx.lineTo(pL + pW, y); ctx.stroke();
      ctx.fillText(ev.toFixed(2), pL - 6, y + 3.5);
    }
    ctx.textAlign = "center";
    for (let i = 0; i <= 4; i++) {
      const lq = minLq + (lqSpan / 4) * i;
      const x = toNX(lq);
      ctx.beginPath(); ctx.moveTo(x, pT); ctx.lineTo(x, pT + pH); ctx.stroke();
      ctx.fillText(lq.toFixed(0), x, pT + pH + 14);
    }
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, pL, pR, pT, padB, "log₁₀(Q)", isNarrow ? "E (V)" : "", textColor);

    if (minE < 0 && maxE > 0) {
      const y0 = toNY(0);
      ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = textColor;
      ctx.beginPath(); ctx.moveTo(pL, y0); ctx.lineTo(pL + pW, y0); ctx.stroke();
      ctx.restore();
    }

    drawLabGhostCurve(ctx, toNX, toNY);
    const nPts = [{ x: minLq, y: nernstAt(minLq) }, { x: maxLq, y: nernstAt(maxLq) }];
    vlabState.ghostCandidate = { lab: "electrochem", label: "Baseline Nernst", points: nPts };

    ctx.strokeStyle = ptState.darkMode ? "#38bdf8" : "#2563eb"; ctx.lineWidth = 2.4; ctx.beginPath();
    ctx.moveTo(toNX(minLq), toNY(nernstAt(minLq)));
    ctx.lineTo(toNX(maxLq), toNY(nernstAt(maxLq)));
    ctx.stroke();

    ctx.fillStyle = "#d97706";
    ctx.beginPath(); ctx.arc(toNX(rawLq), toNY(d.eCell), 5.5, 0, Math.PI * 2); ctx.fill();

    vlabState.hoverSolver = function(px, py) {
      if (px < pL || px > pL + pW || py < pT || py > pT + pH) return null;
      const hlq = minLq + ((px - pL) / pW) * lqSpan;
      const he = nernstAt(hlq);
      const hdg = -(d.n * 96485.332 * he) / 1000;
      return {
        x: toNX(hlq), y: toNY(he), dotColor: "#2563eb", padL: pL, padR: pR, padT: pT, padB: padB,
        lines: ["log₁₀Q = " + hlq.toFixed(2) + " (Q=" + Math.pow(10, hlq).toExponential(1) + ")", "E = " + he.toFixed(3) + " V • ΔG = " + hdg.toFixed(1) + " kJ"]
      };
    };
  }
  const PHASE_SUBSTANCES = {
    water:   { name: "Water", tm: 0.0, tb: 100.0, tt: 0.01, pt: 0.006, tc: 374.0, pc: 217.7, hvap: 40.66, hsub: 51.0, negSlope: true },
    co2:     { name: "CO₂", tm: -56.6, tb: -56.6, tt: -56.6, pt: 5.11, tc: 31.1, pc: 72.8, hvap: 16.5, hsub: 25.2, negSlope: false },
    ethanol: { name: "Ethanol", tm: -114.1, tb: 78.37, tt: -114.1, pt: 0.0001, tc: 240.8, pc: 60.6, hvap: 38.56, hsub: 46.0, negSlope: false },
    acetone: { name: "Acetone", tm: -94.7, tb: 56.05, tt: -94.7, pt: 0.0002, tc: 235.0, pc: 46.4, hvap: 31.30, hsub: 42.0, negSlope: false },
    benzene: { name: "Benzene", tm: 5.53, tb: 80.10, tt: 5.53, pt: 0.047, tc: 288.9, pc: 48.3, hvap: 30.72, hsub: 44.0, negSlope: false }
  };

  function getPhaseParams() {
    const key = document.getElementById("phPreset").value;
    if (key !== "custom" && PHASE_SUBSTANCES[key]) return PHASE_SUBSTANCES[key];
    const tm = parseFloat(document.getElementById("phTmIn").value) || 0;
    const tb = parseFloat(document.getElementById("phTbIn").value) || 100;
    const hvap = Math.max(5, parseFloat(document.getElementById("phHvapIn").value) || 35);
    return { name: "Custom", tm: tm, tb: Math.max(tm + 5, tb), tt: tm, pt: 0.01, tc: tb + 180, pc: 55, hvap: hvap, hsub: hvap + 9, negSlope: false };
  }

  function renderPhaseLab(ctx, W, H, textColor, gridColor) {
    const sub = getPhaseParams();
    const T = parseFloat(document.getElementById("phTempCNum").value) || 25;
    const P = Math.max(0.001, parseFloat(document.getElementById("phPressAtmNum").value) || 1.0);
    const R = 8.3144626, HvapJ = sub.hvap * 1000, HsubJ = sub.hsub * 1000;
    const tk = T + 273.15, ttk = sub.tt + 273.15;

    const pBoundAt = function(tVal) {
      const tKVal = tVal + 273.15;
      return tVal >= sub.tt
        ? sub.pt * Math.exp((-HvapJ / R) * (1 / tKVal - 1 / ttk))
        : sub.pt * Math.exp((-HsubJ / R) * (1 / tKVal - 1 / ttk));
    };
    const phaseAt = function(tVal, pVal) {
      const pb = pBoundAt(tVal);
      const mt = sub.negSlope ? (sub.tt - 0.0075 * (pVal - sub.pt)) : (sub.tt + 0.025 * (pVal - sub.pt));
      if (tVal > sub.tc && pVal > sub.pc) return "Supercritical Fluid";
      if (pVal < sub.pt && tVal < sub.tt) return pVal >= pb ? "Solid" : "Gas (Sublimed)";
      if (tVal < mt && pVal >= sub.pt) return "Solid";
      if (tVal > sub.tc || pVal < pb) return "Gas / Vapor";
      return "Liquid";
    };

    const pBound = pBoundAt(T);
    const tTransition = P >= sub.pt
      ? (1 / (1 / ttk - (R / HvapJ) * Math.log(P / sub.pt)) - 273.15)
      : (1 / (1 / ttk - (R / HsubJ) * Math.log(P / sub.pt)) - 273.15);
    const stateLbl = phaseAt(T, P);

    const phBadge = stateLbl === "Supercritical Fluid"
      ? '<span class="lab-status-pill warn">Supercritical Fluid</span>'
      : (stateLbl === "Liquid"
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Liquid Phase</span>"
        : '<span class="lab-status-pill ok">' + stateLbl + "</span>");

    document.getElementById("phReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Current State (' + sub.name + ")</span>" + phBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Conditions</div><div class="res-metric-val">' + T.toFixed(1) + " °C</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">' + (P < sub.pt ? "T<sub>sub</sub>" : "T<sub>b</sub>") + '</div><div class="res-metric-val">' + (P > sub.pc ? "&gt; T<sub>c</sub>" : tTransition.toFixed(1) + " °C") + "</div></div>" +
      "</div>";

    setLabDynamicEq(
      "<span><strong>Clausius–Clapeyron:</strong> ln(P/P<sub>t</sub>) = −(ΔH<sub>vap</sub>/R)(1/T − 1/T<sub>t</sub>)</span>" +
      '<span class="mono">P<sub>vap</sub> = ' + (pBound >= 100 || pBound < 0.01 ? formatLabNumberHtml(pBound, 2) : pBound.toFixed(3)) + " atm • T<sub>t</sub> = " + sub.tt + "°C, P<sub>t</sub> = " + sub.pt + " atm • T<sub>c</sub> = " + sub.tc + "°C</span>"
    );

    setLabChallenge(
      "Why does dry ice (<strong>CO₂</strong>) sublime at 1 atm instead of melting? Load CO₂ at 1 atm, then raise Pressure above <strong>5.11 atm</strong> (its triple point) to enter the liquid region.",
      "Load CO₂ at 1 atm",
      function() {
        document.getElementById("phPreset").value = "co2";
        document.getElementById("phCustomRow").style.display = "none";
        document.getElementById("phTempC").value = "-40";
        document.getElementById("phTempCNum").value = "-40";
        document.getElementById("phPressAtm").value = "0";
        document.getElementById("phPressAtmNum").value = "1.00";
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "P–T Phase Boundaries & Clausius–Clapeyron";
    document.getElementById("labConceptText").innerHTML =
      "Liquid–vapor equilibrium ends at the Critical Point (T<sub>c</sub>, P<sub>c</sub>) into the shaded supercritical fluid zone. Hover anywhere to inspect phase boundaries, or click to move (T, P) directly.";

    const minT = Math.min(-120, sub.tt - 50), maxT = Math.max(sub.tc + 40, T + 20);
    const logPMin = -3, logPMax = Math.max(2.6, Math.log10(Math.max(sub.pc, P) * 1.4));
    const padL = 56, padR = 20, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
    function toX(tVal) { return padL + ((tVal - minT) / (maxT - minT)) * plotW; }
    function toY(pVal) {
      const lp = Math.max(logPMin, Math.min(logPMax, Math.log10(Math.max(1e-4, pVal))));
      return padT + plotH - ((lp - logPMin) / (logPMax - logPMin)) * plotH;
    }

    // Supercritical fluid shaded zone
    if (sub.tc < maxT && sub.pc < Math.pow(10, logPMax)) {
      ctx.fillStyle = "rgba(217, 119, 6, 0.09)";
      ctx.fillRect(toX(sub.tc), padT, padL + plotW - toX(sub.tc), toY(sub.pc) - padT);
    }

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "right";
    for (let lp = Math.ceil(logPMin); lp <= Math.floor(logPMax); lp++) {
      const y = toY(Math.pow(10, lp));
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
      ctx.fillText(lp >= 0 ? String(Math.pow(10, lp)) : ("10" + toSuperscriptStr(String(lp))), padL - 7, y + 3.5);
    }
    ctx.textAlign = "center";
    for (let i = 0; i <= 5; i++) {
      const tv = minT + ((maxT - minT) / 5) * i, x = toX(tv);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(tv.toFixed(0), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Temperature (°C)", "Pressure (atm)", textColor);

    // 1 atm normal boiling/melting reference line
    ctx.save(); ctx.setLineDash([2, 3]); ctx.strokeStyle = "rgba(148,163,184,0.6)";
    ctx.beginPath(); ctx.moveTo(padL, toY(1)); ctx.lineTo(padL + plotW, toY(1)); ctx.stroke();
    ctx.restore();

    drawLabGhostCurve(ctx, toX, toY);

    ctx.strokeStyle = "#8b5cf6"; ctx.lineWidth = 2.4; ctx.beginPath();
    for (let s = 0; s <= 25; s++) {
      const tv = minT + ((sub.tt - minT) / 25) * s;
      const pv = sub.pt * Math.exp((-HsubJ / R) * (1 / (tv + 273.15) - 1 / ttk));
      if (s === 0) ctx.moveTo(toX(tv), toY(pv)); else ctx.lineTo(toX(tv), toY(pv));
    }
    ctx.stroke();

    ctx.strokeStyle = "#2563eb"; ctx.beginPath();
    const maxPPlot = Math.pow(10, logPMax);
    for (let s = 0; s <= 24; s++) {
      const lpv = Math.log10(sub.pt) + ((logPMax - Math.log10(sub.pt)) / 24) * s;
      const pv = Math.min(maxPPlot, Math.pow(10, lpv));
      const tv = sub.negSlope ? (sub.tt - 0.0075 * (pv - sub.pt)) : (sub.tt + 0.025 * (pv - sub.pt));
      if (s === 0) ctx.moveTo(toX(tv), toY(pv)); else ctx.lineTo(toX(tv), toY(pv));
    }
    ctx.stroke();

    const vapPts = [];
    ctx.strokeStyle = ptState.darkMode ? "#4ade80" : "#1b5e20"; ctx.beginPath();
    for (let s = 0; s <= 40; s++) {
      const tv = sub.tt + ((sub.tc - sub.tt) / 40) * s;
      const pv = Math.min(sub.pc, sub.pt * Math.exp((-HvapJ / R) * (1 / (tv + 273.15) - 1 / ttk)));
      vapPts.push({ x: tv, y: pv });
      const x = toX(tv), y = toY(pv);
      if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    vlabState.ghostCandidate = { lab: "phase", label: sub.name + " Vapor Curve", points: vapPts };

    ctx.fillStyle = "rgba(100,116,139,0.75)"; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText("SOLID", padL + 10, padT + 20);
    ctx.fillText("LIQUID", toX((sub.tt + sub.tc) * 0.42), padT + 20);
    ctx.fillText("GAS", toX((sub.tt + sub.tc) * 0.48), padT + plotH - 12);

    ctx.fillStyle = "#d97706";
    ctx.beginPath(); ctx.arc(toX(sub.tt), toY(sub.pt), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(toX(sub.tc), toY(sub.pc), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113";
    ctx.beginPath(); ctx.arc(toX(T), toY(P), 6.5, 0, Math.PI * 2); ctx.fill();

    drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
      { color: "#8b5cf6", text: "— Subl." },
      { color: "#2563eb", text: "— Melt" },
      { color: ptState.darkMode ? "#4ade80" : "#1b5e20", text: "— Vap." },
      { color: "rgba(100,116,139,0.9)", text: "··· 1 atm" }
    ]);

    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const ht = minT + ((px - padL) / plotW) * (maxT - minT);
      const hlp = logPMin + ((padT + plotH - py) / plotH) * (logPMax - logPMin);
      const hp = Math.pow(10, hlp);
      return {
        x: px, y: py, dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
        lines: ["T = " + ht.toFixed(1) + " °C • P = " + (hp >= 10 || hp < 0.01 ? hp.toExponential(2) : hp.toFixed(2)) + " atm", "State: " + phaseAt(ht, hp)]
      };
    };
    vlabState.clickSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
      const ht = Math.max(-150, Math.min(420, minT + ((px - padL) / plotW) * (maxT - minT)));
      const hlp = logPMin + ((padT + plotH - py) / plotH) * (logPMax - logPMin);
      const hp = Math.max(0.001, Math.min(250, Math.pow(10, hlp)));
      document.getElementById("phTempC").value = ht.toFixed(0);
      document.getElementById("phTempCNum").value = ht.toFixed(0);
      document.getElementById("phPressAtm").value = Math.log10(hp).toFixed(2);
      document.getElementById("phPressAtmNum").value = hp < 1 ? hp.toFixed(3) : hp.toFixed(2);
      renderActiveVLab();
    };
  }

  function computeSpeciationAtPh(type, pka1, pka2, logP, ph) {
    let fNeutral = 1, a0 = 1, a1 = 0, a2 = 0, logD = logP;
    if (type === "acid") {
      a0 = 1 / (1 + Math.pow(10, ph - pka1)); a1 = 1 - a0; fNeutral = a0;
      logD = logP - Math.log10(1 + Math.pow(10, ph - pka1));
    } else if (type === "base") {
      a0 = 1 / (1 + Math.pow(10, ph - pka1)); a1 = 1 - a0; fNeutral = a1;
      logD = logP - Math.log10(1 + Math.pow(10, pka1 - ph));
    } else if (type === "diprotic") {
      const h = Math.pow(10, -ph), k1 = Math.pow(10, -pka1), k2 = Math.pow(10, -pka2);
      const denom = h * h + h * k1 + k1 * k2;
      a0 = (h * h) / denom; a1 = (h * k1) / denom; a2 = (k1 * k2) / denom;
      fNeutral = a0;
      logD = logP + Math.log10(Math.max(1e-9, fNeutral));
    } else if (type === "amphoteric") {
      const h = Math.pow(10, -ph), k1 = Math.pow(10, -pka1), k2 = Math.pow(10, -pka2);
      const denom = h * h + h * k1 + k1 * k2;
      a0 = (h * h) / denom; a1 = (h * k1) / denom; a2 = (k1 * k2) / denom;
      fNeutral = a1;
      logD = logP + Math.log10(Math.max(1e-9, fNeutral));
    }
    return { a0: a0, a1: a1, a2: a2, fNeutral: fNeutral, logD: logD };
  }

  function renderSpeciationLab(ctx, W, H, textColor, gridColor) {
    const type = document.getElementById("spType").value;
    const pka1 = parseFloat(document.getElementById("spPka1").value) || 4.2;
    const pka2 = parseFloat(document.getElementById("spPka2").value) || 4.95;
    const logP = parseFloat(document.getElementById("spLogP").value) || 1.87;
    const ph = Math.max(0, Math.min(14, parseFloat(document.getElementById("spPhNum").value) || 3.0));
    const ratio = Math.max(0.1, parseFloat(document.getElementById("spOrgRatio").value) || 1.0);
    const nWash = Math.max(1, Math.min(5, parseInt(document.getElementById("spWashN").value, 10) || 1));

    const cur = computeSpeciationAtPh(type, pka1, pka2, logP, ph);
    const D = Math.pow(10, cur.logD);
    const pctExt = (1 - Math.pow(1 / (1 + D * ratio), nWash)) * 100;
    renderSepFunnelGraphic(pctExt, ph);

    const optHint = type === "acid" || type === "diprotic" ? "Opt. pH ≤ " + Math.max(0, pka1 - 2).toFixed(1)
      : (type === "base" ? "Opt. pH ≥ " + Math.min(14, pka1 + 2).toFixed(1)
      : (type === "amphoteric" ? "pI = " + ((pka1 + pka2) / 2).toFixed(2) : "pH-independent"));

    const spBadge = pctExt >= 95
      ? '<span class="lab-status-pill ok">Quantitative (≥95%) ✓</span>'
      : (pctExt >= 75
        ? '<span class="lab-status-pill warn">Partial Extraction ⚠</span>'
        : '<span class="lab-status-pill bad">Stays in Aqueous (&lt;75%)</span>');

    document.getElementById("spReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Partitioning</span>' + spBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Neut. / log D</div><div class="res-metric-val">' + (cur.fNeutral * 100).toFixed(1) + "% / " + cur.logD.toFixed(2) + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Extracted</div><div class="res-metric-val">' + pctExt.toFixed(1) + "%</div></div>" +
      "</div>";

    const eqStr = type === "base"
      ? "BH<sup>+</sup><sub>(aq)</sub> ⇌ H<sup>+</sup> + B<sub>(aq)</sub> ⇌ B<sub>(org)</sub>"
      : (type === "amphoteric"
        ? "H<sub>2</sub>A<sup>+</sup> ⇌ HA<sup>±</sup><sub>(org)</sub> ⇌ A<sup>−</sup>"
        : "HA<sub>(aq)</sub> ⇌ H<sup>+</sup> + A<sup>−</sup><sub>(aq)</sub>  |  HA<sub>(aq)</sub> ⇌ HA<sub>(org)</sub>");
    setLabDynamicEq("<span><strong>Partition Eq.:</strong> " + eqStr + "</span><span class='mono'>D = " + (D >= 100 || D < 0.01 ? formatLabNumberHtml(D, 2) : D.toFixed(2)) + " • Aq: " + (100 - pctExt).toFixed(1) + "% • " + optHint + "</span>");

    setLabChallenge(
      "Pin <strong>1 × large wash</strong> (N=1, V<sub>org</sub>/V<sub>aq</sub>=3), then switch to <strong>3 × small washes</strong> (N=3, V<sub>org</sub>/V<sub>aq</sub>=1) at the same total solvent volume.",
      "Load Single Wash (3:1)",
      function() {
        document.getElementById("spPreset").value = "phenol";
        document.getElementById("spPreset").dispatchEvent(new Event("change"));
        document.getElementById("spOrgRatio").value = "3.0";
        document.getElementById("spWashN").value = "1";
        document.getElementById("spPh").value = "7.0";
        document.getElementById("spPhNum").value = "7.0";
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "pH Speciation (α) & Liquid–Liquid Extraction (log D)";
    document.getElementById("labConceptText").textContent =
      "Uncharged forms partition into organic solvent (shaded green band = ≥95% extraction). Multiple small washes outperform one large wash of equal total volume.";

    const padL = 54, padR = 20, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
    const toX = function(p) { return padL + (p / 14) * plotW; };
    const toY = function(f) { return padT + plotH - f * plotH; };

    // Shade >= 95% Extraction Optimal Window
    for (let i = 0; i < 70; i++) {
      const p = (14 / 70) * i;
      const dv = Math.pow(10, computeSpeciationAtPh(type, pka1, pka2, logP, p).logD);
      const ex = 1 - Math.pow(1 / (1 + dv * ratio), nWash);
      if (ex >= 0.95) {
        ctx.fillStyle = "rgba(22, 163, 74, 0.08)";
        ctx.fillRect(toX(p), padT, plotW / 70 + 1, plotH);
      }
    }

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const y = padT + plotH - (i / 4) * plotH;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
      ctx.fillText((i * 25) + "%", padL - 7, y + 3.5);
    }
    ctx.textAlign = "center";
    for (let p = 0; p <= 14; p += 2) {
      const x = toX(p);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(String(p), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Aqueous pH", "Species / Extraction (%)", textColor);

    function drawCurve(col, fn, dashed) {
      ctx.save();
      if (dashed) ctx.setLineDash([5, 3]);
      ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.beginPath();
      for (let i = 0; i <= 70; i++) {
        const p = (14 / 70) * i, x = toX(p), y = toY(fn(p));
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.restore();
    }

    drawLabGhostCurve(ctx, toX, toY);
    drawCurve("#2563eb", function(p) { return computeSpeciationAtPh(type, pka1, pka2, logP, p).a0; }, false);
    if (type !== "neutral") drawCurve("#dc2626", function(p) { return computeSpeciationAtPh(type, pka1, pka2, logP, p).a1; }, false);
    if (type === "diprotic" || type === "amphoteric") drawCurve("#9333ea", function(p) { return computeSpeciationAtPh(type, pka1, pka2, logP, p).a2; }, false);

    const extPts = [];
    drawCurve(ptState.darkMode ? "#4ade80" : "#1b5e20", function(p) {
      const dv = Math.pow(10, computeSpeciationAtPh(type, pka1, pka2, logP, p).logD);
      const ex = 1 - Math.pow(1 / (1 + dv * ratio), nWash);
      extPts.push({ x: p, y: ex });
      return ex;
    }, true);
    vlabState.ghostCandidate = { lab: "speciation", label: "Baseline % Ext.", points: extPts };

    const phX = toX(ph);
    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "#d97706";
    ctx.beginPath(); ctx.moveTo(phX, padT); ctx.lineTo(phX, padT + plotH); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#d97706";
    ctx.beginPath(); ctx.arc(phX, toY(pctExt / 100), 5.5, 0, Math.PI * 2); ctx.fill();

    const spLeg = [{ color: "#2563eb", text: "— α₀" }];
    if (type !== "neutral") spLeg.push({ color: "#dc2626", text: "— α₁" });
    if (type === "diprotic" || type === "amphoteric") spLeg.push({ color: "#9333ea", text: "— α₂" });
    spLeg.push({ color: ptState.darkMode ? "#4ade80" : "#1b5e20", text: "--- % Ext." });
    drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, spLeg);

    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const hp = Math.max(0, Math.min(14, ((px - padL) / plotW) * 14));
      const r = computeSpeciationAtPh(type, pka1, pka2, logP, hp);
      const dv = Math.pow(10, r.logD);
      const ex = 1 - Math.pow(1 / (1 + dv * ratio), nWash);
      return {
        x: toX(hp), y: toY(ex), dotColor: "#1b5e20", padL: padL, padR: padR, padT: padT, padB: padB,
        lines: ["pH = " + hp.toFixed(2) + " • Ext = " + (ex * 100).toFixed(1) + "%", "α₀=" + (r.a0 * 100).toFixed(0) + "% α₁=" + (r.a1 * 100).toFixed(0) + "% logD=" + r.logD.toFixed(2)]
      };
    };
  }

const GC_MIXTURES = {
    alkanes: [
      { name: "n-Pentane", bp: 36.1, pol: 0.00, col: "#2563eb" },
      { name: "n-Hexane",  bp: 68.7, pol: 0.00, col: "#16a34a" },
      { name: "n-Heptane", bp: 98.4, pol: 0.00, col: "#d97706" },
      { name: "n-Octane",  bp: 125.7, pol: 0.00, col: "#dc2626" }
    ],
    alcohols: [
      { name: "Methanol",    bp: 64.7,  pol: 0.90, col: "#2563eb" },
      { name: "Ethanol",     bp: 78.4,  pol: 0.78, col: "#16a34a" },
      { name: "Isopropanol", bp: 82.6,  pol: 0.65, col: "#d97706" },
      { name: "n-Butanol",   bp: 117.7, pol: 0.58, col: "#dc2626" }
    ],
    btex: [
      { name: "Benzene",      bp: 80.1,  pol: 0.30, col: "#2563eb" },
      { name: "Toluene",      bp: 110.6, pol: 0.28, col: "#16a34a" },
      { name: "Ethylbenzene", bp: 136.2, pol: 0.25, col: "#d97706" },
      { name: "o-Xylene",     bp: 144.4, pol: 0.32, col: "#dc2626" }
    ],
    terpenes: [
      { name: "α-Pinene", bp: 156.0, pol: 0.10, col: "#2563eb" },
      { name: "Limonene", bp: 176.0, pol: 0.14, col: "#16a34a" },
      { name: "Linalool", bp: 198.0, pol: 0.55, col: "#d97706" },
      { name: "Eugenol",  bp: 254.0, pol: 0.72, col: "#dc2626" }
    ]
  };

  function computeGcData() {
    const mixKey = document.getElementById("gcMixture")?.value || "alkanes";
    const phase = document.getElementById("gcPhase")?.value || "db1";
    const carrier = document.getElementById("gcCarrier")?.value || "He";
    const ovenMode = document.getElementById("gcOvenMode")?.value || "iso";
    const isoT = parseFloat(document.getElementById("gcIsoTempNum")?.value) || 85;
    const startT = parseFloat(document.getElementById("gcStartT")?.value) || 45;
    const endT = Math.max(startT + 10, parseFloat(document.getElementById("gcEndT")?.value) || 200);
    const ramp = Math.max(2, parseFloat(document.getElementById("gcRampNum")?.value) || 16);
    const colLenM = parseFloat(document.getElementById("gcLen")?.value) || 30;
    const flow = Math.max(0.4, parseFloat(document.getElementById("gcFlowNum")?.value) || 1.5);

    const isProg = ovenMode === "prog";
    const t0 = (colLenM * 0.042) / flow;

    // Van Deemter H(u) in mm: H = B/u + C*u
    const vd = {
      H2: { B: 0.09, C: 0.035, uOpt: 2.4 },
      He: { B: 0.07, C: 0.065, uOpt: 1.5 },
      N2: { B: 0.04, C: 0.240, uOpt: 0.6 }
    }[carrier] || { B: 0.07, C: 0.065, uOpt: 1.5 };
    const plateH = vd.B / flow + vd.C * flow;
    const platesN = Math.round((colLenM * 1000) / Math.max(0.15, plateH));

    function tempAt(tMin) {
      if (!isProg) return isoT;
      return Math.min(endT, startT + ramp * tMin);
    }

    function kAtTemp(teffC, tOvenC) {
      const ratio = (teffC + 273.15) / (tOvenC + 273.15);
      return Math.max(0.05, Math.min(180, Math.exp(10.5 * (ratio - 0.86))));
    }

    const mix = GC_MIXTURES[mixKey] || GC_MIXTURES.alkanes;
    const peaks = mix.map(function(m) {
      const tEff = phase === "wax" ? (m.bp + 48 * m.pol) : m.bp;
      let tr = t0, wScale = 1.0;
      if (!isProg) {
        const k = kAtTemp(tEff, isoT);
        tr = t0 * (1 + k);
      } else {
        let dist = 0, t = 0;
        const dt = 0.025;
        while (dist < 1.0 && t < 60) {
          const k = kAtTemp(tEff, tempAt(t + dt * 0.5));
          dist += (1 / (t0 * (1 + k))) * dt;
          t += dt;
        }
        tr = t;
        const kElute = kAtTemp(tEff, tempAt(tr));
        const kInit = kAtTemp(tEff, startT);
        wScale = Math.max(0.32, Math.min(1.0, (1 + kElute) / Math.max(1.2, 0.5 * (1 + kInit))));
      }
      const sigma = Math.max(0.035, (tr / Math.sqrt(platesN)) * wScale);
      const areaAmp = 0.14 / sigma;
      return { name: m.name, bp: m.bp, pol: m.pol, col: m.col, tr: tr, sigma: sigma, amp: Math.min(1.25, areaAmp) };
    });

    peaks.sort(function(a, b) { return a.tr - b.tr; });
    let minRs = Infinity;
    for (let i = 0; i < peaks.length - 1; i++) {
      const rs = (2 * (peaks[i + 1].tr - peaks[i].tr)) / (4 * (peaks[i].sigma + peaks[i + 1].sigma));
      minRs = Math.min(minRs, rs);
    }
    if (!Number.isFinite(minRs)) minRs = 0;

    return {
      mixKey: mixKey, phase: phase, carrier: carrier, isProg: isProg,
      isoT: isoT, startT: startT, endT: endT, ramp: ramp,
      colLenM: colLenM, flow: flow, t0: t0, platesN: platesN, plateH: plateH, uOpt: vd.uOpt,
      peaks: peaks, minRs: minRs, tempAt: tempAt
    };
  }

  function renderGcLab(ctx, W, H, textColor, gridColor) {
    const gc = computeGcData();
    const maxT = Math.max(8, Math.min(45, gc.peaks[gc.peaks.length - 1].tr * 1.18));

    const rsBadge = gc.minRs >= 1.5
      ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Baseline Resolved (Rₛ ≥ 1.5)</span>"
      : (gc.minRs >= 1.0 ? '<span class="lab-status-pill warn">Partial Co-Elution ⚠</span>' : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Overlapping Peaks (Rₛ &lt; 1.0)</span>");

    document.getElementById("gcReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">GC Separation</span>' + rsBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Min. R<sub>s</sub></div><div class="res-metric-val">' + gc.minRs.toFixed(2) + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Last Peak</div><div class="res-metric-val">' + gc.peaks[gc.peaks.length - 1].tr.toFixed(2) + " min</div></div>" +
      "</div>" +
      '<div class="res-note" style="display:flex;flex-wrap:wrap;gap:4px 10px;">' + gc.peaks.map(function(p) {
        return '<span style="white-space:nowrap;display:inline-flex;align-items:center;gap:4px;"><span style="width:7px;height:7px;border-radius:50%;background:' + p.col + ';flex-shrink:0;"></span><strong>' + p.name + "</strong> " + p.tr.toFixed(2) + "m</span>";
      }).join("") + "</div>";
    
    setLabDynamicEq(
      "<span><strong>Van Deemter (" + gc.carrier + "):</strong> H = B/u + Cu = " + gc.plateH.toFixed(2) + " mm</span>" +
      '<span class="mono">' + (gc.isProg ? ("Ramp " + gc.startT + "→" + gc.endT + "°C @" + gc.ramp + "°/m") : ("Isothermal " + gc.isoT + " °C")) + " • N = " + gc.platesN.toLocaleString() + " • t₀ = " + gc.t0.toFixed(2) + " min</span>"
    );

    setLabChallenge(
      "Run <strong>Terpenes</strong> at <strong>Isothermal 140 °C</strong> (pin it!), then switch to <strong>Temp. Program (80 → 240 °C @ 15 °C/min)</strong> to solve the General Elution Problem.",
      "Load Terpenes Challenge",
      function() {
        document.getElementById("gcMixture").value = "terpenes";
        document.getElementById("gcPhase").value = "db1";
        document.getElementById("gcOvenMode").value = "iso";
        document.getElementById("gcIsoBox").style.display = "block";
        document.getElementById("gcProgBox").style.display = "none";
        document.getElementById("gcIsoTemp").value = "140";
        document.getElementById("gcIsoTempNum").value = "140";
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "Gas Chromatography, Van Deemter Gas Choice & Temperature Programming";
    document.getElementById("labConceptText").textContent =
      "Low isothermal temperatures broaden late-eluting peaks, while high temperatures merge volatile early peaks. Temperature programming elutes all peaks sharply; H₂/He maintain efficiency at higher flows than N₂.";

    const padL = 50, padR = gc.isProg ? 46 : 20, padT = 28, padB = 40;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const toX = function(t) { return padL + (t / maxT) * plotW; };
    const toY = function(s) { return padT + plotH - (Math.min(1.25, s) / 1.25) * plotH; };

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "center";
    for (let i = 0; i <= 5; i++) {
      const tv = (maxT / 5) * i, x = toX(tv);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(tv.toFixed(1), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Retention Time (min)", "FID Signal", textColor);

    if (gc.isProg) {
      ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#d97706"; ctx.lineWidth = 1.7;
      ctx.beginPath();
      for (let px = 0; px <= plotW; px += 4) {
        const t = (px / plotW) * maxT;
        const y = padT + plotH - ((gc.tempAt(t) - 20) / 280) * plotH;
        if (px === 0) ctx.moveTo(padL + px, y); else ctx.lineTo(padL + px, y);
      }
      ctx.stroke(); ctx.restore();
      drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, 20, 300, "Oven (°C)", "#d97706", 4);
    }

    drawLabGhostCurve(ctx, toX, toY);

    // Dead time marker (CH4)
    const x0 = toX(gc.t0);
    ctx.save(); ctx.setLineDash([2, 3]); ctx.strokeStyle = textColor;
    ctx.beginPath(); ctx.moveTo(x0, padT); ctx.lineTo(x0, padT + plotH); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = textColor; ctx.font = "600 8.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText("t₀", x0 + 3, padT + 10);

    const signalAt = function(t) {
      let s = 0;
      gc.peaks.forEach(function(pk) {
        s += pk.amp * Math.exp(-0.5 * Math.pow((t - pk.tr) / pk.sigma, 2));
      });
      return s;
    };

    const gPts = [];
    for (let i = 0; i <= 140; i++) {
      const t = (maxT / 140) * i;
      gPts.push({ x: t, y: signalAt(t) });
    }
    vlabState.ghostCandidate = { lab: "chrom", label: "Baseline GC", points: gPts };

    // Individual colored peaks + composite outline
    gc.peaks.forEach(function(pk) {
      ctx.strokeStyle = pk.col; ctx.lineWidth = 2.0; ctx.beginPath();
      let started = false;
      for (let px = 0; px <= plotW; px += 1.5) {
        const t = (px / plotW) * maxT;
        if (Math.abs(t - pk.tr) > pk.sigma * 4.5) continue;
        const y = toY(pk.amp * Math.exp(-0.5 * Math.pow((t - pk.tr) / pk.sigma, 2)));
        if (!started) { ctx.moveTo(padL + px, y); started = true; } else ctx.lineTo(padL + px, y);
      }
      ctx.stroke();
    });

    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const ht = Math.max(0, Math.min(maxT, ((px - padL) / plotW) * maxT));
      let best = gc.peaks[0], bestD = Infinity;
      gc.peaks.forEach(function(pk) { const d = Math.abs(pk.tr - ht); if (d < bestD) { bestD = d; best = pk; } });
      return {
        x: toX(ht), y: toY(signalAt(ht)), dotColor: best.col, padL: padL, padR: padR, padT: padT, padB: padB,
        lines: ["t = " + ht.toFixed(2) + " min • Oven " + gc.tempAt(ht).toFixed(0) + " °C", best.name + " (bp " + best.bp + "°C, tr=" + best.tr.toFixed(2) + "m)"]
      };
    };
  }

  const AFF_SYSTEMS = {
    his_ni: { name: "His₆-Tag / Ni²⁺-NTA", eluentName: "Imidazole", unit: "mM", maxConc: 400, optWash: 25, impKd: 18, isPh: false, tagLbl: "His₆", resLbl: "Ni²⁺" },
    gst:    { name: "GST-Tag / Glutathione", eluentName: "GSH", unit: "mM", maxConc: 20, optWash: 1.5, impKd: 1.8, isPh: false, tagLbl: "GST", resLbl: "GSH" },
    igg:    { name: "IgG / Protein A", eluentName: "Glycine pH", unit: "pH", maxConc: 7.4, minPh: 2.6, optWash: 6.2, impKd: 2.0, isPh: true, tagLbl: "Fc", resLbl: "ProA" },
    cona:   { name: "Con A / Mannose", eluentName: "α-Me-Man", unit: "mM", maxConc: 300, optWash: 15, impKd: 12, isPh: false, tagLbl: "Gly", resLbl: "Man" }
  };

  function computeAffinityData() {
    const sysKey = document.getElementById("affSystem")?.value || "his_ni";
    const sys = AFF_SYSTEMS[sysKey] || AFF_SYSTEMS.his_ni;
    const eluMode = document.getElementById("affElutionMode")?.value || "step";
    const rawWash = parseFloat(document.getElementById("affWashNum")?.value);
    const rawElute = parseFloat(document.getElementById("affEluteNum")?.value);
    const washVal = Number.isFinite(rawWash) ? rawWash : (sys.isPh ? 6.5 : 20);
    const eluteVal = Number.isFinite(rawElute) ? rawElute : (sys.isPh ? 3.0 : 250);
    const kdUm = Math.max(0.2, Math.min(20, parseFloat(document.getElementById("affKd")?.value) || 1.5));

    // Normalized stringency fractions (0..1)
    const washNorm = sys.isPh
      ? Math.max(0, Math.min(1, (7.4 - washVal) / (7.4 - sys.minPh)))
      : Math.max(0, Math.min(1, washVal / sys.maxConc));
    const eluteNorm = sys.isPh
      ? Math.max(0, Math.min(1, (7.4 - eluteVal) / (7.4 - sys.minPh)))
      : Math.max(0, Math.min(1, eluteVal / sys.maxConc));

    const tightFactor = Math.max(0.4, Math.min(2.2, 2.0 / Math.sqrt(kdUm)));
    const impStripInWash = 1 / (1 + Math.exp(-(washNorm - 0.10) / 0.045));
    const impCarryToElute = 1 - impStripInWash;
    const targPrematureWash = Math.max(0, Math.min(0.95, 1 / (1 + Math.exp(-(washNorm - 0.32 * tightFactor) / 0.07))));
    const targRemaining = 1 - targPrematureWash;
    const targEluteEff = Math.max(0.05, Math.min(0.99, 1 / (1 + Math.exp(-(eluteNorm - 0.36 * tightFactor) / 0.08))));
    const targEluted = targRemaining * targEluteEff;

    const totalEluteMass = targEluted + 0.35 * impCarryToElute;
    const purityPct = totalEluteMass > 1e-4 ? (targEluted / totalEluteMass) * 100 : 0;
    const yieldPct = targEluted * 100;

    const eluentAt = function(v) {
      if (v < 10) return sys.isPh ? 7.4 : 0;
      if (v < 18) return washVal;
      if (eluMode === "step") return eluteVal;
      const frac = Math.min(1, (v - 18) / 10);
      return washVal + (eluteVal - washVal) * frac;
    };

    const ftCenter = 4.2, washImpCenter = 13.4, washTargCenter = 14.8;
    const eluteCenter = eluMode === "step" ? 20.8 : (19.5 + 4.5 * Math.min(1.4, tightFactor / Math.max(0.2, eluteNorm)));
    const eluteSig = eluMode === "step" ? (0.65 + (1 - targEluteEff) * 1.4) : 1.15;

    const hostAt = function(v) {
      return 0.92 * Math.exp(-0.5 * Math.pow((v - ftCenter) / 1.35, 2));
    };
    const weakImpAt = function(v) {
      const inW = (0.45 * impStripInWash) * Math.exp(-0.5 * Math.pow((v - washImpCenter) / 1.15, 2));
      const inE = (0.42 * impCarryToElute) * Math.exp(-0.5 * Math.pow((v - (eluteCenter - 0.8)) / 1.0, 2));
      return inW + inE;
    };
    const targetAt = function(v) {
      const inW = (0.85 * targPrematureWash) * Math.exp(-0.5 * Math.pow((v - washTargCenter) / 1.25, 2));
      const inE = (1.05 * targEluted / Math.max(0.65, eluteSig)) * Math.exp(-0.5 * Math.pow((v - eluteCenter) / eluteSig, 2));
      return inW + inE;
    };
    const signalAt = function(v) {
      return hostAt(v) + weakImpAt(v) + targetAt(v);
    };

    return {
      sysKey: sysKey, sys: sys, eluMode: eluMode,
      washVal: washVal, eluteVal: eluteVal, kdUm: kdUm,
      purityPct: purityPct, yieldPct: yieldPct,
      targPrematureWash: targPrematureWash, impCarryToElute: impCarryToElute, targEluteEff: targEluteEff,
      washPct: washNorm * 100, elutePct: eluteNorm * 100,
      eluentAt: eluentAt, hostAt: hostAt, weakImpAt: weakImpAt, targetAt: targetAt, signalAt: signalAt
    };
  }

  function renderAffinityLab(ctx, W, H, textColor, gridColor) {
    const af = computeAffinityData();

    const badge = af.targPrematureWash > 0.25
      ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Harsh Wash — Target Lost</span>"
      : (af.purityPct < 88
        ? '<span class="lab-status-pill warn">Weak Wash — Impurity Carryover</span>'
        : (af.yieldPct < 70
          ? '<span class="lab-status-pill warn">Incomplete Elution (&lt;70%)</span>'
          : '<span class="lab-status-pill ok">' + UI_ICONS.check + " High Purity &amp; Yield</span>"));

    document.getElementById("affReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Purification</span>' + badge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Purity</div><div class="res-metric-val">' + af.purityPct.toFixed(1) + "%</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Yield</div><div class="res-metric-val">' + af.yieldPct.toFixed(1) + "%</div></div>" +
      "</div>";

    setLabDynamicEq(
      "<span><strong>" + af.sys.name + ":</strong> Tagged Target + Resin ⇌ [Complex] &nbsp;|&nbsp; +" + af.sys.eluentName + " → Elute</span>" +
      '<span class="mono">Carryover: ' + (af.impCarryToElute * 100).toFixed(0) + "% • K<sub>d</sub> = " + af.kdUm.toFixed(1) + " µM</span>"
    );

    setLabChallenge(
      "Set <strong>Wash Stringency</strong> to <strong>0%</strong> on <strong>His₆ / Ni²⁺-NTA</strong> to see weak host binders contaminate the elution peak, then tune Wash to <strong>14%</strong> to purge them without stripping target.",
      "Load Weak-Wash Case",
      function() {
        document.getElementById("affSystem").value = "his_ni";
        document.getElementById("affWash").value = "0";
        document.getElementById("affWashNum").value = "0";
        document.getElementById("affElute").value = "250";
        document.getElementById("affEluteNum").value = "250";
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "Affinity Capture, Wash Stringency & Competitive / pH Elution";
    document.getElementById("labConceptText").textContent =
      "Unbound host proteins exit in Flow-Through (0–10 mL). Moderate Wash (10–18 mL) strips weakly bound impurities while keeping the tagged target locked until high Eluent (18–30 mL) displaces it.";

    const padL = W < 420 ? 48 : 54, padR = W < 420 ? 42 : 48, padT = 32, padB = 40;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxV = 30;
    const toX = function(v) { return padL + (v / maxV) * plotW; };
    const toY = function(s) { return padT + plotH - (Math.min(1.4, s) / 1.4) * plotH; };

    // Stage background shading
    ctx.fillStyle = "rgba(148, 163, 184, 0.06)";
    ctx.fillRect(toX(0), padT, toX(10) - toX(0), plotH);
    ctx.fillStyle = "rgba(245, 158, 11, 0.06)";
    ctx.fillRect(toX(10), padT, toX(18) - toX(10), plotH);
    ctx.fillStyle = "rgba(22, 163, 74, 0.07)";
    ctx.fillRect(toX(18), padT, toX(30) - toX(18), plotH);

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "center";
    for (let v = 0; v <= 30; v += 5) {
      const x = toX(v);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(String(v), x, padT + plotH + 15);
    }
    ctx.font = "700 9px 'IBM Plex Sans', sans-serif";
    ctx.fillText(W < 400 ? "Load" : "Load / FT", toX(5), padT + 12);
    ctx.fillText("Wash", toX(14), padT + 12);
    ctx.fillText("Elution", toX(24), padT + 12);

    // Left Y-axis ticks in mAU
    ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
    [0, 350, 700, 1050, 1400].forEach(function(mau) {
      const y = toY(mau / 1000);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL - 4, y); ctx.stroke();
      ctx.fillText(String(mau), padL - 6, y + 3.5);
    });
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Elution Volume (mL)", "UV₂₈₀ (mAU)", textColor);

    // Secondary Y-axis: Matching Eluent Curve & Axis Title
    const eluMin = af.sys.isPh ? 7.4 : 0;
    const eluMax = af.sys.isPh ? af.sys.minPh : af.sys.maxConc;
    ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#a855f7"; ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let v = 0; v <= 30; v += 0.25) {
      const ev = af.eluentAt(v);
      const frac = af.sys.isPh ? ((7.4 - ev) / (7.4 - af.sys.minPh)) : (ev / af.sys.maxConc);
      const y = padT + plotH - Math.max(0, Math.min(1, frac)) * (plotH * 0.85);
      if (v === 0) ctx.moveTo(toX(v), y); else ctx.lineTo(toX(v), y);
    }
    ctx.stroke(); ctx.restore();
    drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, eluMin, eluMax, af.sys.eluentName + " (" + af.sys.unit + ")", "#a855f7", 4);

    drawLabGhostCurve(ctx, toX, toY);
    const gPts = [];
    for (let v = 0; v <= 30; v += 0.25) gPts.push({ x: v, y: af.signalAt(v) });
    vlabState.ghostCandidate = { lab: "chrom", label: "Baseline Affinity", points: gPts };

    function plotComp(fn, col) {
      ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let v = 0; v <= 30; v += 0.2) {
        const y = toY(fn(v));
        if (v === 0) ctx.moveTo(toX(v), y); else ctx.lineTo(toX(v), y);
      }
      ctx.stroke();
    }
    plotComp(af.hostAt, "#64748b");
    plotComp(af.weakImpAt, "#d97706");
    plotComp(af.targetAt, "#16a34a");

    // Dynamic Playhead in Graph mode (linked to stage animation)
    if (typeof affVizState !== "undefined") {
      const st = affVizState.stage;
      const curV = st < 1.0 ? (st * 10) : (st < 2.0 ? (10 + (st - 1) * 8) : (18 + (st - 2) * 12));
      const px = toX(curV);
      ctx.save();
      ctx.setLineDash([3, 2]); ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + plotH); ctx.stroke();
      ctx.fillStyle = "#16a34a"; ctx.beginPath(); ctx.arc(px, toY(af.signalAt(curV)), 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    drawLabTopLegend(ctx, padL + 2, 12, plotW - 2, [
      { color: "#64748b", text: "— Host" },
      { color: "#d97706", text: "— Imp." },
      { color: "#16a34a", text: "— Target" },
      { color: "#a855f7", text: "--- " + af.sys.eluentName }
    ]);

    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const hv = Math.max(0, Math.min(30, ((px - padL) / plotW) * 30));
      const sig = af.signalAt(hv);
      const ev = af.eluentAt(hv);
      const stage = hv < 10 ? "Load / Flow-Through" : (hv < 18 ? "Wash Stage" : "Elution Stage");
      return {
        x: toX(hv), y: toY(sig), dotColor: "#16a34a", padL: padL, padR: padR, padT: padT, padB: padB,
        lines: [stage + " (" + hv.toFixed(1) + " mL)", "UV₂₈₀ = " + sig.toFixed(2) + " • " + af.sys.eluentName + " = " + (af.sys.isPh ? ev.toFixed(1) : ev.toFixed(0) + " " + af.sys.unit)]
      };
    };
  }

const SEC_RESINS = {
    g50:  { name: "Sephadex G-50",  minKda: 1.5, maxKda: 30,  poreSz: 3.5 },
    s75:  { name: "Superdex 75",    minKda: 3.0, maxKda: 70,  poreSz: 5.5 },
    s200: { name: "Superdex 200",   minKda: 10,  maxKda: 600, poreSz: 8.5 }
  };

  function computeSecData() {
    const resKey = document.getElementById("secResin")?.value || "s75";
    const resin = SEC_RESINS[resKey] || SEC_RESINS.s75;
    const vt = parseFloat(document.getElementById("secColVol")?.value) || 24;
    const flow = Math.max(0.2, Math.min(2.5, parseFloat(document.getElementById("secFlow")?.value) || 0.8));
    const subMw = Math.max(2, Math.min(300, parseFloat(document.getElementById("secUnkMwNum")?.value) || 35));
    const oligo = parseInt(document.getElementById("secOligo")?.value, 10) || 1;
    const unkMw = subMw * oligo;

    const v0 = vt * 0.35;
    const logMax = Math.log10(resin.maxKda);
    const logMin = Math.log10(resin.minKda);

    function kavOf(mw) {
      const lm = Math.log10(Math.max(0.1, mw));
      return Math.max(0, Math.min(1, (logMax - lm) / (logMax - logMin)));
    }
    function veOf(mw) {
      return v0 + kavOf(mw) * (vt - v0);
    }

    const sigma = 0.026 * vt * (0.28 / flow + 0.45 + 0.32 * flow);
    // 4 standard unified species across BOTH Graph and Visualize:
    const rawList = [
      { name: "Blue Dextran (V₀)",       mw: 2000, col: "#2563eb", isUnk: false, lbl: "2000 kDa (V₀)" },
      { name: "Ovalbumin (Std)",         mw: 45,   col: "#0891b2", isUnk: false, lbl: "Ovalbumin (45 kDa)" },
      { name: "Unknown (" + oligo + "×" + subMw + ")", mw: unkMw, col: "#d97706", isUnk: true,  lbl: "Unknown (" + unkMw + " kDa)" },
      { name: "Vitamin B₁₂ (Vₜ)",        mw: 1.35, col: "#dc2626", isUnk: false, lbl: "Vit B₁₂ (1.35 kDa, Vₜ)" }
    ];

    const peaks = rawList.map(function(item) {
      const kav = kavOf(item.mw);
      const ve = v0 + kav * (vt - v0);
      return {
        name: item.name, mw: item.mw, kav: kav, ve: ve, lbl: item.lbl,
        col: item.col, isUnk: item.isUnk, sigma: sigma,
        amp: item.isUnk ? 1.05 : 0.78
      };
    });

    const unkPeak = peaks[2];
    const inRange = unkMw >= resin.minKda && unkMw <= resin.maxKda;
    const signalAt = function(v) {
      let s = 0;
      peaks.forEach(function(pk) {
        s += pk.amp * Math.exp(-0.5 * Math.pow((v - pk.ve) / pk.sigma, 2));
      });
      return s;
    };

    return {
      resKey: resKey, resin: resin, vt: vt, v0: v0, flow: flow,
      subMw: subMw, oligo: oligo, unkMw: unkMw, sigma: sigma,
      peaks: peaks, unkPeak: unkPeak, inRange: inRange,
      kavOf: kavOf, veOf: veOf, signalAt: signalAt
    };
  }

  function renderSecLab(ctx, W, H, textColor, gridColor) {
    const sc = computeSecData();
    const oligoStr = sc.oligo === 1 ? "Monomer" : (sc.oligo === 2 ? "Homodimer" : "Homotetramer");

    const secBadge = sc.unkPeak.kav <= 0.02
      ? '<span class="lab-status-pill warn">Excluded at V₀ (&gt; ' + sc.resin.maxKda + " kDa)</span>"
      : (sc.unkPeak.kav >= 0.98
        ? '<span class="lab-status-pill warn">Total Permeation Vₜ (&lt; ' + sc.resin.minKda + " kDa)</span>"
        : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Resolved in Linear Range</span>");

    document.getElementById("secReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Unknown (' + oligoStr + ")</span>" + secBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Elution V<sub>e</sub></div><div class="res-metric-val">' + sc.unkPeak.ve.toFixed(2) + " mL</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">V₀ / Vₜ</div><div class="res-metric-val">' + sc.v0.toFixed(1) + " / " + sc.vt.toFixed(0) + " mL</div></div>" +
      "</div>";
    
    setLabDynamicEq(
      "<span><strong>SEC Partition:</strong> K<sub>av</sub> = (V<sub>e</sub> − V₀)/(Vₜ − V₀) ∝ −log₁₀(MW)</span>" +
      '<span class="mono">K<sub>av</sub> = ' + sc.unkPeak.kav.toFixed(3) + "</span>"
    );

    setLabChallenge(
      "Set Unknown subunit to <strong>35 kDa</strong> on <strong>Superdex 75</strong>, then switch Oligomeric State from <strong>Monomer</strong> to <strong>Homotetramer (140 kDa)</strong> to see it hit the exclusion limit V₀!",
      "Load Oligomer Challenge",
      function() {
        document.getElementById("secResin").value = "s75";
        document.getElementById("secUnkMw").value = "35";
        document.getElementById("secUnkMwNum").value = "35";
        document.getElementById("secOligo").value = "4";
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "Size Exclusion (Gel Filtration): Largest Elutes First";
    document.getElementById("labConceptText").textContent =
      "Molecules larger than the resin pores are excluded and elute at Void Volume V₀; smaller molecules diffuse deep into porous beads and elute last near Total Volume Vₜ.";

    const isNarrow = W < 470;
    const maxV = sc.vt * 1.15;

    const g1 = isNarrow
      ? { pL: 44, pR: 16, pT: 50, pH: Math.max(84, (H - 152) * 0.52), pW: W - 60 }
      : { pL: 46, pR: W * 0.42, pT: 48, pH: H - 90, pW: W * 0.58 - 60 };
    const g2 = isNarrow
      ? { pL: 44, pR: 16, pT: 50 + Math.max(84, (H - 152) * 0.52) + 56, pH: Math.max(76, (H - 152) * 0.48), pW: W - 60 }
      : { pL: g1.pL + g1.pW + 52, pR: 20, pT: 48, pH: H - 90, pW: W - (g1.pL + g1.pW + 72) };

    const toX1 = function(v) { return g1.pL + (v / maxV) * g1.pW; };
    const toY1 = function(s) { return g1.pT + g1.pH - (Math.min(1.5, s) / 1.5) * g1.pH; };

    ctx.save();
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 0.5;
    ctx.globalAlpha = 0.45;
    [187.5, 562.5, 937.5, 1312.5].forEach(function(mau) {
      const y = toY1(mau / 1000);
      ctx.beginPath(); ctx.moveTo(g1.pL, y); ctx.lineTo(g1.pL + g1.pW, y); ctx.stroke();
    });
    ctx.lineWidth = 1.0;
    ctx.globalAlpha = 0.85;
    [0, 375, 750, 1125, 1500].forEach(function(mau) {
      const y = toY1(mau / 1000);
      ctx.beginPath(); ctx.moveTo(g1.pL, y); ctx.lineTo(g1.pL + g1.pW, y); ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(String(mau), g1.pL - 6, y + 3);
    });

    const nVSteps = 4;
    for (let i = 0; i <= nVSteps * 2; i++) {
      const v = (maxV / (nVSteps * 2)) * i, x = toX1(v);
      const isMajor = i % 2 === 0;
      ctx.lineWidth = isMajor ? 1.0 : 0.5;
      ctx.globalAlpha = isMajor ? 0.85 : 0.40;
      ctx.beginPath(); ctx.moveTo(x, g1.pT); ctx.lineTo(x, g1.pT + g1.pH); ctx.stroke();
      if (isMajor) {
        ctx.fillStyle = textColor;
        ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(v.toFixed(0), x, g1.pT + g1.pH + 14);
      }
    }
    ctx.restore();

    ctx.fillStyle = textColor;
    ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Chromatogram (UV₂₈₀)", g1.pL, 16);

    drawLabTopLegend(ctx, g1.pL, 29, isNarrow ? g1.pW : (W - g1.pL - 12), isNarrow ? [
      { color: "#2563eb", text: "— V₀" },
      { color: "#0891b2", text: "— Std 45k" },
      { color: "#d97706", text: "--- Unk " + sc.unkMw + "k" },
      { color: "#dc2626", text: "— Vₜ" }
    ] : [
      { color: "#2563eb", text: "— V₀ (2000k)" },
      { color: "#0891b2", text: "— Std (45k)" },
      { color: "#d97706", text: "--- Unk (" + sc.unkMw + "k)" },
      { color: "#dc2626", text: "— Vₜ (1.35k)" }
    ], "600 9px 'IBM Plex Sans', sans-serif");
    
    ctx.fillStyle = textColor;
    ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Elution Volume Vₑ (mL)", g1.pL + g1.pW / 2, g1.pT + g1.pH + 28);
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, g1.pL, g1.pR, g1.pT, H - (g1.pT + g1.pH), "", "UV₂₈₀ (mAU)", textColor);

    // V0 and Vt dashed lines with top callouts
    [[sc.v0, "V₀", "#2563eb"], [sc.vt, "Vₜ", "#dc2626"]].forEach(function(mk) {
      const mx = toX1(mk[0]);
      ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = mk[2]; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(mx, g1.pT); ctx.lineTo(mx, g1.pT + g1.pH); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = mk[2]; ctx.font = "700 9px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(mk[1], mx, g1.pT - 4);
    });
    drawLabGhostCurve(ctx, toX1, toY1);
    const gPts = [];
    for (let i = 0; i <= 100; i++) {
      const v = (maxV / 100) * i;
      gPts.push({ x: v, y: sc.signalAt(v) });
    }
    vlabState.ghostCandidate = { lab: "chrom", label: "Baseline SEC", points: gPts };

    sc.peaks.forEach(function(pk) {
      ctx.save();
      if (pk.isUnk) ctx.setLineDash([4, 2]);
      ctx.strokeStyle = pk.col;
      ctx.lineWidth = pk.isUnk ? 2.6 : 1.9;
      ctx.beginPath();
      let started = false;
      for (let px = 0; px <= g1.pW; px += 1.5) {
        const v = (px / g1.pW) * maxV;
        if (Math.abs(v - pk.ve) > pk.sigma * 4.5) continue;
        const y = toY1(pk.amp * Math.exp(-0.5 * Math.pow((v - pk.ve) / pk.sigma, 2)));
        if (!started) { ctx.moveTo(g1.pL + px, y); started = true; } else ctx.lineTo(g1.pL + px, y);
      }
      ctx.stroke();
      ctx.restore();
    });

    // Dynamic SEC Playhead synchronized with column migration
    if (typeof secVizState !== "undefined" && secVizState.elutedVol > 0) {
      const curV = Math.min(maxV, secVizState.elutedVol);
      const px = toX1(curV);
      ctx.save();
      ctx.setLineDash([3, 2]); ctx.strokeStyle = "#d97706"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(px, g1.pT); ctx.lineTo(px, g1.pT + g1.pH); ctx.stroke();
      ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.arc(px, toY1(sc.signalAt(curV)), 4.0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    
    // Right Plot: Kav vs log10(MW) Calibration Curve
    const logMinPlot = 0, logMaxPlot = 3.5; // 1 kDa to ~3160 kDa
    const toX2 = function(lm) { return g2.pL + ((lm - logMinPlot) / (logMaxPlot - logMinPlot)) * g2.pW; };
    const toY2 = function(kav) { return g2.pT + g2.pH - kav * g2.pH; };

    ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText("Selectivity (Kₐᵥ vs log MW)", g2.pL, 16);

    ctx.save();
    ctx.strokeStyle = gridColor;
    [0.25, 0.75].forEach(function(kv) {
      const y = toY2(kv);
      ctx.lineWidth = 0.5; ctx.globalAlpha = 0.40;
      ctx.beginPath(); ctx.moveTo(g2.pL, y); ctx.lineTo(g2.pL + g2.pW, y); ctx.stroke();
    });
    [0, 0.5, 1.0].forEach(function(kv) {
      const y = toY2(kv);
      ctx.lineWidth = 1.0; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.moveTo(g2.pL, y); ctx.lineTo(g2.pL + g2.pW, y); ctx.stroke();
      ctx.fillStyle = textColor; ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
      ctx.fillText(kv.toFixed(1), g2.pL - 6, y + 3.5);
    });

    [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].forEach(function(lm) {
      const x = toX2(lm);
      const isMajor = lm % 1 === 0;
      ctx.lineWidth = isMajor ? 1.0 : 0.5; ctx.globalAlpha = isMajor ? 0.85 : 0.40;
      ctx.beginPath(); ctx.moveTo(x, g2.pT); ctx.lineTo(x, g2.pT + g2.pH); ctx.stroke();
      if (isMajor) {
        ctx.fillStyle = textColor; ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText(String(Math.pow(10, lm)), x, g2.pT + g2.pH + 14);
      }
    });
    ctx.restore();

    ctx.fillStyle = textColor; ctx.font = "600 10px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
    ctx.fillText("MW (kDa, log)", g2.pL + g2.pW / 2, g2.pT + g2.pH + 28);
    ctx.textAlign = "left";
    
    ctx.strokeStyle = ptState.darkMode ? "#94a3b8" : "#475569"; ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const lm = logMinPlot + (i / 40) * (logMaxPlot - logMinPlot);
      const kv = sc.kavOf(Math.pow(10, lm));
      if (i === 0) ctx.moveTo(toX2(lm), toY2(kv)); else ctx.lineTo(toX2(lm), toY2(kv));
    }
    ctx.stroke();

    sc.peaks.forEach(function(pk) {
      const px = toX2(Math.log10(pk.mw)), py = toY2(pk.kav);
      ctx.fillStyle = pk.col;
      ctx.beginPath(); ctx.arc(px, py, pk.isUnk ? 6.0 : 4.2, 0, Math.PI * 2); ctx.fill();
      if (pk.isUnk) {
        ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    });

    vlabState.hoverSolver = function(px, py) {
      if (px >= g1.pL && px <= g1.pL + g1.pW && py >= g1.pT && py <= g1.pT + g1.pH) {
        const hv = Math.max(0, Math.min(maxV, ((px - g1.pL) / g1.pW) * maxV));
        let best = sc.peaks[0], bestD = Infinity;
        sc.peaks.forEach(function(pk) { const d = Math.abs(pk.ve - hv); if (d < bestD) { bestD = d; best = pk; } });
        return {
          x: toX1(hv), y: toY1(sc.signalAt(hv)), dotColor: best.col, padL: g1.pL, padR: W - (g1.pL + g1.pW), padT: g1.pT, padB: H - (g1.pT + g1.pH),
          lines: ["Ve = " + hv.toFixed(2) + " mL", best.name + " (" + best.mw + " kDa • Kav=" + best.kav.toFixed(2) + ")"]
        };
      }
      if (px >= g2.pL && px <= g2.pL + g2.pW && py >= g2.pT && py <= g2.pT + g2.pH) {
        const hlm = logMinPlot + ((px - g2.pL) / g2.pW) * (logMaxPlot - logMinPlot);
        const hmw = Math.pow(10, hlm), hkv = sc.kavOf(hmw);
        return {
          x: toX2(hlm), y: toY2(hkv), dotColor: "#d97706", padL: g2.pL, padR: W - (g2.pL + g2.pW), padT: g2.pT, padB: H - (g2.pT + g2.pH),
          lines: ["MW = " + hmw.toFixed(1) + " kDa", "Kav = " + hkv.toFixed(3) + " • Ve = " + sc.veOf(hmw).toFixed(2) + " mL"]
        };
      }
      return null;
    };
  }
