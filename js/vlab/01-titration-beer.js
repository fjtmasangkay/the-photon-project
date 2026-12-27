"use strict";

function renderTitrationLab(ctx, W, H, textColor, gridColor) {
    const acidType = document.getElementById("titAcidType").value;
    const indicator = document.getElementById("titIndicator").value;
    const ca = parseFloat(document.getElementById("titCaNum").value) || 0.1;
    const cb = parseFloat(document.getElementById("titCbNum").value) || 0.1;
    const vb = parseFloat(document.getElementById("titVolNum").value) || 0;
    const va = Math.max(5, Math.min(100, parseFloat(document.getElementById("titVaNum")?.value) || 25.0));
    const showDeriv = Boolean(document.getElementById("titShowDeriv")?.checked);

    const vEq = (ca * va) / cb;
    const maxV = Math.max(50, Math.ceil((vEq * 1.35) / 10) * 10);
    const titVolEl = document.getElementById("titVol");
    const titVolNumEl = document.getElementById("titVolNum");
    if (titVolEl) titVolEl.max = String(maxV);
    if (titVolNumEl) titVolNumEl.max = String(maxV);
    const curPH = computeTitrationPH(acidType, ca, va, cb, vb);
    const eqPH = computeTitrationPH(acidType, ca, va, cb, vEq);

    const titleEl = document.getElementById("labVisualTitle");
    if (titleEl) titleEl.textContent = "BURETTE";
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
      if (prev.acidType !== acidType || prev.indicator !== indicator || prev.sharpEndpoint !== sharpEndpoint) {
        showPhotonToast(band.name + ": " + (sharpEndpoint ? "Sharp Endpoint ✓" : "Poor Fit ⚠"), !sharpEndpoint);
      }
    }
    vlabState.lastTitCheck = { acidType: acidType, indicator: indicator, sharpEndpoint: sharpEndpoint };

    let stageLabel = "Pre-Equivalence";
    let stageCls = "warn";
    if (Math.abs(vb - vEq) <= Math.max(0.15, vEq * 0.01)) {
      stageLabel = "At Equivalence ✓";
      stageCls = "ok";
    } else if (curPH >= band.min && curPH <= band.max) {
      stageLabel = "Endpoint Color Change";
      stageCls = "ok";
    } else if (vb <= 0.001) {
      stageLabel = "Initial Analyte";
    } else if (vb < vEq) {
      if (acidType !== "strong" && Math.abs(vb - vEq / 2) <= Math.max(0.4, vEq * 0.05)) {
        stageLabel = "Half-Equivalence (pH ≈ pKₐ)";
        stageCls = "ok";
      } else if (acidType !== "strong") {
        stageLabel = "Buffer Region";
      }
    } else {
      stageLabel = "Excess Base (Past Eq.)";
    }
    const epBadge = '<span class="lab-status-pill ' + stageCls + '">' + stageLabel + "</span>";

    document.getElementById("titReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Titration Status</span>' + epBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Current pH</div><div class="res-metric-val">' + curPH.toFixed(2) + '</div><div class="res-metric-sub">Analyte V<sub>a</sub> = ' + va.toFixed(0) + " mL</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Equivalence Vol.</div><div class="res-metric-val">' + vEq.toFixed(1) + ' mL</div><div class="res-metric-sub">pH ' + eqPH.toFixed(2) + " at eq.</div></div>" +
      "</div>";
    
    const pkaMap = { acetic: 4.76, formic: 3.75, ammonium: 9.25 };
    if (acidType === "strong") {
      const remPct = Math.max(0, ((ca * va - cb * vb) / (ca * va)) * 100);
      setLabDynamicEq("<span><strong>Reaction:</strong> H<sub>3</sub>O<sup>+</sup> + OH<sup>−</sup> → 2 H<sub>2</sub>O</span><span class='mono'>" + (vb < vEq ? (remPct.toFixed(0) + "% H⁺ unneutralized") : "Excess OH⁻") + "</span>");
    } else {
      const fA = Math.min(1, Math.max(0, vb / vEq));
      const fHA = 1 - fA;
      setLabDynamicEq("<span><strong>Buffer Eq.:</strong> HA + OH<sup>−</sup> ⇌ A<sup>−</sup> + H<sub>2</sub>O (pK<sub>a</sub> " + pkaMap[acidType].toFixed(2) + ")</span><span class='mono'>[HA] " + (fHA * 100).toFixed(0) + "% : [A⁻] " + (fA * 100).toFixed(0) + "%</span>");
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

    document.getElementById("labConceptTitle").textContent = "Acid-Base Equivalence & Half-Equivalence";
    document.getElementById("labConceptText").innerHTML =
      "At half-equivalence (V = ½ V<sub>eq</sub>), [HA] = [A⁻] and pH = pKₐ; weak-acid equivalence lies above pH 7 due to conjugate base hydrolysis.";

    const padL = 52, padR = showDeriv ? 50 : 24, padT = 28, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const toX = function(v) { return padL + (v / maxV) * plotW; };
    const toY = function(p) { return padT + plotH - (Math.max(0, Math.min(14, p)) / 14) * plotH; };

    // Shaded Indicator Transition Band + Weak-Acid Buffer Zone
    ctx.fillStyle = band.fill;
    ctx.fillRect(padL, toY(band.max), plotW, toY(band.min) - toY(band.max));
    if (acidType !== "strong" && pkaMap[acidType]) {
      const pk = pkaMap[acidType];
      ctx.fillStyle = "rgba(59, 130, 246, 0.06)";
      ctx.fillRect(padL, toY(Math.min(14, pk + 1)), plotW, toY(Math.max(0, pk - 1)) - toY(Math.min(14, pk + 1)));
    }

    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.font = "600 10.5px Inter, sans-serif";
    ctx.fillStyle = textColor;
    ctx.textAlign = "right";
    for (let p = 0; p <= 14; p += 2) {
      const y = toY(p);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
      ctx.fillText(String(p), padL - 7, y + 3.5);
    }
    ctx.textAlign = "center";
    const vStep = maxV > 200 ? 50 : (maxV > 80 ? 20 : 10);
    for (let v = 0; v <= maxV; v += vStep) {
      const x = toX(v);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(String(v), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Added NaOH Titrant (mL)", "Solution pH", textColor);

    if (vEq <= maxV) {
      const eqX = toX(vEq), eqY = toY(eqPH);
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "#d97706";
      ctx.beginPath(); ctx.moveTo(eqX, padT); ctx.lineTo(eqX, padT + plotH); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#d97706";
      ctx.beginPath(); ctx.arc(eqX, eqY, 5, 0, Math.PI * 2); ctx.fill();
    }

    let maxD = 0.5;
    if (showDeriv) {
      const derivPts = [];
      const dv = 0.25;
      for (let v = dv; v <= maxV - dv; v += dv) {
        const d = Math.abs(computeTitrationPH(acidType, ca, va, cb, v + dv) - computeTitrationPH(acidType, ca, va, cb, v - dv)) / (2 * dv);
        derivPts.push({ v: v, d: d });
        if (d > maxD) maxD = d;
      }
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      derivPts.forEach(function(pt, idx) {
        const x = toX(pt.v), y = padT + plotH - (pt.d / maxD) * (plotH * 0.85);
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, 0, maxD / 0.85, "ΔpH/ΔV", "#2563eb", 4);
    }

    drawLabGhostCurve(ctx, toX, toY);

    const curvePts = [];
    ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let v = 0; v <= maxV; v += 0.25) {
      const ph = computeTitrationPH(acidType, ca, va, cb, v);
      curvePts.push({ x: v, y: ph });
      const x = toX(v), y = toY(ph);
      if (v === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    vlabState.ghostCandidate = { lab: "titration", label: "Baseline Curve", points: curvePts };

    const curX = toX(Math.min(maxV, vb)), curY = toY(curPH);
    ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
    ctx.beginPath(); ctx.arc(curX, curY, 6, 0, Math.PI * 2); ctx.fill();

    ctx.font = "600 10px Inter, sans-serif";
    ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.fillText("— pH", padL + 4, 14);
    if (showDeriv) {
      ctx.fillStyle = "#2563eb"; ctx.fillText("— ΔpH/ΔV", padL + 44, 14);
      ctx.fillStyle = "#d97706"; ctx.fillText("● Vₑq", padL + 108, 14);
    } else {
      ctx.fillStyle = textColor; ctx.fillText("Band: " + band.name, padL + 44, 14);
    }

    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const hv = Math.max(0, Math.min(maxV, ((px - padL) / plotW) * maxV));
      const hph = computeTitrationPH(acidType, ca, va, cb, hv);
      const hd = Math.abs(computeTitrationPH(acidType, ca, va, cb, hv + 0.25) - computeTitrationPH(acidType, ca, va, cb, Math.max(0, hv - 0.25))) / 0.5;
      return {
        x: toX(hv), y: toY(hph), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
        lines: ["V = " + hv.toFixed(1) + " mL", "pH = " + hph.toFixed(2)].concat(showDeriv ? ["ΔpH/ΔV = " + hd.toFixed(2)] : [])
      };
    };
    vlabState.clickSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
      const hv = Math.max(0, Math.min(maxV, ((px - padL) / plotW) * maxV));
      document.getElementById("titVol").value = hv.toFixed(1);
      document.getElementById("titVolNum").value = hv.toFixed(1);
      renderActiveVLab();
    };

    const tBufBtn = document.getElementById("titToBufferBtn");
    if (tBufBtn) {
      const isStrong = acidType === "strong";
      tBufBtn.disabled = isStrong;
      tBufBtn.title = isStrong ? "Select a weak acid (Acetic, Formic, or Ammonium) to prepare a buffer" : "Open Buffer Prep at this pH";
      const lblSpan = tBufBtn.querySelector("span");
      if (lblSpan) lblSpan.textContent = isStrong ? "Buffer Prep (Weak Acid Only)" : "Buffer at Current pH";
    }
  }
  
  function renderBeerLab(ctx, W, H, textColor, gridColor) {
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
        '<div class="res-metric"><div class="res-metric-label">Computed Conc.</div><div class="res-metric-val">' + (hasUnk ? (belowBlank ? "&lt; 0 " + unit : unkConcOrig.toFixed(2) + " " + unit) : "—") + '</div>' +
          (dilFactor > 1 && hasUnk && !belowBlank ? '<div class="res-metric-sub">Cuvette: ' + unkConcRaw.toFixed(2) + " " + unit + " (×" + dilFactor + ")</div>" : "") + "</div>" +
        '<div class="res-metric"><div class="res-metric-label">R² / LOD &amp; LOQ</div><div class="res-metric-val">' + r2.toFixed(5) + '</div><div class="res-metric-sub">LOD ' + lod.toFixed(2) + " • LOQ " + loq.toFixed(2) + " " + unit + "</div></div>" +
      "</div>" +
      '<div class="res-note">Fit: <strong>A = ' + slope.toFixed(5) + "·C " + signStr + "</strong>" +
        (unit !== "mg/L" ? " • ε ≈ " + formatLabNumberHtml(epsEst, 2) + " M⁻¹·cm⁻¹" : "") + "</div>";
    
    setLabDynamicEq(
      "<span><strong>Beer–Lambert:</strong> A = " + slope.toFixed(4) + "·C " + signStr + "</span>" +
      '<span class="mono">b = ' + pathLen.toFixed(1) + " cm" + (unit !== "mg/L" ? " • ε ≈ " + formatLabNumberHtml(epsEst, 2) + " M⁻¹·cm⁻¹" : "") + "</span>"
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

    const padL = 56, padR = 24, padT = 28, padB = 40;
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

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";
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

    ctx.font = "600 10px Inter, sans-serif";
    ctx.fillStyle = "#2563eb"; ctx.fillText("— OLS Fit (R²=" + r2.toFixed(4) + ")", padL + 4, 14);
    if (maxA > 1.5) { ctx.fillStyle = "#dc2626"; ctx.fillText("Stray Light (A>1.5)", padL + 146, 14); }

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
