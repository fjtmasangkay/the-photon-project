"use strict";

  const basicsState = {
    progress: null,
    currentTask: null,
    eyeOffset: 0.45,       // deliberately starts off eye-level so users practice leveling!
    fillVal: 22.0,         // used for volumetric flask fill-to-line task
    usedHint: false,
    graded: false,
    lastResult: null,
    sessionRight: 0,
    sessionTotal: 0,
    sessionStreak: 0,
    taskSeq: 0
  };

  function defaultBasicsProgress() {
    const out = {};
    BASICS_MODULES.forEach(function(m) {
      out[m.key] = { attempts: 0, correct: 0, streak: 0, bestStreak: 0, cleared: false };
    });
    return out;
  }

  function loadBasicsProgress() {
    try {
      const raw = JSON.parse(localStorage.getItem(BASICS_STORAGE_KEY) || "null");
      const base = defaultBasicsProgress();
      if (raw && typeof raw === "object") {
        BASICS_MODULES.forEach(function(m) {
          if (raw[m.key] && typeof raw[m.key] === "object") {
            base[m.key] = Object.assign(base[m.key], raw[m.key]);
          }
        });
      }
      basicsState.progress = base;
    } catch (e) {
      basicsState.progress = defaultBasicsProgress();
    }
  }

  function saveBasicsProgress() {
    try {
      localStorage.setItem(BASICS_STORAGE_KEY, JSON.stringify(basicsState.progress));
    } catch (e) {}
  }

  function countDecimalPlaces(str) {
    const s = String(str || "").trim().replace(/\s*mL$/i, "");
    if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
    const dot = s.indexOf(".");
    return dot < 0 ? 0 : (s.length - dot - 1);
  }

  function randomEyeOffset() {
    const sign = Math.random() < 0.5 ? -1 : 1;
    return +(sign * (0.35 + Math.random() * 0.45)).toFixed(2);
  }

  function generateGlasswareTask() {
    basicsState.taskSeq += 1;
    // Rotate cleanly: burette, cylinder, flask (or randomized after first 3)
    const r = basicsState.taskSeq <= 3 ? (basicsState.taskSeq - 1) : Math.floor(Math.random() * 4);

    if (r === 2) {
      // Volumetric Flask fill-to-line (TC 20 °C)
      const sizes = [25, 50, 100, 250];
      const vol = sizes[Math.floor(Math.random() * sizes.length)];
      return {
        type: "flask_fill",
        title: "Volumetric Flask (" + vol + " mL, TC 20 °C)",
        vol: vol,
        targetOffset: 0, // 0 = exact etched ring
        hint: "Level your eye first, then fill until the bottom of the concave meniscus sits right on top of the etched calibration line.",
        why: "Volumetric flasks are calibrated To Contain (TC) at 20 °C; the bottom of the concave meniscus must rest tangent to the etched line when viewed at eye level."
      };
    }

    const spec = r === 0
      ? GLASSWARE_SPECS[0]
      : GLASSWARE_SPECS[1 + Math.floor(Math.random() * (GLASSWARE_SPECS.length - 1))];

    const margin = spec.minorStep * 3;
    const lo = spec.min + margin + (spec.kind === "cylinder" ? spec.majorStep * 0.5 : spec.majorStep);
    const hi = spec.max - margin - (spec.kind === "cylinder" ? spec.majorStep * 0.5 : spec.majorStep);
    let val = lo + Math.random() * Math.max(spec.minorStep * 5, hi - lo);

    // 35% chance to land EXACTLY on a minor tick (trailing-zero sig-fig check!)
    const onTick = Math.random() < 0.35;
    if (onTick) {
      val = Math.round(val / spec.minorStep) * spec.minorStep;
    } else {
      const estStep = Math.pow(10, -spec.decimals);
      val = Math.round(val / estStep) * estStep;
    }
    val = +val.toFixed(spec.decimals);

    return {
      type: "read_scale",
      spec: spec,
      trueVal: val,
      onTick: onTick,
      title: spec.title,
      hint: spec.hint,
      why: spec.why
    };
  }

  function startNewGlasswareTask() {
    basicsState.currentTask = generateGlasswareTask();
    basicsState.eyeOffset = randomEyeOffset();
    basicsState.fillVal = 12 + Math.random() * 26; // starts well below mark (50 = etched line)
    basicsState.usedHint = false;
    basicsState.graded = false;
    basicsState.lastResult = null;
    const inp = document.getElementById("basicsAnswerInput");
    if (inp) { inp.value = ""; inp.disabled = false; }
    const btn = document.getElementById("basicsSubmitBtn");
    if (btn) btn.textContent = "Check Answer";
    renderBasicsLab();
  }

  function buildScaleSvg(task) {
    const spec = task.spec;
    const dark = Boolean(ptState.darkMode);
    const fg = dark ? "#e2e8f0" : "#1e293b";
    const muted = dark ? "#94a3b8" : "#64748b";
    const bg = dark ? "#0f172a" : "#ffffff";
    const glassStroke = dark ? "#cbd5e1" : "#334155";
    const liqFill = dark ? "rgba(56, 189, 248, 0.42)" : "rgba(56, 189, 248, 0.50)";
    const liqEdge = "rgba(14, 165, 233, 0.96)";

    const W = 440, H = 290;
    const tubeL = 138, tubeR = 232, tubeW = tubeR - tubeL;
    const topY = 24, botY = 266, plotH = botY - topY;
    const centerY = topY + plotH * 0.50;
    const span = spec.viewHalfSpan * 2;
    const pxPerUnit = plotH / span;

    // Map value -> Y coordinate (burette reads downward, cylinder reads upward)
    const valToY = function(v) {
      return spec.readsDown
        ? centerY + (v - task.trueVal) * pxPerUnit
        : centerY - (v - task.trueVal) * pxPerUnit;
    };

    const menY = valToY(task.trueVal); // bottom of concave meniscus sits exactly at centerY
    const menRimY = menY - 12;
    const eyeOff = basicsState.eyeOffset;
    const isLevel = Math.abs(eyeOff) <= 0.14;
    const eyeX = 352;
    const eyeY = menY - eyeOff * 68;
    // Project sightline from eye through meniscus bottom center to left scale wall
    const menMidX = (tubeL + tubeR) / 2;
    const slope = (menY - eyeY) / (menMidX - eyeX);
    const scaleProjY = menY + slope * (tubeL - menMidX);
    const sightCol = isLevel ? "#16a34a" : "#d97706";

    const vMin = Math.max(spec.min, Math.floor((task.trueVal - spec.viewHalfSpan * 1.15) / spec.minorStep) * spec.minorStep);
    const vMax = Math.min(spec.max, Math.ceil((task.trueVal + spec.viewHalfSpan * 1.15) / spec.minorStep) * spec.minorStep);
    const nTicks = Math.round((vMax - vMin) / spec.minorStep);

    let ticks = "";
    for (let i = 0; i <= nTicks; i++) {
      const v = +(vMin + i * spec.minorStep).toFixed(4);
      const y = valToY(v);
      if (y < topY + 2 || y > botY - 2) continue;

      const isMajor = Math.abs(Math.round(v / spec.majorStep) * spec.majorStep - v) < 1e-4;
      const isHalf = !isMajor && Math.abs(Math.round(v / spec.halfStep) * spec.halfStep - v) < 1e-4;
      const len = isMajor ? 42 : (isHalf ? 27 : 15);
      const sw = isMajor ? 1.9 : (isHalf ? 1.4 : 1.0);
      ticks += '<line x1="' + (tubeL + 1) + '" y1="' + y.toFixed(1) + '" x2="' + (tubeL + len) + '" y2="' + y.toFixed(1) + '" stroke="' + fg + '" stroke-width="' + sw + '" opacity="' + (isMajor ? "0.95" : (isHalf ? "0.85" : "0.68")) + '"/>';
      if (isMajor) {
        ticks += '<text x="' + (tubeL - 12) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="13" font-weight="800" font-family="JetBrains Mono, monospace" fill="' + fg + '">' + v.toFixed(0) + "</text>";
      }
    }

    // Subtle direction arrow next to numbers (helps students spot downward burette vs upward cylinder)
    const dirArrow = spec.readsDown
      ? '<text x="64" y="42" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">0 ↑</text><text x="64" y="256" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">50 ↓</text>'
      : '<text x="64" y="42" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">' + spec.max + ' ↑</text><text x="64" y="256" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">0 ↓</text>';

    // Optional post-grading true marker
    let answerLine = "";
    if (basicsState.graded) {
      answerLine = '<line x1="' + (tubeL - 6) + '" y1="' + menY.toFixed(1) + '" x2="' + (tubeR + 6) + '" y2="' + menY.toFixed(1) + '" stroke="#16a34a" stroke-width="2" stroke-dasharray="4,3"/>';
    }

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="basics-svg" role="img" aria-label="' + escapeHtml(spec.title) + ' meniscus reading">' +
      '<defs><clipPath id="bGlassClip"><rect x="' + (tubeL + 1) + '" y="' + topY + '" width="' + (tubeW - 2) + '" height="' + plotH + '"/></clipPath></defs>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + bg + '" rx="8"/>' +
      dirArrow +
      '<g clip-path="url(#bGlassClip)">' +
        '<path d="M' + tubeL + ',' + menRimY.toFixed(1) + ' Q' + menMidX + ',' + (menY + 12).toFixed(1) + ' ' + tubeR + ',' + menRimY.toFixed(1) + ' L' + tubeR + ',' + botY + ' L' + tubeL + ',' + botY + ' Z" fill="' + liqFill + '"/>' +
        '<path d="M' + tubeL + ',' + menRimY.toFixed(1) + ' Q' + menMidX + ',' + (menY + 12).toFixed(1) + ' ' + tubeR + ',' + menRimY.toFixed(1) + '" fill="none" stroke="' + liqEdge + '" stroke-width="2.4"/>' +
        '<line x1="' + (tubeR - 12) + '" y1="' + (topY + 10) + '" x2="' + (tubeR - 12) + '" y2="' + (botY - 10) + '" stroke="#ffffff" stroke-width="4" opacity="0.20" stroke-linecap="round"/>' +
      "</g>" +
      '<rect x="' + tubeL + '" y="' + topY + '" width="' + tubeW + '" height="' + plotH + '" fill="none" stroke="' + glassStroke + '" stroke-width="2.4"/>' +
      ticks +
      answerLine +
      // Parallax sightline & eye icon
      '<line x1="' + eyeX + '" y1="' + eyeY.toFixed(1) + '" x2="' + tubeL + '" y2="' + scaleProjY.toFixed(1) + '" stroke="' + sightCol + '" stroke-width="1.8" stroke-dasharray="5,4"/>' +
      '<circle cx="' + tubeL + '" cy="' + scaleProjY.toFixed(1) + '" r="3.6" fill="' + sightCol + '"/>' +
      '<g transform="translate(' + eyeX + ',' + eyeY.toFixed(1) + ')">' +
        '<path d="M-15,0 Q0,-10 15,0 Q0,10 -15,0 Z" fill="' + (dark ? "#1e293b" : "#f8fafc") + '" stroke="' + sightCol + '" stroke-width="2"/>' +
        '<circle cx="-2" cy="0" r="4" fill="' + sightCol + '"/>' +
      "</g>" +
      '<text x="' + eyeX + '" y="' + (eyeY + 22).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="700" fill="' + sightCol + '">' + (isLevel ? "Eye Level ✓" : (eyeOff > 0 ? "Too High ⚠" : "Too Low ⚠")) + "</text>" +
    "</svg>";
  }

  function buildFlaskFillSvg(task) {
    const dark = Boolean(ptState.darkMode);
    const fg = dark ? "#e2e8f0" : "#1e293b";
    const bg = dark ? "#0f172a" : "#ffffff";
    const glassStroke = dark ? "#cbd5e1" : "#334155";
    const liqFill = dark ? "rgba(56, 189, 248, 0.42)" : "rgba(56, 189, 248, 0.50)";
    const liqEdge = "rgba(14, 165, 233, 0.96)";

    const W = 440, H = 290;
    const neckL = 170, neckR = 230, neckW = neckR - neckL, midX = (neckL + neckR) / 2;
    const lineY = 128; // etched calibration ring
    // fillVal in [0..100], 50 = exact etched line
    const menBottomY = lineY + (50 - basicsState.fillVal) * 2.15;
    const menRimY = menBottomY - 11;
    const eyeOff = basicsState.eyeOffset;
    const isLevel = Math.abs(eyeOff) <= 0.14;
    const eyeX = 342;
    const eyeY = lineY - eyeOff * 62;
    const sightCol = isLevel ? "#16a34a" : "#d97706";

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="basics-svg" role="img" aria-label="Volumetric flask calibration line">' +
      '<defs><clipPath id="bFlaskNeckClip"><path d="M171,22 L229,22 L229,185 C229,205 268,225 276,262 L124,262 C132,225 171,205 171,185 Z"/></clipPath></defs>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + bg + '" rx="8"/>' +
      '<g clip-path="url(#bFlaskNeckClip)">' +
        '<path d="M168,' + menRimY.toFixed(1) + ' Q' + midX + ',' + (menBottomY + 11).toFixed(1) + ' 232,' + menRimY.toFixed(1) + ' L280,265 L120,265 Z" fill="' + liqFill + '"/>' +
        '<path d="M168,' + menRimY.toFixed(1) + ' Q' + midX + ',' + (menBottomY + 11).toFixed(1) + ' 232,' + menRimY.toFixed(1) + '" fill="none" stroke="' + liqEdge + '" stroke-width="2.4"/>' +
        '<line x1="219" y1="30" x2="219" y2="178" stroke="#ffffff" stroke-width="3.5" opacity="0.22" stroke-linecap="round"/>' +
      "</g>" +
      // Flask silhouette
      '<path d="M164,18 L170,26 L170,185 C170,205 131,226 123,262 Q122,272 136,272 L264,272 Q278,272 277,262 C269,226 230,205 230,185 L230,26 L236,18" fill="none" stroke="' + glassStroke + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      // Etched TC calibration line
      '<line x1="' + (neckL - 6) + '" y1="' + lineY + '" x2="' + (neckR + 6) + '" y2="' + lineY + '" stroke="#dc2626" stroke-width="2.2"/>' +
      '<text x="' + (neckL - 14) + '" y="' + (lineY + 4) + '" text-anchor="end" font-size="11" font-weight="800" fill="#dc2626">Etched Line</text>' +
      '<text x="' + midX + '" y="246" text-anchor="middle" font-size="13" font-weight="800" font-family="JetBrains Mono, monospace" fill="' + fg + '">' + task.vol + ' mL</text>' +
      '<text x="' + midX + '" y="261" text-anchor="middle" font-size="9.5" font-weight="700" fill="' + fg + '" opacity="0.8">TC 20 °C • Class A</text>' +
      // Sightline & Eye
      '<line x1="' + eyeX + '" y1="' + eyeY.toFixed(1) + '" x2="' + neckL + '" y2="' + lineY + '" stroke="' + sightCol + '" stroke-width="1.8" stroke-dasharray="5,4"/>' +
      '<g transform="translate(' + eyeX + ',' + eyeY.toFixed(1) + ')">' +
        '<path d="M-15,0 Q0,-10 15,0 Q0,10 -15,0 Z" fill="' + (dark ? "#1e293b" : "#f8fafc") + '" stroke="' + sightCol + '" stroke-width="2"/>' +
        '<circle cx="-2" cy="0" r="4" fill="' + sightCol + '"/>' +
      "</g>" +
      '<text x="' + eyeX + '" y="' + (eyeY + 22).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="700" fill="' + sightCol + '">' + (isLevel ? "Eye Level ✓" : (eyeOff > 0 ? "Too High ⚠" : "Too Low ⚠")) + "</text>" +
    "</svg>";
  }

  function renderBasicsMasteryStrip() {
    const strip = document.getElementById("basicsMasteryStrip");
    if (!strip || !basicsState.progress) return;
    strip.innerHTML = BASICS_MODULES.map(function(m) {
      const p = basicsState.progress[m.key];
      const cls = p.cleared ? "ok" : (m.live ? "warn" : "");
      const txt = p.cleared ? (m.label + " ✓") : (m.live ? (m.label + " " + p.streak + "/" + m.clearTarget) : m.label);
      return '<span class="lab-status-pill ' + cls + '" style="opacity:' + (m.live ? "1" : "0.48") + ';" title="' + escapeHtml(m.title) + (m.live ? (" • Best streak: " + p.bestStreak) : " (Coming soon)") + '"><span>' + txt + "</span></span>";
    }).join("");
  }

  function renderBasicsLab() {
    if (!basicsState.progress) loadBasicsProgress();
    const sub = vlabState.basicsSub || "glassware";
    const stage = document.getElementById("basicsStage");
    const ctrl = document.getElementById("basicsLiveControls");
    const soon = document.getElementById("basicsComingSoonBox");
    const readout = document.getElementById("basicsReadout");
    const conceptT = document.getElementById("labConceptTitle");
    const conceptB = document.getElementById("labConceptText");
    if (!stage) return;

    renderBasicsMasteryStrip();
    setLabDynamicEq("");
    setLabChallenge("", "", null);

    if (sub !== "glassware") {
      const meta = BASICS_MODULES.find(function(m) { return m.key === sub; }) || { title: "Practical Exam" };
      stage.innerHTML =
        '<div class="basics-placeholder">' +
          '<div style="font-size:1.1rem;font-weight:800;margin-bottom:6px;">' + escapeHtml(meta.title) + "</div>" +
          '<p style="font-size:0.84rem;color:var(--text-secondary);max-width:400px;margin:0 auto;">' +
            "This interactive Basics module is queued next in our roadmap. Complete <strong>Glassware &amp; Meniscus</strong> to earn your first bench clearance badge!" +
          "</p>" +
        "</div>";
      if (ctrl) ctrl.style.display = "none";
      if (soon) soon.style.display = "block";
      if (conceptT) conceptT.textContent = meta.title + " (Upcoming Module)";
      if (conceptB) conceptB.textContent = "Upcoming Basics modules will add drag-and-drop safety sorting, an interactive 16-section SDS reader, draft-shield balance & micropipette drills, stats QC, and a red-pen lab notebook editor.";
      return;
    }

    if (ctrl) ctrl.style.display = "block";
    if (soon) soon.style.display = "none";
    if (!basicsState.currentTask) {
      startNewGlasswareTask();
      return;
    }

    const task = basicsState.currentTask;
    const isFlask = task.type === "flask_fill";
    const eyeEl = document.getElementById("basicsEyeSlider");
    const eyeLbl = document.getElementById("basicsEyeLabel");
    if (eyeEl) eyeEl.value = String(basicsState.eyeOffset);
    if (eyeLbl) {
      const absO = Math.abs(basicsState.eyeOffset);
      eyeLbl.textContent = absO <= 0.14 ? "Eye Level ✓" : (basicsState.eyeOffset > 0 ? "Above Eye Level" : "Below Eye Level");
      eyeLbl.style.color = absO <= 0.14 ? "var(--brand-green)" : "#b45309";
    }

    const readWrap = document.getElementById("basicsReadInputWrap");
    const fillWrap = document.getElementById("basicsFillControlsWrap");
    const promptEl = document.getElementById("basicsPromptText");
    if (readWrap) readWrap.style.display = isFlask ? "none" : "block";
    if (fillWrap) fillWrap.style.display = isFlask ? "block" : "none";
    if (promptEl) {
      promptEl.innerHTML = isFlask
        ? ("<strong>" + escapeHtml(task.title) + ":</strong> Level your eye to the calibration ring, then fill until the bottom of the concave meniscus sits tangent to the etched line.")
        : ("<strong>" + escapeHtml(task.title) + ":</strong> Level your eye to eliminate parallax, then type the meniscus reading with the exact precision (" + task.spec.decimals + " decimal " + (task.spec.decimals === 1 ? "place" : "places") + ").");
    }

    const fillSl = document.getElementById("basicsFillSlider");
    if (fillSl && isFlask) fillSl.value = String(basicsState.fillVal.toFixed(1));

    stage.innerHTML =
      '<div class="basics-svg-wrap">' + (isFlask ? buildFlaskFillSvg(task) : buildScaleSvg(task)) + "</div>" +
      '<div class="basics-eye-bar">' +
        '<span style="font-size:0.74rem;font-weight:700;">Eye Level</span>' +
        '<input type="range" id="basicsEyeInline" min="-0.9" max="0.9" step="0.02" value="' + basicsState.eyeOffset + '" aria-label="Adjust eye level to remove parallax">' +
        '<span class="mono" style="font-size:0.72rem;font-weight:700;min-width:96px;text-align:right;color:' + (Math.abs(basicsState.eyeOffset) <= 0.14 ? "var(--brand-green)" : "#b45309") + ';">' + (Math.abs(basicsState.eyeOffset) <= 0.14 ? "Level ✓" : (basicsState.eyeOffset > 0 ? "Too High" : "Too Low")) + "</span>" +
      "</div>";

    const inlineEye = document.getElementById("basicsEyeInline");
    if (inlineEye) {
      inlineEye.addEventListener("input", function() {
        basicsState.eyeOffset = parseFloat(inlineEye.value) || 0;
        if (eyeEl) eyeEl.value = inlineEye.value;
        renderBasicsLab();
      });
    }

    // Score & Streak card
    const p = basicsState.progress.glassware;
    const acc = p.attempts > 0 ? Math.round((p.correct / p.attempts) * 100) : 0;
    const statusPill = basicsState.lastResult
      ? ('<span class="lab-status-pill ' + basicsState.lastResult.cls + '"><span>' + basicsState.lastResult.badge + "</span></span>")
      : (p.cleared ? '<span class="lab-status-pill ok"><span>Badge Cleared ✓</span></span>' : '<span class="lab-status-pill warn"><span>Practice Mode</span></span>');

    if (readout) {
      readout.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Bench Progress</span>' + statusPill +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Accuracy</div><div class="res-metric-val">' + acc + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Streak</div><div class="res-metric-val">' + p.streak + " / " + BASICS_MODULES[0].clearTarget + "</div></div>" +
        "</div>" +
        (basicsState.lastResult ? ('<div class="res-note">' + basicsState.lastResult.detail + "</div>") : "");
    }

    if (conceptT) conceptT.textContent = isFlask ? "Volumetric Flask (TC) & Meniscus Alignment" : "Reading Menisci, Parallax Error & Significant Figures";
    if (conceptB) conceptB.innerHTML = isFlask ? task.why : (task.spec.readsDown
      ? "Burettes read <strong>downward</strong> from 0.00 mL at the top. Always keep your eye level with the bottom of the concave meniscus and record <strong>2 decimal places</strong>."
      : "Graduated cylinders read <strong>upward</strong> from the base. Eliminate parallax first, then read the lowest curve of the meniscus and estimate one uncertain digit past the smallest tick.");
  }

  function gradeGlasswareSubmission() {
    const task = basicsState.currentTask;
    if (!task) return;
    if (basicsState.graded) {
      startNewGlasswareTask();
      return;
    }

    const eyeOk = Math.abs(basicsState.eyeOffset) <= 0.14;
    const p = basicsState.progress.glassware;
    let passed = false;
    let badge = "Try Again";
    let cls = "bad";
    let detail = "";

    if (task.type === "flask_fill") {
      const diff = Math.abs(basicsState.fillVal - 50);
      if (!eyeOk) {
        badge = "Parallax Error";
        cls = "warn";
        detail = "Your eye was <strong>" + (basicsState.eyeOffset > 0 ? "above" : "below") + "</strong> the etched line. Align to eye level first, then adjust the meniscus.";
      } else if (diff <= 1.2) {
        passed = true;
        badge = basicsState.usedHint ? "Exact (Assisted)" : "Dead On ✓";
        cls = "ok";
        detail = "Bottom of the meniscus sits tangent to the " + task.vol + " mL TC line! " + task.why;
      } else if (diff <= 3.0) {
        badge = basicsState.fillVal > 50 ? "Slightly Overfilled" : "Slightly Underfilled";
        cls = "warn";
        detail = (basicsState.fillVal > 50 ? "You went past the etched ring — in a real lab you must discard and re-prepare." : "Just a drop or two short of the etched line.");
      } else {
        badge = basicsState.fillVal > 50 ? "Overfilled" : "Underfilled";
        cls = "bad";
        detail = basicsState.fillVal > 50 ? "Too high above the etched line." : "Fill further until the bottom of the concave meniscus touches the red etched ring.";
      }
    } else {
      const raw = (document.getElementById("basicsAnswerInput")?.value || "").trim();
      const num = parseFloat(raw);
      const dec = countDecimalPlaces(raw);
      const spec = task.spec;
      if (!raw || !Number.isFinite(num)) {
        showPhotonToast("Enter a numeric volume reading first", true);
        return;
      }
      const err = Math.abs(num - task.trueVal);
      if (!eyeOk) {
        badge = "Parallax Error";
        cls = "warn";
        detail = "Level your eye first! Reading from <strong>" + (basicsState.eyeOffset > 0 ? "above" : "below") + "</strong> skews the meniscus sightline on a " + (spec.readsDown ? "downward burette" : "graduated cylinder") + ".";
      } else if (err <= spec.tolExact && dec === spec.decimals) {
        passed = true;
        badge = basicsState.usedHint ? "Exact (Assisted)" : "Exact Reading ✓";
        cls = "ok";
        detail = "True value: <strong>" + task.trueVal.toFixed(spec.decimals) + " mL</strong>. Spot-on precision and sig figs!";
      } else if (err <= spec.tolExact && dec !== spec.decimals) {
        badge = "Wrong Sig Figs";
        cls = "warn";
        detail = "Right spot, wrong precision! Report <strong>" + task.trueVal.toFixed(spec.decimals) + " mL</strong> (" + spec.decimals + " decimal " + (spec.decimals === 1 ? "place" : "places") + (task.onTick ? ", keep the trailing zero!" : ".") + ")";
      } else if (err <= spec.tolClose) {
        badge = "Close — Re-read";
        cls = "warn";
        detail = "Close! True reading is <strong>" + task.trueVal.toFixed(spec.decimals) + " mL</strong> (off by " + err.toFixed(spec.decimals) + " mL). Double-check the bottom of the meniscus.";
      } else {
        badge = "Check Scale Direction";
        cls = "bad";
        detail = "True reading: <strong>" + task.trueVal.toFixed(spec.decimals) + " mL</strong>. Remember: " + (spec.readsDown ? "burettes increase <strong>downward</strong> from 0." : "cylinders increase <strong>upward</strong> from 0.");
      }
    }

    p.attempts += 1;
    if (passed) {
      p.correct += 1;
      if (!basicsState.usedHint) {
        p.streak += 1;
        p.bestStreak = Math.max(p.bestStreak, p.streak);
        if (p.streak >= BASICS_MODULES[0].clearTarget && !p.cleared) {
          p.cleared = true;
          showPhotonToast("Glassware & Meniscus Badge Cleared! ✓");
        }
      }
      basicsState.graded = true;
      const inp = document.getElementById("basicsAnswerInput");
      if (inp) inp.disabled = true;
      const btn = document.getElementById("basicsSubmitBtn");
      if (btn) btn.textContent = "Next Problem →";
    } else if (!basicsState.usedHint && cls === "bad") {
      p.streak = 0;
    }

    saveBasicsProgress();
    basicsState.lastResult = { badge: badge, cls: cls, detail: detail };
    renderBasicsLab();
  }

  function setupBasicsLab() {
    loadBasicsProgress();
    onEl("basicsSubmitBtn", "click", gradeGlasswareSubmission);
    onEl("basicsNextBtn", "click", startNewGlasswareTask);
    onEl("basicsHintBtn", "click", function() {
      if (!basicsState.currentTask) return;
      basicsState.usedHint = true;
      basicsState.lastResult = { badge: "Hint Used", cls: "warn", detail: basicsState.currentTask.hint };
      renderBasicsLab();
    });
    onEl("basicsResetProgBtn", "click", function() {
      basicsState.progress = defaultBasicsProgress();
      saveBasicsProgress();
      showPhotonToast("Basics progress reset");
      renderBasicsLab();
    });
    onEl("basicsAnswerInput", "keydown", function(e) {
      if (e.key === "Enter") {
        e.preventDefault();
        gradeGlasswareSubmission();
      }
    });
    onEl("basicsFillSlider", "input", function(e) {
      basicsState.fillVal = parseFloat(e.target.value) || 0;
      renderBasicsLab();
    });
    onEl("basicsAddDropBtn", "click", function() {
      basicsState.fillVal = Math.min(100, basicsState.fillVal + 0.8);
      renderBasicsLab();
    });
    onEl("basicsDumpBtn", "click", function() {
      basicsState.fillVal = 15;
      basicsState.lastResult = null;
      renderBasicsLab();
    });
    onEl("basicsEyeSlider", "input", function(e) {
      basicsState.eyeOffset = parseFloat(e.target.value) || 0;
      renderBasicsLab();
    });
  }
