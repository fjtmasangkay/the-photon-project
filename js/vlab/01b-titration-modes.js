"use strict";

  const EDTA_METALS = {
    ca:       { name: "Ca²⁺",               logKf: 10.65, optPh: 10.0, defInd: "murexide",  isBlend: false },
    mg:       { name: "Mg²⁺",               logKf: 8.79,  optPh: 10.0, defInd: "ebt",       isBlend: false },
    hardness: { name: "Ca²⁺ / Mg²⁺ (70:30)",logKf: 10.65, optPh: 10.0, defInd: "ebt",       isBlend: true  },
    zn:       { name: "Zn²⁺",               logKf: 16.50, optPh: 6.0,  defInd: "xylenol",   isBlend: false },
    cu:       { name: "Cu²⁺",               logKf: 18.80, optPh: 5.0,  defInd: "xylenol",   isBlend: false },
    fe3:      { name: "Fe³⁺",               logKf: 25.10, optPh: 2.5,  defInd: "xylenol",   isBlend: false }
  };

  const EDTA_INDICATORS = {
    ebt:       { name: "Eriochrome Black T", minPm: 5.0, maxPm: 7.0, phLo: 8.0,  phHi: 11.2, fill: "rgba(190, 18, 60, 0.10)",  pre: "rgba(190, 18, 60, 0.78)", mid: "rgba(126, 34, 206, 0.72)", post: "rgba(14, 165, 233, 0.72)" },
    calmagite: { name: "Calmagite",          minPm: 5.2, maxPm: 7.2, phLo: 8.5,  phHi: 11.2, fill: "rgba(225, 29, 72, 0.10)",  pre: "rgba(225, 29, 72, 0.76)", mid: "rgba(147, 51, 234, 0.72)", post: "rgba(37, 99, 235, 0.74)" },
    murexide:  { name: "Murexide",           minPm: 4.5, maxPm: 6.5, phLo: 9.5,  phHi: 12.5, fill: "rgba(244, 63, 94, 0.10)",  pre: "rgba(244, 63, 94, 0.72)", mid: "rgba(192, 38, 211, 0.72)", post: "rgba(124, 58, 237, 0.78)" },
    xylenol:   { name: "Xylenol Orange",     minPm: 5.5, maxPm: 7.5, phLo: 1.5,  phHi: 6.5,  fill: "rgba(250, 204, 21, 0.12)", pre: "rgba(190, 24, 93, 0.76)", mid: "rgba(234, 88, 12, 0.74)",  post: "rgba(250, 204, 21, 0.78)" }
  };

  function computeEdtaAlphaY4(ph) {
    const h = Math.pow(10, -ph);
    const k1 = Math.pow(10, -2.00);
    const k2 = Math.pow(10, -2.69);
    const k3 = Math.pow(10, -6.13);
    const k4 = Math.pow(10, -10.37);
    const k1234 = k1 * k2 * k3 * k4;
    const denom = Math.pow(h, 4) + k1 * Math.pow(h, 3) + k1 * k2 * h * h + k1 * k2 * k3 * h + k1234;
    return Math.max(1e-24, Math.min(1, k1234 / denom));
  }

  function solveSingleMetalFree(cmDil, cyDil, kfPrime) {
    if (cmDil <= 0) return 1e-18;
    if (cyDil <= 0) return cmDil;
    if (kfPrime <= 1e-12) return cmDil;
    const b = kfPrime * (cyDil - cmDil) + 1;
    const disc = Math.sqrt(b * b + 4 * kfPrime * cmDil);
    const mFree = b >= 0 ? (2 * cmDil) / (b + disc) : (-b + disc) / (2 * kfPrime);
    return Math.max(1e-24, mFree);
  }

  function computeEdtaPM(metalKey, ph, cm, vm, ct, vt) {
    const alpha = computeEdtaAlphaY4(ph);
    const vTot = Math.max(1e-9, vm + vt);
    const cmDil = (cm * vm) / vTot;
    const cyDil = (ct * vt) / vTot;

    if (metalKey === "hardness") {
      // 70:30 Ca2+/Mg2+ coupled mass balance solved by bisection on log10([Y'])
      const cCa = cmDil * 0.70;
      const cMg = cmDil * 0.30;
      const kCa = alpha * Math.pow(10, 10.65);
      const kMg = alpha * Math.pow(10, 8.79);
      let lo = -24, hi = 1;
      for (let i = 0; i < 56; i++) {
        const mid = 0.5 * (lo + hi);
        const y = Math.pow(10, mid);
        const lhs = y + (cCa * kCa * y) / (1 + kCa * y) + (cMg * kMg * y) / (1 + kMg * y);
        if (lhs > cyDil) hi = mid; else lo = mid;
      }
      const yFree = Math.pow(10, 0.5 * (lo + hi));
      const mFree = cCa / (1 + kCa * yFree) + cMg / (1 + kMg * yFree);
      return -Math.log10(Math.max(1e-24, mFree));
    }

    const meta = EDTA_METALS[metalKey] || EDTA_METALS.mg;
    const kfPrime = alpha * Math.pow(10, meta.logKf);
    return -Math.log10(solveSingleMetalFree(cmDil, cyDil, kfPrime));
  }

  function getEdtaFlaskColor(indKey, pM, ph, metalKey) {
    const ind = EDTA_INDICATORS[indKey] || EDTA_INDICATORS.ebt;
    // Protonated EBT/Calmagite below pH 6.3 is wine/red-free or blue depending on pH
    if ((indKey === "ebt" || indKey === "calmagite") && ph < 7.0) {
      return pM >= ind.maxPm ? "rgba(56, 189, 248, 0.55)" : "rgba(153, 27, 27, 0.62)";
    }
    if (metalKey === "ca" && (indKey === "ebt" || indKey === "calmagite")) {
      return pM >= ind.maxPm ? ind.post : "rgba(190, 18, 60, 0.52)";
    }
    if (pM < ind.minPm) return ind.pre;
    if (pM <= ind.maxPm) return ind.mid;
    return ind.post;
  }

  function renderComplexTitrationLab(ctx, W, H, textColor, gridColor) {
    const metalKey = document.getElementById("titEdtaMetal")?.value || "mg";
    const indKey = document.getElementById("titEdtaInd")?.value || "ebt";
    const ph = Math.max(2.0, Math.min(12.0, parseFloat(document.getElementById("titEdtaPhNum")?.value) || 10.0));
    const cm = Math.max(0.001, parseFloat(document.getElementById("titEdtaCmNum")?.value) || 0.01);
    const ct = Math.max(0.001, parseFloat(document.getElementById("titEdtaCtNum")?.value) || 0.01);
    const vm = Math.max(5, Math.min(100, parseFloat(document.getElementById("titEdtaVmNum")?.value) || 25));
    const vt = parseFloat(document.getElementById("titVolNum")?.value) || 0;
    const showDeriv = Boolean(document.getElementById("titEdtaShowDeriv")?.checked);

    const metal = EDTA_METALS[metalKey] || EDTA_METALS.mg;
    const ind = EDTA_INDICATORS[indKey] || EDTA_INDICATORS.ebt;
    const alpha = computeEdtaAlphaY4(ph);
    const effLogKf = (metalKey === "hardness" ? 8.79 : metal.logKf) + Math.log10(alpha);
    const feasibility = effLogKf + Math.log10(cm);

    const vEq = (cm * vm) / ct;
    const maxV = Math.max(50, Math.ceil((vEq * 1.35) / 10) * 10);
    const titVolEl = document.getElementById("titVol");
    const titVolNumEl = document.getElementById("titVolNum");
    if (titVolEl) titVolEl.max = String(maxV);
    if (titVolNumEl) titVolNumEl.max = String(maxV);

    const curPM = computeEdtaPM(metalKey, ph, cm, vm, ct, vt);
    const eqPM = computeEdtaPM(metalKey, ph, cm, vm, ct, vEq);
    const minY = Math.max(0, Math.floor(computeEdtaPM(metalKey, ph, cm, vm, ct, 0) - 0.5));
    const maxY = Math.min(20, Math.max(10, Math.ceil(computeEdtaPM(metalKey, ph, cm, vm, ct, maxV) + 1.0)));

    const titleEl = document.getElementById("labVisualTitle");
    if (titleEl) titleEl.textContent = "EDTA BURETTE";
    renderBuretteGraphic(vt, curPM, {
      titrantColor: "rgba(56, 189, 248, 0.45)",
      titrantStroke: "rgba(14, 165, 233, 0.88)",
      dropColor: "#38bdf8",
      flaskColor: getEdtaFlaskColor(indKey, curPM, ph, metalKey),
      readoutText: "pM " + curPM.toFixed(2)
    }, Boolean(vlabState.titTimer));

    const phOutOfRange = ph < ind.phLo || ph > ind.phHi;
    let stageLabel = "Pre-Equivalence";
    let stageCls = "warn";
    if (vEq > 50) {
      stageLabel = "Vₑq > 50 mL (Refill Burette)";
      stageCls = "bad";
    } else if (feasibility < 4.0) {
      stageLabel = "Low K′f — Raise Buffer pH";
      stageCls = "bad";
    } else if (phOutOfRange) {
      stageLabel = "Indicator pH Warning";
      stageCls = "warn";
    } else if (feasibility < 6.0) {
      stageLabel = "Weak Jump (Borderline K′f)";
      stageCls = "warn";
    } else if (Math.abs(vt - vEq) <= Math.max(0.15, vEq * 0.01)) {
      stageLabel = "At Equivalence ✓";
      stageCls = "ok";
    } else if (curPM >= ind.minPm && curPM <= ind.maxPm) {
      stageLabel = "Endpoint Color Shift";
      stageCls = "ok";
    } else if (vt > vEq) {
      stageLabel = "Excess EDTA (Past Eq.)";
    }

    const eqBadge = '<span class="lab-status-pill ' + stageCls + '"><span>' + stageLabel + "</span></span>";
    document.getElementById("titReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Complexation</span>' + eqBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Current pM</div><div class="res-metric-val">' + curPM.toFixed(2) + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Equivalence Vol.</div><div class="res-metric-val">' + vEq.toFixed(1) + " mL</div></div>" +
      "</div>";

    setLabDynamicEq(
      "<span><strong>EDTA Eq.:</strong> K′<sub>f</sub> = α<sub>Y⁴⁻</sub>·K<sub>f</sub> &nbsp;|&nbsp; log K′<sub>f</sub> = " + effLogKf.toFixed(2) + "</span>" +
      '<span class="mono">α<sub>Y⁴⁻</sub> = ' + formatLabNumberHtml(alpha, 2) + " • Vₐ = " + vm.toFixed(0) + " mL • pM " + eqPM.toFixed(2) + " at eq.</span>"
    );

    setLabChallenge(
      "Pin <strong>Mg²⁺</strong> at <strong>pH 7.0</strong> (weak K′<sub>f</sub>, flat curve), then raise buffer pH to <strong>10.0</strong> (ammonia buffer) to watch α<sub>Y⁴⁻</sub> sharpen the pM equivalence jump.",
      "Load Mg²⁺ at pH 7.0",
      function() {
        document.getElementById("titEdtaMetal").value = "mg";
        document.getElementById("titEdtaInd").value = "ebt";
        document.getElementById("titEdtaPh").value = "7.0";
        document.getElementById("titEdtaPhNum").value = "7.0";
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").innerHTML = "Conditional Formation Constant (K′<sub>f</sub>) &amp; Buffer pH";
    document.getElementById("labConceptText").innerHTML =
      "Because EDTA is hexaprotic, only a fraction α<sub>Y⁴⁻</sub> is fully deprotonated at a given pH; a sharp endpoint requires log(K′<sub>f</sub>·C<sub>M</sub>) ≥ 6. Switch to <strong>Hardness (Ca²⁺/Mg²⁺)</strong> to observe stepwise complexation.";

    drawTitrationPlot(ctx, W, H, textColor, gridColor, {
      minY: minY, maxY: maxY, yStep: (maxY - minY) > 10 ? 2 : 1, maxV: maxV,
      curV: vt, curY: curPM,
      evalAt: function(v) { return computeEdtaPM(metalKey, ph, cm, vm, ct, v); },
      bands: [{ min: ind.minPm, max: ind.maxPm, fill: ind.fill }],
      eqMarks: metalKey === "hardness"
        ? [{ v: vEq * 0.7, y: computeEdtaPM(metalKey, ph, cm, vm, ct, vEq * 0.7), color: "#94a3b8" }, { v: vEq, y: eqPM, color: "#d97706" }]
        : [{ v: vEq, y: eqPM }],
      showDeriv: showDeriv,
      derivLabel: "ΔpM/ΔV",
      xLabel: "Added EDTA Titrant (mL)",
      yLabel: "pM = −log₁₀[Mⁿ⁺]",
      seriesLabel: "pM",
      ghostLabel: metal.name + " (pH " + ph.toFixed(1) + ")",
      legendNote: "Band: " + ind.name,
      hoverLines: function(hv, hpm, hd) {
        return ["V = " + hv.toFixed(1) + " mL", "pM = " + hpm.toFixed(2)].concat(showDeriv ? ["ΔpM/ΔV = " + hd.toFixed(2)] : []);
      }
    });

    vlabState.lastTitCheck = { sub: "complex", metalKey: metalKey, indKey: indKey };

    const linkBtn = document.getElementById("titToBufferBtn");
    if (linkBtn) {
      linkBtn.style.display = "inline-flex";
      linkBtn.disabled = false;
      linkBtn.title = "Open Water Quality (EDTA Hardness) calculator";
      const sp = linkBtn.querySelector("span");
      if (sp) sp.textContent = "Water Quality (Hardness)";
    }
  }

const PRECIP_HALIDES = {
    cl:      { name: "Cl⁻",          ksp: 1.77e-10, pKsp: 9.75,  solid: "AgCl", pColor: "rgba(248, 250, 252, 0.90)" },
    br:      { name: "Br⁻",          ksp: 5.35e-13, pKsp: 12.27, solid: "AgBr", pColor: "rgba(254, 249, 195, 0.90)" },
    i:       { name: "I⁻",           ksp: 8.52e-17, pKsp: 16.07, solid: "AgI",  pColor: "rgba(253, 224, 71, 0.90)"  },
    mix_icl: { name: "I⁻ + Cl⁻ Mix", ksp: 8.52e-17, pKsp: 16.07, solid: "AgI / AgCl", pColor: "rgba(254, 249, 195, 0.90)" }
  };
  const KSP_AG2CRO4 = 1.12e-12;
  const KSP_AGSCN = 1.03e-12;

  function solveDirectAgQuadratic(cAgDil, cXDil, ksp) {
    const d = cAgDil - cXDil;
    const disc = Math.sqrt(d * d + 4 * ksp);
    const ag = d >= 0 ? 0.5 * (d + disc) : (2 * ksp) / (-d + disc);
    return Math.max(1e-20, ag);
  }

  function computePrecipPAg(method, halideKey, cx, vx, cag, v) {
    const vTot = Math.max(1e-9, vx + v);
    const cxDil = (cx * vx) / vTot;
    const cagDil = (cag * v) / vTot;

    // Volhard back-titration: excess Ag+ in flask, KSCN in burette
    if (method === "volhard") {
      const agFree = solveDirectAgQuadratic(cxDil, cagDil, KSP_AGSCN);
      return -Math.log10(agFree);
    }

    if (halideKey === "mix_icl") {
      const cI = 0.5 * cxDil;
      const cCl = 0.5 * cxDil;
      const kI = PRECIP_HALIDES.i.ksp;
      const kCl = PRECIP_HALIDES.cl.ksp;
      if (v <= 0) return Math.min(16, -Math.log10(Math.max(1e-16, kI / Math.max(1e-6, cI))));
      let lo = -18, hi = 1;
      for (let i = 0; i < 56; i++) {
        const mid = 0.5 * (lo + hi);
        const a = Math.pow(10, mid);
        const lhs = a + Math.max(0, cI - kI / a) + Math.max(0, cCl - kCl / a);
        if (lhs > cagDil) hi = mid; else lo = mid;
      }
      return -0.5 * (lo + hi);
    }

    const h = PRECIP_HALIDES[halideKey] || PRECIP_HALIDES.cl;
    const agFree = solveDirectAgQuadratic(cagDil, cxDil, h.ksp);
    return -Math.log10(agFree);
  }

  function getPrecipFlaskStyle(method, halideKey, pAg, v, vEq, mohrPAg) {
    const h = PRECIP_HALIDES[halideKey] || PRECIP_HALIDES.cl;
    const frac = Math.max(0, Math.min(1, v / Math.max(0.1, vEq)));
    const pLevel = Math.min(1, frac * 0.95);

    if (method === "mohr") {
      const redStarted = pAg <= mohrPAg;
      return {
        flaskColor: redStarted ? "rgba(185, 28, 28, 0.72)" : "rgba(250, 204, 21, 0.58)",
        precipLevel: pLevel,
        precipColor: redStarted ? "rgba(153, 27, 27, 0.92)" : h.pColor
      };
    }
    if (method === "volhard") {
      const pastEq = v >= vEq * 0.995;
      return {
        flaskColor: pastEq ? "rgba(185, 28, 28, 0.80)" : "rgba(253, 230, 138, 0.48)",
        precipLevel: pLevel,
        precipColor: "rgba(248, 250, 252, 0.90)"
      };
    }
    // Fajans adsorption indicator (dichlorofluorescein)
    const adsorbed = v >= vEq * 0.99;
    return {
      flaskColor: adsorbed ? "rgba(244, 114, 182, 0.62)" : "rgba(254, 240, 138, 0.48)",
      precipLevel: pLevel,
      precipColor: adsorbed ? "rgba(236, 72, 153, 0.88)" : h.pColor
    };
  }

  function renderPrecipTitrationLab(ctx, W, H, textColor, gridColor) {
    const method = document.getElementById("titPrecipMethod")?.value || "mohr";
    const halideKey = document.getElementById("titPrecipHalide")?.value || "cl";
    const indMm = Math.max(0.5, parseFloat(document.getElementById("titPrecipIndConcNum")?.value) || 5.0);
    const ph = Math.max(3.0, Math.min(12.0, parseFloat(document.getElementById("titPrecipPhNum")?.value) || 7.5));
    const cx = Math.max(0.005, parseFloat(document.getElementById("titPrecipCxNum")?.value) || 0.05);
    const cag = Math.max(0.005, parseFloat(document.getElementById("titPrecipCagNum")?.value) || 0.05);
    const vx = Math.max(5, Math.min(100, parseFloat(document.getElementById("titPrecipVxNum")?.value) || 25));
    const v = parseFloat(document.getElementById("titVolNum")?.value) || 0;
    const showDeriv = Boolean(document.getElementById("titPrecipShowDeriv")?.checked);

    const h = PRECIP_HALIDES[halideKey] || PRECIP_HALIDES.cl;
    const vEq = (cx * vx) / cag;
    const maxV = Math.max(50, Math.ceil((vEq * 1.35) / 10) * 10);
    const titVolEl = document.getElementById("titVol");
    const titVolNumEl = document.getElementById("titVolNum");
    if (titVolEl) titVolEl.max = String(maxV);
    if (titVolNumEl) titVolNumEl.max = String(maxV);

    const curPAg = computePrecipPAg(method, halideKey, cx, vx, cag, v);
    const eqPAg = computePrecipPAg(method, halideKey, cx, vx, cag, vEq);
    const agMohr = Math.sqrt(KSP_AG2CRO4 / (indMm * 1e-3));
    const mohrPAg = -Math.log10(agMohr);

    const p0 = computePrecipPAg(method, halideKey, cx, vx, cag, 0);
    const pEnd = computePrecipPAg(method, halideKey, cx, vx, cag, maxV);
    const minY = Math.max(0, Math.floor(Math.min(p0, pEnd) - 0.5));
    const maxY = Math.min(18, Math.ceil(Math.max(p0, pEnd) + 0.5));

    const style = getPrecipFlaskStyle(method, halideKey, curPAg, v, vEq, mohrPAg);
    const titleEl = document.getElementById("labVisualTitle");
    if (titleEl) titleEl.textContent = method === "volhard" ? "KSCN BURETTE" : "AgNO₃ BURETTE";
    renderBuretteGraphic(v, curPAg, {
      titrantColor: "rgba(56, 189, 248, 0.42)",
      titrantStroke: "rgba(14, 165, 233, 0.88)",
      dropColor: "#38bdf8",
      flaskColor: style.flaskColor,
      precipLevel: style.precipLevel,
      precipColor: style.precipColor,
      readoutText: "pAg " + curPAg.toFixed(2)
    }, Boolean(vlabState.titTimer));

    let stageLabel = "Precipitating " + (method === "volhard" ? "AgSCN" : h.solid);
    let stageCls = "warn";
    if (vEq > 50) {
      stageLabel = "Vₑq > 50 mL (Refill Burette)";
      stageCls = "bad";
    } else if (method === "mohr" && (ph < 6.5 || ph > 10.5)) {
      stageLabel = ph < 6.5 ? "pH < 6.5 (CrO₄²⁻ Protonated)" : "pH > 10.5 (Ag₂O Forms)";
      stageCls = "bad";
    } else if (method === "volhard" && ph > 3.5) {
      stageLabel = "Acidify (< pH 3.5 for Fe³⁺)";
      stageCls = "warn";
    } else if (method === "volhard" && halideKey === "cl") {
      stageLabel = "Filter AgCl Before Back-Titration";
      stageCls = "warn";
    } else if (Math.abs(v - vEq) <= Math.max(0.15, vEq * 0.01)) {
      stageLabel = "At Equivalence ✓";
      stageCls = "ok";
    } else if (method === "mohr" && curPAg <= mohrPAg) {
      stageLabel = "Brick-Red Ag₂CrO₄ Endpoint";
      stageCls = "ok";
    } else if (method !== "mohr" && v > vEq) {
      stageLabel = method === "volhard" ? "Blood-Red [Fe(SCN)]²⁺" : "Pink Dye Adsorbed";
      stageCls = "ok";
    }

    const eqBadge = '<span class="lab-status-pill ' + stageCls + '"><span>' + stageLabel + "</span></span>";
    document.getElementById("titReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Argentometry</span>' + eqBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Current pAg</div><div class="res-metric-val">' + curPAg.toFixed(2) + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Equivalence Vol.</div><div class="res-metric-val">' + vEq.toFixed(1) + " mL</div></div>" +
      "</div>";

    const eqTitle = method === "volhard"
      ? "<strong>Volhard:</strong> Ag⁺ + SCN⁻ ⇌ AgSCN(s) &nbsp;|&nbsp; pK<sub>sp</sub> = 11.99"
      : "<strong>" + (method === "mohr" ? "Mohr" : "Fajans") + ":</strong> Ag⁺ + " + h.name + " ⇌ " + h.solid + "(s) &nbsp;|&nbsp; pK<sub>sp</sub> = " + h.pKsp.toFixed(2);
    const eqExtra = (method === "mohr" ? ("pAg<sub>Mohr</sub> = " + mohrPAg.toFixed(2) + " • ") : "") + "Vₐ = " + vx.toFixed(0) + " mL • pAg " + eqPAg.toFixed(2) + " at eq.";
    setLabDynamicEq("<span>" + eqTitle + '</span><span class="mono">' + eqExtra + "</span>");

    setLabChallenge(
      "Compare single <strong>Cl⁻</strong> vs <strong>I⁻ + Cl⁻ (50:50 Mix)</strong> to see why ΔpK<sub>sp</sub> ≈ 6.3 resolves two clean precipitation breaks—then try <strong>Mohr</strong> below pH 6.5.",
      "Load I⁻ + Cl⁻ Mixture",
      function() {
        document.getElementById("titPrecipMethod").value = "fajans";
        document.getElementById("titPrecipHalide").value = "mix_icl";
        document.getElementById("titPrecipMohrWrap").style.display = "none";
        document.getElementById("titPrecipPh").value = "7.0";
        document.getElementById("titPrecipPhNum").value = "7.0";
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").innerHTML = "Precipitation Equilibria (K<sub>sp</sub>) &amp; Argentometry";
    document.getElementById("labConceptText").innerHTML =
      method === "volhard"
        ? "Volhard back-titrates excess Ag⁺ with KSCN until Fe³⁺ forms blood-red [Fe(SCN)]²⁺; because SCN⁻ binds Ag⁺ tightly, pAg rises steeply across equivalence."
        : "Direct AgNO₃ addition drops pAg = −log₁₀[Ag⁺] sharply at equivalence. In Mohr, the amber band marks the exact pAg where brick-red Ag₂CrO₄ begins precipitating.";

    const bands = method === "mohr"
      ? [{ min: Math.max(minY, mohrPAg - 0.15), max: Math.min(maxY, mohrPAg + 0.15), fill: "rgba(185, 28, 28, 0.14)" }]
      : [];
    const eqMarks = (method !== "volhard" && halideKey === "mix_icl")
      ? [{ v: vEq * 0.5, y: computePrecipPAg(method, halideKey, cx, vx, cag, vEq * 0.5), color: "#94a3b8" }, { v: vEq, y: eqPAg, color: "#d97706" }]
      : [{ v: vEq, y: eqPAg }];

    drawTitrationPlot(ctx, W, H, textColor, gridColor, {
      minY: minY, maxY: maxY, yStep: (maxY - minY) > 10 ? 2 : 1, maxV: maxV,
      curV: v, curY: curPAg,
      evalAt: function(vol) { return computePrecipPAg(method, halideKey, cx, vx, cag, vol); },
      bands: bands,
      eqMarks: eqMarks,
      showDeriv: showDeriv,
      derivLabel: "ΔpAg/ΔV",
      xLabel: method === "volhard" ? "Added KSCN Titrant (mL)" : "Added AgNO₃ Titrant (mL)",
      yLabel: "pAg = −log₁₀[Ag⁺]",
      seriesLabel: "pAg",
      ghostLabel: method.toUpperCase() + " " + h.name,
      legendNote: method === "mohr" ? ("Band: Ag₂CrO₄ (pAg " + mohrPAg.toFixed(2) + ")") : "",
      hoverLines: function(hv, hpa, hd) {
        return ["V = " + hv.toFixed(1) + " mL", "pAg = " + hpa.toFixed(2)].concat(showDeriv ? ["ΔpAg/ΔV = " + hd.toFixed(2)] : []);
      }
    });

    vlabState.lastTitCheck = { sub: "precip", method: method, halideKey: halideKey };

    const linkBtn = document.getElementById("titToBufferBtn");
    if (linkBtn) linkBtn.style.display = "none";
  }
 
  const KMNO4_ANALYTES = {
    fe2:     { name: "Fe²⁺",    n: 1, e0: 0.771, e0Mask: 0.680, phSlope: 0,       defCa: 0.050, defCt: 0.010 },
    oxalate: { name: "C₂O₄²⁻", n: 2, e0: -0.49, e0Mask: -0.49, phSlope: -0.0592, defCa: 0.025, defCt: 0.010 },
    h2o2:    { name: "H₂O₂",   n: 2, e0: 0.695, e0Mask: 0.695, phSlope: -0.0592, defCa: 0.025, defCt: 0.010 }
  };

  const IODO_ANALYTES = {
    i3:  { name: "I₃⁻",  nEq: 2, defCa: 0.010, defCt: 0.020, precip: false },
    cu2: { name: "Cu²⁺", nEq: 1, defCa: 0.020, defCt: 0.020, precip: true  },
    io3: { name: "IO₃⁻", nEq: 6, defCa: 0.004, defCt: 0.024, precip: false },
    clo: { name: "ClO⁻", nEq: 2, defCa: 0.010, defCt: 0.020, precip: false }
  };

  function computeRedoxPotential(mode, analyteKey, ph, useH3po4, v, vEq) {
    const f = Math.max(0, v / Math.max(1e-6, vEq));
    if (mode === "kmno4") {
      const a = KMNO4_ANALYTES[analyteKey] || KMNO4_ANALYTES.fe2;
      const e0A = (analyteKey === "fe2" && useH3po4) ? a.e0Mask : (a.e0 + a.phSlope * ph);
      const e0Mn = 1.507 - 0.09466 * ph;
      const eEq = (a.n * e0A + 5 * e0Mn) / (a.n + 5);
      if (Math.abs(f - 1.0) < 1e-4) return eEq;
      if (f < 1.0) {
        const ratio = Math.max(1e-4, Math.min(1e4, Math.max(1e-4, f) / Math.max(1e-4, 1 - f)));
        return Math.min(eEq - 0.002, e0A + (0.05916 / a.n) * Math.log10(ratio));
      }
      const ex = Math.max(1e-4, f - 1);
      return Math.max(eEq + 0.002, e0Mn + (0.05916 / 5) * Math.log10(ex));
    }

    // Iodometric: I3- (0.536 V, n=2) reduced by S2O3 2- (0.080 V, n=2)
    const e0I = 0.536;
    const e0T = 0.080;
    const eEq = 0.5 * (e0I + e0T);
    if (Math.abs(f - 1.0) < 1e-4) return eEq;
    if (f < 1.0) {
      const ratio = Math.max(1e-4, Math.min(1e4, Math.max(1e-4, 1 - f) / Math.max(1e-4, f)));
      return Math.max(eEq + 0.002, e0I + (0.05916 / 2) * Math.log10(ratio));
    }
    const ex = Math.max(1e-4, f - 1);
    return Math.min(eEq - 0.002, e0T - (0.05916 / 2) * Math.log10(ex));
  }

  function renderRedoxTitrationLab(ctx, W, H, textColor, gridColor) {
    const mode = document.getElementById("titRedoxMode")?.value || "kmno4";
    const va = Math.max(5, Math.min(100, parseFloat(document.getElementById("titRedoxVaNum")?.value) || 25));
    const v = parseFloat(document.getElementById("titVolNum")?.value) || 0;
    const showDeriv = Boolean(document.getElementById("titRedoxShowDeriv")?.checked);

    let analyteKey, ca, ct, vEq, minY, maxY, ph = 0.5, useH3po4 = false, starch = "auto";
    let buretteOpts, stageLabel, stageCls = "warn", eqTop, eqExtra, xLbl, legendNote = "", bands = [];

    if (mode === "kmno4") {
      analyteKey = document.getElementById("titRedoxKmno4Analyte")?.value || "fe2";
      ph = Math.max(0.0, Math.min(3.0, parseFloat(document.getElementById("titRedoxPhNum")?.value) || 0.5));
      useH3po4 = analyteKey === "fe2" && Boolean(document.getElementById("titRedoxH3po4")?.checked);
      ca = Math.max(0.005, parseFloat(document.getElementById("titRedoxCaNum")?.value) || 0.05);
      ct = Math.max(0.002, parseFloat(document.getElementById("titRedoxCtNum")?.value) || 0.01);
      const a = KMNO4_ANALYTES[analyteKey] || KMNO4_ANALYTES.fe2;
      vEq = (a.n * ca * va) / (5 * ct);
      minY = analyteKey === "oxalate" ? -0.8 : 0.0;
      maxY = 1.8;
      const e0A = (analyteKey === "fe2" && useH3po4) ? a.e0Mask : (a.e0 + a.phSlope * ph);
      const e0Mn = 1.507 - 0.09466 * ph;
      const eEq = (a.n * e0A + 5 * e0Mn) / (a.n + 5);
      const f = v / Math.max(1e-6, vEq);

      let flaskCol = "rgba(226, 232, 240, 0.38)";
      if (f >= 1.02) flaskCol = "rgba(168, 85, 247, 0.72)";
      else if (f >= 0.992) flaskCol = "rgba(232, 121, 249, 0.52)";
      else if (analyteKey === "fe2" && !useH3po4) {
        flaskCol = f < 0.5 ? "rgba(187, 247, 208, 0.45)" : "rgba(254, 240, 138, 0.45)";
      }

      const curE = computeRedoxPotential("kmno4", analyteKey, ph, useH3po4, v, vEq);
      buretteOpts = {
        titrantColor: "rgba(147, 51, 234, 0.84)",
        titrantStroke: "#6b21a8",
        dropColor: "#a855f7",
        flaskColor: flaskCol,
        readoutText: "E " + (curE >= 0 ? "+" : "") + curE.toFixed(2) + " V"
      };
      if (vEq > 50) { stageLabel = "Vₑq > 50 mL (Refill Burette)"; stageCls = "bad"; }
      else if (analyteKey === "oxalate") { stageLabel = "Heat 60 °C (Slow Start)"; stageCls = "warn"; }
      else if (Math.abs(v - vEq) <= Math.max(0.15, vEq * 0.01)) { stageLabel = "Faint Pink Endpoint ✓"; stageCls = "ok"; }
      else if (f > 1.01) { stageLabel = "Excess KMnO₄ (Purple)"; stageCls = "warn"; }
      else stageLabel = "Pre-Equivalence";

      eqTop = "<strong>Nernst (KMnO₄):</strong> E°′<sub>Mn</sub> = 1.507 − 0.095·pH";
      eqExtra = "E°′<sub>" + a.name + "</sub> = " + (e0A >= 0 ? "+" : "") + e0A.toFixed(2) + " V • E°′<sub>Mn</sub> = +" + e0Mn.toFixed(2) + " V • E<sub>eq</sub> = +" + eEq.toFixed(2) + " V • Vₐ = " + va.toFixed(0) + " mL";
      xLbl = "Added KMnO₄ Titrant (mL)";
      legendNote = "Self-indicating (pink at Vₑq)";
      bands = [{ min: eEq - 0.06, max: eEq + 0.06, fill: "rgba(217, 70, 239, 0.12)" }];
    } else {
      analyteKey = document.getElementById("titRedoxIodoAnalyte")?.value || "i3";
      starch = document.getElementById("titRedoxStarch")?.value || "auto";
      ca = Math.max(0.001, parseFloat(document.getElementById("titRedoxIodoCaNum")?.value) || 0.01);
      ct = Math.max(0.005, parseFloat(document.getElementById("titRedoxIodoCtNum")?.value) || 0.02);
      const a = IODO_ANALYTES[analyteKey] || IODO_ANALYTES.i3;
      vEq = (a.nEq * ca * va) / ct;
      minY = 0.0;
      maxY = 0.8;
      const f = v / Math.max(1e-6, vEq);
      const curE = computeRedoxPotential("iodo", analyteKey, 0, false, v, vEq);

      let flaskCol = "rgba(146, 64, 14, 0.84)";
      if (f >= 0.995) {
        flaskCol = "rgba(226, 232, 240, 0.38)";
      } else if (starch === "early") {
        flaskCol = f < 0.92 ? "rgba(30, 27, 75, 0.90)" : "rgba(55, 48, 163, 0.72)";
      } else if (starch === "auto" && f >= 0.90) {
        flaskCol = "rgba(30, 27, 75, 0.92)";
      } else if (f >= 0.70) {
        flaskCol = f >= 0.90 ? "rgba(254, 249, 195, 0.62)" : "rgba(250, 204, 21, 0.54)";
      }

      buretteOpts = {
        titrantColor: "rgba(56, 189, 248, 0.42)",
        titrantStroke: "rgba(14, 165, 233, 0.88)",
        dropColor: "#38bdf8",
        flaskColor: flaskCol,
        precipLevel: a.precip ? Math.min(1, 0.45 + 0.5 * f) : 0,
        precipColor: "rgba(254, 249, 195, 0.90)",
        readoutText: "E " + (curE >= 0 ? "+" : "") + curE.toFixed(2) + " V"
      };
      if (vEq > 50) { stageLabel = "Vₑq > 50 mL (Refill Burette)"; stageCls = "bad"; }
      else if (starch === "early") { stageLabel = "Starch Early — Trapping Risk"; stageCls = "bad"; }
      else if (starch === "none" && f >= 0.90 && f < 1.0) { stageLabel = "Add Starch (Faint Yellow)"; stageCls = "warn"; }
      else if (Math.abs(v - vEq) <= Math.max(0.15, vEq * 0.01)) { stageLabel = "Blue → Colorless ✓"; stageCls = "ok"; }
      else if (f >= 0.90 && f < 1.0) { stageLabel = "Blue–Black Complex Active"; stageCls = "ok"; }
      else if (f > 1.0) { stageLabel = "Excess S₂O₃²⁻ (Colorless)"; stageCls = "ok"; }
      else stageLabel = "Excess I₃⁻ (Amber–Brown)";

      eqTop = "<strong>Iodometry:</strong> I₃⁻ + 2 S₂O₃²⁻ ⇌ 3 I⁻ + S₄O₆²⁻";
      eqExtra = "E°<sub>I₃⁻/I⁻</sub> = +0.54 V • E°<sub>S₄O₆²⁻/S₂O₃²⁻</sub> = +0.08 V • E<sub>eq</sub> = +0.31 V • Vₐ = " + va.toFixed(0) + " mL";
      xLbl = "Added Na₂S₂O₃ Titrant (mL)";
      legendNote = starch === "auto" ? "Starch added ~90% Vₑq" : (starch === "early" ? "⚠ Starch added at V=0" : "No starch");
    }

    const maxV = Math.max(50, Math.ceil((vEq * 1.35) / 10) * 10);
    const titVolEl = document.getElementById("titVol");
    const titVolNumEl = document.getElementById("titVolNum");
    if (titVolEl) titVolEl.max = String(maxV);
    if (titVolNumEl) titVolNumEl.max = String(maxV);

    const curE = computeRedoxPotential(mode, analyteKey, ph, useH3po4, v, vEq);
    const eqE = computeRedoxPotential(mode, analyteKey, ph, useH3po4, vEq, vEq);
    const titleEl = document.getElementById("labVisualTitle");
    if (titleEl) titleEl.textContent = mode === "kmno4" ? "KMnO₄ BURETTE" : "Na₂S₂O₃ BURETTE";
    renderBuretteGraphic(v, curE, buretteOpts, Boolean(vlabState.titTimer));

    const eqBadge = '<span class="lab-status-pill ' + stageCls + '"><span>' + stageLabel + "</span></span>";
    document.getElementById("titReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Redox Potential</span>' + eqBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Cell Potential E</div><div class="res-metric-val">' + (curE >= 0 ? "+" : "") + curE.toFixed(3) + " V</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Equivalence Vol.</div><div class="res-metric-val">' + vEq.toFixed(1) + " mL</div></div>" +
      "</div>";

    setLabDynamicEq("<span>" + eqTop + '</span><span class="mono">' + eqExtra + "</span>");

    setLabChallenge(
      mode === "kmno4"
        ? "Toggle <strong>Add H₃PO₄</strong> on <strong>Fe²⁺</strong> (pin first!) to see how complexing Fe³⁺ removes yellow color and shifts E°′ lower, widening the equivalence break."
        : "Switch <strong>Starch Timing</strong> to <strong>Added at V = 0</strong> vs <strong>Auto at 90% Vₑq</strong> to observe proper iodometric indicator timing.",
      mode === "kmno4" ? "Toggle H₃PO₄ Masking" : "Test Early Starch",
      function() {
        if (mode === "kmno4") {
          document.getElementById("titRedoxKmno4Analyte").value = "fe2";
          const cb = document.getElementById("titRedoxH3po4");
          if (cb) cb.checked = !cb.checked;
        } else {
          document.getElementById("titRedoxStarch").value = "early";
        }
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").innerHTML = mode === "kmno4"
      ? "Permanganometry: Self-Indicating Redox &amp; Acid Dependence"
      : "Iodometry: Starch–Triiodide Complex &amp; Endpoint Timing";
    document.getElementById("labConceptText").innerHTML = mode === "kmno4"
      ? "Because MnO₄⁻ consumes 8 H⁺ per ion, formal potential E°′ drops steeply as pH rises. Adding H₃PO₄ lowers Fe³⁺/Fe²⁺ potential and clears yellow Fe³⁺ so the faint pink endpoint stands out."
      : "Starch traps I₃⁻ in an intense blue–black helical complex; wait until the dark amber solution fades to pale straw yellow (~85–90% Vₑq) before adding starch to prevent sluggish fading endpoints.";

    drawTitrationPlot(ctx, W, H, textColor, gridColor, {
      minY: minY, maxY: maxY, yStep: mode === "iodo" ? 0.2 : (analyteKey === "oxalate" ? 0.4 : 0.3), maxV: maxV,
      curV: v, curY: curE,
      evalAt: function(vol) { return computeRedoxPotential(mode, analyteKey, ph, useH3po4, vol, vEq); },
      bands: bands,
      eqMarks: [{ v: vEq, y: eqE }],
      showDeriv: showDeriv,
      derivLabel: "ΔE/ΔV",
      xLabel: xLbl,
      yLabel: "Potential E (V vs. SHE)",
      seriesLabel: "E",
      ghostLabel: mode === "kmno4" ? "KMnO₄ Baseline" : "Iodometry Baseline",
      legendNote: legendNote,
      hoverLines: function(hv, he, hd) {
        return ["V = " + hv.toFixed(1) + " mL", "E = " + (he >= 0 ? "+" : "") + he.toFixed(3) + " V"].concat(showDeriv ? ["ΔE/ΔV = " + hd.toFixed(3)] : []);
      }
    });

    vlabState.lastTitCheck = { sub: "redox", mode: mode, analyteKey: analyteKey };

    const linkBtn = document.getElementById("titToBufferBtn");
    if (linkBtn) {
      linkBtn.style.display = "inline-flex";
      linkBtn.disabled = false;
      const sp = linkBtn.querySelector("span");
      if (sp) sp.textContent = mode === "iodo" ? "Water Quality (Winkler DO)" : "Electrochemistry (Nernst)";
      linkBtn.title = mode === "iodo" ? "Open LabAssist Winkler DO Calculator" : "Open Electrochemistry Nernst Lab";
    }
  }
