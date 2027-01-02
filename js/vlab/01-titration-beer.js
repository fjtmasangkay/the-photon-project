"use strict";

  function setTitReadoutCached(htmlStr) {
    if (vlabState._lastTitReadoutHtml === htmlStr) return;
    vlabState._lastTitReadoutHtml = htmlStr;
    const el = document.getElementById("titReadout");
    if (el) el.innerHTML = htmlStr;
  }

  function setTitConceptCached(key, titleHtml, textHtml) {
    if (vlabState._lastTitConceptKey === key) return;
    vlabState._lastTitConceptKey = key;
    const tEl = document.getElementById("labConceptTitle");
    const bEl = document.getElementById("labConceptText");
    if (tEl) tEl.innerHTML = titleHtml;
    if (bEl) bEl.innerHTML = textHtml;
  }

  function getCachedTitrationSamples(cacheKey, maxV, showDeriv, evalAt) {
    const c = vlabState._titCache;
    if (c && c.key === cacheKey) return c;

    const nSamples = 240;
    const dv = maxV / nSamples;
    const vs = new Array(nSamples + 1);
    const ys = new Array(nSamples + 1);
    const ghostPts = new Array(nSamples + 1);

    for (let i = 0; i <= nSamples; i++) {
      const vc = i * dv;
      const yv = evalAt(vc);
      vs[i] = vc;
      ys[i] = yv;
      ghostPts[i] = { x: vc, y: yv };
    }

    let derivs = null;
    let maxD = 0.5;
    if (showDeriv) {
      derivs = new Array(nSamples + 1);
      for (let i = 0; i <= nSamples; i++) {
        let d;
        if (i === 0) d = Math.abs(ys[1] - ys[0]) / dv;
        else if (i === nSamples) d = Math.abs(ys[nSamples] - ys[nSamples - 1]) / dv;
        else d = Math.abs(ys[i + 1] - ys[i - 1]) / (2 * dv);
        derivs[i] = d;
        if (d > maxD) maxD = d;
      }
    }

    const entry = { key: cacheKey, maxV: maxV, dv: dv, n: nSamples, vs: vs, ys: ys, derivs: derivs, maxD: maxD, ghostPts: ghostPts };
    vlabState._titCache = entry;
    return entry;
  }

  function sampleCachedCurveAt(cache, hv) {
    const f = Math.max(0, Math.min(cache.n, hv / cache.dv));
    const i0 = Math.min(cache.n - 1, Math.floor(f));
    const t = f - i0;
    const y = cache.ys[i0] + (cache.ys[i0 + 1] - cache.ys[i0]) * t;
    let d = 0;
    if (cache.derivs) {
      d = cache.derivs[i0] + (cache.derivs[i0 + 1] - cache.derivs[i0]) * t;
    } else {
      d = Math.abs(cache.ys[i0 + 1] - cache.ys[i0]) / cache.dv;
    }
    return { y: y, d: d };
  }

  function drawTitrationPlot(ctx, W, H, textColor, gridColor, cfg) {
    const dark = Boolean(ptState.darkMode);
    const pal = dark
      ? { curve: "#f87171", deriv: "#60a5fa", eq: "#fbbf24", cur: "#4ade80", secEq: "#cbd5e1" }
      : { curve: "#7b1113", deriv: "#2563eb", eq: "#d97706", cur: "#1b5e20", secEq: "#64748b" };

    const isNarrow = W < 400;
    const padL = isNarrow ? 44 : 52;
    const padR = cfg.showDeriv ? (isNarrow ? 44 : 50) : (isNarrow ? 16 : 24);
    const padT = 30, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const minY = cfg.minY, maxY = cfg.maxY, maxV = cfg.maxV;
    const toX = function(v) { return padL + (v / maxV) * plotW; };
    const toY = function(yVal) { return padT + plotH - ((Math.max(minY, Math.min(maxY, yVal)) - minY) / (maxY - minY)) * plotH; };

    const cache = getCachedTitrationSamples(cfg.cacheKey, maxV, cfg.showDeriv, cfg.evalAt);

    // Optional shaded horizontal bands
    (cfg.bands || []).forEach(function(b) {
      const yTop = toY(Math.min(maxY, b.max));
      const yBot = toY(Math.max(minY, b.min));
      if (yBot > yTop) {
        ctx.fillStyle = b.fill;
        ctx.fillRect(padL, yTop, plotW, yBot - yTop);
      }
    });

    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillStyle = textColor;
    ctx.textAlign = "right";
    const yStep = cfg.yStep || 2;
    for (let yv = minY; yv <= maxY + 1e-6; yv += yStep) {
      const y = toY(yv);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
      ctx.fillText(Math.abs(yStep) < 1 ? yv.toFixed(1) : yv.toFixed(0), padL - 7, y + 3.5);
    }
    ctx.textAlign = "center";
    const vStep = maxV > 200 ? 50 : (maxV > 80 ? 20 : 10);
    for (let v = 0; v <= maxV; v += vStep) {
      const x = toX(v);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(String(v), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, cfg.xLabel, cfg.yLabel, textColor);

    // Equivalence vertical markers (primary & secondary)
    (cfg.eqMarks || []).forEach(function(em) {
      if (em.v <= maxV) {
        const col = em.secondary ? pal.secEq : (em.color || pal.eq);
        const eqX = toX(em.v), eqY = toY(em.y);
        ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = col;
        ctx.beginPath(); ctx.moveTo(eqX, padT); ctx.lineTo(eqX, padT + plotH); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(eqX, eqY, em.secondary ? 4 : 5, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Cached single-pass derivative curve
    if (cfg.showDeriv && cache.derivs) {
      ctx.strokeStyle = pal.deriv;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i <= cache.n; i++) {
        const x = toX(cache.vs[i]);
        const y = padT + plotH - (cache.derivs[i] / cache.maxD) * (plotH * 0.85);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, 0, cache.maxD / 0.85, cfg.derivLabel || "ΔY/ΔV", pal.deriv, 4);
    }

    drawLabGhostCurve(ctx, toX, toY);

    ctx.strokeStyle = pal.curve;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= cache.n; i++) {
      const x = toX(cache.vs[i]);
      const y = toY(cache.ys[i]);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    vlabState.ghostCandidate = { lab: "titration", label: cfg.ghostLabel || "Baseline Curve", points: cache.ghostPts };

    const curX = toX(Math.min(maxV, cfg.curV)), curY = toY(cfg.curY);
    ctx.fillStyle = pal.cur;
    ctx.beginPath(); ctx.arc(curX, curY, 6, 0, Math.PI * 2); ctx.fill();

    // Dynamic measured legend (zero overlap across all labels/widths)
    const titLeg = [{ color: pal.curve, text: "— " + cfg.seriesLabel }];
    if (cfg.showDeriv) {
      titLeg.push({ color: pal.deriv, text: "— " + (cfg.derivLabel || "ΔY/ΔV") });
      titLeg.push({ color: pal.eq, text: "● Veq" });
    } else if (cfg.legendNote) {
      titLeg.push({ color: textColor, text: cfg.legendNote });
    }
    drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, titLeg);
    
    // O(1) hover interpolation directly from cached array
    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const hv = Math.max(0, Math.min(maxV, ((px - padL) / plotW) * maxV));
      const samp = sampleCachedCurveAt(cache, hv);
      const lines = cfg.hoverLines ? cfg.hoverLines(hv, samp.y, samp.d) : ["V = " + hv.toFixed(1) + " mL", cfg.seriesLabel + " = " + samp.y.toFixed(2)];
      return { x: toX(hv), y: toY(samp.y), dotColor: pal.curve, padL: padL, padR: padR, padT: padT, padB: padB, lines: lines };
    };
    vlabState.clickSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
      const hv = Math.max(0, Math.min(maxV, ((px - padL) / plotW) * maxV));
      document.getElementById("titVol").value = hv.toFixed(1);
      document.getElementById("titVolNum").value = hv.toFixed(1);
      renderActiveVLab();
    };
  }

  function renderTitrationLab(ctx, W, H, textColor, gridColor) {
    const titSub = vlabState.titSub || "acidbase";
    if (titSub === "complex" && typeof renderComplexTitrationLab === "function") {
      renderComplexTitrationLab(ctx, W, H, textColor, gridColor);
      return;
    }
    if (titSub === "precip" && typeof renderPrecipTitrationLab === "function") {
      renderPrecipTitrationLab(ctx, W, H, textColor, gridColor);
      return;
    }
    if (titSub === "redox" && typeof renderRedoxTitrationLab === "function") {
      renderRedoxTitrationLab(ctx, W, H, textColor, gridColor);
      return;
    }

    const acidType = document.getElementById("titAcidType").value;
    const indicator = document.getElementById("titIndicator").value;
    const ca = parseFloat(document.getElementById("titCaNum").value) || 0.1;
    const cb = parseFloat(document.getElementById("titCbNum").value) || 0.1;
    const va = Math.max(5, Math.min(100, parseFloat(document.getElementById("titVaNum")?.value) || 25.0));
    const showDeriv = Boolean(document.getElementById("titShowDeriv")?.checked);

    const vEq = (ca * va) / cb;
    const bounds = syncTitVolBounds(vEq);
    const maxV = bounds.maxV;
    const vb = bounds.v;

    const curPH = computeTitrationPH(acidType, ca, va, cb, vb);
    const eqPH = computeTitrationPH(acidType, ca, va, cb, vEq);

    const titleEl = document.getElementById("labVisualTitle");
    if (titleEl && titleEl.textContent !== "BURETTE") titleEl.textContent = "BURETTE";
    renderBuretteGraphic(vb, curPH, indicator, Boolean(vlabState.titTimer));

    const indBands = {
      phenolphthalein: { min: 8.2, max: 10.0, fill: "rgba(236, 72, 153, 0.12)", name: "Phenolphthalein" },
      bromothymol:     { min: 6.0, max: 7.6,  fill: "rgba(34, 197, 94, 0.12)",  name: "Bromothymol Blue" },
      methylorange:    { min: 3.1, max: 4.4,  fill: "rgba(249, 115, 22, 0.12)", name: "Methyl Orange" }
    };
    const band = indBands[indicator] || indBands.phenolphthalein;
    const dvJump = Math.max(0.05, Math.min(0.5, vEq * 0.02));
    const phJumpLo = computeTitrationPH(acidType, ca, va, cb, Math.max(0, vEq - dvJump));
    const phJumpHi = computeTitrationPH(acidType, ca, va, cb, vEq + dvJump);
    const sharpEndpoint = band.min >= phJumpLo - 0.4 && band.max <= phJumpHi + 0.4;

    const labsVisible = document.getElementById("view-labs")?.classList.contains("active");
    if (vlabState.lastTitCheck && labsVisible) {
      const prev = vlabState.lastTitCheck;
      if (prev.sub === "acidbase" && (prev.acidType !== acidType || prev.indicator !== indicator || prev.sharpEndpoint !== sharpEndpoint)) {
        showPhotonToast(band.name + ": " + (sharpEndpoint ? "Sharp Endpoint ✓" : "Poor Fit ⚠"), !sharpEndpoint);
      }
    }
    vlabState.lastTitCheck = { sub: "acidbase", acidType: acidType, indicator: indicator, sharpEndpoint: sharpEndpoint };

    let stageLabel = "Pre-Equivalence";
    let stageCls = "warn";
    if (vEq > 50) {
      stageLabel = "Vₑq > 50 mL (Refill Burette)";
      stageCls = "bad";
    } else if (Math.abs(vb - vEq) <= Math.max(0.15, vEq * 0.01)) {
      stageLabel = "At Equivalence ✓";
      stageCls = "ok";
    } else if (curPH >= band.min && curPH <= band.max) {
      stageLabel = "Endpoint Color Change";
      stageCls = "ok";
    } else if (vb <= 0.001) {
      stageLabel = "Initial Analyte";
    } else if (vb < vEq) {
      if (acidType !== "strong" && Math.abs(vb - vEq / 2) <= Math.max(0.4, vEq * 0.05)) {
        stageLabel = "Half-Equivalence";
        stageCls = "ok";
      } else if (acidType !== "strong") {
        stageLabel = "Buffer Region";
      }
    } else {
      stageLabel = "Excess Base (Past Eq.)";
    }
    const epBadge = '<span class="lab-status-pill ' + stageCls + '"><span>' + stageLabel + "</span></span>";

    setTitReadoutCached(
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Titration Status</span>' + epBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Current pH</div><div class="res-metric-val">' + curPH.toFixed(2) + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Equiv. Vol.</div><div class="res-metric-val">' + vEq.toFixed(1) + " mL</div></div>" +
      "</div>"
    );

    const pkaMap = { acetic: 4.76, formic: 3.75, ammonium: 9.25 };
    const speciesEqMap = {
      acetic:   { eq: "CH<sub>3</sub>COOH + OH<sup>−</sup> ⇌ CH<sub>3</sub>COO<sup>−</sup> + H<sub>2</sub>O", ha: "[CH₃COOH]", a: "[CH₃COO⁻]" },
      formic:   { eq: "HCOOH + OH<sup>−</sup> ⇌ HCOO<sup>−</sup> + H<sub>2</sub>O", ha: "[HCOOH]", a: "[HCOO⁻]" },
      ammonium: { eq: "NH<sub>4</sub><sup>+</sup> + OH<sup>−</sup> ⇌ NH<sub>3</sub> + H<sub>2</sub>O", ha: "[NH₄⁺]", a: "[NH₃]" }
    };
    if (acidType === "strong") {
      const remPct = Math.max(0, ((ca * va - cb * vb) / (ca * va)) * 100);
      setLabDynamicEq(
        "<span><strong>Reaction:</strong> H<sub>3</sub>O<sup>+</sup> + OH<sup>−</sup> → 2 H<sub>2</sub>O</span>" +
        '<span class="mono">' + (vb < vEq ? (remPct.toFixed(0) + "% H⁺ left") : "Excess OH⁻") + " • Vₐ = " + va.toFixed(0) + " mL • pH " + eqPH.toFixed(2) + " at eq.</span>"
      );
    } else {
      const sp = speciesEqMap[acidType] || speciesEqMap.acetic;
      const fA = Math.min(1, Math.max(0, vb / vEq));
      const fHA = 1 - fA;
      setLabDynamicEq(
        "<span><strong>Buffer Eq.:</strong> " + sp.eq + " (pK<sub>a</sub> " + pkaMap[acidType].toFixed(2) + ")</span>" +
        '<span class="mono">' + sp.ha + " " + (fHA * 100).toFixed(0) + "% : " + sp.a + " " + (fA * 100).toFixed(0) + "% • Vₐ = " + va.toFixed(0) + " mL • pH " + eqPH.toFixed(2) + " at eq.</span>"
      );
    }

    setLabChallenge(
      "Compare <strong>Strong Acid (HCl)</strong> vs <strong>Ammonium (pK<sub>a</sub> 9.25)</strong>: pin one curve, switch analyte, and find which indicator gives a sharp endpoint for Ammonium.",
      "Load NH₄⁺ Challenge",
      function() {
        document.getElementById("titAcidType").value = "ammonium";
        document.getElementById("titIndicator").value = "phenolphthalein";
        renderActiveVLab();
      }
    );

    setTitConceptCached(
      "acidbase",
      "Acid-Base Equivalence &amp; Half-Equivalence",
      "At half-equivalence (V = ½ V<sub>eq</sub>), [HA] = [A⁻] and pH = pKₐ; weak-acid equivalence lies above pH 7 due to conjugate base hydrolysis."
    );

    const titBands = [{ min: band.min, max: band.max, fill: band.fill }];
    if (acidType !== "strong" && pkaMap[acidType]) {
      titBands.push({ min: pkaMap[acidType] - 1, max: pkaMap[acidType] + 1, fill: "rgba(59, 130, 246, 0.06)" });
    }
    const cacheKey = ["acidbase", acidType, ca, va, cb, maxV, showDeriv ? 1 : 0].join("|");
    drawTitrationPlot(ctx, W, H, textColor, gridColor, {
      cacheKey: cacheKey,
      minY: 0, maxY: 14, yStep: 2, maxV: maxV,
      curV: vb, curY: curPH,
      evalAt: function(v) { return computeTitrationPH(acidType, ca, va, cb, v); },
      bands: titBands,
      eqMarks: [{ v: vEq, y: eqPH }],
      showDeriv: showDeriv,
      derivLabel: "ΔpH/ΔV",
      xLabel: "Added NaOH Titrant (mL)",
      yLabel: "Solution pH",
      seriesLabel: "pH",
      ghostLabel: "Baseline pH Curve",
      legendNote: "Band: " + band.name,
      hoverLines: function(hv, hph, hd) {
        return ["V = " + hv.toFixed(1) + " mL", "pH = " + hph.toFixed(2)].concat(showDeriv ? ["ΔpH/ΔV = " + hd.toFixed(2)] : []);
      }
    });

    const tBufBtn = document.getElementById("titToBufferBtn");
    if (tBufBtn) {
      tBufBtn.style.display = "inline-flex";
      const isStrong = acidType === "strong";
      tBufBtn.disabled = isStrong;
      tBufBtn.title = isStrong ? "Select a weak acid (Acetic, Formic, or Ammonium) to prepare a buffer" : "Open Buffer Prep at this pH";
      const lblSpan = tBufBtn.querySelector("span");
      if (lblSpan) lblSpan.textContent = isStrong ? "Buffer Prep (Weak Acid Only)" : "Buffer at Current pH";
    }
  }
  
  function renderBeerLab(ctx, W, H, textColor, gridColor) {
    if (vlabState.specSub === "ftir_raman") {
      renderFtirRamanLab(ctx, W, H, textColor, gridColor);
      return;
    }
    const unit = document.getElementById("beerConcUnit").value;
    const unkAbs = parseFloat(document.getElementById("beerUnkAbsNum").value);
    const dilFactor = Math.max(1, parseFloat(document.getElementById("beerDilFactor").value) || 1);

    const pathLen = Math.max(0.1, parseFloat(document.getElementById("beerPathLen")?.value) || 1.0);
    renderCuvetteGraphic(isNaN(unkAbs) ? 0 : unkAbs, dilFactor);

    const rows = document.querySelectorAll("#beerCalTbody tr");
    const points = [];
    rows.forEach(function(tr, idx) {
      const cVal = parseFloat(tr.querySelector(".cal-c").value);
      const aVal = parseFloat(tr.querySelector(".cal-a").value);
      if (!isNaN(cVal) && !isNaN(aVal)) {
        points.push({ idx: idx + 1, c: cVal, a: aVal });
      }
    });

    const out = document.getElementById("beerReadout");
    if (points.length < 2) {
      out.classList.add("error");
      out.textContent = "Enter at least 2 valid standard calibration points.";
      setLabDynamicEq("");
      setLabChallenge("", "", null);
      return;
    }

    const n = points.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
    points.forEach(function(p) {
      sumX += p.c; sumY += p.a; sumXY += p.c * p.a; sumX2 += p.c * p.c; sumY2 += p.a * p.a;
    });

    const denom = n * sumX2 - sumX * sumX;
    if (Math.abs(denom) < 1e-12) {
      out.classList.add("error");
      out.textContent = "Standard concentrations cannot all be identical.";
      setLabDynamicEq("");
      return;
    }

    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;
    const rNum = n * sumXY - sumX * sumY;
    const rDen = Math.sqrt(Math.max(0, (n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY)));
    const r2 = Math.pow(rDen > 0 ? rNum / rDen : 0, 2);

    let sse = 0;
    points.forEach(function(p) {
      const res = p.a - (slope * p.c + intercept);
      p.res = res;
      sse += res * res;
    });
    const syx = n > 2 ? Math.sqrt(sse / (n - 2)) : 0;
    const lod = Math.abs(slope) > 1e-12 ? (3.3 * syx) / Math.abs(slope) : 0;
    const loq = Math.abs(slope) > 1e-12 ? (10.0 * syx) / Math.abs(slope) : 0;
    const epsEst = unit === "µM" ? (slope * 1e6) / pathLen : (unit === "mM" ? (slope * 1e3) / pathLen : slope / pathLen);

    const hasUnk = !isNaN(unkAbs) && Math.abs(slope) > 1e-12;
    const unkConcRaw = hasUnk ? (unkAbs - intercept) / slope : 0;
    const unkConcOrig = unkConcRaw * dilFactor;

    out.classList.remove("error");
    const signStr = intercept >= 0 ? "+ " + intercept.toFixed(4) : "− " + Math.abs(intercept).toFixed(4);
    const maxStdC = Math.max.apply(null, points.map(function(p) { return p.c; }));
    const maxStdA = Math.max.apply(null, points.map(function(p) { return p.a; }));
    const belowBlank = hasUnk && unkConcRaw < 0;
    const outOfRange = hasUnk && (unkAbs > maxStdA * 1.02 || belowBlank);
    const highAbs = hasUnk && unkAbs > 1.5;

    const beerBadge = highAbs
      ? '<span class="lab-status-pill bad">High Abs. (&gt;1.5) — Dilute</span>'
      : (belowBlank
        ? '<span class="lab-status-pill warn">Below Blank (&lt; 0)</span>'
        : (outOfRange
          ? '<span class="lab-status-pill warn">Extrapolated ⚠</span>'
          : (r2 >= 0.995 ? '<span class="lab-status-pill ok">Linearity R² ≥ 0.995 ✓</span>' : '<span class="lab-status-pill warn">Check Residuals ⚠</span>')));

    out.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Calibration Quality</span>' + beerBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Conc.</div><div class="res-metric-val">' + (hasUnk ? (belowBlank ? "&lt; 0 " + unit : unkConcOrig.toFixed(2) + " " + unit) : "—") + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">R²</div><div class="res-metric-val">' + r2.toFixed(5) + "</div></div>" +
      "</div>";
        
    setLabDynamicEq(
      "<span><strong>Beer–Lambert:</strong> A = " + slope.toFixed(4) + "·C " + signStr + "</span>" +
      '<span class="mono">b = ' + pathLen.toFixed(1) + " cm" + (unit !== "mg/L" ? " • ε ≈ " + formatLabNumberHtml(epsEst, 2) + " M⁻¹·cm⁻¹" : "") + " • LOD " + lod.toFixed(2) + " • LOQ " + loq.toFixed(2) + " " + unit + (dilFactor > 1 && hasUnk && !belowBlank ? " • Cuvette: " + unkConcRaw.toFixed(2) + " (×" + dilFactor + ")" : "") + "</span>"
    );

    setLabChallenge(
      "Load a saturating sample (A = 1.95 AU) and adjust the <strong>Dilution Factor</strong> until the cuvette reads within the optimal 0.2–0.8 AU window.",
      "Load High-Abs. Sample",
      function() {
        document.getElementById("beerUnkAbsNum").value = "1.950";
        document.getElementById("beerDilFactor").value = "1";
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "Linear Regression Calibration & Beer-Lambert Interpolation";
    document.getElementById("labConceptText").innerHTML =
      "Ordinary least squares fits y = mx + b across your standards; avoid the shaded stray-light area (A &gt; 1.5) by diluting samples or shortening path length b.";

    const padL = W < 400 ? 48 : 56, padR = W < 400 ? 16 : 24, padT = 28, padB = 40;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxC = Math.max(maxStdC * 1.15, hasUnk && unkConcRaw > 0 ? unkConcRaw * 1.15 : 0, 1e-6);
    const maxA = Math.max(maxStdA * 1.15, hasUnk ? unkAbs * 1.15 : 0, 0.05);
    const toX = function(c) { return padL + (c / maxC) * plotW; };
    const toY = function(a) { return padT + plotH - (a / maxA) * plotH; };

    if (maxA > 1.5) {
      const y15 = toY(1.5);
      ctx.fillStyle = "rgba(220, 38, 38, 0.08)";
      ctx.fillRect(padL, padT, plotW, y15 - padT);
    }

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const aVal = (maxA / 4) * i, y = toY(aVal);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
      ctx.fillText(maxA < 0.2 ? aVal.toFixed(3) : aVal.toFixed(2), padL - 7, y + 3.5);
    }
    ctx.textAlign = "center";
    for (let i = 0; i <= 5; i++) {
      const cVal = (maxC / 5) * i, x = toX(cVal);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(maxC < 5 ? cVal.toFixed(2) : (maxC < 25 ? cVal.toFixed(1) : cVal.toFixed(0)), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Concentration (" + unit + ")", "Absorbance (AU)", textColor);

    drawLabGhostCurve(ctx, toX, toY);

    const clipPts = [];
    if (intercept >= 0 && intercept <= maxA) clipPts.push({ x: 0, y: intercept });
    const yAtMaxC = slope * maxC + intercept;
    if (yAtMaxC >= 0 && yAtMaxC <= maxA) clipPts.push({ x: maxC, y: yAtMaxC });
    if (Math.abs(slope) > 1e-12) {
      const xAt0 = (0 - intercept) / slope;
      if (xAt0 > 0 && xAt0 < maxC) clipPts.push({ x: xAt0, y: 0 });
      const xAtMaxA = (maxA - intercept) / slope;
      if (xAtMaxA > 0 && xAtMaxA < maxC) clipPts.push({ x: xAtMaxA, y: maxA });
    }
    clipPts.sort(function(a, b) { return a.x - b.x; });
    if (clipPts.length >= 2) {
      const pStart = clipPts[0], pEnd = clipPts[clipPts.length - 1];
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(toX(pStart.x), toY(pStart.y));
      ctx.lineTo(toX(pEnd.x), toY(pEnd.y));
      ctx.stroke();
      vlabState.ghostCandidate = { lab: "beer", label: "Baseline Fit", points: [pStart, pEnd] };
    }

    ctx.fillStyle = "#2563eb";
    points.forEach(function(p) {
      const sx = toX(Math.max(0, p.c)), sy = toY(Math.max(0, p.a));
      ctx.beginPath(); ctx.arc(sx, sy, 4.8, 0, Math.PI * 2); ctx.fill();
    });

    if (hasUnk && unkConcRaw >= 0 && unkConcRaw <= maxC) {
      const ux = toX(unkConcRaw), uy = toY(Math.min(maxA, Math.max(0, unkAbs)));
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "#d97706";
      ctx.beginPath(); ctx.moveTo(padL, uy); ctx.lineTo(ux, uy); ctx.lineTo(ux, padT + plotH); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#d97706";
      ctx.beginPath(); ctx.arc(ux, uy, 6.5, 0, Math.PI * 2); ctx.fill();
    }

    const beerLeg = [{ color: "#2563eb", text: "— OLS Fit (R²=" + r2.toFixed(4) + ")" }];
    if (maxA > 1.5) beerLeg.push({ color: "#dc2626", text: "Stray Light (A>1.5)" });
    drawLabTopLegend(ctx, padL + 4, 13, plotW - 4, beerLeg);

    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      for (let i = 0; i < points.length; i++) {
        const pt = points[i], sx = toX(pt.c), sy = toY(pt.a);
        if (Math.hypot(px - sx, py - sy) <= 10) {
          return { x: sx, y: sy, dotColor: "#2563eb", padL: padL, padR: padR, padT: padT, padB: padB, lines: ["Std #" + pt.idx + ": C=" + pt.c + " " + unit, "A=" + pt.a.toFixed(3) + " (res " + (pt.res >= 0 ? "+" : "") + pt.res.toFixed(4) + ")"] };
        }
      }
      const hc = Math.max(0, Math.min(maxC, ((px - padL) / plotW) * maxC));
      const ha = Math.max(0, slope * hc + intercept);
      return { x: toX(hc), y: toY(Math.min(maxA, ha)), dotColor: "#d97706", padL: padL, padR: padR, padT: padT, padB: padB, lines: ["C = " + (maxC < 5 ? hc.toFixed(3) : hc.toFixed(2)) + " " + unit, "A = " + ha.toFixed(3) + " AU"] };    
    };
  }

const VR_PRESETS = {
    chcl3: {
      name: "Chloroform (CHCl₃)", sym: "C₃ᵥ",
      note: "Polar C–H & C–Cl₃ modes appear in both IR and Raman, while low-frequency C–Cl₃ deformations (366, 261 cm⁻¹) sit below the 400 cm⁻¹ IR cutoff.",
      bands: [
        { wn: 3019, ir: 0.56, raman: 0.36, rho: 0.18, w: 12, mode: "C–H stretch", tag: "C–H" },
        { wn: 2400, ir: 0.14, raman: 0.00, rho: 0.50, w: 12, mode: "Overtone / comb.", tag: "" },
        { wn: 1216, ir: 0.72, raman: 0.09, rho: 0.75, w: 14, mode: "C–H bend", tag: "C–H" },
        { wn: 758,  ir: 0.94, raman: 0.14, rho: 0.75, w: 18, mode: "C–Cl₃ asym. stretch", tag: "C–Cl" },
        { wn: 668,  ir: 0.62, raman: 0.66, rho: 0.04, w: 12, mode: "C–Cl₃ sym. stretch", tag: "C–Cl" },
        { wn: 366,  ir: 0.00, raman: 0.72, rho: 0.15, w: 10, mode: "C–Cl₃ sym. deform (Raman <400)", tag: "C–Cl" },
        { wn: 261,  ir: 0.00, raman: 0.62, rho: 0.75, w: 10, mode: "C–Cl₃ deg. deform (Raman <400)", tag: "C–Cl" }
      ]
    },
    ccl4: {
      name: "Carbon Tetrachloride (CCl₄)", sym: "T_d",
      note: "Totally symmetric A₁ breathing at 459 cm⁻¹ causes zero dipole change (IR-silent) yet gives the strongest polarized Raman peak.",
      bands: [
        { wn: 789, ir: 0.94, raman: 0.20, rho: 0.75, w: 15, mode: "T₂ C–Cl asym. stretch", tag: "C–Cl" },
        { wn: 762, ir: 0.80, raman: 0.18, rho: 0.75, w: 14, mode: "Fermi C–Cl doublet", tag: "" },
        { wn: 459, ir: 0.00, raman: 0.98, rho: 0.02, w: 9,  mode: "A₁ Breathing (IR-Silent!)", tag: "" },
        { wn: 314, ir: 0.00, raman: 0.70, rho: 0.75, w: 10, mode: "T₂ C–Cl bend (<400)", tag: "" },
        { wn: 218, ir: 0.00, raman: 0.64, rho: 0.75, w: 10, mode: "E C–Cl bend (<400)", tag: "" }
      ]
    },
    co2: {
      name: "Carbon Dioxide (CO₂)", sym: "D_∞h",
      note: "Centrosymmetric Rule of Mutual Exclusion: asymmetric stretch (2349) & bend (667) are IR-only; symmetric Fermi dyad (1388/1285) is Raman-only.",
      bands: [
        { wn: 2349, ir: 0.98, raman: 0.00, rho: 0.75, w: 14, mode: "Σᵤ⁺ Asym. stretch (IR-only)", tag: "" },
        { wn: 1388, ir: 0.00, raman: 0.92, rho: 0.08, w: 10, mode: "Σg⁺ Sym. Fermi upper (Raman-only)", tag: "" },
        { wn: 1285, ir: 0.00, raman: 0.68, rho: 0.09, w: 10, mode: "Σg⁺ Sym. Fermi lower (Raman-only)", tag: "" },
        { wn: 667,  ir: 0.76, raman: 0.00, rho: 0.75, w: 12, mode: "Πᵤ Bend (IR-only)", tag: "" }
      ]
    },
    benzene: {
      name: "Benzene (C₆H₆)", sym: "D_6h",
      note: "Centrosymmetric ring: A₁g breathing (992 cm⁻¹) dominates Raman while A₂u C–H wag (673 cm⁻¹) and E₁u modes appear strictly in IR.",
      bands: [
        { wn: 3062, ir: 0.00, raman: 0.72, rho: 0.14, w: 12, mode: "A₁g C–H sym. stretch (Raman)", tag: "" },
        { wn: 3038, ir: 0.56, raman: 0.00, rho: 0.75, w: 14, mode: "E₁u C–H stretch (IR)", tag: "" },
        { wn: 1596, ir: 0.00, raman: 0.36, rho: 0.75, w: 12, mode: "E₂g Ring C=C (Raman)", tag: "" },
        { wn: 1479, ir: 0.68, raman: 0.00, rho: 0.75, w: 14, mode: "E₁u Ring C=C (IR)", tag: "" },
        { wn: 1178, ir: 0.00, raman: 0.32, rho: 0.75, w: 12, mode: "E₂g C–H bend (Raman)", tag: "" },
        { wn: 1036, ir: 0.45, raman: 0.00, rho: 0.75, w: 14, mode: "E₁u C–H bend (IR)", tag: "" },
        { wn: 992,  ir: 0.00, raman: 0.98, rho: 0.03, w: 9,  mode: "A₁g Ring breathing (Raman)", tag: "" },
        { wn: 673,  ir: 0.94, raman: 0.00, rho: 0.75, w: 12, mode: "A₂u C–H oop wag (IR)", tag: "" },
        { wn: 606,  ir: 0.00, raman: 0.28, rho: 0.75, w: 10, mode: "E₂g Ring deform (Raman)", tag: "" }
      ]
    },
    hexyne: {
      name: "1-Hexyne", sym: "C_s",
      note: "Terminal ≡C–H stretch (3312 cm⁻¹) is strong in IR; nonpolar C≡C triple-bond stretch (2119 cm⁻¹) is weak in IR yet intense in Raman.",
      bands: [
        { wn: 3312, ir: 0.76, raman: 0.14, rho: 0.35, w: 14, mode: "≡C–H stretch", tag: "≡C–H" },
        { wn: 2935, ir: 0.84, raman: 0.72, rho: 0.22, w: 22, mode: "sp³ C–H stretch", tag: "C–H" },
        { wn: 2119, ir: 0.20, raman: 0.96, rho: 0.12, w: 10, mode: "C≡C stretch (Raman strong)", tag: "C≡C" },
        { wn: 1465, ir: 0.42, raman: 0.24, rho: 0.75, w: 16, mode: "CH₂ scissor", tag: "CH₂" },
        { wn: 632,  ir: 0.78, raman: 0.08, rho: 0.75, w: 16, mode: "≡C–H bend", tag: "" }
      ]
    },
    cystine: {
      name: "Cystine (Disulfide)", sym: "C₂",
      note: "Disulfide S–S (508 cm⁻¹) has near-zero dipole moment (barely visible in IR) but is strongly polarizable, making Raman diagnostic for protein disulfide bridges.",
      bands: [
        { wn: 3020, ir: 0.54, raman: 0.38, rho: 0.25, w: 28, mode: "N–H₃⁺ / C–H stretch", tag: "C–H" },
        { wn: 1610, ir: 0.86, raman: 0.12, rho: 0.75, w: 22, mode: "COO⁻ asym. stretch", tag: "COO⁻" },
        { wn: 1410, ir: 0.62, raman: 0.34, rho: 0.20, w: 18, mode: "COO⁻ sym. stretch", tag: "COO⁻" },
        { wn: 675,  ir: 0.24, raman: 0.46, rho: 0.25, w: 14, mode: "C–S stretch", tag: "C–S" },
        { wn: 508,  ir: 0.05, raman: 0.96, rho: 0.06, w: 11, mode: "S–S disulfide stretch (Raman!)", tag: "S–S" },
        { wn: 315,  ir: 0.00, raman: 0.42, rho: 0.45, w: 12, mode: "C–S–S bend (<400)", tag: "" }
      ]
    }
  };

  function buildDrawnVrSample() {
    if (!molState.atoms.length) {
      return { name: "Structure Builder (Empty)", sym: "—", note: "Draw a molecule in Structure Builder to inspect its IR + Raman bands.", bands: [] };
    }
    const adj = {}, atomMap = {}, bondSum = {};
    molState.atoms.forEach(function(a) { atomMap[a.id] = a; adj[a.id] = []; bondSum[a.id] = 0; });
    molState.bonds.forEach(function(b) {
      const o = typeof b.order === "number" ? b.order : 1;
      if (adj[b.a] && adj[b.b]) { adj[b.a].push({ to: b.b, order: o }); adj[b.b].push({ to: b.a, order: o }); bondSum[b.a] += o; bondSum[b.b] += o; }
    });
    const bands = [];
    let hasOh = false, hasNh = false, hasCo = false, hasAlkene = false, hasAlkyne = false, hasNitrile = false, hasHalo = false, hasCh = false;
    molState.atoms.forEach(function(a) {
      const impH = Math.max(0, (VALENCES[a.element] || 4) - (bondSum[a.id] || 0) + (a.charge || 0));
      if (a.element === "O" && impH > 0) hasOh = true;
      if (a.element === "N" && impH > 0) hasNh = true;
      if (a.element === "C" && impH > 0) hasCh = true;
      if (a.element === "Cl" || a.element === "Br") hasHalo = true;
      if (a.element === "C") {
        adj[a.id].forEach(function(e) {
          const nb = atomMap[e.to];
          if (nb.element === "O" && e.order === 2) hasCo = true;
          if (nb.element === "C" && e.order === 2) hasAlkene = true;
          if (nb.element === "C" && e.order === 3) hasAlkyne = true;
          if (nb.element === "N" && e.order === 3) hasNitrile = true;
        });
      }
    });
    if (hasOh) bands.push({ wn: 3360, ir: 0.88, raman: 0.14, rho: 0.30, w: 72, mode: "O–H stretch (H-bonded)", tag: "O–H" });
    if (hasNh) bands.push({ wn: 3320, ir: 0.68, raman: 0.28, rho: 0.25, w: 28, mode: "N–H stretch", tag: "N–H" });
    if (hasCh) bands.push({ wn: 2945, ir: 0.78, raman: 0.72, rho: 0.20, w: 24, mode: "C–H stretch", tag: "C–H" });
    if (hasNitrile) bands.push({ wn: 2230, ir: 0.68, raman: 0.88, rho: 0.12, w: 12, mode: "C≡N stretch", tag: "C≡N" });
    if (hasAlkyne) bands.push({ wn: 2120, ir: 0.22, raman: 0.96, rho: 0.10, w: 11, mode: "C≡C stretch", tag: "C≡C" });
    if (hasCo) bands.push({ wn: 1715, ir: 0.95, raman: 0.26, rho: 0.22, w: 16, mode: "C=O stretch (IR strong)", tag: "C=O" });
    if (hasAlkene) bands.push({ wn: 1645, ir: 0.22, raman: 0.90, rho: 0.10, w: 14, mode: "C=C / Ring stretch (Raman)", tag: "C=C" });
    if (hasCh) bands.push({ wn: 1450, ir: 0.45, raman: 0.30, rho: 0.70, w: 18, mode: "CH₂ / CH₃ bend", tag: "" });
    if (hasOh) bands.push({ wn: 1055, ir: 0.82, raman: 0.34, rho: 0.15, w: 20, mode: "C–O stretch", tag: "C–O" });
    if (hasHalo) {
      bands.push({ wn: 720, ir: 0.82, raman: 0.64, rho: 0.15, w: 16, mode: "C–X stretch", tag: "C–X" });
      bands.push({ wn: 310, ir: 0.00, raman: 0.58, rho: 0.45, w: 12, mode: "C–X bend (<400)", tag: "" });
    }
    const nm = document.getElementById("iupacNameOut")?.textContent || "Drawn Molecule";
    return { name: nm + " (★)", sym: "Custom", note: "Predicted IR + Raman modes from your Structure Builder drawing.", bands: bands };
  }

  function computeFtirRamanData() {
    const presetKey = document.getElementById("vrPreset")?.value || "chcl3";
    const viewMode = document.getElementById("vrDisplayMode")?.value || "dual";
    const irYMode = document.getElementById("vrIrYMode")?.value || "T";
    const resCm = parseFloat(document.getElementById("vrRes")?.value) || 8;
    const tieLines = document.getElementById("vrTieLines") ? document.getElementById("vrTieLines").checked : true;
    const atmBg = Boolean(document.getElementById("vrAtmBg")?.checked);
    const aqMode = presetKey === "ethanol" && Boolean(document.getElementById("vrAqueous")?.checked);
    const dilPct = presetKey === "ethanol" ? (parseFloat(document.getElementById("vrDilNum")?.value) || 0) : 0;
    const laserNm = parseFloat(document.getElementById("vrLaser")?.value) || 532;
    const tempK = Math.max(150, Math.min(800, parseFloat(document.getElementById("vrTempNum")?.value) || 298));
    const fluoro = Boolean(document.getElementById("vrFluoro")?.checked);

    let sample;
    if (presetKey === "drawn") {
      sample = buildDrawnVrSample();
    } else if (presetKey === "ethanol") {
      const dilFrac = dilPct / 100;
      const bands = [
        { wn: 2928, ir: 0.78, raman: 0.80, rho: 0.16, w: 24, mode: "CH₃ / CH₂ stretch", tag: "C–H" },
        { wn: 1455, ir: 0.44, raman: 0.40, rho: 0.75, w: 18, mode: "CH₂ / CH₃ bend", tag: "" },
        { wn: 1052, ir: 0.86, raman: 0.34, rho: 0.22, w: 18, mode: "C–O stretch", tag: "C–O" },
        { wn: 883,  ir: 0.34, raman: 0.92, rho: 0.08, w: 12, mode: "C–C–O sym. stretch (Raman!)", tag: "C–C–O" },
        { wn: 432,  ir: 0.18, raman: 0.28, rho: 0.32, w: 14, mode: "C–C–O bend", tag: "" }
      ];
      if (!aqMode) {
        if (1 - dilFrac > 0.05) bands.unshift({ wn: 3340, ir: 0.90 * (1 - dilFrac * 0.85), raman: 0.12 * (1 - dilFrac), rho: 0.25, w: 92, mode: "H-bonded O–H stretch", tag: "O–H" });
        if (dilFrac > 0.05) bands.unshift({ wn: 3628, ir: 0.65 * dilFrac, raman: 0.10 * dilFrac, rho: 0.20, w: 11, mode: "Free monomer O–H stretch", tag: "O–H" });
      } else {
        bands.unshift({ wn: 3400, ir: 0.98, raman: 0.08, rho: 0.20, w: 155, mode: "Solvent H₂O O–H (Swamps IR!)", tag: "" });
        bands.push({ wn: 1640, ir: 0.76, raman: 0.04, rho: 0.60, w: 42, mode: "Solvent H₂O H–O–H bend", tag: "" });
      }
      sample = {
        name: aqMode ? "Aqueous Ethanol (in H₂O)" : ("Ethanol (" + (dilPct > 0 ? dilPct + "% CCl₄ dil." : "Neat H-Bonded") + ")"),
        sym: "C_s",
        note: aqMode ? "H₂O saturates IR at 3400 & 1640 cm⁻¹, whereas Raman sees right through water to isolate Ethanol's 883 cm⁻¹ C–C–O stretch." : "Diluting neat Ethanol in CCl₄ breaks intermolecular H-bonds, collapsing broad 3340 cm⁻¹ into sharp monomer O–H at 3628 cm⁻¹.",
        bands: bands
      };
    } else {
      sample = VR_PRESETS[presetKey] || VR_PRESETS.chcl3;
    }

    const extraIrBands = atmBg ? [
      { wn: 3740, ir: 0.34, w: 16, mode: "Atm. H₂O vapor" },
      { wn: 2350, ir: 0.48, w: 12, mode: "Atm. CO₂" },
      { wn: 1540, ir: 0.28, w: 18, mode: "Atm. H₂O vapor" }
    ] : [];

    const laserScale = Math.pow(532 / laserNm, 4); // 532 -> 1.0, 785 -> 0.21
    const effLaserDisp = laserNm === 532 ? 1.0 : 0.34; // visually readable while preserving contrast
    const gammaAdd = resCm * 0.65;

    function evalIrAbs(w) {
      if (w < 400) return 0;
      let a = 0.015;
      sample.bands.forEach(function(b) {
        if (b.ir > 0) {
          const bw = typeof b.w === "number" ? b.w : 14;
          const g = bw + gammaAdd;
          a += b.ir * 1.15 * ((g * g) / ((w - b.wn) * (w - b.wn) + g * g));
        }
      });
      extraIrBands.forEach(function(b) {
        const bw = typeof b.w === "number" ? b.w : 14;
        const g = bw + gammaAdd;
        a += b.ir * 0.9 * ((g * g) / ((w - b.wn) * (w - b.wn) + g * g));
      });
      return Math.min(2.2, a);
    }

    function evalRaman(w) {
      if (viewMode === "antistokes") {
        // Rayleigh at 0 + Stokes (+) + Anti-Stokes (-)
        let val = 1.05 * ((16 * 16) / (w * w + 16 * 16));
        const absW = Math.abs(w);
        sample.bands.forEach(function(b) {
          if (b.raman > 0 && b.wn <= 1250) {
            const bw = typeof b.w === "number" ? b.w : 12;
            const g = bw + gammaAdd * 0.7;
            const lor = (g * g) / ((absW - b.wn) * (absW - b.wn) + g * g);
            if (w >= 0) {
              val += b.raman * effLaserDisp * lor;
            } else {
              const boltz = Math.exp((-1.43878 * b.wn) / tempK);
              val += b.raman * effLaserDisp * boltz * lor;
            }
          }
        });
        return Math.min(1.25, val);
      }
      let val = 0.01;
      if (fluoro) {
        const fAmp = laserNm === 532 ? 0.58 : 0.04;
        val += fAmp * Math.exp(-Math.pow((w - 1850) / 1450, 2));
      }
      sample.bands.forEach(function(b) {
        if (b.raman > 0) {
          const bw = typeof b.w === "number" ? b.w : 12;
          const g = bw + gammaAdd * 0.7;
          val += b.raman * effLaserDisp * ((g * g) / ((w - b.wn) * (w - b.wn) + g * g));
        }
      });
      return Math.min(1.25, val);
    }
      
    return {
      presetKey: presetKey, sample: sample, viewMode: viewMode, irYMode: irYMode,
      resCm: resCm, tieLines: tieLines, atmBg: atmBg, aqMode: aqMode,
      laserNm: laserNm, laserScale: laserScale, tempK: tempK, fluoro: fluoro,
      evalIrAbs: evalIrAbs, evalRaman: evalRaman
    };
  }

  function renderFtirRamanLab(ctx, W, H, textColor, gridColor) {
    const d = computeFtirRamanData();
    const vm = d.viewMode;
    const bands = d.sample.bands;
    const irOnlyCnt = bands.filter(function(b) { return b.ir >= 0.08 && b.raman < 0.08; }).length;
    const ramOnlyCnt = bands.filter(function(b) { return b.raman >= 0.08 && b.ir < 0.08; }).length;
    const bothCnt = bands.filter(function(b) { return b.ir >= 0.08 && b.raman >= 0.08; }).length;

    const badge = d.aqMode
      ? '<span class="lab-status-pill warn">H₂O Swamps IR • Raman Clear ✓</span>'
      : (irOnlyCnt > 0 && ramOnlyCnt > 0 && bothCnt === 0
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Strict Mutual Exclusion (" + d.sample.sym + ")</span>"
        : '<span class="lab-status-pill ok">' + UI_ICONS.check + " " + d.sample.sym + " • " + bothCnt + " Shared / " + ramOnlyCnt + " Raman-Only</span>");

    const asRatio = bands.find(function(b) { return b.raman > 0 && b.wn <= 900; });
    const asSampleWn = asRatio ? asRatio.wn : 459;
    const boltzPct = Math.exp((-1.43878 * asSampleWn) / d.tempK) * 100;

    document.getElementById("vrReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Selection Rules</span>' + badge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">IR vs. Raman Bands</div><div class="res-metric-val">' + (irOnlyCnt + bothCnt) + " / " + (ramOnlyCnt + bothCnt) + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">' + (vm === "antistokes" ? ("I_AS / I_S (" + asSampleWn + ")") : "Raman Laser (λ₀)") + '</div><div class="res-metric-val">' + (vm === "antistokes" ? (boltzPct.toFixed(1) + "%") : (d.laserNm + " nm")) + "</div></div>" +
      "</div>" +
      '<div class="res-note">' + d.sample.note + "</div>";

    setLabDynamicEq(
      "<span><strong>IR:</strong> Δμ ≠ 0 &nbsp;|&nbsp; <strong>Raman:</strong> Δα ≠ 0 (I ∝ 1/λ₀⁴)</span>" +
      '<span class="mono">I<sub>AS</sub>/I<sub>S</sub> = e<sup>−hcν̃/kT</sup> • Res: ' + d.resCm + " cm⁻¹ • " + (vm === "antistokes" ? ("T = " + d.tempK + " K") : ("Scatter: " + d.laserScale.toFixed(2) + "×" + (d.fluoro && d.laserNm === 532 ? " • Fluoro Bg" : ""))) + "</span>"
    );
      
    setLabChallenge(
      "Select <strong>CO₂ (Mutual Excl.)</strong> to see zero shared bands in Dual view, or switch to <strong>Ethanol</strong> + <strong>Aqueous (H₂O)</strong> to watch water blind IR while Raman stays clear.",
      "Load CO₂ Mutual Exclusion",
      function() {
        document.getElementById("vrPreset").value = "co2";
        document.getElementById("vrDisplayMode").value = "dual";
        document.getElementById("vrPreset").dispatchEvent(new Event("change"));
      }
    );

    document.getElementById("labConceptTitle").textContent = "Vibrational Complementarity: Dipole (IR) vs. Polarizability (Raman)";
    document.getElementById("labConceptText").textContent =
      "IR detects dipole changes down to the ~400 cm⁻¹ KBr cutoff; Raman detects polarizable symmetric/heavy-atom modes down to 100 cm⁻¹ and is unaffected by H₂O. Hover any band to inspect its vibrational mode and depolarization ratio ρ.";

    const isNarrow = W < 420;
    const padL = isNarrow ? 32 : 46, padR = isNarrow ? 16 : 36, padT = 28, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const irCol = ptState.darkMode ? "#4ade80" : "#15803d";
    const ramCol = ptState.darkMode ? "#f87171" : "#dc2626";
    const tieCol = ptState.darkMode ? "rgba(232, 121, 249, 0.72)" : "rgba(217, 70, 239, 0.75)";

    if (vm === "antistokes") {
      const minW = -1200, maxW = 1200;
      const toX = function(w) { return padL + ((w - minW) / (maxW - minW)) * plotW; };
      const toY = function(v) { return padT + plotH - (Math.min(1.25, Math.max(0, v)) / 1.25) * plotH; };

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "center";
      const asStep = isNarrow ? 600 : 400;
      for (let w = -1200; w <= 1200; w += asStep) {
        const x = toX(w);
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(String(w), x, padT + plotH + 15);
      }
      ctx.textAlign = "left";
      drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, isNarrow ? "Raman Shift (cm⁻¹) — AS (−) | 0 | S (+)" : "Raman Shift (cm⁻¹) — Anti-Stokes (−) | Rayleigh (0) | Stokes (+)", "Scattering", textColor);
      
      drawLabGhostCurve(ctx, toX, toY);
      const pts = [];
      ctx.strokeStyle = ramCol; ctx.lineWidth = 2.1; ctx.beginPath();
      for (let px = 0; px <= plotW; px += 2) {
        const w = minW + (px / plotW) * (maxW - minW);
        const v = d.evalRaman(w);
        pts.push({ x: w, y: v });
        if (px === 0) ctx.moveTo(padL + px, toY(v)); else ctx.lineTo(padL + px, toY(v));
      }
      ctx.stroke();
      vlabState.ghostCandidate = { lab: "beer", label: "Baseline Raman", points: pts };

      ctx.fillStyle = textColor; ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText(isNarrow ? "Rayleigh" : "Rayleigh (0)", toX(0), padT + 11);
      ctx.fillText(isNarrow ? ("AS (" + d.tempK + "K)") : ("Anti-Stokes (T=" + d.tempK + "K)"), toX(-650), padT + 11);
      ctx.fillText(isNarrow ? "Stokes (+)" : "Stokes (+)", toX(650), padT + 11);
      ctx.textAlign = "left";

      vlabState.hoverSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
        const hw = minW + ((px - padL) / plotW) * (maxW - minW);
        const hv = d.evalRaman(hw);
        let nearest = null, bestD = 55;
        bands.forEach(function(b) { if (b.raman > 0 && Math.abs(b.wn - Math.abs(hw)) < bestD) { bestD = Math.abs(b.wn - Math.abs(hw)); nearest = b; } });
        return {
          x: toX(hw), y: toY(hv), dotColor: ramCol, padL: padL, padR: padR, padT: padT, padB: padB,
          lines: [(hw < 0 ? "Anti-Stokes " : "Stokes ") + hw.toFixed(0) + " cm⁻¹ • I = " + hv.toFixed(2)].concat(nearest ? [nearest.mode + " (ρ=" + nearest.rho.toFixed(2) + ")"] : [])
        };
      };
      return;
    }

    const minW = 100, maxW = 4000;
    const toX = function(w) { return padL + ((maxW - w) / (maxW - minW)) * plotW; };

    // Shaded Fingerprint Region (< 1500 cm-1)
    ctx.fillStyle = ptState.darkMode ? "rgba(148, 163, 184, 0.05)" : "rgba(100, 116, 139, 0.06)";
    ctx.fillRect(toX(1500), padT, toX(100) - toX(1500), plotH);

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
    const wnTicks = isNarrow ? [4000, 3000, 2000, 1500, 1000, 400] : [4000, 3500, 3000, 2500, 2000, 1500, 1000, 400, 100];
    wnTicks.forEach(function(w) {
      const x = toX(w);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      if (w === 4000) ctx.textAlign = "left";
      else if (w === 100 || (isNarrow && w === 400)) ctx.textAlign = "right";
      else ctx.textAlign = "center";
      ctx.fillText(String(w), x, padT + plotH + 15);
    });
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, isNarrow ? "Wavenumber / Shift (cm⁻¹)" : "Wavenumber / Raman Shift (cm⁻¹)", vm === "dual" ? "IR / Raman" : (vm === "ftir" ? (d.irYMode === "T" ? "% Transmittance" : "Absorbance") : "Raman Intensity"), textColor);
    
    const irTop = padT, irH = vm === "dual" ? (plotH * 0.46) : plotH;
    const ramTop = vm === "dual" ? (padT + plotH * 0.54) : padT;
    const ramH = vm === "dual" ? (plotH * 0.46) : plotH;

    const toIrY = function(absVal) {
      if (d.irYMode === "T") {
        const trans = Math.pow(10, -absVal);
        return irTop + (1 - trans) * (irH - 6) + 3;
      }
      return irTop + irH - (Math.min(2.2, absVal) / 2.2) * (irH - 6) - 3;
    };
    const toRamY = function(intVal) {
      return ramTop + ramH - (Math.min(1.25, intVal) / 1.25) * (ramH - 8) - 3;
    };

    if (vm === "dual") {
      ctx.strokeStyle = gridColor;
      ctx.beginPath(); ctx.moveTo(padL, padT + plotH * 0.50); ctx.lineTo(padL + plotW, padT + plotH * 0.50); ctx.stroke();
    }

    // Dotted correlation tie-lines between shared IR & Raman bands in Dual view
    if (vm === "dual" && d.tieLines) {
      ctx.save();
      ctx.setLineDash([2.5, 3]);
      ctx.strokeStyle = tieCol;
      ctx.lineWidth = 1.6;
      const shared = bands.filter(function(b) { return b.wn >= 400 && b.ir >= 0.08 && b.raman >= 0.08; })
        .slice().sort(function(a, b) { return toX(a.wn) - toX(b.wn); });
      let lastTagX = -999, lastTagStr = "";
      const tagLabels = [];
      shared.forEach(function(b) {
        const x = toX(b.wn);
        const y1 = toIrY(d.evalIrAbs(b.wn));
        const y2 = toRamY(d.evalRaman(b.wn));
        ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke();
        if (b.tag) {
          const tooClose = Math.abs(x - lastTagX) < 38;
          if (!(tooClose && b.tag === lastTagStr)) {
            const yOff = tooClose ? 13 : 0;
            tagLabels.push({ x: x, y: padT + plotH * 0.50 + yOff, tag: b.tag });
            lastTagX = x;
            lastTagStr = b.tag;
          }
        }
      });
      ctx.setLineDash([]);
      ctx.font = "700 8.5px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      tagLabels.forEach(function(tl) {
        const tw = ctx.measureText(tl.tag).width + 8;
        ctx.fillStyle = ptState.darkMode ? "rgba(11, 17, 32, 0.85)" : "rgba(248, 250, 252, 0.88)";
        ctx.fillRect(tl.x - tw / 2, tl.y - 6, tw, 12);
        ctx.fillStyle = textColor;
        ctx.fillText(tl.tag, tl.x, tl.y);
      });
      ctx.restore();
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }

    // Plot IR curve (4000 -> 400 cm-1)
    if (vm === "dual" || vm === "ftir") {
      if (vm === "ftir") drawLabGhostCurve(ctx, toX, toIrY);
      const irPts = [];
      ctx.strokeStyle = irCol; ctx.lineWidth = 2.1; ctx.beginPath();
      let started = false;
      for (let px = 0; px <= plotW; px += 2) {
        const w = maxW - (px / plotW) * (maxW - minW);
        if (w < 400) break;
        const a = d.evalIrAbs(w);
        irPts.push({ x: w, y: a });
        const y = toIrY(a);
        if (!started) { ctx.moveTo(padL + px, y); started = true; } else ctx.lineTo(padL + px, y);
      }
      ctx.stroke();
      if (vm === "ftir") vlabState.ghostCandidate = { lab: "beer", label: "Baseline IR", points: irPts };

      const x400 = toX(400);
      ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = "rgba(148,163,184,0.65)";
      ctx.beginPath(); ctx.moveTo(x400, irTop); ctx.lineTo(x400, irTop + irH); ctx.stroke();
      ctx.restore();
    }

    // Plot Raman curve (4000 -> 100 cm-1)
    if (vm === "dual" || vm === "raman") {
      if (vm === "raman") drawLabGhostCurve(ctx, toX, toRamY);
      const ramPts = [];
      ctx.strokeStyle = ramCol; ctx.lineWidth = 2.1; ctx.beginPath();
      for (let px = 0; px <= plotW; px += 2) {
        const w = maxW - (px / plotW) * (maxW - minW);
        const r = d.evalRaman(w);
        ramPts.push({ x: w, y: r });
        const y = toRamY(r);
        if (px === 0) ctx.moveTo(padL + px, y); else ctx.lineTo(padL + px, y);
      }
      ctx.stroke();
      if (vm === "raman") vlabState.ghostCandidate = { lab: "beer", label: "Baseline Raman", points: ramPts };
    }

    const vrLeg = [];
    if (vm === "dual" || vm === "ftir") vrLeg.push({ color: irCol, text: "— IR (" + (d.irYMode === "T" ? "%T" : "Abs") + ")" });
    if (vm === "dual" || vm === "raman") vrLeg.push({ color: ramCol, text: "— Raman (" + d.laserNm + " nm)" });
    drawLabTopLegend(ctx, padL + 4, 13, plotW - (isNarrow ? 4 : 110), vrLeg, "700 9.5px 'IBM Plex Sans', sans-serif");

    ctx.fillStyle = "rgba(100,116,139,0.85)"; ctx.font = "600 9px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
    ctx.fillText(isNarrow ? "FP <1500" : "Fingerprint (<1500)", toX(100) - (isNarrow ? 3 : 0), isNarrow ? (padT + 11) : 14);
    ctx.textAlign = "left";
    
    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const hw = Math.max(minW, Math.min(maxW, maxW - ((px - padL) / plotW) * (maxW - minW)));
      const irA = hw >= 400 ? d.evalIrAbs(hw) : 0;
      const irT = Math.pow(10, -irA) * 100;
      const ramI = d.evalRaman(hw);
      let nearest = null, bestD = 75;
      bands.forEach(function(b) {
        const dist = Math.abs(b.wn - hw);
        if (dist < bestD) { bestD = dist; nearest = b; }
      });
      const isTopHalf = vm === "ftir" || (vm === "dual" && py < padT + plotH * 0.50);
      const hy = isTopHalf ? toIrY(irA) : toRamY(ramI);
      const lines = ["ν̃ = " + hw.toFixed(0) + " cm⁻¹"];
      if (vm === "dual" || vm === "ftir") lines.push(hw >= 400 ? ("IR: " + irT.toFixed(1) + "% T (A=" + irA.toFixed(2) + ")") : "IR: Below 400 cm⁻¹ cutoff");
      if (vm === "dual" || vm === "raman") lines.push("Raman: I = " + ramI.toFixed(2) + (nearest ? (" • ρ=" + nearest.rho.toFixed(2)) : ""));
      if (nearest) lines.push(nearest.mode + " (" + nearest.wn + " cm⁻¹)");
      return { x: toX(hw), y: hy, dotColor: isTopHalf ? irCol : ramCol, padL: padL, padR: padR, padT: padT, padB: padB, lines: lines };
    };
  }
