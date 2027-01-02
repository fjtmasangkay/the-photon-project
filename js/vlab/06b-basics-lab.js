"use strict";

  const basicsState = {
    progress: null,
    lastRenderedSub: "",
    // Active sub-engine inside each unified module
    equipKind: "glassware",   // "glassware" | "balance" | "pipette" | "ph_cal" | "cuvette" | "bunsen"
    safetyKind: "safety",     // "safety" | "sds"
    docsKind: "stats",        // "stats" | "notebook"
    equipPoolSeq: 0,
    safetyPoolSeq: 0,
    docsPoolSeq: 0,
    // Glassware state
    currentTask: null,
    eyeOffset: 0.45,
    fillVal: 22.0,
    // Safety state
    safetyTask: null,
    safetyFoundIds: [],
    wasteSelectedId: null,
    wastePlaced: {},        // { itemId: binId }
    wasteWrongIds: [],
    seqOrder: [],
    seqSplashMsg: "",
    // SDS state
    sdsTask: null,
    sdsOpenSecs: {},        // { "2": true, ... }
    sdsSelectedPics: [],
    // Equipment state
    equipTask: null,
    equipSeq: 0,
    balTimer: null,
    balHasBoat: false,
    balBoatMass: 1.2842,
    balTared: false,
    balTareOffset: 0,
    balSampleMass: 0,
    balDoorClosed: false,
    balSettling: false,
    balSettleTimer: null,
    pipSelected: "p200",
    pipDialVal: 100,
    pipOrder: [],
    pipWarnMsg: "",
    phOrder: [],
    phWarnMsg: "",
    cuvClearFacing: false,
    cuvWiped: false,
    cuvZeroed: false,
    // Bunsen burner state
    bunsenCleared: false,
    bunsenCollarClosed: false,
    bunsenLit: false,
    bunsenBlueCone: false,
    bunsenWarnMsg: "",
    // Shared status
    usedHint: false,
    graded: false,
    lastResult: null,
    taskSeq: 0,
    safetySeq: 0,
    sdsSeq: 0
  };

  function defaultBasicsProgress() {
    const out = {};
    BASICS_MODULES.forEach(function(m) {
      out[m.key] = { attempts: 0, correct: 0, streak: 0, bestStreak: 0, cleared: false };
    });
    return out;
  }

  function purgeLegacyBasicsProgress() {
    if (typeof BASICS_LEGACY_KEYS !== "undefined" && Array.isArray(BASICS_LEGACY_KEYS)) {
      BASICS_LEGACY_KEYS.forEach(function(k) {
        try { localStorage.removeItem(k); } catch (e) {}
      });
    } else {
      try { localStorage.removeItem("photon_basics_progress_v1"); } catch (e) {}
    }
  }

  function loadBasicsProgress() {
    purgeLegacyBasicsProgress();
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

  function shuffleArr(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy;
  }

  function parseCleanNumber(raw, allowPlusMinus) {
    let s = String(raw || "").trim();
    if (!s) return NaN;
    if (allowPlusMinus) s = s.replace(/^±\s*/, "");
    s = s.replace(/\s*(?:mL|g\/L|g|°C|C|%|M|µL|uL)$/i, "").trim();
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function resetBasicsInputs() {
  [
      "basicsAnswerInput", "basicsSdsValInput", "basicsBalReadInput", "basicsNbReportInput",
      "bStatMean", "bStatSd", "bStatRsd", "bStatExp", "bStatBias", "bStatU"
    ].forEach(function(id) {
      const el = document.getElementById(id);
      if (el) { el.value = ""; el.disabled = false; }
    });
    const secEl = document.getElementById("basicsSdsSecSelect");
    if (secEl) secEl.value = "";
  }

  function bIcon(name) {
    return (typeof UI_ICONS !== "undefined" && UI_ICONS[name]) ? UI_ICONS[name] : "";
  }

  function getActiveBasicsCtx() {
    const rawSub = vlabState.basicsSub || "equip";
    const isExamActive = rawSub === "exam" && basicsState.examActive && !basicsState.examDone;
    const examItem = isExamActive ? basicsState.examQueue[basicsState.examIdx] : null;
    const modKey = isExamActive ? (examItem ? examItem.sub : "equip") : rawSub;
    let kind = "glassware";
    if (isExamActive && examItem && examItem.kind) {
      kind = examItem.kind;
    } else if (modKey === "equip") {
      kind = basicsState.equipKind || "glassware";
    } else if (modKey === "safety") {
      kind = basicsState.safetyKind || "safety";
    } else if (modKey === "docs") {
      kind = basicsState.docsKind || "stats";
    }
    return { rawSub: rawSub, isExamActive: isExamActive, examItem: examItem, modKey: modKey, kind: kind };
  }

  function getActiveBasicsTask(kind) {
    if (kind === "glassware") return basicsState.currentTask;
    if (kind === "safety") return basicsState.safetyTask;
    if (kind === "sds") return basicsState.sdsTask;
    if (kind === "balance" || kind === "pipette" || kind === "ph_cal" || kind === "cuvette" || kind === "bunsen") return basicsState.equipTask;
    if (kind === "stats") return basicsState.statsTask;
    if (kind === "notebook") return basicsState.nbTask;
    return null;
  }

  function renderExamProgressBarHtml() {
    if (vlabState.basicsSub !== "exam" || !basicsState.examActive || basicsState.examDone) return "";
    const total = basicsState.examQueue.length;
    const cur = basicsState.examIdx;
    let segs = "";
    for (let i = 0; i < total; i++) {
      let bg = "var(--border-color)";
      if (i < basicsState.examScores.length) bg = basicsState.examScores[i] ? "#16a34a" : "#dc2626";
      else if (i === cur) bg = "#d97706";
      segs += '<div style="flex:1;height:6px;border-radius:99px;background:' + bg + ';transition:background 0.2s;"></div>';
    }
    return '<div style="margin-bottom:10px;padding:8px 10px;border:1px solid var(--border-color);border-radius:8px;background:var(--bg-secondary);">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;font-size:0.72rem;font-weight:800;margin-bottom:6px;">' +
        '<span>PRACTICAL EXAM • QUESTION ' + (cur + 1) + " OF " + total + "</span>" +
        '<span class="mono" style="color:#b45309;">HINTS LOCKED</span>' +
      "</div>" +
      '<div style="display:flex;gap:4px;">' + segs + "</div>" +
    "</div>";
  }

  function awardBasicsAttempt(moduleKey, passed, badge, cls, detail, allowRetry) {
    const isExam = vlabState.basicsSub === "exam" && basicsState.examActive && !basicsState.examDone;
    if (isExam) {
      basicsState.examScores[basicsState.examIdx] = Boolean(passed);
      basicsState.graded = true;
      const isLast = basicsState.examIdx >= basicsState.examQueue.length - 1;
      const btn = document.getElementById("basicsSubmitBtn");
      if (btn) btn.innerHTML = (isLast ? "Finish Exam " : "Next Question ") + bIcon("arrowRight");
      const skipBtn = document.getElementById("basicsNextBtn");
      if (skipBtn) skipBtn.style.display = "none";
      basicsState.lastResult = {
        badge: (passed ? ("Recorded " + bIcon("check")) : ("Missed " + bIcon("close"))),
        cls: passed ? "ok" : "bad",
        detail: detail
      };
      renderBasicsLab();
      return;
    }
    const p = basicsState.progress[moduleKey];
    if (!p) return;
    const modMeta = BASICS_MODULES.find(function(m) { return m.key === moduleKey; }) || { title: moduleKey, clearTarget: 7 };
    p.attempts += 1;
    if (passed) {
      p.correct += 1;
      if (!basicsState.usedHint) {
        p.streak = Math.min(modMeta.clearTarget, p.streak + 1);
        p.bestStreak = Math.max(p.bestStreak, p.streak);
        if (p.streak >= modMeta.clearTarget && !p.cleared) {
          p.cleared = true;
          showPhotonToast(modMeta.title + " Badge Cleared! ✓");
        }
      }
      basicsState.graded = true;
      const btn = document.getElementById("basicsSubmitBtn");
      if (btn) btn.innerHTML = "Next Problem " + bIcon("arrowRight");
      const skipBtn = document.getElementById("basicsNextBtn");
      if (skipBtn) skipBtn.style.display = "none";
    } else if (!basicsState.usedHint && cls === "bad" && !allowRetry) {
      // -1 on hard miss (floored at 0)
      p.streak = Math.max(0, p.streak - 1);
    }
    saveBasicsProgress();
    basicsState.lastResult = { badge: badge, cls: cls, detail: detail };
    renderBasicsLab();
  }

  /* ================= GLASSWARE & MENISCUS ================= */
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

  function generateGlasswareTask(forcedType) {
    basicsState.taskSeq += 1;
    let mode = forcedType;
    if (!mode) {
      const pool = ["burette", "mohr_pipette", "cylinder", "flask_fill", "transfer_pip_fill"];
      mode = pool[Math.floor(Math.random() * pool.length)];
    }

    if (mode === "flask_fill") {
      const sizes = [25, 50, 100, 250];
      const vol = sizes[Math.floor(Math.random() * sizes.length)];
      return {
        type: "flask_fill",
        title: "Volumetric Flask (" + vol + " mL, TC 20 °C)",
        vol: vol,
        hint: "Level your eye first, then fill until the bottom of the concave meniscus sits right on top of the etched calibration line.",
        why: "Volumetric flasks are calibrated To Contain (TC) at 20 °C; the bottom of the concave meniscus must rest tangent to the etched line when viewed at eye level."
      };
    }

    if (mode === "transfer_pip_fill") {
      const vols = (typeof BASICS_TRANSFER_PIP_VOLS !== "undefined" && BASICS_TRANSFER_PIP_VOLS.length)
        ? BASICS_TRANSFER_PIP_VOLS
        : [5, 10, 20, 25];
      const vol = vols[Math.floor(Math.random() * vols.length)];
      return {
        type: "transfer_pip_fill",
        title: "Volumetric Transfer Pipette (" + vol + " mL, TD 20 °C)",
        vol: vol,
        hint: "Level your eye with the etched ring on the upper stem, then draw liquid until the bottom of the concave meniscus rests tangent to the line.",
        why: "Class A volumetric (transfer) pipettes are calibrated To Deliver (TD) a single exact volume at 20 °C; do not blow out the tiny residual drop left in the tip."
      };
    }

    let spec = GLASSWARE_SPECS[0];
    if (mode === "burette") {
      spec = GLASSWARE_SPECS.find(function(s) { return s.kind === "burette"; }) || GLASSWARE_SPECS[0];
    } else if (mode === "mohr_pipette") {
      spec = GLASSWARE_SPECS.find(function(s) { return s.kind === "mohr_pipette"; }) || GLASSWARE_SPECS[0];
    } else if (mode === "cylinder") {
      const cyls = GLASSWARE_SPECS.filter(function(s) { return s.kind === "cylinder"; });
      spec = cyls.length ? cyls[Math.floor(Math.random() * cyls.length)] : GLASSWARE_SPECS[1];
    }

    const margin = spec.minorStep * 3;
    const lo = spec.min + margin + (spec.kind === "cylinder" ? spec.majorStep * 0.5 : spec.majorStep);
    const hi = spec.max - margin - (spec.kind === "cylinder" ? spec.majorStep * 0.5 : spec.majorStep);
    let val = lo + Math.random() * Math.max(spec.minorStep * 5, hi - lo);
    const onTick = Math.random() < 0.35;
    if (onTick) {
      val = Math.round(val / spec.minorStep) * spec.minorStep;
    } else {
      const estStep = Math.pow(10, -spec.decimals);
      val = Math.round(val / estStep) * estStep;
    }
    val = +val.toFixed(spec.decimals);
    return { type: "read_scale", spec: spec, trueVal: val, onTick: onTick, title: spec.title, hint: spec.hint, why: spec.why };
  }

  function startNewGlasswareTask(forcedType) {
    stopBasicsEquipTimer();
    basicsState.equipKind = "glassware";
    basicsState.currentTask = generateGlasswareTask(forcedType);
    basicsState.eyeOffset = randomEyeOffset();
    basicsState.fillVal = 12 + Math.random() * 26;
    basicsState.usedHint = false;
    basicsState.graded = false;
    basicsState.lastResult = null;
    resetBasicsInputs();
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
    const W = 440, H = 290, tubeL = 138, tubeR = 232, tubeW = tubeR - tubeL;
    const topY = 24, botY = 266, plotH = botY - topY, centerY = topY + plotH * 0.50;
    const pxPerUnit = plotH / (spec.viewHalfSpan * 2);
    const valToY = function(v) {
      return spec.readsDown ? centerY + (v - task.trueVal) * pxPerUnit : centerY - (v - task.trueVal) * pxPerUnit;
    };
    const menY = valToY(task.trueVal);
    const menRimY = menY - 5;
    const menMidX = (tubeL + tubeR) / 2;
    const vMin = Math.max(spec.min, Math.floor((task.trueVal - spec.viewHalfSpan * 1.15) / spec.minorStep) * spec.minorStep);
    const vMax = Math.min(spec.max, Math.ceil((task.trueVal + spec.viewHalfSpan * 1.15) / spec.minorStep) * spec.minorStep);
    const nTicks = Math.round((vMax - vMin) / spec.minorStep);
    let ticks = "";
    for (let i = 0; i <= nTicks; i++) {
      const v = +(vMin + i * spec.minorStep).toFixed(4), y = valToY(v);
      if (y < topY + 2 || y > botY - 2) continue;
      const isMajor = Math.abs(Math.round(v / spec.majorStep) * spec.majorStep - v) < 1e-4;
      const isHalf = !isMajor && Math.abs(Math.round(v / spec.halfStep) * spec.halfStep - v) < 1e-4;
      const lenL = isMajor ? 42 : (isHalf ? 27 : 15), sw = isMajor ? 1.9 : (isHalf ? 1.4 : 1.0);
      const lenR = isMajor ? 16 : (isHalf ? 10 : 6), op = isMajor ? "0.95" : (isHalf ? "0.85" : "0.68");
      ticks += '<line x1="' + (tubeL + 1) + '" y1="' + y.toFixed(1) + '" x2="' + (tubeL + lenL) + '" y2="' + y.toFixed(1) + '" stroke="' + fg + '" stroke-width="' + sw + '" opacity="' + op + '"/>';
      ticks += '<line x1="' + (tubeR - lenR) + '" y1="' + y.toFixed(1) + '" x2="' + (tubeR - 1) + '" y2="' + y.toFixed(1) + '" stroke="' + fg + '" stroke-width="' + sw + '" opacity="' + op + '"/>';
      if (isMajor) ticks += '<text x="' + (tubeL - 12) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="13" font-weight="800" font-family="'IBM Plex Mono', monospace" fill="' + fg + '">' + v.toFixed(0) + "</text>";
    }
    const dirArrow = spec.readsDown
      ? '<text x="64" y="42" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">' + spec.min + ' ↑</text><text x="64" y="256" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">' + spec.max + ' ↓</text>'
      : '<text x="64" y="42" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">' + spec.max + ' ↑</text><text x="64" y="256" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">' + spec.min + ' ↓</text>';
    const readCard =
      '<g opacity="0.96">' +
        '<rect x="' + (tubeL - 10) + '" y="' + (menY - 26).toFixed(1) + '" width="' + (tubeW + 20) + '" height="56" rx="4" fill="' + (dark ? "#1e293b" : "#f8fafc") + '" stroke="' + (dark ? "#64748b" : "#94a3b8") + '" stroke-width="1.2"/>' +
        '<rect x="' + (tubeL - 8) + '" y="' + (menY + 4).toFixed(1) + '" width="' + (tubeW + 16) + '" height="16" fill="' + (dark ? "#020617" : "#0f172a") + '" opacity="0.88"/>' +
      "</g>";
    const levelRail =
      '<line x1="352" y1="' + (menY - 66).toFixed(1) + '" x2="352" y2="' + (menY + 66).toFixed(1) + '" stroke="' + muted + '" stroke-width="1.2" stroke-dasharray="3,3" opacity="0.55"/>' +
      '<line x1="344" y1="' + menY.toFixed(1) + '" x2="360" y2="' + menY.toFixed(1) + '" stroke="#16a34a" stroke-width="1.6" opacity="0.75"/>' +
      '<text x="364" y="' + (menY + 3).toFixed(1) + '" font-size="8.5" font-weight="700" fill="#16a34a" opacity="0.82">Level</text>';
    const answerLine = basicsState.graded
      ? '<line x1="' + (tubeL - 6) + '" y1="' + menY.toFixed(1) + '" x2="' + (tubeR + 6) + '" y2="' + menY.toFixed(1) + '" stroke="#16a34a" stroke-width="2" stroke-dasharray="4,3"/>' +
        '<rect x="8" y="' + (menY - 11).toFixed(1) + '" width="92" height="22" rx="5" fill="' + (dark ? "#14532d" : "#dcfce7") + '" stroke="#16a34a" stroke-width="1.2"/>' +
        '<text x="54" y="' + (menY + 3.5).toFixed(1) + '" text-anchor="middle" font-size="9" font-weight="800" font-family="'IBM Plex Mono', monospace" fill="' + (dark ? "#86efac" : "#15803d") + '">True: ' + task.trueVal.toFixed(spec.decimals) + " mL</text>"
      : "";
    const vesselAccent = spec.kind === "cylinder"
      ? '<path d="M' + (tubeL - 10) + ',' + topY + ' Q' + (tubeL - 2) + ',' + (topY + 4) + ' ' + tubeL + ',' + topY + '" fill="none" stroke="' + glassStroke + '" stroke-width="2.2"/>' +
        '<path d="M' + tubeR + ',' + topY + ' Q' + (tubeR + 2) + ',' + (topY + 4) + ' ' + (tubeR + 10) + ',' + topY + '" fill="none" stroke="' + glassStroke + '" stroke-width="2.2"/>' +
        '<polygon points="' + (tubeL - 18) + ',' + (botY + 12) + ' ' + (tubeR + 18) + ',' + (botY + 12) + ' ' + (tubeR + 6) + ',' + botY + ' ' + (tubeL - 6) + ',' + botY + '" fill="' + (dark ? "#334155" : "#e2e8f0") + '" stroke="' + glassStroke + '" stroke-width="1.8"/>'
      : (spec.kind === "mohr_pipette"
        ? '<path d="M' + tubeL + ',' + botY + ' L' + (menMidX - 10) + ',' + (botY + 18) + ' M' + tubeR + ',' + botY + ' L' + (menMidX + 10) + ',' + (botY + 18) + '" stroke="' + glassStroke + '" stroke-width="2" fill="none"/>' +
          '<text x="64" y="150" text-anchor="middle" font-size="8.5" font-weight="800" fill="' + muted + '">TD 20 °C</text>'
        : '<text x="64" y="150" text-anchor="middle" font-size="8.5" font-weight="800" fill="' + muted + '">Class A</text>');
    return '<svg id="bScaleSvg" data-seq="' + basicsState.taskSeq + '" data-graded="' + (basicsState.graded ? 1 : 0) + '" data-dark="' + (dark ? 1 : 0) + '" viewBox="0 0 ' + W + ' ' + H + '" class="basics-svg" role="img" aria-label="' + escapeHtml(spec.title) + ' meniscus reading">' +
      '<defs><clipPath id="bGlassClip"><rect x="' + (tubeL + 1) + '" y="' + topY + '" width="' + (tubeW - 2) + '" height="' + plotH + '"/></clipPath></defs>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + bg + '" rx="8"/>' + dirArrow + readCard +
      '<g clip-path="url(#bGlassClip)">' +
        '<path d="M' + tubeL + ',' + menRimY.toFixed(1) + ' Q' + menMidX + ',' + (menY + 5).toFixed(1) + ' ' + tubeR + ',' + menRimY.toFixed(1) + ' L' + tubeR + ',' + botY + ' L' + tubeL + ',' + botY + ' Z" fill="' + liqFill + '"/>' +
        '<path d="M' + tubeL + ',' + menRimY.toFixed(1) + ' Q' + menMidX + ',' + (menY + 5).toFixed(1) + ' ' + tubeR + ',' + menRimY.toFixed(1) + '" fill="none" stroke="' + liqEdge + '" stroke-width="2.2"/>' +
        '<line x1="' + (tubeR - 12) + '" y1="' + (topY + 10) + '" x2="' + (tubeR - 12) + '" y2="' + (botY - 10) + '" stroke="#ffffff" stroke-width="4" opacity="0.20" stroke-linecap="round"/>' +
      "</g>" +
      '<rect x="' + tubeL + '" y="' + topY + '" width="' + tubeW + '" height="' + plotH + '" fill="none" stroke="' + glassStroke + '" stroke-width="2.4"/>' +
      ticks + vesselAccent + answerLine + levelRail +
      '<g id="bScaleApparentGroup" style="display:none;">' +
        '<line x1="' + (tubeL - 6) + '" y1="0" x2="' + (tubeR + 6) + '" y2="0" stroke="#d97706" stroke-width="1.6" stroke-dasharray="3,3" opacity="0.75"/>' +
        '<rect id="bScaleApparentBox" x="' + (tubeR + 8) + '" y="-10" width="98" height="19" rx="4" fill="' + (dark ? "rgba(120,53,15,0.85)" : "rgba(254,243,199,0.94)") + '" stroke="#d97706" stroke-width="1"/>' +
        '<text id="bScaleApparentText" x="' + (tubeR + 57) + '" y="3" text-anchor="middle" font-size="8.2" font-weight="800" font-family="'IBM Plex Mono', monospace" fill="' + (dark ? "#fde68a" : "#92400e") + '"></text>' +
      "</g>" +
      '<line id="bScaleShiftBar" x1="' + (tubeL - 4) + '" y1="' + menY.toFixed(1) + '" x2="' + (tubeL - 4) + '" y2="' + menY.toFixed(1) + '" stroke="#d97706" stroke-width="3.2" stroke-linecap="round" style="display:none;"/>' +
      '<line id="bScaleSightLine" x1="352" y1="' + menY.toFixed(1) + '" x2="' + tubeL + '" y2="' + menY.toFixed(1) + '" stroke="#d97706" stroke-width="1.8" stroke-dasharray="5,4"/>' +
      '<circle id="bScaleMenDot" cx="' + menMidX + '" cy="' + menY.toFixed(1) + '" r="3.4" fill="none" stroke="#d97706" stroke-width="1.4" opacity="0.82"/>' +
      '<circle id="bScaleSightDot" cx="' + tubeL + '" cy="' + menY.toFixed(1) + '" r="3.6" fill="#d97706"/>' +
      '<g id="bScaleEyeGroup" transform="translate(352,' + menY.toFixed(1) + ')"><path id="bScaleEyePath" d="M-15,0 Q0,-10 15,0 Q0,10 -15,0 Z" fill="' + (dark ? "#1e293b" : "#f8fafc") + '" stroke="#d97706" stroke-width="2"/><circle id="bScaleEyePupil" cx="-2" cy="0" r="4" fill="#d97706"/></g>' +
      '<text id="bScaleEyeText" x="352" y="' + (menY + 22).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#d97706">Too High ⚠</text>' +
    "</svg>";
  }

  function buildFlaskFillSvg(task) {
    const dark = Boolean(ptState.darkMode);
    const fg = dark ? "#e2e8f0" : "#1e293b", bg = dark ? "#0f172a" : "#ffffff";
    const muted = dark ? "#94a3b8" : "#64748b";
    const glassStroke = dark ? "#cbd5e1" : "#334155";
    const liqFill = dark ? "rgba(56, 189, 248, 0.42)" : "rgba(56, 189, 248, 0.50)";
    const liqEdge = "rgba(14, 165, 233, 0.96)";
    const ringCol = dark ? "#38bdf8" : "#0284c7";
    const isTransfer = task.type === "transfer_pip_fill";
    const W = 440, H = 290, neckL = 170, neckR = 230, midX = 200, lineY = 128;
    const neckCard =
      '<g opacity="0.95">' +
        '<rect x="' + (neckL - 8) + '" y="' + (lineY - 24) + '" width="' + (neckR - neckL + 16) + '" height="48" rx="4" fill="' + (dark ? "#1e293b" : "#f8fafc") + '" stroke="' + (dark ? "#64748b" : "#94a3b8") + '" stroke-width="1.2"/>' +
        '<rect x="' + (neckL - 6) + '" y="' + (lineY + 4) + '" width="' + (neckR - neckL + 12) + '" height="14" fill="' + (dark ? "#020617" : "#0f172a") + '" opacity="0.86"/>' +
      "</g>";
    const levelRail =
      '<line x1="342" y1="' + (lineY - 62) + '" x2="342" y2="' + (lineY + 62) + '" stroke="' + muted + '" stroke-width="1.2" stroke-dasharray="3,3" opacity="0.55"/>' +
      '<line x1="334" y1="' + lineY + '" x2="350" y2="' + lineY + '" stroke="#16a34a" stroke-width="1.6" opacity="0.75"/>' +
      '<text x="354" y="' + (lineY + 3) + '" font-size="8.5" font-weight="700" fill="#16a34a" opacity="0.82">Level</text>';
    const bodyClipPath = isTransfer
      ? '<path d="M180,22 L220,22 L220,162 C252,182 252,226 220,248 L210,276 L190,276 L180,248 C148,226 148,182 180,162 Z"/>'
      : '<path d="M171,22 L229,22 L229,185 C229,205 268,225 276,262 L124,262 C132,225 171,205 171,185 Z"/>';
    const bodyOutline = isTransfer
      ? '<path d="M176,18 L180,24 L180,162 C148,182 148,226 180,248 L191,276 L209,276 L220,248 C252,226 252,182 220,162 L220,24 L224,18" fill="none" stroke="' + glassStroke + '" stroke-width="2.4" stroke-linejoin="round"/>'
      : '<path d="M164,18 L170,26 L170,185 C170,205 131,226 123,262 Q122,272 136,272 L264,272 Q278,272 277,262 C269,226 230,205 230,185 L230,26 L236,18" fill="none" stroke="' + glassStroke + '" stroke-width="2.4" stroke-linejoin="round"/>';
    const ringL = isTransfer ? 174 : (neckL - 6);
    const ringR = isTransfer ? 226 : (neckR + 6);
    return '<svg id="bFlaskSvg" data-seq="' + basicsState.taskSeq + '" data-graded="' + (basicsState.graded ? 1 : 0) + '" data-dark="' + (dark ? 1 : 0) + '" viewBox="0 0 ' + W + ' ' + H + '" class="basics-svg" role="img" aria-label="' + escapeHtml(task.title) + '">' +
      '<defs><clipPath id="bFlaskNeckClip">' + bodyClipPath + '</clipPath></defs>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + bg + '" rx="8"/>' + neckCard +
      '<g clip-path="url(#bFlaskNeckClip)">' +
        '<path id="bFlaskLiqBody" d="" fill="' + liqFill + '"/>' +
        '<path id="bFlaskLiqEdge" d="" fill="none" stroke="' + liqEdge + '" stroke-width="2.2"/>' +
        '<line x1="213" y1="30" x2="213" y2="176" stroke="#ffffff" stroke-width="3.2" opacity="0.22" stroke-linecap="round"/>' +
      "</g>" +
      bodyOutline +
      '<line x1="' + ringL + '" y1="' + lineY + '" x2="' + ringR + '" y2="' + lineY + '" stroke="' + ringCol + '" stroke-width="2.2"/>' +
      '<text x="' + (ringL - 10) + '" y="' + (lineY + 4) + '" text-anchor="end" font-size="11" font-weight="800" fill="' + ringCol + '">Etched Line</text>' +
      '<text x="' + midX + '" y="' + (isTransfer ? 202 : 246) + '" text-anchor="middle" font-size="13" font-weight="800" font-family="'IBM Plex Mono', monospace" fill="' + fg + '">' + task.vol + " mL</text>" +
      '<text x="' + midX + '" y="' + (isTransfer ? 217 : 261) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="' + fg + '" opacity="0.8">' + (isTransfer ? "TD 20 °C • Class A" : "TC 20 °C • Class A") + "</text>" +
      levelRail +
      '<line id="bFlaskSightLine" x1="342" y1="' + lineY + '" x2="' + (isTransfer ? 180 : neckL) + '" y2="' + lineY + '" stroke="#d97706" stroke-width="1.8" stroke-dasharray="5,4"/>' +
      '<circle id="bFlaskSightDot" cx="' + (isTransfer ? 180 : neckL) + '" cy="' + lineY + '" r="3.4" fill="#d97706"/>' +
      '<g id="bFlaskEyeGroup" transform="translate(342,' + lineY + ')"><path id="bFlaskEyePath" d="M-15,0 Q0,-10 15,0 Q0,10 -15,0 Z" fill="' + (dark ? "#1e293b" : "#f8fafc") + '" stroke="#d97706" stroke-width="2"/><circle id="bFlaskEyePupil" cx="-2" cy="0" r="4" fill="#d97706"/></g>' +
      '<text id="bFlaskEyeText" x="342" y="' + (lineY + 22) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#d97706">Too High ⚠</text>' +
    "</svg>";
  }

  function syncGlasswareDom() {
    const task = basicsState.currentTask;
    if (!task) return;
    const isFill = task.type === "flask_fill" || task.type === "transfer_pip_fill";
    const eyeOff = basicsState.eyeOffset;
    const isLevel = Math.abs(eyeOff) <= 0.14;
    const sightCol = isLevel ? "#16a34a" : "#d97706";
    const statusTxt = isLevel ? "Eye Level" : (eyeOff > 0 ? "Too High" : "Too Low");
    const inlineEye = document.getElementById("basicsEyeInline");
    const inlineLbl = document.getElementById("basicsEyeInlineStatus");
    const fillSl = document.getElementById("basicsFillSlider");
    if (inlineEye && inlineEye.value !== String(eyeOff)) inlineEye.value = String(eyeOff);
    if (fillSl && isFill) fillSl.value = String(basicsState.fillVal.toFixed(1));
    if (inlineLbl) {
      inlineLbl.innerHTML = isLevel ? ("Level " + bIcon("check")) : (eyeOff > 0 ? "Too High" : "Too Low");
      inlineLbl.style.color = isLevel ? "var(--brand-green)" : "#b45309";
    }
    if (isFill) {
      const lineY = 128, midX = 200, neckL = task.type === "transfer_pip_fill" ? 180 : 170, eyeX = 342;
      const menBottomY = lineY + (50 - basicsState.fillVal) * 2.15;
      const menRimY = menBottomY - 5;
      const eyeY = lineY - eyeOff * 62;
      const projY = menBottomY + ((menBottomY - eyeY) / (midX - eyeX)) * (neckL - midX);
      const body = document.getElementById("bFlaskLiqBody");
      const edge = document.getElementById("bFlaskLiqEdge");
      const sLine = document.getElementById("bFlaskSightLine");
      const sDot = document.getElementById("bFlaskSightDot");
      const eGrp = document.getElementById("bFlaskEyeGroup");
      const ePath = document.getElementById("bFlaskEyePath");
      const ePup = document.getElementById("bFlaskEyePupil");
      const eTxt = document.getElementById("bFlaskEyeText");
      const isTransfer = task.type === "transfer_pip_fill";
      let halfW = isTransfer ? 20 : 29;
      if (isTransfer) {
        if (menBottomY > 162 && menBottomY < 248) {
          const t = (menBottomY - 162) / 86;
          halfW = 20 + Math.sin(t * Math.PI) * 25;
        } else if (menBottomY >= 248) {
          halfW = Math.max(10, 20 - ((menBottomY - 248) / 28) * 10);
        }
      } else if (menBottomY > 185) {
        const t = Math.min(1, (menBottomY - 185) / 77);
        halfW = 29 + Math.pow(t, 0.85) * 47;
      }
      const xL = midX - halfW, xR = midX + halfW;
      const menSag = Math.max(3.5, Math.min(5.5, 5.2 - (halfW - 20) * 0.03));
      if (body) body.setAttribute("d", "M" + xL.toFixed(1) + "," + menRimY.toFixed(1) + " Q" + midX + "," + (menBottomY + menSag).toFixed(1) + " " + xR.toFixed(1) + "," + menRimY.toFixed(1) + " L280,280 L120,280 Z");
      if (edge) edge.setAttribute("d", "M" + xL.toFixed(1) + "," + menRimY.toFixed(1) + " Q" + midX + "," + (menBottomY + menSag).toFixed(1) + " " + xR.toFixed(1) + "," + menRimY.toFixed(1));
      if (sLine) { sLine.setAttribute("y1", eyeY.toFixed(1)); sLine.setAttribute("y2", projY.toFixed(1)); sLine.setAttribute("stroke", sightCol); }
      if (sDot) { sDot.setAttribute("cy", projY.toFixed(1)); sDot.setAttribute("fill", sightCol); }
      if (eGrp) eGrp.setAttribute("transform", "translate(" + eyeX + "," + eyeY.toFixed(1) + ")");
      if (ePath) ePath.setAttribute("stroke", sightCol);
      if (ePup) ePup.setAttribute("fill", sightCol);
      if (eTxt) { eTxt.setAttribute("y", (eyeY + 22).toFixed(1)); eTxt.setAttribute("fill", sightCol); eTxt.textContent = statusTxt; }
    } else {
      const spec = task.spec;
      const tubeL = 138, topY = 24, botY = 266;
      const plotH = botY - topY, centerY = topY + plotH * 0.50;
      const menY = centerY;
      const eyeX = 352, eyeY = menY - eyeOff * 68, menMidX = (tubeL + 232) / 2;
      const scaleProjY = menY + ((menY - eyeY) / (menMidX - eyeX)) * (tubeL - menMidX);
      const pxPerUnit = plotH / (spec.viewHalfSpan * 2);
      const apparentVal = spec.readsDown
        ? (task.trueVal + (scaleProjY - menY) / pxPerUnit)
        : (task.trueVal - (scaleProjY - menY) / pxPerUnit);
      const sLine = document.getElementById("bScaleSightLine");
      const sDot = document.getElementById("bScaleSightDot");
      const mDot = document.getElementById("bScaleMenDot");
      const shiftBar = document.getElementById("bScaleShiftBar");
      const appGrp = document.getElementById("bScaleApparentGroup");
      const appTxt = document.getElementById("bScaleApparentText");
      const appBox = document.getElementById("bScaleApparentBox");
      const eGrp = document.getElementById("bScaleEyeGroup");
      const ePath = document.getElementById("bScaleEyePath");
      const ePup = document.getElementById("bScaleEyePupil");
      const eTxt = document.getElementById("bScaleEyeText");
      if (sLine) { sLine.setAttribute("y1", eyeY.toFixed(1)); sLine.setAttribute("y2", scaleProjY.toFixed(1)); sLine.setAttribute("stroke", sightCol); }
      if (sDot) { sDot.setAttribute("cy", scaleProjY.toFixed(1)); sDot.setAttribute("fill", sightCol); }
      if (mDot) mDot.setAttribute("stroke", sightCol);
      if (shiftBar) {
        if (!isLevel) {
          shiftBar.style.display = "";
          shiftBar.setAttribute("y1", menY.toFixed(1));
          shiftBar.setAttribute("y2", scaleProjY.toFixed(1));
        } else {
          shiftBar.style.display = "none";
        }
      }
      if (appGrp && appTxt) {
        if (basicsState.graded && Math.abs(eyeOff) > 0.08) {
          appGrp.style.display = "";
          appGrp.setAttribute("transform", "translate(0," + scaleProjY.toFixed(1) + ")");
          const yNudge = eyeOff > 0 ? 2 : -2;
          if (appBox) appBox.setAttribute("y", String(-10 + yNudge));
          appTxt.setAttribute("y", String(3 + yNudge));
          appTxt.textContent = "Apparent: ~" + apparentVal.toFixed(spec.decimals);
        } else {
          appGrp.style.display = "none";
        }
      }
      if (eGrp) eGrp.setAttribute("transform", "translate(" + eyeX + "," + eyeY.toFixed(1) + ")");
      if (ePath) ePath.setAttribute("stroke", sightCol);
      if (ePup) ePup.setAttribute("fill", sightCol);
      if (eTxt) { eTxt.setAttribute("y", (eyeY + 22).toFixed(1)); eTxt.setAttribute("fill", sightCol); eTxt.textContent = statusTxt; }
    }
  }

  /* ================= LAB SAFETY & WASTE DISPOSAL ================= */
  function startNewSafetyTask(forcedKind) {
    stopBasicsEquipTimer();
    basicsState.safetyKind = "safety";
    basicsState.safetySeq += 1;
    const kinds = ["hazard_hunt", "waste_sort", "sequence"];
    const pickKind = forcedKind || kinds[(basicsState.safetySeq - 1) % kinds.length];
    basicsState.usedHint = false;
    basicsState.graded = false;
    basicsState.lastResult = null;
    basicsState.safetyFoundIds = [];
    basicsState.wasteSelectedId = null;
    basicsState.wastePlaced = {};
    basicsState.wasteWrongIds = [];
    basicsState.seqOrder = [];
    basicsState.seqSplashMsg = "";
    resetBasicsInputs();

    if (pickKind === "hazard_hunt") {
      const picked = shuffleArr(BASICS_HAZARDS).slice(0, 4);
      basicsState.safetyTask = { type: "hazard_hunt", title: "Spot-the-Hazard Bench", hazards: picked, hint: "Check the fume hood sash, gas cylinder, open bottles near heat, cracked glass, and drinks on the bench.", why: "Scanning your workspace before starting prevents fires, spills, explosions, and exposure incidents." };
    } else if (pickKind === "waste_sort") {
      const picked = shuffleArr(BASICS_WASTE_ITEMS).slice(0, 6);
      basicsState.safetyTask = { type: "waste_sort", title: "Waste Carboy Sorting", items: picked, hint: "Tap a bottle first to highlight it, then tap the matching waste container. Separate chlorinated solvents (Halogenated) from regular organics!", why: "Proper segregation prevents dangerous reactions and costly hazardous-waste cross-contamination." };
    } else {
      const seq = BASICS_SAFETY_SEQS[Math.floor(Math.random() * BASICS_SAFETY_SEQS.length)];
      basicsState.safetyTask = { type: "sequence", title: seq.title, seq: seq, shuffled: shuffleArr(seq.steps), hint: "Start with personal protection / workspace prep before touching chemicals or neutralizing.", why: seq.why };
    }
    const btn = document.getElementById("basicsSubmitBtn");
    if (btn) btn.textContent = "Check Answer";
    renderBasicsLab();
  }

  function buildHazardBenchSvg(task) {
    const dark = Boolean(ptState.darkMode);
    const active = new Set(task.hazards.map(function(h) { return h.id; }));
    const found = new Set(basicsState.safetyFoundIds);
    const fg = dark ? "#e2e8f0" : "#1e293b";
    const muted = dark ? "#94a3b8" : "#64748b";
    const lineCol = dark ? "#334155" : "#cbd5e1";

    function markRing(cx, cy, r, id) {
      if (!found.has(id)) return "";
      const bx = cx + r * 0.68, by = cy - r * 0.68;
      return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="rgba(22,163,74,0.14)" stroke="#16a34a" stroke-width="2.2" pointer-events="none"/>' +
        '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="9" fill="#16a34a" stroke="#ffffff" stroke-width="1.5" pointer-events="none"/>' +
        '<polyline points="' + (bx - 4).toFixed(1) + "," + by.toFixed(1) + " " + (bx - 1).toFixed(1) + "," + (by + 3).toFixed(1) + " " + (bx + 4.5).toFixed(1) + "," + (by - 3).toFixed(1) + '" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>';
    }
    function hitPad(x, y, w, h) {
      return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="transparent" style="cursor:pointer;"/>';
    }

    // Subtle backsplash tile grid
    let tiles = "";
    for (let tx = 0; tx <= 472; tx += 34) {
      tiles += '<line x1="' + tx + '" y1="126" x2="' + tx + '" y2="196" stroke="' + lineCol + '" stroke-width="0.7" opacity="0.55"/>';
    }
    for (let ty = 126; ty <= 196; ty += 23) {
      tiles += '<line x1="0" y1="' + ty + '" x2="472" y2="' + ty + '" stroke="' + lineCol + '" stroke-width="0.7" opacity="0.55"/>';
    }

    // Fume hood (x: 18..178, deck at y=198)
    const sashLow = !active.has("hood_sash");
    const sashY = sashLow ? 140 : 78;
    const hood = '<g class="basics-hit" data-haz="' + (sashLow ? "safe" : "hood_sash") + '" tabindex="0" role="button" aria-label="Fume hood" style="cursor:pointer;">' +
      hitPad(14, 16, 168, 184) +
      // Exhaust duct
      '<rect x="74" y="0" width="48" height="22" fill="' + (dark ? "#475569" : "#94a3b8") + '" stroke="' + fg + '" stroke-width="1" stroke-opacity="0.35"/>' +
      // Outer housing & header soffit
      '<rect x="18" y="20" width="160" height="178" rx="4" fill="' + (dark ? "#334155" : "#dce3ec") + '" stroke="' + fg + '" stroke-width="1.5" stroke-opacity="0.6"/>' +
      '<rect x="18" y="20" width="160" height="24" rx="4" fill="' + (dark ? "#1e293b" : "#94a3b8") + '"/>' +
      // Digital face-velocity monitor
      '<rect x="122" y="25" width="48" height="14" rx="2.5" fill="#0f172a" stroke="#475569" stroke-width="0.8"/>' +
      '<text x="146" y="34.5" text-anchor="middle" font-size="6.4" font-weight="800" font-family="'IBM Plex Mono', monospace" fill="' + (sashLow ? "#4ade80" : "#fbbf24") + '">' + (sashLow ? "SASH OK" : "SASH HIGH") + "</text>" +
      '<circle cx="112" cy="32" r="3" fill="' + (sashLow ? "#22c55e" : "#f59e0b") + '"/>' +
      '<text x="28" y="34.5" font-size="6.6" font-weight="800" letter-spacing="0.4" fill="#f8fafc" opacity="0.88">FUME HOOD</text>' +
      // Recessed interior chamber with baffle back panel
      '<rect x="30" y="46" width="136" height="148" fill="url(#hbHoodInt)"/>' +
      '<rect x="38" y="54" width="120" height="114" fill="' + (dark ? "#1e293b" : "#e8edf3") + '" opacity="0.65"/>' +
      '<rect x="44" y="66" width="108" height="5" rx="1" fill="' + (dark ? "#0f172a" : "#94a3b8") + '" opacity="0.55"/>' +
      '<rect x="44" y="150" width="108" height="6" rx="1" fill="' + (dark ? "#0f172a" : "#94a3b8") + '" opacity="0.55"/>' +
      // Interior reagent bottle silhouette for depth
      '<rect x="52" y="158" width="16" height="24" rx="2" fill="rgba(217,119,6,0.45)" stroke="' + muted + '" stroke-width="0.8"/>' +
      '<rect x="56" y="153" width="8" height="5" rx="1" fill="#475569"/>' +
      // Interior floor deck lip
      '<rect x="30" y="182" width="136" height="12" fill="' + (dark ? "#0f172a" : "#334155") + '"/>' +
      // MAX SASH reference line
      '<line x1="30" y1="138" x2="166" y2="138" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>' +
      '<polygon points="164,138 158,135 158,141" fill="#dc2626"/>' +
      '<text x="155" y="133.5" text-anchor="end" font-size="6.4" font-weight="800" fill="#dc2626">MAX SASH</text>' +
      // Sliding glass sash panel + diagonal glare + pull bar
      '<rect x="31" y="46" width="134" height="' + (sashY - 46) + '" fill="rgba(186,230,253,0.22)" stroke="#0284c7" stroke-width="1"/>' +
      '<line x1="46" y1="50" x2="' + (46 + Math.max(8, (sashY - 52) * 0.45)).toFixed(1) + '" y2="' + (sashY - 6) + '" stroke="#ffffff" stroke-width="3" opacity="0.32" stroke-linecap="round"/>' +
      '<rect x="29" y="' + sashY + '" width="138" height="7" rx="1.5" fill="' + (dark ? "#94a3b8" : "#64748b") + '" stroke="' + fg + '" stroke-width="0.8" stroke-opacity="0.5"/>' +
      '<rect x="80" y="' + (sashY + 1.8) + '" width="36" height="3.2" rx="1.5" fill="#e2e8f0" opacity="0.85"/>' +
      markRing(98, sashY + 4, 34, "hood_sash") +
    "</g>";

    // Safety plaque (wall-mounted, x: 236..316, y: 30..68)
    const safeSign = '<g class="basics-hit" data-haz="safe" tabindex="0" role="button" aria-label="Safety goggles sign" style="cursor:pointer;">' +
      hitPad(232, 26, 88, 46) +
      '<rect x="236" y="30" width="80" height="38" rx="4" fill="#15803d" stroke="#14532d" stroke-width="1.4"/>' +
      '<rect x="239" y="33" width="74" height="32" rx="2.5" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="0.9"/>' +
      // Vector goggles glyph
      '<path d="M261,44 Q276,39 291,44 L290,51 Q282,53 277,48 Q276,46 275,48 Q270,53 262,51 Z" fill="#ffffff" opacity="0.95"/>' +
      '<text x="276" y="61" text-anchor="middle" font-size="6.4" font-weight="800" letter-spacing="0.4" fill="#ffffff">GOGGLES ON</text>' +
    "</g>";

    // Wall utility outlet (background realism)
    const outlet = '<g opacity="0.72">' +
      '<rect x="358" y="136" width="18" height="24" rx="2" fill="' + (dark ? "#334155" : "#f8fafc") + '" stroke="' + muted + '" stroke-width="0.9"/>' +
      '<circle cx="367" cy="143" r="3" fill="none" stroke="' + muted + '" stroke-width="0.9"/>' +
      '<circle cx="367" cy="153" r="3" fill="none" stroke="' + muted + '" stroke-width="0.9"/>' +
    "</g>";

    // Burner + open volatile HEX bottle (x: 188..264, base at y=198)
    const flames = active.has("solvent_flame")
      ? '<g class="basics-hit" data-haz="solvent_flame" tabindex="0" role="button" aria-label="Bunsen burner next to open solvent" style="cursor:pointer;">' +
          hitPad(186, 114, 80, 86) +
          // Contact shadows
          '<ellipse cx="209" cy="198" rx="16" ry="2.6" fill="rgba(0,0,0,0.22)"/>' +
          '<ellipse cx="246" cy="198" rx="13" ry="2.4" fill="rgba(0,0,0,0.20)"/>' +
          // Red gas tubing
          '<path d="M188,187 Q193,194 201,192" fill="none" stroke="#b91c1c" stroke-width="2.6" stroke-linecap="round"/>' +
          // Flame
          '<path d="M209,158 Q197,138 209,118 Q221,138 209,158 Z" fill="url(#hbFlameOuter)"/>' +
          '<path d="M209,158 Q203,144 209,132 Q215,144 209,158 Z" fill="#38bdf8" opacity="0.92"/>' +
          // Burner barrel, rim, collar & stepped iron base
          '<rect x="204.5" y="159" width="9" height="29" rx="1" fill="#94a3b8" stroke="' + fg + '" stroke-width="0.9" stroke-opacity="0.7"/>' +
          '<rect x="202.5" y="157" width="13" height="3.5" rx="1" fill="#475569"/>' +
          '<rect x="203" y="182" width="12" height="7" rx="1" fill="#64748b"/>' +
          '<path d="M196,197 L202,190 L216,190 L222,197 Z" fill="#334155" stroke="' + fg + '" stroke-width="0.8"/>' +
          // Open glass solvent bottle (Winchester shape)
          '<path d="M236,162 Q236,156 241,155 L241,148 L251,148 L251,155 Q256,156 256,162 L256,196 Q256,198 254,198 L238,198 Q236,198 236,196 Z" fill="rgba(250,204,21,0.34)" stroke="' + fg + '" stroke-width="1.2"/>' +
          '<rect x="237" y="172" width="18" height="25" rx="1" fill="rgba(250,204,21,0.48)"/>' +
          '<line x1="239" y1="164" x2="239" y2="193" stroke="#ffffff" stroke-width="1.6" opacity="0.5"/>' +
          '<rect x="236.5" y="173" width="19" height="11" fill="#f8fafc" stroke="#ca8a04" stroke-width="0.6"/>' +
          '<text x="246" y="180.5" text-anchor="middle" font-size="5.6" font-weight="800" fill="#0f172a">HEX</text>' +
          // Open cap lying beside bottle + vapor wisps
          '<ellipse cx="261" cy="196.5" rx="4.2" ry="2.2" fill="#dc2626"/>' +
          '<path d="M243,144 Q239,136 244,129 M249,144 Q253,136 248,129" stroke="#d97706" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.8"/>' +
          markRing(228, 162, 34, "solvent_flame") +
        "</g>"
      : '<g class="basics-hit" data-haz="safe" tabindex="0" role="button" aria-label="Capped ethanol bottle" style="cursor:pointer;">' +
          hitPad(212, 134, 48, 74) +
          '<ellipse cx="236" cy="198" rx="13" ry="2.4" fill="rgba(0,0,0,0.18)"/>' +
          '<path d="M225,163 Q225,157 231,155 L231,150 L241,150 L241,155 Q247,157 247,163 L247,196 Q247,198 245,198 L227,198 Q225,198 225,196 Z" fill="rgba(56,189,248,0.28)" stroke="' + fg + '" stroke-width="1.15"/>' +
          '<rect x="226" y="174" width="20" height="23" fill="rgba(56,189,248,0.34)"/>' +
          '<rect x="229.5" y="145" width="13" height="6" rx="1.5" fill="#15803d"/>' +
          '<rect x="226" y="173" width="20" height="11" fill="#f8fafc" stroke="#0284c7" stroke-width="0.6"/>' +
          '<text x="236" y="180.5" text-anchor="middle" font-size="5.6" font-weight="800" fill="#0f172a">EtOH</text>' +
        "</g>";

    // Griffin Beaker (x: 272..314, base at y=198)
    const beaker = active.has("unlabeled")
      ? '<g class="basics-hit" data-haz="unlabeled" tabindex="0" role="button" aria-label="Unlabeled beaker" style="cursor:pointer;">' +
          hitPad(268, 130, 50, 78) +
          '<ellipse cx="293" cy="198" rx="16" ry="2.5" fill="rgba(0,0,0,0.18)"/>' +
          '<path d="M275,160 L279,163 L279,195 Q279,198 282,198 L304,198 Q307,198 307,195 L307,163 L309,160 Z" fill="url(#hbGlassShade)" stroke="' + fg + '" stroke-width="1.2" stroke-linejoin="round"/>' +
          '<path d="M280,174 Q293,176 306,174 L306,195 Q306,197 303,197 L283,197 Q280,197 280,195 Z" fill="rgba(250,204,21,0.48)"/>' +
          '<ellipse cx="293" cy="174" rx="13" ry="1.8" fill="rgba(254,240,138,0.65)" stroke="#ca8a04" stroke-width="0.7"/>' +
          '<line x1="283" y1="166" x2="283" y2="194" stroke="#ffffff" stroke-width="2" opacity="0.5"/>' +
          '<line x1="300" y1="178" x2="305" y2="178" stroke="' + fg + '" stroke-width="0.7" opacity="0.55"/>' +
          '<line x1="302" y1="184" x2="305" y2="184" stroke="' + fg + '" stroke-width="0.7" opacity="0.55"/>' +
          '<line x1="300" y1="190" x2="305" y2="190" stroke="' + fg + '" stroke-width="0.7" opacity="0.55"/>' +
          '<text x="293" y="187" text-anchor="middle" font-size="11.5" font-weight="800" fill="#92400e">?</text>' +
          markRing(293, 178, 22, "unlabeled") +
        "</g>"
      : '<g class="basics-hit" data-haz="safe" tabindex="0" role="button" aria-label="Labeled DI water beaker" style="cursor:pointer;">' +
          hitPad(268, 130, 50, 78) +
          '<ellipse cx="293" cy="198" rx="16" ry="2.5" fill="rgba(0,0,0,0.18)"/>' +
          '<path d="M275,160 L279,163 L279,195 Q279,198 282,198 L304,198 Q307,198 307,195 L307,163 L309,160 Z" fill="url(#hbGlassShade)" stroke="' + fg + '" stroke-width="1.2"/>' +
          '<path d="M280,174 Q293,176 306,174 L306,195 Q306,197 303,197 L283,197 Q280,197 280,195 Z" fill="rgba(56,189,248,0.34)"/>' +
          '<rect x="281" y="177" width="24" height="10" rx="1" fill="#f8fafc" stroke="#0284c7" stroke-width="0.6"/>' +
          '<text x="293" y="184" text-anchor="middle" font-size="5.6" font-weight="800" fill="#0f172a">DI H₂O</text>' +
        "</g>";

    // Erlenmeyer Flask (x: 320..366, base at y=198)
    const flask = active.has("cracked_flask")
      ? '<g class="basics-hit" data-haz="cracked_flask" tabindex="0" role="button" aria-label="Cracked Erlenmeyer flask" style="cursor:pointer;">' +
          hitPad(319, 130, 50, 78) +
          '<ellipse cx="343" cy="198" rx="18" ry="2.6" fill="rgba(0,0,0,0.20)"/>' +
          '<path d="M336,151 L350,151 L348.5,163 L361,192 Q363,198 355,198 L331,198 Q323,198 325,192 L337.5,163 Z" fill="url(#hbGlassShade)" stroke="' + fg + '" stroke-width="1.2" stroke-linejoin="round"/>' +
          '<ellipse cx="343" cy="151" rx="7.5" ry="1.8" fill="none" stroke="' + fg + '" stroke-width="1.2"/>' +
          '<path d="M330,181 L356,181 L360,192 Q361.5,197 355,197 L331,197 Q324.5,197 326,192 Z" fill="rgba(148,163,184,0.24)"/>' +
          '<line x1="337" y1="168" x2="331" y2="191" stroke="#ffffff" stroke-width="2" opacity="0.52" stroke-linecap="round"/>' +
          // Hairline fracture + glints
          '<polyline points="341,164 346,172 339,179 348,187 344,193" fill="none" stroke="#dc2626" stroke-width="1.5" stroke-linejoin="round"/>' +
          '<line x1="346" y1="172" x2="352" y2="171" stroke="#ef4444" stroke-width="0.9"/>' +
          markRing(343, 176, 24, "cracked_flask") +
        "</g>"
      : "";

    // Amber Acid Bottle (x: 372..416, sits cleanly on counter y=198!)
    const acid = active.has("open_acid")
      ? '<g class="basics-hit" data-haz="open_acid" tabindex="0" role="button" aria-label="Uncapped fuming acid bottle" style="cursor:pointer;">' +
          hitPad(370, 124, 50, 84) +
          // Spilled acid puddle on counter
          '<ellipse cx="404" cy="199" rx="14" ry="3.2" fill="rgba(220,38,38,0.42)"/>' +
          '<ellipse cx="388" cy="198" rx="13" ry="2.4" fill="rgba(0,0,0,0.20)"/>' +
          // Amber glass reagent bottle
          '<path d="M376,162 Q376,154 383,153 L383,146 L393,146 L393,153 Q400,154 400,162 L400,196 Q400,198 398,198 L378,198 Q376,198 376,196 Z" fill="url(#hbAmberGrad)" stroke="' + fg + '" stroke-width="1.15"/>' +
          '<line x1="380" y1="163" x2="380" y2="192" stroke="#ffffff" stroke-width="1.8" opacity="0.38" stroke-linecap="round"/>' +
          // Corrosive label band
          '<rect x="376.8" y="170" width="22.4" height="14" fill="#fef2f2" stroke="#dc2626" stroke-width="0.7"/>' +
          '<rect x="376.8" y="170" width="22.4" height="3.2" fill="#dc2626"/>' +
          '<text x="388" y="180.5" text-anchor="middle" font-size="6.4" font-weight="800" fill="#991b1b">HCl</text>' +
          // Cap off beside bottle + fuming vapor
          '<rect x="403" y="191.5" width="9" height="5" rx="1" fill="#dc2626"/>' +
          '<path d="M385,142 Q382,135 386,129 M391,142 Q394,135 390,129" stroke="#dc2626" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.78"/>' +
          markRing(391, 174, 24, "open_acid") +
        "</g>"
      : "";

    // Takeout Coffee Cup (x: 422..462, sits cleanly on counter y=198!)
    const cup = active.has("food_drink")
      ? '<g class="basics-hit" data-haz="food_drink" tabindex="0" role="button" aria-label="Coffee cup on lab bench" style="cursor:pointer;">' +
          hitPad(421, 128, 51, 80) +
          '<ellipse cx="442" cy="198" rx="12" ry="2.2" fill="rgba(0,0,0,0.20)"/>' +
          // Tapered paper cup body + cardboard sleeve + domed lid
          '<path d="M430,164 L454,164 L450,197 Q450,198 448,198 L436,198 Q434,198 434,197 Z" fill="#f8fafc" stroke="#475569" stroke-width="1.1"/>' +
          '<path d="M431.8,175 L452.2,175 L450.8,188 L433.2,188 Z" fill="#b45309" opacity="0.88"/>' +
          '<rect x="428" y="160" width="28" height="4.2" rx="1.5" fill="#e2e8f0" stroke="#475569" stroke-width="0.9"/>' +
          '<path d="M431,160 L433,155 L451,155 L453,160 Z" fill="#cbd5e1" stroke="#475569" stroke-width="0.9"/>' +
          // Steam curls
          '<path d="M438,151 Q435,146 439,142 M445,151 Q448,146 444,142" stroke="' + muted + '" stroke-width="1.0" fill="none" stroke-linecap="round" opacity="0.72"/>' +
          markRing(442, 178, 22, "food_drink") +
        "</g>"
      : "";

    // High-Pressure Gas Cylinder standing on FLOOR (x: 486..542, base y=284)
    const cylBody =
      '<path d="M496,120 C496,102 532,102 532,120 L532,276 Q532,284 524,284 L504,284 Q496,284 496,276 Z" fill="url(#hbCylGrad)" stroke="' + fg + '" stroke-width="1.4" stroke-opacity="0.75"/>' +
      // Foot ring
      '<rect x="494" y="278" width="40" height="6" rx="2" fill="#0c4a6e"/>' +
      // Neck & brass regulator + dual gauge dials
      '<rect x="508" y="96" width="12" height="10" rx="2" fill="#475569"/>' +
      '<rect x="504" y="90" width="20" height="6" rx="2" fill="#d97706" stroke="#78350f" stroke-width="0.8"/>' +
      '<rect x="512" y="84" width="4" height="6" fill="#b45309"/>' +
      '<line x1="518" y1="93" x2="531" y2="88" stroke="#b45309" stroke-width="2.4"/>' +
      '<circle cx="534" cy="83" r="6" fill="#f8fafc" stroke="#475569" stroke-width="1.2"/>' +
      '<line x1="534" y1="83" x2="537" y2="80" stroke="#dc2626" stroke-width="1"/>' +
      '<circle cx="523" cy="79" r="5" fill="#f8fafc" stroke="#475569" stroke-width="1.1"/>' +
      '<line x1="523" y1="79" x2="521" y2="76" stroke="#0f172a" stroke-width="1"/>' +
      // Label band
      '<rect x="497" y="176" width="34" height="26" fill="rgba(255,255,255,0.16)"/>' +
      '<text x="514" y="193" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff">N₂</text>';

    const cyl = active.has("unsecured_cyl")
      ? '<g class="basics-hit" data-haz="unsecured_cyl" tabindex="0" role="button" aria-label="Unsecured tilted gas cylinder" style="cursor:pointer;">' +
          hitPad(478, 70, 78, 222) +
          '<ellipse cx="520" cy="286" rx="22" ry="4" fill="rgba(0,0,0,0.22)"/>' +
          '<g transform="rotate(9, 514, 282)">' + cylBody + "</g>" +
          markRing(522, 166, 36, "unsecured_cyl") +
        "</g>"
      : '<g class="basics-hit" data-haz="safe" tabindex="0" role="button" aria-label="Chained gas cylinder" style="cursor:pointer;">' +
          hitPad(478, 70, 72, 222) +
          '<ellipse cx="514" cy="286" rx="21" ry="3.8" fill="rgba(0,0,0,0.22)"/>' +
          // Wall mount bracket & safety steel chain
          '<rect x="484" y="152" width="60" height="8" rx="1.5" fill="#475569"/>' +
          cylBody +
          '<line x1="490" y1="156" x2="538" y2="156" stroke="#16a34a" stroke-width="4" stroke-dasharray="5,3"/>' +
        "</g>";

    // Lower lab cabinetry (x: 0..472, y: 209..286)
    const cabinets =
      '<g>' +
        '<rect x="0" y="209" width="472" height="77" fill="url(#hbCabGrad)"/>' +
        '<rect x="0" y="281" width="472" height="19" fill="' + (dark ? "#0b1120" : "#334155") + '"/>' +
        // 3 cabinet bays
        '<rect x="14" y="216" width="142" height="58" rx="2" fill="none" stroke="' + fg + '" stroke-opacity="0.22" stroke-width="1.2"/>' +
        '<line x1="85" y1="216" x2="85" y2="274" stroke="' + fg + '" stroke-opacity="0.22" stroke-width="1.1"/>' +
        '<rect x="70" y="232" width="4" height="16" rx="1.5" fill="#cbd5e1"/><rect x="96" y="232" width="4" height="16" rx="1.5" fill="#cbd5e1"/>' +
        '<rect x="170" y="216" width="138" height="18" rx="2" fill="none" stroke="' + fg + '" stroke-opacity="0.22" stroke-width="1.2"/>' +
        '<rect x="225" y="223.5" width="28" height="3" rx="1.5" fill="#cbd5e1"/>' +
        '<rect x="170" y="238" width="138" height="36" rx="2" fill="none" stroke="' + fg + '" stroke-opacity="0.22" stroke-width="1.2"/>' +
        '<line x1="239" y1="238" x2="239" y2="274" stroke="' + fg + '" stroke-opacity="0.22" stroke-width="1.1"/>' +
        '<rect x="224" y="248" width="4" height="14" rx="1.5" fill="#cbd5e1"/><rect x="250" y="248" width="4" height="14" rx="1.5" fill="#cbd5e1"/>' +
        '<rect x="322" y="216" width="136" height="58" rx="2" fill="none" stroke="' + fg + '" stroke-opacity="0.22" stroke-width="1.2"/>' +
        '<line x1="390" y1="216" x2="390" y2="274" stroke="' + fg + '" stroke-opacity="0.22" stroke-width="1.1"/>' +
        '<rect x="375" y="232" width="4" height="16" rx="1.5" fill="#cbd5e1"/><rect x="401" y="232" width="4" height="16" rx="1.5" fill="#cbd5e1"/>' +
        // Benchtop overhang shadow
        '<rect x="0" y="209" width="472" height="5" fill="rgba(0,0,0,0.22)"/>' +
      "</g>";

    const foundPills = basicsState.safetyFoundIds.length
      ? '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;width:100%;padding-top:2px;">' +
          basicsState.safetyFoundIds.map(function(fid) {
            const meta = BASICS_HAZARDS.find(function(h) { return h.id === fid; });
            return '<span class="lab-status-pill ok" style="font-size:0.72rem;">' + bIcon("check") + " <span>" + escapeHtml(meta ? meta.name : fid) + "</span></span>";
          }).join("") +
        "</div>"
      : '<div style="font-size:0.74rem;color:var(--text-muted);text-align:center;width:100%;">Tap any unsafe equipment, chemical, or condition on the bench above.</div>';

    return '<svg viewBox="0 0 560 300" class="basics-svg" role="img" aria-label="Interactive lab bench hazard hunt">' +
      "<defs>" +
        '<linearGradient id="hbWallGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + (dark ? "#0f172a" : "#f4f7fb") + '"/><stop offset="100%" stop-color="' + (dark ? "#172033" : "#e3ebf3") + '"/></linearGradient>' +
        '<linearGradient id="hbHoodInt" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + (dark ? "#1e293b" : "#f8fafc") + '"/><stop offset="100%" stop-color="' + (dark ? "#0f172a" : "#cbd5e1") + '"/></linearGradient>' +
        '<linearGradient id="hbCabGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + (dark ? "#1e293b" : "#64748b") + '"/><stop offset="100%" stop-color="' + (dark ? "#111827" : "#475569") + '"/></linearGradient>' +
        '<linearGradient id="hbCylGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#0369a1"/><stop offset="32%" stop-color="#38bdf8"/><stop offset="68%" stop-color="#0284c7"/><stop offset="100%" stop-color="#0c4a6e"/></linearGradient>' +
        '<linearGradient id="hbGlassShade" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="rgba(226,232,240,0.52)"/><stop offset="50%" stop-color="rgba(255,255,255,0.18)"/><stop offset="100%" stop-color="rgba(148,163,184,0.42)"/></linearGradient>' +
        '<linearGradient id="hbAmberGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="rgba(180,83,9,0.82)"/><stop offset="40%" stop-color="rgba(245,158,11,0.72)"/><stop offset="100%" stop-color="rgba(146,64,14,0.86)"/></linearGradient>' +
        '<linearGradient id="hbFlameOuter" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#ea580c"/><stop offset="70%" stop-color="#f97316"/><stop offset="100%" stop-color="#fbbf24"/></linearGradient>' +
      "</defs>" +
      // Wall & right floor section
      '<rect x="0" y="0" width="560" height="300" fill="url(#hbWallGrad)" rx="8"/>' +
      '<rect x="472" y="281" width="88" height="19" fill="' + (dark ? "#0b1120" : "#cbd5e1") + '"/>' +
      '<line x1="472" y1="0" x2="472" y2="281" stroke="' + lineCol + '" stroke-width="1"/>' +
      tiles +
      // Benchtop resin surface & overhang
      '<rect x="0" y="196" width="474" height="13" fill="' + (dark ? "#334155" : "#334155") + '"/>' +
      '<line x1="0" y1="196.8" x2="474" y2="196.8" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>' +
      cabinets +
      outlet + safeSign + hood + flames + beaker + flask + acid + cup + cyl +
    "</svg>" + foundPills;
  }

  function buildWasteSortHtml(task) {
    const wrongSet = new Set(basicsState.wasteWrongIds);
    const placedItems = basicsState.wastePlaced;
    const unplaced = task.items.filter(function(it) { return !placedItems[it.id]; });
    const sel = basicsState.wasteSelectedId;
    const selItem = sel ? task.items.find(function(it) { return it.id === sel; }) : null;
    const bannerHtml = selItem
      ? '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;margin-bottom:8px;border-radius:8px;background:rgba(2,132,199,0.12);border:1.5px solid #0284c7;font-size:0.76rem;">' +
          '<span>Selected: <strong>' + escapeHtml(selItem.label) + "</strong> — tap a waste container below</span>" +
          '<button type="button" class="btn-small" data-waste-clear="1" style="padding:2px 7px;font-size:0.7rem;">Cancel</button>' +
        "</div>"
      : '<div style="padding:7px 10px;margin-bottom:8px;border-radius:8px;background:var(--bg-secondary);border:1px solid var(--border-color);font-size:0.75rem;color:var(--text-secondary);">Tap any bottle below (or tap an already-sorted bottle to move it), then tap its matching waste container.</div>';

    let trayHtml = bannerHtml + '<div class="basics-sub-label">1. Unsorted Reagent Bottles (' + unplaced.length + ' left):</div><div class="basics-bottle-tray">';
    if (unplaced.length) {
      unplaced.forEach(function(it) {
        const isSel = sel === it.id;
        trayHtml += '<button type="button" class="basics-bottle-chip' + (isSel ? " selected" : "") + '" data-waste-item="' + it.id + '" aria-pressed="' + String(isSel) + '">' + escapeHtml(it.label) + "</button>";
      });
    } else {
      trayHtml += '<span style="font-size:0.75rem;color:var(--brand-green);font-weight:700;">All bottles sorted! Click Check Answer (or tap any placed bottle to reassign it).</span>';
    }
    trayHtml += "</div>";

    let binsHtml = '<div class="basics-sub-label" style="margin-top:8px;">2. Waste Containers' + (selItem ? ' <span style="color:#0284c7;">(Tap destination)</span>' : "") + ':</div><div class="basics-carboy-grid">';
    BASICS_WASTE_BINS.forEach(function(b) {
      const inside = task.items.filter(function(it) { return placedItems[it.id] === b.id; });
      const canDrop = Boolean(selItem && placedItems[selItem.id] !== b.id);
      binsHtml += '<div class="basics-carboy' + (canDrop ? " armed" : "") + '" data-waste-bin="' + b.id + '" role="button" tabindex="0" aria-label="' + escapeHtml(b.label) + ' container" style="border-top:4px solid ' + b.color + ';' + (canDrop ? "box-shadow:0 0 0 2px " + b.color + "44;cursor:pointer;" : "") + '">' +
        '<div class="basics-carboy-title" style="color:' + b.color + ';">' + escapeHtml(b.label) + "</div>" +
        '<div class="basics-carboy-items">' +
          inside.map(function(it) {
            const isSel = sel === it.id;
            const cls = isSel ? " selected" : (basicsState.graded ? (wrongSet.has(it.id) ? " bad" : " ok") : "");
            return '<span class="basics-placed-chip' + cls + '" style="display:inline-flex;align-items:center;gap:4px;">' +
              '<button type="button" data-waste-item="' + it.id + '" title="Tap to move to another container" style="all:unset;cursor:pointer;font-weight:700;">' + escapeHtml(it.label) + "</button>" +
              '<button type="button" data-unplace="' + it.id + '" title="Return to unsorted tray" aria-label="Remove ' + escapeHtml(it.label) + '" style="all:unset;cursor:pointer;padding:0 3px;font-weight:800;opacity:0.75;">×</button>' +
            "</span>";
          }).join("") +
        "</div>" +
      "</div>";
    });
    binsHtml += "</div>";
    return trayHtml + binsHtml;
  }

  function buildSequenceHtml(task) {
    const seq = task.seq;
    const placed = basicsState.seqOrder;
    const remaining = task.shuffled.filter(function(st) { return placed.indexOf(st.id) < 0; });
    const stepMap = {};
    seq.steps.forEach(function(st) { stepMap[st.id] = st; });

    let html = "";
    if (basicsState.seqSplashMsg) {
      html += '<div class="basics-splash-warn">' + escapeHtml(basicsState.seqSplashMsg) + "</div>";
    }
    html += '<div class="basics-sub-label">Ordered Procedure (tap a step to remove):</div><div class="basics-seq-slots">';
    for (let i = 0; i < seq.steps.length; i++) {
      const sid = placed[i];
      if (sid && stepMap[sid]) {
        const stCls = basicsState.graded ? (seq.steps[i].id === sid ? " ok" : " bad") : "";
        html += '<button type="button" class="basics-seq-slot filled' + stCls + '" data-seq-rem="' + sid + '"><span class="mono">' + (i + 1) + ".</span> <span>" + escapeHtml(stepMap[sid].text) + "</span></button>";
      } else {
        html += '<div class="basics-seq-slot empty"><span class="mono">' + (i + 1) + '.</span> <span style="opacity:0.55;">Tap next step below…</span></div>';
      }
    }
    html += "</div>";
    if (remaining.length) {
      html += '<div class="basics-sub-label" style="margin-top:8px;">Available Steps (tap in order):</div><div class="basics-seq-tray">';
      remaining.forEach(function(st) {
        html += '<button type="button" class="basics-seq-pick" data-seq-add="' + st.id + '">' + escapeHtml(st.text) + "</button>";
      });
      html += "</div>";
    }
    return html;
  }

  /* ================= SDS DETECTIVE (GHS) ================= */
  function startNewSdsTask() {
    stopBasicsEquipTimer();
    basicsState.safetyKind = "sds";
    basicsState.sdsSeq += 1;
    const idx = (basicsState.sdsSeq - 1) % BASICS_SDS_TASKS.length;
    basicsState.sdsTask = BASICS_SDS_TASKS[idx];
    basicsState.sdsOpenSecs = {};
    basicsState.sdsSelectedPics = [];
    basicsState.usedHint = false;
    basicsState.graded = false;
    basicsState.lastResult = null;
    resetBasicsInputs();
    const btn = document.getElementById("basicsSubmitBtn");
    if (btn) btn.textContent = "Check Answer";
    renderBasicsLab();
  }

  function renderGhsDiamondSvg(key) {
    const g = GHS_PICTOGRAMS[key];
    if (!g) return "";
    return '<svg viewBox="0 0 100 100" class="basics-ghs-svg" aria-hidden="true">' +
      '<polygon points="50,5 95,50 50,95 5,50" fill="#ffffff" stroke="#dc2626" stroke-width="8" stroke-linejoin="miter"/>' +
      g.icon +
    "</svg>";
  }

  function buildSdsReaderHtml(task) {
    const chem = BASICS_SDS_RECORDS.find(function(c) { return c.id === task.chemId; }) || BASICS_SDS_RECORDS[0];
    const picked = basicsState.sdsSelectedPics || [];
    const labelSlots = picked.length
      ? picked.map(function(pk) { return renderGhsDiamondSvg(pk); }).join("")
      : '<span style="font-size:0.62rem;color:#64748b;align-self:center;text-align:center;">Select GHS diamonds →</span>';
    const bottleLabel =
      '<div class="basics-bottle-label" aria-label="Reagent bottle GHS label preview">' +
        '<div style="font-size:0.56rem;font-weight:800;letter-spacing:0.06em;color:#7b1113;text-transform:uppercase;">Reagent Bottle Label</div>' +
        '<div class="basics-bottle-label-title">' + escapeHtml(chem.name) + "</div>" +
        '<div class="basics-bottle-label-meta">' + escapeHtml(chem.formula) + " • CAS " + escapeHtml(chem.cas) + "</div>" +
        '<div class="basics-bottle-label-slots">' + labelSlots + "</div>" +
        '<div style="font-size:0.58rem;color:#475569;text-align:center;">Check <strong>Sec. 2</strong> to verify pictograms</div>' +
      "</div>";

    let docHtml = '<div class="basics-sds-doc">' +
      '<div class="basics-sds-doc-banner">' +
        '<strong>Safety Data Sheet</strong>' +
        '<span class="mono" style="font-size:0.64rem;color:var(--text-muted);">GHS Rev. 9 • ' + escapeHtml(chem.cas) + "</span>" +
      "</div>" +
      '<div class="basics-sds-list">';
    chem.sections.forEach(function(sec) {
      const open = Boolean(basicsState.sdsOpenSecs[sec.num]);
      let bodyHtml = escapeHtml(sec.body);
      if (sec.num === "2" && open) {
        bodyHtml += '<div class="basics-sds-pics">' + chem.pictograms.map(function(pk) {
          return '<div class="basics-sds-pic-item">' + renderGhsDiamondSvg(pk) + "<span>" + escapeHtml(GHS_PICTOGRAMS[pk].label) + "</span></div>";
        }).join("") + "</div>";
      }
      docHtml += '<div class="basics-sds-sec' + (open ? " open" : "") + '">' +
        '<button type="button" class="basics-sds-head" data-sds-sec="' + sec.num + '" aria-expanded="' + String(open) + '">' +
          '<span><strong class="mono">Sec. ' + sec.num + "</strong> — " + escapeHtml(sec.title) + "</span>" +
          "<span>" + bIcon(open ? "chevronDown" : "chevronRight") + "</span>" +
        "</button>" +
        (open ? ('<div class="basics-sds-body">' + bodyHtml + "</div>") : "") +
      "</div>";
    });
    docHtml += "</div></div>";
    return '<div class="basics-sds-layout">' + bottleLabel + docHtml + "</div>";
  }

  /* ================= EQUIPMENT (BALANCE, PIPETTE, pH, CUVETTE, BUNSEN) ================= */
  function stopBasicsEquipTimer() {
    if (basicsState.balTimer) {
      clearInterval(basicsState.balTimer);
      basicsState.balTimer = null;
    }
    if (basicsState.balSettleTimer) {
      clearTimeout(basicsState.balSettleTimer);
      basicsState.balSettleTimer = null;
    }
    basicsState.balSettling = false;
  }
  function getBalanceNetMass() {
    const gross = (basicsState.balHasBoat ? basicsState.balBoatMass : 0) + basicsState.balSampleMass;
    return +(gross - (basicsState.balTareOffset || 0)).toFixed(4);
  }

  function syncBasicsBalanceDriftTimer() {
    const ctx = getActiveBasicsCtx();
    const t = basicsState.equipTask;
    const labsOpen = Boolean(document.getElementById("view-labs")?.classList.contains("active"));
    const needsDrift = labsOpen && (vlabState.active === "basics") &&
      (ctx.modKey === "equip") && ctx.kind === "balance" &&
      t && t.type === "balance" && !basicsState.balDoorClosed && !basicsState.graded && !document.hidden;
    if (!needsDrift) {
      if (basicsState.balTimer) { clearInterval(basicsState.balTimer); basicsState.balTimer = null; }
      return;
    }
    if (basicsState.balTimer) return;
    basicsState.balTimer = setInterval(function() {
      const stillActive = Boolean(document.getElementById("view-labs")?.classList.contains("active"));
      if (!stillActive || !basicsState.equipTask || basicsState.equipTask.type !== "balance" || basicsState.balDoorClosed || basicsState.graded || document.hidden) {
        stopBasicsEquipTimer();
        return;
      }
      const dispEl = document.getElementById("basicsBalDisplayText");
      if (!dispEl) { stopBasicsEquipTimer(); return; }
      const val = getBalanceNetMass() + (Math.random() - 0.5) * 0.0024;
      dispEl.textContent = (Math.abs(val) < 0.00005 ? "0.0000" : val.toFixed(4)) + " g";
    }, 240);
  }

  function makeEquipmentTask(forcedType) {
    const types = ["balance", "pipette", "ph_cal", "cuvette", "bunsen"];
    const r = forcedType || types[Math.floor(Math.random() * types.length)];
    if (r === "balance") {
      const targets = [0.2500, 0.3500, 0.5000, 0.7500];
      const target = targets[Math.floor(Math.random() * targets.length)];
      return {
        type: "balance",
        title: "Analytical Balance (0.0001 g)",
        target: target,
        hint: "Place the boat → press TARE → add sample close to " + target.toFixed(4) + " g → close draft shield until STABLE → record all 4 decimal places.",
        why: "Closing draft-shield doors prevents air currents from drifting the last two digits, and taring removes the weighing-boat mass before adding sample."
      };
    }
    if (r === "pipette") {
      const pick = BASICS_PIPETTE_TARGETS[Math.floor(Math.random() * BASICS_PIPETTE_TARGETS.length)];
      const shuffled = shuffleArr(BASICS_PIPETTE_SEQ.concat([{ id: "stop2_pre", text: "Press to the 2nd stop before immersing tip", trap: true }]));
      return {
        type: "pipette",
        title: "Micropipette (" + pick.vol + " µL)",
        targetVol: pick.vol,
        bestPip: pick.best,
        shuffled: shuffled,
        hint: "Always pick the smallest pipette whose max covers " + pick.vol + " µL, dial the exact volume, and press only to the 1st stop before aspirating.",
        why: "Using the smallest matching range maximizes accuracy; pressing to the 2nd stop before drawing aspirates excess air-displacement volume."
      };
    }
    if (r === "ph_cal") {
      const shuffled = shuffleArr(BASICS_PH_CAL_STEPS.concat([{ id: "wipe_dry", text: "Rub glass bulb dry vigorously with paper towel", trap: true }]));
      return {
        type: "ph_cal",
        title: "pH Meter Calibration",
        shuffled: shuffled,
        hint: "Rinse with DI water, blot gently (never wipe!), calibrate offset at pH 7.00 first, then rinse/blot and calibrate slope at pH 4.00 or 10.00.",
        why: "Wiping scratches and builds static charge on the thin glass sensing bulb, causing slow drift and offset errors."
      };
    }
    if (r === "bunsen") {
      return {
        type: "bunsen",
        title: "Bunsen Burner Operation",
        hint: "Clear flammables → close the air collar → ignite the visible yellow flame → open the collar gradually for a stable blue flame.",
        why: "Clearing flammables and closing the air collar prevent flash fires and dangerous strike-backs; the inner blue cone provides clean, complete combustion."
      };
    }
    return {
      type: "cuvette",
      title: "UV-Vis Cuvette Prep & Blanking",
      hint: "Wipe fingerprints from the clear walls, rotate the cuvette 90° so the clear optical faces align with the beam (I₀), then press Zero / Blank.",
      why: "Frosted walls are strictly for gripping; placing frosted faces in the light path or leaving fingerprints scatters light and inflates absorbance."
    };
  }

  function applyEquipmentTaskState(task) {
    basicsState.equipTask = task;
    basicsState.equipKind = task.type;
    basicsState.balHasBoat = false;
    basicsState.balBoatMass = +(1.1500 + Math.random() * 0.3500).toFixed(4);
    basicsState.balTared = false;
    basicsState.balTareOffset = 0;
    basicsState.balSampleMass = 0;
    basicsState.balDoorClosed = false;
    basicsState.pipSelected = task.bestPip === "p20" ? "p200" : "p20";
    basicsState.pipDialVal = BASICS_PIPETTES[basicsState.pipSelected].min;
    basicsState.pipOrder = [];
    basicsState.pipWarnMsg = "";
    basicsState.phOrder = [];
    basicsState.phWarnMsg = "";
    basicsState.cuvClearFacing = false;
    basicsState.cuvWiped = false;
    basicsState.cuvZeroed = false;
    basicsState.bunsenCleared = false;
    basicsState.bunsenCollarClosed = false;
    basicsState.bunsenLit = false;
    basicsState.bunsenBlueCone = false;
    basicsState.bunsenWarnMsg = "";
  }

  function startNewEquipmentTask(forcedType) {
    stopBasicsEquipTimer();
    basicsState.equipSeq += 1;
    const task = makeEquipmentTask(forcedType);
    applyEquipmentTaskState(task);
    basicsState.usedHint = false;
    basicsState.graded = false;
    basicsState.lastResult = null;
    if (task.type === "balance") resetBasicsInputs();
    const btn = document.getElementById("basicsSubmitBtn");
    if (btn) btn.textContent = "Check Answer";
    renderBasicsLab();
  }

  function buildBalanceSvg() {
    const dark = Boolean(ptState.darkMode);
    const bg = dark ? "#0f172a" : "#f1f5f9", body = dark ? "#334155" : "#e2e8f0";
    const fg = dark ? "#e2e8f0" : "#1e293b", glassStroke = dark ? "#94a3b8" : "#64748b";
    const netMass = getBalanceNetMass();
    const displayStr = (Math.abs(netMass) < 0.00005 ? "0.0000" : netMass.toFixed(4)) + " g";
    const doorClosed = basicsState.balDoorClosed;
    const settling = doorClosed && basicsState.balSettling;
    const stable = doorClosed && !settling;
    const statusDotCol = stable ? "#22c55e" : "#f59e0b";
    const statusTxtCol = stable ? "#4ade80" : "#fbbf24";
    const statusLcdTxt = stable ? "STABLE" : (settling ? "SETTLING..." : "DRIFTING");
    const doorFill = doorClosed ? "rgba(56, 189, 248, 0.16)" : "rgba(56, 189, 248, 0.10)";
    const doorStroke = doorClosed ? "#0284c7" : "#d97706";
    const leftDoorX = doorClosed ? 129 : 84;
    const rightDoorX = doorClosed ? 221 : 266;
    const doorW = 90;
    const slidingDoors =
      '<g opacity="0.96">' +
        '<rect x="' + leftDoorX + '" y="44" width="' + doorW + '" height="127" rx="2" fill="' + doorFill + '" stroke="' + doorStroke + '" stroke-width="1.6"/>' +
        '<line x1="' + (leftDoorX + 12) + '" y1="54" x2="' + (leftDoorX + 26) + '" y2="160" stroke="#ffffff" stroke-width="2.4" opacity="0.22" stroke-linecap="round"/>' +
        '<rect x="' + (leftDoorX + doorW - 10) + '" y="96" width="5" height="28" rx="2" fill="' + (dark ? "#cbd5e1" : "#334155") + '"/>' +
        '<rect x="' + rightDoorX + '" y="44" width="' + doorW + '" height="127" rx="2" fill="' + doorFill + '" stroke="' + doorStroke + '" stroke-width="1.6"/>' +
        '<line x1="' + (rightDoorX + doorW - 26) + '" y1="54" x2="' + (rightDoorX + doorW - 12) + '" y2="160" stroke="#ffffff" stroke-width="2.4" opacity="0.22" stroke-linecap="round"/>' +
        '<rect x="' + (rightDoorX + 5) + '" y="96" width="5" height="28" rx="2" fill="' + (dark ? "#cbd5e1" : "#334155") + '"/>' +
      "</g>";
    const panRimSvg =
      '<rect x="158" y="168" width="124" height="5" rx="2" fill="' + (dark ? "#cbd5e1" : "#64748b") + '"/>' +
      '<ellipse cx="220" cy="168" rx="62" ry="3.2" fill="' + (dark ? "#e2e8f0" : "#cbd5e1") + '" stroke="#64748b" stroke-width="1"/>' +
      '<rect x="210" y="173" width="20" height="5" rx="1" fill="#475569"/>' +
      '<rect x="213" y="178" width="14" height="9" fill="#64748b"/>';
    const boatSvg = basicsState.balHasBoat ? '<path d="M168,154 L272,154 L258,168 L182,168 Z" fill="#f8fafc" stroke="#64748b" stroke-width="1.6"/>' : "";
    const pileR = basicsState.balSampleMass > 0 ? Math.min(26, 7 + Math.sqrt(basicsState.balSampleMass) * 24) : 0;
    const sampleSvg = (basicsState.balHasBoat && pileR > 0)
      ? '<path d="M' + (220 - pileR).toFixed(1) + ',154 Q220,' + (154 - pileR * 0.65).toFixed(1) + " " + (220 + pileR).toFixed(1) + ',154 Z" fill="#fde047" stroke="#ca8a04" stroke-width="1.1"/>'
      : "";
    const tareReady = basicsState.balHasBoat && !basicsState.graded;
    const tareFill = basicsState.balTared ? "#0284c7" : (tareReady ? "#16a34a" : (dark ? "#475569" : "#94a3b8"));
    return '<svg viewBox="0 0 440 280" class="basics-svg" role="img" aria-label="Analytical balance draft shield and display">' +
      '<rect x="0" y="0" width="440" height="280" fill="' + bg + '" rx="8"/>' +
      '<rect x="128" y="42" width="184" height="132" rx="4" fill="' + (dark ? "rgba(15,23,42,0.55)" : "rgba(255,255,255,0.65)") + '" stroke="' + glassStroke + '" stroke-width="2"/>' +
      '<line x1="78" y1="42" x2="362" y2="42" stroke="' + glassStroke + '" stroke-width="3" stroke-linecap="round"/>' +
      '<line x1="78" y1="173" x2="362" y2="173" stroke="' + glassStroke + '" stroke-width="3" stroke-linecap="round"/>' +
      panRimSvg + boatSvg + sampleSvg + slidingDoors +
      '<text x="220" y="34" text-anchor="middle" font-size="9.5" font-weight="800" fill="' + (stable ? "#16a34a" : "#d97706") + '">' + (doorClosed ? (stable ? "DRAFT DOORS CLOSED" : "DOORS CLOSED — SETTLING") : "DOORS SLID OPEN — AIR DRIFT") + "</text>" +
      '<rect x="96" y="185" width="248" height="79" rx="9" fill="' + body + '" stroke="' + fg + '" stroke-width="1.8"/>' +
      '<circle cx="113" cy="218" r="9.5" fill="' + (dark ? "#0f172a" : "#f8fafc") + '" stroke="#64748b" stroke-width="1.4"/>' +
      '<circle cx="113" cy="218" r="4.6" fill="none" stroke="#16a34a" stroke-width="1" stroke-dasharray="2,1.5"/>' +
      '<circle cx="113" cy="218" r="3.2" fill="#22c55e"/>' +
      '<text x="113" y="237" text-anchor="middle" font-size="6.4" font-weight="800" fill="' + fg + '" opacity="0.8">LVL</text>' +
      '<rect x="130" y="198" width="180" height="42" rx="5" fill="#0b1120" stroke="#475569" stroke-width="1.5"/>' +
      '<circle cx="144" cy="210" r="3.6" fill="' + statusDotCol + '"/>' +
      '<text x="153" y="213" font-size="7.5" font-weight="700" font-family="'IBM Plex Mono', monospace" fill="' + statusTxtCol + '">' + statusLcdTxt + "</text>" +
      (basicsState.balTared ? '<text x="298" y="213" text-anchor="end" font-size="7.5" font-weight="700" font-family="'IBM Plex Mono', monospace" fill="#38bdf8">NET</text>' : "") +
      '<text id="basicsBalDisplayText" x="298" y="233" text-anchor="end" font-size="20" font-weight="800" font-family="'IBM Plex Mono', monospace" fill="#4ade80">' + displayStr + "</text>" +
      '<g class="basics-hit" data-bal-tare="1" tabindex="0" role="button" aria-label="Tare balance" style="cursor:' + (tareReady ? "pointer" : "default") + ';">' +
        '<rect x="184" y="244" width="72" height="14" rx="4" fill="' + tareFill + '" opacity="' + (tareReady || basicsState.balTared ? "1" : "0.65") + '"/>' +
        '<text x="220" y="254" text-anchor="middle" font-size="7.8" font-weight="800" font-family="'IBM Plex Mono', monospace" fill="#ffffff">TARE</text>' +
      "</g>" +
      '<text x="326" y="222" text-anchor="middle" font-size="8.5" font-weight="800" font-family="'IBM Plex Mono', monospace" fill="' + fg + '" opacity="0.8">0.1</text>' +
      '<text x="326" y="231" text-anchor="middle" font-size="6.8" font-weight="700" fill="' + fg + '" opacity="0.65">mg</text>' +
    "</svg>";
  }

  function renderPipetteWindowMarkup(p, val) {
    const safeVal = Number.isFinite(val) ? val : p.min;
    if (p.id === "p20") {
      const s = safeVal.toFixed(1).split(".");
      return '<tspan fill="#4ade80">' + s[0].padStart(2, "0") + '</tspan><tspan fill="#f87171">.' + (s[1] || "0") + "</tspan>";
    }
    if (p.id === "p1000") {
      const mlParts = (safeVal / 1000).toFixed(3).split(".");
      return '<tspan fill="#f87171">' + mlParts[0] + '.</tspan><tspan fill="#4ade80">' + (mlParts[1] || "000") + "</tspan>";
    }
    return '<tspan fill="#4ade80">' + Math.round(safeVal).toString().padStart(3, "0") + "</tspan>";
  }

  function getPipetteMotionState() {
    const ord = basicsState.pipOrder || [];
    const last = ord.length ? ord[ord.length - 1] : "";
    const hasAsp = ord.indexOf("aspirate") >= 0;
    const hasDisp = ord.indexOf("dispense1") >= 0 || ord.indexOf("blowout") >= 0;
    const plungerY = last === "blowout" ? 9 : ((last === "stop1_pre" || last === "dispense1") ? 5 : 0);
    const p = BASICS_PIPETTES[basicsState.pipSelected] || BASICS_PIPETTES.p200;
    const frac = Math.max(0.12, Math.min(1, (Number(basicsState.pipDialVal) || p.min) / p.max));
    return { plungerY: plungerY, showLiq: hasAsp && !hasDisp, frac: frac };
  }

  function getPipetteRangeWarning(p, val) {
    if (!Number.isFinite(val)) return { text: "", err: false };
    if (val > p.max) return { text: "Exceeds " + p.name + " max (" + p.max + " µL) — pick a larger pipette", err: true };
    if (val < p.max * 0.10) {
      return {
        text: "<10% range — poor accuracy" + (val < p.min ? (" (below " + p.name + " min " + p.min + " µL)") : ""),
        err: true
      };
    }
    return { text: "", err: false };
  }

  const PIPETTE_TIP_SPECS = {
    p20: {
      cap: "#cbd5e1", capStroke: "#475569",
      collar: "M58,154 L70,154 L69,161 L59,161 Z",
      body: "M59,161 L69,161 L65.2,199 L62.8,199 Z",
      liq: "M61.2,181 L66.8,181 L65.2,199 L62.8,199 Z",
      rings: [173, 185],
      fill: "rgba(226, 232, 240, 0.72)"
    },
    p200: {
      cap: "#facc15", capStroke: "#a16207",
      collar: "M56,154 L72,154 L71,163 L57,163 Z",
      body: "M57,163 L71,163 L65.8,222 L62.2,222 Z",
      liq: "M59.5,190 L68.5,190 L65.8,222 L62.2,222 Z",
      rings: [179, 196],
      fill: "rgba(250, 204, 21, 0.74)"
    },
    p1000: {
      cap: "#2563eb", capStroke: "#1e3a8a",
      collar: "M53,154 L75,154 L74,166 L54,166 Z",
      body: "M54,166 L74,166 L66.8,248 L61.2,248 Z",
      liq: "M57.2,198 L70.8,198 L66.8,248 L61.2,248 Z",
      rings: [184, 204, 224],
      fill: "rgba(59, 130, 246, 0.68)"
    }
  };

  function buildPipetteVisualHtml(task) {
    const p = BASICS_PIPETTES[basicsState.pipSelected] || BASICS_PIPETTES.p200;
    const ts = PIPETTE_TIP_SPECS[p.id] || PIPETTE_TIP_SPECS.p200;
    const mot = getPipetteMotionState();
    const dark = Boolean(ptState.darkMode);
    const bg = dark ? "#0f172a" : "#ffffff", fg = dark ? "#e2e8f0" : "#1e293b";
    const bodyFill = dark ? "#334155" : "#e2e8f0";
    const unitHint = p.id === "p1000" ? (Math.round(basicsState.pipDialVal) + " µL") : "µL";
    const dividerX = p.id === "p20" ? 69 : (p.id === "p1000" ? 54 : -1);
    const ringsSvg = ts.rings.map(function(ry) {
      return '<line x1="56" y1="' + ry + '" x2="72" y2="' + ry + '" stroke="' + fg + '" stroke-width="0.7" opacity="0.35"/>';
    }).join("");
    let html = '<div id="bPipWrap" class="basics-split-pip" data-seq="' + basicsState.equipSeq + '" data-graded="' + (basicsState.graded ? 1 : 0) + '" data-dark="' + (dark ? 1 : 0) + '">' +
      '<svg class="basics-split-svg" viewBox="0 0 132 262" style="width:100%;max-height:252px;background:' + bg + ';border:1px solid var(--border-color);border-radius:8px;" role="img" aria-label="Realistic ' + p.name + ' micropipette">' +
        '<g id="bPipPlungerGrp" transform="translate(0,' + mot.plungerY + ')">' +
          '<rect x="57" y="21" width="14" height="17" fill="#94a3b8" stroke="' + fg + '" stroke-width="1"/>' +
          '<rect id="bPipCap" x="49" y="10" width="30" height="13" rx="5" fill="' + ts.cap + '" stroke="' + ts.capStroke + '" stroke-width="1.3"/>' +
          '<line x1="55" y1="14" x2="73" y2="14" stroke="#ffffff" stroke-width="1.6" opacity="0.4" stroke-linecap="round"/>' +
        "</g>" +
        '<rect x="81" y="34" width="10" height="14" rx="2" fill="#475569" stroke="' + fg + '" stroke-width="0.9"/>' +
        '<path d="M84,48 L84,132 L78,150 L74,150 L80,132 L80,48 Z" fill="#cbd5e1" stroke="#64748b" stroke-width="0.9"/>' +
        '<path d="M47,42 L34,46 Q29,48 31,53 Q33,57 38,54 L47,50 Z" fill="' + bodyFill + '" stroke="' + fg + '" stroke-width="1.3"/>' +
        '<path d="M47,36 L81,36 L81,98 L75,134 L53,134 L47,98 Z" fill="' + bodyFill + '" stroke="' + fg + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M51,42 L51,95" stroke="#ffffff" stroke-width="2.2" opacity="0.28" stroke-linecap="round"/>' +
        '<polygon points="53,134 75,134 71,154 57,154" fill="#64748b" stroke="' + fg + '" stroke-width="1.1"/>' +
        '<rect x="48" y="54" width="32" height="30" rx="3.5" fill="#0b1120" stroke="#64748b" stroke-width="1.2"/>' +
        '<line id="bPipDividerLine" x1="' + dividerX + '" y1="56" x2="' + dividerX + '" y2="82" stroke="#f87171" stroke-width="1" opacity="' + (dividerX > 0 ? "0.7" : "0") + '" stroke-dasharray="2,2"/>' +
        '<text id="bPipWindowText" x="64" y="73" text-anchor="middle" font-size="9.2" font-weight="800" font-family="'IBM Plex Mono', monospace">' + renderPipetteWindowMarkup(p, basicsState.pipDialVal) + "</text>" +
        '<text id="bPipUnitText" x="64" y="95" text-anchor="middle" font-size="6.4" font-weight="700" fill="' + fg + '" opacity="0.72">' + unitHint + "</text>" +
        '<text id="bPipNameText" x="64" y="108" text-anchor="middle" font-size="9.2" font-weight="800" fill="' + fg + '">' + p.name + "</text>" +
        '<text id="bPipScaleText" x="64" y="119" text-anchor="middle" font-size="6" font-weight="700" font-family="'IBM Plex Mono', monospace" fill="' + fg + '" opacity="0.78">' + p.min + "–" + p.max + " µL</text>" +
        '<path id="bPipTipCollar" d="' + ts.collar + '" fill="' + ts.fill + '" stroke="' + fg + '" stroke-width="1"/>' +
        '<path id="bPipTipPoly" d="' + ts.body + '" fill="' + ts.fill + '" stroke="' + fg + '" stroke-width="1.15" stroke-linejoin="round"/>' +
        '<g id="bPipTipRings">' + ringsSvg + "</g>" +
        '<path id="bPipLiquid" d="' + ts.liq + '" fill="rgba(14,165,233,0.72)" style="display:' + (mot.showLiq ? "" : "none") + ';"/>' +
      "</svg>" +
      '<div style="display:flex;flex-direction:column;gap:8px;">';
    if (basicsState.pipWarnMsg) html += '<div class="basics-splash-warn" style="margin-bottom:0;">' + bIcon("alertTriangle") + " " + escapeHtml(basicsState.pipWarnMsg.replace(/^⚠\s*/, "")) + "</div>";
    html += '<div class="basics-sub-label">Pipetting Sequence (tap steps in order):</div><div class="basics-seq-slots">';
    for (let i = 0; i < BASICS_PIPETTE_SEQ.length; i++) {
      const sid = basicsState.pipOrder[i];
      const meta = sid ? BASICS_PIPETTE_SEQ.find(function(x) { return x.id === sid; }) : null;
      if (meta) {
        const cls = basicsState.graded ? (BASICS_PIPETTE_SEQ[i].id === sid ? " ok" : " bad") : "";
        html += '<button type="button" class="basics-seq-slot filled' + cls + '" data-pip-rem="' + sid + '"><span class="mono">' + (i + 1) + ".</span> <span>" + escapeHtml(meta.text) + "</span></button>";
      } else {
        html += '<div class="basics-seq-slot empty"><span class="mono">' + (i + 1) + '.</span> <span style="opacity:0.55;">Tap next step…</span></div>';
      }
    }
    html += "</div>";
    const rem = task.shuffled.filter(function(st) { return basicsState.pipOrder.indexOf(st.id) < 0; });
    if (rem.length) {
      html += '<div class="basics-seq-tray">' + rem.map(function(st) {
        return '<button type="button" class="basics-seq-pick" data-pip-add="' + st.id + '">' + escapeHtml(st.text) + "</button>";
      }).join("") + "</div>";
    }
    return html + "</div></div>";
  }

  function syncPipetteDom() {
    const p = BASICS_PIPETTES[basicsState.pipSelected] || BASICS_PIPETTES.p200;
    const ts = PIPETTE_TIP_SPECS[p.id] || PIPETTE_TIP_SPECS.p200;
    const mot = getPipetteMotionState();
    const dark = Boolean(ptState.darkMode);
    const fg = dark ? "#e2e8f0" : "#1e293b";
    document.querySelectorAll("[data-pip-choice]").forEach(function(b) {
      b.classList.toggle("active", b.dataset.pipChoice === basicsState.pipSelected);
    });
    const dIn = document.getElementById("basicsPipDialInput");
    if (dIn) {
      dIn.min = String(p.min); dIn.max = String(p.max); dIn.step = String(p.step);
      if (document.activeElement !== dIn) dIn.value = String(basicsState.pipDialVal);
    }
    const winEl = document.getElementById("bPipWindowText");
    const divEl = document.getElementById("bPipDividerLine");
    const unitEl = document.getElementById("bPipUnitText");
    const nameEl = document.getElementById("bPipNameText");
    const scaleEl = document.getElementById("bPipScaleText");
    const capEl = document.getElementById("bPipCap");
    const colEl = document.getElementById("bPipTipCollar");
    const tipEl = document.getElementById("bPipTipPoly");
    const ringEl = document.getElementById("bPipTipRings");
    const liqEl = document.getElementById("bPipLiquid");
    const plgEl = document.getElementById("bPipPlungerGrp");
    const warnEl = document.getElementById("basicsPipRangeWarn");
    if (winEl) winEl.innerHTML = renderPipetteWindowMarkup(p, basicsState.pipDialVal);
    if (divEl) {
      const dx = p.id === "p20" ? 69 : (p.id === "p1000" ? 54 : -1);
      divEl.setAttribute("x1", String(dx));
      divEl.setAttribute("x2", String(dx));
      divEl.setAttribute("opacity", dx > 0 ? "0.7" : "0");
    }
    if (unitEl) unitEl.textContent = p.id === "p1000" ? (Math.round(basicsState.pipDialVal) + " µL") : "µL";
    if (nameEl) nameEl.textContent = p.name;
    if (scaleEl) scaleEl.textContent = p.min + "–" + p.max + " µL";
    if (capEl) { capEl.setAttribute("fill", ts.cap); capEl.setAttribute("stroke", ts.capStroke); }
    if (colEl) { colEl.setAttribute("d", ts.collar); colEl.setAttribute("fill", ts.fill); }
    if (tipEl) { tipEl.setAttribute("d", ts.body); tipEl.setAttribute("fill", ts.fill); }
    if (ringEl) {
      ringEl.innerHTML = ts.rings.map(function(ry) {
        return '<line x1="56" y1="' + ry + '" x2="72" y2="' + ry + '" stroke="' + fg + '" stroke-width="0.7" opacity="0.35"/>';
      }).join("");
    }
    if (liqEl) {
      const tipTopY = p.id === "p20" ? 163 : (p.id === "p1000" ? 169 : 165);
      const tipBotY = p.id === "p20" ? 199 : (p.id === "p1000" ? 248 : 222);
      const topW = p.id === "p20" ? 4.8 : (p.id === "p1000" ? 9.5 : 6.6);
      const botW = p.id === "p20" ? 1.2 : (p.id === "p1000" ? 2.8 : 1.8);
      const liqTopY = tipBotY - (tipBotY - tipTopY) * mot.frac;
      const hw = topW + (botW - topW) * ((liqTopY - tipTopY) / (tipBotY - tipTopY));
      liqEl.setAttribute("d", "M" + (64 - hw).toFixed(1) + "," + liqTopY.toFixed(1) + " L" + (64 + hw).toFixed(1) + "," + liqTopY.toFixed(1) + " L" + (64 + botW).toFixed(1) + "," + tipBotY + " L" + (64 - botW).toFixed(1) + "," + tipBotY + " Z");
      liqEl.style.display = mot.showLiq ? "" : "none";
    }
    if (plgEl) plgEl.setAttribute("transform", "translate(0," + mot.plungerY + ")");
    if (warnEl) {
      const w = getPipetteRangeWarning(p, basicsState.pipDialVal);
      warnEl.textContent = w.text;
      warnEl.classList.toggle("err", w.err);
    }
  }

  function buildPhCalHtml(task) {
    const dark = Boolean(ptState.darkMode);
    const bg = dark ? "#0f172a" : "#ffffff", fg = dark ? "#e2e8f0" : "#1e293b";
    const ord = basicsState.phOrder || [];
    const has7 = ord.indexOf("buf7") >= 0;
    const hasSlope = ord.indexOf("buf4") >= 0;
    const lastPhStep = ord.length ? ord[ord.length - 1] : "";
    const isRinsing = lastPhStep === "rinse1" || lastPhStep === "rinse2" || lastPhStep === "blot1";
    const lcdVal = (hasSlope && !isRinsing) ? "4.00 pH" : ((has7 && !isRinsing) ? "7.00 pH" : "--.-- pH");
    const beakerFill = (hasSlope && lastPhStep === "buf4") ? "rgba(244,114,182,0.52)" : ((has7 && lastPhStep === "buf7") ? "rgba(250,204,21,0.50)" : "rgba(56,189,248,0.38)");
    const beakerLbl = (hasSlope && lastPhStep === "buf4") ? "pH 4" : ((has7 && lastPhStep === "buf7") ? "pH 7" : "DI");
    const meterSvg =
      '<svg class="basics-split-svg" viewBox="0 0 156 218" style="width:100%;max-height:220px;background:' + bg + ';border:1px solid var(--border-color);border-radius:8px;" role="img" aria-label="Benchtop pH meter and glass electrode">' +
        // Meter console + LCD
        '<rect x="12" y="114" width="76" height="82" rx="7" fill="' + (dark ? "#334155" : "#e2e8f0") + '" stroke="' + fg + '" stroke-width="1.5"/>' +
        '<rect x="20" y="124" width="60" height="30" rx="4" fill="#0b1120" stroke="#475569"/>' +
        '<text x="50" y="143" text-anchor="middle" font-size="9.5" font-weight="800" font-family="'IBM Plex Mono', monospace" fill="#4ade80">' + lcdVal + "</text>" +
        '<circle cx="30" cy="172" r="4" fill="#16a34a"/><circle cx="50" cy="172" r="4" fill="#0284c7"/><circle cx="70" cy="172" r="4" fill="#64748b"/>' +
        '<text x="50" y="187" text-anchor="middle" font-size="6.4" font-weight="700" fill="' + fg + '" opacity="0.72">CAL / READ</text>' +
        // Articulated electrode arm & glass bulb probe
        '<path d="M84,132 L92,42 L120,42 L120,66" fill="none" stroke="#64748b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<rect x="114" y="66" width="12" height="92" rx="4" fill="rgba(226,232,240,0.65)" stroke="' + fg + '" stroke-width="1.3"/>' +
        '<circle cx="120" cy="162" r="7" fill="rgba(56,189,248,0.45)" stroke="' + fg + '" stroke-width="1.2"/>' +
        // Sample / buffer beaker
        '<rect x="98" y="144" width="44" height="52" rx="2" fill="' + beakerFill + '" stroke="' + fg + '" stroke-width="1.5"/>' +
        '<text x="120" y="187" text-anchor="middle" font-size="8" font-weight="800" fill="' + fg + '">' + beakerLbl + "</text>" +
        // Buffer mini-bottles
        '<rect x="16" y="62" width="16" height="32" rx="3" fill="rgba(250,204,21,0.55)" stroke="' + fg + '" stroke-width="1"/><text x="24" y="81" text-anchor="middle" font-size="6.5" font-weight="800" fill="#0f172a">7</text>' +
        '<rect x="37" y="62" width="16" height="32" rx="3" fill="rgba(244,114,182,0.55)" stroke="' + fg + '" stroke-width="1"/><text x="45" y="81" text-anchor="middle" font-size="6.5" font-weight="800" fill="#0f172a">4</text>' +
        '<rect x="58" y="62" width="16" height="32" rx="3" fill="rgba(96,165,250,0.55)" stroke="' + fg + '" stroke-width="1"/><text x="66" y="81" text-anchor="middle" font-size="6.2" font-weight="800" fill="#0f172a">10</text>' +
        '<text x="45" y="54" text-anchor="middle" font-size="6.4" font-weight="700" fill="' + fg + '" opacity="0.72">BUFFERS</text>' +
        '<rect x="12" y="196" width="134" height="10" rx="2" fill="' + (dark ? "#475569" : "#cbd5e1") + '"/>' +
      "</svg>";
    let html = '<div class="basics-split-ph">' + meterSvg + '<div>';
    if (basicsState.phWarnMsg) html += '<div class="basics-splash-warn">' + bIcon("alertTriangle") + " " + escapeHtml(basicsState.phWarnMsg.replace(/^⚠\s*/, "")) + "</div>";
    html += '<div class="basics-sub-label">Calibration Order (tap to remove):</div><div class="basics-seq-slots">';
    for (let i = 0; i < BASICS_PH_CAL_STEPS.length; i++) {
      const sid = basicsState.phOrder[i];
      const meta = sid ? BASICS_PH_CAL_STEPS.find(function(x) { return x.id === sid; }) : null;
      if (meta) {
        const cls = basicsState.graded ? (BASICS_PH_CAL_STEPS[i].id === sid ? " ok" : " bad") : "";
        html += '<button type="button" class="basics-seq-slot filled' + cls + '" data-ph-rem="' + sid + '"><span class="mono">' + (i + 1) + ".</span> <span>" + escapeHtml(meta.text) + "</span></button>";
      } else {
        html += '<div class="basics-seq-slot empty"><span class="mono">' + (i + 1) + '.</span> <span style="opacity:0.55;">Tap next step…</span></div>';
      }
    }
    html += "</div>";
    const rem = task.shuffled.filter(function(st) { return basicsState.phOrder.indexOf(st.id) < 0; });
    if (rem.length) {
      html += '<div class="basics-sub-label" style="margin-top:8px;">Available Actions:</div><div class="basics-seq-tray">' + rem.map(function(st) {
        return '<button type="button" class="basics-seq-pick" data-ph-add="' + st.id + '">' + escapeHtml(st.text) + "</button>";
      }).join("") + "</div>";
    }
    return html + "</div></div>";
  }

  function buildCuvettePrepSvg() {
    const dark = Boolean(ptState.darkMode);
    const bg = dark ? "#0f172a" : "#ffffff";
    const fg = dark ? "#e2e8f0" : "#1e293b";
    const muted = dark ? "#94a3b8" : "#64748b";
    const clear = basicsState.cuvClearFacing;
    const wiped = basicsState.cuvWiped;
    const zeroed = basicsState.cuvZeroed;
    const ready = clear && wiped;
    const beamOpacity = ready ? 0.92 : 0.24;
    const status = zeroed ? "Reference blank measured — zero set" :
      (!clear ? "Rotate: clear optical faces must align with the beam" :
        (!wiped ? "Wipe the optical faces before blanking" : "Ready to measure the reference blank"));
    const statusColor = zeroed ? "#16a34a" : (ready ? "#d97706" : "#dc2626");
    const lcd = zeroed ? "0.000 AU" : (!clear ? "SCATTER" : (!wiped ? "DIRTY" : "READY"));

    return '<svg viewBox="0 0 440 240" class="basics-svg" role="img" aria-label="UV-Vis cuvette containing a matrix-matched blank, with optical faces aligned to the beam">' +
      '<defs>' +
        '<pattern id="cuvFrostPat" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#64748b" stroke-width="2.2" opacity="0.55"/></pattern>' +
        '<linearGradient id="cuvBlankLiquid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bae6fd" stop-opacity="0.66"/><stop offset="1" stop-color="#0284c7" stop-opacity="0.32"/></linearGradient>' +
      '</defs>' +
      '<rect x="0" y="0" width="440" height="240" fill="' + bg + '" rx="8"/>' +
      '<text x="28" y="48" font-size="8.5" font-weight="800" letter-spacing="0.5" fill="' + muted + '">INCIDENT BEAM</text>' +
      '<line x1="28" y1="116" x2="178" y2="116" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>' +
      '<polygon points="174,109 185,116 174,123" fill="#f59e0b"/>' +
      '<text x="78" y="101" text-anchor="middle" font-size="11" font-weight="800" fill="' + fg + '">I₀</text>' +
      '<rect x="190" y="106" width="60" height="38" fill="url(#cuvBlankLiquid)"/>' +
      '<path d="M190,106 Q220,103 250,106" fill="none" stroke="#0284c7" stroke-width="1.4" opacity="0.9"/>' +
      '<rect x="186" y="82" width="68" height="68" rx="3" fill="rgba(56,189,248,0.08)" stroke="' + fg + '" stroke-width="2.2"/>' +
      '<rect x="186" y="82" width="8" height="68" fill="' + (clear ? "rgba(56,189,248,0.18)" : "url(#cuvFrostPat)") + '"/>' +
      '<rect x="246" y="82" width="8" height="68" fill="' + (clear ? "rgba(56,189,248,0.18)" : "url(#cuvFrostPat)") + '"/>' +
      '<rect x="194" y="82" width="52" height="7" fill="' + (clear ? "url(#cuvFrostPat)" : "rgba(56,189,248,0.18)") + '"/>' +
      '<rect x="194" y="143" width="52" height="7" fill="' + (clear ? "url(#cuvFrostPat)" : "rgba(56,189,248,0.18)") + '"/>' +
      (!wiped ? '<g fill="none" stroke="#b45309" stroke-width="1.2" opacity="0.82"><ellipse cx="204" cy="108" rx="6" ry="4"/><ellipse cx="204" cy="108" rx="3" ry="1.8"/><ellipse cx="234" cy="124" rx="6.5" ry="4.2"/><ellipse cx="234" cy="124" rx="3.2" ry="2"/></g>' : "") +
      '<line x1="186" y1="163" x2="254" y2="163" stroke="' + muted + '" stroke-width="1.1" opacity="0.7"/>' +
      '<line x1="186" y1="159" x2="186" y2="167" stroke="' + muted + '" stroke-width="1.1" opacity="0.7"/>' +
      '<line x1="254" y1="159" x2="254" y2="167" stroke="' + muted + '" stroke-width="1.1" opacity="0.7"/>' +
      '<text x="220" y="176" text-anchor="middle" font-size="8" font-weight="700" font-family="'IBM Plex Mono', monospace" fill="' + fg + '">1.0 cm path</text>' +
      '<text x="220" y="188" text-anchor="middle" font-size="7.2" font-weight="700" fill="' + muted + '">Blank: same solvent / matrix as sample</text>' +
      '<line x1="256" y1="116" x2="358" y2="116" stroke="rgba(245,158,11,' + beamOpacity + ')" stroke-width="5" stroke-linecap="round"/>' +
      '<polygon points="353,109 364,116 353,123" fill="rgba(245,158,11,' + beamOpacity + ')"/>' +
      '<text x="307" y="101" text-anchor="middle" font-size="9" font-weight="800" fill="' + fg + '">TRANSMITTED</text>' +
      '<rect x="368" y="88" width="54" height="56" rx="6" fill="' + (dark ? "#334155" : "#e2e8f0") + '" stroke="' + fg + '" stroke-width="1.8"/>' +
      '<rect x="374" y="100" width="42" height="32" rx="4" fill="#0b1120" stroke="#475569"/>' +
      '<text x="395" y="119" text-anchor="middle" font-size="7.2" font-weight="800" font-family="'IBM Plex Mono', monospace" fill="' + (zeroed ? "#4ade80" : (ready ? "#fbbf24" : "#f87171")) + '">' + lcd + "</text>" +
      '<text x="220" y="216" text-anchor="middle" font-size="9.2" font-weight="800" fill="' + statusColor + '">' + status + "</text>" +
      '<text x="220" y="230" text-anchor="middle" font-size="7.6" font-weight="600" fill="' + muted + '">' + (wiped ? "Optical faces clean" : "Fingerprints reduce transmission") + " • " + (zeroed ? "Blank zero set" : "Blank not yet measured") + "</text>" +
    "</svg>";
  }

  function buildBunsenSvg() {
    const dark = Boolean(ptState.darkMode);
    const bg = dark ? "#0f172a" : "#f8fafc";
    const fg = dark ? "#e2e8f0" : "#1e293b";
    const muted = dark ? "#94a3b8" : "#64748b";
    const cleared = basicsState.bunsenCleared;
    const closed = basicsState.bunsenCollarClosed;
    const lit = basicsState.bunsenLit;
    const blue = basicsState.bunsenBlueCone;
    const flameSvg = !lit ? "" : (blue
      ? '<path d="M220,124 C204,100 204,74 220,26 C236,74 236,100 220,124 Z" fill="rgba(37,99,235,0.26)" stroke="#60a5fa" stroke-width="1"/>' +
        '<path d="M220,124 C213,104 213,89 220,66 C227,89 227,104 220,124 Z" fill="#38bdf8" opacity="0.95"/>' +
        '<path d="M220,124 C217,111 218,101 220,92 C222,101 223,111 220,124 Z" fill="#e0f2fe" opacity="0.92"/>'
      : '<path d="M220,124 C198,99 197,72 220,24 C243,72 242,99 220,124 Z" fill="#f97316" opacity="0.9"/>' +
        '<path d="M220,124 C210,104 211,86 220,58 C229,86 230,104 220,124 Z" fill="#fde047"/>');
    const solventSvg = !cleared
      ? '<g aria-label="Flammable solvent bottle too close to burner">' +
          '<ellipse cx="312" cy="232" rx="20" ry="2.8" fill="rgba(0,0,0,0.16)"/>' +
          '<path d="M296,184 Q296,180 301,178 L301,171 L315,171 L315,178 Q320,180 320,184 L320,226 Q320,231 316,231 L300,231 Q296,231 296,226 Z" fill="rgba(245,158,11,0.52)" stroke="#92400e" stroke-width="1.4"/>' +
          '<rect x="300" y="198" width="16" height="17" rx="1" fill="#fff7ed" stroke="#b45309" stroke-width="0.7"/>' +
          '<text x="308" y="209" text-anchor="middle" font-size="6.3" font-weight="800" fill="#7c2d12">HEX</text>' +
          '<rect x="300" y="168" width="16" height="5" rx="1.5" fill="#dc2626" stroke="#7f1d1d" stroke-width="0.8"/>' +
          '<text x="308" y="160" text-anchor="middle" font-size="7" font-weight="800" fill="#dc2626">FLAMMABLE</text>' +
        "</g>"
      : '<text x="330" y="210" text-anchor="middle" font-size="8.5" font-weight="700" fill="#16a34a">Flammables removed</text>';
    const statusTxt = !lit
      ? (closed ? "Air ports closed • ready to ignite" : "Close air ports before ignition")
      : (closed ? "Luminous yellow safety flame • ports closed" : (blue ? "Stable non-luminous blue flame • ports open" : "Open air ports gradually"));
    const statusCol = (cleared && lit && blue && !closed) ? "#16a34a" : (!cleared ? "#dc2626" : "#d97706");
    const portFill = closed ? (dark ? "#0f172a" : "#334155") : "#bae6fd";

    return (basicsState.bunsenWarnMsg
      ? '<div class="basics-splash-warn" style="margin-bottom:6px;">' + bIcon("alertTriangle") + " " + escapeHtml(basicsState.bunsenWarnMsg.replace(/^⚠\s*/, "")) + "</div>"
      : "") +
      '<svg viewBox="0 0 440 264" class="basics-svg" role="img" aria-label="Bunsen burner with air collar, gas hose, and adjustable flame">' +
        '<defs><linearGradient id="burnerBarrel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#64748b"/><stop offset="0.45" stop-color="#e2e8f0"/><stop offset="1" stop-color="#64748b"/></linearGradient></defs>' +
        '<rect x="0" y="0" width="440" height="264" fill="' + bg + '" rx="8"/>' +
        '<rect x="0" y="232" width="440" height="32" fill="' + (dark ? "#1e293b" : "#cbd5e1") + '"/>' +
        '<line x1="0" y1="232" x2="440" y2="232" stroke="' + muted + '" stroke-width="1.2"/>' +
        flameSvg +
        '<rect x="36" y="202" width="24" height="30" rx="3" fill="#b45309" stroke="' + fg + '" stroke-width="1.2"/>' +
        '<circle cx="48" cy="198" r="6" fill="#f59e0b" stroke="#78350f" stroke-width="1.1"/>' +
        '<path d="M60,218 C102,218 132,236 174,218" fill="none" stroke="#b91c1c" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M60,218 C102,218 132,236 174,218" fill="none" stroke="#fecaca" stroke-width="1" opacity="0.7" stroke-linecap="round"/>' +
        '<rect x="172" y="213" width="14" height="10" rx="2" fill="#94a3b8" stroke="' + fg + '" stroke-width="1"/>' +
        '<rect x="207" y="126" width="26" height="72" fill="url(#burnerBarrel)" stroke="' + fg + '" stroke-width="1.4"/>' +
        '<ellipse cx="220" cy="126" rx="13" ry="3.2" fill="#64748b" stroke="' + fg + '" stroke-width="1.1"/>' +
        '<ellipse cx="220" cy="126" rx="8.5" ry="1.8" fill="#0f172a" stroke="#cbd5e1" stroke-width="0.6"/>' +
        '<line x1="212" y1="134" x2="212" y2="188" stroke="#ffffff" stroke-width="2" opacity="0.35" stroke-linecap="round"/>' +
        '<rect x="202" y="188" width="36" height="20" rx="3" fill="#64748b" stroke="' + fg + '" stroke-width="1.3"/>' +
        '<rect x="208" y="194" width="24" height="9" rx="4.5" fill="' + portFill + '" stroke="#cbd5e1" stroke-width="0.9"/>' +
        '<line x1="205" y1="185" x2="235" y2="185" stroke="' + (closed ? "#d97706" : "#16a34a") + '" stroke-width="2.2" stroke-linecap="round"/>' +
        '<text x="220" y="178" text-anchor="middle" font-size="7" font-weight="800" fill="' + muted + '">AIR ' + (closed ? "CLOSED" : "OPEN") + "</text>" +
        '<ellipse cx="220" cy="235" rx="55" ry="4" fill="rgba(0,0,0,0.18)"/>' +
        '<path d="M178,232 L190,211 L250,211 L262,232 Z" fill="#475569" stroke="' + fg + '" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<rect x="171" y="229" width="98" height="4" rx="2" fill="#334155"/>' +
        solventSvg +
        // Status strip positioned safely on bench lip below the flame
        '<circle cx="26" cy="249" r="3.8" fill="' + statusCol + '"/>' +
        '<text x="36" y="252" font-size="9" font-weight="800" fill="' + statusCol + '">' + statusTxt + "</text>" +
      "</svg>";
    }

  /* ================= UNIFIED POOL ROTATORS ================= */
  function startNewEquipPoolTask() {
    basicsState.equipPoolSeq += 1;
    const seq = basicsState.equipPoolSeq;
    const order = [
      { kind: "glassware", arg: "burette" },
      { kind: "equipment", arg: "balance" },
      { kind: "equipment", arg: "pipette" },
      { kind: "glassware", arg: "mohr_pipette" },
      { kind: "equipment", arg: "ph_cal" },
      { kind: "equipment", arg: "bunsen" },
      { kind: "glassware", arg: "transfer_pip_fill" },
      { kind: "glassware", arg: "cylinder" },
      { kind: "equipment", arg: "cuvette" },
      { kind: "glassware", arg: "flask_fill" }
    ];
    const pick = seq <= order.length ? order[seq - 1] : order[Math.floor(Math.random() * order.length)];
    if (pick.kind === "glassware") startNewGlasswareTask(pick.arg);
    else startNewEquipmentTask(pick.arg);
  }

  function startNewSafetyPoolTask() {
    basicsState.safetyPoolSeq += 1;
    const seq = basicsState.safetyPoolSeq;
    const order = [
      { kind: "safety", arg: "hazard_hunt" },
      { kind: "sds" },
      { kind: "safety", arg: "waste_sort" },
      { kind: "sds" },
      { kind: "safety", arg: "sequence" },
      { kind: "sds" },
      { kind: "sds" }
    ];
    const pick = seq <= order.length
      ? order[seq - 1]
      : (Math.random() < 0.5 ? { kind: "safety", arg: null } : { kind: "sds" });
    if (pick.kind === "sds") startNewSdsTask();
    else startNewSafetyTask(pick.arg);
  }

  function startNewDocsPoolTask() {
    basicsState.docsPoolSeq += 1;
    const seq = basicsState.docsPoolSeq;
    if (seq <= 6) {
      startNewStatsTask(seq - 1);
    } else if (seq === 7) {
      startNewNotebookTask();
    } else if (Math.random() < 0.65) {
      startNewStatsTask();
    } else {
      startNewNotebookTask();
    }
  }

  /* ================= SHARED RENDER & GRADING ================= */
  function renderBasicsMasteryStrip() {
    const strip = document.getElementById("basicsMasteryStrip");
    if (!strip || !basicsState.progress) return;
    const activeSub = vlabState.basicsSub || "equip";
    strip.innerHTML = BASICS_MODULES.map(function(m) {
      const p = basicsState.progress[m.key];
      const isAct = activeSub === m.key;
      const cls = isAct ? (p.cleared ? "ok" : "warn") : "";
      const actCls = isAct ? " active" : "";
      const txt = p.cleared ? (m.label + " ✓") : (m.live ? (m.label + " " + p.streak + "/" + m.clearTarget) : m.label);
      return '<button type="button" class="lab-status-pill basics-badge-btn ' + cls + actCls + '" data-basics-jump="' + m.key + '" style="opacity:' + (m.live ? "1" : "0.48") + ';" title="Open ' + escapeHtml(m.title) + (m.live ? (" • Best streak: " + p.bestStreak) : "") + '"><span>' + txt + "</span></button>";
    }).join("");
    strip.querySelectorAll("[data-basics-jump]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        activateVLab("basics", btn.dataset.basicsJump);
      });
    });
  }

  function onActivate(el, handler) {
    if (!el) return;
    el.addEventListener("click", handler);
    el.addEventListener("keydown", function(e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handler(e); }
    });
  }

  function bindStageInteractions(stage, kind) {
    if (kind === "safety" && basicsState.safetyTask) {
      const t = basicsState.safetyTask;
      if (t.type === "hazard_hunt") {
        stage.querySelectorAll(".basics-hit").forEach(function(el) {
          onActivate(el, function() {
            if (basicsState.graded) return;
            const hid = el.dataset.haz;
            if (hid === "safe") {
              showPhotonToast("That setup looks safe — keep checking!");
              return;
            }
            if (basicsState.safetyFoundIds.indexOf(hid) < 0) {
              basicsState.safetyFoundIds.push(hid);
              const meta = BASICS_HAZARDS.find(function(h) { return h.id === hid; });
              showPhotonToast("Caught: " + (meta ? meta.name : hid) + " ✓");
              renderBasicsLab();
            }
          });
        });
      } else if (t.type === "waste_sort") {
        stage.querySelectorAll("[data-waste-item]").forEach(function(btn) {
          btn.addEventListener("click", function(e) {
            e.stopPropagation();
            if (basicsState.graded) return;
            const id = btn.dataset.wasteItem;
            basicsState.wasteSelectedId = basicsState.wasteSelectedId === id ? null : id;
            renderBasicsLab();
          });
        });
        stage.querySelectorAll("[data-waste-clear]").forEach(function(btn) {
          btn.addEventListener("click", function() {
            basicsState.wasteSelectedId = null;
            renderBasicsLab();
          });
        });
        stage.querySelectorAll("[data-unplace]").forEach(function(btn) {
          btn.addEventListener("click", function(e) {
            e.stopPropagation();
            if (basicsState.graded) return;
            delete basicsState.wastePlaced[btn.dataset.unplace];
            renderBasicsLab();
          });
        });
        stage.querySelectorAll("[data-waste-bin]").forEach(function(bin) {
          onActivate(bin, function() {
            if (basicsState.graded || !basicsState.wasteSelectedId) return;
            basicsState.wastePlaced[basicsState.wasteSelectedId] = bin.dataset.wasteBin;
            basicsState.wasteSelectedId = null;
            renderBasicsLab();
          });
        });
      } else if (t.type === "sequence") {
        stage.querySelectorAll("[data-seq-add]").forEach(function(btn) {
          btn.addEventListener("click", function() {
            if (basicsState.graded) return;
            const id = btn.dataset.seqAdd;
            const trap = t.seq.splashTrap;
            if (trap && id === trap.badId && basicsState.seqOrder.indexOf(trap.beforeId) < 0) {
              basicsState.seqSplashMsg = "⚠ " + trap.msg;
              showPhotonToast(trap.msg, true);
              renderBasicsLab();
              return;
            }
            basicsState.seqSplashMsg = "";
            basicsState.seqOrder.push(id);
            renderBasicsLab();
          });
        });
        stage.querySelectorAll("[data-seq-rem]").forEach(function(btn) {
          btn.addEventListener("click", function() {
            if (basicsState.graded) return;
            basicsState.seqOrder = basicsState.seqOrder.filter(function(x) { return x !== btn.dataset.seqRem; });
            renderBasicsLab();
          });
        });
      }
    } else if (kind === "sds") {
      stage.querySelectorAll("[data-sds-sec]").forEach(function(btn) {
        btn.addEventListener("click", function() {
          const n = btn.dataset.sdsSec;
          basicsState.sdsOpenSecs[n] = !basicsState.sdsOpenSecs[n];
          renderBasicsLab();
        });
      });
    } else if (kind === "balance") {
      const tareSvgBtn = stage.querySelector("[data-bal-tare]");
      onActivate(tareSvgBtn, function() {
        if (basicsState.graded || !basicsState.balHasBoat) return;
        document.getElementById("basicsBalTareBtn")?.click();
      });
    } else if (kind === "pipette" && basicsState.equipTask) {
      stage.querySelectorAll("[data-pip-add]").forEach(function(btn) {
        btn.addEventListener("click", function() {
          if (basicsState.graded) return;
          const id = btn.dataset.pipAdd;
          if (id === "stop2_pre") {
            basicsState.pipWarnMsg = "⚠ Over-aspiration! Only press to the 1st stop before drawing liquid — 2nd stop is blow-out only!";
            showPhotonToast("2nd stop before immersing aspirates too much!", true);
            renderBasicsLab();
            return;
          }
          basicsState.pipWarnMsg = "";
          basicsState.pipOrder.push(id);
          renderBasicsLab();
        });
      });
      stage.querySelectorAll("[data-pip-rem]").forEach(function(btn) {
        btn.addEventListener("click", function() {
          if (basicsState.graded) return;
          basicsState.pipOrder = basicsState.pipOrder.filter(function(x) { return x !== btn.dataset.pipRem; });
          renderBasicsLab();
        });
      });
    } else if (kind === "ph_cal" && basicsState.equipTask) {
      stage.querySelectorAll("[data-ph-add]").forEach(function(btn) {
        btn.addEventListener("click", function() {
          if (basicsState.graded) return;
          const id = btn.dataset.phAdd;
          if (id === "wipe_dry") {
            basicsState.phWarnMsg = "⚠ Static charge! Never wipe the glass bulb dry — gently blot with lint-free tissue.";
            showPhotonToast("Blot gently — wiping scratches/charges the bulb!", true);
            renderBasicsLab();
            return;
          }
          basicsState.phWarnMsg = "";
          basicsState.phOrder.push(id);
          renderBasicsLab();
        });
      });
      stage.querySelectorAll("[data-ph-rem]").forEach(function(btn) {
        btn.addEventListener("click", function() {
          if (basicsState.graded) return;
          basicsState.phOrder = basicsState.phOrder.filter(function(x) { return x !== btn.dataset.phRem; });
          renderBasicsLab();
        });
      });
    }
  }

  function renderBasicsLab() {
    if (!basicsState.progress) loadBasicsProgress();
    const ctx = getActiveBasicsCtx();
    const rawSub = ctx.rawSub;
    const isExamActive = ctx.isExamActive;
    const sub = ctx.modKey;
    const kind = ctx.kind;

    if (basicsState.lastRenderedSub !== rawSub) {
      basicsState.lastRenderedSub = rawSub;
      basicsState.lastResult = null;
      basicsState.graded = false;
      basicsState.usedHint = false;
      stopBasicsEquipTimer();
      const btn = document.getElementById("basicsSubmitBtn");
      if (btn) btn.textContent = isExamActive ? "Submit Answer" : "Check Answer";
    }

    const stage = document.getElementById("basicsStage");
    const ctrl = document.getElementById("basicsLiveControls");
    const soon = document.getElementById("basicsComingSoonBox");
    const glsBox = document.getElementById("basicsGlasswareControls");
    const sdsBox = document.getElementById("basicsSdsControls");
    const eqBox = document.getElementById("basicsEquipControls");
    const stBox = document.getElementById("basicsStatsControls");
    const nbBox = document.getElementById("basicsNotebookControls");
    const readout = document.getElementById("basicsReadout");
    const promptEl = document.getElementById("basicsPromptText");
    const conceptT = document.getElementById("labConceptTitle");
    const conceptB = document.getElementById("labConceptText");
    if (!stage) return;

    renderBasicsMasteryStrip();
    setLabDynamicEq("");
    setLabChallenge("", "", null);

    if (rawSub === "exam" && (!basicsState.examActive || basicsState.examDone)) {
      if (ctrl) ctrl.style.display = "none";
      if (soon) soon.style.display = "none";
      renderExamStage(stage, promptEl, conceptT, conceptB);
      if (typeof syncVlabMobileShell === "function") syncVlabMobileShell();
      return;
    }

    const isEquipCtrl = kind === "balance" || kind === "pipette" || kind === "ph_cal" || kind === "cuvette" || kind === "bunsen";
    if (ctrl) ctrl.style.display = "block";
    if (soon) soon.style.display = "none";
    if (glsBox) glsBox.style.display = kind === "glassware" ? "block" : "none";
    if (sdsBox) sdsBox.style.display = kind === "sds" ? "block" : "none";
    if (eqBox) eqBox.style.display = isEquipCtrl ? "block" : "none";
    if (stBox) stBox.style.display = kind === "stats" ? "block" : "none";
    if (nbBox) nbBox.style.display = kind === "notebook" ? "block" : "none";

    const hintBtnEl = document.getElementById("basicsHintBtn");
    if (hintBtnEl) hintBtnEl.style.display = isExamActive ? "none" : "inline-flex";
    const skipBtnEl = document.getElementById("basicsNextBtn");
    if (skipBtnEl) skipBtnEl.style.display = (isExamActive || basicsState.graded) ? "none" : "inline-flex";

    // Auto-seed a task if entering a unified module for the first time
    if (!isExamActive) {
      if (sub === "equip" && ((kind === "glassware" && !basicsState.currentTask) || (isEquipCtrl && !basicsState.equipTask))) {
        startNewEquipPoolTask(); return;
      }
      if (sub === "safety" && ((kind === "safety" && !basicsState.safetyTask) || (kind === "sds" && !basicsState.sdsTask))) {
        startNewSafetyPoolTask(); return;
      }
      if (sub === "docs" && ((kind === "stats" && !basicsState.statsTask) || (kind === "notebook" && !basicsState.nbTask))) {
        startNewDocsPoolTask(); return;
      }
    }

    if (kind === "glassware") {
      const task = basicsState.currentTask;
      const isFill = task.type === "flask_fill" || task.type === "transfer_pip_fill";
      const darkFlag = ptState.darkMode ? "1" : "0";
      const gradedFlag = basicsState.graded ? "1" : "0";
      const existingSvg = document.getElementById(isFill ? "bFlaskSvg" : "bScaleSvg");
      const isAlreadyMounted = existingSvg &&
        existingSvg.dataset.seq === String(basicsState.taskSeq) &&
        existingSvg.dataset.graded === gradedFlag &&
        existingSvg.dataset.dark === darkFlag;

      if (!isAlreadyMounted) {
        const readWrap = document.getElementById("basicsReadInputWrap");
        const fillWrap = document.getElementById("basicsFillControlsWrap");
        if (readWrap) readWrap.style.display = isFill ? "none" : "block";
        if (fillWrap) fillWrap.style.display = isFill ? "block" : "none";
        if (promptEl) {
          promptEl.innerHTML = isFill
            ? ("<strong>" + escapeHtml(task.title) + ":</strong> Align your eye to the etched ring, then adjust volume until the bottom of the concave meniscus sits tangent to the calibration line.")
            : ("<strong>" + escapeHtml(task.title) + ":</strong> Level your eye to eliminate parallax, then record the meniscus reading to <strong>" + task.spec.decimals + " decimal " + (task.spec.decimals === 1 ? "place" : "places") + "</strong>.");
        }
        stage.innerHTML =
          '<div class="basics-svg-wrap">' + (isFill ? buildFlaskFillSvg(task) : buildScaleSvg(task)) + "</div>" +
          '<div class="basics-eye-bar">' +
            '<span class="basics-eye-label">Eye Level</span>' +
            '<input type="range" id="basicsEyeInline" min="-0.9" max="0.9" step="0.02" value="' + basicsState.eyeOffset + '" aria-label="Adjust eye level to remove parallax">' +
            '<button type="button" id="basicsSnapEyeBtn" class="btn-small basics-eye-snap" title="Snap sightline to eye level">Snap Level</button>' +
            '<span id="basicsEyeInlineStatus" class="mono basics-eye-status"></span>' +
          "</div>";
        const inlineEye = document.getElementById("basicsEyeInline");
        if (inlineEye) {
          inlineEye.addEventListener("input", function() {
            basicsState.eyeOffset = +(parseFloat(inlineEye.value) || 0).toFixed(2);
            syncGlasswareDom();
          });
          inlineEye.addEventListener("keydown", function(e) {
            if (e.key === "ArrowUp" || e.key === "ArrowRight") {
              e.preventDefault();
              basicsState.eyeOffset = Math.min(0.9, +(basicsState.eyeOffset + 0.02).toFixed(2));
              syncGlasswareDom();
            } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
              e.preventDefault();
              basicsState.eyeOffset = Math.max(-0.9, +(basicsState.eyeOffset - 0.02).toFixed(2));
              syncGlasswareDom();
            }
          });
        }
        const snapBtn = document.getElementById("basicsSnapEyeBtn");
        if (snapBtn) {
          snapBtn.addEventListener("click", function() {
            if (basicsState.graded) return;
            basicsState.eyeOffset = 0;
            syncGlasswareDom();
          });
        }
        if (conceptT) conceptT.textContent = isFill ? task.title : "Reading Menisci, Parallax Error & Significant Figures";
        if (conceptB) conceptB.innerHTML = isFill ? task.why : (task.spec.readsDown
          ? (escapeHtml(task.spec.title) + " reads <strong>downward</strong> from 0.00 mL at the top. Keep your eye level with the bottom of the concave meniscus and record <strong>" + task.spec.decimals + " decimal places</strong>.")
          : "Graduated cylinders read <strong>upward</strong> from the base. Eliminate parallax first, then read the lowest curve of the meniscus and estimate one uncertain digit past the smallest tick.");
      }
      syncGlasswareDom();
    } else if (kind === "safety") {
      const st = basicsState.safetyTask;
      if (st.type === "hazard_hunt") {
        if (promptEl) promptEl.innerHTML = "<strong>" + escapeHtml(st.title) + ":</strong> Spot and tap all <strong>" + st.hazards.length + " safety hazards</strong> on the bench (" + basicsState.safetyFoundIds.length + "/" + st.hazards.length + " found).";
        stage.innerHTML = '<div class="basics-svg-wrap" style="flex-direction:column;align-items:stretch;gap:8px;">' + buildHazardBenchSvg(st) + "</div>";
      } else if (st.type === "waste_sort") {
        if (promptEl) promptEl.innerHTML = "<strong>" + escapeHtml(st.title) + ":</strong> Tap each reagent bottle, then tap its matching waste container. Never mix halogenated and non-halogenated organics!";
        stage.innerHTML = buildWasteSortHtml(st);
      } else {
        if (promptEl) promptEl.innerHTML = "<strong>" + escapeHtml(st.title) + ":</strong> " + st.seq.prompt;
        stage.innerHTML = buildSequenceHtml(st);
      }
      bindStageInteractions(stage, "safety");
      if (conceptT) conceptT.textContent = st.title;
      if (conceptB) conceptB.innerHTML = st.why;
    } else if (kind === "sds") {
      const dt = basicsState.sdsTask;
      if (promptEl) promptEl.innerHTML = dt.prompt;
      const valLbl = document.getElementById("basicsSdsValLabel");
      if (valLbl) valLbl.textContent = dt.askValueLabel;
      const picGrid = document.getElementById("basicsGhsGrid");
      if (picGrid) {
        picGrid.innerHTML = Object.keys(GHS_PICTOGRAMS).map(function(pk) {
          const sel = basicsState.sdsSelectedPics.indexOf(pk) >= 0;
          return '<button type="button" class="basics-ghs-btn' + (sel ? " active" : "") + '" data-ghs-pick="' + pk + '" title="' + escapeHtml(GHS_PICTOGRAMS[pk].label) + '">' +
            renderGhsDiamondSvg(pk) +
            "<span>" + escapeHtml(GHS_PICTOGRAMS[pk].label) + "</span>" +
          "</button>";
        }).join("");
        picGrid.querySelectorAll("[data-ghs-pick]").forEach(function(btn) {
          btn.addEventListener("click", function() {
            if (basicsState.graded) return;
            const k = btn.dataset.ghsPick;
            const idx = basicsState.sdsSelectedPics.indexOf(k);
            if (idx >= 0) basicsState.sdsSelectedPics.splice(idx, 1);
            else basicsState.sdsSelectedPics.push(k);
            renderBasicsLab();
          });
        });
      }
      stage.innerHTML = buildSdsReaderHtml(dt);
      bindStageInteractions(stage, "sds");
      if (conceptT) conceptT.textContent = "SDS (formerly MSDS) — 16-Section GHS Format";
      if (conceptB) conceptB.innerHTML = "Open the collapsed SDS sections on the left to locate exact hazards (Sec. 2), first aid (Sec. 4), spill response (Sec. 6), handling (Sec. 7), PPE (Sec. 8), physical properties (Sec. 9), and disposal (Sec. 13).";
    } else if (isEquipCtrl) {
      const t = basicsState.equipTask;
      const bCtrl = document.getElementById("basicsBalCtrlBox");
      const pCtrl = document.getElementById("basicsPipCtrlBox");
      const cCtrl = document.getElementById("basicsCuvCtrlBox");
      const buCtrl = document.getElementById("basicsBunsenCtrlBox");
      if (bCtrl) bCtrl.style.display = t.type === "balance" ? "block" : "none";
      if (pCtrl) pCtrl.style.display = t.type === "pipette" ? "block" : "none";
      if (cCtrl) cCtrl.style.display = t.type === "cuvette" ? "block" : "none";
      if (buCtrl) buCtrl.style.display = t.type === "bunsen" ? "block" : "none";

      if (t.type === "balance") {
        if (promptEl) promptEl.innerHTML = "<strong>" + escapeHtml(t.title) + ":</strong> Place boat, <strong>TARE</strong>, weigh <strong>" + t.target.toFixed(4) + " g</strong> (±0.005 g), <strong>close draft shield</strong>, then record to 4 decimal places.";
        const doorBtn = document.getElementById("basicsBalDoorBtn");
        if (doorBtn) doorBtn.textContent = basicsState.balDoorClosed ? "Doors: Closed ✓" : "Close Draft Doors";
        const boatBtn = document.getElementById("basicsBalBoatBtn");
        if (boatBtn) boatBtn.textContent = basicsState.balHasBoat ? "Boat Placed ✓" : "1. Place Boat";
        const tareBtn = document.getElementById("basicsBalTareBtn");
        if (tareBtn) tareBtn.disabled = !basicsState.balHasBoat || basicsState.graded;
        stage.innerHTML = '<div class="basics-svg-wrap">' + buildBalanceSvg() + "</div>";
        syncBasicsBalanceDriftTimer();
        bindStageInteractions(stage, "balance");
      } else if (t.type === "pipette") {
        if (promptEl) promptEl.innerHTML = "<strong>" + escapeHtml(t.title) + ":</strong> Pick the smallest accurate pipette for <strong>" + t.targetVol + " µL</strong>, dial the volume, and order the 5 plunger steps.";
        stage.innerHTML = buildPipetteVisualHtml(t);
        syncPipetteDom();
        bindStageInteractions(stage, "pipette");
      } else if (t.type === "ph_cal") {
        if (promptEl) promptEl.innerHTML = "<strong>" + escapeHtml(t.title) + ":</strong> Tap the " + BASICS_PH_CAL_STEPS.length + " electrode calibration steps in proper sequence (avoid static traps!).";
        stage.innerHTML = buildPhCalHtml(t);
        bindStageInteractions(stage, "ph_cal");
      } else if (t.type === "bunsen") {
        if (promptEl) promptEl.innerHTML = "<strong>" + escapeHtml(t.title) + ":</strong> Safely set up, light, and adjust the Bunsen burner to a non-luminous blue inner cone.";
        const clrB = document.getElementById("basicsBunsenClearBtn");
        const colB = document.getElementById("basicsBunsenCollarBtn");
        const ignB = document.getElementById("basicsBunsenIgniteBtn");
        const flmB = document.getElementById("basicsBunsenFlameBtn");
        if (clrB) clrB.textContent = basicsState.bunsenCleared ? "1. Flammables Cleared ✓" : "1. Clear Flammables";
        if (colB) colB.textContent = basicsState.bunsenCollarClosed ? "2. Collar Closed ✓" : (basicsState.bunsenLit ? "4. Collar Open ✓" : "2. Close Air Collar");
        if (ignB) ignB.textContent = basicsState.bunsenLit ? "3. Ignited ✓" : "3. Spark & Open Gas";
        if (flmB) flmB.textContent = basicsState.bunsenBlueCone ? "4. Blue Cone ✓" : (basicsState.bunsenLit ? "4. Open Collar for Blue Cone" : "4. Blue Cone");

        stage.innerHTML = buildBunsenSvg();
      } else {
        if (promptEl) promptEl.innerHTML = "<strong>" + escapeHtml(t.title) + ":</strong> Prepare the blank cuvette and align it properly with the light beam before zeroing.";
        stage.innerHTML = '<div class="basics-svg-wrap">' + buildCuvettePrepSvg() + "</div>";
      }
      if (conceptT) conceptT.textContent = t.title;
      if (conceptB) conceptB.innerHTML = t.why;
    } else if (kind === "stats" || kind === "notebook") {
      renderP4Sub(kind, stage, promptEl, conceptT, conceptB);
    }

    if (isExamActive) stage.insertAdjacentHTML("afterbegin", renderExamProgressBarHtml());

    if (readout) {
      if (isExamActive) {
        const rightCount = basicsState.examScores.filter(Boolean).length;
        readout.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Practical Exam</span>' +
            '<span class="lab-status-pill warn"><span>In Progress</span></span>' +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Progress</div><div class="res-metric-val">' + (basicsState.examIdx + 1) + " / " + basicsState.examQueue.length + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Current Score</div><div class="res-metric-val">' + rightCount + " pts</div></div>" +
          "</div>" +
          (basicsState.lastResult ? ('<div class="res-note">' + basicsState.lastResult.detail + "</div>") : "");
      } else {
        const p = basicsState.progress[sub];
        const modMeta = BASICS_MODULES.find(function(m) { return m.key === sub; }) || BASICS_MODULES[0];
        const acc = p.attempts > 0 ? Math.round((p.correct / p.attempts) * 100) : 0;
        const statusPill = basicsState.lastResult
          ? ('<span class="lab-status-pill ' + basicsState.lastResult.cls + '"><span>' + basicsState.lastResult.badge + "</span></span>")
          : (p.cleared ? '<span class="lab-status-pill ok"><span>Badge Cleared ✓</span></span>' : '<span class="lab-status-pill warn"><span>Practice Mode</span></span>');

        readout.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Bench Progress</span>' + statusPill +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Accuracy</div><div class="res-metric-val">' + acc + "%</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Streak</div><div class="res-metric-val">' + p.streak + " / " + modMeta.clearTarget + "</div></div>" +
          "</div>" +
          (basicsState.lastResult ? ('<div class="res-note">' + basicsState.lastResult.detail + "</div>") : "");
      }
    }
    if (typeof syncVlabMobileShell === "function") syncVlabMobileShell();
  }

  function handleBasicsSubmit() {
    const ctx = getActiveBasicsCtx();
    const isExam = ctx.isExamActive;
    const sub = ctx.modKey;
    const kind = ctx.kind;

    if (basicsState.graded) {
      const skipBtn = document.getElementById("basicsNextBtn");
      if (skipBtn) skipBtn.style.display = isExam ? "none" : "inline-flex";
      if (isExam) { loadExamItem(basicsState.examIdx + 1); return; }
      if (sub === "equip") startNewEquipPoolTask();
      else if (sub === "safety") startNewSafetyPoolTask();
      else if (sub === "docs") startNewDocsPoolTask();
      return;
    }

    if (kind === "glassware") {
      const task = basicsState.currentTask;
      if (!task) return;
      const eyeOk = Math.abs(basicsState.eyeOffset) <= 0.14;
      if (task.type === "flask_fill" || task.type === "transfer_pip_fill") {
        const diff = Math.abs(basicsState.fillVal - 50);
        if (!eyeOk) awardBasicsAttempt("equip", false, "Parallax Error", "warn", "Your eye was <strong>" + (basicsState.eyeOffset > 0 ? "above" : "below") + "</strong> the etched line. Align to eye level first.", true);
        else if (diff <= 1.2) awardBasicsAttempt("equip", true, basicsState.usedHint ? "Exact (Assisted)" : "Dead On ✓", "ok", "Bottom of the meniscus sits tangent to the " + task.vol + " mL line! " + task.why, false);
        else if (diff <= 3.0) awardBasicsAttempt("equip", false, basicsState.fillVal > 50 ? "Slightly Overfilled" : "Slightly Underfilled", "warn", basicsState.fillVal > 50 ? "You went past the etched ring — in a real lab you must adjust or discard." : "Just a drop or two short of the etched line.", true);
        else awardBasicsAttempt("equip", false, basicsState.fillVal > 50 ? "Overfilled" : "Underfilled", "bad", basicsState.fillVal > 50 ? "Too high above the etched line." : "Fill further until the meniscus touches the etched ring.", false);
        return;
      }
      const raw = (document.getElementById("basicsAnswerInput")?.value || "").trim();
      const num = parseCleanNumber(raw, false);
      const dec = countDecimalPlaces(raw);
      const spec = task.spec;
      if (!raw || !Number.isFinite(num) || dec === null) { showPhotonToast("Enter a valid numeric volume reading (e.g., 24.50)", true); return; }
      const err = Math.abs(num - task.trueVal);
      if (!eyeOk) awardBasicsAttempt("equip", false, "Parallax Error", "warn", "Level your eye first! Reading from <strong>" + (basicsState.eyeOffset > 0 ? "above" : "below") + "</strong> skews the sightline.", true);
      else if (err <= spec.tolExact && dec === spec.decimals) {
        const inp = document.getElementById("basicsAnswerInput"); if (inp) inp.disabled = true;
        awardBasicsAttempt("equip", true, basicsState.usedHint ? "Exact (Assisted)" : "Exact Reading ✓", "ok", "True value: <strong>" + task.trueVal.toFixed(spec.decimals) + " mL</strong>. Spot-on precision and sig figs!", false);
      } else if (err <= spec.tolExact) awardBasicsAttempt("equip", false, "Wrong Sig Figs", "warn", "Right spot, wrong precision! Report <strong>" + task.trueVal.toFixed(spec.decimals) + " mL</strong> (" + spec.decimals + " decimal " + (spec.decimals === 1 ? "place" : "places") + (task.onTick ? ", keep the trailing zero!" : ".") + ")", true);
      else if (err <= spec.tolClose) awardBasicsAttempt("equip", false, "Close — Re-read", "warn", "True reading is <strong>" + task.trueVal.toFixed(spec.decimals) + " mL</strong> (off by " + err.toFixed(spec.decimals) + " mL).", true);
      else awardBasicsAttempt("equip", false, "Check Scale Direction", "bad", "True reading: <strong>" + task.trueVal.toFixed(spec.decimals) + " mL</strong>. " + (spec.readsDown ? "Reads <strong>downward</strong> from 0." : "Reads <strong>upward</strong> from 0."), false);
      return;
    }

    if (kind === "safety") {
      const t = basicsState.safetyTask;
      if (!t) return;
      if (t.type === "hazard_hunt") {
        const left = t.hazards.length - basicsState.safetyFoundIds.length;
        if (left <= 0) awardBasicsAttempt("safety", true, basicsState.usedHint ? "Cleared (Assisted)" : "Bench Cleared ✓", "ok", "All " + t.hazards.length + " hazards spotted! " + t.why, false);
        else awardBasicsAttempt("safety", false, left + " Left", "warn", "Keep scanning! You still have <strong>" + left + "</strong> hazard" + (left === 1 ? "" : "s") + " left to flag on the bench.", true);
      } else if (t.type === "waste_sort") {
        if (Object.keys(basicsState.wastePlaced).length < t.items.length) { showPhotonToast("Sort every bottle into a waste container first", true); return; }
        const wrong = t.items.filter(function(it) { return basicsState.wastePlaced[it.id] !== it.bin; });
        basicsState.wasteWrongIds = wrong.map(function(w) { return w.id; });
        if (!wrong.length) awardBasicsAttempt("safety", true, basicsState.usedHint ? "Sorted (Assisted)" : "Perfect Segregation ✓", "ok", "Every waste stream placed safely! " + t.why, false);
        else awardBasicsAttempt("safety", false, wrong.length + " Mis-sorted", "bad", wrong[0].why + " (Tap red chips to move and retry.)", true);
      } else {
        if (basicsState.seqOrder.length < t.seq.steps.length) { showPhotonToast("Order all " + t.seq.steps.length + " steps first", true); return; }
        const ok = t.seq.steps.every(function(st, i) { return basicsState.seqOrder[i] === st.id; });
        if (ok) awardBasicsAttempt("safety", true, basicsState.usedHint ? "Correct (Assisted)" : "Safe Sequence ✓", "ok", t.why, false);
        else awardBasicsAttempt("safety", false, "Check Order", "bad", "One or more steps are out of order (look for red slots). Tap a step to pull it out and reorder.", true);
      }
      return;
    }

    if (kind === "sds") {
      const dt = basicsState.sdsTask;
      if (!dt) return;
      const selSec = document.getElementById("basicsSdsSecSelect")?.value || "";
      const rawVal = (document.getElementById("basicsSdsValInput")?.value || "").trim();
      const numVal = parseCleanNumber(rawVal, false);
      if (!selSec || !rawVal || !Number.isFinite(numVal)) { showPhotonToast("Select GHS pictograms, SDS section, and enter a valid numeric value", true); return; }
      const picsOk = basicsState.sdsSelectedPics.slice().sort().join(",") === dt.targetPictograms.slice().sort().join(",");
      const secOk = selSec === dt.askSection;
      const valOk = Math.abs(numVal - dt.targetValue) <= dt.tol;
      if (picsOk && secOk && valOk) {
        const inp = document.getElementById("basicsSdsValInput"); if (inp) inp.disabled = true;
        awardBasicsAttempt("safety", true, basicsState.usedHint ? "Solved (Assisted)" : "SDS Mastered ✓", "ok", dt.why, false);
      } else {
        const misses = [];
        if (!picsOk) misses.push("GHS pictograms (Sec. 2)");
        if (!secOk) misses.push("SDS section number");
        if (!valOk) misses.push("numeric value (" + dt.askValueLabel + ")");
        awardBasicsAttempt("safety", false, "Check " + misses.length + " Item" + (misses.length === 1 ? "" : "s"), "warn", "Re-check: <strong>" + misses.join(", ") + "</strong>.", true);
      }
      return;
    }

    if (kind === "balance" || kind === "pipette" || kind === "ph_cal" || kind === "cuvette" || kind === "bunsen") {
      const t = basicsState.equipTask;
      if (!t) return;
      if (t.type === "balance") {
        if (!basicsState.balHasBoat) { showPhotonToast("Place a weighing boat on the pan first", true); return; }
        if (!basicsState.balDoorClosed) { awardBasicsAttempt("equip", false, "Doors Open", "warn", "Close the draft-shield doors! Air currents make the last two digits drift.", true); return; }
        const raw = (document.getElementById("basicsBalReadInput")?.value || "").trim();
        const num = parseCleanNumber(raw, false);
        const dec = countDecimalPlaces(raw.replace(/\s*g$/i, ""));
        if (!raw || !Number.isFinite(num) || dec === null) { showPhotonToast("Type the stabilized mass from the LCD display (4 decimals)", true); return; }

        if (basicsState.balSettling) {
          awardBasicsAttempt("equip", false, "Still Settling", "warn", "Wait a moment for the balance reading to stabilize (<strong>STABLE</strong>) before recording.", true);
          return;
        }
        const netDisplay = getBalanceNetMass();
        if (!basicsState.balTared) {
          awardBasicsAttempt("equip", false, "Forgot TARE", "warn", "Press <strong>TARE</strong> on the empty boat before adding the sample; the display currently includes the boat mass.", true);
          return;
        }
        if (Math.abs(netDisplay) < 0.0005 && basicsState.balSampleMass > 0) {
          awardBasicsAttempt("equip", false, "Tared With Sample", "warn", "You pressed TARE after adding sample, zeroing out your reagent! Click <strong>Empty</strong>, tare at 0.0000 g, then add sample.", true);
          return;
        }
        if (Math.abs(basicsState.balSampleMass - t.target) > 0.005) {
          awardBasicsAttempt("equip", false, "Off Target Mass", "warn", "Current sample mass is " + basicsState.balSampleMass.toFixed(4) + " g — aim within ±0.005 g of " + t.target.toFixed(4) + " g.", true);
          return;
        }
        if (dec !== 4) {
          awardBasicsAttempt("equip", false, "Wrong Precision", "warn", "Analytical balances read to ±0.0001 g — record exactly <strong>4 decimal places</strong> (e.g., " + basicsState.balSampleMass.toFixed(4) + ").", true);
          return;
        }
        if (Math.abs(num - netDisplay) <= 0.0004) {
          const inp = document.getElementById("basicsBalReadInput"); if (inp) inp.disabled = true;
          awardBasicsAttempt("equip", true, basicsState.usedHint ? "Weighed (Assisted)" : "Stable & Exact ✓", "ok", "Recorded <strong>" + basicsState.balSampleMass.toFixed(4) + " g</strong> net sample with the empty boat tared and draft shield closed!", false);
        } else {
          awardBasicsAttempt("equip", false, "Check LCD", "warn", "Read the stabilized net display: <strong>" + netDisplay.toFixed(4) + " g</strong>.", true);
        }
      } else if (t.type === "pipette") {
        if (basicsState.pipOrder.length < BASICS_PIPETTE_SEQ.length) { showPhotonToast("Order all 5 plunger steps first", true); return; }
        const pipOk = basicsState.pipSelected === t.bestPip;
        const dialOk = Math.abs(basicsState.pipDialVal - t.targetVol) <= (t.bestPip === "p20" ? 0.15 : (t.bestPip === "p200" ? 1 : 5));
        const seqOk = BASICS_PIPETTE_SEQ.every(function(st, i) { return basicsState.pipOrder[i] === st.id; });
        if (pipOk && dialOk && seqOk) awardBasicsAttempt("equip", true, basicsState.usedHint ? "Pipetted (Assisted)" : "Accurate Technique ✓", "ok", t.why, false);
        else {
          const errs = [];
          if (!pipOk) errs.push("best pipette (" + BASICS_PIPETTES[t.bestPip].name + ")");
          if (!dialOk) errs.push("dial volume (" + t.targetVol + " µL)");
          if (!seqOk) errs.push("plunger order");
          awardBasicsAttempt("equip", false, "Check " + errs.length + " Item" + (errs.length === 1 ? "" : "s"), "warn", "Re-check: <strong>" + errs.join(", ") + "</strong>.", true);
        }
      } else if (t.type === "ph_cal") {
        if (basicsState.phOrder.length < BASICS_PH_CAL_STEPS.length) { showPhotonToast("Order all 4 calibration steps first", true); return; }
        const ok = BASICS_PH_CAL_STEPS.every(function(st, i) { return basicsState.phOrder[i] === st.id; });
        if (ok) awardBasicsAttempt("equip", true, basicsState.usedHint ? "Calibrated (Assisted)" : "Meter Calibrated ✓", "ok", t.why, false);
        else awardBasicsAttempt("equip", false, "Check Order", "bad", "One or more calibration steps are out of order (red slots). Tap to pull out and reorder.", true);
      } else if (t.type === "bunsen") {
        if (basicsState.bunsenCleared && !basicsState.bunsenCollarClosed && basicsState.bunsenLit && basicsState.bunsenBlueCone) {
          awardBasicsAttempt("equip", true, basicsState.usedHint ? "Adjusted (Assisted)" : "Blue Cone Ready ✓", "ok", t.why, false);
        } else {
          const left = [];
          if (!basicsState.bunsenCleared) left.push("clear flammables");
          if (!basicsState.bunsenLit && !basicsState.bunsenCollarClosed) left.push("close the air collar before ignition");
          if (!basicsState.bunsenLit) left.push("spark & open gas");
          if (basicsState.bunsenLit && basicsState.bunsenCollarClosed) left.push("open the air collar gradually");
          if (basicsState.bunsenLit && !basicsState.bunsenBlueCone) left.push("adjust to a stable blue inner cone");
          awardBasicsAttempt("equip", false, "Not Ready", "warn", "Still needed: <strong>" + left.join(", ") + "</strong>.", true);
        }
      } else {
        if (basicsState.cuvClearFacing && basicsState.cuvWiped && basicsState.cuvZeroed) awardBasicsAttempt("equip", true, basicsState.usedHint ? "Zeroed (Assisted)" : "Blank Ready ✓", "ok", t.why, false);
        else {
          const errs = [];
          if (!basicsState.cuvClearFacing) errs.push("rotate clear walls to beam");
          if (!basicsState.cuvWiped) errs.push("wipe fingerprints");
          if (!basicsState.cuvZeroed) errs.push("zero the blank");
          awardBasicsAttempt("equip", false, "Not Ready", "warn", "Still needed: <strong>" + errs.join(", ") + "</strong>.", true);
        }
      }
      return;
    }

    if (kind === "stats" || kind === "notebook") gradeP4Sub(kind);
  }

  function setupBasicsLab() {
    loadBasicsProgress();
    onEl("basicsSubmitBtn", "click", handleBasicsSubmit);
    onEl("basicsNextBtn", "click", function() {
      const sub = vlabState.basicsSub || "equip";
      if (sub === "equip") startNewEquipPoolTask();
      else if (sub === "safety") startNewSafetyPoolTask();
      else if (sub === "docs") startNewDocsPoolTask();
    });
    onEl("basicsHintBtn", "click", function() {
      const ctx = getActiveBasicsCtx();
      const task = getActiveBasicsTask(ctx.kind);
      if (!task) return;
      basicsState.usedHint = true;
      basicsState.lastResult = { badge: "Hint Used", cls: "warn", detail: task.hint };
      renderBasicsLab();
    });
    onEl("basicsResetProgBtn", "click", function() {
      basicsState.progress = defaultBasicsProgress();
      saveBasicsProgress();
      showPhotonToast("Basics progress reset");
      renderBasicsLab();
    });
    ["basicsAnswerInput", "basicsSdsValInput", "basicsBalReadInput"].forEach(function(id) {
      onEl(id, "keydown", function(e) {
        if (e.key === "Enter") { e.preventDefault(); handleBasicsSubmit(); }
      });
    });
    onEl("basicsFillSlider", "input", function(e) {
      basicsState.fillVal = parseFloat(e.target.value) || 0;
      syncGlasswareDom();
    });
    onEl("basicsAddDropBtn", "click", function() {
      basicsState.fillVal = Math.min(100, +(basicsState.fillVal + 0.8).toFixed(1));
      syncGlasswareDom();
    });
    onEl("basicsDumpBtn", "click", function() {
      basicsState.fillVal = 15;
      basicsState.lastResult = null;
      renderBasicsLab();
    });
    onEl("basicsBalBoatBtn", "click", function() { basicsState.balHasBoat = true; renderBasicsLab(); });
    onEl("basicsBalTareBtn", "click", function() {
      if (!basicsState.balHasBoat || basicsState.graded) return;
      if (basicsState.balSampleMass > 0) {
        showPhotonToast("Tared current mass — empty boat first if weighing new sample", true);
      }
      basicsState.balTareOffset = +((basicsState.balHasBoat ? basicsState.balBoatMass : 0) + basicsState.balSampleMass).toFixed(4);
      basicsState.balTared = true;
      renderBasicsLab();
    });
    onEl("basicsBalDoorBtn", "click", function() {
      basicsState.balDoorClosed = !basicsState.balDoorClosed;
      stopBasicsEquipTimer();
      if (basicsState.balDoorClosed) {
        basicsState.balSettling = true;
        basicsState.balSettleTimer = setTimeout(function() {
          basicsState.balSettling = false;
          basicsState.balSettleTimer = null;
          if (vlabState.active === "basics" && basicsState.equipTask && basicsState.equipTask.type === "balance") {
            renderBasicsLab();
          }
        }, 1200);
      }
      renderBasicsLab();
    });
    document.querySelectorAll("[data-scoop]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        if (!basicsState.balHasBoat) { showPhotonToast("Place a weighing boat first", true); return; }
        const delta = parseFloat(btn.dataset.scoop) || 0;
        basicsState.balSampleMass = Math.max(0, +(basicsState.balSampleMass + delta).toFixed(4));
        renderBasicsLab();
      });
    });
    onEl("basicsBalResetBoatBtn", "click", function() {
      if (basicsState.graded || !basicsState.balHasBoat) return;
      basicsState.balSampleMass = 0;
      basicsState.balTareOffset = basicsState.balBoatMass;
      basicsState.balTared = true;
      showPhotonToast("Replaced with clean tared boat (0.0000 g)");
      renderBasicsLab();
    });
    document.querySelectorAll("[data-pip-choice]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        basicsState.pipSelected = btn.dataset.pipChoice;
        const pm = BASICS_PIPETTES[basicsState.pipSelected];
        basicsState.pipDialVal = Math.max(pm.min, Math.min(pm.max, basicsState.pipDialVal));
        syncPipetteDom();
      });
    });
    onEl("basicsPipDialInput", "input", function(e) {
      const val = parseFloat(e.target.value);
      if (Number.isFinite(val)) {
        basicsState.pipDialVal = val;
        syncPipetteDom();
      }
    });
    onEl("basicsCuvRotateBtn", "click", function() {
      basicsState.cuvClearFacing = !basicsState.cuvClearFacing;
      basicsState.cuvZeroed = false;
      renderBasicsLab();
    });
    onEl("basicsCuvWipeBtn", "click", function() { basicsState.cuvWiped = true; renderBasicsLab(); });
    onEl("basicsCuvZeroBtn", "click", function() {
      if (!basicsState.cuvClearFacing || !basicsState.cuvWiped) {
        showPhotonToast("Align clear walls & wipe fingerprints before zeroing!", true);
        return;
      }
      basicsState.cuvZeroed = true;
      renderBasicsLab();
    });
    // Bunsen burner interactive buttons
    onEl("basicsBunsenClearBtn", "click", function() {
      basicsState.bunsenCleared = true;
      basicsState.bunsenWarnMsg = "";
      renderBasicsLab();
    });
    onEl("basicsBunsenCollarBtn", "click", function() {
      if (!basicsState.bunsenLit) {
        basicsState.bunsenCollarClosed = !basicsState.bunsenCollarClosed;
      } else {
        basicsState.bunsenCollarClosed = !basicsState.bunsenCollarClosed;
        basicsState.bunsenBlueCone = !basicsState.bunsenCollarClosed;
      }
      basicsState.bunsenWarnMsg = "";
      renderBasicsLab();
    });
    onEl("basicsBunsenIgniteBtn", "click", function() {
      if (!basicsState.bunsenCleared) {
        basicsState.bunsenWarnMsg = "⚠ Flash fire risk! Clear flammable solvents away before igniting.";
        showPhotonToast("Clear flammable solvents first!", true);
        renderBasicsLab();
        return;
      }
      if (!basicsState.bunsenCollarClosed) {
        basicsState.bunsenWarnMsg = "⚠ Strike-back risk! Close the air collar before opening gas & lighting.";
        showPhotonToast("Close the air collar first!", true);
        renderBasicsLab();
        return;
      }
      basicsState.bunsenLit = true;
      basicsState.bunsenWarnMsg = "";
      renderBasicsLab();
    });
    onEl("basicsBunsenFlameBtn", "click", function() {
      if (!basicsState.bunsenLit) {
        basicsState.bunsenWarnMsg = "⚠ Ignite with the air collar closed, then open it gradually to establish the blue cone.";
        showPhotonToast("Ignite the burner first!", true);
        renderBasicsLab();
        return;
      }
      basicsState.bunsenCollarClosed = false;
      basicsState.bunsenBlueCone = true;
      basicsState.bunsenWarnMsg = "";
      renderBasicsLab();
    });
    if (typeof setupBasicsP4 === "function") setupBasicsP4();
  }
