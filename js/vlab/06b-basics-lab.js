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
      if (btn) btn.textContent = isLast ? "Finish Exam →" : "Next Question →";
      const skipBtn = document.getElementById("basicsNextBtn");
      if (skipBtn) skipBtn.style.display = "none";
      basicsState.lastResult = { badge: passed ? "Recorded ✓" : "Missed ✕", cls: passed ? "ok" : "bad", detail: detail };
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
      if (btn) btn.textContent = "Next Problem →";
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
      if (isMajor) ticks += '<text x="' + (tubeL - 12) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="13" font-weight="800" font-family="JetBrains Mono, monospace" fill="' + fg + '">' + v.toFixed(0) + "</text>";
    }
    const dirArrow = spec.readsDown
      ? '<text x="64" y="42" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">' + spec.min + ' ↑</text><text x="64" y="256" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">' + spec.max + ' ↓</text>'
      : '<text x="64" y="42" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">' + spec.max + ' ↑</text><text x="64" y="256" text-anchor="middle" font-size="10" font-weight="700" fill="' + muted + '">' + spec.min + ' ↓</text>';
    const readCard =
      '<g opacity="0.96">' +
        '<rect x="' + (tubeL - 10) + '" y="' + (menY - 26).toFixed(1) + '" width="' + (tubeW + 20) + '" height="56" rx="4" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.2"/>' +
        '<rect x="' + (tubeL - 8) + '" y="' + (menY + 4).toFixed(1) + '" width="' + (tubeW + 16) + '" height="16" fill="#0f172a" opacity="0.88"/>' +
      "</g>";
    const levelRail =
      '<line x1="352" y1="' + (menY - 66).toFixed(1) + '" x2="352" y2="' + (menY + 66).toFixed(1) + '" stroke="' + muted + '" stroke-width="1.2" stroke-dasharray="3,3" opacity="0.55"/>' +
      '<line x1="344" y1="' + menY.toFixed(1) + '" x2="360" y2="' + menY.toFixed(1) + '" stroke="#16a34a" stroke-width="1.6" opacity="0.75"/>' +
      '<text x="364" y="' + (menY + 3).toFixed(1) + '" font-size="8.5" font-weight="700" fill="#16a34a" opacity="0.82">Level</text>';
    const answerLine = basicsState.graded
      ? '<line x1="' + (tubeL - 6) + '" y1="' + menY.toFixed(1) + '" x2="' + (tubeR + 6) + '" y2="' + menY.toFixed(1) + '" stroke="#16a34a" stroke-width="2" stroke-dasharray="4,3"/>' +
        '<rect x="8" y="' + (menY - 11).toFixed(1) + '" width="92" height="22" rx="5" fill="' + (dark ? "#14532d" : "#dcfce7") + '" stroke="#16a34a" stroke-width="1.2"/>' +
        '<text x="54" y="' + (menY + 3.5).toFixed(1) + '" text-anchor="middle" font-size="9" font-weight="800" font-family="JetBrains Mono, monospace" fill="' + (dark ? "#86efac" : "#15803d") + '">True: ' + task.trueVal.toFixed(spec.decimals) + " mL</text>"
      : "";
    return '<svg id="bScaleSvg" data-seq="' + basicsState.taskSeq + '" data-graded="' + (basicsState.graded ? 1 : 0) + '" data-dark="' + (dark ? 1 : 0) + '" viewBox="0 0 ' + W + ' ' + H + '" class="basics-svg" role="img" aria-label="' + escapeHtml(spec.title) + ' meniscus reading">' +
      '<defs><clipPath id="bGlassClip"><rect x="' + (tubeL + 1) + '" y="' + topY + '" width="' + (tubeW - 2) + '" height="' + plotH + '"/></clipPath></defs>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + bg + '" rx="8"/>' + dirArrow + readCard +
      '<g clip-path="url(#bGlassClip)">' +
        '<path d="M' + tubeL + ',' + menRimY.toFixed(1) + ' Q' + menMidX + ',' + (menY + 5).toFixed(1) + ' ' + tubeR + ',' + menRimY.toFixed(1) + ' L' + tubeR + ',' + botY + ' L' + tubeL + ',' + botY + ' Z" fill="' + liqFill + '"/>' +
        '<path d="M' + tubeL + ',' + menRimY.toFixed(1) + ' Q' + menMidX + ',' + (menY + 5).toFixed(1) + ' ' + tubeR + ',' + menRimY.toFixed(1) + '" fill="none" stroke="' + liqEdge + '" stroke-width="2.2"/>' +
        '<line x1="' + (tubeR - 12) + '" y1="' + (topY + 10) + '" x2="' + (tubeR - 12) + '" y2="' + (botY - 10) + '" stroke="#ffffff" stroke-width="4" opacity="0.20" stroke-linecap="round"/>' +
      "</g>" +
      '<rect x="' + tubeL + '" y="' + topY + '" width="' + tubeW + '" height="' + plotH + '" fill="none" stroke="' + glassStroke + '" stroke-width="2.4"/>' +
      ticks + answerLine + levelRail +
      '<g id="bScaleApparentGroup" style="display:none;">' +
        '<line x1="' + (tubeL - 6) + '" y1="0" x2="' + (tubeR + 6) + '" y2="0" stroke="#d97706" stroke-width="1.6" stroke-dasharray="3,3" opacity="0.75"/>' +
        '<rect id="bScaleApparentBox" x="' + (tubeR + 8) + '" y="-10" width="98" height="19" rx="4" fill="' + (dark ? "rgba(120,53,15,0.85)" : "rgba(254,243,199,0.94)") + '" stroke="#d97706" stroke-width="1"/>' +
        '<text id="bScaleApparentText" x="' + (tubeR + 57) + '" y="3" text-anchor="middle" font-size="8.2" font-weight="800" font-family="JetBrains Mono, monospace" fill="' + (dark ? "#fde68a" : "#92400e") + '"></text>' +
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
        '<rect x="' + (neckL - 8) + '" y="' + (lineY - 24) + '" width="' + (neckR - neckL + 16) + '" height="48" rx="4" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.2"/>' +
        '<rect x="' + (neckL - 6) + '" y="' + (lineY + 4) + '" width="' + (neckR - neckL + 12) + '" height="14" fill="#0f172a" opacity="0.86"/>' +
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
      '<text x="' + midX + '" y="' + (isTransfer ? 202 : 246) + '" text-anchor="middle" font-size="13" font-weight="800" font-family="JetBrains Mono, monospace" fill="' + fg + '">' + task.vol + " mL</text>" +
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
    const statusTxt = isLevel ? "Eye Level ✓" : (eyeOff > 0 ? "Too High ⚠" : "Too Low ⚠");
    const inlineEye = document.getElementById("basicsEyeInline");
    const inlineLbl = document.getElementById("basicsEyeInlineStatus");
    const fillSl = document.getElementById("basicsFillSlider");
    if (inlineEye && inlineEye.value !== String(eyeOff)) inlineEye.value = String(eyeOff);
    if (fillSl && isFill) fillSl.value = String(basicsState.fillVal.toFixed(1));
    if (inlineLbl) {
      inlineLbl.textContent = isLevel ? "Level ✓" : (eyeOff > 0 ? "Too High" : "Too Low");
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
      if (body) body.setAttribute("d", "M168," + menRimY.toFixed(1) + " Q" + midX + "," + (menBottomY + 5).toFixed(1) + " 232," + menRimY.toFixed(1) + " L280,280 L120,280 Z");
      if (edge) edge.setAttribute("d", "M168," + menRimY.toFixed(1) + " Q" + midX + "," + (menBottomY + 5).toFixed(1) + " 232," + menRimY.toFixed(1));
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
    const wallBg = dark ? "#0f172a" : "#f1f5f9";
    const benchTop = dark ? "#334155" : "#cbd5e1";
    const benchFront = dark ? "#1e293b" : "#94a3b8";
    const fg = dark ? "#e2e8f0" : "#1e293b";

    function markRing(cx, cy, r, id) {
      if (!found.has(id)) return "";
      return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="rgba(22,163,74,0.18)" stroke="#16a34a" stroke-width="2.5" pointer-events="none"/>' +
        '<text x="' + (cx + r * 0.7) + '" y="' + (cy - r * 0.65) + '" font-size="13" font-weight="800" fill="#16a34a" pointer-events="none">✓</text>';
    }
    function hitPad(x, y, w, h) {
      return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="transparent" style="cursor:pointer;"/>';
    }
    const hoodSashY = active.has("hood_sash") ? 58 : 138;
    const hood = '<g class="basics-hit" data-haz="' + (active.has("hood_sash") ? "hood_sash" : "safe") + '" tabindex="0" role="button" aria-label="Fume hood" style="cursor:pointer;">' +
      hitPad(16, 30, 136, 156) +
      '<rect x="20" y="34" width="128" height="148" rx="4" fill="' + (dark ? "#1e293b" : "#e2e8f0") + '" stroke="' + fg + '" stroke-width="2"/>' +
      '<rect x="30" y="46" width="108" height="126" fill="' + (dark ? "#0b1120" : "#f8fafc") + '"/>' +
      '<line x1="28" y1="126" x2="140" y2="126" stroke="#dc2626" stroke-width="2" stroke-dasharray="4,3"/>' +
      '<text x="136" y="121" text-anchor="end" font-size="8" font-weight="800" fill="#dc2626">MAX SASH</text>' +
      '<rect x="30" y="' + hoodSashY + '" width="108" height="10" fill="rgba(56,189,248,0.45)" stroke="#0284c7" stroke-width="1.4"/>' +
      markRing(84, hoodSashY + 5, 34, "hood_sash") +
    "</g>";
    const flames = active.has("solvent_flame")
      ? '<g class="basics-hit" data-haz="solvent_flame" tabindex="0" role="button" aria-label="Bunsen burner next to open solvent" style="cursor:pointer;">' +
          hitPad(160, 112, 76, 76) +
          '<rect x="174" y="156" width="18" height="26" fill="#475569"/><rect x="166" y="178" width="34" height="6" rx="2" fill="#334155"/>' +
          '<path d="M183,156 Q173,134 183,118 Q193,134 183,156 Z" fill="#f97316"/><path d="M183,156 Q177,140 183,130 Q189,140 183,156 Z" fill="#38bdf8"/>' +
          '<rect x="206" y="142" width="24" height="40" rx="3" fill="rgba(250,204,21,0.55)" stroke="' + fg + '" stroke-width="1.6"/>' +
          '<text x="218" y="165" text-anchor="middle" font-size="6.2" font-weight="800" fill="#0f172a">HEX</text>' +
          '<path d="M214,138 Q211,130 216,125 M222,138 Q225,130 220,125" stroke="#d97706" stroke-width="1.2" fill="none"/>' +
          markRing(202, 152, 34, "solvent_flame") +
        "</g>"
      : '<g class="basics-hit" data-haz="safe" tabindex="0" role="button" aria-label="Capped ethanol bottle" style="cursor:pointer;">' +
          hitPad(172, 130, 48, 56) +
          '<rect x="184" y="144" width="24" height="38" rx="3" fill="rgba(56,189,248,0.4)" stroke="' + fg + '" stroke-width="1.6"/>' +
          '<rect x="188" y="137" width="16" height="7" rx="2" fill="#16a34a"/>' +
          '<text x="196" y="166" text-anchor="middle" font-size="6" font-weight="800" fill="' + fg + '">EtOH</text>' +
        "</g>";
    const beaker = active.has("unlabeled")
      ? '<g class="basics-hit" data-haz="unlabeled" tabindex="0" role="button" aria-label="Unlabeled beaker" style="cursor:pointer;">' +
          hitPad(240, 138, 48, 48) +
          '<rect x="248" y="146" width="32" height="36" rx="2" fill="rgba(250,204,21,0.48)" stroke="' + fg + '" stroke-width="1.8"/>' +
          '<text x="264" y="169" text-anchor="middle" font-size="14" font-weight="800" fill="#b45309">?</text>' +
          markRing(264, 164, 24, "unlabeled") +
        "</g>"
      : '<g class="basics-hit" data-haz="safe" tabindex="0" role="button" aria-label="Labeled DI water beaker" style="cursor:pointer;">' +
          hitPad(240, 138, 48, 48) +
          '<rect x="248" y="146" width="32" height="36" rx="2" fill="rgba(56,189,248,0.35)" stroke="' + fg + '" stroke-width="1.8"/>' +
          '<text x="264" y="168" text-anchor="middle" font-size="7.5" font-weight="800" fill="' + fg + '">H₂O</text>' +
        "</g>";
    const flask = active.has("cracked_flask")
      ? '<g class="basics-hit" data-haz="cracked_flask" tabindex="0" role="button" aria-label="Cracked Erlenmeyer flask" style="cursor:pointer;">' +
          hitPad(288, 132, 46, 54) +
          '<path d="M306,136 L316,136 L326,182 L296,182 Z" fill="rgba(148,163,184,0.35)" stroke="' + fg + '" stroke-width="1.8"/>' +
          '<polyline points="309,149 314,158 307,165 316,176" fill="none" stroke="#dc2626" stroke-width="1.8"/>' +
          markRing(311, 161, 25, "cracked_flask") +
        "</g>"
      : "";
    const cup = active.has("food_drink")
      ? '<g class="basics-hit" data-haz="food_drink" tabindex="0" role="button" aria-label="Coffee cup on lab bench" style="cursor:pointer;">' +
          hitPad(334, 140, 46, 46) +
          '<rect x="342" y="152" width="22" height="30" rx="2" fill="#ffffff" stroke="#78350f" stroke-width="1.8"/>' +
          '<rect x="340" y="148" width="26" height="5" rx="2" fill="#78350f"/>' +
          '<path d="M364,158 Q372,162 364,170" fill="none" stroke="#78350f" stroke-width="2"/>' +
          '<text x="353" y="171" text-anchor="middle" font-size="6.5" font-weight="800" fill="#78350f">CUP</text>' +
          markRing(353, 165, 22, "food_drink") +
        "</g>"
      : "";
    const acid = active.has("open_acid")
      ? '<g class="basics-hit" data-haz="open_acid" tabindex="0" role="button" aria-label="Uncapped fuming acid bottle" style="cursor:pointer;">' +
          hitPad(142, 178, 66, 62) +
          '<rect x="150" y="196" width="24" height="36" rx="3" fill="rgba(220,38,38,0.45)" stroke="#991b1b" stroke-width="1.6"/>' +
          '<text x="162" y="218" text-anchor="middle" font-size="6.5" font-weight="800" fill="#ffffff">HCl</text>' +
          '<ellipse cx="188" cy="232" rx="14" ry="4" fill="rgba(220,38,38,0.55)"/>' +
          '<path d="M158,192 Q155,184 160,180 M166,192 Q169,184 164,180" stroke="#dc2626" stroke-width="1.2" fill="none"/>' +
          markRing(166, 214, 27, "open_acid") +
        "</g>"
      : "";
    const cyl = active.has("unsecured_cyl")
      ? '<g class="basics-hit" data-haz="unsecured_cyl" tabindex="0" role="button" aria-label="Unsecured tilted gas cylinder" style="cursor:pointer;">' +
          hitPad(380, 84, 68, 156) +
          '<g transform="rotate(14, 412, 230)"><rect x="396" y="102" width="32" height="132" rx="12" fill="#0284c7" stroke="' + fg + '" stroke-width="2"/><rect x="406" y="88" width="12" height="16" fill="#475569"/><text x="412" y="170" text-anchor="middle" font-size="9" font-weight="800" fill="#ffffff">N₂</text></g>' +
          markRing(406, 152, 34, "unsecured_cyl") +
        "</g>"
      : '<g class="basics-hit" data-haz="safe" tabindex="0" role="button" aria-label="Chained gas cylinder" style="cursor:pointer;">' +
          hitPad(386, 84, 54, 156) +
          '<rect x="396" y="102" width="32" height="132" rx="12" fill="#0284c7" stroke="' + fg + '" stroke-width="2"/><rect x="406" y="88" width="12" height="16" fill="#475569"/>' +
          '<line x1="390" y1="145" x2="434" y2="145" stroke="#16a34a" stroke-width="4" stroke-dasharray="6,3"/><text x="412" y="172" text-anchor="middle" font-size="9" font-weight="800" fill="#ffffff">N₂</text>' +
        "</g>";
    const safeSign = '<g class="basics-hit" data-haz="safe" tabindex="0" role="button" aria-label="Safety goggles sign" style="cursor:pointer;">' +
      hitPad(236, 36, 78, 40) +
      '<rect x="242" y="42" width="66" height="28" rx="4" fill="#16a34a" stroke="#14532d" stroke-width="1.2"/>' +
      '<text x="275" y="60" text-anchor="middle" font-size="8.5" font-weight="800" fill="#ffffff">GOGGLES ON</text>' +
    "</g>";
    const foundPills = basicsState.safetyFoundIds.length
      ? '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;">' +
          basicsState.safetyFoundIds.map(function(fid) {
            const meta = BASICS_HAZARDS.find(function(h) { return h.id === fid; });
            return '<span class="lab-status-pill ok" style="font-size:0.7rem;"><span>✓ ' + escapeHtml(meta ? meta.name : fid) + "</span></span>";
          }).join("") +
        "</div>"
      : '<div style="font-size:0.72rem;color:var(--text-muted);margin-top:6px;">Tap any unsafe equipment, chemical, or condition on the bench above.</div>';
    return '<svg viewBox="0 0 460 260" class="basics-svg" role="img" aria-label="Interactive lab bench hazard hunt">' +
      '<rect x="0" y="0" width="460" height="260" fill="' + wallBg + '" rx="8"/>' +
      '<rect x="0" y="182" width="460" height="16" fill="' + benchTop + '"/>' +
      '<rect x="0" y="198" width="460" height="62" fill="' + benchFront + '"/>' +
      safeSign + hood + flames + beaker + flask + cup + acid + cyl +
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
    let html = '<div class="basics-sds-header"><div><strong>SDS (formerly MSDS): ' + escapeHtml(chem.name) + '</strong></div><span class="mono" style="font-size:0.7rem;opacity:0.8;">CAS ' + escapeHtml(chem.cas) + " • " + escapeHtml(chem.formula) + "</span></div>";
    html += '<div class="basics-sds-list">';
    chem.sections.forEach(function(sec) {
      const open = Boolean(basicsState.sdsOpenSecs[sec.num]);
      let bodyHtml = escapeHtml(sec.body);
      if (sec.num === "2" && open) {
        bodyHtml += '<div class="basics-sds-pics">' + chem.pictograms.map(function(pk) {
          return '<div class="basics-sds-pic-item">' + renderGhsDiamondSvg(pk) + "<span>" + escapeHtml(GHS_PICTOGRAMS[pk].label) + "</span></div>";
        }).join("") + "</div>";
      }
      html += '<div class="basics-sds-sec' + (open ? " open" : "") + '">' +
        '<button type="button" class="basics-sds-head" data-sds-sec="' + sec.num + '" aria-expanded="' + String(open) + '">' +
          '<span><strong class="mono">Sec. ' + sec.num + "</strong> — " + escapeHtml(sec.title) + "</span>" +
          "<span>" + (open ? "▾" : "▸") + "</span>" +
        "</button>" +
        (open ? ('<div class="basics-sds-body">' + bodyHtml + "</div>") : "") +
      "</div>";
    });
    html += "</div>";
    return html;
  }

  /* ================= EQUIPMENT (BALANCE, PIPETTE, pH, CUVETTE, BUNSEN) ================= */
  function stopBasicsEquipTimer() {
    if (basicsState.balTimer) {
      clearInterval(basicsState.balTimer);
      basicsState.balTimer = null;
    }
  }

  function getBalanceNetMass() {
    const gross = (basicsState.balHasBoat ? basicsState.balBoatMass : 0) + basicsState.balSampleMass;
    return +(gross - (basicsState.balTareOffset || 0)).toFixed(4);
  }

  function syncBasicsBalanceDriftTimer() {
    const ctx = getActiveBasicsCtx();
    const t = basicsState.equipTask;
    const needsDrift = (vlabState.active === "basics") &&
      (ctx.modKey === "equip") && ctx.kind === "balance" &&
      t && t.type === "balance" && !basicsState.balDoorClosed && !basicsState.graded && !document.hidden;
    if (!needsDrift) { stopBasicsEquipTimer(); return; }
    if (basicsState.balTimer) return;
    basicsState.balTimer = setInterval(function() {
      if (!basicsState.equipTask || basicsState.equipTask.type !== "balance" || basicsState.balDoorClosed || basicsState.graded || document.hidden) {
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
        hint: "Clear flammable solvents → close the air collar → ignite at the rim with gas on → slowly open the collar for a crisp blue inner cone.",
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
    const stable = basicsState.balDoorClosed;
    const doorFill = stable ? "rgba(56, 189, 248, 0.16)" : "rgba(56, 189, 248, 0.10)";
    const doorStroke = stable ? "#0284c7" : "#d97706";
    const leftDoorX = stable ? 129 : 84;
    const rightDoorX = stable ? 221 : 266;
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
      '<text x="220" y="34" text-anchor="middle" font-size="9.5" font-weight="800" fill="' + (stable ? "#16a34a" : "#d97706") + '">' + (stable ? "DRAFT DOORS CLOSED ✓" : "DOORS SLID OPEN — AIR DRIFT ⚠") + "</text>" +
      '<rect x="96" y="185" width="248" height="79" rx="9" fill="' + body + '" stroke="' + fg + '" stroke-width="1.8"/>' +
      '<circle cx="113" cy="218" r="9.5" fill="' + (dark ? "#0f172a" : "#f8fafc") + '" stroke="#64748b" stroke-width="1.4"/>' +
      '<circle cx="113" cy="218" r="4.6" fill="none" stroke="#16a34a" stroke-width="1" stroke-dasharray="2,1.5"/>' +
      '<circle cx="113" cy="218" r="3.2" fill="#22c55e"/>' +
      '<text x="113" y="237" text-anchor="middle" font-size="6.4" font-weight="800" fill="' + fg + '" opacity="0.8">LVL</text>' +
      '<rect x="130" y="198" width="180" height="42" rx="5" fill="#0b1120" stroke="#475569" stroke-width="1.5"/>' +
      '<circle cx="144" cy="210" r="3.6" fill="' + (stable ? "#22c55e" : "#f59e0b") + '"/>' +
      '<text x="153" y="213" font-size="7.5" font-weight="700" font-family="JetBrains Mono, monospace" fill="' + (stable ? "#4ade80" : "#fbbf24") + '">' + (stable ? "STABLE" : "DRIFTING") + "</text>" +
      (basicsState.balTared ? '<text x="298" y="213" text-anchor="end" font-size="7.5" font-weight="700" font-family="JetBrains Mono, monospace" fill="#38bdf8">NET</text>' : "") +
      '<text id="basicsBalDisplayText" x="298" y="233" text-anchor="end" font-size="20" font-weight="800" font-family="JetBrains Mono, monospace" fill="#4ade80">' + displayStr + "</text>" +
      '<g class="basics-hit" data-bal-tare="1" tabindex="0" role="button" aria-label="Tare balance" style="cursor:' + (tareReady ? "pointer" : "default") + ';">' +
        '<rect x="184" y="244" width="72" height="14" rx="4" fill="' + tareFill + '" opacity="' + (tareReady || basicsState.balTared ? "1" : "0.65") + '"/>' +
        '<text x="220" y="254" text-anchor="middle" font-size="7.8" font-weight="800" font-family="JetBrains Mono, monospace" fill="#ffffff">TARE</text>' +
      "</g>" +
      '<text x="326" y="222" text-anchor="middle" font-size="8.5" font-weight="800" font-family="JetBrains Mono, monospace" fill="' + fg + '" opacity="0.8">0.1</text>' +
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

  function buildPipetteVisualHtml(task) {
    const p = BASICS_PIPETTES[basicsState.pipSelected] || BASICS_PIPETTES.p200;
    const dark = Boolean(ptState.darkMode);
    const bg = dark ? "#0f172a" : "#ffffff", fg = dark ? "#e2e8f0" : "#1e293b";
    const unitHint = p.id === "p1000" ? "mL scale" : "µL scale";
    const dividerX = p.id === "p20" ? 65 : (p.id === "p1000" ? 50 : -1);
    let html = '<div id="bPipWrap" data-seq="' + basicsState.equipSeq + '" data-graded="' + (basicsState.graded ? 1 : 0) + '" data-dark="' + (dark ? 1 : 0) + '" style="display:grid;grid-template-columns:136px 1fr;gap:12px;align-items:center;">' +
      '<svg viewBox="0 0 120 220" style="width:100%;max-height:210px;background:' + bg + ';border:1px solid var(--border-color);border-radius:8px;">' +
        '<rect x="46" y="16" width="28" height="16" rx="4" fill="#7b1113"/><rect x="52" y="32" width="16" height="14" fill="#64748b"/>' +
        '<rect x="36" y="46" width="48" height="92" rx="9" fill="' + (dark ? "#334155" : "#e2e8f0") + '" stroke="' + fg + '" stroke-width="1.6"/>' +
        '<rect x="41" y="61" width="38" height="32" rx="4" fill="#0b1120" stroke="#64748b" stroke-width="1.2"/>' +
        '<line id="bPipDividerLine" x1="' + dividerX + '" y1="63" x2="' + dividerX + '" y2="91" stroke="#f87171" stroke-width="1" opacity="' + (dividerX > 0 ? "0.7" : "0") + '" stroke-dasharray="2,2"/>' +
        '<text id="bPipWindowText" x="60" y="81" text-anchor="middle" font-size="10" font-weight="800" font-family="JetBrains Mono, monospace">' + renderPipetteWindowMarkup(p, basicsState.pipDialVal) + "</text>" +
        '<text id="bPipUnitText" x="60" y="104" text-anchor="middle" font-size="6.4" font-weight="700" fill="' + fg + '" opacity="0.72">' + unitHint + "</text>" +
        '<text id="bPipNameText" x="60" y="119" text-anchor="middle" font-size="10" font-weight="800" fill="' + fg + '">' + p.name + "</text>" +
        '<text id="bPipScaleText" x="60" y="130" text-anchor="middle" font-size="6.8" font-weight="700" font-family="JetBrains Mono, monospace" fill="' + fg + '" opacity="0.78">' + p.min + "–" + p.max + " µL</text>" +
        '<polygon points="48,138 72,138 66,164 54,164" fill="#475569"/>' +
        '<polygon id="bPipTipPoly" points="54,164 66,164 61.5,208 58.5,208" fill="' + p.tipCol + '" stroke="' + fg + '" stroke-width="1.1"/>' +
      "</svg>" +
      '<div style="display:flex;flex-direction:column;gap:8px;">';
    if (basicsState.pipWarnMsg) html += '<div class="basics-splash-warn" style="margin-bottom:0;">' + escapeHtml(basicsState.pipWarnMsg) + "</div>";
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
    const tipEl = document.getElementById("bPipTipPoly");
    const warnEl = document.getElementById("basicsPipRangeWarn");
    if (winEl) winEl.innerHTML = renderPipetteWindowMarkup(p, basicsState.pipDialVal);
    if (divEl) {
      const dx = p.id === "p20" ? 65 : (p.id === "p1000" ? 50 : -1);
      divEl.setAttribute("x1", String(dx));
      divEl.setAttribute("x2", String(dx));
      divEl.setAttribute("opacity", dx > 0 ? "0.7" : "0");
    }
    if (unitEl) unitEl.textContent = p.id === "p1000" ? "mL scale" : "µL scale";
    if (nameEl) nameEl.textContent = p.name;
    if (scaleEl) scaleEl.textContent = p.min + "–" + p.max + " µL";
    if (tipEl) tipEl.setAttribute("fill", p.tipCol);
    if (warnEl) {
      const w = getPipetteRangeWarning(p, basicsState.pipDialVal);
      warnEl.textContent = w.text;
      warnEl.classList.toggle("err", w.err);
    }
  }

  function buildPhCalHtml(task) {
    let html = "";
    if (basicsState.phWarnMsg) html += '<div class="basics-splash-warn">' + escapeHtml(basicsState.phWarnMsg) + "</div>";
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
    return html;
  }

  function buildCuvettePrepSvg() {
    const dark = Boolean(ptState.darkMode);
    const bg = dark ? "#0f172a" : "#ffffff";
    const fg = dark ? "#e2e8f0" : "#1e293b";
    const clear = basicsState.cuvClearFacing;
    const wiped = basicsState.cuvWiped;
    const zeroed = basicsState.cuvZeroed;
    const outAlpha = (clear && wiped) ? 0.92 : 0.25;
    const sideFill = clear ? "rgba(56, 189, 248, 0.22)" : "rgba(148, 163, 184, 0.55)";

    return '<svg viewBox="0 0 440 240" class="basics-svg" role="img" aria-label="UV-Vis cuvette orientation and blanking">' +
      '<rect x="0" y="0" width="440" height="240" fill="' + bg + '" rx="8"/>' +
      '<line x1="28" y1="120" x2="176" y2="120" stroke="#f59e0b" stroke-width="6" stroke-linecap="round"/>' +
      '<polygon points="172,112 184,120 172,128" fill="#f59e0b"/>' +
      '<text x="72" y="106" text-anchor="middle" font-size="11" font-weight="800" fill="' + fg + '">Beam (I₀)</text>' +
      '<rect x="186" y="86" width="68" height="68" rx="4" fill="rgba(56, 189, 248, 0.14)" stroke="' + fg + '" stroke-width="2.4"/>' +
      '<rect x="186" y="86" width="9" height="68" fill="' + sideFill + '"/>' +
      '<rect x="245" y="86" width="9" height="68" fill="' + sideFill + '"/>' +
      '<rect x="186" y="86" width="68" height="8" fill="' + (clear ? "rgba(148,163,184,0.55)" : "rgba(56,189,248,0.22)") + '"/>' +
      '<rect x="186" y="146" width="68" height="8" fill="' + (clear ? "rgba(148,163,184,0.55)" : "rgba(56,189,184,0.22)") + '"/>' +
      (!wiped ? '<circle cx="204" cy="112" r="5" fill="rgba(217,119,6,0.45)" stroke="#b45309" stroke-width="1"/><circle cx="234" cy="128" r="6" fill="rgba(217,119,6,0.45)" stroke="#b45309" stroke-width="1"/>' : "") +
      '<line x1="256" y1="120" x2="365" y2="120" stroke="rgba(245,158,11,' + outAlpha + ')" stroke-width="6" stroke-linecap="round"/>' +
      '<polygon points="360,112 372,120 360,128" fill="rgba(245,158,11,' + outAlpha + ')"/>' +
      '<rect x="374" y="96" width="44" height="48" rx="5" fill="' + (dark ? "#334155" : "#e2e8f0") + '" stroke="' + fg + '" stroke-width="1.8"/>' +
      '<text x="396" y="123" text-anchor="middle" font-size="9" font-weight="800" fill="' + (zeroed ? "#16a34a" : fg) + '">' + (zeroed ? "0.000" : "DET.") + "</text>" +
      '<text x="220" y="182" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + (clear ? "#16a34a" : "#dc2626") + '">' + (clear ? "Clear optical walls face beam ✓" : "Frosted walls facing beam (scattering!)") + "</text>" +
      '<text x="220" y="199" text-anchor="middle" font-size="9.5" font-weight="600" fill="' + fg + '" opacity="0.82">' + (wiped ? "Wiped clean ✓" : "Fingerprints present ⚠") + " • " + (zeroed ? "Blank zeroed ✓" : "Not zeroed yet") + "</text>" +
    "</svg>";
  }

  function buildBunsenSvg() {
    const dark = Boolean(ptState.darkMode);
    const bg = dark ? "#0f172a" : "#f8fafc", fg = dark ? "#e2e8f0" : "#1e293b";
    const cleared = basicsState.bunsenCleared;
    const closed = basicsState.bunsenCollarClosed;
    const lit = basicsState.bunsenLit;
    const blue = basicsState.bunsenBlueCone;
    const collarX = (closed && !blue) ? 204 : 210;
    const flameSvg = !lit
      ? ""
      : (blue
        ? '<path d="M220,126 Q198,86 220,38 Q242,86 220,126 Z" fill="rgba(59,130,246,0.52)"/>' +
          '<path d="M220,126 Q209,102 220,76 Q231,102 220,126 Z" fill="#38bdf8"/>'
        : '<path d="M220,126 Q192,82 220,34 Q248,82 220,126 Z" fill="#f97316" opacity="0.88"/>' +
          '<path d="M220,126 Q204,96 220,66 Q236,96 220,126 Z" fill="#fde047"/>');
    const solventSvg = !cleared
      ? '<g><rect x="292" y="182" width="38" height="50" rx="4" fill="rgba(250,204,21,0.55)" stroke="#ca8a04" stroke-width="1.6"/>' +
        '<text x="311" y="210" text-anchor="middle" font-size="8" font-weight="800" fill="#0f172a">HEX</text>' +
        '<text x="311" y="176" text-anchor="middle" font-size="7.5" font-weight="700" fill="#dc2626">FLAMMABLE</text></g>'
      : '<text x="322" y="210" text-anchor="middle" font-size="9" font-weight="700" fill="#16a34a">Flammables cleared ✓</text>';
    const statusTxt = !lit
      ? (closed ? "Air collar closed • Ready to ignite" : "Air collar open (close before lighting)")
      : (blue ? "Non-luminous blue inner cone ✓" : "Luminous yellow safety flame — open collar");
    const statusCol = (cleared && lit && blue) ? "#16a34a" : (!cleared ? "#dc2626" : "#d97706");
    return (basicsState.bunsenWarnMsg ? '<div class="basics-splash-warn" style="margin-bottom:6px;">' + escapeHtml(basicsState.bunsenWarnMsg) + "</div>" : "") +
      '<svg viewBox="0 0 440 260" class="basics-svg" role="img" aria-label="Bunsen burner setup and flame control">' +
        '<rect x="0" y="0" width="440" height="260" fill="' + bg + '" rx="8"/>' +
        '<rect x="0" y="232" width="440" height="28" fill="' + (dark ? "#334155" : "#cbd5e1") + '"/>' +
        '<path d="M56,220 C105,220 135,232 184,220" fill="none" stroke="#dc2626" stroke-width="5" stroke-linecap="round"/>' +
        '<rect x="34" y="210" width="24" height="18" rx="3" fill="#475569"/>' +
        flameSvg +
        '<rect x="206" y="126" width="28" height="84" rx="2" fill="#94a3b8" stroke="' + fg + '" stroke-width="1.6"/>' +
        '<rect x="203" y="190" width="34" height="20" rx="2" fill="#64748b" stroke="' + fg + '" stroke-width="1.4"/>' +
        (!closed || blue ? '<rect x="' + collarX + '" y="195" width="20" height="10" rx="4" fill="#0f172a"/>' : '<line x1="205" y1="200" x2="235" y2="200" stroke="#334155" stroke-width="1.5"/>') +
        '<path d="M174,232 L188,214 L252,214 L266,232 Z" fill="#475569" stroke="' + fg + '" stroke-width="1.6"/>' +
        solventSvg +
        '<text x="220" y="249" text-anchor="middle" font-size="9.5" font-weight="800" fill="' + statusCol + '">' + statusTxt + "</text>" +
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
      const cls = p.cleared ? "ok" : (m.live ? "warn" : "");
      const actCls = activeSub === m.key ? " active" : "";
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
          btn.addEventListener("click", function() {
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
          '<div class="basics-eye-bar" style="display:flex;align-items:center;gap:8px;margin-top:8px;">' +
            '<span style="font-size:0.74rem;font-weight:700;white-space:nowrap;">Eye Level</span>' +
            '<input type="range" id="basicsEyeInline" min="-0.9" max="0.9" step="0.02" value="' + basicsState.eyeOffset + '" aria-label="Adjust eye level to remove parallax" style="flex:1;">' +
            '<button type="button" id="basicsSnapEyeBtn" class="btn-small" style="padding:3px 8px;font-size:0.7rem;white-space:nowrap;" title="Snap sightline to eye level">Snap Level</button>' +
            '<span id="basicsEyeInlineStatus" class="mono" style="font-size:0.72rem;font-weight:700;min-width:86px;text-align:right;"></span>' +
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
        stage.innerHTML = '<div class="basics-svg-wrap">' + buildHazardBenchSvg(st) + "</div>";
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
        if (promptEl) promptEl.innerHTML = "<strong>" + escapeHtml(t.title) + ":</strong> Tap the 4 electrode calibration steps in proper sequence (avoid static traps!).";
        stage.innerHTML = buildPhCalHtml(t);
        bindStageInteractions(stage, "ph_cal");
      } else if (t.type === "bunsen") {
        if (promptEl) promptEl.innerHTML = "<strong>" + escapeHtml(t.title) + ":</strong> Safely set up, light, and adjust the Bunsen burner to a non-luminous blue inner cone.";
        const clrB = document.getElementById("basicsBunsenClearBtn");
        const colB = document.getElementById("basicsBunsenCollarBtn");
        const ignB = document.getElementById("basicsBunsenIgniteBtn");
        const flmB = document.getElementById("basicsBunsenFlameBtn");
        if (clrB) clrB.textContent = basicsState.bunsenCleared ? "1. Cleared ✓" : "1. Clear Flammables";
        if (colB) colB.textContent = basicsState.bunsenCollarClosed ? "2. Collar Closed ✓" : "2. Close Air Collar";
        if (ignB) ignB.textContent = basicsState.bunsenLit ? "3. Ignited ✓" : "3. Spark & Open Gas";
        if (flmB) flmB.textContent = basicsState.bunsenBlueCone ? "4. Blue Cone ✓" : "4. Blue Cone";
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

        const netDisplay = getBalanceNetMass();
        const grossMass = +(basicsState.balBoatMass + basicsState.balSampleMass).toFixed(4);
        if (!basicsState.balTared && Math.abs(num - grossMass) <= 0.003) {
          awardBasicsAttempt("equip", false, "Forgot TARE", "warn", "You entered the gross mass (boat + sample = " + grossMass.toFixed(4) + " g). Press <strong>TARE</strong> on the empty boat or subtract the boat mass (" + basicsState.balBoatMass.toFixed(4) + " g).", true);
          return;
        }
        if (basicsState.balTared && Math.abs(netDisplay) < 0.0005 && basicsState.balSampleMass > 0) {
          awardBasicsAttempt("equip", false, "Tared With Sample", "warn", "You pressed TARE after adding sample, zeroing out your reagent! Click <strong>Empty</strong>, tare at 0.0000 g, then add sample.", true);
          return;
        }
        if (Math.abs(basicsState.balSampleMass - t.target) > 0.006) {
          awardBasicsAttempt("equip", false, "Off Target Mass", "warn", "Current sample mass is " + basicsState.balSampleMass.toFixed(4) + " g — aim within ±0.005 g of " + t.target.toFixed(4) + " g.", true);
          return;
        }
        if (dec !== 4) {
          awardBasicsAttempt("equip", false, "Wrong Precision", "warn", "Analytical balances read to ±0.0001 g — record exactly <strong>4 decimal places</strong> (e.g., " + basicsState.balSampleMass.toFixed(4) + ").", true);
          return;
        }
        const matchesDisplay = Math.abs(num - netDisplay) <= 0.0004;
        const matchesTrueNet = Math.abs(num - basicsState.balSampleMass) <= 0.0004;
        if (matchesDisplay || matchesTrueNet) {
          const inp = document.getElementById("basicsBalReadInput"); if (inp) inp.disabled = true;
          const note = basicsState.balTared
            ? "Recorded <strong>" + basicsState.balSampleMass.toFixed(4) + " g</strong> net sample with closed draft shield!"
            : "Recorded <strong>" + basicsState.balSampleMass.toFixed(4) + " g</strong> net sample by difference (tip: pressing TARE on the empty boat saves subtraction!).";
          awardBasicsAttempt("equip", true, basicsState.usedHint ? "Weighed (Assisted)" : "Stable & Exact ✓", "ok", note, false);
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
        if (basicsState.bunsenCleared && basicsState.bunsenCollarClosed && basicsState.bunsenLit && basicsState.bunsenBlueCone) {
          awardBasicsAttempt("equip", true, basicsState.usedHint ? "Adjusted (Assisted)" : "Blue Cone Ready ✓", "ok", t.why, false);
        } else {
          const left = [];
          if (!basicsState.bunsenCleared) left.push("clear flammables");
          if (!basicsState.bunsenCollarClosed) left.push("close air collar");
          if (!basicsState.bunsenLit) left.push("spark & open gas");
          if (!basicsState.bunsenBlueCone) left.push("adjust to blue inner cone");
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
    onEl("basicsCuvRotateBtn", "click", function() { basicsState.cuvClearFacing = !basicsState.cuvClearFacing; renderBasicsLab(); });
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
      basicsState.bunsenCollarClosed = true;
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
        basicsState.bunsenWarnMsg = "⚠ Light the burner with a closed air collar before opening it for a blue cone.";
        showPhotonToast("Ignite the burner first!", true);
        renderBasicsLab();
        return;
      }
      basicsState.bunsenBlueCone = true;
      basicsState.bunsenWarnMsg = "";
      renderBasicsLab();
    });
    if (typeof setupBasicsP4 === "function") setupBasicsP4();
  }
