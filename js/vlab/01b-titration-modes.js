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

    const eqBadge = '<span class="lab-status-pill ' + stageCls + '">' + stageLabel + "</span>";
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
