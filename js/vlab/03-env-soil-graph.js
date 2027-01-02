"use strict";

  function renderSoilLab(ctx, W, H, textColor, gridColor) { 
    const cec = parseFloat(document.getElementById("soilTexture").value) || 18;
    const crop = document.getElementById("soilCrop").value;
    const lime = parseFloat(document.getElementById("soilLimeNum").value) || 0;

    const targetMap = { rice: 6.0, corn: 6.2, legume: 6.5 };
    const targetPH = targetMap[crop] || 6.2;
    const basePH = Math.max(3.5, Math.min(7.0, parseFloat(document.getElementById("soilInitPhNum")?.value) || 4.65));
    const maxLime = Math.max(10, Math.ceil(lime / 2) * 2);
    const soilPhAt = function(l) { return Math.min(7.8, basePH + (l * 10.5) / cec); };
    const soilPH = soilPhAt(lime);
    const baseSat = Math.min(100, Math.round(28 + ((soilPH - 4.5) / 2.8) * 72));
    const reqLime = Math.max(0, ((targetPH - basePH) * cec) / 10.5);
    const fertRec = crop === "rice" ? "90-30-30 kg NPK/ha" : (crop === "corn" ? "120-60-60 kg NPK/ha" : "30-60-60 kg NPK/ha");

    const phBadge = Math.abs(soilPH - targetPH) <= 0.3
      ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Optimal Crop pH</span>"
      : (soilPH < targetPH - 0.3
        ? '<span class="lab-status-pill warn">Acidic — Needs Lime</span>'
        : (lime <= 0 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Above Target (No Lime Needed)</span>" : '<span class="lab-status-pill warn">Over-Limed (&gt; Target)</span>'));

    document.getElementById("soilReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Liming Status</span>' + phBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Soil pH</div><div class="res-metric-val">' + soilPH.toFixed(2) + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Lime Req.</div><div class="res-metric-val">' + reqLime.toFixed(2) + " t/ha</div></div>" +
      "</div>";

    setLabDynamicEq(
      "<span><strong>Neutralization:</strong> 2 Soil–H<sup>+</sup> + CaCO<sub>3</sub> → Soil–Ca<sup>2+</sup> + H<sub>2</sub>O + CO<sub>2</sub>↑</span>" +
      '<span class="mono">CEC = ' + cec + " cmol(+)/kg • Base Sat. " + baseSat + "% • " + fertRec + "</span>"
    );

    setLabChallenge(
      "Pin <strong>Sandy Loam (CEC 8)</strong>, then switch to <strong>Volcanic Clay (CEC 32)</strong> with Legumes to see how higher CEC buffers acidity and increases lime requirement.",
      "Load Volcanic Clay + Legumes",
      function() {
        document.getElementById("soilTexture").value = "32";
        document.getElementById("soilCrop").value = "legume";
        document.getElementById("soilInitPh").value = "4.65";
        document.getElementById("soilInitPhNum").value = "4.65";
        renderActiveVLab();
      }
    );

    const nAvail = Math.round(Math.max(25, Math.min(100, 100 - Math.abs(soilPH - 6.5) * 32)));
    const pAvail = Math.round(Math.max(15, Math.min(100, 100 - Math.abs(soilPH - 6.5) * 42)));
    const kAvail = Math.round(Math.max(30, Math.min(100, 100 - Math.abs(soilPH - 6.4) * 28)));
    const barsEl = document.getElementById("soilNutrientBars");
    if (barsEl) {
      barsEl.innerHTML = [
        ["Nitrogen (N)", nAvail],
        ["Phosphorus (P)", pAvail],
        ["Potassium (K)", kAvail]
      ].map(function(item) {
        return '<div class="nutrient-row"><div class="nutrient-row-head"><span>' + item[0] + "</span><span>" + item[1] + '%</span></div><div class="nutrient-track"><div class="nutrient-fill" style="width:' + item[1] + '%"></div></div></div>';
      }).join("");
    }

    document.getElementById("labConceptTitle").textContent = "Soil Cation Exchange Capacity (CEC) & Liming";
    document.getElementById("labConceptText").textContent =
      "Higher CEC soils hold more exchangeable H⁺/Al³⁺ acidity; the shaded green band marks the optimal pH window (±0.3 around target).";

    const minY = basePH < 4.0 ? 3.5 : 4.0, maxY = 8.0;
    const padL = 52, padR = 24, padT = 28, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const toX = function(l) { return padL + (l / maxLime) * plotW; };
    const toY = function(p) { return padT + plotH - ((p - minY) / (maxY - minY)) * plotH; };

    // Shaded optimal crop pH band
    ctx.fillStyle = "rgba(22, 163, 74, 0.09)";
    ctx.fillRect(padL, toY(Math.min(maxY, targetPH + 0.3)), plotW, toY(Math.max(minY, targetPH - 0.3)) - toY(Math.min(maxY, targetPH + 0.3)));
    ctx.save();
    ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#15803d";
    ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("Optimal pH (±0.3)", padL + plotW - 6, toY(Math.min(maxY, targetPH + 0.3)) + 12);
    ctx.restore();

    ctx.strokeStyle = gridColor;
    ctx.fillStyle = textColor;
    ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "right";
    for (let p = minY; p <= maxY + 0.01; p += 0.5) {
      const y = toY(p);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
      ctx.fillText(p.toFixed(1), padL - 7, y + 3.5);
    }
    ctx.textAlign = "center";
    const limeStep = maxLime > 12 ? 4 : 2;
    for (let l = 0; l <= maxLime; l += limeStep) {
      const x = toX(l);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(String(l), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Applied CaCO₃ (t/ha)", "Soil pH", textColor);

    const targY = toY(targetPH);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "#d97706";
    ctx.beginPath(); ctx.moveTo(padL, targY); ctx.lineTo(padL + plotW, targY); ctx.stroke();
    ctx.restore();

    drawLabGhostCurve(ctx, toX, toY);
    const soilPts = [];
    ctx.strokeStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let l = 0; l <= maxLime; l += 0.25) {
      const pVal = soilPhAt(l);
      soilPts.push({ x: l, y: pVal });
      const x = toX(l), y = toY(pVal);
      if (l === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    vlabState.ghostCandidate = { lab: "soil", label: "Baseline CEC " + cec, points: soilPts };

    const sx = toX(Math.min(maxLime, lime));
    const sy = toY(soilPH);
    ctx.fillStyle = ptState.darkMode ? "#fca5a5" : "#7b1113";
    ctx.beginPath(); ctx.arc(sx, sy, 6.5, 0, Math.PI * 2); ctx.fill();

    drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
      { color: ptState.darkMode ? "#4ade80" : "#1b5e20", text: "— Soil pH (CEC " + cec + ")" },
      { color: "#d97706", text: "--- Target pH " + targetPH.toFixed(1) }
    ]);
    
    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const hl = Math.max(0, Math.min(maxLime, ((px - padL) / plotW) * maxLime));
      const hp = soilPhAt(hl);
      const hbs = Math.min(100, Math.round(28 + ((hp - 4.5) / 2.8) * 72));
      return {
        x: toX(hl), y: toY(hp), dotColor: "#1b5e20", padL: padL, padR: padR, padT: padT, padB: padB,
        lines: ["Lime = " + hl.toFixed(2) + " t/ha • pH = " + hp.toFixed(2), "Est. Base Saturation = " + hbs + "%"]
      };
    };
    vlabState.clickSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
      const hl = Math.max(0, Math.min(20, ((px - padL) / plotW) * maxLime));
      document.getElementById("soilLime").value = hl.toFixed(1);
      document.getElementById("soilLimeNum").value = hl.toFixed(1);
      renderActiveVLab();
    };
  }

  function syncSoilLabChallenge() {
    setLabChallenge(
      "Pin <strong>Sandy Loam (CEC 8)</strong>, then switch to <strong>Volcanic Clay (CEC 32)</strong> with Legumes to see how higher CEC buffers acidity and increases lime requirement.",
      "Load Volcanic Clay + Legumes",
      function() {
        document.getElementById("soilTexture").value = "32";
        document.getElementById("soilCrop").value = "legume";
        document.getElementById("soilInitPh").value = "4.65";
        document.getElementById("soilInitPhNum").value = "4.65";
        renderActiveVLab();
      }
    );
  }

  function syncWatershedChallenge(wsMode) {
    if (wsMode === "dosag") {
      setLabChallenge(
        "Pin an untreated discharge (<strong>0% BOD Removal</strong>), then raise <strong>Treatment BOD Removal %</strong> until the river stays strictly out of hypoxia (DO<sub>min</sub> ≥ 6.0 mg/L).",
        "Load Raw Discharge",
        function() {
          document.getElementById("envBod").value = "35";
          document.getElementById("envBodNum").value = "35";
          document.getElementById("envBodRemoval").value = "0";
          document.getElementById("envBodRemovalNum").value = "0";
          renderActiveVLab();
        }
      );
    } else if (wsMode === "metal") {
      setLabChallenge(
        "Try treating <strong>25 mg/L Pb²⁺</strong> down to its <strong>0.015 mg/L</strong> MCL using pH alone—notice amphoteric redissolution above pH 10, then polish with <strong>Activated Carbon</strong>.",
        "Load Pb²⁺ pH-Only Trap",
        function() {
          document.getElementById("envMetalIon").value = "Pb";
          document.getElementById("envMetalView").value = "solubility";
          document.getElementById("envMetalInit").value = "25";
          document.getElementById("envMetalPh").value = "10.6";
          document.getElementById("envMetalPhNum").value = "10.6";
          document.getElementById("envCarbonDose").value = "0";
          document.getElementById("envCarbonDoseNum").value = "0.0";
          renderActiveVLab();
        }
      );
    } else {
      setLabChallenge(
        "Load a vulnerable <strong>Granite Basin (12 mg/L)</strong> under 1.0 meq/L acid rain, then add enough <strong>Liming Dose (CaCO₃)</strong> to restore lake pH above 6.5.",
        "Load Acidified Granite Lake",
        function() {
          document.getElementById("envWatershedAlk").value = "12";
          document.getElementById("envLimeRemed").value = "0";
          document.getElementById("envAcidLoad").value = "1.00";
          document.getElementById("envAcidLoadNum").value = "1.00";
          renderActiveVLab();
        }
      );
    }
  }

  function computeEnvMetalState() {
    const ion = document.getElementById("envMetalIon")?.value || "Pb";
    const view = document.getElementById("envMetalView")?.value || "solubility";
    const c0 = Math.max(1, parseFloat(document.getElementById("envMetalInit")?.value) || 25);
    const ph = Math.max(5.0, Math.min(11.5, parseFloat(document.getElementById("envMetalPhNum")?.value) || 8.8));
    const dose = Math.max(0, parseFloat(document.getElementById("envCarbonDoseNum")?.value) || 0);
    const meta = {
      Pb: { mw: 207.2, pksp: 19.8, mcl: 0.015, amph: true, kl: 0.45, qm: 42 },
      Cu: { mw: 63.55, pksp: 19.3, mcl: 1.30, amph: false, kl: 0.55, qm: 34 },
      Cd: { mw: 112.41, pksp: 14.4, mcl: 0.005, amph: false, kl: 0.35, qm: 26 }
    }[ion];
    const dissAtPh = function(p) {
      const oh = Math.pow(10, p - 14);
      let mMol = Math.pow(10, -meta.pksp) / (oh * oh);
      if (meta.amph && p > 9.8) mMol += 1e-6 * Math.pow(10, p - 9.8);
      return Math.min(c0, mMol * meta.mw * 1000);
    };
    const afterPrecip = dissAtPh(ph);
    let ce = afterPrecip;
    if (dose > 0 && afterPrecip > 1e-6) {
      let lo = 0, hi = afterPrecip;
      for (let i = 0; i < 40; i++) {
        const mid = 0.5 * (lo + hi);
        const lhs = mid + dose * ((meta.qm * meta.kl * mid) / (1 + meta.kl * mid));
        if (lhs > afterPrecip) hi = mid; else lo = mid;
      }
      ce = 0.5 * (lo + hi);
    }
    const qe = dose > 0 ? ((afterPrecip - ce) / dose) : 0;
    const precipitates = afterPrecip < c0 * 0.65;
    return {
      ion: ion, view: view, c0: c0, ph: ph, dose: dose, meta: meta,
      dissAtPh: dissAtPh, afterPrecip: afterPrecip, ce: ce, qe: qe,
      precipitates: precipitates, passMcl: ce <= meta.mcl
    };
  }

  function syncOceanChallenge() {
    setLabChallenge(
      "Pin a warm tropical ocean (<strong>25 °C</strong>), then drop SST to <strong>2 °C</strong> (polar ocean) at 800 ppm pCO₂—cold water absorbs more CO₂, pushing Ω<sub>arag</sub> near or below the dissolution threshold!",
      "Load Polar Ocean (2 °C, 800 ppm)",
      function() {
        document.getElementById("envOceanView").value = "omega";
        document.getElementById("envSst").value = "2.0";
        document.getElementById("envPco2").value = "800";
        document.getElementById("envPco2Num").value = "800";
        renderActiveVLab();
      }
    );
  }

  function syncLeachingChallenge() {
    setLabChallenge(
      "Pin <strong>Pb²⁺</strong> across pH 4–8.5, then switch to <strong>As(V)/As(III)</strong>: notice how liming immobilizes Pb²⁺ yet <em>increases</em> Arsenic oxyanion desorption!",
      "Load Arsenic Desorption Test",
      function() {
        document.getElementById("envSoilMetal").value = "As";
        document.getElementById("envSoilView").value = "ph";
        document.getElementById("envSoilPh").value = "7.6";
        document.getElementById("envSoilPhNum").value = "7.6";
        renderActiveVLab();
      }
    );
  }

  function computeEnvLeachingParams() {
    const metal = document.getElementById("envSoilMetal")?.value || "Pb";
    const cec = parseFloat(document.getElementById("envSoilCec")?.value) || 16;
    const phytoMult = parseFloat(document.getElementById("envPhytoPlant")?.value) || 1.0;
    const view = document.getElementById("envSoilView")?.value || "ph";
    const ph = Math.max(4.0, Math.min(8.5, parseFloat(document.getElementById("envSoilPhNum")?.value) || 5.5));
    const eh = Math.max(-200, Math.min(600, parseFloat(document.getElementById("envSoilEhNum")?.value) || 380));
    const som = Math.max(0.5, parseFloat(document.getElementById("envSoilSom")?.value) || 2.5);
    const yrs = Math.max(1, parseInt(document.getElementById("envPhytoYears")?.value, 10) || 5);
    const sorpPower = (cec * 0.45 + som * 5.0) / 18;
    const mobilePctAt = function(pVal, ehVal) {
      if (metal === "Pb") return Math.max(1, Math.min(95, (72 * Math.exp(-(pVal - 4.0) * 0.85)) / sorpPower));
      if (metal === "Cd") return Math.max(2, Math.min(98, (92 * Math.exp(-(pVal - 4.0) * 0.55)) / Math.sqrt(sorpPower)));
      if (metal === "Cr") {
        const fracCr6 = 1 / (1 + Math.exp(-(ehVal - 320) / 60));
        return Math.max(2, Math.min(96, fracCr6 * (55 + (pVal - 4) * 8) / Math.sqrt(sorpPower) + (1 - fracCr6) * 5));
      }
      const fracAs3 = 1 / (1 + Math.exp((ehVal - 120) / 65));
      return Math.max(4, Math.min(96, (25 + (pVal - 4.0) * 9 + fracAs3 * 28) / Math.sqrt(sorpPower)));
    };
    const mobPct = mobilePctAt(ph, eh);
    const kPhyto = (0.08 + 0.28 * (mobPct / 100)) * phytoMult;
    const remPhyto = 100 * Math.exp(-kPhyto * yrs);
    const speciesTxt = metal === "Cr"
      ? (eh > 320 ? "Cr(VI) CrO₄²⁻" : "Cr(III) Fixed")
      : (metal === "As" ? (eh < 120 ? "As(III)" : "As(V)") : (metal + "²⁺"));
    const redoxTxt = eh > 300 ? "Oxic" : (eh >= 100 ? "Suboxic" : "Anoxic");
    return {
      metal: metal, cec: cec, phytoMult: phytoMult, view: view, ph: ph, eh: eh, som: som, yrs: yrs,
      mobPct: mobPct, kPhyto: kPhyto, remPhyto: remPhyto, speciesTxt: speciesTxt, redoxTxt: redoxTxt,
      mobilePctAt: mobilePctAt
    };
  }
  
  function computeEnvDoSagParams() {
    const bodRaw = Math.max(2, parseFloat(document.getElementById("envBodNum").value) || 28);
    const removalPct = Math.max(0, Math.min(95, parseFloat(document.getElementById("envBodRemovalNum").value) || 0));
    const bodEff = bodRaw * (1 - removalPct / 100);
    const nut = Math.max(1.0, parseFloat(document.getElementById("envNutNum").value) || 1.4);
    const tc = Math.max(5, Math.min(38, parseFloat(document.getElementById("envStreamTemp").value) || 24));
    const flow = Math.max(0.5, parseFloat(document.getElementById("envStreamFlow").value) || 2.0);
    const reaerMult = parseFloat(document.getElementById("envReaerFactor").value) || 1.0;

    const tk = tc + 273.15;
    const doSat = Math.exp(-139.34411 + 1.575701e5 / tk - 6.642308e7 / (tk * tk) + 1.243800e10 / Math.pow(tk, 3) - 8.621949e11 / Math.pow(tk, 4));
    const l0 = bodEff * nut * 1.35;
    const k1 = 0.25 * Math.pow(1.047, tc - 20);
    const k2 = (0.58 + 0.14 * flow) * reaerMult * Math.pow(1.024, tc - 20);
    const d0 = Math.max(0.2, doSat * 0.1);
    let estCritKm = 40;
    if (Math.abs(k2 - k1) >= 1e-4 && k1 * l0 > 0) {
      const ratio = (k2 / k1) * (1 - (d0 * (k2 - k1)) / (k1 * l0));
      if (ratio > 1) estCritKm = (Math.log(ratio) / (k2 - k1)) * flow * 24;
    } else if (k1 * l0 > 0) {
      estCritKm = Math.max(0, (1 / k1) - (d0 / (k1 * l0))) * flow * 24;
    }
    const maxKm = Math.max(80, Math.min(360, Math.ceil((Math.max(estCritKm, 40) * 2.15) / 20) * 20));
    const doAtKm = function(km) {
      const t = km / (flow * 24);
      const term1 = Math.abs(k2 - k1) < 1e-4
        ? (k1 * l0 * t * Math.exp(-k1 * t))
        : ((k1 * l0) / (k2 - k1)) * (Math.exp(-k1 * t) - Math.exp(-k2 * t));
      const deficit = term1 + d0 * Math.exp(-k2 * t);
      return { doVal: Math.max(0, doSat - deficit), bodVal: l0 * Math.exp(-k1 * t) };
    };
    let minDo = doSat, critKm = 0;
    const scanStep = maxKm / 160;
    for (let x = 0; x <= maxKm; x += scanStep) {
      const res = doAtKm(x);
      if (res.doVal < minDo) { minDo = res.doVal; critKm = x; }
    }
    return { doSat: doSat, l0: l0, bodEff: bodEff, k1: k1, k2: k2, minDo: minDo, critKm: critKm, maxKm: maxKm, doAtKm: doAtKm };
  }

  function computeEnvOceanState(pco2Val, sst, sal) {
    const tk = sst + 273.15;
    const k0 = Math.exp(-58.0931 + 90.5069 * (100 / tk) + 22.2940 * Math.log(tk / 100) + sal * (0.027766 - 0.025888 * (tk / 100) + 0.0050578 * Math.pow(tk / 100, 2)));
    const pk1 = 3633.86 / tk - 61.2172 + 9.67770 * Math.log(tk) - 0.011555 * sal + 0.0001152 * sal * sal;
    const pk2 = 471.78 / tk + 25.9290 - 3.16967 * Math.log(tk) - 0.01781 * sal + 0.0001122 * sal * sal;
    const k1 = Math.pow(10, -pk1), k2 = Math.pow(10, -pk2);
    const co2Aq = k0 * (pco2Val * 1e-6) * 1e6;
    const ta = 2300;
    let lo = 6.8, hi = 8.8;
    for (let i = 0; i < 45; i++) {
      const ph = 0.5 * (lo + hi), h = Math.pow(10, -ph);
      const caEst = co2Aq * (k1 / h + (2 * k1 * k2) / (h * h));
      if (caEst > ta) hi = ph; else lo = ph;
    }
    const ph = 0.5 * (lo + hi), h = Math.pow(10, -ph);
    const hco3 = co2Aq * (k1 / h), co3 = hco3 * (k2 / h);
    const kspArag = 6.65e-7 * 1e12 * (1 - 0.008 * (sst - 25));
    const caIon = 10280 * (sal / 35);
    const omegaArag = (caIon * co3) / kspArag;
    return { ph: ph, k1: k1, k2: k2, co2Aq: co2Aq, hco3: hco3, co3: co3, omega: omegaArag };
  }

  function computeEnvSmogDiurnal() {
    const noxBase = parseFloat(document.getElementById("envNoxNum").value) || 60;
    const isWeekend = Boolean(document.getElementById("envSmogWeekend").checked);
    const noxIn = noxBase * (isWeekend ? 0.60 : 1.0);
    const vocIn = parseFloat(document.getElementById("envVocNum").value) || 280;
    const uv = parseFloat(document.getElementById("envUvLevel").value) || 1.0;
    const inv = parseFloat(document.getElementById("envInversion").value) || 1.0;
    const tc = parseFloat(document.getElementById("envSmogTemp").value) || 30;
    const tempBoost = 1 + 0.018 * (tc - 25);

    const ratio = vocIn / Math.max(1, noxIn);
    const regime = ratio < 6 ? "VOC-Limited" : (ratio > 10 ? "NOₓ-Limited" : "Transition Regime");
    const prodEff = (ratio / (ratio + 5.5)) * (noxIn / (noxIn + 35));
    const series = [];
    let peakO3 = 0, peakHr = 14;
    for (let h = 0; h <= 24; h += 0.5) {
      const rushAm = Math.exp(-Math.pow((h - 7.5) / 1.8, 2));
      const rushPm = 0.65 * Math.exp(-Math.pow((h - 17.5) / 2.2, 2));
      const sun = Math.max(0, Math.sin(((h - 6) / 12) * Math.PI));
      const no = (noxIn * inv * 0.65) * (rushAm + rushPm) * (1 - 0.65 * sun * uv);
      const no2 = (noxIn * inv * 0.45) * (0.35 + 0.7 * rushAm + 0.5 * rushPm) * (0.4 + 0.6 * sun);
      const o3 = 22 + 185 * prodEff * uv * inv * tempBoost * Math.exp(-Math.pow((h - 14.0) / 3.4, 2)) - 0.22 * no;
      const cleanO3 = Math.max(5, o3);
      if (cleanO3 > peakO3) { peakO3 = cleanO3; peakHr = h; }
      series.push({ h: h, no: Math.max(0, no), no2: Math.max(0, no2), o3: cleanO3 });
    }
    return { noxEff: noxIn, isWeekend: isWeekend, ratio: ratio, regime: regime, peakO3: peakO3, peakHr: peakHr, series: series };
  }

  const ECOTOX_COMPOUNDS = {
    cu:           { name: "Cu²⁺",         ec50: 18,   ssdMu: 1.45, ssdSig: 0.42, unit: "µg/L" },
    cd:           { name: "Cd²⁺",         ec50: 12,   ssdMu: 1.28, ssdSig: 0.48, unit: "µg/L" },
    chlorpyrifos: { name: "Chlorpyrifos", ec50: 0.45, ssdMu: -0.15, ssdSig: 0.52, unit: "µg/L" },
    atrazine:     { name: "Atrazine",     ec50: 85,   ssdMu: 2.05, ssdSig: 0.55, unit: "µg/L" },
    pfos:         { name: "PFOS",         ec50: 1200, ssdMu: 3.15, ssdSig: 0.45, unit: "µg/L" }
  };

  function computeEcotoxState() {
    const mode = document.getElementById("envEcoMode")?.value || "dose_ssd";
    const chemKey = document.getElementById("envEcoChem")?.value || "cu";
    const view = document.getElementById("envEcoView")?.value || "drc";
    const chem = ECOTOX_COMPOUNDS[chemKey] || ECOTOX_COMPOUNDS.cu;

    const pec = Math.max(0.05, Math.min(5000, parseFloat(document.getElementById("envEcoConcNum")?.value) || 10.0));
    const nH = Math.max(0.5, Math.min(4.0, parseFloat(document.getElementById("envEcoHill")?.value) || 1.6));
    const af = Math.max(10, parseFloat(document.getElementById("envEcoAf")?.value) || 10);
    const tu2 = Math.max(0, Math.min(2.0, parseFloat(document.getElementById("envEcoMixTuNum")?.value) || 0.0));

    const tu1 = pec / chem.ec50;
    const tuTot = tu1 + tu2;
    const effectAtConc = function(c, extraTu) {
      const tu = Math.max(1e-9, c / chem.ec50 + (extraTu || 0));
      return 100 / (1 + Math.pow(tu, -nH));
    };
    const mortPct = effectAtConc(pec, tu2);
    const hc5 = Math.pow(10, chem.ssdMu - 1.645 * chem.ssdSig);
    const pnec = hc5 / af;
    const rq = pec / pnec;

    const blmView = document.getElementById("envEcoBlmView")?.value || "blm";
    const blmMetal = document.getElementById("envEcoBlmMetal")?.value || "cu";
    const blmPh = Math.max(5.5, Math.min(8.5, parseFloat(document.getElementById("envEcoBlmPhNum")?.value) || 7.2));
    const hardMg = Math.max(10, Math.min(300, parseFloat(document.getElementById("envEcoBlmHardNum")?.value) || 60));
    const docMg = Math.max(0.5, Math.min(20.0, parseFloat(document.getElementById("envEcoBlmDocNum")?.value) || 3.0));

    const blmMeta = {
      cu: { name: "Cu²⁺", baseLc50: 8.5, kDoc: 0.42, kCa: 0.018, kH: 0.45 },
      cd: { name: "Cd²⁺", baseLc50: 5.2, kDoc: 0.16, kCa: 0.026, kH: 0.35 },
      zn: { name: "Zn²⁺", baseLc50: 42.0, kDoc: 0.12, kCa: 0.022, kH: 0.30 }
    }[blmMetal];

    const blmLc50At = function(pVal, hVal, dVal) {
      const fFree = 1 / (1 + blmMeta.kDoc * dVal + 0.35 * Math.pow(10, pVal - 7.5));
      const hMolRatio = Math.pow(10, 7.0 - pVal);
      const compProtect = 1 + blmMeta.kCa * hVal + blmMeta.kH * hMolRatio;
      return blmMeta.baseLc50 * (compProtect / fFree);
    };
    const blmLc50 = blmLc50At(blmPh, hardMg, docMg);
    const blmFreePct = (100 / (1 + blmMeta.kDoc * docMg + 0.35 * Math.pow(10, blmPh - 7.5)));

    const logKow = Math.max(1.0, Math.min(8.5, parseFloat(document.getElementById("envEcoLogKowNum")?.value) || 6.2));
    const kMet = Math.max(0.01, parseFloat(document.getElementById("envEcoKmet")?.value) || 0.02);
    const logBcf = Math.max(0, 0.85 * logKow - 0.70 - Math.log10(1 + kMet * 2.5));
    const bcf = Math.pow(10, logBcf);
    const tmfSlope = (logKow - 3.6) * 0.22 - Math.log10(1 + kMet * 3.8) * 0.65;
    const tmf = Math.pow(10, Math.max(-0.5, Math.min(0.9, tmfSlope)));

    return {
      mode: mode, chemKey: chemKey, chem: chem, view: view, pec: pec, nH: nH, af: af,
      tu1: tu1, tu2: tu2, tuTot: tuTot, mortPct: mortPct, hc5: hc5, pnec: pnec, rq: rq,
      effectAtConc: effectAtConc, blmView: blmView, blmMetal: blmMetal, blmMeta: blmMeta,
      blmPh: blmPh, hardMg: hardMg, docMg: docMg, blmLc50: blmLc50, blmLc50At: blmLc50At, blmFreePct: blmFreePct,
      logKow: logKow, kMet: kMet, bcf: bcf, tmf: tmf, tmfSlope: tmfSlope
    };
  }

  function renderEnvChemLab(ctx, W, H, textColor, gridColor) {
    const sub = vlabState.envSub || "watershed";
    const out = document.getElementById("envReadout");
    const linkBtn = document.getElementById("envContextLinkerBtn");
    const conceptTitle = document.getElementById("labConceptTitle");
    const conceptText = document.getElementById("labConceptText");

    if (sub === "watershed") {
      const wsMode = document.getElementById("envWsMode").value;
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const sp = linkBtn.querySelector("span");
        if (sp) sp.textContent = "Water Quality Assays";
      }

      if (wsMode === "dosag") {
        const d = computeEnvDoSagParams();
        const statusBadge = d.minDo >= 6
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Healthy (DO ≥ 6 mg/L)</span>"
          : (d.minDo >= 4
            ? '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " Stressed (4–6 mg/L)</span>"
            : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Hypoxic (&lt; 4 mg/L)</span>");
        const critDeficit = d.doSat - d.minDo;

        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Stream Health</span>' + statusBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Min. DO</div><div class="res-metric-val">' + d.minDo.toFixed(2) + " mg/L</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">DO<sub>sat</sub></div><div class="res-metric-val">' + d.doSat.toFixed(2) + " mg/L</div></div>" +
          "</div>";

        setLabDynamicEq(
          "<span><strong>Streeter–Phelps:</strong> D(t) = [k<sub>1</sub>L<sub>0</sub>/(k<sub>2</sub>−k<sub>1</sub>)](e<sup>−k₁t</sup> − e<sup>−k₂t</sup>) + D<sub>0</sub>e<sup>−k₂t</sup></span>" +
          '<span class="mono">k₁=' + d.k1.toFixed(2) + " d⁻¹ • k₂=" + d.k2.toFixed(2) + " d⁻¹ • x<sub>c</sub>=" + d.critKm.toFixed(1) + " km • D<sub>c</sub>=" + critDeficit.toFixed(2) + " • L₀=" + d.l0.toFixed(1) + " mg/L</span>"
        );

        setLabChallenge(
          "Pin an untreated discharge (<strong>0% BOD Removal</strong>), then raise <strong>Treatment BOD Removal %</strong> until the river stays strictly out of hypoxia (DO<sub>min</sub> ≥ 6.0 mg/L).",
          "Load Raw Discharge",
          function() {
            document.getElementById("envBod").value = "35";
            document.getElementById("envBodNum").value = "35";
            document.getElementById("envBodRemoval").value = "0";
            document.getElementById("envBodRemovalNum").value = "0";
            renderActiveVLab();
          }
        );

        conceptTitle.innerHTML = "Eutrophication &amp; Streeter–Phelps DO Sag Curve";
        conceptText.innerHTML =
          "Excess NO<sub>3</sub><sup>−</sup>/PO<sub>4</sub><sup>3−</sup> runoff drives algal decay and BOD (L<sub>0</sub>), depleting dissolved oxygen downstream.";

        const maxBod = Math.max(12, Math.ceil((d.l0 * 1.1) / 10) * 10);
        const padL = 54, padR = 50, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
        const maxY = Math.max(12, Math.ceil(d.doSat + 2));
        const toX = function(km) { return padL + (km / d.maxKm) * plotW; };
        const toY = function(v) { return padT + plotH - (v / maxY) * plotH; };
        const toBodY = function(b) { return padT + plotH - (Math.min(maxBod, b) / maxBod) * plotH; };
        
        const yHyp = toY(4.0);
        ctx.fillStyle = "rgba(220, 38, 38, 0.08)";
        ctx.fillRect(padL, yHyp, plotW, padT + plotH - yHyp);
        const ySafe = toY(6.0);
        ctx.fillStyle = "rgba(22, 163, 74, 0.06)";
        ctx.fillRect(padL, padT, plotW, ySafe - padT);

        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const v = (maxY / 4) * i, y = toY(v);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText(v.toFixed(0), padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let km = 0; km <= d.maxKm; km += 20) {
          const x = toX(km);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(String(km), x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Downstream Distance (km)", "Concentration (mg/L)", textColor);
        drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, 0, maxBod, "BOD (mg/L)", "#d97706", 4);

        const ySat = toY(d.doSat);
        ctx.save(); ctx.setLineDash([2, 3]); ctx.strokeStyle = "#16a34a";
        ctx.beginPath(); ctx.moveTo(padL, ySat); ctx.lineTo(padL + plotW, ySat); ctx.stroke();
        ctx.restore();

        drawLabGhostCurve(ctx, toX, toY);
        const doPts = [];
        ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let x = 0; x <= d.maxKm; x += 1) {
          const pt = d.doAtKm(x);
          doPts.push({ x: x, y: pt.doVal });
          if (x === 0) ctx.moveTo(toX(x), toY(pt.doVal)); else ctx.lineTo(toX(x), toY(pt.doVal));
        }
        ctx.stroke();
        vlabState.ghostCandidate = { lab: "envchem", label: "Baseline DO", points: doPts };

        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#d97706"; ctx.lineWidth = 2.0; ctx.beginPath();
        for (let x = 0; x <= d.maxKm; x += 1) {
          const pt = d.doAtKm(x), py = toBodY(pt.bodVal);
          if (x === 0) ctx.moveTo(toX(x), py); else ctx.lineTo(toX(x), py);
        }
        ctx.stroke(); ctx.restore();

        const cx = toX(d.critKm), cy = toY(d.minDo);
        ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = "#dc2626";
        ctx.beginPath(); ctx.moveTo(cx, padT); ctx.lineTo(cx, padT + plotH); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, Math.PI * 2); ctx.fill();

        drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
          { color: "#2563eb", text: "— DO" },
          { color: "#d97706", text: "--- BOD" },
          { color: "#16a34a", text: "··· DO(sat)" }
        ]);
        ctx.fillStyle = "#dc2626"; ctx.fillText("Hypoxic (<4)", padL + 6, yHyp + 14);
        ctx.save();
        ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#15803d";
        ctx.textAlign = "right";
        ctx.fillText("Healthy (DO ≥ 6)", padL + plotW - 6, padT + 13);
        ctx.restore();

        const flow = Math.max(0.5, parseFloat(document.getElementById("envStreamFlow").value) || 2.0);
        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const hKm = Math.max(0, Math.min(d.maxKm, ((px - padL) / plotW) * d.maxKm));
          const r = d.doAtKm(hKm);
          return {
            x: toX(hKm), y: toY(r.doVal), dotColor: "#2563eb", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["x = " + hKm.toFixed(1) + " km (t=" + (hKm / flow).toFixed(1) + " h)", "DO = " + r.doVal.toFixed(2) + " mg/L • BOD = " + r.bodVal.toFixed(1) + " mg/L"]
          };
        };
        return;
      }

      if (wsMode === "metal") {
        const ion = document.getElementById("envMetalIon").value;
        const view = document.getElementById("envMetalView").value;
        const c0 = Math.max(1, parseFloat(document.getElementById("envMetalInit").value) || 25);
        const ph = Math.max(5.0, Math.min(11.5, parseFloat(document.getElementById("envMetalPhNum").value) || 8.8));
        const dose = Math.max(0, parseFloat(document.getElementById("envCarbonDoseNum").value) || 0);
        const meta = {
          Pb: { mw: 207.2, pksp: 19.8, mcl: 0.015, amph: true, kl: 0.45, qm: 42 },
          Cu: { mw: 63.55, pksp: 19.3, mcl: 1.30, amph: false, kl: 0.55, qm: 34 },
          Cd: { mw: 112.41, pksp: 14.4, mcl: 0.005, amph: false, kl: 0.35, qm: 26 }
        }[ion];

        const dissAtPh = function(p) {
          const oh = Math.pow(10, p - 14);
          let mMol = Math.pow(10, -meta.pksp) / (oh * oh);
          if (meta.amph && p > 9.8) mMol += 1e-6 * Math.pow(10, p - 9.8);
          return Math.min(c0, mMol * meta.mw * 1000);
        };
        const afterPrecip = dissAtPh(ph);
        let ce = afterPrecip;
        if (dose > 0 && afterPrecip > 1e-6) {
          let lo = 0, hi = afterPrecip;
          for (let i = 0; i < 40; i++) {
            const mid = 0.5 * (lo + hi);
            const lhs = mid + dose * ((meta.qm * meta.kl * mid) / (1 + meta.kl * mid));
            if (lhs > afterPrecip) hi = mid; else lo = mid;
          }
          ce = 0.5 * (lo + hi);
        }
        const qe = dose > 0 ? ((afterPrecip - ce) / dose) : 0;
        const passMcl = ce <= meta.mcl;

        const mBadge = passMcl
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Compliant (≤ MCL)</span>"
          : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Exceeds MCL</span>";

        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Treatment Target (' + ion + "²⁺)</span>" + mBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Final Conc.</div><div class="res-metric-val">' + (ce < 0.01 ? formatLabNumberHtml(ce, 2) : ce.toFixed(3)) + " mg/L</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Target MCL</div><div class="res-metric-val">' + meta.mcl + " mg/L</div></div>" +
          "</div>";

        setLabDynamicEq(
          "<span><strong>Two-Stage:</strong> M<sup>2+</sup> + 2 OH<sup>−</sup> ⇌ M(OH)<sub>2</sub>(s)  |  q<sub>e</sub> = q<sub>max</sub>K<sub>L</sub>C<sub>e</sub> / (1 + K<sub>L</sub>C<sub>e</sub>)</span>" +
          '<span class="mono">Precip: ' + (afterPrecip < 0.01 ? formatLabNumberHtml(afterPrecip, 2) : afterPrecip.toFixed(2)) + " mg/L • q<sub>e</sub> = " + qe.toFixed(2) + " mg/g</span>"
        );

        setLabChallenge(
          "Try treating <strong>25 mg/L Pb²⁺</strong> down to its <strong>0.015 mg/L</strong> MCL using pH alone—notice amphoteric redissolution above pH 10, then polish with <strong>Activated Carbon</strong>.",
          "Load Pb²⁺ pH-Only Trap",
          function() {
            document.getElementById("envMetalIon").value = "Pb";
            document.getElementById("envMetalView").value = "solubility";
            document.getElementById("envMetalInit").value = "25";
            document.getElementById("envMetalPh").value = "10.6";
            document.getElementById("envMetalPhNum").value = "10.6";
            document.getElementById("envCarbonDose").value = "0";
            document.getElementById("envCarbonDoseNum").value = "0.0";
            renderActiveVLab();
          }
        );

        conceptTitle.innerHTML = "Hydroxide Precipitation &amp; Activated Carbon Polishing";
        conceptText.innerHTML =
          "Raising pH precipitates M(OH)<sub>2</sub> according to K<sub>sp</sub> (note amphoteric Pb<sup>2+</sup> redissolves as Pb(OH)<sub>3</sub><sup>−</sup> above pH 10). Hover or click the pH curve, or switch Plot View to inspect the Langmuir isotherm.";

        const padL = 56, padR = 20, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";

        if (view === "isotherm") {
          const maxCe = Math.max(5, Math.min(c0, Math.ceil(afterPrecip * 1.2 + 2)));
          const maxQ = meta.qm * 1.1;
          const toIX = function(cv) { return padL + (cv / maxCe) * plotW; };
          const toIY = function(qv) { return padT + plotH - (qv / maxQ) * plotH; };

          ctx.textAlign = "right";
          for (let i = 0; i <= 4; i++) {
            const qv = (maxQ / 4) * i, y = toIY(qv);
            ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
            ctx.fillText(qv.toFixed(0), padL - 7, y + 3.5);
          }
          ctx.textAlign = "center";
          for (let i = 0; i <= 4; i++) {
            const cv = (maxCe / 4) * i, x = toIX(cv);
            ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
            ctx.fillText(cv.toFixed(1), x, padT + plotH + 15);
          }
          ctx.textAlign = "left";
          drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Equilibrium Conc. Cₑ (mg/L)", "Carbon Uptake qₑ (mg/g)", textColor);

          drawLabGhostCurve(ctx, toIX, toIY);
          const isoPts = [];
          ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2.6; ctx.beginPath();
          for (let i = 0; i <= 50; i++) {
            const cv = (maxCe / 50) * i, qv = (meta.qm * meta.kl * cv) / (1 + meta.kl * cv);
            isoPts.push({ x: cv, y: qv });
            if (i === 0) ctx.moveTo(toIX(cv), toIY(qv)); else ctx.lineTo(toIX(cv), toIY(qv));
          }
          ctx.stroke();
          vlabState.ghostCandidate = { lab: "envchem", label: "Baseline Isotherm", points: isoPts };

          const curCe = Math.min(maxCe, ce), curQ = (meta.qm * meta.kl * curCe) / (1 + meta.kl * curCe);
          ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
          ctx.beginPath(); ctx.arc(toIX(curCe), toIY(curQ), 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#2563eb"; ctx.fillText("— Langmuir Isotherm (qₘₐₓ = " + meta.qm + " mg/g)", padL + 4, 14);

          vlabState.hoverSolver = function(px, py) {
            if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
            const hc = Math.max(0, Math.min(maxCe, ((px - padL) / plotW) * maxCe));
            const hq = (meta.qm * meta.kl * hc) / (1 + meta.kl * hc);
            return { x: toIX(hc), y: toIY(hq), dotColor: "#2563eb", padL: padL, padR: padR, padT: padT, padB: padB, lines: ["Cₑ = " + hc.toFixed(2) + " mg/L", "qₑ = " + hq.toFixed(2) + " mg/g"] };
          };
          return;
        }

        const minLog = -6, maxLog = 2;
        const toPX = function(p) { return padL + ((p - 5) / 6.5) * plotW; };
        const toY = function(mgL) {
          const lv = Math.max(minLog, Math.min(maxLog, Math.log10(Math.max(1e-7, mgL))));
          return padT + plotH - ((lv - minLog) / (maxLog - minLog)) * plotH;
        };
        const yMcl = toY(meta.mcl);
        ctx.fillStyle = "rgba(22, 163, 74, 0.08)";
        ctx.fillRect(padL, yMcl, plotW, padT + plotH - yMcl);
        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";

        ctx.textAlign = "right";
        for (let lv = minLog; lv <= maxLog; lv += 2) {
          const y = toY(Math.pow(10, lv));
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText("10" + toSuperscriptStr(String(lv)), padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let p = 5; p <= 11; p += 1) {
          const x = toPX(p);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(String(p), x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Treatment pH", "Dissolved Metal (mg/L)", textColor);

        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#16a34a";
        ctx.beginPath(); ctx.moveTo(padL, yMcl); ctx.lineTo(padL + plotW, yMcl); ctx.stroke();
        ctx.restore();

        drawLabGhostCurve(ctx, toPX, toY);
        const solPts = [];
        ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let i = 0; i <= 65; i++) {
          const pv = 5 + (6.5 / 65) * i, dv = dissAtPh(pv);
          solPts.push({ x: pv, y: dv });
          if (i === 0) ctx.moveTo(toPX(pv), toY(dv)); else ctx.lineTo(toPX(pv), toY(dv));
        }
        ctx.stroke();
        vlabState.ghostCandidate = { lab: "envchem", label: ion + " Solubility", points: solPts };

        const cx = toPX(ph);
        ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.arc(cx, toY(afterPrecip), 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#2563eb"; ctx.beginPath(); ctx.arc(cx, toY(ce), 6, 0, Math.PI * 2); ctx.fill();
        drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
          { color: ptState.darkMode ? "#f87171" : "#7b1113", text: "— Precip." },
          { color: "#2563eb", text: "● +Carbon" },
          { color: "#16a34a", text: "--- MCL (" + meta.mcl + ")" }
        ]);
        ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#15803d";
        ctx.fillText("Compliant (≤ MCL)", padL + 6, Math.min(padT + plotH - 6, yMcl + 13));

        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const hp = Math.max(5.0, Math.min(11.5, 5.0 + ((px - padL) / plotW) * 6.5));
          const hd = dissAtPh(hp);
          return {
            x: toPX(hp), y: toY(hd), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["pH = " + hp.toFixed(2), "Dissolved " + ion + "²⁺ = " + (hd < 0.01 ? hd.toExponential(2) : hd.toFixed(2)) + " mg/L"]
          };
        };
        vlabState.clickSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
          const hp = Math.max(5.0, Math.min(11.5, 5.0 + ((px - padL) / plotW) * 6.5));
          document.getElementById("envMetalPh").value = hp.toFixed(1);
          document.getElementById("envMetalPhNum").value = hp.toFixed(1);
          renderActiveVLab();
        };
        return;
      }

      // Mode C: Acid Rain & CaCO3 Buffering
      const natAlk = parseFloat(document.getElementById("envWatershedAlk").value) || 65;
      const limeDose = Math.max(0, parseFloat(document.getElementById("envLimeRemed").value) || 0);
      const alkMg = natAlk + limeDose;
      const loadMeq = Math.max(0, parseFloat(document.getElementById("envAcidLoadNum").value) || 0.9);
      const lakePhAt = function(alk, acidMeq) {
        const alkMeq = alk / 50.043;
        const net = alkMeq - acidMeq;
        if (net > 0.05) return Math.min(8.3, 6.45 + 0.9 * Math.log10(net / 0.1 + 1));
        if (net > -0.05) return 5.8 + (net + 0.05) * 6;
        return Math.max(3.2, -Math.log10(Math.max(1e-5, (-net) * 1e-3)));
      };
      const curPh = lakePhAt(alkMg, loadMeq);
      const unbufPh = lakePhAt(10, loadMeq);
      const capMeq = alkMg / 50.043;

      const arBadge = curPh >= 6.0
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Buffered (pH ≥ 6.0)</span>"
        : (curPh >= 5.5
          ? '<span class="lab-status-pill warn">Alkalinity Exhausted ⚠</span>'
          : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Acidified (&lt; 5.5)</span>");

      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Watershed Status</span>' + arBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Lake pH</div><div class="res-metric-val">' + curPh.toFixed(2) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Unbuffered pH</div><div class="res-metric-val">' + unbufPh.toFixed(2) + "</div></div>" +
        "</div>";

      setLabDynamicEq(
        "<span><strong>Neutralization:</strong> HCO<sub>3</sub><sup>−</sup> + H<sup>+</sup> → H<sub>2</sub>CO<sub>3</sub> → H<sub>2</sub>O + CO<sub>2</sub>↑</span>" +
        '<span class="mono">Rem. Cap: ' + Math.max(0, capMeq - loadMeq).toFixed(2) + " / " + capMeq.toFixed(2) + " meq/L • Alk: " + alkMg + " mg/L</span>"
      );

      setLabChallenge(
        "Load a vulnerable <strong>Granite Basin (12 mg/L)</strong> under 1.0 meq/L acid rain, then add enough <strong>Liming Dose (CaCO₃)</strong> to restore lake pH above 6.5.",
        "Load Acidified Granite Lake",
        function() {
          document.getElementById("envWatershedAlk").value = "12";
          document.getElementById("envLimeRemed").value = "0";
          document.getElementById("envAcidLoad").value = "1.00";
          document.getElementById("envAcidLoadNum").value = "1.00";
          renderActiveVLab();
        }
      );

      conceptTitle.innerHTML = "Acid Rain Neutralization &amp; Carbonate Alkalinity";
      conceptText.innerHTML =
        "Limestone watersheds buffer H<sub>2</sub>SO<sub>4</sub>/HNO<sub>3</sub> inputs until total alkalinity is exhausted (amber dashed breakpoint), after which pH drops into the shaded stress zone (&lt;5.5). Click the plot to adjust acid rain load.";

      const padL = 54, padR = 20, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
      const toX = function(ld) { return padL + (ld / 4) * plotW; };
      const toY = function(p) { return padT + plotH - ((p - 3) / 5.5) * plotH; };
      const yStress = toY(5.5);
      ctx.fillStyle = "rgba(220, 38, 38, 0.07)";
      ctx.fillRect(padL, yStress, plotW, padT + plotH - yStress);

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "right";
      for (let p = 3; p <= 8; p += 1) {
        const y = toY(p);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
        ctx.fillText(String(p), padL - 7, y + 3.5);
      }
      ctx.textAlign = "center";
      for (let a = 0; a <= 4; a += 1) {
        const x = toX(a);
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(a.toFixed(1), x, padT + plotH + 15);
      }
      ctx.textAlign = "left";
      drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Cumulative Acid Rain Load (meq H⁺/L)", "Lake pH", textColor);

      if (capMeq <= 4.0) {
        const xCap = toX(capMeq);
        ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = "#d97706";
        ctx.beginPath(); ctx.moveTo(xCap, padT); ctx.lineTo(xCap, padT + plotH); ctx.stroke();
        ctx.restore();
      }
      drawLabGhostCurve(ctx, toX, toY);
      ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 2.0; ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const ld = (4 / 60) * i;
        if (i === 0) ctx.moveTo(toX(ld), toY(lakePhAt(10, ld))); else ctx.lineTo(toX(ld), toY(lakePhAt(10, ld)));
      }
      ctx.stroke(); ctx.restore();
      const bufPts = [];
      ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2.6; ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const ld = (4 / 60) * i, pv = lakePhAt(alkMg, ld);
        bufPts.push({ x: ld, y: pv });
        if (i === 0) ctx.moveTo(toX(ld), toY(pv)); else ctx.lineTo(toX(ld), toY(pv));
      }
      ctx.stroke();
      vlabState.ghostCandidate = { lab: "envchem", label: "Baseline Buffering", points: bufPts };

      ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
      ctx.beginPath(); ctx.arc(toX(Math.min(4, loadMeq)), toY(curPh), 6, 0, Math.PI * 2); ctx.fill();
      drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
        { color: "#2563eb", text: "— Buffered" },
        { color: "#94a3b8", text: "--- Granite (Unbuf.)" }
      ]);
      ctx.save();
      ctx.textAlign = "right";
      ctx.fillStyle = ptState.darkMode ? "#fca5a5" : "#dc2626";
      ctx.fillText("Acid Stress Zone (pH < 5.5)", padL + plotW - 6, yStress + 13);
      ctx.restore();
      if (capMeq <= 4.0) {
        ctx.fillStyle = "#d97706";
        ctx.fillText("Cap.", Math.min(padL + plotW - 26, toX(capMeq) + 4), padT + 13);
      }

      vlabState.hoverSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
        const hl = Math.max(0, Math.min(4, ((px - padL) / plotW) * 4));
        const hp = lakePhAt(alkMg, hl), hu = lakePhAt(10, hl);
        return {
          x: toX(hl), y: toY(hp), dotColor: "#2563eb", padL: padL, padR: padR, padT: padT, padB: padB,
          lines: ["Acid Load = " + hl.toFixed(2) + " meq/L", "Buffered pH = " + hp.toFixed(2) + " (Granite " + hu.toFixed(2) + ")"]
        };
      };
      vlabState.clickSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
        const hl = Math.max(0, Math.min(4, ((px - padL) / plotW) * 4));
        document.getElementById("envAcidLoad").value = hl.toFixed(2);
        document.getElementById("envAcidLoadNum").value = hl.toFixed(2);
        renderActiveVLab();
      };
      return;
    }

    if (sub === "ocean") {
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const sp = linkBtn.querySelector("span");
        if (sp) sp.textContent = "pH Speciation Lab";
      }
      const view = document.getElementById("envOceanView").value;
      const pco2 = Math.max(180, Math.min(1200, parseFloat(document.getElementById("envPco2Num").value) || 425));
      const sst = Math.max(0, Math.min(32, parseFloat(document.getElementById("envSst").value) || 20));
      const sal = Math.max(25, Math.min(38, parseFloat(document.getElementById("envSalinity").value) || 35));
      const st = computeEnvOceanState(pco2, sst, sal);
      const omegaBadge = st.omega < 1.0
        ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Shell Dissolution (Ω &lt; 1)</span>"
        : (st.omega < 3.0
          ? '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " Calcifier Stress (1 ≤ Ω &lt; 3)</span>"
          : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Healthy Reef (Ω ≥ 3)</span>");

      const dic = Math.max(1, st.co2Aq + st.hco3 + st.co3);
      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Calcifier Health</span>' + omegaBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Ocean pH</div><div class="res-metric-val">' + st.ph.toFixed(3) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Aragonite Ω</div><div class="res-metric-val">' + st.omega.toFixed(2) + "</div></div>" +
        "</div>";

      setLabDynamicEq(
        "<span><strong>Le Chatelier:</strong> CO<sub>2</sub>(aq) + H<sub>2</sub>O + CO<sub>3</sub><sup>2−</sup> ⇌ 2 HCO<sub>3</sub><sup>−</sup></span>" +
        '<span class="mono">CO₂* ' + ((st.co2Aq / dic) * 100).toFixed(1) + "% • HCO₃⁻ " + ((st.hco3 / dic) * 100).toFixed(1) + "% • CO₃²⁻ " + ((st.co3 / dic) * 100).toFixed(1) + "% • [CO₃²⁻] = " + st.co3.toFixed(0) + " µmol/kg</span>"
      );

      setLabChallenge(
        "Pin a warm tropical ocean (<strong>25 °C</strong>), then drop SST to <strong>2 °C</strong> (polar ocean) at 800 ppm pCO₂—cold water absorbs more CO₂, pushing Ω<sub>arag</sub> near or below the dissolution threshold!",
        "Load Polar Ocean (2 °C, 800 ppm)",
        function() {
          document.getElementById("envOceanView").value = "omega";
          document.getElementById("envSst").value = "2.0";
          document.getElementById("envPco2").value = "800";
          document.getElementById("envPco2Num").value = "800";
          renderActiveVLab();
        }
      );

      conceptTitle.innerHTML = "Atmospheric CO<sub>2</sub> &amp; Ocean Acidification";
      conceptText.innerHTML =
        "Dissolving CO<sub>2</sub> lowers seawater pH and consumes CO<sub>3</sub><sup>2−</sup> ions needed for aragonite shells. Hover to inspect exact (pCO₂, Ω, pH), or click anywhere on the Ω–pCO₂ plot to jump to that atmospheric level.";

      const padL = 54, padR = view === "bjerrum" ? 20 : 50, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";

      if (view === "bjerrum") {
        const toX = function(p) { return padL + ((p - 4) / 8) * plotW; };
        const toY = function(f) { return padT + plotH - f * plotH; };
        ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const y = toY(i / 4);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText((i * 25) + "%", padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let p = 4; p <= 12; p += 2) {
          const x = toX(p);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(String(p), x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Seawater pH", "Carbonate Species (%)", textColor);

        const drawBj = function(idxFn, col) {
          ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.beginPath();
          for (let i = 0; i <= 80; i++) {
            const pv = 4 + (8 / 80) * i, h = Math.pow(10, -pv), den = h * h + h * st.k1 + st.k1 * st.k2;
            const frac = idxFn(h, den);
            if (i === 0) ctx.moveTo(toX(pv), toY(frac)); else ctx.lineTo(toX(pv), toY(frac));
          }
          ctx.stroke();
        };
        drawLabGhostCurve(ctx, toX, toY);
        drawBj(function(h, d) { return (h * h) / d; }, "#d97706");
        drawBj(function(h, d) { return (h * st.k1) / d; }, "#2563eb");
        const co3Pts = [];
        drawBj(function(h, d) { const f = (st.k1 * st.k2) / d; co3Pts.push({ x: 4 + (co3Pts.length / 80) * 8, y: f }); return f; }, "#16a34a");
        vlabState.ghostCandidate = { lab: "envchem", label: "Baseline CO₃²⁻", points: co3Pts };

        const xCur = toX(st.ph);
        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#dc2626";
        ctx.beginPath(); ctx.moveTo(xCur, padT); ctx.lineTo(xCur, padT + plotH); ctx.stroke();
        ctx.restore();
        drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
          { color: "#d97706", text: "— CO₂*" },
          { color: "#2563eb", text: "— HCO₃⁻" },
          { color: "#16a34a", text: "— CO₃²⁻" },
          { color: "#dc2626", text: "Current pH" }
        ]);
        
        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const hp = Math.max(4, Math.min(12, 4 + ((px - padL) / plotW) * 8));
          const h = Math.pow(10, -hp), den = h * h + h * st.k1 + st.k1 * st.k2;
          const f0 = (h * h) / den, f1 = (h * st.k1) / den, f2 = (st.k1 * st.k2) / den;
          return {
            x: toX(hp), y: toY(f1), dotColor: "#2563eb", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["pH = " + hp.toFixed(2), "CO₂*=" + (f0 * 100).toFixed(1) + "% HCO₃⁻=" + (f1 * 100).toFixed(1) + "% CO₃²⁻=" + (f2 * 100).toFixed(1) + "%"]
          };
        };
        return;
      }

      const minC = 180, maxC = 1000;
      const toX = function(c) { return padL + ((c - minC) / (maxC - minC)) * plotW; };
      const toY = function(om) { return padT + plotH - (Math.min(6, Math.max(0, om)) / 6) * plotH; };

      // Ecological Danger Zones: Stress (1..3) and Dissolution (<1)
      const y3 = toY(3.0), y1 = toY(1.0);
      ctx.fillStyle = "rgba(217, 119, 6, 0.06)";
      ctx.fillRect(padL, y3, plotW, y1 - y3);
      ctx.fillStyle = "rgba(220, 38, 38, 0.09)";
      ctx.fillRect(padL, y1, plotW, padT + plotH - y1);
      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";

      ctx.textAlign = "right";
      for (let om = 0; om <= 6; om += 1) {
        const y = toY(om);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
        ctx.fillText(String(om), padL - 7, y + 3.5);
      }
      ctx.textAlign = "center";
      for (let c = 200; c <= 1000; c += 200) {
        const x = toX(c);
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(String(c), x, padT + plotH + 15);
      }
      ctx.textAlign = "left";
      drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Atmospheric pCO₂ (ppm)", "Aragonite Saturation State (Ω)", textColor);
      drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, 7.4, 8.4, "Surface pH", ptState.darkMode ? "#f87171" : "#7b1113", 5);

      drawLabGhostCurve(ctx, toX, toY);
      const omPts = [];
      ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2.6; ctx.beginPath();
      for (let i = 0; i <= 50; i++) {
        const c = minC + ((maxC - minC) / 50) * i, val = computeEnvOceanState(c, sst, sal);
        omPts.push({ x: c, y: Math.min(6, val.omega) });
        if (i === 0) ctx.moveTo(toX(c), toY(val.omega)); else ctx.lineTo(toX(c), toY(val.omega));
      }
      ctx.stroke();
      vlabState.ghostCandidate = { lab: "envchem", label: "Baseline Ω", points: omPts };

      ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.0; ctx.beginPath();
      for (let i = 0; i <= 50; i++) {
        const c = minC + ((maxC - minC) / 50) * i, val = computeEnvOceanState(c, sst, sal);
        const x = toX(c), y = padT + plotH - ((val.ph - 7.4) / 1.0) * plotH;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.restore();

      const curX = toX(Math.min(maxC, pco2));
      ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
      ctx.beginPath(); ctx.arc(curX, toY(st.omega), 6, 0, Math.PI * 2); ctx.fill();
      drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
        { color: "#2563eb", text: "— Ω(arag)" },
        { color: ptState.darkMode ? "#f87171" : "#7b1113", text: "--- Surface pH" }
      ]);
      ctx.fillStyle = ptState.darkMode ? "#fca5a5" : "#dc2626"; ctx.fillText("Dissolution (Ω < 1)", padL + 6, y1 + 12);
      ctx.save();
      ctx.textAlign = "right";
      ctx.fillStyle = ptState.darkMode ? "#fbbf24" : "#b45309";
      ctx.fillText("Calcifier Stress (1–3)", padL + plotW - 6, y3 + 13);
      ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#15803d";
      ctx.fillText("Healthy Reef (Ω ≥ 3)", padL + plotW - 6, padT + 13);
      ctx.restore();
      
      vlabState.hoverSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
        const hc = Math.max(minC, Math.min(maxC, minC + ((px - padL) / plotW) * (maxC - minC)));
        const hv = computeEnvOceanState(hc, sst, sal);
        const lbl = hv.omega < 1 ? "Dissolution" : (hv.omega < 3 ? "Stress" : "Healthy");
        return {
          x: toX(hc), y: toY(hv.omega), dotColor: "#2563eb", padL: padL, padR: padR, padT: padT, padB: padB,
          lines: ["pCO₂ = " + hc.toFixed(0) + " ppm • pH = " + hv.ph.toFixed(3), "Ω(arag) = " + hv.omega.toFixed(2) + " (" + lbl + ")"]
        };
      };
      vlabState.clickSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
        const hc = Math.round(Math.max(180, Math.min(1000, minC + ((px - padL) / plotW) * (maxC - minC))));
        document.getElementById("envPco2").value = String(hc);
        document.getElementById("envPco2Num").value = String(hc);
        renderActiveVLab();
      };
      return;
    }

    if (sub === "leaching") {
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const sp = linkBtn.querySelector("span");
        if (sp) sp.textContent = "Soil & Fertilizer Assays";
      }
      const lSt = computeEnvLeachingParams();
      const metal = lSt.metal, cec = lSt.cec, phytoMult = lSt.phytoMult, view = lSt.view;
      const ph = lSt.ph, eh = lSt.eh, som = lSt.som, yrs = lSt.yrs;
      const mobilePctAt = lSt.mobilePctAt, mobPct = lSt.mobPct, kPhyto = lSt.kPhyto, remPhyto = lSt.remPhyto;
      const riskBadge = mobPct > 40
        ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " High Leaching Risk</span>"
        : (mobPct > 15
          ? '<span class="lab-status-pill warn">Moderate Mobility</span>'
          : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Immobilized (&lt;15%)</span>");

      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Contaminant Fate (' + metal + ")</span>" + riskBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Mobile %</div><div class="res-metric-val">' + mobPct.toFixed(1) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">After ' + yrs + ' yr</div><div class="res-metric-val">' + remPhyto.toFixed(1) + "% left</div></div>" +
        "</div>";

      const soilEq = (metal === "Cr" || metal === "As")
        ? "Oxide–OH<sub>2</sub><sup>+</sup> + Oxyanion ⇌ Surface Complex (Desorbs at high pH)"
        : "Soil–CEC<sup>−</sup> + M<sup>2+</sup> ⇌ Soil–M (Immobilized at high pH / SOM)";
      setLabDynamicEq(
        "<span><strong>Sorption:</strong> " + soilEq + "</span>" +
        '<span class="mono">k<sub>phyto</sub> = ' + kPhyto.toFixed(2) + " yr⁻¹ • Sorbed: " + (100 - mobPct).toFixed(1) + "% • Extracted: " + (100 - remPhyto).toFixed(1) + "%</span>"
      );

      setLabChallenge(
        "Pin <strong>Pb²⁺</strong> across pH 4–8.5, then switch to <strong>As(V)/As(III)</strong>: notice how liming immobilizes Pb²⁺ yet <em>increases</em> Arsenic oxyanion desorption!",
        "Load Arsenic Desorption Test",
        function() {
          document.getElementById("envSoilMetal").value = "As";
          document.getElementById("envSoilView").value = "ph";
          document.getElementById("envSoilPh").value = "7.6";
          document.getElementById("envSoilPhNum").value = "7.6";
          renderActiveVLab();
        }
      );

      conceptTitle.innerHTML = "Soil Metal Mobility, Redox (E<sub>h</sub>–pH) &amp; Phytoremediation";
      conceptText.innerHTML =
        "Cationic Pb<sup>2+</sup> and Cd<sup>2+</sup> immobilize as pH, CEC, and SOM rise, whereas oxyanions desorb at alkaline pH. Reducing E<sub>h</sub> converts toxic mobile Cr(VI) into insoluble Cr(III) yet mobilizes As(III). Hover or click to inspect/adjust.";

      const padL = 54, padR = 20, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "right";
      for (let i = 0; i <= 4; i++) {
        const y = padT + plotH - (i / 4) * plotH;
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
        ctx.fillText((i * 25) + "%", padL - 7, y + 3.5);
      }

      if (view === "decay") {
        const maxYr = Math.max(10, yrs);
        const toX = function(yr) { return padL + (yr / maxYr) * plotW; };
        const toY = function(pct) { return padT + plotH - (pct / 100) * plotH; };
        ctx.textAlign = "center";
        const yrStep = Math.max(1, Math.ceil(maxYr / 5));
        for (let yr = 0; yr <= maxYr; yr += yrStep) {
          const x = toX(yr);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(String(yr), x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Growing Seasons (yr)", "Soil Metal Remaining (%)", textColor);

        drawLabGhostCurve(ctx, toX, toY);
        const decPts = [];
        ctx.strokeStyle = ptState.darkMode ? "#4ade80" : "#1b5e20"; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const yr = (maxYr / 50) * i, rem = 100 * Math.exp(-kPhyto * yr);
          decPts.push({ x: yr, y: rem });
          if (i === 0) ctx.moveTo(toX(yr), toY(rem)); else ctx.lineTo(toX(yr), toY(rem));
        }
        ctx.stroke();
        vlabState.ghostCandidate = { lab: "envchem", label: "Baseline Phyto", points: decPts };

        ctx.fillStyle = "#d97706";
        ctx.beginPath(); ctx.arc(toX(yrs), toY(remPhyto), 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
        ctx.fillText("— Remaining Metal (k = " + kPhyto.toFixed(2) + " yr⁻¹)", padL + 4, 14);

        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const hy = Math.max(0, Math.min(maxYr, ((px - padL) / plotW) * maxYr));
          const hr = 100 * Math.exp(-kPhyto * hy);
          return { x: toX(hy), y: toY(hr), dotColor: "#1b5e20", padL: padL, padR: padR, padT: padT, padB: padB, lines: ["Year " + hy.toFixed(1), "Remaining: " + hr.toFixed(1) + "% (" + (100 - hr).toFixed(1) + "% extracted)"] };
        };
        return;
      }

      const toX = function(p) { return padL + ((p - 4.0) / 4.5) * plotW; };
      const toY = function(pct) { return padT + plotH - (pct / 100) * plotH; };
      ctx.textAlign = "center";
      for (let p = 4; p <= 8; p += 1) {
        const x = toX(p);
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(String(p), x, padT + plotH + 15);
      }
      ctx.textAlign = "left";
      drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Soil pH", "Mobile / Remaining (%)", textColor);

      drawLabGhostCurve(ctx, toX, toY);
      const mobPts = [];
      ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.6; ctx.beginPath();
      for (let i = 0; i <= 45; i++) {
        const pv = 4.0 + (4.5 / 45) * i, mp = mobilePctAt(pv, eh);
        mobPts.push({ x: pv, y: mp });
        if (i === 0) ctx.moveTo(toX(pv), toY(mp)); else ctx.lineTo(toX(pv), toY(mp));
      }
      ctx.stroke();
      vlabState.ghostCandidate = { lab: "envchem", label: metal + " Mobility", points: mobPts };

      ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = ptState.darkMode ? "#4ade80" : "#1b5e20"; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let i = 0; i <= 45; i++) {
        const pv = 4.0 + (4.5 / 45) * i, mp = mobilePctAt(pv, eh);
        const rem = 100 * Math.exp(-(0.08 + 0.28 * (mp / 100)) * phytoMult * yrs);
        if (i === 0) ctx.moveTo(toX(pv), toY(rem)); else ctx.lineTo(toX(pv), toY(rem));
      }
      ctx.stroke(); ctx.restore();

      const curX = toX(ph);
      ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.arc(curX, toY(mobPct), 6, 0, Math.PI * 2); ctx.fill();
      drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
        { color: ptState.darkMode ? "#f87171" : "#7b1113", text: "— Mobile %" },
        { color: ptState.darkMode ? "#4ade80" : "#1b5e20", text: "--- Remaining (" + yrs + "y)" }
      ]);
      
      vlabState.hoverSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
        const hp = Math.max(4.0, Math.min(8.5, 4.0 + ((px - padL) / plotW) * 4.5));
        const hm = mobilePctAt(hp, eh);
        const hrem = 100 * Math.exp(-(0.08 + 0.28 * (hm / 100)) * phytoMult * yrs);
        return {
          x: toX(hp), y: toY(hm), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
          lines: ["Soil pH = " + hp.toFixed(2) + " • Mobile = " + hm.toFixed(1) + "%", "After " + yrs + "y Phyto = " + hrem.toFixed(1) + "% left"]
        };
      };
      vlabState.clickSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
        const hp = Math.max(4.0, Math.min(8.5, 4.0 + ((px - padL) / plotW) * 4.5));
        document.getElementById("envSoilPh").value = hp.toFixed(1);
        document.getElementById("envSoilPhNum").value = hp.toFixed(1);
        renderActiveVLab();
      };
      return;
    }

    if (sub === "ecotox") {
      const ec = computeEcotoxState();
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const sp = linkBtn.querySelector("span");
        if (sp) sp.textContent = (ec.mode === "blm_trophic" && ec.blmView === "trophic") ? "pH Speciation (log D)" : "Water Quality (Hardness)";
      }

      let ecoBadge, m1L, m1V, m2L, m2V, eqStr;
      if (ec.mode === "dose_ssd") {
        ecoBadge = ec.rq >= 1.0
          ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Ecological Risk (RQ ≥ 1)</span>"
          : (ec.rq >= 0.5 ? '<span class="lab-status-pill warn">Moderate Risk (0.5–1)</span>' : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Safe (RQ &lt; 0.5)</span>");
        m1L = "Effect / TU"; m1V = ec.mortPct.toFixed(1) + "%";
        m2L = "Risk RQ"; m2V = ec.rq >= 100 || ec.rq < 0.01 ? formatLabNumberHtml(ec.rq, 2) : ec.rq.toFixed(2);
        eqStr = "<span><strong>Hill + CA:</strong> %E = 100 / [1 + (ΣTU)<sup>−n</sup>]</span><span class='mono'>HC₅ = " + ec.hc5.toFixed(2) + " • PNEC = " + ec.pnec.toFixed(3) + " µg/L • ΣTU = " + ec.tuTot.toFixed(2) + "</span>";
      } else if (ec.blmView === "blm") {
        ecoBadge = ec.blmLc50 > ec.blmMeta.baseLc50 * 4
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Strong Water Protection</span>"
          : '<span class="lab-status-pill warn">High Metal Bioavailability</span>';
        m1L = "BLM LC₅₀"; m1V = ec.blmLc50.toFixed(1) + " µg/L";
        m2L = "Free M²⁺"; m2V = ec.blmFreePct.toFixed(0) + "%";
        eqStr = "<span><strong>BLM:</strong> LC₅₀ ∝ (1 + K<sub>Ca</sub>[Ca²⁺] + K<sub>H</sub>[H⁺]) / f<sub>free</sub></span><span class='mono'>Base LC₅₀ = " + ec.blmMeta.baseLc50 + " µg/L • Hard " + ec.hardMg + " • DOC " + ec.docMg + "</span>";
      } else {
        ecoBadge = ec.tmf >= 1.2
          ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Biomagnifies (TMF &gt; 1)</span>"
          : (ec.tmf < 0.95 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Trophic Biodilution</span>" : '<span class="lab-status-pill warn">Near Equilibrium (TMF ≈ 1)</span>');
        m1L = "TMF"; m1V = ec.tmf.toFixed(2) + "×";
        m2L = "BCF"; m2V = ec.bcf >= 1000 ? formatLabNumberHtml(ec.bcf, 2) : ec.bcf.toFixed(0);
        eqStr = "<span><strong>Trophic Transfer:</strong> log₁₀[C] = slope·TL + b  (TMF = 10<sup>slope</sup>)</span><span class='mono'>log K<sub>ow</sub> = " + ec.logKow.toFixed(1) + " • k<sub>m</sub> = " + ec.kMet + " d⁻¹</span>";
      }

      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Ecotoxicology</span>' + ecoBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">' + m1L + '</div><div class="res-metric-val">' + m1V + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">' + m2L + '</div><div class="res-metric-val">' + m2V + "</div></div>" +
        "</div>";

      setLabDynamicEq(eqStr);
      
      const padL = 54, padR = 20, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";

      if (ec.mode === "dose_ssd") {
        setLabChallenge(
          "Set <strong>Cu²⁺</strong> at <strong>PEC = 10 µg/L</strong>, then raise <strong>Co-Toxicant Mix (TU₂)</strong> to <strong>0.60</strong> to observe how additive mixtures push combined toxicity past EC₅₀.",
          "Load Mixture Toxicity (TU₂ = 0.6)",
          function() {
            document.getElementById("envEcoMode").value = "dose_ssd";
            document.getElementById("envEcoDoseBox").style.display = "block";
            document.getElementById("envEcoBlmBox").style.display = "none";
            document.getElementById("envEcoView").value = "drc";
            document.getElementById("envEcoChem").value = "cu";
            document.getElementById("envEcoConc").value = "1.0";
            document.getElementById("envEcoConcNum").value = "10.0";
            document.getElementById("envEcoMixTu").value = "0.60";
            document.getElementById("envEcoMixTuNum").value = "0.60";
            renderActiveVLab();
          }
        );

        const minLog = Math.floor(ec.chem.ssdMu - 2.2), maxLog = Math.ceil(ec.chem.ssdMu + 2.2);
        const spanL = maxLog - minLog;
        const toX = function(lc) { return padL + ((lc - minLog) / spanL) * plotW; };
        const toY = function(pct) { return padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH; };

        const fmtLogTick = function(lc) {
          const v = Math.pow(10, lc);
          return v >= 1000 ? (v / 1000) + "k" : (v >= 1 ? v.toFixed(0) : v.toFixed(Math.min(2, -lc)));
        };

        if (ec.view === "ssd") {
          conceptTitle.innerHTML = "Species Sensitivity Distribution (SSD) &amp; HC₅ Threshold";
          conceptText.innerHTML =
            "Fitting multi-species EC₅₀ data to a log-normal distribution defines HC₅ (protecting 95% of taxa) and PNEC = HC₅/AF. Click the curve to test any exposure PEC.";

          // Normal CDF approximation (Abramowitz & Stegun 7.1.26)
          const normCdf = function(z) {
            const sign = z < 0 ? -1 : 1, x = Math.abs(z) / Math.SQRT2;
            const t = 1 / (1 + 0.3275911 * x);
            const erf = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-x * x);
            return 0.5 * (1 + sign * erf);
          };

          const xPnec = toX(Math.log10(ec.pnec));
          if (xPnec > padL) {
            ctx.fillStyle = "rgba(22, 163, 74, 0.08)";
            ctx.fillRect(padL, padT, Math.min(plotW, xPnec - padL), plotH);
          }
          ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 11px 'IBM Plex Sans', sans-serif";

          ctx.textAlign = "right";
          for (let p = 0; p <= 100; p += 25) {
            const y = toY(p);
            ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
            ctx.fillText(p + "%", padL - 7, y + 3.5);
          }
          ctx.textAlign = "center";
          for (let lc = minLog; lc <= maxLog; lc += 1) {
            const x = toX(lc);
            ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
            ctx.fillText(fmtLogTick(lc), x, padT + plotH + 15);
          }
          ctx.textAlign = "left";
          drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Concentration (" + ec.chem.unit + ", log)", "Species Affected (%)", textColor);

          const xHc5 = toX(Math.log10(ec.hc5));
          ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#d97706";
          ctx.beginPath(); ctx.moveTo(xHc5, padT); ctx.lineTo(xHc5, padT + plotH); ctx.stroke();
          ctx.strokeStyle = "#16a34a";
          ctx.beginPath(); ctx.moveTo(xPnec, padT); ctx.lineTo(xPnec, padT + plotH); ctx.stroke();
          ctx.restore();

          drawLabGhostCurve(ctx, toX, toY);
          const ssdPts = [];
          ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2.6; ctx.beginPath();
          for (let i = 0; i <= 60; i++) {
            const lc = minLog + (spanL / 60) * i;
            const pct = normCdf((lc - ec.chem.ssdMu) / ec.chem.ssdSig) * 100;
            ssdPts.push({ x: lc, y: pct });
            if (i === 0) ctx.moveTo(toX(lc), toY(pct)); else ctx.lineTo(toX(lc), toY(pct));
          }
          ctx.stroke();
          vlabState.ghostCandidate = { lab: "envchem", label: ec.chem.name + " SSD", points: ssdPts };

          // Representative taxa points along the SSD curve
          [
            { z: -1.15, lbl: "Daphnia" }, { z: -0.45, lbl: "Algae" },
            { z: 0.25, lbl: "Trout" }, { z: 0.95, lbl: "Midge" }
          ].forEach(function(sp) {
            const lc = ec.chem.ssdMu + sp.z * ec.chem.ssdSig;
            const pct = normCdf(sp.z) * 100;
            ctx.fillStyle = "#2563eb";
            ctx.beginPath(); ctx.arc(toX(lc), toY(pct), 4.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = textColor; ctx.font = "600 8.5px 'IBM Plex Sans', sans-serif";
            ctx.fillText(sp.lbl, Math.min(padL + plotW - 42, toX(lc) + 6), toY(pct) + 3);
          });

          const curLc = Math.max(minLog, Math.min(maxLog, Math.log10(ec.pec)));
          const curPct = normCdf((curLc - ec.chem.ssdMu) / ec.chem.ssdSig) * 100;
          ctx.fillStyle = ec.rq >= 1 ? "#dc2626" : "#16a34a";
          ctx.beginPath(); ctx.arc(toX(curLc), toY(curPct), 6, 0, Math.PI * 2); ctx.fill();

          drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
            { color: "#2563eb", text: "— SSD Curve" },
            { color: "#d97706", text: "--- HC₅" },
            { color: "#16a34a", text: "--- PNEC (Safe)" }
          ]);

          vlabState.hoverSolver = function(px, py) {
            if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
            const hlc = minLog + ((px - padL) / plotW) * spanL;
            const hc = Math.pow(10, hlc), hpct = normCdf((hlc - ec.chem.ssdMu) / ec.chem.ssdSig) * 100;
            return {
              x: toX(hlc), y: toY(hpct), dotColor: "#2563eb", padL: padL, padR: padR, padT: padT, padB: padB,
              lines: ["C = " + (hc < 1 ? hc.toFixed(2) : hc.toFixed(1)) + " " + ec.chem.unit, hpct.toFixed(1) + "% taxa affected • RQ = " + (hc / ec.pnec).toFixed(2)]
            };
          };
          vlabState.clickSolver = function(px, py) {
            if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
            const hlc = Math.max(-1.3, Math.min(3.5, minLog + ((px - padL) / plotW) * spanL));
            const hc = Math.pow(10, hlc);
            document.getElementById("envEcoConc").value = hlc.toFixed(2);
            document.getElementById("envEcoConcNum").value = hc < 1 ? hc.toFixed(2) : (hc < 20 ? hc.toFixed(1) : String(Math.round(hc)));
            renderActiveVLab();
          };
          return;
        }

        // Dose-Response Curve + Mixture Concentration Addition
        conceptTitle.innerHTML = "Log-Logistic Dose–Response &amp; Additive Mixture Toxicity";
        conceptText.innerHTML =
          "Acute toxicity follows a sigmoidal Hill curve centered at EC₅₀; adding a co-toxicant (TU₂ &gt; 0) shifts the mixture response leftward under Concentration Addition. Click anywhere to set exposure PEC.";

        const xPnec = toX(Math.log10(ec.pnec));
        if (xPnec > padL) {
          ctx.fillStyle = "rgba(22, 163, 74, 0.08)";
          ctx.fillRect(padL, padT, Math.min(plotW, xPnec - padL), plotH);
        }
        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 11px 'IBM Plex Sans', sans-serif";

        ctx.textAlign = "right";
        for (let p = 0; p <= 100; p += 25) {
          const y = toY(p);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText(p + "%", padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let lc = minLog; lc <= maxLog; lc += 1) {
          const x = toX(lc);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(fmtLogTick(lc), x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Concentration (" + ec.chem.unit + ", log)", "Effect / Mortality (%)", textColor);

        const xEc50 = toX(Math.log10(ec.chem.ec50));
        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#d97706";
        ctx.beginPath(); ctx.moveTo(xEc50, padT); ctx.lineTo(xEc50, padT + plotH); ctx.stroke();
        ctx.strokeStyle = "#16a34a";
        ctx.beginPath(); ctx.moveTo(xPnec, padT); ctx.lineTo(xPnec, padT + plotH); ctx.stroke();
        ctx.restore();
        if (xPnec > padL + 46) {
          ctx.save();
          ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#15803d";
          ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
          ctx.fillText("Safe (RQ < 1)", padL + 6, padT + 14);
          ctx.restore();
        }

        drawLabGhostCurve(ctx, toX, toY);
        if (ec.tu2 > 0.01) {
          ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 2.0; ctx.beginPath();
          for (let i = 0; i <= 60; i++) {
            const lc = minLog + (spanL / 60) * i, pct = ec.effectAtConc(Math.pow(10, lc), 0);
            if (i === 0) ctx.moveTo(toX(lc), toY(pct)); else ctx.lineTo(toX(lc), toY(pct));
          }
          ctx.stroke(); ctx.restore();
        }

        const drcPts = [];
        ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const lc = minLog + (spanL / 60) * i, pct = ec.effectAtConc(Math.pow(10, lc), ec.tu2);
          drcPts.push({ x: lc, y: pct });
          if (i === 0) ctx.moveTo(toX(lc), toY(pct)); else ctx.lineTo(toX(lc), toY(pct));
        }
        ctx.stroke();
        vlabState.ghostCandidate = { lab: "envchem", label: ec.chem.name + " DRC", points: drcPts };

        const curLc = Math.max(minLog, Math.min(maxLog, Math.log10(ec.pec)));
        ctx.fillStyle = ec.rq >= 1 ? "#dc2626" : "#16a34a";
        ctx.beginPath(); ctx.arc(toX(curLc), toY(ec.mortPct), 6, 0, Math.PI * 2); ctx.fill();

        const drcLeg = [{ color: ptState.darkMode ? "#f87171" : "#7b1113", text: ec.tu2 > 0.01 ? "— Mixture (CA)" : ("— " + ec.chem.name) }];
        if (ec.tu2 > 0.01) drcLeg.push({ color: "#94a3b8", text: "--- Single Only" });
        drcLeg.push({ color: "#d97706", text: "--- EC₅₀" });
        drcLeg.push({ color: "#16a34a", text: "--- PNEC" });
        drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, drcLeg);

        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const hlc = minLog + ((px - padL) / plotW) * spanL;
          const hc = Math.pow(10, hlc), hm = ec.effectAtConc(hc, ec.tu2);
          return {
            x: toX(hlc), y: toY(hm), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["C = " + (hc < 1 ? hc.toFixed(2) : hc.toFixed(1)) + " " + ec.chem.unit + " • Effect = " + hm.toFixed(1) + "%", "ΣTU = " + (hc / ec.chem.ec50 + ec.tu2).toFixed(2) + " • RQ = " + (hc / ec.pnec).toFixed(2)]
          };
        };
        vlabState.clickSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
          const hlc = Math.max(-1.3, Math.min(3.5, minLog + ((px - padL) / plotW) * spanL));
          const hc = Math.pow(10, hlc);
          document.getElementById("envEcoConc").value = hlc.toFixed(2);
          document.getElementById("envEcoConcNum").value = hc < 1 ? hc.toFixed(2) : (hc < 20 ? hc.toFixed(1) : String(Math.round(hc)));
          renderActiveVLab();
        };
        return;
      }

      if (ec.blmView === "blm") {
        setLabChallenge(
          "Pin <strong>Cu²⁺</strong> in soft low-DOC water (<strong>Hardness 20, DOC 0.5</strong>), then raise <strong>Hardness to 200 mg/L</strong> and <strong>DOC to 8.0 mg/L</strong> to observe how water chemistry multiplies acute LC₅₀.",
          "Load Soft Low-DOC Water",
          function() {
            document.getElementById("envEcoMode").value = "blm_trophic";
            document.getElementById("envEcoDoseBox").style.display = "none";
            document.getElementById("envEcoBlmBox").style.display = "block";
            document.getElementById("envEcoBlmView").value = "blm";
            document.getElementById("envEcoBlmSub").style.display = "block";
            document.getElementById("envEcoTrophicSub").style.display = "none";
            document.getElementById("envEcoBlmMetal").value = "cu";
            document.getElementById("envEcoBlmHard").value = "20";
            document.getElementById("envEcoBlmHardNum").value = "20";
            document.getElementById("envEcoBlmDoc").value = "0.5";
            document.getElementById("envEcoBlmDocNum").value = "0.5";
            renderActiveVLab();
          }
        );

        conceptTitle.innerHTML = "Biotic Ligand Model (BLM): Bioavailability &amp; Gill Protection";
        conceptText.innerHTML =
          "Dissolved organic carbon (DOC) chelates free metal ions while Ca²⁺/Mg²⁺ compete at gill binding sites, shifting acute LC₅₀ higher than soft water. Click the plot to adjust water hardness.";

        const maxLc = Math.max(40, Math.ceil((ec.blmLc50At(ec.blmPh, 300, ec.docMg) * 1.15) / 20) * 20);
        const toX = function(h) { return padL + ((h - 10) / 290) * plotW; };
        const toY = function(lc) { return padT + plotH - (Math.min(maxLc, lc) / maxLc) * plotH; };

        ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const lv = (maxLc / 4) * i, y = toY(lv);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText(lv.toFixed(0), padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        [10, 80, 150, 220, 300].forEach(function(hv) {
          const x = toX(hv);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(String(hv), x, padT + plotH + 15);
        });
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Water Hardness (mg CaCO₃/L)", "Acute BLM LC₅₀ (µg/L)", textColor);

        drawLabGhostCurve(ctx, toX, toY);
        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.9; ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const hv = 10 + (290 / 40) * i, lv = ec.blmLc50At(ec.blmPh, hv, 0.5);
          if (i === 0) ctx.moveTo(toX(hv), toY(lv)); else ctx.lineTo(toX(hv), toY(lv));
        }
        ctx.stroke(); ctx.restore();

        const blmPts = [];
        ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const hv = 10 + (290 / 40) * i, lv = ec.blmLc50At(ec.blmPh, hv, ec.docMg);
          blmPts.push({ x: hv, y: lv });
          if (i === 0) ctx.moveTo(toX(hv), toY(lv)); else ctx.lineTo(toX(hv), toY(lv));
        }
        ctx.stroke();
        vlabState.ghostCandidate = { lab: "envchem", label: ec.blmMeta.name + " BLM", points: blmPts };

        ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
        ctx.beginPath(); ctx.arc(toX(ec.hardMg), toY(ec.blmLc50), 6, 0, Math.PI * 2); ctx.fill();

        drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
          { color: "#2563eb", text: "— LC₅₀ (DOC " + ec.docMg.toFixed(1) + ")" },
          { color: "#94a3b8", text: "--- Low DOC (0.5)" }
        ]);

        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const hh = Math.max(10, Math.min(300, 10 + ((px - padL) / plotW) * 290));
          const hlc = ec.blmLc50At(ec.blmPh, hh, ec.docMg);
          return {
            x: toX(hh), y: toY(hlc), dotColor: "#2563eb", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["Hardness = " + hh.toFixed(0) + " mg/L • pH " + ec.blmPh.toFixed(1), "BLM LC₅₀ = " + hlc.toFixed(1) + " µg/L (" + (hlc / ec.blmMeta.baseLc50).toFixed(1) + "× base)"]
          };
        };
        vlabState.clickSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
          const hh = Math.round(Math.max(10, Math.min(300, 10 + ((px - padL) / plotW) * 290)) / 5) * 5;
          document.getElementById("envEcoBlmHard").value = String(hh);
          document.getElementById("envEcoBlmHardNum").value = String(hh);
          renderActiveVLab();
        };
        return;
      }

      // Trophic Biomagnification (log10 Tissue Conc. vs Trophic Level)
      setLabChallenge(
        "Pin a persistent POP (<strong>log K<sub>ow</sub> 6.2, kₘ 0.02 d⁻¹</strong>), then switch clearance to <strong>Rapid Metabolism (kₘ 0.85 d⁻¹)</strong> to watch biomagnification flip into trophic biodilution!",
        "Load Persistent POP (TMF > 1)",
        function() {
          document.getElementById("envEcoMode").value = "blm_trophic";
          document.getElementById("envEcoDoseBox").style.display = "none";
          document.getElementById("envEcoBlmBox").style.display = "block";
          document.getElementById("envEcoBlmView").value = "trophic";
          document.getElementById("envEcoBlmSub").style.display = "none";
          document.getElementById("envEcoTrophicSub").style.display = "block";
          document.getElementById("envEcoLogKow").value = "6.2";
          document.getElementById("envEcoLogKowNum").value = "6.2";
          document.getElementById("envEcoKmet").value = "0.02";
          renderActiveVLab();
        }
      );

      conceptTitle.innerHTML = "Food-Web Bioaccumulation &amp; Trophic Magnification Factor (TMF)";
      conceptText.innerHTML =
        "Hydrophobic, slowly metabolized contaminants amplify at each trophic step (TMF = 10^slope &gt; 1); rapid biotransformation yields TMF &lt; 1 (biodilution).";

      const tlBaseLog = Math.log10(Math.max(1, ec.bcf));
      const logAtTl = function(tl) { return tlBaseLog + ec.tmfSlope * (tl - 1); };
      const minY = Math.min(-0.5, Math.floor(Math.min(logAtTl(1), logAtTl(4)) - 0.5));
      const maxY = Math.max(7.5, Math.ceil(Math.max(logAtTl(1), logAtTl(4)) + 0.5));
      const toX = function(tl) { return padL + ((tl - 1) / 3) * plotW; };
      const toY = function(lv) { return padT + plotH - ((lv - minY) / (maxY - minY)) * plotH; };

      const yTl1 = toY(tlBaseLog);
      ctx.fillStyle = ec.tmf >= 1.05 ? "rgba(220, 38, 38, 0.06)" : "rgba(22, 163, 74, 0.06)";
      if (ec.tmf >= 1.05) ctx.fillRect(padL, padT, plotW, yTl1 - padT);
      else ctx.fillRect(padL, yTl1, plotW, padT + plotH - yTl1);
      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 11px 'IBM Plex Sans', sans-serif";

      ctx.textAlign = "right";
      for (let lv = Math.ceil(minY); lv <= Math.floor(maxY); lv += 2) {
        const y = toY(lv);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
        ctx.fillText(String(lv), padL - 7, y + 3.5);
      }
      const taxaNames = ["TL 1 Algae", "TL 2 Zoopl.", "TL 3 Fish", "TL 4 Predator"];
      ctx.textAlign = "center";
      [1, 2, 3, 4].forEach(function(tl, idx) {
        const x = toX(tl);
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(W < 420 ? ("TL " + tl) : taxaNames[idx], x, padT + plotH + 15);
      });
      ctx.textAlign = "left";
      drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Trophic Level (δ¹⁵N Food Web)", "log₁₀([Tissue] / [Water])", textColor);

      ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#94a3b8";
      ctx.beginPath(); ctx.moveTo(padL, yTl1); ctx.lineTo(padL + plotW, yTl1); ctx.stroke();
      ctx.restore();

      drawLabGhostCurve(ctx, toX, toY);
      const tmfPts = [1, 2, 3, 4].map(function(tl) { return { x: tl, y: logAtTl(tl) }; });
      vlabState.ghostCandidate = { lab: "envchem", label: "logKow " + ec.logKow.toFixed(1), points: tmfPts };

      const lineCol = ec.tmf >= 1.1 ? (ptState.darkMode ? "#f87171" : "#7b1113") : (ptState.darkMode ? "#4ade80" : "#15803d");
      ctx.strokeStyle = lineCol; ctx.lineWidth = 2.6; ctx.beginPath();
      tmfPts.forEach(function(pt, i) {
        if (i === 0) ctx.moveTo(toX(pt.x), toY(pt.y)); else ctx.lineTo(toX(pt.x), toY(pt.y));
      });
      ctx.stroke();

      tmfPts.forEach(function(pt, idx) {
        ctx.fillStyle = lineCol;
        ctx.beginPath(); ctx.arc(toX(pt.x), toY(pt.y), 4.5 + idx * 1.1, 0, Math.PI * 2); ctx.fill();
      });

      drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
        { color: lineCol, text: "— TMF = " + ec.tmf.toFixed(2) + "×" },
        { color: "#94a3b8", text: "--- Equilibrium (TMF=1)" }
      ]);

      vlabState.hoverSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
        const htl = Math.max(1, Math.min(4, 1 + ((px - padL) / plotW) * 3));
        const hlv = logAtTl(htl);
        return {
          x: toX(htl), y: toY(hlv), dotColor: lineCol, padL: padL, padR: padR, padT: padT, padB: padB,
          lines: ["Trophic Level " + htl.toFixed(1) + " • TMF = " + ec.tmf.toFixed(2) + "×", "log₁₀([Tissue]/[Water]) = " + hlv.toFixed(2) + " (" + Math.pow(10, hlv).toExponential(1) + "×)"]
        };
      };
      return;
    }

    // Sub-Lab 4: Photochemical Smog & Tropospheric O3
    if (linkBtn) {
      linkBtn.style.display = "inline-flex";
      const sp = linkBtn.querySelector("span");
      if (sp) sp.textContent = "Rate Law & Arrhenius";
    }
    const sm = computeEnvSmogDiurnal();
    const o3Badge = sm.peakO3 > 70
      ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Exceeds 70 ppb NAAQS</span>"
      : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Within 70 ppb Limit</span>";

    out.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Air Quality (' + sm.regime + ")</span>" + o3Badge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Peak O<sub>3</sub></div><div class="res-metric-val">' + sm.peakO3.toFixed(0) + " ppb</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">VOC / NO<sub>x</sub></div><div class="res-metric-val">' + sm.ratio.toFixed(1) + "</div></div>" +
      "</div>";

    setLabDynamicEq(
      "<span><strong>Leighton + VOC:</strong> NO<sub>2</sub> + hν → NO + O  |  O + O<sub>2</sub> → O<sub>3</sub>  |  RO<sub>2</sub>• + NO → NO<sub>2</sub></span>" +
      '<span class="mono">' + sm.regime + " • Peak ~" + Math.floor(sm.peakHr) + ":00" + (sm.isWeekend ? " (Weekend)" : "") + " • Eff. NOₓ = " + sm.noxEff.toFixed(0) + " ppb/d</span>"
    );

    setLabChallenge(
      "Test the <strong>Weekend Ozone Paradox</strong>: load a VOC-limited weekday (NOₓ=120, VOC=260), pin the O₃ curve, then check <strong>Weekend Effect (−40% NOₓ)</strong> and see peak O₃ rise!",
      "Load VOC-Limited City",
      function() {
        document.getElementById("envNox").value = "120";
        document.getElementById("envNoxNum").value = "120";
        document.getElementById("envVoc").value = "260";
        document.getElementById("envVocNum").value = "260";
        document.getElementById("envSmogWeekend").checked = false;
        renderActiveVLab();
      }
    );

    conceptTitle.innerHTML = "Photochemical Smog &amp; Diurnal Tropospheric O<sub>3</sub>";
    conceptText.innerHTML =
      "Morning rush-hour NO peaks first, then peroxy radicals (RO<sub>2</sub>•) convert NO → NO<sub>2</sub> to drive afternoon O<sub>3</sub> above the shaded 70 ppb standard. Hover any hour to inspect diurnal mixing ratios.";

    const padL = 54, padR = 20, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
    const peakAll = sm.series.reduce(function(m, pt) { return Math.max(m, pt.o3, pt.no, pt.no2); }, sm.peakO3);
    const maxY = Math.max(120, Math.ceil(peakAll / 40) * 40 + 20);
    const toX = function(h) { return padL + (h / 24) * plotW; };
    const toY = function(v) { return padT + plotH - (Math.min(maxY, v) / maxY) * plotH; };

    const y70 = toY(70);
    ctx.fillStyle = "rgba(220, 38, 38, 0.06)";
    ctx.fillRect(padL, padT, plotW, y70 - padT);

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const v = (maxY / 4) * i, y = toY(v);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
      ctx.fillText(v.toFixed(0), padL - 7, y + 3.5);
    }
    ctx.textAlign = "center";
    [0, 6, 12, 18, 24].forEach(function(h) {
      const x = toX(h);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(String(h).padStart(2, "0") + ":00", x, padT + plotH + 15);
    });
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Local Time of Day (h)", "Mixing Ratio (ppb)", textColor);

    ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#d97706";
    ctx.beginPath(); ctx.moveTo(padL, y70); ctx.lineTo(padL + plotW, y70); ctx.stroke();
    ctx.restore();

    drawLabGhostCurve(ctx, toX, toY);
    const o3Pts = sm.series.map(function(pt) { return { x: pt.h, y: pt.o3 }; });
    vlabState.ghostCandidate = { lab: "envchem", label: "Baseline O₃", points: o3Pts };

    function plotDiurnal(key, col) {
      ctx.strokeStyle = col; ctx.lineWidth = 2.3; ctx.beginPath();
      sm.series.forEach(function(pt, idx) {
        if (idx === 0) ctx.moveTo(toX(pt.h), toY(pt[key])); else ctx.lineTo(toX(pt.h), toY(pt[key]));
      });
      ctx.stroke();
    }
    plotDiurnal("no", "#94a3b8");
    plotDiurnal("no2", "#2563eb");
    plotDiurnal("o3", ptState.darkMode ? "#f87171" : "#7b1113");

   drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, [
      { color: "#94a3b8", text: "— NO" },
      { color: "#2563eb", text: "— NO₂" },
      { color: ptState.darkMode ? "#f87171" : "#7b1113", text: "— O₃" },
      { color: "#d97706", text: "--- 70 ppb" }
    ]);
    ctx.save();
    ctx.fillStyle = ptState.darkMode ? "#fca5a5" : "#dc2626";
    ctx.textAlign = "right";
    ctx.fillText("Exceeds 70 ppb NAAQS", padL + plotW - 6, y70 - 6);
    ctx.restore();

    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const hh = Math.max(0, Math.min(24, ((px - padL) / plotW) * 24));
      let best = sm.series[0], minD = Infinity;
      sm.series.forEach(function(pt) { const d = Math.abs(pt.h - hh); if (d < minD) { minD = d; best = pt; } });
      const hrStr = String(Math.floor(best.h)).padStart(2, "0") + ":" + (best.h % 1 >= 0.5 ? "30" : "00");
      return {
        x: toX(best.h), y: toY(best.o3), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
        lines: [hrStr + " • O₃ = " + best.o3.toFixed(1) + " ppb", "NO = " + best.no.toFixed(1) + " • NO₂ = " + best.no2.toFixed(1) + " ppb"]
      };
    };
  }
