"use strict";

  function logistic10(x) {
    if (x > 30) return 1;
    if (x < -30) return 0;
    return 1 / (1 + Math.pow(10, -x));
  }

  const EDTA_METALS = {
    ca:       { name: "Ca²⁺",                logKf: 10.65, optPh: 10.0, defInd: "murexide", isBlend: false },
    mg:       { name: "Mg²⁺",                logKf: 8.79,  optPh: 10.0, defInd: "ebt",      isBlend: false },
    hardness: { name: "Ca²⁺ / Mg²⁺ (70:30)", logKfCa: 10.65, logKfMg: 8.79, optPh: 10.0, defInd: "ebt", isBlend: true },
    zn:       { name: "Zn²⁺",                logKf: 16.50, optPh: 6.0,  defInd: "xylenol",  isBlend: false },
    cu:       { name: "Cu²⁺",                logKf: 18.80, optPh: 5.0,  defInd: "xylenol",  isBlend: false },
    fe3:      { name: "Fe³⁺",                logKf: 25.10, optPh: 2.5,  defInd: "xylenol",  isBlend: false }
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
    if (cyDil <= 0 || kfPrime <= 1e-12) return cmDil;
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
      const m = EDTA_METALS.hardness;
      const cCa = cmDil * 0.70;
      const cMg = cmDil * 0.30;
      const kCa = alpha * Math.pow(10, m.logKfCa);
      const kMg = alpha * Math.pow(10, m.logKfMg);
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
    const showDeriv = Boolean(document.getElementById("titEdtaShowDeriv")?.checked);

    const metal = EDTA_METALS[metalKey] || EDTA_METALS.mg;
    const ind = EDTA_INDICATORS[indKey] || EDTA_INDICATORS.ebt;
    const alpha = computeEdtaAlphaY4(ph);
    const baseLogKf = metal.isBlend ? metal.logKfMg : metal.logKf;
    const effLogKf = baseLogKf + Math.log10(alpha);
    const feasibility = effLogKf + Math.log10(cm);

    const vEq = (cm * vm) / ct;
    const halfInfo = metal.isBlend ? { v: vEq * 0.7, label: "Ca²⁺ Break" } : null;
    const bounds = syncTitVolBounds(vEq, halfInfo);
    const maxV = bounds.maxV;
    const vt = bounds.v;

    const curPM = computeEdtaPM(metalKey, ph, cm, vm, ct, vt);
    const eqPM = computeEdtaPM(metalKey, ph, cm, vm, ct, vEq);
    const minY = Math.max(0, Math.floor(computeEdtaPM(metalKey, ph, cm, vm, ct, 0) - 0.5));
    const maxY = Math.min(20, Math.max(10, Math.ceil(computeEdtaPM(metalKey, ph, cm, vm, ct, maxV) + 1.0)));

    const titleEl = document.getElementById("labVisualTitle");
    if (titleEl && titleEl.textContent !== "EDTA BURETTE") titleEl.textContent = "EDTA BURETTE";
    renderBuretteGraphic(vt, curPM, {
      titrantColor: "rgba(56, 189, 248, 0.45)",
      titrantStroke: "rgba(14, 165, 233, 0.88)",
      dropColor: "#38bdf8",
      flaskColor: getEdtaFlaskColor(indKey, curPM, ph, metalKey),
      readoutText: "pM " + curPM.toFixed(2)
    }, Boolean(vlabState.titTimer));

    const phOutOfRange = ph < ind.phLo || ph > ind.phHi;
    const feasState = feasibility < 4.0 ? "low" : (phOutOfRange ? "ind_ph" : (feasibility < 6.0 ? "borderline" : "sharp"));
    const labsVisible = document.getElementById("view-labs")?.classList.contains("active");
    if (vlabState.lastTitCheck && labsVisible) {
      const prev = vlabState.lastTitCheck;
      if (prev.sub === "complex" && (prev.metalKey !== metalKey || prev.indKey !== indKey || prev.feasState !== feasState)) {
        const msg = feasState === "low"
          ? (metal.name + " @ pH " + ph.toFixed(1) + ": Low K′f — Raise Buffer pH ⚠")
          : (feasState === "ind_ph"
            ? (ind.name + ": Outside optimal pH " + ind.phLo + "–" + ind.phHi + " ⚠")
            : (feasState === "borderline" ? (metal.name + ": Weak Jump (Borderline K′f) ⚠") : (ind.name + ": Sharp EDTA Endpoint ✓")));
        showPhotonToast(msg, feasState !== "sharp");
      }
    }
    vlabState.lastTitCheck = { sub: "complex", metalKey: metalKey, indKey: indKey, feasState: feasState };

    let stageLabel = "Pre-Equivalence";
    let stageCls = "warn";
    if (vEq > 50) { stageLabel = "Vₑq > 50 mL (Refill Burette)"; stageCls = "bad"; }
    else if (feasibility < 4.0) { stageLabel = "Low K′f — Raise Buffer pH"; stageCls = "bad"; }
    else if (phOutOfRange) { stageLabel = "Indicator pH Warning"; stageCls = "warn"; }
    else if (feasibility < 6.0) { stageLabel = "Weak Jump (Borderline K′f)"; stageCls = "warn"; }
    else if (Math.abs(vt - vEq) <= Math.max(0.15, vEq * 0.01)) { stageLabel = "At Equivalence ✓"; stageCls = "ok"; }
    else if (curPM >= ind.minPm && curPM <= ind.maxPm) { stageLabel = "Endpoint Color Shift"; stageCls = "ok"; }
    else if (vt > vEq) { stageLabel = "Excess EDTA (Past Eq.)"; }

    const eqBadge = '<span class="lab-status-pill ' + stageCls + '"><span>' + stageLabel + "</span></span>";
    setTitReadoutCached(
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Complexation</span>' + eqBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Current pM</div><div class="res-metric-val">' + curPM.toFixed(2) + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Equivalence Vol.</div><div class="res-metric-val">' + vEq.toFixed(1) + " mL</div></div>" +
      "</div>"
    );

    const kfSummary = metal.isBlend
      ? ("log K′<sub>f,Ca</sub> = " + (metal.logKfCa + Math.log10(alpha)).toFixed(2) + ", K′<sub>f,Mg</sub> = " + effLogKf.toFixed(2))
      : ("log K′<sub>f</sub> = " + effLogKf.toFixed(2));
    setLabDynamicEq(
      "<span><strong>EDTA Eq.:</strong> K′<sub>f</sub> = α<sub>Y⁴⁻</sub>·K<sub>f</sub> &nbsp;|&nbsp; " + kfSummary + "</span>" +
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

    setTitConceptCached(
      "complex",
      "Conditional Formation Constant (K′<sub>f</sub>) &amp; Buffer pH",
      "Because EDTA is hexaprotic, only a fraction α<sub>Y⁴⁻</sub> is fully deprotonated at a given pH; a sharp endpoint requires log(K′<sub>f</sub>·C<sub>M</sub>) ≥ 6. Switch to <strong>Hardness (Ca²⁺/Mg²⁺)</strong> to observe stepwise complexation."
    );

    const cacheKey = ["complex", metalKey, ph, cm, vm, ct, maxV, showDeriv ? 1 : 0].join("|");
    drawTitrationPlot(ctx, W, H, textColor, gridColor, {
      cacheKey: cacheKey,
      minY: minY, maxY: maxY, yStep: (maxY - minY) > 10 ? 2 : 1, maxV: maxV,
      curV: vt, curY: curPM,
      evalAt: function(v) { return computeEdtaPM(metalKey, ph, cm, vm, ct, v); },
      bands: [{ min: ind.minPm, max: ind.maxPm, fill: ind.fill }],
      eqMarks: metal.isBlend
        ? [{ v: vEq * 0.7, y: computeEdtaPM(metalKey, ph, cm, vm, ct, vEq * 0.7), secondary: true }, { v: vEq, y: eqPM }]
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

    if (method === "volhard") {
      return -Math.log10(solveDirectAgQuadratic(cxDil, cagDil, KSP_AGSCN));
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
    return -Math.log10(solveDirectAgQuadratic(cagDil, cxDil, h.ksp));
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
    const adsorbed = v >= vEq * 0.99;
    return {
      flaskColor: adsorbed ? "rgba(244, 114, 182, 0.62)" : "rgba(254, 240, 138, 0.48)",
      precipLevel: pLevel,
      precipColor: adsorbed ? "rgba(236, 72, 153, 0.88)" : h.pColor
    };
  }

  function renderPrecipTitrationLab(ctx, W, H, textColor, gridColor) {
    syncPrecipMethodUi();
    const method = document.getElementById("titPrecipMethod")?.value || "mohr";
    const halideKey = document.getElementById("titPrecipHalide")?.value || "cl";
    const indMm = Math.max(0.5, parseFloat(document.getElementById("titPrecipIndConcNum")?.value) || 5.0);
    const ph = Math.max(3.0, Math.min(12.0, parseFloat(document.getElementById("titPrecipPhNum")?.value) || 7.5));
    const cx = Math.max(0.005, parseFloat(document.getElementById("titPrecipCxNum")?.value) || 0.05);
    const cag = Math.max(0.005, parseFloat(document.getElementById("titPrecipCagNum")?.value) || 0.05);
    const vx = Math.max(5, Math.min(100, parseFloat(document.getElementById("titPrecipVxNum")?.value) || 25));
    const showDeriv = Boolean(document.getElementById("titPrecipShowDeriv")?.checked);

    const h = PRECIP_HALIDES[halideKey] || PRECIP_HALIDES.cl;
    const vEq = (cx * vx) / cag;
    const halfInfo = (method !== "volhard" && halideKey === "mix_icl") ? { v: vEq * 0.5, label: "I⁻ Break" } : null;
    const bounds = syncTitVolBounds(vEq, halfInfo);
    const maxV = bounds.maxV;
    const v = bounds.v;

    const curPAg = computePrecipPAg(method, halideKey, cx, vx, cag, v);
    const eqPAg = computePrecipPAg(method, halideKey, cx, vx, cag, vEq);
    const agMohr = Math.sqrt(KSP_AG2CRO4 / (indMm * 1e-3));
    const mohrPAg = -Math.log10(agMohr);

    const p0 = computePrecipPAg(method, halideKey, cx, vx, cag, 0);
    const pEnd = computePrecipPAg(method, halideKey, cx, vx, cag, maxV);
    const minY = Math.max(0, Math.floor(Math.min(p0, pEnd) - 0.5));
    const maxY = Math.min(18, Math.ceil(Math.max(p0, pEnd) + 0.5));

    const style = getPrecipFlaskStyle(method, halideKey, curPAg, v, vEq, mohrPAg);
    const nextTitle = method === "volhard" ? "KSCN BURETTE" : "AgNO₃ BURETTE";
    const titleEl = document.getElementById("labVisualTitle");
    if (titleEl && titleEl.textContent !== nextTitle) titleEl.textContent = nextTitle;
    renderBuretteGraphic(v, curPAg, {
      titrantColor: "rgba(56, 189, 248, 0.42)",
      titrantStroke: "rgba(14, 165, 233, 0.88)",
      dropColor: "#38bdf8",
      flaskColor: style.flaskColor,
      precipLevel: style.precipLevel,
      precipColor: style.precipColor,
      readoutText: "pAg " + curPAg.toFixed(2)
    }, Boolean(vlabState.titTimer));

    const condState = (method === "mohr" && ph < 6.5) ? "mohr_acid"
      : (method === "mohr" && ph > 10.5) ? "mohr_base"
      : (method === "volhard" && ph > 3.5) ? "volhard_ph"
      : (method === "volhard" && halideKey === "cl") ? "volhard_cl"
      : "ok";
    const labsVisible = document.getElementById("view-labs")?.classList.contains("active");
    if (vlabState.lastTitCheck && labsVisible) {
      const prev = vlabState.lastTitCheck;
      if (prev.sub === "precip" && (prev.method !== method || prev.halideKey !== halideKey || prev.condState !== condState)) {
        const msg = condState === "mohr_acid" ? "Mohr: pH < 6.5 protonates CrO₄²⁻ ⚠"
          : condState === "mohr_base" ? "Mohr: pH > 10.5 precipitates Ag₂O ⚠"
          : condState === "volhard_ph" ? "Volhard: Acidify (< pH 3.5) for Fe³⁺ ⚠"
          : condState === "volhard_cl" ? "Volhard + Cl⁻: Filter AgCl first ⚠"
          : (method.toUpperCase() + " (" + h.name + "): Optimal Conditions ✓");
        showPhotonToast(msg, condState !== "ok");
      }
    }
    vlabState.lastTitCheck = { sub: "precip", method: method, halideKey: halideKey, condState: condState };

    let stageLabel = "Precipitating " + (method === "volhard" ? "AgSCN" : h.solid);
    let stageCls = "warn";
    if (vEq > 50) { stageLabel = "Vₑq > 50 mL (Refill Burette)"; stageCls = "bad"; }
    else if (condState === "mohr_acid") { stageLabel = "pH < 6.5 (CrO₄²⁻ Protonated)"; stageCls = "bad"; }
    else if (condState === "mohr_base") { stageLabel = "pH > 10.5 (Ag₂O Forms)"; stageCls = "bad"; }
    else if (condState === "volhard_ph") { stageLabel = "Acidify (< pH 3.5 for Fe³⁺)"; stageCls = "warn"; }
    else if (condState === "volhard_cl") { stageLabel = "Filter AgCl Before Back-Titration"; stageCls = "warn"; }
    else if (Math.abs(v - vEq) <= Math.max(0.15, vEq * 0.01)) { stageLabel = "At Equivalence ✓"; stageCls = "ok"; }
    else if (method === "mohr" && curPAg <= mohrPAg) { stageLabel = "Brick-Red Ag₂CrO₄ Endpoint"; stageCls = "ok"; }
    else if (method !== "mohr" && v > vEq) { stageLabel = method === "volhard" ? "Blood-Red [Fe(SCN)]²⁺" : "Pink Dye Adsorbed"; stageCls = "ok"; }

    const eqBadge = '<span class="lab-status-pill ' + stageCls + '"><span>' + stageLabel + "</span></span>";
    setTitReadoutCached(
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Argentometry</span>' + eqBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Current pAg</div><div class="res-metric-val">' + curPAg.toFixed(2) + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Equivalence Vol.</div><div class="res-metric-val">' + vEq.toFixed(1) + " mL</div></div>" +
      "</div>"
    );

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
        syncPrecipMethodUi();
        document.getElementById("titPrecipPh").value = "7.0";
        document.getElementById("titPrecipPhNum").value = "7.0";
        renderActiveVLab();
      }
    );

    setTitConceptCached(
      "precip:" + (method === "volhard" ? "v" : "d"),
      "Precipitation Equilibria (K<sub>sp</sub>) &amp; Argentometry",
      method === "volhard"
        ? "Volhard back-titrates excess Ag⁺ with KSCN until Fe³⁺ forms blood-red [Fe(SCN)]²⁺; because SCN⁻ binds Ag⁺ tightly, pAg rises steeply across equivalence."
        : "Direct AgNO₃ addition drops pAg = −log₁₀[Ag⁺] sharply at equivalence. In Mohr, the shaded band marks the exact pAg where brick-red Ag₂CrO₄ begins precipitating."
    );

    const bands = method === "mohr"
      ? [{ min: Math.max(minY, mohrPAg - 0.15), max: Math.min(maxY, mohrPAg + 0.15), fill: "rgba(185, 28, 28, 0.14)" }]
      : [];
    const eqMarks = (method !== "volhard" && halideKey === "mix_icl")
      ? [{ v: vEq * 0.5, y: computePrecipPAg(method, halideKey, cx, vx, cag, vEq * 0.5), secondary: true }, { v: vEq, y: eqPAg }]
      : [{ v: vEq, y: eqPAg }];

    const cacheKey = ["precip", method, halideKey, cx, vx, cag, maxV, showDeriv ? 1 : 0].join("|");
    drawTitrationPlot(ctx, W, H, textColor, gridColor, {
      cacheKey: cacheKey,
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

    const linkBtn = document.getElementById("titToBufferBtn");
    if (linkBtn) linkBtn.style.display = "none";
  }

  const KMNO4_ANALYTES = {
    fe2:     { name: "Fe²⁺",    n: 1, e0: 0.771, e0Mask: 0.680, phSlope: 0,       defCa: 0.050, defCt: 0.010, eqText: "5 Fe²⁺ + MnO₄⁻ + 8 H⁺ → 5 Fe³⁺ + Mn²⁺ + 4 H₂O" },
    oxalate: { name: "H₂C₂O₄", n: 2, e0: -0.49, e0Mask: -0.49, phSlope: -0.0592, defCa: 0.025, defCt: 0.010, eqText: "5 H₂C₂O₄ + 2 MnO₄⁻ + 6 H⁺ → 10 CO₂↑ + 2 Mn²⁺ + 8 H₂O" },
    h2o2:    { name: "H₂O₂",    n: 2, e0: 0.695, e0Mask: 0.695, phSlope: -0.0592, defCa: 0.025, defCt: 0.010, eqText: "5 H₂O₂ + 2 MnO₄⁻ + 6 H⁺ → 5 O₂↑ + 2 Mn²⁺ + 8 H₂O" }
  };

  const IODO_ANALYTES = {
    i3:  { name: "I₃⁻",  nEq: 2, iCons: 0.0, genI3: 1.0, defCa: 0.010, defCt: 0.020, precip: false, genEq: "I₃⁻ (direct) + 2 S₂O₃²⁻ ⇌ 3 I⁻ + S₄O₆²⁻" },
    cu2: { name: "Cu²⁺", nEq: 1, iCons: 2.5, genI3: 0.5, defCa: 0.020, defCt: 0.020, precip: true,  genEq: "2 Cu²⁺ + 5 I⁻ → 2 CuI(s) + I₃⁻" },
    io3: { name: "IO₃⁻", nEq: 6, iCons: 8.0, genI3: 3.0, defCa: 0.004, defCt: 0.024, precip: false, genEq: "IO₃⁻ + 8 I⁻ + 6 H⁺ → 3 I₃⁻ + 3 H₂O" },
    clo: { name: "ClO⁻", nEq: 2, iCons: 3.0, genI3: 1.0, defCa: 0.010, defCt: 0.020, precip: false, genEq: "ClO⁻ + 3 I⁻ + 2 H⁺ → I₃⁻ + Cl⁻ + H₂O" }
  };

  // Smooth exact Nernst electron-balance solver (includes real dilution va + v, open-beaker O2 / CO2, and excess [I-]³)
  function computeRedoxPotential(mode, analyteKey, ph, useH3po4, ca, va, ct, v, opts) {
    const o = opts || {};
    const vSafe = Math.max(0, v);
    const vTot = Math.max(1e-9, va + vSafe);
    const cA = (ca * va) / vTot;
    const cT = (ct * vSafe) / vTot;
    const N = 0.05916;

    if (mode === "kmno4") {
      const a = KMNO4_ANALYTES[analyteKey] || KMNO4_ANALYTES.fe2;
      const e0A = (analyteKey === "fe2" && useH3po4) ? a.e0Mask : (a.e0 + a.phSlope * ph);
      const e0Mn = 1.507 - 0.09466 * ph;

      const fOxAnalyte = function(E) {
        if (analyteKey === "fe2") {
          return logistic10((a.n * (E - e0A)) / N);
        }
        if (analyteKey === "h2o2") {
          // O2(g, 0.21 atm) + 2 H+ + 2 e- <=> H2O2
          const expArg = Math.max(-30, Math.min(30, (-2 * (E - e0A)) / N));
          const h2o2Eq = 0.21 * Math.pow(10, expArg);
          return Math.max(0, Math.min(1, 1 - h2o2Eq / Math.max(1e-9, cA)));
        }
        // Oxalate: 2 CO2(aq) + 2 H+ + 2 e- <=> H2C2O4 (open beaker CO2 capped at Henry sat. 0.034 M)
        const logK = (2 * (E - e0A)) / N;
        if (logK > 24) return 1;
        if (logK < -24) return 0;
        const K = Math.pow(10, logK);
        const co2Sat = 0.034;
        const disc = Math.sqrt(K * K + 16 * cA * K);
        const fUnsat = (2 * K) / (K + disc);
        if (2 * cA * fUnsat <= co2Sat) return fUnsat;
        return Math.max(0, Math.min(1, 1 - (co2Sat * co2Sat) / Math.max(1e-18, K * cA)));
      };

      if (vSafe <= 1e-9) {
        if (analyteKey === "h2o2") return e0A + (N / 2) * Math.log10(0.21 / Math.max(1e-9, cA));
        if (analyteKey === "oxalate") {
          const co2Trace = Math.min(0.034, Math.max(1e-5, 2 * cA * 1e-4));
          return e0A + (N / 2) * Math.log10((co2Trace * co2Trace) / Math.max(1e-9, cA));
        }
        return e0A + (N / a.n) * Math.log10(1e-5);
      }

      let lo = -1.2, hi = 2.2;
      for (let i = 0; i < 48; i++) {
        const mid = 0.5 * (lo + hi);
        const fOxT = logistic10((5 * (mid - e0Mn)) / N);
        const g = a.n * cA * fOxAnalyte(mid) - 5 * cT * (1 - fOxT);
        if (g > 0) hi = mid; else lo = mid;
      }
      return 0.5 * (lo + hi);
    }

    // Iodometry: I3- + 2 S2O3 2- <=> 3 I- + S4O6 2- (includes diluted excess [I-]³)
    const a = IODO_ANALYTES[analyteKey] || IODO_ANALYTES.i3;
    const cKi = Math.max(0.01, typeof o.cKi === "number" ? o.cKi : 0.10);
    const starch = o.starch || "auto";
    const trapFactor = starch === "early" ? 0.96 : 1.0;

    const molI3Init = a.genI3 * ca * va * trapFactor;
    const molIInit = Math.max(1e-6 * va, cKi * va - a.iCons * ca * va);
    const cI3Tot = molI3Init / vTot;
    const e0I = 0.536;
    const e0T = 0.080;

    if (vSafe <= 1e-9) {
      const iFree0 = Math.max(1e-4, molIInit / vTot);
      return e0I + (N / 2) * Math.log10(Math.max(1e-9, cI3Tot) / Math.pow(iFree0, 3));
    }

    let lo = -0.35, hi = 1.05;
    for (let i = 0; i < 46; i++) {
      const mid = 0.5 * (lo + hi);
      // Estimate free [I-] with current reduction extent using initial+released iodide
      const fRedApprox = Math.max(0, Math.min(1, cT / Math.max(1e-9, 2 * cI3Tot)));
      const iFree = Math.max(1e-4, (molIInit + 3 * molI3Init * fRedApprox) / vTot);
      const e0IPart = e0I - (N / 2) * Math.log10(Math.pow(iFree, 3) / Math.max(1e-9, cI3Tot));
      const fOxI = logistic10((2 * (mid - e0IPart)) / N);
      const fOxT = logistic10((2 * (mid - e0T)) / N);
      // Electron balance: mol e- accepted by I3- = mol e- donated by S2O3 2-
      const g = 2 * cI3Tot * (1 - fOxI) - cT * fOxT;
      if (g > 0) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function renderRedoxTitrationLab(ctx, W, H, textColor, gridColor) {
    syncRedoxMethodUi();
    const mode = document.getElementById("titRedoxMode")?.value || "kmno4";
    const va = Math.max(5, Math.min(100, parseFloat(document.getElementById("titRedoxVaNum")?.value) || 25));
    const showDeriv = Boolean(document.getElementById("titRedoxShowDeriv")?.checked);

    let analyteKey, ca, ct, vEq, vEqApp, minY, maxY, yStep, ph = 0.5, useH3po4 = false, starch = "auto", cKi = 0.10;
    let buretteOpts, stageLabel, stageCls = "warn", eqTop, eqExtra, xLbl, legendNote = "", bands = [], eqMarks = [], warnState = "ok";

    if (mode === "kmno4") {
      analyteKey = document.getElementById("titRedoxKmno4Analyte")?.value || "fe2";
      ph = Math.max(0.0, Math.min(3.0, parseFloat(document.getElementById("titRedoxPhNum")?.value) || 0.5));
      useH3po4 = analyteKey === "fe2" && Boolean(document.getElementById("titRedoxH3po4")?.checked);
      ca = Math.max(0.005, parseFloat(document.getElementById("titRedoxCaNum")?.value) || 0.05);
      ct = Math.max(0.002, parseFloat(document.getElementById("titRedoxCtNum")?.value) || 0.01);
      const a = KMNO4_ANALYTES[analyteKey] || KMNO4_ANALYTES.fe2;
      vEq = (a.n * ca * va) / (5 * ct);
      vEqApp = vEq;
      const bounds = syncTitVolBounds(vEq, null);
      const v = bounds.v;

      minY = analyteKey === "oxalate" ? -0.8 : 0.0;
      maxY = 1.8;
      yStep = analyteKey === "oxalate" ? 0.4 : 0.3;

      const curE = computeRedoxPotential("kmno4", analyteKey, ph, useH3po4, ca, va, ct, v);
      const eqE = computeRedoxPotential("kmno4", analyteKey, ph, useH3po4, ca, va, ct, vEq);
      const e0A = (analyteKey === "fe2" && useH3po4) ? a.e0Mask : (a.e0 + a.phSlope * ph);
      const e0Mn = 1.507 - 0.09466 * ph;
      const f = v / Math.max(1e-6, vEq);

      let flaskCol = "rgba(226, 232, 240, 0.38)";
      if (f >= 1.02) flaskCol = "rgba(168, 85, 247, 0.72)";
      else if (f >= 0.992) flaskCol = "rgba(232, 121, 249, 0.52)";
      else if (analyteKey === "fe2" && !useH3po4) {
        flaskCol = f < 0.5 ? "rgba(187, 247, 208, 0.45)" : "rgba(254, 240, 138, 0.45)";
      }

      buretteOpts = {
        titrantColor: "rgba(147, 51, 234, 0.84)",
        titrantStroke: "#6b21a8",
        dropColor: "#a855f7",
        flaskColor: flaskCol,
        readoutText: "E " + (curE >= 0 ? "+" : "") + curE.toFixed(2) + " V"
      };
      warnState = analyteKey === "oxalate" ? "ox_heat" : (useH3po4 ? "h3po4" : "ok");
      if (vEq > 50) { stageLabel = "Vₑq > 50 mL (Refill Burette)"; stageCls = "bad"; }
      else if (analyteKey === "oxalate") { stageLabel = "Heat 60 °C (Slow Start)"; stageCls = "warn"; }
      else if (Math.abs(v - vEq) <= Math.max(0.15, vEq * 0.01)) { stageLabel = "Faint Pink Endpoint ✓"; stageCls = "ok"; }
      else if (f > 1.01) { stageLabel = "Excess KMnO₄ (Purple)"; stageCls = "warn"; }
      else stageLabel = "Pre-Equivalence";

      eqTop = "<strong>" + a.eqText + "</strong>";
      eqExtra = "E°′<sub>" + a.name + "</sub> = " + (e0A >= 0 ? "+" : "") + e0A.toFixed(2) + " V • E°′<sub>Mn</sub> = +" + e0Mn.toFixed(2) + " V • E<sub>eq</sub> = +" + eqE.toFixed(2) + " V • Vₐ = " + va.toFixed(0) + " mL";
      xLbl = "Added KMnO₄ Titrant (mL)";
      legendNote = "Self-indicating (pink at Vₑq)";
      bands = [{ min: eqE - 0.06, max: eqE + 0.06, fill: "rgba(217, 70, 239, 0.12)" }];
      eqMarks = [{ v: vEq, y: eqE }];
      var curVFinal = v, curEFinal = curE, maxVFinal = bounds.maxV;
    } else {
      analyteKey = document.getElementById("titRedoxIodoAnalyte")?.value || "i3";
      starch = document.getElementById("titRedoxStarch")?.value || "auto";
      cKi = Math.max(0.02, Math.min(1.0, parseFloat(document.getElementById("titRedoxKiNum")?.value) || 0.10));
      ca = Math.max(0.001, parseFloat(document.getElementById("titRedoxIodoCaNum")?.value) || 0.01);
      ct = Math.max(0.005, parseFloat(document.getElementById("titRedoxIodoCtNum")?.value) || 0.02);
      const a = IODO_ANALYTES[analyteKey] || IODO_ANALYTES.i3;
      vEq = (a.nEq * ca * va) / ct;
      vEqApp = starch === "early" ? vEq * 0.96 : vEq;
      const bounds = syncTitVolBounds(vEq, null);
      const v = bounds.v;

      minY = 0.0;
      maxY = 0.8;
      yStep = 0.2;

      const curE = computeRedoxPotential("iodo", analyteKey, 0, false, ca, va, ct, v, { cKi: cKi, starch: starch });
      const eqE = computeRedoxPotential("iodo", analyteKey, 0, false, ca, va, ct, vEqApp, { cKi: cKi, starch: starch });
      const iFree0 = Math.max(1e-4, cKi - a.iCons * ca);
      const lowKi = cKi <= a.iCons * ca * 1.15;
      const f = v / Math.max(1e-6, vEqApp);

      let flaskCol = "rgba(146, 64, 14, 0.84)";
      if (f >= 0.995) {
        flaskCol = starch === "early" && v < vEq * 1.05 ? "rgba(99, 102, 241, 0.28)" : "rgba(226, 232, 240, 0.38)";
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
      warnState = lowKi ? "low_ki" : (starch === "early" ? "early_starch" : (starch === "none" ? "no_starch" : "ok"));
      if (vEq > 50) { stageLabel = "Vₑq > 50 mL (Refill Burette)"; stageCls = "bad"; }
      else if (lowKi) { stageLabel = "Low [I⁻] — Add Excess KI"; stageCls = "bad"; }
      else if (starch === "early") { stageLabel = "Starch Early (−4% Trapping Error)"; stageCls = "bad"; }
      else if (starch === "none" && f >= 0.90 && f < 1.0) { stageLabel = "Add Starch (Faint Yellow)"; stageCls = "warn"; }
      else if (Math.abs(v - vEqApp) <= Math.max(0.15, vEq * 0.01)) { stageLabel = "Blue → Colorless ✓"; stageCls = "ok"; }
      else if (f >= 0.90 && f < 1.0) { stageLabel = "Blue–Black Complex Active"; stageCls = "ok"; }
      else if (f > 1.0) { stageLabel = "Excess S₂O₃²⁻ (Colorless)"; stageCls = "ok"; }
      else stageLabel = "Excess I₃⁻ (Amber–Brown)";

      eqTop = "<strong>" + a.genEq + "</strong>";
      eqExtra = "E = 0.536 + 0.0296·log₁₀([I₃⁻]/[I⁻]³) • Free [I⁻]₀ = " + iFree0.toFixed(3) + " M • E<sub>eq</sub> = +" + eqE.toFixed(2) + " V • Vₐ = " + va.toFixed(0) + " mL";
      xLbl = "Added Na₂S₂O₃ Titrant (mL)";
      legendNote = starch === "auto" ? "Starch added ~90% Vₑq" : (starch === "early" ? "⚠ −4% trapped (Vₑq,app)" : "No starch");
      eqMarks = starch === "early"
        ? [{ v: vEq, y: computeRedoxPotential("iodo", analyteKey, 0, false, ca, va, ct, vEq, { cKi: cKi, starch: "auto" }), secondary: true }, { v: vEqApp, y: eqE }]
        : [{ v: vEq, y: eqE }];
      var curVFinal = v, curEFinal = curE, maxVFinal = bounds.maxV;
    }

    const labsVisible = document.getElementById("view-labs")?.classList.contains("active");
    if (vlabState.lastTitCheck && labsVisible) {
      const prev = vlabState.lastTitCheck;
      if (prev.sub === "redox" && (prev.mode !== mode || prev.analyteKey !== analyteKey || prev.warnState !== warnState)) {
        const msg = warnState === "low_ki" ? "Low [KI]: Excess I⁻ required to dissolve I₂ ⚠"
          : warnState === "early_starch" ? "Early starch traps ~4% I₃⁻ — shifts endpoint low ⚠"
          : warnState === "ox_heat" ? "Oxalate: Heat to 60 °C (autocatalytic Mn²⁺)"
          : warnState === "h3po4" ? "H₃PO₄ added: Fe³⁺ masked & break widened ✓"
          : (mode === "kmno4" ? "KMnO₄: Self-indicating violet titrant ✓" : "Starch timing set to 90% Vₑq ✓");
        showPhotonToast(msg, warnState === "low_ki" || warnState === "early_starch");
      }
    }
    vlabState.lastTitCheck = { sub: "redox", mode: mode, analyteKey: analyteKey, warnState: warnState };

    const nextTitle = mode === "kmno4" ? "KMnO₄ BURETTE" : "Na₂S₂O₃ BURETTE";
    const titleEl = document.getElementById("labVisualTitle");
    if (titleEl && titleEl.textContent !== nextTitle) titleEl.textContent = nextTitle;
    renderBuretteGraphic(curVFinal, curEFinal, buretteOpts, Boolean(vlabState.titTimer));

    const eqBadge = '<span class="lab-status-pill ' + stageCls + '"><span>' + stageLabel + "</span></span>";
    setTitReadoutCached(
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Redox Potential</span>' + eqBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Cell Potential E</div><div class="res-metric-val">' + (curEFinal >= 0 ? "+" : "") + curEFinal.toFixed(3) + " V</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">' + (starch === "early" && mode === "iodo" ? "True / App. Vₑq" : "Equivalence Vol.") + '</div><div class="res-metric-val">' + (starch === "early" && mode === "iodo" ? (vEq.toFixed(1) + " / " + vEqApp.toFixed(1)) : vEq.toFixed(1)) + " mL</div></div>" +
      "</div>"
    );

    setLabDynamicEq("<span>" + eqTop + '</span><span class="mono">' + eqExtra + "</span>");

    setLabChallenge(
      mode === "kmno4"
        ? "Toggle <strong>Add H₃PO₄</strong> on <strong>Fe²⁺</strong> (pin first!) to see how complexing Fe³⁺ removes yellow color and shifts E°′ lower, widening the equivalence break."
        : "Switch <strong>Starch Timing</strong> to <strong>Added at V = 0</strong> (or scrub <strong>Excess [KI]</strong> from 0.05 to 0.50 M) to see real trapping error and [I⁻]³ plateau shifting.",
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

    setTitConceptCached(
      "redox:" + mode,
      mode === "kmno4"
        ? "Permanganometry: Self-Indicating Redox &amp; Acid Dependence"
        : "Iodometry: Starch–Triiodide Complex &amp; [I⁻]³ Potential Shift",
      mode === "kmno4"
        ? "Exact Nernst electron balance includes dilution (Vₐ + V), open-beaker O₂/CO₂ terms, and MnO₄⁻ pH dependence (−0.095·pH). Adding H₃PO₄ lowers Fe³⁺/Fe²⁺ potential and clears yellow Fe³⁺."
        : "Higher excess [I⁻] lowers the I₃⁻/I⁻ plateau via the [I⁻]³ Nernst term. Adding starch too early traps ~4% of I₃⁻ inside amylose, shifting the apparent endpoint low with a faint trailing blue hue."
    );

    const cacheKey = ["redox", mode, analyteKey, ph, useH3po4 ? 1 : 0, cKi, starch, ca, va, ct, maxVFinal, showDeriv ? 1 : 0].join("|");
    drawTitrationPlot(ctx, W, H, textColor, gridColor, {
      cacheKey: cacheKey,
      minY: minY, maxY: maxY, yStep: yStep, maxV: maxVFinal,
      curV: curVFinal, curY: curEFinal,
      evalAt: function(vol) { return computeRedoxPotential(mode, analyteKey, ph, useH3po4, ca, va, ct, vol, { cKi: cKi, starch: starch }); },
      bands: bands,
      eqMarks: eqMarks,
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

    const linkBtn = document.getElementById("titToBufferBtn");
    if (linkBtn) {
      linkBtn.style.display = "inline-flex";
      linkBtn.disabled = false;
      const sp = linkBtn.querySelector("span");
      if (sp) sp.textContent = mode === "iodo" ? "Water Quality (Winkler DO)" : "Electrochemistry (Nernst)";
      linkBtn.title = mode === "iodo" ? "Open LabAssist Winkler DO Calculator" : "Open Electrochemistry Nernst Lab";
    }
  }
