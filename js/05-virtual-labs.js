"use strict";

  /* =====================================================================
     6. INTERACTIVE VIRTUAL LABS (MOBILE STACKED CHROMATOGRAPHY + ZOOM/PAN)
  ===================================================================== */
  const vlabState = {
    active: "titration",
    bioSub: "carbs",
    envSub: "watershed",
    titTimer: null,
    chromTimer: null,
    chromProgress: 1.0,
    kinTimer: null,
    chromDrawnAnalyte: null,
    kinTime: 0,
    zoom: 1.0,
    panX: 0,
    panY: 0,
    dragStart: null,
    didDrag: false,
    pinchDist: null,
    hoverPt: null,
    hoverSolver: null,
    clickSolver: null,
    ghost: null,
    ghostCandidate: null,
    emSub: "compchem",
    mode: "graph",
    eqExpanded: false,
    rafId: null,
    animPlaying: true,
    lastFrameMs: 0,
    lastDomSyncMs: 0,
    challengeAction: null
  };

  function stopAllVLabAnimations() {
    if (vlabState.titTimer) { clearInterval(vlabState.titTimer); vlabState.titTimer = null; }
    if (vlabState.chromTimer) { clearInterval(vlabState.chromTimer); vlabState.chromTimer = null; }
    if (vlabState.kinTimer) { clearInterval(vlabState.kinTimer); vlabState.kinTimer = null; }
    const titBtn = document.getElementById("realTitrationBtn");
    if (titBtn) titBtn.innerHTML = UI_ICONS.play + " Real Titration";
    const chromBtn = document.getElementById("runChromAnimBtn");
    if (chromBtn) chromBtn.innerHTML = UI_ICONS.play + " Run Elution";
    const kinBtn = document.getElementById("runKinAnimBtn");
    if (kinBtn) kinBtn.innerHTML = UI_ICONS.play + " Animate Decay";
    if (vlabState.rafId) {
      cancelAnimationFrame(vlabState.rafId);
      vlabState.rafId = null;
    }
    vlabState.lastFrameMs = 0;
    if (typeof vlabState.armBuretteMagHide === "function") vlabState.armBuretteMagHide();
  }

  function bindRangeAndNumber(rangeId, numId, onChangeFn) {
    const r = document.getElementById(rangeId);
    const n = document.getElementById(numId);
    if (!r || !n) return;
    r.addEventListener("input", function() {
      n.value = r.value;
      onChangeFn();
    });
    n.addEventListener("input", function() {
      const val = parseFloat(n.value);
      if (!isNaN(val)) {
        const nMin = n.min !== "" ? parseFloat(n.min) : parseFloat(r.min);
        const nMax = n.max !== "" ? parseFloat(n.max) : parseFloat(r.max);
        const clamped = Math.max(nMin, Math.min(nMax, val));
        if (clamped > parseFloat(r.max)) r.max = String(clamped);
        if (clamped < parseFloat(r.min)) r.min = String(clamped);
        r.value = String(clamped);
        onChangeFn();
      }
    });
    n.addEventListener("blur", function() {
      const val = parseFloat(n.value);
      const nMin = n.min !== "" ? parseFloat(n.min) : parseFloat(r.min);
      const nMax = n.max !== "" ? parseFloat(n.max) : parseFloat(r.max);
      if (isNaN(val)) {
        n.value = r.value;
      } else if (val < nMin || val > nMax) {
        n.value = String(Math.max(nMin, Math.min(nMax, val)));
        r.value = n.value;
        onChangeFn();
      }
    });
  }

  function resizeLabCanvas() {
    const canvas = document.getElementById("labCanvas");
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = canvas.parentElement;
    const cs = parent ? getComputedStyle(parent) : null;
    const hPad = cs ? (parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)) : 0;
    const vPad = cs ? (parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)) : 0;
    const cssW = parent && parent.clientWidth > 0 ? Math.max(1, parent.clientWidth - hPad) : (canvas.clientWidth || 600);
    const cssH = parent && parent.clientHeight > 0 ? Math.max(1, parent.clientHeight - vPad) : (canvas.clientHeight || 330);

    canvas.dataset.cssW = String(cssW);
    canvas.dataset.cssH = String(cssH);
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
  }
  
  function clampVLabPan() {
    const lc = document.getElementById("labCanvas");
    const W = parseFloat(lc?.dataset.cssW) || lc?.clientWidth || 600;
    const H = parseFloat(lc?.dataset.cssH) || lc?.clientHeight || 330;
    if (vlabState.zoom <= 1.0) {
      vlabState.panX = 0;
      vlabState.panY = 0;
      return;
    }
    const maxPanX = (W * (vlabState.zoom - 1)) / 2 + 40;
    const maxPanY = (H * (vlabState.zoom - 1)) / 2 + 40;
    vlabState.panX = Math.max(-maxPanX, Math.min(maxPanX, vlabState.panX));
    vlabState.panY = Math.max(-maxPanY, Math.min(maxPanY, vlabState.panY));
  }

  function resetVLabViewport() {
    vlabState.zoom = 1.0;
    vlabState.panX = 0;
    vlabState.panY = 0;
    const zEl = document.getElementById("vlabZoomReadout");
    if (zEl) zEl.textContent = "100%";
    const lc = document.getElementById("labCanvas");
    if (lc) lc.style.touchAction = "pan-y";
  }

  function setVLabZoom(newZoom) {
    const snapped = Math.round(newZoom * 20) / 20;
    vlabState.zoom = Math.max(0.50, Math.min(3.00, +snapped.toFixed(2)));
    clampVLabPan();
    const zEl = document.getElementById("vlabZoomReadout");
    if (zEl) zEl.textContent = Math.round(vlabState.zoom * 100) + "%";
    const lc = document.getElementById("labCanvas");
    if (lc) lc.style.touchAction = vlabState.zoom > 1.0 ? "none" : "pan-y";
    renderActiveVLab();
  }
  
  const VLAB_HUB_DEFAULTS = {
    analytical: "Analytical",
    physinorg: "Physical & Inorganic",
    biomolecules: "Biomolecules",
    envsoil: "Environmental & Soils",
    emerging: "Emerging"  
  };

  const VLAB_META_MAP = {
    titration:  { hub: "analytical",   short: "Titration" },
    beer:       { hub: "analytical",   short: "UV-Vis" },
    chrom:      { hub: "analytical",   short: "Chromatography" },
    speciation: { hub: "analytical",   short: "Speciation" },
    kinetics:   { hub: "physinorg",    short: "Kinetics" },
    phase:      { hub: "physinorg",    short: "Phase Diagram" },
    electrochem:{ hub: "physinorg",    short: "Electrochemistry" },
    cft:        { hub: "physinorg",    short: "Crystal Field" },
    soil:       { hub: "envsoil",      short: "Soil Fertility" },
    biomolecules: {
      carbs:   { hub: "biomolecules", short: "Carbohydrates" },
      lipids:  { hub: "biomolecules", short: "Lipids" },
      enzymes: { hub: "biomolecules", short: "Proteins & Enzymes" },
      nucleic: { hub: "biomolecules", short: "Nucleic Acids" }
    },
    envchem: {
      watershed:{ hub: "envsoil", short: "Watershed",        full: "Watershed & Remediation" },
      ocean:    { hub: "envsoil", short: "Ocean CO₂",        full: "Ocean CO₂ & Acidification" },
      leaching: { hub: "envsoil", short: "Soil & Phyto",     full: "Soil Leaching & Phytoremediation" },
      smog:     { hub: "envsoil", short: "Smog & O₃",        full: "Photochemical Smog & O₃" }
    },
    emerging: {
      compchem: { hub: "emerging", short: "Computational",   full: "Computational Chemistry" },
      nano:     { hub: "emerging", short: "Nanochemistry",   full: "Materials & Nanochemistry" },
      chembio:  { hub: "emerging", short: "Chemical Biology",full: "Chemical Biology" },
      greenchem:{ hub: "emerging", short: "Green Chemistry", full: "Green Chemistry" }
    }
  };

  function activateVLab(labId, subId) {
    stopAllVLabAnimations();
    resetVLabViewport();
    vlabState.active = labId;

    if (labId === "biomolecules") {
      const targetBio = subId || vlabState.bioSub || "carbs";
      vlabState.bioSub = targetBio;
      ["carbs", "lipids", "enzymes", "nucleic"].forEach(function(id) {
        const p = document.getElementById("bioPanel-" + id);
        if (p) p.style.display = id === targetBio ? "block" : "none";
      });
      const bioHead = document.getElementById("bioSidebarHeading");
      if (bioHead && VLAB_META_MAP.biomolecules[targetBio]) {
        bioHead.textContent = VLAB_META_MAP.biomolecules[targetBio].short;
      }
    } else if (labId === "envchem") {
      const targetEnv = subId || vlabState.envSub || "watershed";
      vlabState.envSub = targetEnv;
      ["watershed", "ocean", "leaching", "smog"].forEach(function(id) {
        const p = document.getElementById("envPanel-" + id);
        if (p) p.style.display = id === targetEnv ? "block" : "none";
      });
      const envHead = document.getElementById("envSidebarHeading");
      if (envHead && VLAB_META_MAP.envchem[targetEnv]) {
        envHead.textContent = VLAB_META_MAP.envchem[targetEnv].full;
      }
    }

    else if (labId === "emerging") {
      const targetEm = subId || vlabState.emSub || "compchem";
      vlabState.emSub = targetEm;
      ["compchem", "nano", "chembio", "greenchem"].forEach(function(id) {
        const p = document.getElementById("emPanel-" + id);
        if (p) p.style.display = id === targetEm ? "block" : "none";
      });
      const emHead = document.getElementById("emSidebarHeading");
      if (emHead && VLAB_META_MAP.emerging[targetEm]) {
        emHead.textContent = VLAB_META_MAP.emerging[targetEm].full;
      }
      resetEmSimulation();
    }

    if (!hasVLabViz(labId)) vlabState.mode = "graph";
    vlabState.eqExpanded = window.innerWidth > 640;
    const eqPop = document.getElementById("vlabEqPopover");
    const eqBtn = document.getElementById("vlabEqBtn");
    if (eqPop) eqPop.classList.remove("open");
    if (eqBtn) { eqBtn.classList.remove("open"); eqBtn.setAttribute("aria-expanded", "false"); }
    
    const activeSub = labId === "biomolecules"
      ? vlabState.bioSub
      : (labId === "envchem" ? vlabState.envSub : (labId === "emerging" ? vlabState.emSub : null));
    
    const meta = activeSub ? (VLAB_META_MAP[labId] && VLAB_META_MAP[labId][activeSub]) : VLAB_META_MAP[labId];
    const activeHub = meta ? meta.hub : "analytical";

    Object.keys(VLAB_HUB_DEFAULTS).forEach(function(hubKey) {
      const btn = document.getElementById("vlabHubBtn-" + hubKey);
      const lbl = document.getElementById("vlabHubLabel-" + hubKey);
      const isAct = hubKey === activeHub;
      if (btn) btn.classList.toggle("active", isAct);
      if (lbl) lbl.textContent = isAct && meta ? (VLAB_HUB_DEFAULTS[hubKey] + ": " + meta.short) : VLAB_HUB_DEFAULTS[hubKey];
    });
    const titleEl = document.getElementById("vlabPlotTitle");
    if (titleEl && meta) titleEl.textContent = meta.full || meta.short;

    document.querySelectorAll("#vlabTabs .subtab-dropdown-item").forEach(function(item) {
      const matchLab = item.dataset.vlab === labId;
      const matchSub = !item.dataset.vlabSub || item.dataset.vlabSub === activeSub;
      item.classList.toggle("active", matchLab && matchSub);
    });

    ["titration", "beer", "biomolecules", "soil", "envchem", "chrom", "kinetics", "cft", "electrochem", "phase", "speciation", "emerging"].forEach(function(id) {
      const ctrl = document.getElementById("vlabControls-" + id);
      if (ctrl) ctrl.style.display = id === labId ? "block" : "none";
    });

    syncVlabToolbarMode();
    vlabState.hoverPt = null;
    vlabState.hoverSolver = null;
    vlabState.clickSolver = null;
    vlabState.ghost = null;
    vlabState.ghostCandidate = null;
    syncVlabPinBtn();
    setLabDynamicEq("");
    setLabChallenge("", "", null);

    const burBox = document.getElementById("buretteVisualBox");
    if (burBox) {
      const showStage = labId === "titration" || labId === "beer" || labId === "speciation";
      burBox.style.display = showStage ? "flex" : "none";
    }
    const magBtnEl = document.getElementById("buretteMagBtn");
    const magPopEl = document.getElementById("buretteMagPopover");
    const visTitleEl = document.getElementById("labVisualTitle");
    if (visTitleEl) visTitleEl.classList.toggle("burette-title-left", labId === "titration");
    if (magBtnEl) {
      magBtnEl.classList.toggle("visible", labId === "titration");
      if (labId !== "titration") {
        magBtnEl.classList.remove("active");
        magBtnEl.setAttribute("aria-pressed", "false");
        vlabState.magPinned = false;
      }
    }
    if (magPopEl && labId !== "titration") magPopEl.classList.remove("open");
    resizeLabCanvas();
    syncEmPlayBtn();
    if (isVLabAnimating()) startVLabLoop();
    else renderActiveVLab();
    if (typeof window.refreshAllScrollCues === "function") {
      requestAnimationFrame(window.refreshAllScrollCues);
    }
  }
  
  function computeTitrationPH(acidType, ca, va, cb, vb) {
    const kw = 1e-14;
    const pkaMap = { acetic: 4.76, formic: 3.75, ammonium: 9.25 };
    const vTot = Math.max(1e-9, va + vb);
    const caDil = (ca * va) / vTot;
    const cbDil = (cb * vb) / vTot;

    if (acidType === "strong") {
      const diff = caDil - cbDil;
      const h = 0.5 * (diff + Math.sqrt(diff * diff + 4 * kw));
      return Math.max(0, Math.min(14, -Math.log10(Math.max(1e-14, h))));
    }

    const pka = pkaMap[acidType] || 4.76;
    const ka = Math.pow(10, -pka);
    let lo = 0.0, hi = 14.0;
    for (let i = 0; i < 52; i++) {
      const mid = 0.5 * (lo + hi);
      const h = Math.pow(10, -mid);
      const netCharge = h + cbDil - kw / h - (caDil * ka) / (ka + h);
      if (netCharge > 0) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function getIndicatorHexColor(indicator, ph) {
    if (indicator === "phenolphthalein") {
      if (ph < 8.2) return "rgba(226, 232, 240, 0.45)";
      if (ph < 9.5) return "rgba(244, 114, 182, 0.55)";
      return "rgba(219, 39, 119, 0.85)";
    }
    if (indicator === "bromothymol") {
      if (ph < 6.0) return "rgba(250, 204, 21, 0.78)";
      if (ph <= 7.6) return "rgba(34, 197, 94, 0.75)";
      return "rgba(37, 99, 235, 0.82)";
    }
    if (ph < 3.1) return "rgba(239, 68, 68, 0.82)";
    if (ph <= 4.4) return "rgba(249, 115, 22, 0.78)";
    return "rgba(250, 204, 21, 0.78)";
  }

  function renderBuretteMeniscusLoupe(vb) {
    const svg = document.getElementById("buretteMagSvg");
    const readout = document.getElementById("buretteMagReadout");
    if (!svg) return;
    if (readout) readout.textContent = Math.max(0, vb).toFixed(2) + " mL";

    const clamped = Math.max(0, Math.min(50, vb));
    const pxPerMl = 22;
    const centerY = 58;
    const strokeCol = ptState.darkMode ? "#cbd5e1" : "#334155";
    const ringCol = ptState.darkMode ? "rgba(148, 163, 184, 0.45)" : "rgba(148, 163, 184, 0.58)";
    const bgCol = ptState.darkMode ? "#0b1120" : "#f8fafc";

    const parts = [
      '<defs><clipPath id="magClip"><circle cx="58" cy="58" r="54"/></clipPath></defs>',
      '<circle cx="58" cy="58" r="54" fill="' + bgCol + '"/>',
      '<g clip-path="url(#magClip)">'
    ];

    const topMl = Math.floor((clamped - 2.6) * 10) / 10;
    const botMl = Math.ceil((clamped + 2.6) * 10) / 10;
    parts.push('<path d="M44,' + (centerY - 4) + " Q61," + (centerY + 4) + " 78," + (centerY - 4) + ' L78,116 L44,116 Z" fill="rgba(56, 189, 248, 0.52)"/>');
    parts.push('<path d="M44,' + (centerY - 4) + " Q61," + (centerY + 4) + " 78," + (centerY - 4) + '" fill="none" stroke="rgba(14, 165, 233, 0.92)" stroke-width="1.6"/>');
    parts.push('<rect x="44" y="0" width="34" height="116" fill="none" stroke="' + strokeCol + '" stroke-width="1.8"/>');

    for (let m10 = Math.round(topMl * 10); m10 <= Math.round(botMl * 10); m10++) {
      const mVal = m10 / 10;
      if (mVal < 0 || mVal > 50) continue;
      const y = centerY + (mVal - clamped) * pxPerMl;
      if (m10 % 10 === 0) {
        parts.push('<line x1="45" y1="' + y.toFixed(1) + '" x2="64" y2="' + y.toFixed(1) + '" stroke="' + strokeCol + '" stroke-width="1.6"/>');
        parts.push('<text x="29" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="11" font-weight="800" font-family="JetBrains Mono, monospace" fill="' + strokeCol + '">' + (m10 / 10) + "</text>");
      } else if (m10 % 5 === 0) {
        parts.push('<line x1="45" y1="' + y.toFixed(1) + '" x2="57" y2="' + y.toFixed(1) + '" stroke="' + strokeCol + '" stroke-width="1.2"/>');
      } else {
        parts.push('<line x1="45" y1="' + y.toFixed(1) + '" x2="51" y2="' + y.toFixed(1) + '" stroke="' + strokeCol + '" stroke-width="0.9" opacity="0.68"/>');
      }
    }

    parts.push('<polygon points="33,' + (centerY - 4.2) + " 41," + centerY + " 33," + (centerY + 4.2) + '" fill="#dc2626"/>');
    parts.push('<polygon points="89,' + (centerY - 4.2) + " 81," + centerY + " 89," + (centerY + 4.2) + '" fill="#dc2626"/>');
    parts.push("</g>");
    parts.push('<circle cx="58" cy="58" r="54" fill="none" stroke="' + ringCol + '" stroke-width="1.6"/>');
    svg.innerHTML = parts.join("");
  }

  function renderBuretteGraphic(vb, ph, indicator, isDripping) {
    const svg = document.getElementById("buretteSvg");
    const phLabel = document.getElementById("buretteFlaskPh");
    const visTitle = document.getElementById("labVisualTitle");
    if (!svg) return;
    if (phLabel) phLabel.textContent = "pH " + ph.toFixed(2);
    if (visTitle) visTitle.classList.add("burette-title-left");

    const clamped = Math.max(0, Math.min(50, vb));
    const scaleTop = 22, scaleH = 128;
    const liqY = scaleTop + (clamped / 50) * scaleH;
    const flaskColor = getIndicatorHexColor(indicator, ph);
    const strokeCol = ptState.darkMode ? "#cbd5e1" : "#334155";
    const dp = vlabState.dripPhase || 0;

    let ticksSvg = "";
    for (let m = 0; m <= 50; m++) {
      const ty = scaleTop + (m / 50) * scaleH;
      if (m % 10 === 0) {
        ticksSvg += '<line x1="43.5" y1="' + ty.toFixed(1) + '" x2="52" y2="' + ty.toFixed(1) + '" stroke="' + strokeCol + '" stroke-width="1.15"/>';
        ticksSvg += '<text x="38.5" y="' + (ty + 2.9).toFixed(1) + '" text-anchor="end" font-size="8.2" font-weight="700" font-family="JetBrains Mono, monospace" fill="' + strokeCol + '">' + m + "</text>";
      } else if (m % 5 === 0) {
        ticksSvg += '<line x1="43.5" y1="' + ty.toFixed(1) + '" x2="49" y2="' + ty.toFixed(1) + '" stroke="' + strokeCol + '" stroke-width="0.9"/>';
      } else {
        ticksSvg += '<line x1="43.5" y1="' + ty.toFixed(1) + '" x2="46.8" y2="' + ty.toFixed(1) + '" stroke="' + strokeCol + '" stroke-width="0.6" opacity="0.62"/>';
      }
    }

    let dropsSvg = "";
    if (isDripping) {
      [dp, (dp + 0.5) % 1].forEach(function(phase) {
        const dy = 202 + phase * 42;
        dropsSvg += '<path d="M50,' + (dy - 4).toFixed(1) + " Q53," + (dy + 1).toFixed(1) + " 50," + (dy + 3.5).toFixed(1) + " Q47," + (dy + 1).toFixed(1) + ' 50,' + (dy - 4).toFixed(1) + ' Z" fill="#38bdf8"/>';
      });
      const rAmp = 4 + dp * 14;
      const rOp = Math.max(0, 1 - dp);
      dropsSvg += '<ellipse cx="50" cy="246" rx="' + rAmp.toFixed(1) + '" ry="' + (rAmp * 0.22).toFixed(1) + '" fill="none" stroke="rgba(255,255,255,' + rOp.toFixed(2) + ')" stroke-width="1.3"/>';
    }

    const scCol = isDripping ? "#16a34a" : "#7b1113";
    const scPath = isDripping
      ? '<rect x="47" y="168.5" width="6" height="15" rx="2.2" fill="' + scCol + '"/>'
      : '<rect x="37" y="173" width="26" height="6" rx="2.2" fill="' + scCol + '"/>';

    const buretteBodyPath = "M41,7 L43,14 L43,160 C43,166 47,168 47,172 L47,181 L48.8,199 L51.2,199 L53,181 L53,172 C53,168 57,166 57,160 L57,14 L59,7";
    const flaskTicks =
      '<line x1="25" y1="260" x2="31" y2="260" stroke="' + strokeCol + '" stroke-width="1" opacity="0.72"/>' +
      '<line x1="29" y1="250" x2="37.5" y2="250" stroke="' + strokeCol + '" stroke-width="1.15" opacity="0.82"/>' +
      '<line x1="33.5" y1="240" x2="39.5" y2="240" stroke="' + strokeCol + '" stroke-width="1" opacity="0.72"/>' +
      '<line x1="38" y1="230" x2="45.5" y2="230" stroke="' + strokeCol + '" stroke-width="1.15" opacity="0.82"/>';

    svg.innerHTML =
      "<defs>" +
        '<clipPath id="burTubeClip"><path d="' + buretteBodyPath + ' Z"/></clipPath>' +
      "</defs>" +
      '<g clip-path="url(#burTubeClip)">' +
        '<path d="M43,' + (liqY - 1.5).toFixed(1) + " Q50," + (liqY + 2.2).toFixed(1) + " 57," + (liqY - 1.5).toFixed(1) + ' L57,200 L43,200 Z" fill="rgba(56, 189, 248, 0.50)"/>' +
      "</g>" +
      '<path d="M43.5,' + (liqY - 1.5).toFixed(1) + " Q50," + (liqY + 2.2).toFixed(1) + " 56.5," + (liqY - 1.5).toFixed(1) + '" fill="none" stroke="rgba(14, 165, 233, 0.92)" stroke-width="1.3"/>' +
      '<path d="M41,7 Q50,9.5 59,7" fill="none" stroke="' + strokeCol + '" stroke-width="1.6"/>' +
      '<path d="' + buretteBodyPath + '" fill="none" stroke="' + strokeCol + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<line x1="54.5" y1="16" x2="54.5" y2="156" stroke="#ffffff" stroke-width="1.5" opacity="0.30" stroke-linecap="round"/>' +
      ticksSvg +
      '<rect x="42" y="172" width="16" height="8" rx="2.5" fill="' + (ptState.darkMode ? "rgba(30,41,59,0.7)" : "rgba(241,245,249,0.85)") + '" stroke="' + strokeCol + '" stroke-width="1.3"/>' +
      '<g id="buretteStopcockHit" style="cursor:pointer;">' +
        '<rect x="31" y="165" width="38" height="22" fill="transparent"/>' +
        scPath +
        '<circle cx="50" cy="176" r="2.4" fill="#ffffff" opacity="0.88"/>' +
        '<text x="67" y="178.5" font-size="7.5" font-weight="800" fill="' + scCol + '">' + (isDripping ? "ON" : "OFF") + "</text>" +
      "</g>" +
      dropsSvg +
      '<path d="M40,204 Q50,206.5 60,204" fill="none" stroke="' + strokeCol + '" stroke-width="1.6"/>' +
      '<path d="M42,205 L42,219 L22,264 Q19,272 29,272 L71,272 Q81,272 78,264 L58,219 L58,205" fill="none" stroke="' + strokeCol + '" stroke-width="1.9" stroke-linejoin="round"/>' +
      '<path d="M30,246 L70,246 L77,264 Q79,270 70,270 L30,270 Q21,270 23,264 Z" fill="' + flaskColor + '"/>' +
      flaskTicks +
      '<line x1="36" y1="228" x2="29" y2="258" stroke="#ffffff" stroke-width="2" opacity="0.28" stroke-linecap="round"/>';

    const magPop = document.getElementById("buretteMagPopover");
    if (magPop && magPop.classList.contains("open")) {
      renderBuretteMeniscusLoupe(vb);
    }
  }
  
  function renderActiveVLab() {
    const canvas = document.getElementById("labCanvas");
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = parseFloat(canvas.dataset.cssW) || canvas.clientWidth || 600;
    const H = parseFloat(canvas.dataset.cssH) || canvas.clientHeight || 330;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const textColor = ptState.darkMode ? "#cbd5e1" : "#334155";
    const gridColor = ptState.darkMode ? "rgba(148, 163, 184, 0.18)" : "rgba(100, 116, 139, 0.2)";

    ctx.save();
    ctx.translate(W / 2 + vlabState.panX, H / 2 + vlabState.panY);
    ctx.scale(vlabState.zoom, vlabState.zoom);
    ctx.translate(-W / 2, -H / 2);
    vlabState.hoverSolver = null;
    vlabState.clickSolver = null;
    vlabState.dragSolver = null;
    vlabState.ghostCandidate = null;

    if (vlabState.active === "emerging") renderEmergingLab(ctx, W, H, textColor, gridColor);
    else if (hasVLabViz(vlabState.active) && vlabState.mode === "viz") renderVLabViz(ctx, W, H, textColor, gridColor);
    else if (vlabState.active === "titration") renderTitrationLab(ctx, W, H, textColor, gridColor);
    else if (vlabState.active === "beer") renderBeerLab(ctx, W, H, textColor, gridColor);
    else if (vlabState.active === "biomolecules") renderBiomoleculesLab(ctx, W, H, textColor, gridColor);
    else if (vlabState.active === "soil") renderSoilLab(ctx, W, H, textColor, gridColor);
    else if (vlabState.active === "envchem") renderEnvChemLab(ctx, W, H, textColor, gridColor);
    else if (vlabState.active === "chrom") renderChromatographyLab(ctx, W, H, textColor, gridColor);
    else if (vlabState.active === "kinetics") renderKineticsLab(ctx, W, H, textColor, gridColor);
    else if (vlabState.active === "cft") renderCftLab(ctx, W, H, textColor, gridColor);
    else if (vlabState.active === "electrochem") renderElectrochemLab(ctx, W, H, textColor, gridColor);
    else if (vlabState.active === "phase") renderPhaseLab(ctx, W, H, textColor, gridColor);
    else if (vlabState.active === "speciation") renderSpeciationLab(ctx, W, H, textColor, gridColor);
    if (vlabState.hoverPt && typeof vlabState.hoverSolver === "function") {
      const hoverInfo = vlabState.hoverSolver(vlabState.hoverPt.x, vlabState.hoverPt.y);
      if (hoverInfo) drawLabHoverTooltip(ctx, W, hoverInfo.padL || 52, hoverInfo.padR || 24, hoverInfo.padT || 28, hoverInfo.padB || 38, H, hoverInfo);
    }

    ctx.restore();
  }

  function drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, xTitle, yTitle, textColor) {
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    ctx.save();
    ctx.fillStyle = textColor;
    ctx.font = "700 10.5px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (xTitle) ctx.fillText(xTitle, padL + plotW / 2, H - 9);
    if (yTitle) {
      ctx.translate(13, padT + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(yTitle, 0, 0);
    }
    ctx.restore();
  }

  function syncVlabPinBtn() {
    const btn = document.getElementById("vlabPinBtn");
    const pinned = Boolean(vlabState.ghost);
    if (btn) {
      btn.classList.toggle("pin-active", pinned);
      const tip = pinned
        ? ("Pinned: " + (vlabState.ghost.label || "Baseline") + " (click to unpin)")
        : "Pin baseline curve";
      btn.title = tip;
      btn.setAttribute("aria-label", tip);
    }
  }

  function hasVLabViz(labId) {
    return labId === "biomolecules" || labId === "soil" || labId === "envchem";
  }

  function isVLabAnimating() {
    return Boolean(vlabState.animPlaying && (vlabState.active === "emerging" || (hasVLabViz(vlabState.active) && vlabState.mode === "viz")));
  }

  function syncVlabToolbarMode() {
    const supportsViz = hasVLabViz(vlabState.active);
    const isVizView = vlabState.active === "emerging" || (supportsViz && vlabState.mode === "viz");

    const modeGrp = document.getElementById("vlabModeToggleGroup");
    if (modeGrp) {
      modeGrp.style.display = supportsViz ? "inline-flex" : "none";
      modeGrp.querySelectorAll("[data-vlab-mode]").forEach(function(b) {
        b.classList.toggle("active", b.dataset.vlabMode === vlabState.mode);
      });
    }

    const vizPlayWrap = document.getElementById("vlabVizPlayWrap");
    if (vizPlayWrap) vizPlayWrap.style.display = (supportsViz && vlabState.mode === "viz") ? "inline-flex" : "none";

    const zoomGrp = document.getElementById("vlabZoomResetBtn")?.closest(".org-tool-group");
    if (zoomGrp) zoomGrp.classList.toggle("lab-zoom-hide-viz", isVizView);

    const pinGroup = document.getElementById("vlabPinBtn")?.closest(".org-tool-group");
    if (pinGroup) pinGroup.style.display = isVizView ? "none" : "";

    const expSel = document.getElementById("vlabExportFormatSelect");
    const csvOpt = expSel?.querySelector('option[value="csv"]');
    if (csvOpt) {
      csvOpt.disabled = isVizView;
      csvOpt.hidden = isVizView;
    }
    if (expSel && isVizView) expSel.value = "png";
  }

  function syncVlabEqExpandUi() {
    const extraEl = document.getElementById("vlabEqExtra");
    const moreBtn = document.getElementById("vlabEqMoreBtn");
    const hasExtra = Boolean(extraEl && extraEl.textContent.trim());
    if (moreBtn) {
      moreBtn.style.display = hasExtra ? "inline-flex" : "none";
      moreBtn.innerHTML = vlabState.eqExpanded ? ("Less " + UI_ICONS.arrowUp) : ("More " + UI_ICONS.chevronDown);
    }
    if (extraEl) extraEl.style.display = (hasExtra && vlabState.eqExpanded) ? "block" : "none";
  }

  function setLabDynamicEq(htmlStr) {
    const btn = document.getElementById("vlabEqBtn");
    const pop = document.getElementById("vlabEqPopover");
    const priEl = document.getElementById("vlabEqPrimary");
    const extEl = document.getElementById("vlabEqExtra");
    if (!btn || !pop || !priEl || !extEl) return;

    if (!htmlStr) {
      btn.classList.remove("visible", "open");
      btn.setAttribute("aria-expanded", "false");
      pop.classList.remove("open");
      priEl.innerHTML = "";
      extEl.innerHTML = "";
      return;
    }

    btn.classList.add("visible");
    const tmp = document.createElement("div");
    tmp.innerHTML = htmlStr;
    const parts = Array.from(tmp.children);
    if (parts.length >= 2) {
      priEl.innerHTML = parts[0].innerHTML;
      extEl.innerHTML = parts.slice(1).map(function(el) { return el.innerHTML; }).join(" &nbsp;•&nbsp; ");
    } else {
      priEl.innerHTML = htmlStr;
      extEl.innerHTML = "";
    }
    syncVlabEqExpandUi();
  }
  
  function setLabChallenge(promptHtml, btnLabel, onAction) {
    const det = document.getElementById("labChallengeDetails");
    const txt = document.getElementById("labChallengeText");
    const btn = document.getElementById("labChallengeActionBtn");
    vlabState.challengeAction = onAction || null;
    if (!det) return;
    if (!promptHtml) {
      det.style.display = "none";
      det.removeAttribute("open");
      return;
    }
    det.style.display = "block";
    if (txt) txt.innerHTML = promptHtml;
    if (btn) {
      btn.style.display = btnLabel && onAction ? "inline-flex" : "none";
      btn.textContent = (btnLabel && onAction) ? "Try!" : "";
      btn.title = btnLabel || "";
      btn.setAttribute("aria-label", btnLabel || "Try challenge");
    }
  }

  function drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, minY2, maxY2, title2, col, ticks) {
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const xRight = padL + plotW;
    const nTicks = ticks || 4;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.font = "600 9.5px Inter, sans-serif";
    ctx.textAlign = "left";
    for (let i = 0; i <= nTicks; i++) {
      const v = minY2 + ((maxY2 - minY2) / nTicks) * i;
      const y = padT + plotH - (i / nTicks) * plotH;
      ctx.beginPath(); ctx.moveTo(xRight, y); ctx.lineTo(xRight + 4, y); ctx.stroke();
      ctx.fillText(Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1), xRight + 6, y + 3.5);
    }
    if (title2) {
      ctx.font = "700 10px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.translate(W - 10, padT + plotH / 2);
      ctx.rotate(Math.PI / 2);
      ctx.fillText(title2, 0, 0);
    }
    ctx.restore();
  }

  function drawLabGhostCurve(ctx, toX, toY) {
    const g = vlabState.ghost;
    if (!g || g.lab !== vlabState.active || !g.points || !g.points.length) return;
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = ptState.darkMode ? "rgba(148, 163, 184, 0.72)" : "rgba(100, 116, 139, 0.65)";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    g.points.forEach(function(pt, idx) {
      const x = toX(pt.x), y = toY(pt.y);
      if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
  }

  function drawLabHoverTooltip(ctx, W, padL, padR, padT, padB, H, info) {
    if (!info) return;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const x = Math.max(padL, Math.min(padL + plotW, info.x));
    const y = Math.max(padT, Math.min(padT + plotH, info.y));

    ctx.save();
    if (!info.noLine) {
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = ptState.darkMode ? "rgba(248, 250, 252, 0.45)" : "rgba(15, 23, 42, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = info.dotColor || "#d97706";
      ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    
    const lines = Array.isArray(info.lines) ? info.lines : [String(info.lines || "")];
    ctx.font = "600 10.5px JetBrains Mono, monospace";
    let boxW = 0;
    lines.forEach(function(ln) { boxW = Math.max(boxW, ctx.measureText(ln).width); });
    boxW += 16;
    const boxH = lines.length * 15 + 10;
    let bx = x + 10;
    if (bx + boxW > padL + plotW) bx = x - boxW - 10;
    if (bx < padL) bx = padL + 4;
    let by = Math.max(padT + 4, Math.min(padT + plotH - boxH - 4, y - boxH / 2));

    ctx.fillStyle = ptState.darkMode ? "rgba(15, 23, 42, 0.94)" : "rgba(255, 255, 255, 0.96)";
    ctx.strokeStyle = ptState.darkMode ? "#475569" : "#cbd5e1";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, boxW, boxH, 6);
    else ctx.rect(bx, by, boxW, boxH);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = ptState.darkMode ? "#f8fafc" : "#0f172a";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    lines.forEach(function(ln, idx) {
      ctx.fillText(ln, bx + 8, by + 6 + idx * 15);
    });
    ctx.restore();
  }

  function renderCuvetteGraphic(abs, dilFactor) {
    const titleEl = document.getElementById("labVisualTitle");
    const svg = document.getElementById("buretteSvg");
    const subEl = document.getElementById("buretteFlaskPh");
    if (!svg) return;
    if (titleEl) titleEl.textContent = "CUVETTE";
    const clampedA = Math.max(0, Math.min(2.5, isNaN(abs) ? 0 : abs));
    const transPct = Math.pow(10, -clampedA) * 100;
    const beamAlpha = Math.max(0.08, Math.min(1.0, transPct / 100));
    const solAlpha = Math.min(0.88, 0.16 + (clampedA / 1.8) * 0.70);
    const strokeCol = ptState.darkMode ? "#cbd5e1" : "#334155";

    if (subEl) subEl.textContent = "A = " + clampedA.toFixed(3) + (dilFactor > 1 ? " (×" + dilFactor + ")" : "");
    svg.innerHTML =
      "<defs>" +
        '<linearGradient id="cuvBeamGrad" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0%" stop-color="rgba(245,158,11,0.75)"/>' +
          '<stop offset="100%" stop-color="rgba(245,158,11,' + (beamAlpha * 0.75).toFixed(2) + ')"/>' +
        "</linearGradient>" +
      "</defs>" +
      '<line x1="6" y1="126" x2="29" y2="126" stroke="#f59e0b" stroke-width="5.5" stroke-linecap="round"/>' +
      '<polygon points="26,120 33,126 26,132" fill="#f59e0b"/>' +
      '<text x="17" y="113" text-anchor="middle" font-size="11.5" font-weight="800" fill="' + strokeCol + '">I₀</text>' +
      '<rect x="34" y="34" width="32" height="184" rx="2.5" fill="none" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
      '<rect x="36" y="72" width="28" height="144" fill="rgba(37, 99, 235, ' + solAlpha.toFixed(2) + ')"/>' +
      '<rect x="36" y="123" width="28" height="6" fill="url(#cuvBeamGrad)"/>' +
      '<line x1="40" y1="78" x2="40" y2="206" stroke="#ffffff" stroke-width="2.2" opacity="0.26" stroke-linecap="round"/>' +
      '<line x1="68" y1="126" x2="88" y2="126" stroke="rgba(245,158,11,' + beamAlpha.toFixed(2) + ')" stroke-width="5.5" stroke-linecap="round"/>' +
      '<polygon points="86,120 94,126 86,132" fill="rgba(245,158,11,' + beamAlpha.toFixed(2) + ')"/>' +
      '<text x="81" y="113" text-anchor="middle" font-size="11.5" font-weight="800" fill="' + strokeCol + '">I</text>' +
      '<text x="50" y="242" text-anchor="middle" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace" fill="' + strokeCol + '">%T = ' + transPct.toFixed(1) + "%</text>";
  }

  function renderSepFunnelGraphic(pctExt, ph) {
    const titleEl = document.getElementById("labVisualTitle");
    const svg = document.getElementById("buretteSvg");
    const subEl = document.getElementById("buretteFlaskPh");
    if (!svg) return;
    if (titleEl) titleEl.textContent = "SEP. FUNNEL";
    const orgFrac = Math.max(0, Math.min(1, pctExt / 100));
    const aqFrac = 1 - orgFrac;
    const strokeCol = ptState.darkMode ? "#cbd5e1" : "#334155";
    const lblCol = ptState.darkMode ? "#f8fafc" : "#0f172a";
    if (subEl) subEl.textContent = "pH " + ph.toFixed(1);

    const bulbPath = "M43,32 L57,32 L57,46 C73,62 85,84 82,112 C79,144 62,172 56,196 L56,242 L44,242 L44,196 C38,172 21,144 18,112 C15,84 27,62 43,46 Z";
    svg.innerHTML =
      "<defs>" +
        '<clipPath id="sepFunnelInnerClip"><path d="' + bulbPath + '"/></clipPath>' +
      "</defs>" +
      '<g clip-path="url(#sepFunnelInnerClip)">' +
        '<rect x="14" y="84" width="72" height="46" fill="rgba(22, 163, 74, ' + (0.16 + orgFrac * 0.72).toFixed(2) + ')"/>' +
        '<path d="M14,84 Q50,90 86,84 L86,80 L14,80 Z" fill="rgba(22, 163, 74, 0.25)"/>' +
        '<rect x="14" y="130" width="72" height="68" fill="rgba(37, 99, 235, ' + (0.16 + aqFrac * 0.72).toFixed(2) + ')"/>' +
        '<line x1="16" y1="130" x2="84" y2="130" stroke="rgba(255,255,255,0.65)" stroke-width="1.5"/>' +
      "</g>" +
      '<path d="M42,16 L58,16 L56,32 L44,32 Z" fill="' + strokeCol + '" opacity="0.82"/>' +
      '<circle cx="50" cy="12" r="5" fill="' + strokeCol + '"/>' +
      '<path d="' + bulbPath + '" fill="none" stroke="' + strokeCol + '" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M31,72 C24,90 25,112 31,134" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.28" stroke-linecap="round"/>' +
      '<rect x="33" y="210" width="34" height="7" rx="3" fill="#7b1113"/>' +
      '<circle cx="50" cy="213.5" r="3.2" fill="#f8fafc" opacity="0.85"/>' +
      '<text x="50" y="113" text-anchor="middle" font-size="10.5" font-weight="800" fill="' + lblCol + '">ORG ' + pctExt.toFixed(0) + "%</text>" +
      '<text x="50" y="154" text-anchor="middle" font-size="10.5" font-weight="800" fill="' + lblCol + '">AQ ' + (100 - pctExt).toFixed(0) + "%</text>";
  }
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
  
  function getBioCarbParams() {
    const mode = document.getElementById("bioCarbMode").value;
    const tempC = Math.max(15, Math.min(55, parseFloat(document.getElementById("bioCarbTempNum").value) || 30));
    const ph = Math.max(2.0, Math.min(10.0, parseFloat(document.getElementById("bioCarbPhNum").value) || 5.0));
    const showArrh = Boolean(document.getElementById("bioCarbShowArrh").checked);
    const R = 8.3144626;
    const tk = tempC + 273.15;

    function rateAt(tempValC) {
      const tKVal = tempValC + 273.15;
      if (mode === "mutarotation") {
        const ea = 71200;
        const phCat = 1 + 1.8 * Math.pow(10, (4.5 - ph) * 0.45) + 3.2 * Math.pow(10, (ph - 7.5) * 0.55);
        return 0.024 * phCat * Math.exp((-ea / R) * (1 / tKVal - 1 / 298.15));
      }
      const sub = document.getElementById("bioCarbSubstrate").value;
      const dose = Math.max(0.5, parseFloat(document.getElementById("bioCarbEnzDose").value) || 2.0);
      const ea = sub === "sucrose" ? 48500 : 54000;
      const optPh = sub === "sucrose" ? 4.8 : 6.8;
      const phFactor = Math.exp(-Math.pow((ph - optPh) / 1.85, 2));
      const baseK = (sub === "sucrose" ? 0.065 : 0.048) * (dose / 2.0) * phFactor;
      return baseK * Math.exp((-ea / R) * (1 / tKVal - 1 / 298.15));
    }

    const temps = [20, 25, 30, 35, 40];
    const pts = temps.map(function(tc) {
      const kv = rateAt(tc);
      return { tc: tc, invT: 1000 / (tc + 273.15), lnK: Math.log(kv), k: kv };
    });
    let sx = 0, sy = 0, sxy = 0, sx2 = 0;
    pts.forEach(function(p) { sx += p.invT; sy += p.lnK; sxy += p.invT * p.lnK; sx2 += p.invT * p.invT; });
    const n = pts.length;
    const slope = (n * sxy - sx * sy) / (n * sx2 - sx * sx);
    const intercept = (sy - slope * sx) / n;
    const eaExtractedKj = (-slope * 1000 * R) / 1000;
    const kCur = rateAt(tempC);

    return {
      mode: mode, tempC: tempC, tk: tk, ph: ph, showArrh: showArrh,
      kCur: kCur, tHalf: Math.LN2 / kCur, arrhPts: pts,
      slope: slope, intercept: intercept, eaKj: eaExtractedKj
    };
  }

  function renderBiomoleculesLab(ctx, W, H, textColor, gridColor) {
    const sub = vlabState.bioSub || "carbs";
    const out = document.getElementById("bioReadout");
    const linkBtn = document.getElementById("bioContextLinkerBtn");
    const conceptTitle = document.getElementById("labConceptTitle");
    const conceptText = document.getElementById("labConceptText");

    if (sub === "carbs") {
      const p = getBioCarbParams();
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const span = linkBtn.querySelector("span");
        if (span) span.textContent = p.mode === "mutarotation" ? "Open in Polarimetry" : "Open in UV-Vis Lab";
      }

      if (p.mode === "mutarotation") {
        const anomer = document.getElementById("bioMutAnomer").value;
        const conc = Math.max(0.01, parseFloat(document.getElementById("bioMutConc").value) || 0.10);
        const alpha0 = anomer === "alpha" ? 112.2 : 18.7;
        const alphaEq = 52.7;
        const obs0 = alpha0 * conc, obsEq = alphaEq * conc;
        const catBadge = p.ph < 4.5
          ? '<span class="lab-status-pill warn">Acid-Catalyzed</span>'
          : (p.ph > 7.5 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Base-Catalyzed</span>" : '<span class="lab-status-pill ok">Neutral Equilibrium (~36% α : 64% β)</span>');

        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Mutarotation</span>' + catBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">k<sub>obs</sub> &amp; t<sub>1/2</sub></div><div class="res-metric-val">' + p.kCur.toFixed(4) + ' min⁻¹</div><div class="res-metric-sub">t<sub>1/2</sub> = ' + p.tHalf.toFixed(1) + " min</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Arrhenius E<sub>a</sub></div><div class="res-metric-val">' + p.eaKj.toFixed(1) + ' kJ/mol</div><div class="res-metric-sub">α<sub>0</sub> → α<sub>eq</sub>: ' + obs0.toFixed(2) + "° → " + obsEq.toFixed(2) + "°</div></div>" +
          "</div>";

        setLabDynamicEq(
          p.showArrh
            ? "<span><strong>Arrhenius:</strong> ln k<sub>obs</sub> = ln A − (E<sub>a</sub>/R)·(1/T)</span><span class='mono'>E<sub>a</sub> = " + p.eaKj.toFixed(1) + " kJ/mol</span>"
            : "<span><strong>Anomer Eq.:</strong> α-D-Glc (+112.2°) ⇌ β-D-Glc (+18.7°)</span><span class='mono'>[α]<sub>eq</sub> = +52.7° (k<sub>obs</sub> = " + p.kCur.toFixed(4) + " min⁻¹)</span>"
        );
        conceptTitle.innerHTML = "Glucose Mutarotation &amp; Arrhenius Catalysis";
        conceptText.innerHTML =
          "Ring-chain tautomerism equilibrates α-D-glucose and β-D-glucose to +52.7° (36% α : 64% β) with k<sub>obs</sub> = k<sub>α</sub> + k<sub>β</sub>. Pin the curve at neutral pH, then raise pH above 8 or increase temperature to watch base catalysis accelerate equilibrium.";
      } else {
        const subKey = document.getElementById("bioCarbSubstrate").value;
        const a0 = subKey === "sucrose" ? 0.000 : 0.085;
        const baseBadge = subKey === "sucrose"
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " True Zero Baseline (Non-Reducing)</span>"
          : '<span class="lab-status-pill warn">Reducing-End Baseline (+0.085)</span>';

        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">DNS Baseline</span>' + baseBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Baseline A<sub>540</sub>(0)</div><div class="res-metric-val">' + a0.toFixed(3) + '</div><div class="res-metric-sub">k<sub>obs</sub> = ' + p.kCur.toFixed(4) + " min⁻¹</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Extracted E<sub>a</sub></div><div class="res-metric-val">' + p.eaKj.toFixed(1) + ' kJ/mol</div><div class="res-metric-sub">t<sub>1/2</sub> = ' + p.tHalf.toFixed(1) + " min</div></div>" +
          "</div>";

        setLabDynamicEq(
          p.showArrh
            ? "<span><strong>Arrhenius Fit:</strong> ln k<sub>obs</sub> = " + p.slope.toFixed(2) + "·(1000/T) + " + p.intercept.toFixed(2) + "</span><span class='mono'>E<sub>a</sub> = " + p.eaKj.toFixed(1) + " kJ/mol</span>"
            : "<span><strong>Hydrolysis:</strong> A<sub>540</sub>(t) = A<sub>0</sub> + (A<sub>max</sub> − A<sub>0</sub>)(1 − e<sup>−k·t</sup>)</span><span class='mono'>A<sub>0</sub> = " + a0.toFixed(3) + " • t<sub>1/2</sub> = " + p.tHalf.toFixed(1) + "m</span>"
        );
        conceptTitle.innerHTML = "DNS Reducing Sugar Assay &amp; Arrhenius E<sub>a</sub>";
        conceptText.innerHTML =
          "Sucrose links both anomeric carbons (α1↔β2), giving a zero baseline (A<sub>540</sub> = 0.000) before invertase cleavage; starch starts with a positive signal from existing free reducing ends. Toggle Arrhenius Fit to extract E<sub>a</sub> from ln k<sub>obs</sub> vs. 1/T.";
      }

      setLabChallenge(
        "Pin <strong>Sucrose + Invertase</strong>, switch to <strong>Starch + α-Amylase</strong> to compare their t=0 reducing-end baselines, then toggle <strong>Arrhenius Fit</strong> to extract E<sub>a</sub>.",
        "Load Starch + Arrhenius",
        function() {
          document.getElementById("bioCarbMode").value = "dns";
          document.getElementById("bioCarbDnsBox").style.display = "block";
          document.getElementById("bioCarbMutBox").style.display = "none";
          document.getElementById("bioCarbSubstrate").value = "starch";
          document.getElementById("bioCarbShowArrh").checked = true;
          vlabState.ghost = null;
          syncVlabPinBtn();
          renderActiveVLab();
        }
      );

      const padL = 56, padR = 24, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";

      if (p.showArrh) {
        const curInvRaw = 1000 / p.tk;
        const minX = Math.min(3.15, +(curInvRaw - 0.03).toFixed(2));
        const maxX = Math.max(3.45, +(curInvRaw + 0.03).toFixed(2));
        const ys = p.arrhPts.map(function(pt) { return pt.lnK; }).concat([Math.log(p.kCur)]);
        const minY = Math.min.apply(null, ys) - 0.5, maxY = Math.max.apply(null, ys) + 0.5;
        const toX = function(invT) { return padL + ((invT - minX) / (maxX - minX)) * plotW; };
        const toY = function(lnk) { return padT + plotH - ((lnk - minY) / (maxY - minY)) * plotH; };

        ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const yv = minY + ((maxY - minY) / 4) * i, y = toY(yv);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText(yv.toFixed(1), padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let i = 0; i <= 3; i++) {
          const xv = minX + ((maxX - minX) / 3) * i;
          const x = toX(xv);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(xv.toFixed(2), x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "1000 / T (K⁻¹)", "ln k(obs)", textColor);

        drawLabGhostCurve(ctx, toX, toY);
        vlabState.ghostCandidate = {
          lab: "biomolecules", label: "Arrhenius Fit",
          points: [{ x: minX, y: p.slope * minX + p.intercept }, { x: maxX, y: p.slope * maxX + p.intercept }]
        };

        ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.4; ctx.beginPath();
        ctx.moveTo(toX(minX), toY(p.slope * minX + p.intercept));
        ctx.lineTo(toX(maxX), toY(p.slope * maxX + p.intercept));
        ctx.stroke();

        ctx.fillStyle = "#2563eb";
        p.arrhPts.forEach(function(pt) {
          ctx.beginPath(); ctx.arc(toX(pt.invT), toY(pt.lnK), 4.5, 0, Math.PI * 2); ctx.fill();
        });
        const curInv = Math.max(minX, Math.min(maxX, 1000 / p.tk));
        ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
        ctx.beginPath(); ctx.arc(toX(curInv), toY(Math.log(p.kCur)), 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = textColor;
        ctx.fillText("Slope = −Eₐ/R  →  Eₐ = " + p.eaKj.toFixed(1) + " kJ/mol", padL + 4, 14);

        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const hInv = Math.max(minX, Math.min(maxX, minX + ((px - padL) / plotW) * (maxX - minX)));
          const hTc = 1000 / hInv - 273.15;
          const hLnK = p.slope * hInv + p.intercept;
          return {
            x: toX(hInv), y: toY(hLnK), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["T = " + hTc.toFixed(1) + " °C (1000/T=" + hInv.toFixed(2) + ")", "ln k = " + hLnK.toFixed(2) + " • k = " + Math.exp(hLnK).toFixed(4) + " min⁻¹"]
          };
        };
        return;
      }

      if (p.mode === "mutarotation") {
        const anomer = document.getElementById("bioMutAnomer").value;
        const conc = Math.max(0.01, parseFloat(document.getElementById("bioMutConc").value) || 0.10);
        const alpha0 = anomer === "alpha" ? 112.2 : 18.7;
        const alphaEq = 52.7;
        const maxT = Math.max(1, Math.min(180, p.tHalf * 5));
        const maxRot = 120 * conc;
        const toX = function(t) { return padL + (t / maxT) * plotW; };
        const toY = function(r) { return padT + plotH - (r / maxRot) * plotH; };

        ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const v = (maxRot / 4) * i, y = toY(v);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText(v.toFixed(1) + "°", padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let i = 0; i <= 4; i++) {
          const tv = (maxT / 4) * i, x = toX(tv);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(tv.toFixed(0), x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Time (min)", "Observed Rotation (°)", textColor);

        const eqY = toY(alphaEq * conc);
        ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "#d97706";
        ctx.beginPath(); ctx.moveTo(padL, eqY); ctx.lineTo(padL + plotW, eqY); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#d97706"; ctx.fillText("--- Equilibrium (+52.7° specific)", padL + 4, 14);

        drawLabGhostCurve(ctx, toX, toY);
        const mutPts = [];
        ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const t = (maxT / 60) * i;
          const rot = (alphaEq + (alpha0 - alphaEq) * Math.exp(-p.kCur * t)) * conc;
          mutPts.push({ x: t, y: rot });
          if (i === 0) ctx.moveTo(toX(t), toY(rot)); else ctx.lineTo(toX(t), toY(rot));
        }
        ctx.stroke();
        vlabState.ghostCandidate = { lab: "biomolecules", label: "Mutarotation Baseline", points: mutPts };

        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const ht = Math.max(0, Math.min(maxT, ((px - padL) / plotW) * maxT));
          const specRot = alphaEq + (alpha0 - alphaEq) * Math.exp(-p.kCur * ht);
          const obsRot = specRot * conc;
          const pctAlpha = ((specRot - 18.7) / (112.2 - 18.7)) * 100;
          return {
            x: toX(ht), y: toY(obsRot), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["t = " + ht.toFixed(1) + " min • α(obs) = " + obsRot.toFixed(2) + "°", "[α] = +" + specRot.toFixed(1) + "° (" + pctAlpha.toFixed(0) + "% α-anomer)"]
          };
        };
      } else {
        const subKey = document.getElementById("bioCarbSubstrate").value;
        const a0 = subKey === "sucrose" ? 0.000 : 0.085;
        const aMax = 1.42, maxT = 40;
        const toX = function(t) { return padL + (t / maxT) * plotW; };
        const toY = function(a) { return padT + plotH - (a / 1.6) * plotH; };

        ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const av = (1.6 / 4) * i, y = toY(av);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
          ctx.fillText(av.toFixed(1), padL - 7, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let i = 0; i <= 4; i++) {
          const tv = (maxT / 4) * i, x = toX(tv);
          ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
          ctx.fillText(String(tv), x, padT + plotH + 15);
        }
        ctx.textAlign = "left";
        drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Time (min)", "Absorbance at 540 nm (AU)", textColor);

        const y0 = toY(a0);
        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#d97706";
        ctx.beginPath(); ctx.moveTo(padL, y0); ctx.lineTo(padL + plotW, y0); ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.fillStyle = "#d97706";
        ctx.textAlign = "right";
        ctx.fillText("t=0 Baseline (" + a0.toFixed(3) + ")", padL + plotW - 6, y0 - 7);
        ctx.restore();

        drawLabGhostCurve(ctx, toX, toY);
        const dnsPts = [];
        ctx.strokeStyle = ptState.darkMode ? "#4ade80" : "#1b5e20"; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const t = (maxT / 60) * i;
          const abs = a0 + (aMax - a0) * (1 - Math.exp(-p.kCur * t));
          dnsPts.push({ x: t, y: abs });
          if (i === 0) ctx.moveTo(toX(t), toY(abs)); else ctx.lineTo(toX(t), toY(abs));
        }
        ctx.stroke();
        vlabState.ghostCandidate = { lab: "biomolecules", label: "DNS Hydrolysis", points: dnsPts };
        ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
        ctx.fillText("— A₅₄₀ (" + (subKey === "sucrose" ? "Sucrose" : "Starch") + ")", padL + 4, 14);

        vlabState.hoverSolver = function(px, py) {
          if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
          const ht = Math.max(0, Math.min(maxT, ((px - padL) / plotW) * maxT));
          const hAbs = a0 + (aMax - a0) * (1 - Math.exp(-p.kCur * ht));
          const pctHyd = (1 - Math.exp(-p.kCur * ht)) * 100;
          return {
            x: toX(ht), y: toY(hAbs), dotColor: "#1b5e20", padL: padL, padR: padR, padT: padT, padB: padB,
            lines: ["t = " + ht.toFixed(1) + " min • A₅₄₀ = " + hAbs.toFixed(3), pctHyd.toFixed(1) + "% hydrolyzed"]
          };
        };
      }
      return;
    }

    if (sub === "lipids") {
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const span = linkBtn.querySelector("span");
        if (span) span.textContent = "Fats & Oils Analysis";
      }
      const chain = parseInt(document.getElementById("bioLipChain").value, 10) || 16;
      const db = parseInt(document.getElementById("bioLipDb").value, 10) || 0;
      const chol = Math.max(0, Math.min(45, parseFloat(document.getElementById("bioLipCholNum").value) || 0));
      const tCur = parseFloat(document.getElementById("bioLipTempNum").value) || 37;

      const baseTmMap = { 12: -2.0, 14: 24.0, 16: 41.5, 18: 55.0, 20: 66.0 };
      const tm = (baseTmMap[chain] || 41.5) - (db === 1 ? 43 : (db === 2 ? 68 : 0)) - chol * 0.14;
      const dHvH = Math.max(18, (320 - db * 75) * Math.exp(-chol / 20)) * 1000;
      const R = 8.3144626, tmK = tm + 273.15;

      function fracFluid(tc) {
        const tk = tc + 273.15;
        return 1 / (1 + Math.exp((dHvH / R) * (1 / tk - 1 / tmK)));
      }
      function cpRel(tc) {
        const f = fracFluid(tc), tk = tc + 273.15;
        return (f * (1 - f) * dHvH * dHvH) / (R * tk * tk);
      }

      const fCur = fracFluid(tCur);
      const stateHtml = chol >= 32
        ? "Liquid-Ordered (L<sub>o</sub>)"
        : (fCur < 0.15 ? "Gel Phase (L<sub>β</sub>)" : (fCur > 0.85 ? "Fluid (L<sub>α</sub>)" : "Coexistence (L<sub>β</sub>/L<sub>α</sub>)"));
      const lipBadge = chol >= 32
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Buffered Fluidity (Chol.)</span>"
        : (fCur > 0.85
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Fluid Bilayer</span>"
          : (fCur < 0.15 ? '<span class="lab-status-pill warn">Rigid Gel Phase</span>' : '<span class="lab-status-pill warn">Transition Window</span>'));

      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Membrane Phase</span>' + lipBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Melting Temp. T<sub>m</sub></div><div class="res-metric-val">' + tm.toFixed(1) + ' °C</div><div class="res-metric-sub">ΔH<sub>vH</sub> = ' + (dHvH / 1000).toFixed(0) + " kJ/mol</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Phase at ' + tCur.toFixed(0) + ' °C</div><div class="res-metric-val" style="font-size:0.84rem;">' + stateHtml + '</div><div class="res-metric-sub">' + (fCur * 100).toFixed(0) + "% fluid</div></div>" +
        "</div>";

      setLabDynamicEq(
        "<span><strong>Cooperativity:</strong> f<sub>fluid</sub> = [1 + exp((ΔH<sub>vH</sub>/R)(1/T − 1/T<sub>m</sub>))]<sup>−1</sup></span>" +
        '<span class="mono">C' + chain + ":" + db + " • Chol " + chol + " mol%</span>"
      );

      setLabChallenge(
        "Pure <strong>DPPC (C16:0, 0% Chol)</strong> is a rigid gel at 37 °C (T<sub>m</sub> = 41.5 °C). Pin DPPC, then introduce <strong>1 cis-double bond</strong> or raise cholesterol to fluidize the membrane at body temperature.",
        "Load Body-Temp DPPC",
        function() {
          document.getElementById("bioLipChain").value = "16";
          document.getElementById("bioLipDb").value = "0";
          document.getElementById("bioLipChol").value = "0";
          document.getElementById("bioLipCholNum").value = "0";
          document.getElementById("bioLipTemp").value = "37";
          document.getElementById("bioLipTempNum").value = "37";
          renderActiveVLab();
        }
      );

      conceptTitle.innerHTML = "Bilayer Phase Transition (T<sub>m</sub>) &amp; Cholesterol Modulation";
      conceptText.innerHTML =
        "Longer saturated chains raise T<sub>m</sub>, <em>cis</em>-double bonds lower T<sub>m</sub>, and cholesterol broadens the shaded transition window (DSC C<sub>p</sub> peak).";

      const minT = Math.min(-40, Math.floor((tm - 25) / 10) * 10);
      const maxT = Math.max(80, Math.ceil((tm + 25) / 10) * 10);
      const padL = 56, padR = 50, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
      const toX = function(tv) { return padL + ((tv - minT) / (maxT - minT)) * plotW; };
      const toY = function(f) { return padT + plotH - f * plotH; };

      // Shade cooperative melting window (15% - 85% fluid)
      let xWinL = null, xWinR = null;
      for (let i = 0; i <= 120; i++) {
        const tv = minT + ((maxT - minT) / 120) * i, fv = fracFluid(tv);
        if (xWinL === null && fv >= 0.15) xWinL = toX(tv);
        if (fv <= 0.85) xWinR = toX(tv);
      }
      if (xWinL !== null && xWinR !== null && xWinR > xWinL) {
        ctx.fillStyle = "rgba(217, 119, 6, 0.08)";
        ctx.fillRect(xWinL, padT, xWinR - xWinL, plotH);
      }

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";
      ctx.textAlign = "right";
      for (let i = 0; i <= 4; i++) {
        const y = toY(i / 4);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
        ctx.fillText((i * 25) + "%", padL - 7, y + 3.5);
      }
      ctx.textAlign = "center";
      for (let i = 0; i <= 6; i++) {
        const tv = minT + ((maxT - minT) / 6) * i, x = toX(tv);
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(tv.toFixed(0), x, padT + plotH + 15);
      }
      ctx.textAlign = "left";
      drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Temperature (°C)", "Fluid Fraction (%)", textColor);

      const maxCp = Math.max(1e4, cpRel(tm));
      drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, 0, 1.0, "Rel. DSC Cₚ", ptState.darkMode ? "#f87171" : "#7b1113", 4);

      drawLabGhostCurve(ctx, toX, toY);

      ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const tv = minT + ((maxT - minT) / 80) * i, x = toX(tv), y = padT + plotH - (cpRel(tv) / maxCp) * (plotH * 0.85);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const fluidPts = [];
      ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2.5; ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const tv = minT + ((maxT - minT) / 80) * i, fv = fracFluid(tv);
        fluidPts.push({ x: tv, y: fv });
        if (i === 0) ctx.moveTo(toX(tv), toY(fv)); else ctx.lineTo(toX(tv), toY(fv));
      }
      ctx.stroke();
      vlabState.ghostCandidate = { lab: "biomolecules", label: "Baseline Lipid", points: fluidPts };

      const curX = toX(Math.max(minT, Math.min(maxT, tCur)));
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "#d97706";
      ctx.beginPath(); ctx.moveTo(curX, padT); ctx.lineTo(curX, padT + plotH); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20";
      ctx.beginPath(); ctx.arc(curX, toY(fCur), 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = "600 10px Inter, sans-serif";
      ctx.fillStyle = "#2563eb"; ctx.fillText("— Fluid %", padL + 4, 14);
      ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.fillText("— DSC Cₚ", padL + 74, 14);
      ctx.fillStyle = "#d97706"; ctx.fillText("Tₘ = " + tm.toFixed(1) + "°C", padL + 144, 14);

      vlabState.hoverSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
        const ht = Math.max(minT, Math.min(maxT, minT + ((px - padL) / plotW) * (maxT - minT)));
        const hf = fracFluid(ht), hcp = cpRel(ht) / maxCp;
        const phTxt = chol >= 32 ? "Lₒ" : (hf < 0.15 ? "Gel (Lᵦ)" : (hf > 0.85 ? "Fluid (Lₐ)" : "Transition"));
        return {
          x: toX(ht), y: toY(hf), dotColor: "#2563eb", padL: padL, padR: padR, padT: padT, padB: padB,
          lines: ["T = " + ht.toFixed(1) + " °C (" + phTxt + ")", "Fluid = " + (hf * 100).toFixed(1) + "% • Rel. Cₚ = " + hcp.toFixed(2)]
        };
      };
      vlabState.clickSolver = function(px, py) {
        if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return;
        const ht = Math.round(Math.max(-20, Math.min(80, minT + ((px - padL) / plotW) * (maxT - minT))));
        document.getElementById("bioLipTemp").value = String(ht);
        document.getElementById("bioLipTempNum").value = String(ht);
        renderActiveVLab();
      };
      return;
    }

    if (sub === "enzymes") {
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const span = linkBtn.querySelector("span");
        if (span) span.textContent = "Buffer Prep";
      }
      const inhType = document.getElementById("bioEnzInhType").value;
      const vmax = parseFloat(document.getElementById("bioEnzVmaxNum").value) || 100;
      const km = parseFloat(document.getElementById("bioEnzKmNum").value) || 2.0;
      const inhRatio = inhType === "none" ? 0 : (parseFloat(document.getElementById("bioEnzInhRatioNum").value) || 0);
      const nH = Math.max(1.0, Math.min(3.0, parseFloat(document.getElementById("bioEnzHill").value) || 1.0));

      let alpha = 1, alphaP = 1;
      if (inhType === "comp") alpha = 1 + inhRatio;
      else if (inhType === "uncomp") alphaP = 1 + inhRatio;
      else if (inhType === "noncomp") { alpha = 1 + inhRatio; alphaP = 1 + inhRatio; }
      else if (inhType === "mixed") { alpha = 1 + inhRatio; alphaP = 1 + 0.45 * inhRatio; }

      const vmaxApp = vmax / alphaP;
      const kmApp = km * Math.pow(alpha / alphaP, 1 / nH);
      const vel = function(s, a, ap) { return (vmax * Math.pow(s, nH)) / (ap * Math.pow(s, nH) + a * Math.pow(km, nH)); };

      const enzBadge = inhType === "none"
        ? (nH > 1.05 ? '<span class="lab-status-pill warn">Allosteric Hill (n<sub>H</sub>=' + nH.toFixed(1) + ")</span>" : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Uninhibited</span>")
        : '<span class="lab-status-pill warn">' + ({ comp: "Competitive (↑Kₘ)", uncomp: "Uncompetitive (Parallel)", noncomp: "Non-Competitive (↓Vₘₐₓ)", mixed: "Mixed Inhibition" }[inhType]) + "</span>";

      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Enzyme Mode</span>' + enzBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Apparent V<sub>max</sub></div><div class="res-metric-val">' + vmaxApp.toFixed(1) + ' µM/min</div><div class="res-metric-sub">Uninh.: ' + vmax.toFixed(1) + " µM/min</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Apparent K<sub>m</sub> (K<sub>0.5</sub>)</div><div class="res-metric-val">' + kmApp.toFixed(2) + ' mM</div><div class="res-metric-sub">α=' + alpha.toFixed(2) + ", α'=" + alphaP.toFixed(2) + "</div></div>" +
        "</div>";

      const effApp = vmaxApp / kmApp;
      const sTerm = Math.abs(nH - 1.0) > 0.05 ? ("[S]<sup>" + nH.toFixed(1) + "</sup>") : "[S]";
      const kTerm = Math.abs(nH - 1.0) > 0.05 ? ("K<sub>m</sub><sup>" + nH.toFixed(1) + "</sup>") : "K<sub>m</sub>";
      const apPrefix = Math.abs(alphaP - 1.0) > 0.01 ? (alphaP.toFixed(2) + "·") : "";
      const aPrefix = Math.abs(alpha - 1.0) > 0.01 ? (alpha.toFixed(2) + "·") : "";
      setLabDynamicEq(
        "<span><strong>Rate Law:</strong> v<sub>0</sub> = V<sub>max</sub>" + sTerm + " / (" + apPrefix + sTerm + " + " + aPrefix + kTerm + ")</span>" +
        '<span class="mono">V<sub>max</sub>/K<sub>m</sub> = ' + effApp.toFixed(1) + " min⁻¹</span>"
      );
      
      setLabChallenge(
        "Pin <strong>Competitive</strong> ([I]/K<sub>i</sub> = 2.0), then switch to <strong>Uncompetitive</strong> to see Lineweaver–Burk shift from y-axis intersection to parallel lines.",
        "Load Competitive [I]/Kᵢ = 2",
        function() {
          document.getElementById("bioEnzInhType").value = "comp";
          document.getElementById("bioEnzInhRatio").value = "2.0";
          document.getElementById("bioEnzInhRatioNum").value = "2.0";
          document.getElementById("bioEnzHill").value = "1.0";
          renderActiveVLab();
        }
      );

      conceptTitle.innerHTML = "Michaelis–Menten &amp; Lineweaver–Burk Inhibition";
      conceptText.innerHTML =
        "Dashed gray curves show the uninhibited baseline. Hover either the hyperbolic Michaelis–Menten plot or the Lineweaver–Burk double-reciprocal plot to inspect velocity and intercept shifts.";

      const maxS = Math.max(10, km * 5);
      const isNarrow = W < 460;
      const enzPts = [];
      for (let i = 0; i <= 50; i++) {
        const s = (maxS / 50) * i;
        enzPts.push({ x: s, y: vel(s, alpha, alphaP) });
      }
      vlabState.ghostCandidate = { lab: "biomolecules", label: "Baseline v₀", points: enzPts };

      const drawMM = function(L1, topY, plotW, plotH) {
        const toX1 = function(s) { return L1 + (s / maxS) * plotW; };
        const toY1 = function(v) { return topY + plotH - (v / (vmax * 1.1)) * plotH; };
        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10px Inter, sans-serif";
        ctx.fillText("Michaelis–Menten (v₀ vs [S])", L1, topY - 10);
        ctx.font = "600 10px Inter, sans-serif"; ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const y = topY + (plotH / 4) * i;
          ctx.beginPath(); ctx.moveTo(L1, y); ctx.lineTo(L1 + plotW, y); ctx.stroke();
          ctx.fillText(((vmax * 1.1) * (1 - i / 4)).toFixed(0), L1 - 6, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let i = 0; i <= 4; i++) {
          const sv = (maxS / 4) * i, x = toX1(sv);
          ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x, topY + plotH); ctx.stroke();
          ctx.fillText(sv.toFixed(0), x, topY + plotH + 14);
        }
        ctx.textAlign = "left";
        drawLabGhostCurve(ctx, toX1, toY1);
        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.8; ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const s = (maxS / 50) * i;
          if (i === 0) ctx.moveTo(toX1(s), toY1(vel(s, 1, 1))); else ctx.lineTo(toX1(s), toY1(vel(s, 1, 1)));
        }
        ctx.stroke(); ctx.restore();
        ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.4; ctx.beginPath();
        enzPts.forEach(function(pt, idx) {
          if (idx === 0) ctx.moveTo(toX1(pt.x), toY1(pt.y)); else ctx.lineTo(toX1(pt.x), toY1(pt.y));
        });
        ctx.stroke();
        // Mark KmApp at VmaxApp/2
        if (kmApp <= maxS) {
          ctx.fillStyle = "#d97706";
          ctx.beginPath(); ctx.arc(toX1(kmApp), toY1(vmaxApp / 2), 4.5, 0, Math.PI * 2); ctx.fill();
        }
      };

      const drawLBPanel = function(L2, topY, plotW, plotH) {
        ctx.fillStyle = textColor; ctx.font = "700 10px Inter, sans-serif";
        ctx.fillText(nH > 1.05 ? "Hill Double-Reciprocal" : "Lineweaver–Burk (1/v₀ vs 1/[S])", L2, topY - 10);
        const isHill = Math.abs(nH - 1.0) > 0.05;
        const minInvS = isHill ? 0 : -1 / km, maxInvS = 2 / km;
        const maxInvV = (alphaP / vmax) + (alpha * Math.pow(km, nH) / vmax) * Math.pow(maxInvS, nH);
        const toX2 = function(invS) { return L2 + ((invS - minInvS) / (maxInvS - minInvS)) * plotW; };
        const toY2 = function(invV) { return topY + plotH - (invV / (maxInvV * 1.05)) * plotH; };
        const zeroX = toX2(0);
        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 9.5px Inter, sans-serif";
        ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
          const ivVal = (maxInvV * 1.05) * (1 - i / 4);
          const y = topY + (plotH / 4) * i;
          ctx.beginPath(); ctx.moveTo(L2, y); ctx.lineTo(L2 + plotW, y); ctx.stroke();
          ctx.fillText(ivVal.toFixed(3), L2 - 5, y + 3.5);
        }
        ctx.textAlign = "center";
        for (let i = 0; i <= 3; i++) {
          const isVal = minInvS + ((maxInvS - minInvS) / 3) * i;
          const x = toX2(isVal);
          ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x, topY + plotH); ctx.stroke();
          ctx.fillText(isVal.toFixed(2), x, topY + plotH + 14);
        }
        ctx.textAlign = "left";
        ctx.strokeStyle = textColor; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(zeroX, topY); ctx.lineTo(zeroX, topY + plotH); ctx.stroke();
        function drawLB(a, ap, col, dashed) {
          ctx.save(); if (dashed) ctx.setLineDash([4, 3]);
          ctx.strokeStyle = col; ctx.lineWidth = dashed ? 1.8 : 2.4; ctx.beginPath();
          let started = false;
          for (let i = 0; i <= 40; i++) {
            const invS = minInvS + ((maxInvS - minInvS) / 40) * i;
            if (isHill && invS <= 0.001) continue;
            const invV = invS >= 0
              ? (ap / vmax) + (a * Math.pow(km, nH) / vmax) * Math.pow(invS, nH)
              : (ap / vmax) + (a * km / vmax) * invS;
            if (invV < 0 || invV > maxInvV * 1.05) continue;
            if (!started) { ctx.moveTo(toX2(invS), toY2(invV)); started = true; } else ctx.lineTo(toX2(invS), toY2(invV));
          }
          ctx.stroke(); ctx.restore();
        }
        drawLB(1, 1, "#94a3b8", true);
        drawLB(alpha, alphaP, "#2563eb", false);
        // Intercept markers (y-int: 1/VmaxApp, x-int: -1/KmApp)
        ctx.fillStyle = "#2563eb";
        ctx.beginPath(); ctx.arc(zeroX, toY2(alphaP / vmax), 4, 0, Math.PI * 2); ctx.fill();
        if (!isHill && -1 / kmApp >= minInvS) {
          ctx.fillStyle = "#d97706";
          ctx.beginPath(); ctx.arc(toX2(-1 / kmApp), toY2(0), 4, 0, Math.PI * 2); ctx.fill();
        }
        return { minInvS: minInvS, maxInvS: maxInvS, maxInvV: maxInvV, toX2: toX2, toY2: toY2 };
      };

      if (isNarrow) {
        const h1 = (H - 96) / 2;
        drawMM(50, 26, W - 68, h1);
        const lbMeta = drawLBPanel(50, 26 + h1 + 44, W - 68, h1);
        drawLabAxesTitles(ctx, W, H, 50, 18, 26, 22, "Substrate [S] (mM)  |  1/[S] (mM⁻¹)", "v₀ (µM/min)", textColor);
        vlabState.hoverSolver = function(px, py) {
          if (px < 50 || px > W - 18) return null;
          if (py >= 26 && py <= 26 + h1) {
            const hs = Math.max(0, Math.min(maxS, ((px - 50) / (W - 68)) * maxS));
            const hv = vel(hs, alpha, alphaP);
            return { x: 50 + (hs / maxS) * (W - 68), y: 26 + h1 - (hv / (vmax * 1.1)) * h1, dotColor: "#7b1113", padL: 50, padR: 18, padT: 26, padB: H - (26 + h1), lines: ["[S] = " + hs.toFixed(2) + " mM", "v₀ = " + hv.toFixed(1) + " µM/min (uninh. " + vel(hs, 1, 1).toFixed(1) + ")"] };
          }
          const top2 = 26 + h1 + 44;
          if (py >= top2 && py <= top2 + h1) {
            const hInvS = lbMeta.minInvS + ((px - 50) / (W - 68)) * (lbMeta.maxInvS - lbMeta.minInvS);
            const hInvV = hInvS >= 0 ? (alphaP / vmax) + (alpha * Math.pow(km, nH) / vmax) * Math.pow(hInvS, nH) : (alphaP / vmax) + (alpha * km / vmax) * hInvS;
            return { x: px, y: Math.max(top2, Math.min(top2 + h1, lbMeta.toY2(hInvV))), dotColor: "#2563eb", padL: 50, padR: 18, padT: top2, padB: H - (top2 + h1), lines: ["1/[S] = " + hInvS.toFixed(2) + " mM⁻¹", "1/v₀ = " + hInvV.toFixed(4)] };
          }
          return null;
        };
      } else {
        const L1 = 54, gap = 44, halfW = (W - L1 - gap - 20) / 2, topY = 28, padB = 40, plotH = H - topY - padB;
        const L2 = L1 + halfW + gap;
        drawMM(L1, topY, halfW, plotH);
        const lbMeta = drawLBPanel(L2, topY, halfW, plotH);
        drawLabAxesTitles(ctx, W, H, L1, W - L1 - halfW, topY, padB, "[S] (mM)", "Rate v₀ (µM/min)", textColor);
        drawLabAxesTitles(ctx, W, H, L2, 20, topY, padB, "1 / [S] (mM⁻¹)", "", textColor);

        vlabState.hoverSolver = function(px, py) {
          if (py < topY || py > topY + plotH) return null;
          if (px >= L1 && px <= L1 + halfW) {
            const hs = Math.max(0, Math.min(maxS, ((px - L1) / halfW) * maxS));
            const hv = vel(hs, alpha, alphaP), hu = vel(hs, 1, 1);
            const pctInh = hu > 0 ? Math.max(0, (1 - hv / hu) * 100) : 0;
            return {
              x: L1 + (hs / maxS) * halfW, y: topY + plotH - (hv / (vmax * 1.1)) * plotH,
              dotColor: "#7b1113", padL: L1, padR: W - L1 - halfW, padT: topY, padB: padB,
              lines: ["[S] = " + hs.toFixed(2) + " mM • v₀ = " + hv.toFixed(1) + " µM/min", "Uninhibited = " + hu.toFixed(1) + (inhType !== "none" ? " (" + pctInh.toFixed(0) + "% inh.)" : "")]
            };
          }
          if (px >= L2 && px <= L2 + halfW) {
            const hInvS = lbMeta.minInvS + ((px - L2) / halfW) * (lbMeta.maxInvS - lbMeta.minInvS);
            const hInvV = hInvS >= 0 ? (alphaP / vmax) + (alpha * Math.pow(km, nH) / vmax) * Math.pow(hInvS, nH) : (alphaP / vmax) + (alpha * km / vmax) * hInvS;
            return {
              x: px, y: Math.max(topY, Math.min(topY + plotH, lbMeta.toY2(hInvV))),
              dotColor: "#2563eb", padL: L2, padR: 20, padT: topY, padB: padB,
              lines: ["1/[S] = " + hInvS.toFixed(2) + " mM⁻¹", "1/v₀ = " + hInvV.toFixed(4) + " min/µM"]
            };
          }
          return null;
        };
      }
      return;
    }

    // Sub-Lab 4: Nucleic Acids (DNA Melting Curve & Purity)
    if (linkBtn) {
      linkBtn.style.display = "inline-flex";
      const span = linkBtn.querySelector("span");
      if (span) span.textContent = "Convert / Dilute DNA";
    }
    const gc = Math.max(20, Math.min(80, parseFloat(document.getElementById("bioNaGcNum").value) || 52));
    const saltMm = Math.max(10, parseFloat(document.getElementById("bioNaSalt").value) || 150);
    const bp = Math.max(12, parseFloat(document.getElementById("bioNaLen").value) || 40);
    const form = Math.max(0, Math.min(50, parseFloat(document.getElementById("bioNaForm").value) || 0));
    const a260 = Math.max(0.01, parseFloat(document.getElementById("bioNaA260").value) || 1.20);
    const a280 = Math.max(0.01, parseFloat(document.getElementById("bioNaA280").value) || 0.65);
    const showDeriv = Boolean(document.getElementById("bioNaShowDeriv").checked);

    const tm = 81.5 + 16.6 * Math.log10(saltMm / 1000) + 0.41 * gc - 500 / bp - 0.63 * form;
    const tmK = tm + 273.15;
    const dH = (7.5 + 0.025 * gc) * Math.min(bp, 45) * 1000;
    const dG37 = (dH / 1000) * (1 - 310.15 / tmK);
    const ratio260280 = a260 / a280;
    const dnaConc = a260 * 50;
    const purityTag = ratio260280 < 1.7 ? "Protein contam." : (ratio260280 > 2.0 ? "RNA-rich" : "Pure dsDNA");
    const naBadge = ratio260280 >= 1.75 && ratio260280 <= 2.0
      ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Pure dsDNA (A₂₆₀/A₂₈₀)</span>"
      : '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " " + purityTag + "</span>";

    function thetaAt(tc) {
      const tk = tc + 273.15;
      return 1 / (1 + Math.exp((dH / 8.3144626) * (1 / tk - 1 / tmK)));
    }

    out.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Sample Purity</span>' + naBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">Melting Temp. T<sub>m</sub></div><div class="res-metric-val">' + tm.toFixed(1) + ' °C</div><div class="res-metric-sub">ΔG°<sub>37</sub> = ' + dG37.toFixed(1) + " kJ/mol</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">[dsDNA] &amp; A<sub>260</sub>/A<sub>280</sub></div><div class="res-metric-val">' + dnaConc.toFixed(0) + ' µg/mL</div><div class="res-metric-sub">' + ratio260280.toFixed(2) + " (" + purityTag + ")</div></div>" +
      "</div>";

    setLabDynamicEq(
      "<span><strong>T<sub>m</sub> =</strong> 81.5 + 16.6·log<sub>10</sub>[Na<sup>+</sup>] + 0.41(%GC) − 500/N − 0.63(%Form)</span>" +
      '<span class="mono">T<sub>m</sub> = ' + tm.toFixed(1) + " °C • [dsDNA] = " + dnaConc.toFixed(0) + " µg/mL</span>"
    );

    setLabChallenge(
      "Pin a <strong>52% GC</strong> duplex in <strong>150 mM Na⁺</strong>, then add <strong>30% Formamide</strong> (or lower [Na⁺] to 15 mM) to observe how destabilizing cosolvents shift T<sub>m</sub>.",
      "Load 30% Formamide Shift",
      function() {
        document.getElementById("bioNaForm").value = "30";
        renderActiveVLab();
      }
    );

    conceptTitle.innerHTML = "DNA UV Hyperchromic Shift &amp; T<sub>m</sub> Thermodynamics";
    conceptText.innerHTML =
      "Denaturing dsDNA unstacks bases (~38% A<sub>260</sub> hyperchromicity); higher %GC and [Na⁺] stabilize the duplex while formamide lowers T<sub>m</sub>.";

    const minT = Math.min(20, Math.floor((tm - 20) / 10) * 10);
    const maxT = Math.max(105, Math.ceil((tm + 15) / 10) * 10);
    const padL = 56, padR = showDeriv ? 50 : 22, padT = 30, padB = 40, plotW = W - padL - padR, plotH = H - padT - padB;
    const toX = function(tv) { return padL + ((tv - minT) / (maxT - minT)) * plotW; };
    const toY = function(relA) { return padT + plotH - ((relA - 1.0) / 0.4) * plotH; };

    // Shaded cooperative melt window (Tm +- 4 C)
    ctx.fillStyle = "rgba(217, 119, 6, 0.08)";
    const mxL = Math.max(padL, toX(tm - 4)), mxR = Math.min(padL + plotW, toX(tm + 4));
    if (mxR > mxL) ctx.fillRect(mxL, padT, mxR - mxL, plotH);

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const y = padT + plotH - (i / 4) * plotH;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
      ctx.fillText((1.0 + 0.1 * i).toFixed(1), padL - 7, y + 3.5);
    }
    ctx.textAlign = "center";
    for (let i = 0; i <= 4; i++) {
      const tv = minT + ((maxT - minT) / 4) * i, x = toX(tv);
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillText(tv.toFixed(0), x, padT + plotH + 15);
    }
    ctx.textAlign = "left";
    drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, "Temperature (°C)", "Relative Absorbance (A₂₆₀)", textColor);

    let maxD = 1e-4;
    if (showDeriv) {
      const dPts = [];
      for (let i = 0; i <= 80; i++) {
        const tv = minT + ((maxT - minT) / 80) * i;
        const d = (0.38 * (thetaAt(tv + 0.4) - thetaAt(tv - 0.4))) / 0.8;
        dPts.push({ t: tv, d: d });
        if (d > maxD) maxD = d;
      }
      ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2.0; ctx.beginPath();
      dPts.forEach(function(pt, idx) {
        const x = toX(pt.t), y = padT + plotH - (pt.d / maxD) * (plotH * 0.82);
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, 0, maxD / 0.82, "dA₂₆₀/dT", "#2563eb", 4);
    }

    drawLabGhostCurve(ctx, toX, toY);
    const dnaPts = [];
    ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 2.6; ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const tv = minT + ((maxT - minT) / 80) * i, relA = 1.0 + 0.38 * thetaAt(tv);
      dnaPts.push({ x: tv, y: relA });
      if (i === 0) ctx.moveTo(toX(tv), toY(relA)); else ctx.lineTo(toX(tv), toY(relA));
    }
    ctx.stroke();
    vlabState.ghostCandidate = { lab: "biomolecules", label: "Baseline Melt", points: dnaPts };

    const tmX = toX(Math.max(minT, Math.min(maxT, tm)));
    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "#d97706";
    ctx.beginPath(); ctx.moveTo(tmX, padT); ctx.lineTo(tmX, padT + plotH); ctx.stroke();
    ctx.restore();
    ctx.font = "600 10px Inter, sans-serif";
    ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.fillText("— Rel. A₂₆₀", padL + 4, 14);
    if (showDeriv) { ctx.fillStyle = "#2563eb"; ctx.fillText("— dA₂₆₀/dT", padL + 74, 14); }
    ctx.fillStyle = "#d97706"; ctx.fillText("Tₘ = " + tm.toFixed(1) + "°C", padL + (showDeriv ? 148 : 74), 14);

    vlabState.hoverSolver = function(px, py) {
      if (px < padL || px > padL + plotW || py < padT || py > padT + plotH) return null;
      const ht = Math.max(minT, Math.min(maxT, minT + ((px - padL) / plotW) * (maxT - minT)));
      const th = thetaAt(ht), relA = 1.0 + 0.38 * th;
      const dVal = (0.38 * (thetaAt(ht + 0.4) - thetaAt(ht - 0.4))) / 0.8;
      return {
        x: toX(ht), y: toY(relA), dotColor: "#7b1113", padL: padL, padR: padR, padT: padT, padB: padB,
        lines: ["T = " + ht.toFixed(1) + " °C • Rel. A₂₆₀ = " + relA.toFixed(3), (th * 100).toFixed(1) + "% melted" + (showDeriv ? " • dA/dT=" + dVal.toFixed(3) : "")]
      };
    };
  }
  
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
        '<div class="res-metric"><div class="res-metric-label">Soil pH</div><div class="res-metric-val">' + soilPH.toFixed(2) + '</div><div class="res-metric-sub">' + baseSat + "% Base Sat.</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Lime Req. (pH ' + targetPH.toFixed(1) + ')</div><div class="res-metric-val">' + reqLime.toFixed(2) + ' t/ha</div><div class="res-metric-sub">' + fertRec + "</div></div>" +
      "</div>";

    setLabDynamicEq(
      "<span><strong>Neutralization:</strong> 2 Soil–H<sup>+</sup> + CaCO<sub>3</sub> → Soil–Ca<sup>2+</sup> + H<sub>2</sub>O + CO<sub>2</sub>↑</span>" +
      '<span class="mono">CEC = ' + cec + " cmol(+)/kg • Req: " + reqLime.toFixed(2) + " t/ha</span>"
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
    ctx.font = "600 9.5px Inter, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("Optimal pH (±0.3)", padL + plotW - 6, toY(Math.min(maxY, targetPH + 0.3)) + 12);
    ctx.restore();

    ctx.strokeStyle = gridColor;
    ctx.fillStyle = textColor;
    ctx.font = "600 10.5px Inter, sans-serif";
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

    ctx.font = "600 10px Inter, sans-serif";
    ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20"; ctx.fillText("— Soil pH (CEC " + cec + ")", padL + 4, 14);
    ctx.fillStyle = "#d97706"; ctx.fillText("--- Target pH " + targetPH.toFixed(1), padL + 126, 14);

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
            '<div class="res-metric"><div class="res-metric-label">Critical Min. DO</div><div class="res-metric-val">' + d.minDo.toFixed(2) + ' mg/L</div><div class="res-metric-sub">x<sub>c</sub> = ' + d.critKm.toFixed(1) + " km • D<sub>c</sub> = " + critDeficit.toFixed(2) + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">DO<sub>sat</sub> &amp; Eff. BOD</div><div class="res-metric-val">' + d.doSat.toFixed(2) + ' mg/L</div><div class="res-metric-sub">L<sub>0</sub> = ' + d.l0.toFixed(1) + " mg/L</div></div>" +
          "</div>";

        setLabDynamicEq(
          "<span><strong>Streeter–Phelps:</strong> D(t) = [k<sub>1</sub>L<sub>0</sub>/(k<sub>2</sub>−k<sub>1</sub>)](e<sup>−k₁t</sup> − e<sup>−k₂t</sup>) + D<sub>0</sub>e<sup>−k₂t</sup></span>" +
          '<span class="mono">k₁=' + d.k1.toFixed(2) + " d⁻¹ • k₂=" + d.k2.toFixed(2) + " d⁻¹</span>"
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

        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";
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

        ctx.font = "600 10px Inter, sans-serif";
        ctx.fillStyle = "#2563eb"; ctx.fillText("— DO", padL + 4, 14);
        ctx.fillStyle = "#d97706"; ctx.fillText("--- BOD", padL + 48, 14);
        ctx.fillStyle = "#16a34a"; ctx.fillText("··· DO(sat)", padL + 102, 14);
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
            '<div class="res-metric"><div class="res-metric-label">Post-Precip. / Final</div><div class="res-metric-val">' + (ce < 0.01 ? formatLabNumberHtml(ce, 2) : ce.toFixed(3)) + ' mg/L</div><div class="res-metric-sub">Precip: ' + (afterPrecip < 0.01 ? formatLabNumberHtml(afterPrecip, 2) : afterPrecip.toFixed(2)) + " mg/L</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">MCL / Carbon q<sub>e</sub></div><div class="res-metric-val">' + meta.mcl + ' mg/L</div><div class="res-metric-sub">q<sub>e</sub> = ' + qe.toFixed(2) + " mg/g</div></div>" +
          "</div>";

        setLabDynamicEq(
          "<span><strong>Two-Stage:</strong> M<sup>2+</sup> + 2 OH<sup>−</sup> ⇌ M(OH)<sub>2</sub>(s)  |  q<sub>e</sub> = q<sub>max</sub>K<sub>L</sub>C<sub>e</sub> / (1 + K<sub>L</sub>C<sub>e</sub>)</span>" +
          '<span class="mono">C<sub>e</sub> = ' + (ce < 0.01 ? formatLabNumberHtml(ce, 2) : ce.toFixed(3)) + " mg/L</span>"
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
        ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";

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
        ctx.font = "600 10px Inter, sans-serif";
        ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.fillText("— Precip.", padL + 4, 14);
        ctx.fillStyle = "#2563eb"; ctx.fillText("● +Carbon", padL + 66, 14);
        ctx.fillStyle = "#16a34a"; ctx.fillText("--- MCL (" + meta.mcl + ")", padL + 132, 14);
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
          '<div class="res-metric"><div class="res-metric-label">Buffered Lake pH</div><div class="res-metric-val">' + curPh.toFixed(2) + '</div><div class="res-metric-sub">Cap: ' + capMeq.toFixed(2) + " meq/L</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Granite Baseline</div><div class="res-metric-val">' + unbufPh.toFixed(2) + '</div><div class="res-metric-sub">Total Alk: ' + alkMg + " mg/L</div></div>" +
        "</div>";

      setLabDynamicEq(
        "<span><strong>Neutralization:</strong> HCO<sub>3</sub><sup>−</sup> + H<sup>+</sup> → H<sub>2</sub>CO<sub>3</sub> → H<sub>2</sub>O + CO<sub>2</sub>↑</span>" +
        '<span class="mono">Remaining Cap: ' + Math.max(0, capMeq - loadMeq).toFixed(2) + " meq/L</span>"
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

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";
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
      ctx.font = "600 10px Inter, sans-serif";
      ctx.fillStyle = "#2563eb"; ctx.fillText("— Buffered", padL + 4, 14);
      ctx.fillStyle = "#94a3b8"; ctx.fillText("--- Granite (Unbuf.)", padL + 78, 14);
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
          '<div class="res-metric"><div class="res-metric-label">Surface Ocean pH</div><div class="res-metric-val">' + st.ph.toFixed(3) + '</div><div class="res-metric-sub">[CO<sub>3</sub><sup>2−</sup>] = ' + st.co3.toFixed(0) + " µmol/kg</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Aragonite Ω<sub>arag</sub></div><div class="res-metric-val">' + st.omega.toFixed(2) + '</div><div class="res-metric-sub">CO₂*: ' + ((st.co2Aq / dic) * 100).toFixed(1) + "% • CO₃²⁻: " + ((st.co3 / dic) * 100).toFixed(1) + "%</div></div>" +
        "</div>";

      setLabDynamicEq(
        "<span><strong>Le Chatelier:</strong> CO<sub>2</sub>(aq) + H<sub>2</sub>O + CO<sub>3</sub><sup>2−</sup> ⇌ 2 HCO<sub>3</sub><sup>−</sup></span>" +
        '<span class="mono">HCO₃⁻ ' + ((st.hco3 / dic) * 100).toFixed(1) + "% • CO₃²⁻ " + ((st.co3 / dic) * 100).toFixed(1) + "%</span>"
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
      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";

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
        ctx.font = "600 10px Inter, sans-serif";
        ctx.fillStyle = "#d97706"; ctx.fillText("— CO₂*", padL + 4, 14);
        ctx.fillStyle = "#2563eb"; ctx.fillText("— HCO₃⁻", padL + 54, 14);
        ctx.fillStyle = "#16a34a"; ctx.fillText("— CO₃²⁻", padL + 114, 14);
        ctx.fillStyle = "#dc2626"; ctx.fillText("Current pH", padL + 172, 14);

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
      ctx.font = "600 10px Inter, sans-serif";
      ctx.fillStyle = "#2563eb"; ctx.fillText("— Ω(arag)", padL + 4, 14);
      ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.fillText("--- Surface pH", padL + 74, 14);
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
          '<div class="res-metric"><div class="res-metric-label">Mobile / Leachable</div><div class="res-metric-val">' + mobPct.toFixed(1) + '%</div><div class="res-metric-sub">Sorbed: ' + (100 - mobPct).toFixed(1) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">After ' + yrs + ' yr Phyto.</div><div class="res-metric-val">' + remPhyto.toFixed(1) + '% left</div><div class="res-metric-sub">Extracted: ' + (100 - remPhyto).toFixed(1) + "%</div></div>" +
        "</div>";

      const soilEq = (metal === "Cr" || metal === "As")
        ? "Oxide–OH<sub>2</sub><sup>+</sup> + Oxyanion ⇌ Surface Complex (Desorbs at high pH)"
        : "Soil–CEC<sup>−</sup> + M<sup>2+</sup> ⇌ Soil–M (Immobilized at high pH / SOM)";
      setLabDynamicEq(
        "<span><strong>Sorption:</strong> " + soilEq + "</span>" +
        '<span class="mono">k<sub>phyto</sub> = ' + kPhyto.toFixed(2) + " yr⁻¹</span>"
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
      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";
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
      ctx.font = "600 10px Inter, sans-serif";
      ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.fillText("— Mobile %", padL + 4, 14);
      ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20"; ctx.fillText("--- Remaining (" + yrs + "y)", padL + 84, 14);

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
        '<div class="res-metric"><div class="res-metric-label">Peak Afternoon O<sub>3</sub></div><div class="res-metric-val">' + sm.peakO3.toFixed(0) + ' ppb</div><div class="res-metric-sub">Peak ~' + Math.floor(sm.peakHr) + ":00" + (sm.isWeekend ? " • Weekend" : "") + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">VOC / NO<sub>x</sub> Ratio</div><div class="res-metric-val">' + sm.ratio.toFixed(1) + '</div><div class="res-metric-sub">Eff. NO<sub>x</sub> = ' + sm.noxEff.toFixed(0) + " ppb/d</div></div>" +
      "</div>";

    setLabDynamicEq(
      "<span><strong>Leighton + VOC:</strong> NO<sub>2</sub> + hν → NO + O  |  O + O<sub>2</sub> → O<sub>3</sub>  |  RO<sub>2</sub>• + NO → NO<sub>2</sub></span>" +
      '<span class="mono">' + sm.regime + " (Ratio " + sm.ratio.toFixed(1) + ")</span>"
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

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";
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

    ctx.font = "600 10px Inter, sans-serif";
    ctx.fillStyle = "#94a3b8"; ctx.fillText("— NO", padL + 4, 14);
    ctx.fillStyle = "#2563eb"; ctx.fillText("— NO₂", padL + 46, 14);
    ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.fillText("— O₃", padL + 94, 14);
    ctx.fillStyle = "#d97706"; ctx.fillText("--- 70 ppb", padL + 138, 14);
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
    const cd = computeChromData();
    const isGrad = cd.isGrad, platesN = cd.platesN, computed = cd.computed, sortedByTr = cd.sortedByTr, rs = cd.rs;
    const flow = cd.flow, t0 = cd.t0;
    const drawnMissing = document.getElementById("chromAnalyteC")?.value === "drawn" && !molState.atoms.length;

    const sepBadge = rs >= 1.5
      ? '<span class="lab-status-pill ok">Baseline Resolved (R<sub>s</sub> ≥ 1.5) ✓</span>'
      : (rs >= 1.0
        ? '<span class="lab-status-pill warn">Partial Overlap ⚠</span>'
        : '<span class="lab-status-pill bad">Inconclusive / Co-Eluting (R<sub>s</sub> &lt; 1.0) ✕</span>');
    const flowStatus = flow >= 0.8 && flow <= 1.6 ? "Optimal Van Deemter u ✓" : (flow < 0.8 ? "Longitudinal Diffusion (Slow)" : "Mass-Transfer Broadening (Fast)");

    document.getElementById("chromReadout").innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
        '<span class="res-metric-label" style="margin:0;">Resolution (' + (isGrad ? "Gradient" : "Isocratic") + ")</span>" + sepBadge +
      "</div>" +
      '<div class="res-grid">' +
        '<div class="res-metric"><div class="res-metric-label">TLC R<sub>f</sub> (' + (isGrad ? cd.gradStart + "%" : cd.solvPol + "%") + ')</div><div class="res-metric-val">' +
          computed.map(function(c) { return c.rf.toFixed(2); }).join(" / ") + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Plates (N) / Min Res. (R<sub>s</sub>)</div><div class="res-metric-val">' +
          platesN.toLocaleString() + " / " + rs.toFixed(2) + '</div><div class="res-metric-sub">' + flowStatus + "</div></div>" +
      "</div>" +
      '<div class="res-note">Retention (t<sub>r</sub>): ' +
      computed.map(function(c) {
        return '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + c.color + ';margin-right:3px;"></span><strong>' + c.slot + " (" + c.name + ")</strong> " + c.tr.toFixed(2) + "m";
      }).join(" &nbsp;•&nbsp; ") +
      (rs < 1.0 ? '<br><span style="color:#d97706;">Co-eluting pair: adjust polarity, lengthen column, switch phase, or use Gradient/specialized media.</span>' : "") +
      (drawnMissing ? '<br><span style="color:#d97706;">Draw a molecule in Structure Builder to plot Analyte ★.</span>' : "") + "</div>";

    setLabDynamicEq(
      "<span><strong>" + (isGrad ? "Gradient Column:" : "Van Deemter:") + "</strong> N = " + platesN.toLocaleString() + " • t<sub>0</sub> = " + t0.toFixed(2) + " min" + (isGrad ? (" • Ramp " + cd.gradStart + "%→" + cd.gradEnd + "%") : "") + "</span>" +
      '<span class="mono">R<sub>s,min</sub> = ' + rs.toFixed(2) + "</span>"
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

      ctx.font = "700 9.5px Inter, sans-serif"; ctx.fillStyle = textColor;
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

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10px Inter, sans-serif";
      ctx.fillText(isGrad ? "GRADIENT ELUTION" : "ELUTION CHROMATOGRAM", padL, padT - 8);

      ctx.textAlign = "center"; ctx.font = "600 10px Inter, sans-serif";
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

    ctx.font = "700 9.5px Inter, sans-serif"; ctx.fillStyle = textColor;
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

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText(isGrad ? "COLUMN GRADIENT CHROMATOGRAM" : "ELUTION CHROMATOGRAM", padL, tlcY - 7);

    ctx.textAlign = "center"; ctx.font = "600 10.5px Inter, sans-serif";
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
        '<div class="res-metric"><div class="res-metric-label">Effective Rate k(T)</div><div class="res-metric-val">' + formatLabNumberHtml(kEff, 3) + '</div><div class="res-metric-sub">r₀ = ' + formatLabNumberHtml(rateAt(a0), 3) + " M/s</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Half-Life (t<sub>1/2</sub>)</div><div class="res-metric-val">' + halfLife.toFixed(2) + ' s</div><div class="res-metric-sub">E<sub>a</sub> = ' + (ea / 1000) + " kJ/mol • " + temp + " K</div></div>" +
      "</div>";

    const eqStr = order === 0
      ? "[A]<sub>t</sub> = [A]<sub>0</sub> − kt"
      : (order === 1 ? "[A]<sub>t</sub> = [A]<sub>0</sub>·e<sup>−kt</sup>" : "1/[A]<sub>t</sub> = 1/[A]<sub>0</sub> + kt");
    setLabDynamicEq(
      "<span><strong>Integrated Law (" + order + "°):</strong> " + eqStr + "</span>" +
      '<span class="mono">k(' + temp + "K) = " + formatLabNumberHtml(kEff, 3) + " • 2nd t₁/₂ = " + (tHalf2 - halfLife).toFixed(1) + " s</span>"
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
      const h1 = (H - 86) / 2;
      const t1 = 24, t2 = t1 + h1 + 42;
      const toX1 = function(t) { return pL + (t / maxT) * pW; };
      const toY1 = function(c) { return t1 + h1 - (c / a0) * h1; };

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10px Inter, sans-serif";
      ctx.fillText("[A] vs. Time (t=" + animT.toFixed(1) + "s, " + ((curA / a0) * 100).toFixed(0) + "% left)", pL, 13);
      ctx.font = "600 10px Inter, sans-serif"; ctx.textAlign = "right";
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

      ctx.fillStyle = textColor; ctx.font = "700 10px Inter, sans-serif";
      ctx.fillText(rightTitle, pL, t2 - 8);
      const vals = [];
      for (let i = 0; i <= 50; i++) {
        const t = (maxT / 50) * i, c = Math.max(1e-4, concAt(t));
        vals.push(order === 0 ? c : (order === 1 ? Math.log(c) : 1 / c));
      }
      const minV = Math.min.apply(null, vals), maxV = Math.max.apply(null, vals), spanV = Math.max(0.1, maxV - minV);
      ctx.strokeStyle = gridColor; ctx.font = "600 10px Inter, sans-serif"; ctx.textAlign = "right";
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
        ctx.fillText(((maxT / 4) * k).toFixed(0), pL + (k / 4) * pW, t2 + h1 + 14);
      }
      ctx.textAlign = "left";
      drawLabAxesTitles(ctx, W, H, pL, pR, t1, H - (t2 + h1), "Time (s)", "", textColor);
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

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("[A] vs. Time (" + animT.toFixed(1) + "s → " + curA.toFixed(3) + " M)", L1, 14);
    ctx.font = "600 10.5px Inter, sans-serif";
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
        ctx.fillStyle = "#d97706"; ctx.font = "600 9px Inter, sans-serif";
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
    ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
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

    ctx.strokeStyle = gridColor; ctx.font = "600 10.5px Inter, sans-serif"; ctx.textAlign = "right";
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
        '<div class="res-metric"><div class="res-metric-label">Splitting (Δ) &amp; Config</div><div class="res-metric-val">' + Math.round(deltaCm).toLocaleString() + ' cm⁻¹</div><div class="res-metric-sub">d<sup>' + dCount + "</sup> • " + (geom === "tet" ? "High-Spin (T<sub>d</sub>)" : spinText) + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">CFSE &amp; Magnetism</div><div class="res-metric-val">' + cfseDelta.toFixed(2) + ' Δ</div><div class="res-metric-sub">' + magText + " • " + jtStr + "</div></div>" +
      "</div>";

    const muSo = Math.sqrt(unpaired * (unpaired + 2));
    const cfseFormula = geom === "oct"
      ? "CFSE = (−0.4·" + lowerCount + " + 0.6·" + upperCount + ")Δ<sub>o</sub>"
      : (geom === "tet" ? "CFSE = (−0.6·" + lowerCount + " + 0.4·" + upperCount + ")Δ<sub>t</sub>" : "CFSE = (−0.51·" + Math.min(4, dCount) + " − 0.43·" + Math.max(0, Math.min(2, dCount - 4)) + " + 0.23·" + Math.max(0, Math.min(2, dCount - 6)) + " + 1.23·" + upperCount + ")Δ<sub>0</sub>");
    setLabDynamicEq(
      "<span><strong>" + cfseFormula + "</strong> = " + cfseDelta.toFixed(2) + " Δ</span>" +
      '<span class="mono">P = 17,500 cm⁻¹ • μ<sub>so</sub> = ' + muSo.toFixed(2) + " μ<sub>B</sub></span>"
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
    ctx.font = "700 12px Inter, sans-serif";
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
    ctx.fillStyle = textColor; ctx.font = "600 9.5px Inter, sans-serif";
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
    ctx.fillStyle = "rgba(148,163,184,0.85)"; ctx.font = "600 9.5px Inter, sans-serif";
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
        ctx.font = p.sub ? "600 8.5px Inter, sans-serif" : "600 11px Inter, sans-serif";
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
        '<div class="res-metric"><div class="res-metric-label">E<sub>cell</sub></div><div class="res-metric-val">' + (d.eCell >= 0 ? "+" : "") + d.eCell.toFixed(3) + ' V</div><div class="res-metric-sub">E° = ' + (d.e0Cell >= 0 ? "+" : "") + d.e0Cell.toFixed(2) + " V (n=" + d.n + ")</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">ΔG &amp; K<sub>eq</sub></div><div class="res-metric-val">' + d.dGkJ.toFixed(1) + ' kJ</div><div class="res-metric-sub">log₁₀K = ' + d.log10K.toFixed(1) + " • " + cellTag + "</div></div>" +
      "</div>" +
      '<div class="res-note mono" style="font-size:0.72rem;">' + anSym + " | " + d.an.ion + "(" + d.anConc + " M) || " + d.cat.ion + "(" + d.catConc + " M) | " + catSym + "</div>";

    const nernstSlope = (8.3144626 * d.T * Math.LN10) / (d.n * 96485.332);
    setLabDynamicEq(
      "<span><strong>Nernst:</strong> E = E° − (" + nernstSlope.toFixed(4) + " V)·log<sub>10</sub>(Q)</span>" +
      '<span class="mono">Q = ' + (d.Q >= 100 || d.Q < 0.01 ? formatLabNumberHtml(d.Q, 2) : d.Q.toFixed(3)) + "</span>"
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
    const bH = isNarrow ? 76 : 108;
    const bY = isNarrow ? 90 : 128;
    const ax = 24;
    const cx = splitX - 24 - bW;

    const halfCells = [
      { x: ax, hc: d.an, lbl: anSym + "/" + d.an.ion, role: "Anode (−) Oxid.", roleCol: ptState.darkMode ? "#f87171" : "#b91c1c", elecFrac: 0.28 },
      { x: cx, hc: d.cat, lbl: catSym + "/" + d.cat.ion, role: "Cathode (+) Red.", roleCol: ptState.darkMode ? "#4ade80" : "#15803d", elecFrac: 0.58 }
    ];

    halfCells.forEach(function(item) {
      const x = item.x, hc = item.hc;
      ctx.fillStyle = hc.color;
      ctx.fillRect(x + 2, bY + 20, bW - 4, bH - 22);
      ctx.strokeStyle = textColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, bY); ctx.lineTo(x, bY + bH); ctx.lineTo(x + bW, bY + bH); ctx.lineTo(x + bW, bY);
      ctx.stroke();

      const ex = x + bW * item.elecFrac;
      ctx.fillStyle = hc.metalCol;
      ctx.fillRect(ex, bY - 22, 13, bH * 0.8);
      ctx.strokeRect(ex, bY - 22, 13, bH * 0.8);

      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = textColor;
      ctx.font = "700 12px Inter, sans-serif";
      ctx.fillText(item.lbl, x + bW / 2, bY + bH + 17);

      ctx.fillStyle = item.roleCol;
      ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText(item.role, x + bW / 2, bY + bH + 32);
    });

    const sbL = ax + bW * 0.74, sbR = cx + bW * 0.26;
    ctx.strokeStyle = ptState.darkMode ? "#94a3b8" : "#64748b";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(sbL, bY + 34); ctx.lineTo(sbL, bY - 8); ctx.lineTo(sbR, bY - 8); ctx.lineTo(sbR, bY + 34);
    ctx.stroke();
    ctx.textAlign = "center"; ctx.fillStyle = textColor; ctx.font = "600 9px Inter, sans-serif";
    ctx.fillText("Salt Bridge", (sbL + sbR) / 2, bY - 17);

    const wL = ax + bW * 0.28 + 6.5;
    const wR = cx + bW * 0.58 + 6.5;
    const vmX = (wL + wR) / 2;
    const vmY = isNarrow ? 42 : 46;
    const vmR = isNarrow ? 25 : 27;

    ctx.strokeStyle = textColor; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(wL, bY - 22); ctx.lineTo(wL, vmY); ctx.lineTo(wR, vmY); ctx.lineTo(wR, bY - 22); ctx.stroke();

    ctx.fillStyle = ptState.darkMode ? "#1e293b" : "#ffffff";
    ctx.beginPath(); ctx.arc(vmX, vmY, vmR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = spont ? "#16a34a" : "#dc2626";
    ctx.font = "800 10.5px JetBrains Mono, monospace";
    ctx.fillText((d.eCell >= 0 ? "+" : "") + d.eCell.toFixed(2) + " V", vmX, vmY + 0.5);

    ctx.fillStyle = "#2563eb"; ctx.font = "700 11px Inter, sans-serif";
    ctx.fillText(spont ? "e⁻ →" : "← e⁻", vmX, vmY - vmR - 9);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";

    const pL = isNarrow ? 50 : splitX + 44, pR = 20, pW = W - pL - pR;
    const pT = isNarrow ? (bY + bH + 54) : 28, padB = 38, pH = H - pT - padB;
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
  
    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "700 10px Inter, sans-serif";
    ctx.fillText("Nernst Plot (E vs log₁₀Q)", pL, pT - 10);
    ctx.font = "600 10px Inter, sans-serif"; ctx.textAlign = "right";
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
        '<div class="res-metric"><div class="res-metric-label">Conditions</div><div class="res-metric-val">' + T.toFixed(1) + " °C</div><div class='res-metric-sub'>" + P.toFixed(2) + " atm</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">' + (P < sub.pt ? "T<sub>sub</sub>" : "T<sub>b</sub>") + " at " + P.toFixed(2) + ' atm</div><div class="res-metric-val">' + (P > sub.pc ? "&gt; T<sub>c</sub>" : tTransition.toFixed(1) + " °C") + '</div><div class="res-metric-sub">P<sub>vap</sub> = ' + (pBound >= 100 || pBound < 0.01 ? formatLabNumberHtml(pBound, 2) : pBound.toFixed(3)) + " atm</div></div>" +
      "</div>";

    setLabDynamicEq(
      "<span><strong>Clausius–Clapeyron:</strong> ln(P/P<sub>t</sub>) = −(ΔH<sub>vap</sub>/R)(1/T − 1/T<sub>t</sub>)</span>" +
      '<span class="mono">T<sub>t</sub> = ' + sub.tt + "°C, P<sub>t</sub> = " + sub.pt + " atm • T<sub>c</sub> = " + sub.tc + "°C</span>"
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

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";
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

    ctx.fillStyle = "rgba(100,116,139,0.75)"; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("SOLID", padL + 10, padT + 20);
    ctx.fillText("LIQUID", toX((sub.tt + sub.tc) * 0.42), padT + 20);
    ctx.fillText("GAS", toX((sub.tt + sub.tc) * 0.48), padT + plotH - 12);

    ctx.fillStyle = "#d97706";
    ctx.beginPath(); ctx.arc(toX(sub.tt), toY(sub.pt), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(toX(sub.tc), toY(sub.pc), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113";
    ctx.beginPath(); ctx.arc(toX(T), toY(P), 6.5, 0, Math.PI * 2); ctx.fill();

    ctx.font = "600 9.5px Inter, sans-serif";
    ctx.fillStyle = "#8b5cf6"; ctx.fillText("— Subl.", padL + 4, 14);
    ctx.fillStyle = "#2563eb"; ctx.fillText("— Melt", padL + 52, 14);
    ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20"; ctx.fillText("— Vap.", padL + 96, 14);
    ctx.fillStyle = "rgba(100,116,139,0.9)"; ctx.fillText("··· 1 atm", padL + 140, 14);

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
        '<div class="res-metric"><div class="res-metric-label">Neutral / log D</div><div class="res-metric-val">' + (cur.fNeutral * 100).toFixed(1) + "% / " + cur.logD.toFixed(2) + '</div><div class="res-metric-sub">' + optHint + "</div></div>" +
        '<div class="res-metric"><div class="res-metric-label">Extracted (' + nWash + '×)</div><div class="res-metric-val">' + pctExt.toFixed(1) + '%</div><div class="res-metric-sub">D = ' + (D >= 100 || D < 0.01 ? formatLabNumberHtml(D, 2) : D.toFixed(2)) + "</div></div>" +
      "</div>";

    const eqStr = type === "base"
      ? "BH<sup>+</sup><sub>(aq)</sub> ⇌ H<sup>+</sup> + B<sub>(aq)</sub> ⇌ B<sub>(org)</sub>"
      : (type === "amphoteric"
        ? "H<sub>2</sub>A<sup>+</sup> ⇌ HA<sup>±</sup><sub>(org)</sub> ⇌ A<sup>−</sup>"
        : "HA<sub>(aq)</sub> ⇌ H<sup>+</sup> + A<sup>−</sup><sub>(aq)</sub>  |  HA<sub>(aq)</sub> ⇌ HA<sub>(org)</sub>");
    setLabDynamicEq("<span><strong>Partition Eq.:</strong> " + eqStr + "</span><span class='mono'>Org: " + pctExt.toFixed(1) + "% • Aq: " + (100 - pctExt).toFixed(1) + "%</span>");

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

    ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10.5px Inter, sans-serif";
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

    ctx.font = "600 10px Inter, sans-serif";
    let lx = padL + 4;
    ctx.fillStyle = "#2563eb"; ctx.fillText("— α₀", lx, 14); lx += 34;
    if (type !== "neutral") { ctx.fillStyle = "#dc2626"; ctx.fillText("— α₁", lx, 14); lx += 34; }
    if (type === "diprotic" || type === "amphoteric") { ctx.fillStyle = "#9333ea"; ctx.fillText("— α₂", lx, 14); lx += 34; }
    ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#1b5e20"; ctx.fillText("--- % Ext.", lx, 14);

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

const emSimState = {
    t: 0,
    phase: 0,
    nanoDots: [],
    flowParts: [],
    photoDyes: [],
    photoPhotons: [],
    photoBubbles: [],
    batchWaste: 0.25,
    flowWaste: 0.08,
    cbTargets: [],
    cbProbes: [],
    cbRos: [],
    cbHealth: 100,
    cbPairs: [],
    cbShreds: [],
    cbDegraded: 0,
    ccAtoms: [],
    ccBonds: [],
    ccAngles: [],
    ccEpot: 0,
    ccFrms: 0,
    ccTinst: 300,
    ccHBonds: 0,
    ccClashes: 0
  };

  function syncEmPlayBtn() {
    const btn = document.getElementById("emPlayPauseBtn");
    const vBtn = document.getElementById("vlabVizPlayBtn");
    const html = vlabState.animPlaying ? (UI_ICONS.pause + " Pause") : (UI_ICONS.play + " Play");
    if (btn) btn.innerHTML = html;
    if (vBtn) {
      vBtn.innerHTML = vlabState.animPlaying ? UI_ICONS.pause : UI_ICONS.play;
      vBtn.title = vlabState.animPlaying ? "Pause Visualization" : "Play Visualization";
      vBtn.setAttribute("aria-label", vBtn.title);
    }
  }

  function resetEmSimulation() {
    emSimState.t = 0;
    emSimState.phase = 0;
    emSimState.batchWaste = 0.22;
    emSimState.flowWaste = 0.06;
    vlabState.lastFrameMs = 0;
    vlabState.lastDomSyncMs = 0;

    emSimState.nanoDots = [];
    for (let i = 0; i < 15; i++) {
      const ang = (i * 2.39996) % (Math.PI * 2);
      const spd = 0.14 + (i % 4) * 0.04;
      emSimState.nanoDots.push({
        x: 0.14 + ((i * 0.29) % 0.72),
        y: 0.18 + ((i * 0.37) % 0.66),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        cluster: i % 3
      });
    }

    emSimState.flowParts = [];
    for (let i = 0; i < 24; i++) {
      emSimState.flowParts.push({
        s: (i / 24),
        lane: i % 2,
        isCat: i % 6 === 0,
        ang: (i * 0.9) % (Math.PI * 2),
        rad: 0.2 + (i % 4) * 0.18
      });
    }

    emSimState.photoDyes = [];
    for (let i = 0; i < 16; i++) {
      emSimState.photoDyes.push({
        x: 0.1 + ((i * 0.23) % 0.8),
        y: 0.18 + ((i * 0.31) % 0.56),
        vx: ((i % 2 === 0 ? 1 : -1) * (0.08 + (i % 3) * 0.03)),
        vy: ((i % 3 === 0 ? 1 : -1) * 0.05),
        fade: 1.0
      });
    }

    emSimState.photoPhotons = [];
    for (let i = 0; i < 8; i++) {
      emSimState.photoPhotons.push({
        x: 0.14 + i * 0.105,
        y: (i * 0.19) % 0.85,
        speed: 0.42 + (i % 3) * 0.06
      });
    }

    emSimState.photoBubbles = [];
    for (let i = 0; i < 12; i++) {
      emSimState.photoBubbles.push({
        x: 0.14 + ((i * 0.17) % 0.72),
        y: 0.76 - (i * 0.05),
        vy: 0.14 + (i % 3) * 0.04,
        kind: i % 2 === 0 ? "rad" : "gas",
        life: (i * 0.13) % 1
      });
    }
    emSimState.cbHealth = 100;
    emSimState.cbDegraded = 0;

    emSimState.cbTargets = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i * 2.1) % (Math.PI * 2);
      emSimState.cbTargets.push({
        x: 0.14 + ((i * 0.23) % 0.72),
        y: 0.18 + ((i * 0.37) % 0.64),
        vx: Math.cos(ang) * 0.09,
        vy: Math.sin(ang) * 0.09,
        labeled: false,
        glow: 0
      });
    }

    emSimState.cbProbes = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i * 1.7 + 0.8) % (Math.PI * 2);
      emSimState.cbProbes.push({
        x: 0.12 + ((i * 0.31) % 0.76),
        y: 0.16 + ((i * 0.29) % 0.68),
        vx: Math.cos(ang) * 0.15,
        vy: Math.sin(ang) * 0.15
      });
    }

    emSimState.cbRos = [];
    for (let i = 0; i < 10; i++) {
      emSimState.cbRos.push({
        x: 0.18 + ((i * 0.19) % 0.64),
        y: 0.20 + ((i * 0.27) % 0.60),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.22),
        vy: ((i % 3 === 0 ? 1 : -1) * 0.18),
        life: (i * 0.1) % 1
      });
    }

    emSimState.cbPairs = [];
    for (let i = 0; i < 5; i++) {
      emSimState.cbPairs.push({
        x: 0.14 + (i * 0.09),
        y: 0.20 + ((i * 0.17) % 0.58),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.06),
        vy: ((i % 3 === 0 ? 1 : -1) * 0.05),
        ubProgress: (i * 0.2) % 1
      });
    }

    emSimState.cbShreds = [];
    for (let i = 0; i < 12; i++) {
      emSimState.cbShreds.push({
        x: 0.82,
        y: 0.50,
        vx: 0.06 + (i % 3) * 0.03,
        vy: ((i % 2 === 0 ? 1 : -1) * (0.08 + (i % 4) * 0.03)),
        life: (i * 0.08) % 1
      });
    }
    initEmCompChem();
  }

  function stepEmNano(dt) {
    const mode = document.getElementById("emNanoMode")?.value || "qd";
    const agg = mode === "lspr" && document.getElementById("emNanoState")?.value === "aggregated";
    const centers = [[0.28, 0.36], [0.68, 0.42], [0.46, 0.72]];

    emSimState.nanoDots.forEach(function(p, idx) {
      if (agg) {
        const c = centers[p.cluster];
        const offA = idx * 1.45 + emSimState.t * 0.25;
        const tx = c[0] + Math.cos(offA) * 0.042;
        const ty = c[1] + Math.sin(offA) * 0.042;
        p.x += (tx - p.x) * Math.min(1, dt * 3.5);
        p.y += (ty - p.y) * Math.min(1, dt * 3.5);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < 0.08) { p.x = 0.08; p.vx = Math.abs(p.vx); }
        if (p.x > 0.92) { p.x = 0.92; p.vx = -Math.abs(p.vx); }
        if (p.y < 0.12) { p.y = 0.12; p.vy = Math.abs(p.vy); }
        if (p.y > 0.88) { p.y = 0.88; p.vy = -Math.abs(p.vy); }
      }
    });
  }

  function stepEmGreen(dt) {
    const gMode = document.getElementById("emGreenMode")?.value || "flow";
    if (gMode === "flow") {
      const rate = parseFloat(document.getElementById("emGreenFlowRateNum")?.value) || 1.5;
      const rec = (parseFloat(document.getElementById("emGreenRecNum")?.value) || 90) / 100;
      const solv = document.getElementById("emGreenSolvent")?.value || "water";
      const solvPenalty = solv === "dcm" ? 1.45 : (solv === "methf" ? 1.0 : 0.72);
      emSimState.flowParts.forEach(function(p) {
        p.s = (p.s + dt * 0.18 * rate) % 1;
        p.ang = (p.ang + dt * (1.8 + rate * 1.1)) % (Math.PI * 2);
      });
      emSimState.batchWaste = Math.min(0.96, 0.42 * solvPenalty + (1 - rec) * 0.28 + 0.04 * Math.sin(emSimState.t));
      emSimState.flowWaste = Math.min(0.65, 0.11 * solvPenalty + (1 - rec) * 0.24);
      return;
    }

    const light = document.getElementById("emGreenLight")?.value || "uv";
    const cat = document.getElementById("emGreenCat")?.value || "tio2";
    const ePh = light === "uv" ? 3.40 : 2.70;
    const eGap = cat === "tio2" ? 3.20 : 2.50;
    const active = ePh >= eGap;
    const pollLoad = Math.max(0.2, (parseFloat(document.getElementById("emGreenPollNum")?.value) || 75) / 100);

    emSimState.photoPhotons.forEach(function(ph) {
      ph.y += ph.speed * dt;
      if (ph.y > (active ? 0.78 : 0.92)) ph.y = 0.05;
    });

    emSimState.photoDyes.forEach(function(d, idx) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < 0.08) { d.x = 0.08; d.vx = Math.abs(d.vx); }
      if (d.x > 0.92) { d.x = 0.92; d.vx = -Math.abs(d.vx); }
      if (d.y < 0.16) { d.y = 0.16; d.vy = Math.abs(d.vy); }
      if (d.y > 0.73) { d.y = 0.73; d.vy = -Math.abs(d.vy); }

      if (active) {
        d.fade -= dt * (0.22 / pollLoad);
        if (d.fade <= 0.05) {
          d.fade = 1.0;
          d.x = 0.1 + ((idx * 0.29 + emSimState.t) % 0.8);
          d.y = 0.18;
        }
      } else {
        d.fade = Math.min(1.0, d.fade + dt * 0.45);
      }
    });

    emSimState.photoBubbles.forEach(function(b) {
      if (active) {
        b.life += dt * 0.55;
        if (b.life >= 1) b.life = 0;
      }
    });
  }

  function stepEmChemBio(dt) {
    const cbMode = document.getElementById("emCbMode")?.value || "click";
    if (cbMode === "click") {
      const clickType = document.getElementById("emCbClickType")?.value || "cuaac";
      const env = document.getElementById("emCbEnv")?.value || "livecell";
      const probePct = Math.max(20, parseFloat(document.getElementById("emCbProbeNum")?.value) || 70);
      const nActiveProbes = Math.max(2, Math.round((probePct / 100) * emSimState.cbProbes.length));

      emSimState.cbProbes.forEach(function(p) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < 0.08) { p.x = 0.08; p.vx = Math.abs(p.vx); }
        if (p.x > 0.92) { p.x = 0.92; p.vx = -Math.abs(p.vx); }
        if (p.y < 0.14) { p.y = 0.14; p.vy = Math.abs(p.vy); }
        if (p.y > 0.86) { p.y = 0.86; p.vy = -Math.abs(p.vy); }
      });

      emSimState.cbTargets.forEach(function(t) {
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        if (t.x < 0.10) { t.x = 0.10; t.vx = Math.abs(t.vx); }
        if (t.x > 0.90) { t.x = 0.90; t.vx = -Math.abs(t.vx); }
        if (t.y < 0.16) { t.y = 0.16; t.vy = Math.abs(t.vy); }
        if (t.y > 0.84) { t.y = 0.84; t.vy = -Math.abs(t.vy); }

        if (!t.labeled) {
          for (let j = 0; j < nActiveProbes; j++) {
            const pr = emSimState.cbProbes[j];
            if (Math.hypot(t.x - pr.x, t.y - pr.y) < 0.068) {
              t.labeled = true;
              t.glow = 1.0;
              break;
            }
          }
        } else {
          t.glow = Math.max(0.55, t.glow - dt * 0.25);
        }
      });

      if (clickType === "cuaac" && env === "livecell") {
        emSimState.cbHealth = Math.max(22, emSimState.cbHealth - dt * 11.0);
        emSimState.cbRos.forEach(function(r) {
          r.x += r.vx * dt;
          r.y += r.vy * dt;
          if (r.x < 0.08 || r.x > 0.92) r.vx *= -1;
          if (r.y < 0.14 || r.y > 0.86) r.vy *= -1;
          r.life = (r.life + dt * 1.4) % 1;
        });
      } else {
        emSimState.cbHealth = Math.min(100, emSimState.cbHealth + dt * 22.0);
      }
      return;
    }

    const dose = Math.max(5, Math.min(100, parseFloat(document.getElementById("emCbDoseNum")?.value) || 25));
    const linker = document.getElementById("emCbLinker")?.value || "opt";
    const u = dose / 25;
    const bell = Math.pow((2 * u) / (1 + u * u), 2);
    const ternaryEff = bell * (linker === "opt" ? 0.96 : 0.28);
    const nTernary = Math.round(ternaryEff * emSimState.cbPairs.length);

    emSimState.cbPairs.forEach(function(pr, idx) {
      if (idx < nTernary) {
        pr.ubProgress += dt * (0.28 + 0.22 * ternaryEff);
        if (pr.ubProgress >= 1.0) {
          pr.ubProgress = 0;
          pr.x = 0.14 + ((idx * 0.08) % 0.28);
          pr.y = 0.20 + ((idx * 0.19) % 0.56);
          emSimState.cbDegraded += 1;
        }
      } else {
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        if (pr.x < 0.10) { pr.x = 0.10; pr.vx = Math.abs(pr.vx); }
        if (pr.x > 0.56) { pr.x = 0.56; pr.vx = -Math.abs(pr.vx); }
        if (pr.y < 0.18) { pr.y = 0.18; pr.vy = Math.abs(pr.vy); }
        if (pr.y > 0.80) { pr.y = 0.80; pr.vy = -Math.abs(pr.vy); }
      }
    });

    emSimState.cbShreds.forEach(function(sh) {
      if (nTernary > 0) {
        sh.life += dt * 0.85;
        if (sh.life >= 1) sh.life = 0;
      }
    });
  }

  function initEmCompChem(forceStrain) {
    const sys = document.getElementById("emCompSys")?.value || "water_cluster";
    const mode = document.getElementById("emCompMode")?.value || "opt";
    const strained = typeof forceStrain === "boolean" ? forceStrain : (mode === "opt");

    emSimState.ccAtoms = [];
    emSimState.ccBonds = [];
    emSimState.ccAngles = [];

    if (sys === "water_cluster") {
      const centers = strained
        ? [[0.36, 0.36], [0.58, 0.38], [0.38, 0.60], [0.60, 0.62]]
        : [[0.28, 0.30], [0.70, 0.30], [0.30, 0.70], [0.72, 0.70]];
      const rOH = 0.068;
      const rHH = 2 * rOH * Math.sin((104.5 * Math.PI) / 360);

      centers.forEach(function(c, mIdx) {
        const base = emSimState.ccAtoms.length;
        const rot = mIdx * 1.1 + (strained ? 0.45 : 0);
        const h1Ang = rot + (strained ? 0.35 : 0.91);
        const h2Ang = rot - (strained ? 0.35 : 0.91);
        const l1 = strained ? rOH * (mIdx % 2 === 0 ? 1.32 : 0.76) : rOH;
        const l2 = strained ? rOH * (mIdx % 2 === 0 ? 0.78 : 1.28) : rOH;

        emSimState.ccAtoms.push({ el: "O", mol: mIdx, q: -0.82, x: c[0], y: c[1], vx: (mIdx % 2 === 0 ? 0.08 : -0.08), vy: (mIdx < 2 ? 0.07 : -0.07), fx: 0, fy: 0 });
        emSimState.ccAtoms.push({ el: "H", mol: mIdx, q: 0.41, x: c[0] + l1 * Math.cos(h1Ang), y: c[1] + l1 * Math.sin(h1Ang), vx: -0.05, vy: 0.06, fx: 0, fy: 0 });
        emSimState.ccAtoms.push({ el: "H", mol: mIdx, q: 0.41, x: c[0] + l2 * Math.cos(h2Ang), y: c[1] + l2 * Math.sin(h2Ang), vx: 0.06, vy: -0.05, fx: 0, fy: 0 });

        emSimState.ccBonds.push({ a: base, b: base + 1, r0: rOH, k: 220 });
        emSimState.ccBonds.push({ a: base, b: base + 2, r0: rOH, k: 220 });
        emSimState.ccAngles.push({ a: base + 1, b: base + 2, r0: rHH, k: 110 });
      });
    } else {
      const rCC = 0.115;
      const r13 = 2 * rCC * Math.sin((111 * Math.PI) / 360);
      const pts = strained
        ? [[0.44, 0.36], [0.35, 0.48], [0.42, 0.62], [0.56, 0.62], [0.63, 0.48], [0.52, 0.36]]
        : [[0.20, 0.54], [0.32, 0.44], [0.44, 0.54], [0.56, 0.44], [0.68, 0.54], [0.80, 0.44]];
      const elems = ["Br", "C", "C", "C", "C", "Cl"];
      pts.forEach(function(p, idx) {
        emSimState.ccAtoms.push({
          el: elems[idx], mol: 0, q: idx === 0 || idx === 5 ? -0.25 : 0.1,
          x: p[0], y: p[1], vx: (idx % 2 === 0 ? 0.06 : -0.06), vy: (idx % 3 === 0 ? 0.05 : -0.05), fx: 0, fy: 0
        });
      });
      for (let i = 0; i < 5; i++) emSimState.ccBonds.push({ a: i, b: i + 1, r0: rCC, k: 200 });
      for (let i = 0; i < 4; i++) emSimState.ccAngles.push({ a: i, b: i + 2, r0: r13, k: 90 });
    }
    stepEmCompChem(0);
  }

  function stepEmCompChem(dt) {
    if (!emSimState.ccAtoms.length) initEmCompChem();
    const atoms = emSimState.ccAtoms;
    const bonds = emSimState.ccBonds;
    const angles = emSimState.ccAngles;
    const mode = document.getElementById("emCompMode")?.value || "opt";
    const solv = document.getElementById("emCompSolv")?.value || "vacuum";
    const sys = document.getElementById("emCompSys")?.value || "water_cluster";
    const targetT = Math.max(50, Math.min(600, parseFloat(document.getElementById("emCompTempNum")?.value) || 300));
    const elecScale = solv === "water" ? 0.42 : 1.0;

    const substeps = dt > 0 ? 3 : 1;
    const dtSub = dt / substeps;
    let ePot = 0, fSqSum = 0, hBonds = 0, clashes = 0;

    for (let s = 0; s < substeps; s++) {
      ePot = 0; hBonds = 0; clashes = 0;
      atoms.forEach(function(a) { a.fx = 0; a.fy = 0; });

      bonds.forEach(function(b) {
        const a1 = atoms[b.a], a2 = atoms[b.b];
        const dx = a2.x - a1.x, dy = a2.y - a1.y;
        const d = Math.hypot(dx, dy) || 1e-4;
        const diff = d - b.r0;
        ePot += 0.5 * b.k * diff * diff;
        const f = b.k * diff / d;
        a1.fx += dx * f; a1.fy += dy * f;
        a2.fx -= dx * f; a2.fy -= dy * f;
      });

      angles.forEach(function(ang) {
        const a1 = atoms[ang.a], a2 = atoms[ang.b];
        const dx = a2.x - a1.x, dy = a2.y - a1.y;
        const d = Math.hypot(dx, dy) || 1e-4;
        const diff = d - ang.r0;
        ePot += 0.5 * ang.k * diff * diff;
        const f = ang.k * diff / d;
        a1.fx += dx * f; a1.fy += dy * f;
        a2.fx -= dx * f; a2.fy -= dy * f;
      });

      for (let i = 0; i < atoms.length; i++) {
        for (let j = i + 1; j < atoms.length; j++) {
          const a1 = atoms[i], a2 = atoms[j];
          if (sys === "water_cluster" && a1.mol === a2.mol) continue;
          if (sys === "strained_chain" && Math.abs(i - j) <= 2) continue;

          const dx = a2.x - a1.x, dy = a2.y - a1.y;
          const d = Math.hypot(dx, dy) || 1e-4;
          const isOHPair = sys === "water_cluster" && a1.el !== a2.el;
          const sigma = isOHPair ? 0.105 : (a1.el === "H" && a2.el === "H" ? 0.095 : 0.165);

          if (d < sigma) {
            clashes++;
            const push = 85 * (sigma - d);
            ePot += 42.5 * Math.pow(sigma - d, 2);
            const fx = (dx / d) * push, fy = (dy / d) * push;
            a1.fx -= fx; a1.fy -= fy;
            a2.fx += fx; a2.fy += fy;
          } else if (isOHPair && d < 0.21) {
            hBonds++;
            const pull = 12 * elecScale * (0.21 - d);
            ePot -= 4.5 * elecScale * (0.21 - d);
            const fx = (dx / d) * pull, fy = (dy / d) * pull;
            a1.fx += fx; a1.fy += fy;
            a2.fx -= fx; a2.fy -= fy;
          } else if (sys === "water_cluster" && a1.el === "O" && a2.el === "O" && d < 0.26) {
            const rep = 4.5 * elecScale * (0.26 - d);
            const fx = (dx / d) * rep, fy = (dy / d) * rep;
            a1.fx -= fx; a1.fy -= fy;
            a2.fx += fx; a2.fy += fy;
          }
        }
      }

      if (dt > 0) {
        if (mode === "opt") {
          atoms.forEach(function(a) {
            const fMag = Math.hypot(a.fx, a.fy);
            const stepX = fMag > 30 ? (a.fx / fMag) * 30 : a.fx;
            const stepY = fMag > 30 ? (a.fy / fMag) * 30 : a.fy;
            a.x = Math.max(0.08, Math.min(0.92, a.x + Math.max(-0.006, Math.min(0.006, stepX * 0.0018))));
            a.y = Math.max(0.08, Math.min(0.92, a.y + Math.max(-0.006, Math.min(0.006, stepY * 0.0018))));
            a.vx = 0; a.vy = 0;
          });
        } else {
          let vSq = 0;
          atoms.forEach(function(a) {
            const m = a.el === "H" ? 0.35 : 1.0;
            a.vx = (a.vx + (a.fx / m) * dtSub * 0.032) * 0.995;
            a.vy = (a.vy + (a.fy / m) * dtSub * 0.032) * 0.995;
            a.x += a.vx * dtSub;
            a.y += a.vy * dtSub;
            if (a.x < 0.08) { a.x = 0.08; a.vx = Math.abs(a.vx); }
            if (a.x > 0.92) { a.x = 0.92; a.vx = -Math.abs(a.vx); }
            if (a.y < 0.08) { a.y = 0.08; a.vy = Math.abs(a.vy); }
            if (a.y > 0.92) { a.y = 0.92; a.vy = -Math.abs(a.vy); }
            vSq += m * (a.vx * a.vx + a.vy * a.vy);
          });
          const instT = Math.max(10, (vSq / atoms.length) * 18000);
          emSimState.ccTinst = instT;
          const lam = Math.sqrt(1 + 0.12 * (targetT / instT - 1));
          atoms.forEach(function(a) { a.vx *= lam; a.vy *= lam; });
        }
      }
    }

    fSqSum = 0;
    atoms.forEach(function(a) { fSqSum += a.fx * a.fx + a.fy * a.fy; });
    emSimState.ccEpot = ePot * 42;
    emSimState.ccFrms = Math.sqrt(fSqSum / Math.max(1, atoms.length));
    emSimState.ccHBonds = hBonds;
    emSimState.ccClashes = clashes;
  }
  
  function stepEmSimulation(dt) {
    emSimState.t += dt;
    emSimState.phase = (emSimState.phase + dt * 1.4) % (Math.PI * 2);
    if (vlabState.emSub === "nano") stepEmNano(dt);
    else if (vlabState.emSub === "greenchem") stepEmGreen(dt);
    else if (vlabState.emSub === "chembio") stepEmChemBio(dt);
    else if (vlabState.emSub === "compchem") stepEmCompChem(dt);
  }

  function startVLabLoop() {
    if (vlabState.rafId) return;
    vlabState.lastFrameMs = performance.now();
    function tick(now) {
      const labsActive = document.getElementById("view-labs")?.classList.contains("active");
      if (!labsActive || !isVLabAnimating() || document.hidden) {
        vlabState.rafId = null;
        return;
      }
      const dt = Math.min(0.04, Math.max(0, (now - vlabState.lastFrameMs) / 1000));
      vlabState.lastFrameMs = now;
      if (vlabState.active === "emerging") {
        stepEmSimulation(dt);
      } else {
        emSimState.t += dt;
        emSimState.phase = (emSimState.phase + dt * 1.4) % (Math.PI * 2);
        if (vlabState.active === "biomolecules" && typeof stepBioViz === "function") stepBioViz(dt);
        else if ((vlabState.active === "soil" || vlabState.active === "envchem") && typeof stepEnvSoilViz === "function") stepEnvSoilViz(dt);
      }
      vlabState.isRafRender = true;
      renderActiveVLab();
      vlabState.isRafRender = false;
      vlabState.rafId = requestAnimationFrame(tick);
    }
    vlabState.rafId = requestAnimationFrame(tick);
  }
  
  function emWavelengthColor(nm) {
    const t = Math.max(0, Math.min(1, (nm - 440) / (650 - 440)));
    const hue = Math.round(252 * (1 - t));
    return "hsl(" + hue + ", 90%, 54%)";
  }

  function renderEmNano(ctx, W, H, textColor, gridColor) {
    const mode = document.getElementById("emNanoMode")?.value || "qd";
    const isNarrow = W < 460;
    const now = performance.now();

    if (mode === "qd") {
      const radius = Math.max(1.4, Math.min(6.0, parseFloat(document.getElementById("emNanoRadiusNum")?.value) || 2.3));
      const shell = document.getElementById("emNanoShell")?.value || "zns";
      const eg = 1.74 + 1.85 / (radius * radius);
      const lambdaEm = 1239.84 / eg;
      const emCol = emWavelengthColor(lambdaEm);
      const qy = shell === "zns" ? 84 : 22;

      if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const badge = shell === "zns"
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Passivated (QY ~84%)</span>"
          : '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " Surface Traps (QY ~22%)</span>";
        document.getElementById("emReadout").innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">CdSe Quantum Dot</span>' + badge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Bandgap E<sub>g</sub></div><div class="res-metric-val">' + eg.toFixed(2) + ' eV</div><div class="res-metric-sub">Bulk CdSe = 1.74 eV</div></div>' +
            '<div class="res-metric"><div class="res-metric-label">Emission λ<sub>em</sub></div><div class="res-metric-val">' + lambdaEm.toFixed(0) + ' nm</div><div class="res-metric-sub">Radius = ' + radius.toFixed(1) + " nm</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Brus Confinement:</strong> E<sub>g</sub>(R) ≈ E<sub>bulk</sub> + ℏ²π²/(2μR²)</span>" +
          '<span class="mono">λ<sub>em</sub> = ' + lambdaEm.toFixed(0) + " nm (QY " + qy + "%)</span>"
        );
      }

      setLabChallenge(
        "Shrink the core radius to <strong>1.5 nm</strong> for blue quantum-confined emission, then grow to <strong>4.5 nm</strong> to watch the bandgap narrow and shift red.",
        "Try!",
        function() {
          document.getElementById("emNanoMode").value = "qd";
          document.getElementById("emNanoQdBox").style.display = "block";
          document.getElementById("emNanoLsprBox").style.display = "none";
          document.getElementById("emNanoRadius").value = "1.5";
          document.getElementById("emNanoRadiusNum").value = "1.5";
          document.getElementById("emNanoShell").value = "zns";
          vlabState.lastDomSyncMs = 0;
          renderActiveVLab();
        }
      );

      document.getElementById("labConceptTitle").innerHTML = "Quantum Confinement in Semiconductor Nanocrystals";
      document.getElementById("labConceptText").innerHTML =
        "Below the exciton Bohr radius, squeezing electrons into a smaller core widens the E<sub>g</sub> bandgap and blueshifts fluorescence; a ZnS shell eliminates surface traps.";

      const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 64) * 0.48 } : { x: 20, y: 30, w: W * 0.45, h: H - 56 };
      const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 26, w: W - 40, h: (H - 64) * 0.48 } : { x: W * 0.52, y: 30, w: W * 0.44, h: H - 56 };

      ctx.fillStyle = textColor;
      ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText("UV-Excited Colloidal Vial (365 nm)", s1.x, s1.y - 8);
      ctx.fillText("Confinement Bandgap (Eg = " + eg.toFixed(2) + " eV)", s2.x, s2.y - 8);

      const glowAlpha = shell === "zns" ? 0.24 : 0.08;
      ctx.fillStyle = emCol.replace("54%)", "54%, " + glowAlpha + ")").replace("hsl(", "hsla(");
      ctx.fillRect(s1.x, s1.y, s1.w, s1.h);
      ctx.strokeStyle = textColor;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);

      const uvBeamY = s1.y + s1.h * 0.3;
      ctx.save();
      ctx.strokeStyle = "rgba(139, 92, 246, 0.55)";
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(s1.x - 10, uvBeamY); ctx.lineTo(s1.x + s1.w + 4, uvBeamY); ctx.stroke();
      ctx.restore();

      const dotR = 3.5 + radius * 1.4;
      emSimState.nanoDots.forEach(function(d, idx) {
        const dx = s1.x + d.x * s1.w;
        const dy = s1.y + d.y * s1.h;
        const trapDim = shell === "bare" && (idx % 3 === 0);
        if (!trapDim) {
          ctx.fillStyle = emCol.replace("54%)", "58%, 0.35)").replace("hsl(", "hsla(");
          ctx.beginPath(); ctx.arc(dx, dy, dotR + 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = trapDim ? "#64748b" : emCol;
        ctx.beginPath(); ctx.arc(dx, dy, dotR, 0, Math.PI * 2); ctx.fill();
        if (shell === "zns") {
          ctx.strokeStyle = ptState.darkMode ? "#f8fafc" : "#0f172a";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      });

      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

      const gapNorm = Math.max(0.22, Math.min(0.72, (eg - 1.5) / 2.2));
      const bandH = s2.h * (1 - gapNorm) * 0.42;
      const cbBottom = s2.y + bandH + 12;
      const vbTop = s2.y + s2.h - bandH - 12;

      ctx.fillStyle = ptState.darkMode ? "rgba(56, 189, 248, 0.25)" : "rgba(37, 99, 235, 0.16)";
      ctx.fillRect(s2.x + 18, s2.y + 12, s2.w - 36, bandH);
      ctx.strokeStyle = "#2563eb";
      ctx.strokeRect(s2.x + 18, s2.y + 12, s2.w - 36, bandH);

      ctx.fillStyle = ptState.darkMode ? "rgba(248, 113, 113, 0.25)" : "rgba(123, 17, 19, 0.14)";
      ctx.fillRect(s2.x + 18, vbTop, s2.w - 36, bandH);
      ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113";
      ctx.strokeRect(s2.x + 18, vbTop, s2.w - 36, bandH);

      ctx.fillStyle = textColor;
      ctx.font = "700 10px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Conduction Band (e⁻)", s2.x + s2.w / 2, s2.y + 12 + bandH / 2 + 3);
      ctx.fillText("Valence Band (h⁺)", s2.x + s2.w / 2, vbTop + bandH / 2 + 3);

      const cycle = (emSimState.t * 0.85) % 1;
      const midX = s2.x + s2.w / 2;
      const exX = midX - 28;
      const emX = midX + 28;

      ctx.strokeStyle = "#8b5cf6";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(exX, vbTop); ctx.lineTo(exX, cbBottom); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(exX - 4, cbBottom + 7); ctx.lineTo(exX, cbBottom); ctx.lineTo(exX + 4, cbBottom + 7); ctx.stroke();

      ctx.strokeStyle = emCol;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(emX, cbBottom); ctx.lineTo(emX, vbTop); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(emX - 4, vbTop - 7); ctx.lineTo(emX, vbTop); ctx.lineTo(emX + 4, vbTop - 7); ctx.stroke();

      const eY = cycle < 0.45 ? (vbTop - (cycle / 0.45) * (vbTop - cbBottom)) : (cbBottom + ((cycle - 0.45) / 0.55) * (vbTop - cbBottom));
      const eX = cycle < 0.45 ? exX : emX;
      ctx.fillStyle = cycle < 0.45 ? "#8b5cf6" : emCol;
      ctx.beginPath(); ctx.arc(eX, eY, 4.8, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = textColor;
      ctx.font = "700 10px JetBrains Mono, monospace";
      ctx.fillText(lambdaEm.toFixed(0) + " nm", emX + 28, (cbBottom + vbTop) / 2 + 3);
      ctx.textAlign = "left";

      vlabState.hoverSolver = function(px, py) {
        if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
          return { x: s1.x + s1.w * 0.5, y: s1.y + s1.h * 0.5, dotColor: emCol, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: ["CdSe R = " + radius.toFixed(1) + " nm (" + (shell === "zns" ? "ZnS shell" : "Bare") + ")", "Emission = " + lambdaEm.toFixed(0) + " nm • QY ≈ " + qy + "%"] };
        }
        if (px >= s2.x && px <= s2.x + s2.w && py >= s2.y && py <= s2.y + s2.h) {
          return { x: midX, y: (cbBottom + vbTop) / 2, dotColor: emCol, padL: s2.x, padR: W - (s2.x + s2.w), padT: s2.y, padB: H - (s2.y + s2.h), lines: ["Bandgap Eg = " + eg.toFixed(2) + " eV", "ΔE(confinement) = +" + (eg - 1.74).toFixed(2) + " eV"] };
        }
        return null;
      };
      return;
    }

    const diam = Math.max(15, Math.min(90, parseFloat(document.getElementById("emNanoDiamNum")?.value) || 20));
    const state = document.getElementById("emNanoState")?.value || "dispersed";
    const isAgg = state === "aggregated";
    const lsprNm = isAgg ? (635 + 0.35 * (diam - 15)) : (518 + 0.42 * (diam - 15));
    const solColor = isAgg
      ? "rgba(37, 99, 235, 0.34)"
      : (diam < 55 ? "rgba(220, 38, 38, 0.30)" : "rgba(162, 28, 175, 0.32)");
    const solLabel = isAgg ? "Deep Blue (Coupled)" : (diam < 55 ? "Ruby Red" : "Purple-Violet");

    if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const badge = isAgg
        ? '<span class="lab-status-pill warn">Coupled Aggregates (Redshift)</span>'
        : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Dispersed Colloid</span>";
      document.getElementById("emReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">AuNP Colloid</span>' + badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">LSPR Peak λ<sub>max</sub></div><div class="res-metric-val">' + lsprNm.toFixed(0) + ' nm</div><div class="res-metric-sub">Diameter = ' + diam.toFixed(0) + " nm</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Observed Color</div><div class="res-metric-val" style="font-size:0.84rem;">' + solLabel + '</div><div class="res-metric-sub">' + (isAgg ? "Δλ ≈ +115 nm shift" : "Citrate repulsion") + "</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>LSPR Sensor:</strong> Interparticle spacing &lt; d → plasmon coupling redshifts λ<sub>max</sub></span>" +
        '<span class="mono">λ<sub>LSPR</sub> = ' + lsprNm.toFixed(0) + " nm (" + solLabel + ")</span>"
      );
    }

    setLabChallenge(
      "Trigger salt-induced aggregation on <strong>20 nm AuNPs</strong> to observe plasmonic coupling shift the colloidal solution from ruby red to blue.",
      "Try!",
      function() {
        document.getElementById("emNanoMode").value = "lspr";
        document.getElementById("emNanoQdBox").style.display = "none";
        document.getElementById("emNanoLsprBox").style.display = "block";
        document.getElementById("emNanoDiam").value = "20";
        document.getElementById("emNanoDiamNum").value = "20";
        document.getElementById("emNanoState").value = "aggregated";
        vlabState.lastDomSyncMs = 0;
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "Localized Surface Plasmon Resonance (LSPR) in Gold Colloids";
    document.getElementById("labConceptText").textContent =
      "Incoming light drives collective oscillation of conduction electrons; electrolyte-induced aggregation couples neighboring dipoles and redshifts absorption from green to red, turning the solution blue.";

    const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 64) * 0.48 } : { x: 20, y: 30, w: W * 0.45, h: H - 56 };
    const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 26, w: W - 40, h: (H - 64) * 0.48 } : { x: W * 0.52, y: 30, w: W * 0.44, h: H - 56 };

    ctx.fillStyle = textColor;
    ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("Colloidal Solution (" + solLabel + ")", s1.x, s1.y - 8);
    ctx.fillText("Electron Cloud Oscillation (LSPR)", s2.x, s2.y - 8);

    ctx.fillStyle = solColor;
    ctx.fillRect(s1.x, s1.y, s1.w, s1.h);
    ctx.strokeStyle = textColor;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);

    const auR = 3.2 + (diam / 90) * 6.5;
    emSimState.nanoDots.forEach(function(d) {
      const dx = s1.x + d.x * s1.w;
      const dy = s1.y + d.y * s1.h;
      if (!isAgg) {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(dx, dy, auR + 4, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath(); ctx.arc(dx, dy, auR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

    const ocx = s2.x + s2.w / 2, ocy = s2.y + s2.h / 2;
    const coreR = Math.min(s2.w, s2.h) * 0.22;
    const osc = Math.sin(emSimState.t * (isAgg ? 3.5 : 6.0));
    const shiftX = osc * coreR * 0.34;

    ctx.strokeStyle = "rgba(245, 158, 11, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let px = s2.x + 12; px <= s2.x + s2.w - 12; px += 4) {
      const wy = ocy + Math.sin((px - s2.x) * 0.08 - emSimState.t * 5) * 14;
      if (px === s2.x + 12) ctx.moveTo(px, wy); else ctx.lineTo(px, wy);
    }
    ctx.stroke();

    ctx.fillStyle = isAgg ? "rgba(37, 99, 235, 0.34)" : "rgba(56, 189, 248, 0.36)";
    ctx.beginPath(); ctx.arc(ocx + shiftX, ocy, coreR * 1.12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath(); ctx.arc(ocx, ocy, coreR * 0.85, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = textColor;
    ctx.font = "700 10px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("+", ocx, ocy + 3.5);
    ctx.fillStyle = "#2563eb";
    ctx.fillText("e⁻ cloud", ocx + shiftX, ocy - coreR - 10);
    ctx.fillStyle = textColor;
    ctx.font = "700 10px JetBrains Mono, monospace";
    ctx.fillText("λₘₐₓ = " + lsprNm.toFixed(0) + " nm", ocx, s2.y + s2.h - 12);
    ctx.textAlign = "left";

    vlabState.hoverSolver = function(px, py) {
      if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
        return { x: s1.x + s1.w * 0.5, y: s1.y + s1.h * 0.5, dotColor: "#f59e0b", padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: ["AuNP d = " + diam.toFixed(0) + " nm (" + state + ")", "Color: " + solLabel] };
      }
      if (px >= s2.x && px <= s2.x + s2.w && py >= s2.y && py <= s2.y + s2.h) {
        return { x: ocx, y: ocy, dotColor: "#2563eb", padL: s2.x, padR: W - (s2.x + s2.w), padT: s2.y, padB: H - (s2.y + s2.h), lines: ["LSPR Peak = " + lsprNm.toFixed(0) + " nm", isAgg ? "Coupled multipole mode" : "Dipolar surface plasmon"] };
      }
      return null;
    };
  }

  function renderEmGreen(ctx, W, H, textColor, gridColor) {
    const gMode = document.getElementById("emGreenMode")?.value || "flow";
    const isNarrow = W < 460;
    const now = performance.now();

    if (gMode === "flow") {
      const solv = document.getElementById("emGreenSolvent")?.value || "water";
      const rec = Math.round(parseFloat(document.getElementById("emGreenRecNum")?.value) || 90);
      const rate = parseFloat(document.getElementById("emGreenFlowRateNum")?.value) || 1.5;
      const solvMeta = {
        dcm:   { label: "DCM / DMF", badge: '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Hazardous Solvent</span>", col: "#ef4444" },
        methf: { label: "2-MeTHF",   badge: '<span class="lab-status-pill warn">Bio-Derived Solvent</span>', col: "#f59e0b" },
        water: { label: "H₂O / EtOH",badge: '<span class="lab-status-pill ok">' + UI_ICONS.check + " Green Medium</span>", col: "#16a34a" }
      }[solv];

      if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const wasteSaved = Math.max(0, Math.round(((emSimState.batchWaste - emSimState.flowWaste) / Math.max(0.01, emSimState.batchWaste)) * 100));
        document.getElementById("emReadout").innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Solvent Class</span>' + solvMeta.badge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Waste Reduction</div><div class="res-metric-val">−' + wasteSaved + '%</div><div class="res-metric-sub">Flow vs. Batch drum</div></div>' +
            '<div class="res-metric"><div class="res-metric-label">Heat Transfer</div><div class="res-metric-val" style="font-size:0.84rem;">Uniform ✓</div><div class="res-metric-sub">Cat. recycle: ' + rec + "%</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Process Intensification:</strong> Microflow S/V ≈ 200× Batch • " + solvMeta.label + "</span>" +
          '<span class="mono">Flow ' + rate.toFixed(1) + "× • Cat. Loop " + rec + "%</span>"
        );
      }

      setLabChallenge(
        "Switch from hazardous <strong>DCM / DMF</strong> with 0% recovery to <strong>Water / Ethanol</strong> with <strong>94% Catalyst Recycle</strong> to compare waste-drum buildup.",
        "Try!",
        function() {
          document.getElementById("emGreenMode").value = "flow";
          document.getElementById("emGreenFlowBox").style.display = "block";
          document.getElementById("emGreenPhotoBox").style.display = "none";
          document.getElementById("emGreenSolvent").value = "water";
          document.getElementById("emGreenRec").value = "94";
          document.getElementById("emGreenRecNum").value = "94";
          vlabState.lastDomSyncMs = 0;
          renderActiveVLab();
        }
      );

      document.getElementById("labConceptTitle").textContent = "Continuous-Flow Microreactor vs. Stirred Batch";
      document.getElementById("labConceptText").textContent =
        "High surface-to-volume microchannels eliminate batch thermal hot spots, while inline catalyst recycling and greener solvents cut process mass intensity.";

      const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 64) * 0.48 } : { x: 20, y: 30, w: W * 0.42, h: H - 56 };
      const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 26, w: W - 40, h: (H - 64) * 0.48 } : { x: W * 0.48, y: 30, w: W * 0.48, h: H - 56 };

      ctx.fillStyle = textColor;
      ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText("Stirred Batch Flask (Hot-Spot)", s1.x, s1.y - 8);
      ctx.fillText("Continuous Microflow + Recycle", s2.x, s2.y - 8);

      const tankX = s1.x + 12, tankY = s1.y + 18, tankW = s1.w * 0.56, tankH = s1.h - 32;
      const hotGrad = ctx.createRadialGradient(tankX + tankW / 2, tankY + tankH * 0.55, 4, tankX + tankW / 2, tankY + tankH * 0.55, tankW * 0.65);
      hotGrad.addColorStop(0, "rgba(239, 68, 68, 0.42)");
      hotGrad.addColorStop(1, solv === "dcm" ? "rgba(239, 68, 68, 0.14)" : "rgba(245, 158, 11, 0.10)");
      ctx.fillStyle = hotGrad;
      ctx.fillRect(tankX, tankY, tankW, tankH);
      ctx.strokeStyle = textColor;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(tankX, tankY, tankW, tankH);

      const impX = tankX + tankW / 2, impY = tankY + tankH * 0.6;
      const bladeW = 18 * Math.cos(emSimState.t * 5);
      ctx.strokeStyle = textColor;
      ctx.beginPath(); ctx.moveTo(impX, tankY - 8); ctx.lineTo(impX, impY);
      ctx.moveTo(impX - bladeW, impY); ctx.lineTo(impX + bladeW, impY); ctx.stroke();

      emSimState.flowParts.slice(0, 10).forEach(function(p) {
        const px = impX + Math.cos(p.ang) * (tankW * 0.36 * p.rad);
        const py = impY + Math.sin(p.ang) * (tankH * 0.28 * p.rad);
        ctx.fillStyle = p.isCat ? "#f59e0b" : solvMeta.col;
        ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
      });

      const drumX = tankX + tankW + 14, drumW = Math.max(26, s1.w - tankW - 34), drumH = tankH * 0.72, drumY = tankY + tankH - drumH;
      ctx.strokeStyle = textColor; ctx.strokeRect(drumX, drumY, drumW, drumH);
      const bFillH = drumH * emSimState.batchWaste;
      ctx.fillStyle = solvMeta.col;
      ctx.fillRect(drumX + 2, drumY + drumH - bFillH, drumW - 4, bFillH);
      ctx.fillStyle = textColor; ctx.font = "600 9px Inter, sans-serif";
      ctx.fillText("Waste", drumX, drumY - 5);

      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

      const chL = s2.x + 18, chR = s2.x + s2.w - 64;
      const y1 = s2.y + s2.h * 0.24, y2 = s2.y + s2.h * 0.50, y3 = s2.y + s2.h * 0.76;

      ctx.fillStyle = "rgba(22, 163, 74, 0.08)";
      ctx.fillRect(chL - 6, y1 - 12, (chR - chL) + 12, (y3 - y1) + 24);

      ctx.strokeStyle = textColor;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(chL, y1); ctx.lineTo(chR, y1); ctx.lineTo(chR, y2); ctx.lineTo(chL, y2); ctx.lineTo(chL, y3); ctx.lineTo(chR, y3);
      ctx.stroke();

      ctx.strokeStyle = ptState.darkMode ? "#1e293b" : "#f1f5f9";
      ctx.lineWidth = 5;
      ctx.stroke();

      if (rec > 5) {
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(chR, y3); ctx.lineTo(chR + 12, y3); ctx.lineTo(chR + 12, y1 - 16); ctx.lineTo(chL, y1 - 16); ctx.lineTo(chL, y1);
        ctx.stroke();
        ctx.restore();
      }

      function flowPtXY(s) {
        if (s < 0.30) return [chL + (s / 0.30) * (chR - chL), y1];
        if (s < 0.36) return [chR, y1 + ((s - 0.30) / 0.06) * (y2 - y1)];
        if (s < 0.66) return [chR - ((s - 0.36) / 0.30) * (chR - chL), y2];
        if (s < 0.72) return [chL, y2 + ((s - 0.66) / 0.06) * (y3 - y2)];
        return [chL + ((s - 0.72) / 0.28) * (chR - chL), y3];
      }

      emSimState.flowParts.forEach(function(p) {
        const xy = flowPtXY(p.s);
        ctx.fillStyle = p.isCat && rec > 5 ? "#f59e0b" : (p.s < 0.35 ? (p.lane === 0 ? "#2563eb" : "#d97706") : "#16a34a");
        ctx.beginPath(); ctx.arc(xy[0], xy[1], 3.8, 0, Math.PI * 2); ctx.fill();
      });

      const fDrumX = chR + 20, fDrumW = Math.max(24, s2.x + s2.w - fDrumX - 10), fDrumH = s2.h * 0.56, fDrumY = s2.y + s2.h - fDrumH - 12;
      ctx.strokeStyle = textColor; ctx.lineWidth = 1.6; ctx.strokeRect(fDrumX, fDrumY, fDrumW, fDrumH);
      const fFillH = fDrumH * emSimState.flowWaste;
      ctx.fillStyle = solvMeta.col;
      ctx.fillRect(fDrumX + 2, fDrumY + fDrumH - fFillH, fDrumW - 4, fFillH);
      ctx.fillStyle = textColor; ctx.font = "600 9px Inter, sans-serif";
      ctx.fillText("Waste", fDrumX, fDrumY - 5);

      vlabState.hoverSolver = function(px, py) {
        if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
          return { x: impX, y: impY, dotColor: "#ef4444", padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: ["Batch Reactor (" + solvMeta.label + ")", "Poor S/V heat dissipation • Waste ~" + Math.round(emSimState.batchWaste * 100) + "%"] };
        }
        if (px >= s2.x && px <= s2.x + s2.w && py >= s2.y && py <= s2.y + s2.h) {
          return { x: (chL + chR) / 2, y: y2, dotColor: "#16a34a", padL: s2.x, padR: W - (s2.x + s2.w), padT: s2.y, padB: H - (s2.y + s2.h), lines: ["Microflow Channel (" + rate.toFixed(1) + "×)", "Catalyst recycle " + rec + "% • Waste ~" + Math.round(emSimState.flowWaste * 100) + "%"] };
        }
        return null;
      };
      return;
    }

    const light = document.getElementById("emGreenLight")?.value || "uv";
    const cat = document.getElementById("emGreenCat")?.value || "tio2";
    const ePh = light === "uv" ? 3.40 : 2.70;
    const eGap = cat === "tio2" ? 3.20 : 2.50;
    const active = ePh >= eGap;

    if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      let fadedSum = 0;
      emSimState.photoDyes.forEach(function(d) { fadedSum += (1 - d.fade); });
      const clrPct = Math.round((fadedSum / emSimState.photoDyes.length) * 100);
      const badge = active
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Active (•OH Mineralization)</span>"
        : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Inactive (E_hν &lt; E_g)</span>";
      document.getElementById("emReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Photocatalysis</span>' + badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Photon vs. Bandgap</div><div class="res-metric-val">' + ePh.toFixed(2) + " / " + eGap.toFixed(2) + ' eV</div><div class="res-metric-sub">' + (active ? "e⁻/h⁺ pairs excited" : "Photons pass through") + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Dye Mineralized</div><div class="res-metric-val">' + (active ? clrPct : 0) + '%</div><div class="res-metric-sub">' + (active ? "CO₂ + H₂O formed" : "Requires UV or N-TiO₂") + "</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>Semiconductor:</strong> " + (cat === "tio2" ? "TiO₂" : "N-TiO₂") + " + hν → e⁻ + h⁺ → •OH radicals</span>" +
        '<span class="mono">E(hν) = ' + ePh.toFixed(2) + " eV vs E<sub>g</sub> = " + eGap.toFixed(2) + " eV</span>"
      );
    }

    setLabChallenge(
      "Switch pristine <strong>TiO₂ (3.2 eV)</strong> from UV to <strong>Visible Light</strong> to see degradation stop, then enable <strong>N-TiO₂ (2.5 eV)</strong> to restore solar activity.",
      "Try!",
      function() {
        document.getElementById("emGreenMode").value = "photo";
        document.getElementById("emGreenFlowBox").style.display = "none";
        document.getElementById("emGreenPhotoBox").style.display = "block";
        document.getElementById("emGreenLight").value = "vis";
        document.getElementById("emGreenCat").value = "tio2";
        vlabState.lastDomSyncMs = 0;
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "Solar Photocatalytic Dye Mineralization";
    document.getElementById("labConceptText").textContent =
      "Photons with E(hν) ≥ E(bandgap) excite electron–hole pairs in the catalyst bed, generating hydroxyl radicals (•OH) that mineralize organic dyes into CO₂ and H₂O.";

    const rx = 24, ry = 30, rw = W - 48, rh = H - 56;
    const bedY = ry + rh * 0.76;

    ctx.fillStyle = active ? "rgba(56, 189, 248, 0.14)" : "rgba(37, 99, 235, 0.24)";
    ctx.fillRect(rx, ry + rh * 0.14, rw, bedY - (ry + rh * 0.14));

    ctx.fillStyle = cat === "ntio2" ? (ptState.darkMode ? "#78350f" : "#fde68a") : (ptState.darkMode ? "#334155" : "#e2e8f0");
    ctx.fillRect(rx, bedY, rw, ry + rh - bedY);

    ctx.strokeStyle = textColor;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(rx, ry, rw, rh);

    ctx.fillStyle = textColor;
    ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText((cat === "ntio2" ? "N-Doped TiO₂ Bed (Eg = 2.5 eV)" : "Pristine TiO₂ Bed (Eg = 3.2 eV)"), rx + 10, bedY + 18);

    const phCol = light === "uv" ? "#8b5cf6" : "#eab308";
    emSimState.photoPhotons.forEach(function(ph) {
      const px = rx + ph.x * rw;
      const py = ry + ph.y * rh;
      ctx.strokeStyle = phCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k <= 14; k++) {
        const yy = py - k;
        const xx = px + Math.sin(k * 0.9) * 3.5;
        if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    });

    emSimState.photoDyes.forEach(function(d) {
      const dx = rx + d.x * rw;
      const dy = ry + d.y * rh;
      ctx.fillStyle = "rgba(37, 99, 235, " + d.fade.toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(dx, dy, 6.5, 0, Math.PI * 2); ctx.fill();
    });

    if (active) {
      emSimState.photoBubbles.forEach(function(b) {
        const bx = rx + b.x * rw;
        const by = bedY - b.life * (bedY - ry - 18);
        ctx.fillStyle = b.kind === "rad" ? "rgba(245, 158, 11, " + (1 - b.life).toFixed(2) + ")" : "rgba(226, 232, 240, " + (1 - b.life).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(bx, by, b.kind === "rad" ? 3.2 : 4.2, 0, Math.PI * 2); ctx.fill();
      });
    }

    vlabState.hoverSolver = function(px, py) {
      if (px < rx || px > rx + rw || py < ry || py > ry + rh) return null;
      return {
        x: rx + rw * 0.5, y: bedY, dotColor: phCol, padL: rx, padR: W - (rx + rw), padT: ry, padB: H - (ry + rh),
        lines: ["Light: " + ePh.toFixed(2) + " eV • Catalyst Eg: " + eGap.toFixed(2) + " eV", active ? "e⁻/h⁺ excited → •OH radicals active" : "Blocked: Photon energy < Bandgap"]
      };
    };
  }

  function renderEmChemBio(ctx, W, H, textColor, gridColor) {
    const cbMode = document.getElementById("emCbMode")?.value || "click";
    const isNarrow = W < 460;
    const now = performance.now();

    if (cbMode === "click") {
      const clickType = document.getElementById("emCbClickType")?.value || "cuaac";
      const env = document.getElementById("emCbEnv")?.value || "livecell";
      const probePct = Math.max(20, parseFloat(document.getElementById("emCbProbeNum")?.value) || 70);
      const nActiveProbes = Math.max(2, Math.round((probePct / 100) * emSimState.cbProbes.length));
      const labeledCnt = emSimState.cbTargets.filter(function(t) { return t.labeled; }).length;
      const labeledPct = Math.round((labeledCnt / emSimState.cbTargets.length) * 100);
      const toxic = clickType === "cuaac" && env === "livecell";

      if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const badge = toxic
          ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Cu(I) ROS Cytotoxicity</span>"
          : '<span class="lab-status-pill ok">' + UI_ICONS.check + (clickType === "spaac" ? " Biocompatible (Cu-Free)" : " Clean In Vitro Labeling") + "</span>";
        document.getElementById("emReadout").innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Click Status</span>' + badge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Targets Labeled</div><div class="res-metric-val">' + labeledPct + '%</div><div class="res-metric-sub">' + labeledCnt + " / " + emSimState.cbTargets.length + " triazoles</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">' + (env === "livecell" ? "Cell Viability" : "Medium") + '</div><div class="res-metric-val">' + (env === "livecell" ? Math.round(emSimState.cbHealth) + "%" : "Buffer") + '</div><div class="res-metric-sub">' + (clickType === "spaac" ? "Ring-strained DBCO" : "Cu⁺ catalyzed") + "</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>" + (clickType === "spaac" ? "SPAAC:" : "CuAAC:") + "</strong> R–N<sub>3</sub> + " + (clickType === "spaac" ? "DBCO–Dye → Triazole (No Cu⁺)" : "Alkyne–Dye + Cu⁺ → Triazole") + "</span>" +
          '<span class="mono">' + labeledPct + "% labeled" + (env === "livecell" ? " • Viability " + Math.round(emSimState.cbHealth) + "%" : "") + "</span>"
        );
      }

      setLabChallenge(
        "Run <strong>CuAAC</strong> inside <strong>Live Cell Cytoplasm</strong> to watch Cu⁺ trigger oxidative ROS damage, then switch to copper-free <strong>SPAAC (DBCO)</strong>.",
        "Try!",
        function() {
          document.getElementById("emCbMode").value = "click";
          document.getElementById("emCbClickBox").style.display = "block";
          document.getElementById("emCbProtacBox").style.display = "none";
          document.getElementById("emCbClickType").value = "spaac";
          document.getElementById("emCbEnv").value = "livecell";
          resetEmSimulation();
          renderActiveVLab();
        }
      );

      document.getElementById("labConceptTitle").textContent = "Bioorthogonal Click Chemistry (CuAAC vs. SPAAC)";
      document.getElementById("labConceptText").textContent =
        "Azide-tagged biomolecules react selectively with alkynes to light up fluorescent triazoles; strain-promoted DBCO eliminates cytotoxic Cu(I) catalysts in living cells.";

      const bx = 24, by = 30, bw = W - 48, bh = H - 56;
      ctx.fillStyle = toxic
        ? "rgba(239, 68, 68, " + (0.08 + (100 - emSimState.cbHealth) * 0.0022).toFixed(2) + ")"
        : (env === "livecell" ? "rgba(16, 185, 129, 0.08)" : "rgba(59, 130, 246, 0.06)");
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, env === "livecell" ? 28 : 8);
      else ctx.rect(bx, by, bw, bh);
      ctx.fill();

      ctx.strokeStyle = toxic ? "#ef4444" : (env === "livecell" ? "#10b981" : textColor);
      ctx.lineWidth = env === "livecell" ? 2.4 : 1.6;
      ctx.stroke();

      ctx.fillStyle = textColor;
      ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText(env === "livecell" ? "Live Cell Membrane (Azide –N₃ Biomolecules)" : "Cell-Free Buffer Vessel", bx + 12, by - 8);

      if (clickType === "cuaac") {
        for (let c = 0; c < 6; c++) {
          const cx = bx + (0.15 + 0.7 * ((Math.sin(emSimState.t * 0.9 + c * 1.7) + 1) / 2)) * bw;
          const cy = by + (0.18 + 0.64 * ((Math.cos(emSimState.t * 1.1 + c * 2.1) + 1) / 2)) * bh;
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
          ctx.font = "700 8px Inter, sans-serif";
          ctx.fillText("Cu⁺", cx + 6, cy + 3);
        }
      }

      if (toxic) {
        emSimState.cbRos.forEach(function(r) {
          const rx = bx + r.x * bw, ry = by + r.y * bh;
          ctx.fillStyle = "rgba(239, 68, 68, " + (1 - r.life * 0.5).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(rx, ry, 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.font = "700 8px Inter, sans-serif";
          ctx.fillText("ROS", rx + 5, ry + 3);
        });
      }

      for (let j = 0; j < nActiveProbes; j++) {
        const pr = emSimState.cbProbes[j];
        const px = bx + pr.x * bw, py = by + pr.y * bh;
        ctx.strokeStyle = clickType === "spaac" ? "#16a34a" : "#2563eb";
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (clickType === "spaac") ctx.arc(px, py, 6, 0, Math.PI * 2);
        else { ctx.moveTo(px - 6, py); ctx.lineTo(px + 6, py); }
        ctx.stroke();
        ctx.fillStyle = "#4ade80";
        ctx.beginPath(); ctx.arc(px + 7, py, 3, 0, Math.PI * 2); ctx.fill();
      }

      emSimState.cbTargets.forEach(function(t) {
        const tx = bx + t.x * bw, ty = by + t.y * bh;
        if (t.labeled) {
          ctx.fillStyle = "rgba(74, 222, 128, " + (0.38 * t.glow).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(tx, ty, 15, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = t.labeled ? "#16a34a" : (ptState.darkMode ? "#60a5fa" : "#1d4ed8");
        ctx.beginPath(); ctx.arc(tx, ty, 8.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 8px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(t.labeled ? "★" : "N₃", tx, ty + 3);
        ctx.textAlign = "left";
      });

      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        return {
          x: bx + bw * 0.5, y: by + bh * 0.5, dotColor: toxic ? "#ef4444" : "#16a34a", padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh),
          lines: [labeledCnt + "/" + emSimState.cbTargets.length + " targets clicked (" + clickType.toUpperCase() + ")", toxic ? "Cu(I) generating ROS — viability " + Math.round(emSimState.cbHealth) + "%" : "Zero ROS toxicity"]
        };
      };
      return;
    }

    const dose = Math.max(5, Math.min(100, parseFloat(document.getElementById("emCbDoseNum")?.value) || 25));
    const linker = document.getElementById("emCbLinker")?.value || "opt";
    const u = dose / 25;
    const bell = Math.pow((2 * u) / (1 + u * u), 2);
    const ternaryPct = Math.round(bell * (linker === "opt" ? 96 : 28));
    const nTernary = Math.round((ternaryPct / 100) * emSimState.cbPairs.length);
    const isHook = dose > 55 && linker === "opt";

    if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const badge = linker === "poor"
        ? '<span class="lab-status-pill warn">Poor Linker Fit (α &lt; 1)</span>'
        : (isHook
          ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Hook Effect (Binary Saturation)</span>"
          : (ternaryPct >= 65
            ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Optimal Ternary Complex</span>"
            : '<span class="lab-status-pill warn">Sub-Threshold Dose</span>'));
      document.getElementById("emReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Degradation State</span>' + badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Ternary Complex</div><div class="res-metric-val">' + ternaryPct + '%</div><div class="res-metric-sub">Dose = ' + dose + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">POI Degraded</div><div class="res-metric-val">' + emSimState.cbDegraded + '</div><div class="res-metric-sub">' + (isHook ? "Binary traps block E3" : "26S Proteasome active") + "</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>Ternary Bridge:</strong> POI + PROTAC + E3 ⇌ [POI–PROTAC–E3] → Ub → 26S</span>" +
        '<span class="mono">Ternary ' + ternaryPct + "% • Degraded " + emSimState.cbDegraded + "</span>"
      );
    }

    setLabChallenge(
      "Push PROTAC dose to <strong>95%</strong> to trigger the <strong>Hook Effect</strong> (excess PROTAC caps POI and E3 separately), then drop back to <strong>25%</strong> to restore degradation.",
      "Try!",
      function() {
        document.getElementById("emCbMode").value = "protac";
        document.getElementById("emCbClickBox").style.display = "none";
        document.getElementById("emCbProtacBox").style.display = "block";
        document.getElementById("emCbDose").value = "95";
        document.getElementById("emCbDoseNum").value = "95";
        document.getElementById("emCbLinker").value = "opt";
        vlabState.lastDomSyncMs = 0;
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "PROTAC Targeted Protein Degradation & The Hook Effect";
    document.getElementById("labConceptText").textContent =
      "Bifunctional PROTACs recruit an E3 ligase to ubiquitinate a target protein for 26S proteasome destruction; excess dose saturates both binding pockets into inactive binary complexes.";

    const arena = isNarrow ? { x: 20, y: 26, w: W - 40, h: H * 0.56 } : { x: 20, y: 30, w: W * 0.66, h: H - 56 };
    const protBox = isNarrow ? { x: 20, y: arena.y + arena.h + 24, w: W - 40, h: H * 0.28 } : { x: arena.x + arena.w + 18, y: 30, w: W - (arena.x + arena.w + 38), h: H - 56 };

    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(arena.x, arena.y, arena.w, arena.h);
    ctx.strokeRect(protBox.x, protBox.y, protBox.w, protBox.h);

    ctx.fillStyle = textColor;
    ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText(isHook ? "Cytoplasm (Hook Effect: Binary Saturation)" : "Cytoplasm (POI + PROTAC + E3)", arena.x, arena.y - 8);
    ctx.fillText("26S Proteasome", protBox.x, protBox.y - 8);

    const pCx = protBox.x + protBox.w / 2, pCy = protBox.y + protBox.h / 2;
    const pRad = Math.min(protBox.w, protBox.h) * 0.30;
    ctx.save();
    ctx.translate(pCx, pCy);
    ctx.rotate(emSimState.t * (nTernary > 0 ? 1.8 : 0.3));
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 6;
    ctx.setLineDash([8, 5]);
    ctx.beginPath(); ctx.arc(0, 0, pRad, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    if (nTernary > 0) {
      emSimState.cbShreds.forEach(function(sh, idx) {
        const sx = pCx + (idx % 2 === 0 ? 1 : -1) * sh.life * pRad * 1.1;
        const sy = pCy + (sh.vy * 4) * sh.life * pRad;
        ctx.fillStyle = "rgba(96, 165, 250, " + (1 - sh.life).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(sx, sy, 2.8, 0, Math.PI * 2); ctx.fill();
      });
    }

    function drawDumbbell(x, y) {
      ctx.strokeStyle = "#16a34a";
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y); ctx.stroke();
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath(); ctx.arc(x - 8, y, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 8, y, 3.5, 0, Math.PI * 2); ctx.fill();
    }

    emSimState.cbPairs.forEach(function(pr, idx) {
      if (idx < nTernary) {
        const prog = pr.ubProgress;
        const startX = arena.x + pr.x * arena.w;
        const startY = arena.y + pr.y * arena.h;
        const tx = startX + (pCx - startX) * prog;
        const ty = startY + (pCy - startY) * prog;
        const scale = Math.max(0.3, 1 - Math.max(0, prog - 0.72) * 2.5);

        ctx.save();
        ctx.translate(tx, ty);
        ctx.scale(scale, scale);
        ctx.fillStyle = "#2563eb";
        ctx.beginPath(); ctx.arc(-14, 0, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#7c3aed";
        ctx.beginPath(); ctx.arc(14, 0, 9, 0, Math.PI * 2); ctx.fill();
        drawDumbbell(0, 0);

        const nUb = Math.min(3, Math.floor(prog * 4));
        for (let uIdx = 0; uIdx < nUb; uIdx++) {
          ctx.fillStyle = "#facc15";
          ctx.beginPath(); ctx.arc(-14, -13 - uIdx * 7, 3.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      } else {
        const px = arena.x + pr.x * arena.w;
        const py = arena.y + pr.y * arena.h;
        ctx.fillStyle = "#2563eb";
        ctx.beginPath(); ctx.arc(px - 18, py, 8.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#7c3aed";
        ctx.beginPath(); ctx.arc(px + 22, py + 12, 8.5, 0, Math.PI * 2); ctx.fill();
        if (isHook) {
          drawDumbbell(px - 7, py);
          drawDumbbell(px + 11, py + 12);
        }
      }
    });

    vlabState.hoverSolver = function(px, py) {
      if (px >= arena.x && px <= arena.x + arena.w && py >= arena.y && py <= arena.y + arena.h) {
        return {
          x: arena.x + arena.w * 0.5, y: arena.y + arena.h * 0.5, dotColor: isHook ? "#ef4444" : "#16a34a", padL: arena.x, padR: W - (arena.x + arena.w), padT: arena.y, padB: H - (arena.y + arena.h),
          lines: ["PROTAC Dose: " + dose + "% • Ternary: " + ternaryPct + "%", isHook ? "Hook Effect: Binary complexes block E3 bridging" : "Optimal bridging recruits E3 & Ubiquitin"]
        };
      }
      if (px >= protBox.x && px <= protBox.x + protBox.w && py >= protBox.y && py <= protBox.y + protBox.h) {
        return {
          x: pCx, y: pCy, dotColor: "#d97706", padL: protBox.x, padR: W - (protBox.x + protBox.w), padT: protBox.y, padB: H - (protBox.y + protBox.h),
          lines: ["26S Proteasome", "Total Degraded: " + emSimState.cbDegraded + " target proteins"]
        };
      }
      return null;
    };
  }

  function renderEmCompChem(ctx, W, H, textColor, gridColor) {
    if (!emSimState.ccAtoms.length) initEmCompChem();
    const mode = document.getElementById("emCompMode")?.value || "opt";
    const sys = document.getElementById("emCompSys")?.value || "water_cluster";
    const solv = document.getElementById("emCompSolv")?.value || "vacuum";
    const targetT = Math.max(50, Math.min(600, parseFloat(document.getElementById("emCompTempNum")?.value) || 300));
    const isNarrow = W < 460;
    const now = performance.now();
    const converged = mode === "opt" && emSimState.ccFrms < 0.25 && emSimState.ccClashes === 0;

    if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const badge = mode === "opt"
        ? (converged
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Converged (Min. Energy)</span>"
          : '<span class="lab-status-pill warn">Relaxing Forces (||F|| = ' + emSimState.ccFrms.toFixed(2) + ")</span>")
        : '<span class="lab-status-pill ok">' + UI_ICONS.check + " MD Running (" + Math.round(emSimState.ccTinst) + " K)</span>";

      document.getElementById("emReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Force Field</span>' + badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Potential Energy</div><div class="res-metric-val">' + emSimState.ccEpot.toFixed(1) + ' kJ/mol</div><div class="res-metric-sub">' + (solv === "water" ? "Implicit ε = 78.4" : "Vacuum ε = 1.0") + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">' + (sys === "water_cluster" ? "H-Bonds / Clashes" : "RMS Force / Clashes") + '</div><div class="res-metric-val">' + (sys === "water_cluster" ? (emSimState.ccHBonds + " / " + emSimState.ccClashes) : (emSimState.ccFrms.toFixed(2) + " / " + emSimState.ccClashes)) + '</div><div class="res-metric-sub">' + (mode === "md" ? "Target T = " + targetT + " K" : "Gradient ||F||") + "</div></div>" +
        "</div>";

      setLabDynamicEq(
        "<span><strong>Force Field:</strong> E<sub>tot</sub> = E<sub>bond</sub> + E<sub>angle</sub> + E<sub>LJ</sub> + E<sub>elec</sub></span>" +
        '<span class="mono">||F|| = ' + emSimState.ccFrms.toFixed(2) + " • E<sub>pot</sub> = " + emSimState.ccEpot.toFixed(1) + " kJ/mol</span>"
      );
    }

    setLabChallenge(
      "Click <strong>Apply Steric Strain</strong> in <strong>Geometry Optimization</strong> to watch red gradient vectors relax the structure, then switch to <strong>MD</strong> at <strong>550 K</strong>.",
      "Try!",
      function() {
        document.getElementById("emCompMode").value = "opt";
        document.getElementById("emCompTempBox").style.display = "none";
        document.getElementById("emCompSys").value = "strained_chain";
        initEmCompChem(true);
        vlabState.lastDomSyncMs = 0;
        renderActiveVLab();
      }
    );

    document.getElementById("labConceptTitle").textContent = "Force-Field Geometry Optimization & Molecular Dynamics";
    document.getElementById("labConceptText").textContent =
      "Geometry optimization follows negative energy gradients (red arrows) down to a local minimum, whereas MD integrates Newton's equations under thermal kinetic energy.";

    const boxSize = isNarrow ? Math.min(W - 40, H * 0.54) : Math.min(W * 0.54, H - 56);
    const box = { x: isNarrow ? (W - boxSize) / 2 : 20, y: 28, w: boxSize, h: boxSize };
    const gauge = isNarrow
      ? { x: 20, y: box.y + box.h + 24, w: W - 40, h: H - (box.y + box.h + 36) }
      : { x: box.x + box.w + 22, y: 28, w: W - (box.x + box.w + 42), h: boxSize };

    ctx.fillStyle = solv === "water" ? "rgba(56, 189, 248, 0.08)" : "rgba(148, 163, 184, 0.05)";
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(box.x, box.y, box.w, box.h);

    ctx.fillStyle = textColor;
    ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText(mode === "opt" ? "Energy Minimization Box" : "MD Simulation Cell (" + targetT + " K)", box.x, box.y - 8);
    ctx.fillText("Convergence & Energy Gauges", gauge.x, gauge.y - 8);

    const atoms = emSimState.ccAtoms;
    const toBx = function(nx) { return box.x + nx * box.w; };
    const toBy = function(ny) { return box.y + ny * box.h; };

    if (sys === "water_cluster") {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#06b6d4";
      ctx.lineWidth = 1.8;
      for (let i = 0; i < atoms.length; i++) {
        for (let j = i + 1; j < atoms.length; j++) {
          const a1 = atoms[i], a2 = atoms[j];
          if (a1.mol !== a2.mol && a1.el !== a2.el) {
            const d = Math.hypot(a2.x - a1.x, a2.y - a1.y);
            if (d >= 0.105 && d < 0.21) {
              ctx.beginPath(); ctx.moveTo(toBx(a1.x), toBy(a1.y)); ctx.lineTo(toBx(a2.x), toBy(a2.y)); ctx.stroke();
            }
          }
        }
      }
      ctx.restore();
    }

    ctx.strokeStyle = textColor;
    ctx.lineWidth = 2.6;
    emSimState.ccBonds.forEach(function(b) {
      const a1 = atoms[b.a], a2 = atoms[b.b];
      ctx.beginPath(); ctx.moveTo(toBx(a1.x), toBy(a1.y)); ctx.lineTo(toBx(a2.x), toBy(a2.y)); ctx.stroke();
    });

    const elCol = { O: "#dc2626", H: "#e2e8f0", C: ptState.darkMode ? "#38bdf8" : "#1e293b", Br: "#991b1b", Cl: "#16a34a" };
    atoms.forEach(function(a) {
      const ax = toBx(a.x), ay = toBy(a.y);
      const r = a.el === "H" ? 6.5 : 10;

      if (mode === "opt") {
        const fMag = Math.hypot(a.fx, a.fy);
        if (fMag > 0.2) {
          const len = Math.min(28, fMag * 2.2);
          const tx = ax + (a.fx / fMag) * len, ty = ay + (a.fy / fMag) * len;
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(tx, ty); ctx.stroke();
        }
      }

      ctx.fillStyle = elCol[a.el] || "#64748b";
      ctx.beginPath(); ctx.arc(ax, ay, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ptState.darkMode ? "#0f172a" : "#334155";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = a.el === "H" ? "#0f172a" : "#ffffff";
      ctx.font = "700 8.5px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(a.el, ax, ay + 3);
      ctx.textAlign = "left";
    });

    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(gauge.x, gauge.y, gauge.w, gauge.h);

    const bars = [
      { label: "Potential Energy", val: Math.max(0, Math.min(1, (emSimState.ccEpot + 20) / 140)), text: emSimState.ccEpot.toFixed(1) + " kJ/mol", col: "#2563eb" },
      { label: mode === "opt" ? "RMS Force ||F||" : "Instantaneous Temp", val: mode === "opt" ? Math.min(1, emSimState.ccFrms / 10) : Math.min(1, emSimState.ccTinst / 600), text: mode === "opt" ? emSimState.ccFrms.toFixed(2) : (Math.round(emSimState.ccTinst) + " K"), col: converged ? "#16a34a" : "#ef4444" },
      { label: sys === "water_cluster" ? "H-Bond Network" : "Steric Clashes", val: sys === "water_cluster" ? Math.min(1, emSimState.ccHBonds / 6) : Math.min(1, emSimState.ccClashes / 4), text: sys === "water_cluster" ? (emSimState.ccHBonds + " active") : (emSimState.ccClashes + " clashes"), col: sys === "water_cluster" ? "#06b6d4" : "#f59e0b" }
    ];

    const rowH = Math.min(48, (gauge.h - 16) / 3);
    bars.forEach(function(b, idx) {
      const by = gauge.y + 14 + idx * rowH;
      const bw = gauge.w - 28;
      ctx.fillStyle = textColor;
      ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText(b.label + ": " + b.text, gauge.x + 14, by);
      ctx.fillStyle = gridColor;
      ctx.fillRect(gauge.x + 14, by + 6, bw, 9);
      ctx.fillStyle = b.col;
      ctx.fillRect(gauge.x + 14, by + 6, Math.max(4, bw * b.val), 9);
    });

    vlabState.hoverSolver = function(px, py) {
      if (px < box.x || px > box.x + box.w || py < box.y || py > box.y + box.h) return null;
      let best = null, bestD = 22;
      atoms.forEach(function(a) {
        const d = Math.hypot(px - toBx(a.x), py - toBy(a.y));
        if (d < bestD) { bestD = d; best = a; }
      });
      if (!best) return null;
      const fMag = Math.hypot(best.fx, best.fy);
      return {
        x: toBx(best.x), y: toBy(best.y), dotColor: "#ef4444", padL: box.x, padR: W - (box.x + box.w), padT: box.y, padB: H - (box.y + box.h),
        lines: ["Atom: " + best.el + " (q = " + best.q + ")", "Force ||F|| = " + fMag.toFixed(2)]
      };
    };
  }

  function renderEmergingLab(ctx, W, H, textColor, gridColor) {
    const sub = vlabState.emSub || "compchem";
    if (sub === "nano") { renderEmNano(ctx, W, H, textColor, gridColor); return; }
    if (sub === "greenchem") { renderEmGreen(ctx, W, H, textColor, gridColor); return; }
    if (sub === "chembio") { renderEmChemBio(ctx, W, H, textColor, gridColor); return; }
    renderEmCompChem(ctx, W, H, textColor, gridColor);
  }

  const bioVizState = {
    ready: false,
    lastSub: "",
    lastMutAnomer: "",
    carbT: 0,
    carbSugars: [],
    carbEnzs: [],
    carbMuts: [],
    lipidsTop: [],
    lipidsBot: [],
    lipWaters: [],
    lipProbes: [],
    enzMols: [],
    enzSubs: [],
    enzInhs: [],
    enzProds: [],
    naTemp: 55,
    naDir: 1,
    naAutoSweep: true
  };

  function initBioViz() {
    bioVizState.ready = true;
    bioVizState.lastSub = vlabState.bioSub || "carbs";
    bioVizState.carbT = 0;

    bioVizState.carbSugars = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i * 2.15) % (Math.PI * 2);
      bioVizState.carbSugars.push({
        x: 0.14 + ((i * 0.25) % 0.72),
        y: 0.18 + ((i * 0.31) % 0.56),
        vx: Math.cos(ang) * 0.075,
        vy: Math.sin(ang) * 0.075,
        cleaved: false,
        flash: 0
      });
    }

    bioVizState.carbEnzs = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i * 1.65 + 0.4) % (Math.PI * 2);
      bioVizState.carbEnzs.push({
        x: 0.16 + ((i * 0.19) % 0.68),
        y: 0.22 + ((i * 0.29) % 0.54),
        vx: Math.cos(ang) * 0.15,
        vy: Math.sin(ang) * 0.15
      });
    }

    const initAnomer = document.getElementById("bioMutAnomer")?.value || "alpha";
    bioVizState.carbMuts = [];
    for (let i = 0; i < 10; i++) {
      const ang = (i * 2.0 + 0.3) % (Math.PI * 2);
      bioVizState.carbMuts.push({
        x: 0.12 + ((i * 0.23) % 0.76),
        y: 0.18 + ((i * 0.27) % 0.58),
        vx: Math.cos(ang) * 0.09,
        vy: Math.sin(ang) * 0.09,
        form: initAnomer,
        openTimer: 0,
        nextFlipIn: 0.45 + i * 0.28,
        flipSeq: i
      });
    }

    bioVizState.lipidsTop = [];
    bioVizState.lipidsBot = [];
    for (let i = 0; i < 12; i++) {
      bioVizState.lipidsTop.push({ xFrac: (i + 0.5) / 12, phase: i * 0.62, dir: 1 });
      bioVizState.lipidsBot.push({ xFrac: (i + 0.5) / 12, phase: i * 0.78 + 1.1, dir: -1 });
    }
    bioVizState.lipWaters = [];
    for (let i = 0; i < 12; i++) {
      const isTop = i < 6;
      bioVizState.lipWaters.push({
        x: 0.08 + ((i * 0.17) % 0.84),
        y: isTop ? (0.06 + (i % 3) * 0.04) : (0.84 + (i % 3) * 0.04),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.09),
        vy: ((i % 3 === 0 ? 1 : -1) * 0.05),
        top: isTop
      });
    }
    bioVizState.lipProbes = [];
    for (let i = 0; i < 4; i++) {
      bioVizState.lipProbes.push({
        x: 0.18 + i * 0.21,
        y: i % 2 === 0 ? 0.10 : 0.90,
        vx: ((i % 2 === 0 ? 1 : -1) * 0.06),
        vy: (i % 2 === 0 ? 0.16 : -0.16)
      });
    }

    bioVizState.enzMols = [
      { x: 0.28, y: 0.30, vx: 0.03, vy: 0.02, state: "free", timer: 0, rState: 0, flash: 0 },
      { x: 0.68, y: 0.32, vx: -0.03, vy: 0.025, state: "free", timer: 0, rState: 0, flash: 0 },
      { x: 0.30, y: 0.66, vx: 0.025, vy: -0.03, state: "free", timer: 0, rState: 0, flash: 0 },
      { x: 0.68, y: 0.66, vx: -0.025, vy: -0.025, state: "free", timer: 0, rState: 0, flash: 0 }
    ];
    bioVizState.enzSubs = [];
    for (let i = 0; i < 14; i++) {
      const ang = (i * 1.9) % (Math.PI * 2);
      bioVizState.enzSubs.push({
        x: 0.1 + ((i * 0.29) % 0.8),
        y: 0.14 + ((i * 0.37) % 0.68),
        vx: Math.cos(ang) * 0.17,
        vy: Math.sin(ang) * 0.17,
        dockedTo: -1
      });
    }
    bioVizState.enzInhs = [];
    for (let i = 0; i < 10; i++) {
      const ang = (i * 2.4 + 0.7) % (Math.PI * 2);
      bioVizState.enzInhs.push({
        x: 0.14 + ((i * 0.21) % 0.72),
        y: 0.16 + ((i * 0.33) % 0.64),
        vx: Math.cos(ang) * 0.15,
        vy: Math.sin(ang) * 0.15,
        dockedTo: -1
      });
    }
    bioVizState.enzProds = [];
    for (let i = 0; i < 12; i++) {
      bioVizState.enzProds.push({ x: 0.5, y: 0.5, vx: 0.1, vy: -0.1, life: 0 });
    }

    bioVizState.naTemp = 50;
    bioVizState.naDir = 1;
    bioVizState.naAutoSweep = true;
  }

  function stepBioViz(dt) {
    const sub = vlabState.bioSub || "carbs";
    if (!bioVizState.ready || bioVizState.lastSub !== sub) initBioViz();

    if (sub === "carbs") {
      const p = getBioCarbParams();
      const tScale = 0.65 + ((p.tempC - 15) / 40) * 1.15;

      if (p.mode === "mutarotation") {
        const maxCycle = Math.max(2, Math.min(120, p.tHalf * 4.5));
        bioVizState.carbT += dt * (maxCycle / 9);
        const curAn = document.getElementById("bioMutAnomer")?.value || "alpha";
        if (bioVizState.lastMutAnomer && bioVizState.lastMutAnomer !== curAn) {
          bioVizState.carbMuts.forEach(function(m, idx) {
            m.form = curAn; m.openTimer = 0; m.nextFlipIn = 0.45 + idx * 0.28;
          });
        }
        bioVizState.lastMutAnomer = curAn;
        const flipRate = Math.min(2.4, 0.28 + p.kCur * 2.2);
        bioVizState.carbMuts.forEach(function(m, idx) {
          m.x += m.vx * tScale * dt;
          m.y += m.vy * tScale * dt;
          if (m.x < 0.10) { m.x = 0.10; m.vx = Math.abs(m.vx); }
          if (m.x > 0.90) { m.x = 0.90; m.vx = -Math.abs(m.vx); }
          if (m.y < 0.14) { m.y = 0.14; m.vy = Math.abs(m.vy); }
          if (m.y > 0.78) { m.y = 0.78; m.vy = -Math.abs(m.vy); }

          if (m.form === "open") {
            m.openTimer -= dt;
            if (m.openTimer <= 0) {
              m.flipSeq = (m.flipSeq || 0) + 1;
              const chooseBeta = ((m.flipSeq * 37 + idx * 19) % 100) < 64;
              m.form = chooseBeta ? "beta" : "alpha";
              m.nextFlipIn = (m.form === "alpha" ? 1.7 : 3.0) + (idx % 4) * 0.45;
            }
          } else {
            m.nextFlipIn -= dt * flipRate;
            if (m.nextFlipIn <= 0) {
              m.form = "open";
              m.openTimer = 0.28;
            }
          }
        });
        return;
      }

      const dose = Math.max(0.5, parseFloat(document.getElementById("bioCarbEnzDose")?.value) || 2.0);
      const nEnz = Math.max(2, Math.min(8, Math.round(dose * 0.85)));
      bioVizState.carbT += dt * 3.2;
      if (bioVizState.carbT > 40) {
        bioVizState.carbT = 0;
        bioVizState.carbSugars.forEach(function(s) { s.cleaved = false; s.flash = 0; });
      }
      const maxCleaved = Math.round((1 - Math.exp(-p.kCur * bioVizState.carbT)) * bioVizState.carbSugars.length);
      let curCleaved = bioVizState.carbSugars.filter(function(s) { return s.cleaved; }).length;

      for (let i = 0; i < nEnz; i++) {
        const e = bioVizState.carbEnzs[i];
        e.x += e.vx * tScale * dt;
        e.y += e.vy * tScale * dt;
        if (e.x < 0.08) { e.x = 0.08; e.vx = Math.abs(e.vx); }
        if (e.x > 0.92) { e.x = 0.92; e.vx = -Math.abs(e.vx); }
        if (e.y < 0.14) { e.y = 0.14; e.vy = Math.abs(e.vy); }
        if (e.y > 0.78) { e.y = 0.78; e.vy = -Math.abs(e.vy); }
      }

      bioVizState.carbSugars.forEach(function(s) {
        s.x += s.vx * tScale * dt;
        s.y += s.vy * tScale * dt;
        if (s.x < 0.10) { s.x = 0.10; s.vx = Math.abs(s.vx); }
        if (s.x > 0.90) { s.x = 0.90; s.vx = -Math.abs(s.vx); }
        if (s.y < 0.16) { s.y = 0.16; s.vy = Math.abs(s.vy); }
        if (s.y > 0.78) { s.y = 0.78; s.vy = -Math.abs(s.vy); }
        if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 1.8);

        if (!s.cleaved && curCleaved <= maxCleaved) {
          for (let i = 0; i < nEnz; i++) {
            const e = bioVizState.carbEnzs[i];
            if (Math.hypot(s.x - e.x, s.y - e.y) < 0.085) {
              s.cleaved = true;
              s.flash = 1.0;
              curCleaved++;
              break;
            }
          }
        }
      });
      return;
    }

    if (sub === "lipids") {
      const chain = parseInt(document.getElementById("bioLipChain").value, 10) || 16;
      const db = parseInt(document.getElementById("bioLipDb").value, 10) || 0;
      const chol = Math.max(0, Math.min(45, parseFloat(document.getElementById("bioLipCholNum").value) || 0));
      const tCur = parseFloat(document.getElementById("bioLipTempNum").value) || 37;
      const baseTm = ({ 12: -2.0, 14: 24.0, 16: 41.5, 18: 55.0, 20: 66.0 }[chain] || 41.5) - (db === 1 ? 43 : (db === 2 ? 68 : 0)) - chol * 0.14;
      const dHvH = Math.max(18, (320 - db * 75) * Math.exp(-chol / 20)) * 1000;
      const fCur = 1 / (1 + Math.exp((dHvH / 8.3144626) * (1 / (tCur + 273.15) - 1 / (baseTm + 273.15))));
      const wiggle = (0.18 + fCur * 1.35) * (1 - chol * 0.011);
      const latSpd = (0.004 + fCur * 0.09) * (1 - chol * 0.012);

      bioVizState.lipidsTop.forEach(function(lp) {
        lp.phase += dt * (1.1 + wiggle * 4.2);
        lp.xFrac = (lp.xFrac + lp.dir * latSpd * dt + 1) % 1;
      });
      bioVizState.lipidsBot.forEach(function(lp) {
        lp.phase += dt * (1.1 + wiggle * 4.2);
        lp.xFrac = (lp.xFrac + lp.dir * latSpd * dt + 1) % 1;
      });
      bioVizState.lipWaters.forEach(function(w) {
        w.x += w.vx * (0.6 + fCur) * dt;
        w.y += w.vy * (0.6 + fCur) * dt;
        if (w.x < 0.06) { w.x = 0.06; w.vx = Math.abs(w.vx); }
        if (w.x > 0.94) { w.x = 0.94; w.vx = -Math.abs(w.vx); }
        if (w.top) {
          if (w.y < 0.05) { w.y = 0.05; w.vy = Math.abs(w.vy); }
          if (w.y > 0.19) { w.y = 0.19; w.vy = -Math.abs(w.vy); }
        } else {
          if (w.y < 0.81) { w.y = 0.81; w.vy = Math.abs(w.vy); }
          if (w.y > 0.95) { w.y = 0.95; w.vy = -Math.abs(w.vy); }
        }
      });
      bioVizState.lipProbes.forEach(function(pr) {
        pr.x += pr.vx * dt;
        pr.y += pr.vy * (0.4 + fCur * 0.8) * dt;
        if (pr.x < 0.08) { pr.x = 0.08; pr.vx = Math.abs(pr.vx); }
        if (pr.x > 0.92) { pr.x = 0.92; pr.vx = -Math.abs(pr.vx); }
        if (fCur > 0.55) {
          if (pr.y < 0.06) { pr.y = 0.06; pr.vy = Math.abs(pr.vy); }
          if (pr.y > 0.94) { pr.y = 0.94; pr.vy = -Math.abs(pr.vy); }
        } else {
          if (pr.y > 0.20 && pr.y < 0.50) { pr.y = 0.20; pr.vy = -Math.abs(pr.vy); }
          else if (pr.y < 0.80 && pr.y >= 0.50) { pr.y = 0.80; pr.vy = Math.abs(pr.vy); }
          if (pr.y < 0.06) { pr.y = 0.06; pr.vy = Math.abs(pr.vy); }
          if (pr.y > 0.94) { pr.y = 0.94; pr.vy = -Math.abs(pr.vy); }
        }
      });
      return;
    }

    if (sub === "enzymes") {
      const inhType = document.getElementById("bioEnzInhType").value;
      const vmax = parseFloat(document.getElementById("bioEnzVmaxNum").value) || 100;
      const km = parseFloat(document.getElementById("bioEnzKmNum").value) || 2.0;
      const inhRatio = inhType === "none" ? 0 : (parseFloat(document.getElementById("bioEnzInhRatioNum").value) || 0);
      const nH = Math.max(0.3, Math.min(3.0, parseFloat(document.getElementById("bioEnzHill").value) || 1.0));
      const isHill = Math.abs(nH - 1.0) > 0.05;
      const nInhActive = inhType === "none" ? 0 : Math.min(10, Math.round(inhRatio * 2));
      const turnRate = 0.55 + (vmax / 100) * 0.9;

      bioVizState.enzMols.forEach(function(e) {
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.x < 0.16) { e.x = 0.16; e.vx = Math.abs(e.vx); }
        if (e.x > 0.84) { e.x = 0.84; e.vx = -Math.abs(e.vx); }
        if (e.y < 0.22) { e.y = 0.22; e.vy = Math.abs(e.vy); }
        if (e.y > 0.72) { e.y = 0.72; e.vy = -Math.abs(e.vy); }
        if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 2.2);

        if (e.state === "es") {
          e.timer += dt * turnRate;
          if (isHill) e.rState = Math.min(1, e.rState + dt * 2.4);
          if (e.timer >= 1.0) {
            e.timer = 0;
            e.state = "free";
            e.flash = 1.0;
            bioVizState.enzSubs.forEach(function(s) {
              if (s.dockedTo === bioVizState.enzMols.indexOf(e)) {
                s.dockedTo = -1;
                s.x = Math.max(0.10, e.x - 0.12);
              }
            });
            for (let p = 0; p < bioVizState.enzProds.length; p++) {
              const pr = bioVizState.enzProds[p];
              if (pr.life <= 0) {
                pr.x = e.x + 0.05; pr.y = e.y; pr.life = 1.0;
                pr.vx = 0.14; pr.vy = (p % 2 === 0 ? -0.09 : 0.09);
                break;
              }
            }
          }
        } else if (e.state === "inh_comp" || e.state === "inh_uncomp" || e.state === "inh_allo") {
          e.timer += dt * 0.65;
          if (e.timer >= 1.0) {
            e.timer = 0;
            const myIdx = bioVizState.enzMols.indexOf(e);
            bioVizState.enzInhs.forEach(function(inh) {
              if (inh.dockedTo === myIdx) { inh.dockedTo = -1; inh.x = Math.max(0.08, e.x - 0.11); }
            });
            bioVizState.enzSubs.forEach(function(s) {
              if (s.dockedTo === myIdx) { s.dockedTo = -1; s.x = Math.min(0.90, e.x + 0.11); }
            });
            e.state = "free";
          }
        } else {
          if (isHill) e.rState = Math.max(0, e.rState - dt * 1.2);
        }
      });

      const kmCaptureR = Math.max(0.045, 0.092 - (km / 15) * 0.036);
      bioVizState.enzSubs.forEach(function(s) {
        if (s.dockedTo >= 0) {
          const host = bioVizState.enzMols[s.dockedTo];
          s.x = host.x + 0.032; s.y = host.y;
          return;
        }
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.x < 0.08) { s.x = 0.08; s.vx = Math.abs(s.vx); }
        if (s.x > 0.92) { s.x = 0.92; s.vx = -Math.abs(s.vx); }
        if (s.y < 0.12) { s.y = 0.12; s.vy = Math.abs(s.vy); }
        if (s.y > 0.78) { s.y = 0.78; s.vy = -Math.abs(s.vy); }

        for (let eIdx = 0; eIdx < bioVizState.enzMols.length; eIdx++) {
          const e = bioVizState.enzMols[eIdx];
          if (e.state === "free") {
            const capR = kmCaptureR * (isHill ? (nH > 1 ? 0.85 + 0.55 * e.rState : 1.15 - 0.35 * e.rState) : 1.0);
            if (Math.hypot(s.x - (e.x + 0.035), s.y - e.y) < capR) {
              e.state = "es"; e.timer = 0; s.dockedTo = eIdx;
              break;
            }
          }
        }
      });

      for (let i = 0; i < nInhActive; i++) {
        const inh = bioVizState.enzInhs[i];
        if (inh.dockedTo >= 0) {
          const host = bioVizState.enzMols[inh.dockedTo];
          if (host.state === "inh_comp") { inh.x = host.x + 0.032; inh.y = host.y; }
          else if (host.state === "inh_uncomp") { inh.x = host.x + 0.056; inh.y = host.y; }
          else { inh.x = host.x - 0.048; inh.y = host.y; }
          continue;
        }
        inh.x += inh.vx * dt; inh.y += inh.vy * dt;
        if (inh.x < 0.08) { inh.x = 0.08; inh.vx = Math.abs(inh.vx); }
        if (inh.x > 0.92) { inh.x = 0.92; inh.vx = -Math.abs(inh.vx); }
        if (inh.y < 0.12) { inh.y = 0.12; inh.vy = Math.abs(inh.vy); }
        if (inh.y > 0.78) { inh.y = 0.78; inh.vy = -Math.abs(inh.vy); }

        for (let eIdx = 0; eIdx < bioVizState.enzMols.length; eIdx++) {
          const e = bioVizState.enzMols[eIdx];
          if (inhType === "comp" && e.state === "free" && Math.hypot(inh.x - (e.x + 0.035), inh.y - e.y) < 0.075) {
            e.state = "inh_comp"; e.timer = 0; inh.dockedTo = eIdx; break;
          } else if (inhType === "uncomp" && e.state === "es" && Math.hypot(inh.x - (e.x + 0.045), inh.y - e.y) < 0.085) {
            e.state = "inh_uncomp"; e.timer = 0; inh.dockedTo = eIdx; break;
          } else if ((inhType === "noncomp" || inhType === "mixed") && e.state === "free" && Math.hypot(inh.x - (e.x - 0.045), inh.y - e.y) < 0.080) {
            e.state = "inh_allo"; e.timer = 0; inh.dockedTo = eIdx; break;
          }
        }
      }

      bioVizState.enzProds.forEach(function(p) {
        if (p.life > 0) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.life = Math.max(0, p.life - dt * 0.9);
        }
      });
      return;
    }

    if (bioVizState.naAutoSweep) {
      const gc = Math.max(20, Math.min(80, parseFloat(document.getElementById("bioNaGcNum").value) || 52));
      const saltMm = Math.max(10, parseFloat(document.getElementById("bioNaSalt").value) || 150);
      const bp = Math.max(12, parseFloat(document.getElementById("bioNaLen").value) || 40);
      const form = Math.max(0, Math.min(50, parseFloat(document.getElementById("bioNaForm").value) || 0));
      const tm = 81.5 + 16.6 * Math.log10(saltMm / 1000) + 0.41 * gc - 500 / bp - 0.63 * form;
      const minScan = Math.max(20, tm - 22), maxScan = Math.min(105, tm + 18);
      bioVizState.naTemp += bioVizState.naDir * dt * 7.5;
      if (bioVizState.naTemp >= maxScan) { bioVizState.naTemp = maxScan; bioVizState.naDir = -1; }
      if (bioVizState.naTemp <= minScan) { bioVizState.naTemp = minScan; bioVizState.naDir = 1; }
    }
  }

  function drawHaworthRing(ctx, x, y, r, strokeCol, fillCol) {
    ctx.strokeStyle = strokeCol;
    ctx.fillStyle = fillCol;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const vx = x + Math.cos(a) * r, vy = y + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawLegendStrip(ctx, x, y, w, items, textColor) {
    ctx.save();
    ctx.font = "600 10px Inter, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    let cx = x + 6;
    items.forEach(function(it) {
      const labelW = ctx.measureText(it.label).width;
      const itemW = (it.shape === "line" ? 13 : 10) + labelW;
      if (cx + itemW > x + w - 2) return;
      ctx.fillStyle = it.color;
      if (it.shape === "sq") {
        ctx.fillRect(cx, y - 3.5, 7, 7);
        if (it.stroke) {
          ctx.strokeStyle = it.stroke;
          ctx.lineWidth = 1.1;
          ctx.strokeRect(cx, y - 3.5, 7, 7);
        }
      } else if (it.shape === "line") {
        ctx.strokeStyle = it.color; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + 10, y); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(cx + 3.5, y, 3.6, 0, Math.PI * 2); ctx.fill();
        if (it.stroke) {
          ctx.strokeStyle = it.stroke;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }
      ctx.fillStyle = textColor;
      ctx.fillText(it.label, cx + (it.shape === "line" ? 13 : 10), y + 0.5);
      cx += itemW + 8;
    });
    ctx.restore();
  }

  function drawLegendPill(ctx, x, bottomY, maxW, items, textColor) {
    ctx.save();
    ctx.font = "600 10px Inter, sans-serif";
    let totalW = 16;
    items.forEach(function(it, idx) {
      totalW += (it.shape === "line" ? 13 : 10) + ctx.measureText(it.label).width + (idx < items.length - 1 ? 8 : 0);
    });
    const pillW = Math.min(maxW - 14, Math.ceil(totalW));
    const pillH = 18;
    const px = x + 6;
    const py = bottomY - pillH - 5;
    ctx.fillStyle = ptState.darkMode ? "rgba(15, 23, 42, 0.56)" : "rgba(255, 255, 255, 0.58)";
    ctx.strokeStyle = ptState.darkMode ? "rgba(148, 163, 184, 0.22)" : "rgba(100, 116, 139, 0.20)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(px, py, pillW, pillH, 9);
    else ctx.rect(px, py, pillW, pillH);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawLegendStrip(ctx, px + 2, py + pillH / 2, pillW - 4, items, textColor);
  }

  function drawFishIcon(ctx, x, y, dir, col, tiltRad) {
    ctx.save();
    ctx.translate(x, y);
    if (tiltRad) ctx.rotate(tiltRad);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-dir * 7.5, 0);
    ctx.lineTo(-dir * 13.5, -4.2);
    ctx.lineTo(-dir * 13.5, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(dir * 4.5, -1.1, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function renderBioViz(ctx, W, H, textColor, gridColor) {
    const sub = vlabState.bioSub || "carbs";
    if (!bioVizState.ready || bioVizState.lastSub !== sub) initBioViz();
    const isNarrow = W < 460;
    const now = performance.now();
    const out = document.getElementById("bioReadout");
    const linkBtn = document.getElementById("bioContextLinkerBtn");
    const conceptTitle = document.getElementById("labConceptTitle");
    const conceptText = document.getElementById("labConceptText");

    if (sub === "carbs") {
      const p = getBioCarbParams();
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const sp = linkBtn.querySelector("span");
        if (sp) sp.textContent = p.mode === "mutarotation" ? "Open in Polarimetry" : "Open in UV-Vis Lab";
      }

      if (p.mode === "mutarotation") {
        const conc = Math.max(0.01, parseFloat(document.getElementById("bioMutConc").value) || 0.10);
        const curAn = document.getElementById("bioMutAnomer")?.value || "alpha";
        if (bioVizState.lastMutAnomer && bioVizState.lastMutAnomer !== curAn) {
          bioVizState.carbMuts.forEach(function(m, idx) {
            m.form = curAn; m.openTimer = 0; m.nextFlipIn = 0.45 + idx * 0.28;
          });
        }
        bioVizState.lastMutAnomer = curAn;
        const alphaCnt = bioVizState.carbMuts.filter(function(m) { return m.form === "alpha"; }).length;
        const betaCnt = bioVizState.carbMuts.filter(function(m) { return m.form === "beta"; }).length;
        const closedCnt = Math.max(1, alphaCnt + betaCnt);
        const alphaFrac = alphaCnt / closedCnt;
        const curSpec = alphaFrac * 112.2 + (1 - alphaFrac) * 18.7;

        if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
          vlabState.lastDomSyncMs = now;
          const catBadge = p.ph < 4.5
            ? '<span class="lab-status-pill warn">Acid-Catalyzed</span>'
            : (p.ph > 7.5 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Base-Catalyzed</span>" : '<span class="lab-status-pill ok">Neutral (~36% α : 64% β)</span>');
          out.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
              '<span class="res-metric-label" style="margin:0;">Mutarotation</span>' + catBadge +
            "</div>" +
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">k<sub>obs</sub> &amp; t<sub>1/2</sub></div><div class="res-metric-val">' + p.kCur.toFixed(4) + ' min⁻¹</div><div class="res-metric-sub">t<sub>1/2</sub> = ' + p.tHalf.toFixed(1) + " min</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">Live [α]<sub>D</sub></div><div class="res-metric-val">+' + curSpec.toFixed(1) + '°</div><div class="res-metric-sub">' + Math.round(alphaFrac * 100) + "% α : " + Math.round((1 - alphaFrac) * 100) + "% β</div></div>" +
            "</div>";
          setLabDynamicEq(
            "<span><strong>Anomer Eq.:</strong> α-D-Glc (+112.2°) ⇌ Open ⇌ β-D-Glc (+18.7°)</span>" +
            '<span class="mono">[α]<sub>eq</sub> = +52.7° (k<sub>obs</sub> = ' + p.kCur.toFixed(4) + " min⁻¹)</span>"
          );
        }

        conceptTitle.innerHTML = "Haworth Ring-Opening Mutarotation &amp; Polarimetry";
        conceptText.innerHTML =
          "Axial (down) C1–OH α-D-glucose and equatorial (up) β-D-glucose interconvert via the transient open-chain aldehyde until reaching +52.7° (36% α : 64% β).";

        const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 64) * 0.52 } : { x: 20, y: 30, w: W * 0.52, h: H - 56 };
        const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 24, w: W - 40, h: (H - 64) * 0.42 } : { x: W * 0.58, y: 30, w: W * 0.38, h: H - 56 };

        ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
        ctx.fillText("Haworth Ring-Flipping (pH " + p.ph.toFixed(1) + ")", s1.x, s1.y - 8);
        ctx.fillText("Polarimeter (" + (curSpec * conc).toFixed(2) + "° obs.)", s2.x, s2.y - 8);

        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
        ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);
        ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

        bioVizState.carbMuts.forEach(function(m) {
          const px = s1.x + m.x * s1.w, py = s1.y + m.y * s1.h;
          if (m.form === "open") {
            ctx.save();
            ctx.setLineDash([3, 2]);
            ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.moveTo(px - 10, py + 2); ctx.lineTo(px + 10, py - 2); ctx.stroke();
            ctx.restore();
            ctx.fillStyle = "#f59e0b"; ctx.font = "700 9px Inter, sans-serif"; ctx.textAlign = "center";
            ctx.fillText("−CHO", px, py - 6);
            ctx.textAlign = "left";
          } else {
            const isAlpha = m.form === "alpha";
            const col = isAlpha ? "#dc2626" : "#2563eb";
            drawHaworthRing(ctx, px, py, 9, col, isAlpha ? "rgba(220,38,38,0.12)" : "rgba(37,99,235,0.12)");
            ctx.fillStyle = "#ef4444";
            ctx.beginPath(); ctx.arc(px + 4.5, py - 7.8, 2.5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = col; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(px + 9, py); ctx.lineTo(px + 12, isAlpha ? py + 8 : py - 8); ctx.stroke();
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.arc(px + 12, isAlpha ? py + 8 : py - 8, 2.8, 0, Math.PI * 2); ctx.fill();
          }
        });

        drawLegendStrip(ctx, s1.x, s1.y + s1.h - 10, s1.w, [
          { color: "#dc2626", label: "α (OH down)" },
          { color: "#2563eb", label: "β (OH up)" },
          { color: "#f59e0b", shape: "line", label: "Open −CHO" }
        ], textColor);

        const dr = Math.min(s2.w * 0.36, (s2.h - 48) * 0.72);
        const dcx = s2.x + s2.w / 2, dcy = s2.y + (s2.h + dr - 8) / 2;
        ctx.strokeStyle = gridColor; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(dcx, dcy, dr, Math.PI, 0); ctx.stroke();
        [ [112.2, "#dc2626", "α"], [52.7, "#16a34a", "Eq"], [18.7, "#2563eb", "β"] ].forEach(function(mk) {
          const a = Math.PI + (mk[0] / 120) * Math.PI;
          ctx.strokeStyle = mk[1]; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(dcx + Math.cos(a) * (dr - 5), dcy + Math.sin(a) * (dr - 5)); ctx.lineTo(dcx + Math.cos(a) * (dr + 5), dcy + Math.sin(a) * (dr + 5)); ctx.stroke();
          ctx.fillStyle = mk[1]; ctx.font = "700 10.5px Inter, sans-serif"; ctx.textAlign = "center";
          ctx.fillText(mk[2], dcx + Math.cos(a) * (dr + 15), dcy + Math.sin(a) * (dr + 15) + 3);
        });

        const curAng = Math.PI + (curSpec / 120) * Math.PI;
        ctx.strokeStyle = textColor; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(dcx, dcy); ctx.lineTo(dcx + Math.cos(curAng) * (dr - 4), dcy + Math.sin(curAng) * (dr - 4)); ctx.stroke();
        ctx.fillStyle = textColor; ctx.beginPath(); ctx.arc(dcx, dcy, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.font = "700 12px JetBrains Mono, monospace"; ctx.textAlign = "center";
        ctx.fillText("+" + curSpec.toFixed(1) + "°", dcx, dcy + 20);
        ctx.textAlign = "left";

        vlabState.hoverSolver = function(px, py) {
          if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
            return { x: px, y: py, noLine: true, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: ["pH " + p.ph.toFixed(1) + " • T = " + p.tempC + " °C", alphaCnt + " α : " + betaCnt + " β • [α] = +" + curSpec.toFixed(1) + "°"] };
          }
          return null;
        };
        return;
      }

      const subKey = document.getElementById("bioCarbSubstrate").value;
      const dose = Math.max(0.5, parseFloat(document.getElementById("bioCarbEnzDose")?.value) || 2.0);
      const nEnz = Math.max(2, Math.min(8, Math.round(dose * 0.85)));
      const a0 = subKey === "sucrose" ? 0.000 : 0.085;
      const cleavedCnt = bioVizState.carbSugars.filter(function(s) { return s.cleaved; }).length;
      const prog = cleavedCnt / bioVizState.carbSugars.length;
      const curAbs = a0 + (1.42 - a0) * prog;

      if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const baseBadge = subKey === "sucrose"
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Non-Reducing Disaccharide</span>"
          : '<span class="lab-status-pill warn">Reducing-End Baseline (+0.085)</span>';
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">DNS Hydrolysis</span>' + baseBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Live A<sub>540</sub></div><div class="res-metric-val">' + curAbs.toFixed(3) + '</div><div class="res-metric-sub">' + nEnz + " active enzyme units</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Hydrolyzed</div><div class="res-metric-val">' + Math.round(prog * 100) + '%</div><div class="res-metric-sub">E<sub>a</sub> = ' + p.eaKj.toFixed(1) + " kJ/mol</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Hydrolysis:</strong> " + (subKey === "sucrose" ? "Sucrose + H₂O → Glc + Fru" : "Starch + n H₂O → Maltose + Glc") + "</span>" +
          '<span class="mono">A<sub>540</sub> = ' + curAbs.toFixed(3) + " • T = " + p.tempC + " °C</span>"
        );
      }

      conceptTitle.innerHTML = "Enzymatic Collision Hydrolysis &amp; DNS Assay";
      conceptText.innerHTML =
        "Starch amylose chains carry an exposed reducing end at t = 0, whereas sucrose must first collide with invertase to expose reducing glucose and fructose.";

      const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 64) * 0.54 } : { x: 20, y: 30, w: W * 0.60, h: H - 56 };
      const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 24, w: W - 40, h: (H - 64) * 0.40 } : { x: W * 0.66, y: 30, w: W * 0.30, h: H - 56 };

      ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText((subKey === "sucrose" ? "Sucrose + Invertase" : "Amylose Starch + α-Amylase") + " (" + dose.toFixed(1) + " U/mL)", s1.x, s1.y - 8);
      ctx.fillText("DNS Heat Assay (A₅₄₀)", s2.x, s2.y - 8);

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
      ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);

      for (let i = 0; i < nEnz; i++) {
        const e = bioVizState.carbEnzs[i];
        const ex = s1.x + e.x * s1.w, ey = s1.y + e.y * s1.h;
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath(); ctx.arc(ex, ey, 9, 0.38, Math.PI * 2 - 0.38); ctx.lineTo(ex, ey); ctx.closePath(); ctx.fill();
      }

      bioVizState.carbSugars.forEach(function(s) {
        const sx = s1.x + s.x * s1.w, sy = s1.y + s.y * s1.h;
        if (s.flash > 0) {
          ctx.fillStyle = "rgba(249, 115, 22, " + (0.45 * s.flash).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(sx, sy, 18, 0, Math.PI * 2); ctx.fill();
        }
        if (s.cleaved) {
          if (subKey === "sucrose") {
            drawHaworthRing(ctx, sx - 9, sy - 2, 5.5, "#dc2626", "rgba(220,38,38,0.28)");
            ctx.fillStyle = "#f97316";
            ctx.beginPath();
            for (let k = 0; k < 5; k++) {
              const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
              if (k === 0) ctx.moveTo(sx + 9 + Math.cos(a) * 5.5, sy + 2 + Math.sin(a) * 5.5);
              else ctx.lineTo(sx + 9 + Math.cos(a) * 5.5, sy + 2 + Math.sin(a) * 5.5);
            }
            ctx.closePath(); ctx.fill();
          } else {
            drawHaworthRing(ctx, sx - 8, sy, 5.2, "#dc2626", "rgba(220,38,38,0.26)");
            drawHaworthRing(ctx, sx + 8, sy, 5.2, "#f97316", "rgba(249,115,22,0.26)");
          }
        } else if (subKey === "sucrose") {
          ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(sx - 4, sy); ctx.lineTo(sx + 4, sy); ctx.stroke();
          drawHaworthRing(ctx, sx - 7, sy, 5.5, "#2563eb", "rgba(37,99,235,0.2)");
          ctx.fillStyle = "rgba(22,163,74,0.25)"; ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
            if (k === 0) ctx.moveTo(sx + 7 + Math.cos(a) * 5.5, sy + Math.sin(a) * 5.5);
            else ctx.lineTo(sx + 7 + Math.cos(a) * 5.5, sy + Math.sin(a) * 5.5);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else {
          for (let u = 0; u < 4; u++) {
            const ux = sx + (u - 1.5) * 10;
            const uy = sy + (u % 2 === 0 ? -2.5 : 2.5);
            const isEnd = u === 3;
            drawHaworthRing(ctx, ux, uy, 4.8, isEnd ? "#f97316" : "#2563eb", isEnd ? "rgba(249,115,22,0.35)" : "rgba(37,99,235,0.2)");
          }
        }
      });

      drawLegendStrip(ctx, s1.x, s1.y + s1.h - 10, s1.w, [
        { color: "#f59e0b", label: "Enzyme" },
        { color: "#2563eb", label: subKey === "sucrose" ? "Sucrose" : "Amylose" },
        { color: "#dc2626", label: "Reducing Sugar" }
      ], textColor);

      const tubeW = Math.min(54, s2.w * 0.44), tubeH = Math.min(s2.h - 54, s2.h * 0.60);
      const tubeX = s2.x + (s2.w - tubeW) / 2;
      const tubeY = s2.y + Math.max(8, (s2.h - (tubeH + 34)) / 2);
      const redMix = Math.min(1, curAbs / 1.45);
      const rCol = Math.round(250 - redMix * 65), gCol = Math.round(204 - redMix * 165), bCol = Math.round(21 + redMix * 7);
      ctx.fillStyle = "rgba(" + rCol + "," + gCol + "," + bCol + ",0.86)";
      ctx.fillRect(tubeX + 2, tubeY + tubeH * 0.24, tubeW - 4, tubeH * 0.76 - 2);
      ctx.strokeStyle = textColor; ctx.lineWidth = 1.8;
      ctx.strokeRect(tubeX, tubeY, tubeW, tubeH);
      ctx.fillStyle = "#ef4444"; ctx.font = "700 10.5px Inter, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("100 °C Bath", s2.x + s2.w / 2, tubeY + tubeH + 15);
      ctx.fillStyle = textColor; ctx.font = "700 11.5px JetBrains Mono, monospace";
      ctx.fillText("A₅₄₀ = " + curAbs.toFixed(3), s2.x + s2.w / 2, tubeY + tubeH + 30);
      ctx.textAlign = "left";

      vlabState.hoverSolver = function(px, py) {
        if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
          return { x: px, y: py, noLine: true, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: [cleavedCnt + "/" + bioVizState.carbSugars.length + " cleaved • " + nEnz + " enzymes", "DNS A₅₄₀ = " + curAbs.toFixed(3) + " (" + p.tempC + " °C)"] };
        }
        return null;
      };
      return;
    }

    if (sub === "lipids") {
      const chain = parseInt(document.getElementById("bioLipChain").value, 10) || 16;
      const db = parseInt(document.getElementById("bioLipDb").value, 10) || 0;
      const chol = Math.max(0, Math.min(45, parseFloat(document.getElementById("bioLipCholNum").value) || 0));
      const tCur = parseFloat(document.getElementById("bioLipTempNum").value) || 37;
      const tm = ({ 12: -2.0, 14: 24.0, 16: 41.5, 18: 55.0, 20: 66.0 }[chain] || 41.5) - (db === 1 ? 43 : (db === 2 ? 68 : 0)) - chol * 0.14;
      const dHvH = Math.max(18, (320 - db * 75) * Math.exp(-chol / 20)) * 1000;
      const fCur = 1 / (1 + Math.exp((dHvH / 8.3144626) * (1 / (tCur + 273.15) - 1 / (tm + 273.15))));
      const thicknessNm = (2.8 + (chain - 12) * 0.18) * (1 - fCur * 0.18 - db * 0.05);

      if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const stateHtml = chol >= 32 ? "Liquid-Ordered (L<sub>o</sub>)" : (fCur < 0.15 ? "Gel Phase (L<sub>β</sub>)" : (fCur > 0.85 ? "Fluid (L<sub>α</sub>)" : "Coexistence"));
        const lipBadge = chol >= 32
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Buffered Fluidity (Chol.)</span>"
          : (fCur > 0.85 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Fluid Bilayer</span>" : (fCur < 0.15 ? '<span class="lab-status-pill warn">Rigid Gel Phase</span>' : '<span class="lab-status-pill warn">Transition Window</span>'));
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Membrane Phase</span>' + lipBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Melting Temp. T<sub>m</sub></div><div class="res-metric-val">' + tm.toFixed(1) + ' °C</div><div class="res-metric-sub">Thickness ≈ ' + thicknessNm.toFixed(2) + " nm</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Phase at ' + tCur.toFixed(0) + ' °C</div><div class="res-metric-val" style="font-size:0.84rem;">' + stateHtml + '</div><div class="res-metric-sub">' + (fCur * 100).toFixed(0) + "% fluid</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Cooperativity:</strong> f<sub>fluid</sub> = [1 + exp((ΔH<sub>vH</sub>/R)(1/T − 1/T<sub>m</sub>))]<sup>−1</sup></span>" +
          '<span class="mono">Thickness ≈ ' + thicknessNm.toFixed(2) + " nm • T<sub>m</sub> = " + tm.toFixed(1) + "°C</span>"
        );
      }

      conceptTitle.innerHTML = "Bilayer Lateral Diffusion, cis-Kinks &amp; Permeability";
      conceptText.innerHTML =
        "Cis-alkene kinks expand lateral spacing and thin the membrane, cholesterol buffers tail motion, and fluid Lₐ bilayers allow neutral solutes to permeate.";

      const bx = 24, by = 32, bw = W - 48, bh = H - 60;
      ctx.fillStyle = "rgba(56, 189, 248, 0.08)";
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.2;
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText("Bilayer Cross-Section (~" + thicknessNm.toFixed(1) + " nm • C" + chain + ":" + db + ")", bx, by - 10);

      bioVizState.lipWaters.forEach(function(w) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.72)";
        ctx.beginPath(); ctx.arc(bx + w.x * bw, by + w.y * bh, 2.8, 0, Math.PI * 2); ctx.fill();
      });

      const tailLen = Math.min(bh * 0.30, (22 + (chain - 12) * 3.5) * (1 - fCur * 0.16 - db * 0.05));
      const midY = by + bh / 2;
      const gapY = 6 + fCur * 10;
      const nChol = Math.round((chol / 45) * 6);
      const padEdge = 24;
      const spanW = bw - padEdge * 2;

      function drawLeaflet(list, isTop) {
        const dir = isTop ? 1 : -1;
        list.forEach(function(lp, idx) {
          const cx = bx + padEdge + lp.xFrac * spanW;
          const hy = isTop ? (midY - gapY / 2 - tailLen) : (midY + gapY / 2 + tailLen);

          [-4.2, 4.2].forEach(function(off, tIdx) {
            const x0 = cx + off, y0 = hy;
            const wag1 = Math.sin(lp.phase + tIdx) * (1.2 + fCur * 4.5);
            const wag2 = Math.cos(lp.phase * 1.2 + tIdx) * (1.8 + fCur * 6.0);
            const kink1 = (db >= 1 && tIdx === 1) ? 7.5 : 0;
            const kink2 = (db >= 2 && tIdx === 1) ? 13.5 : kink1;

            const x1 = x0 + wag1 * 0.4, y1 = y0 + dir * tailLen * 0.33;
            const x2 = x0 + kink1 + wag1 * 0.7, y2 = y0 + dir * tailLen * 0.66;
            const x3 = x0 + kink2 + wag2, y3 = y0 + dir * tailLen;

            ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.0;
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();

            if (db >= 1 && tIdx === 1) {
              ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2.6;
              ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            } else {
              ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.0;
              ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            }

            ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.0;
            ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
          });

          ctx.fillStyle = "#2563eb";
          ctx.beginPath(); ctx.arc(cx, hy, 7.0, 0, Math.PI * 2); ctx.fill();

          if (idx < nChol) {
            const chX = cx + 11;
            const chY = isTop ? (hy + 10) : (hy - 10 - tailLen * 0.56);
            ctx.fillStyle = "#eab308";
            for (let r = 0; r < 4; r++) {
              ctx.fillRect(chX - 3, chY + r * (tailLen * 0.13), 6, tailLen * 0.11);
            }
            ctx.fillStyle = "#dc2626";
            ctx.beginPath(); ctx.arc(chX, isTop ? chY : chY + tailLen * 0.56, 2.2, 0, Math.PI * 2); ctx.fill();
          }
        });
      }

      drawLeaflet(bioVizState.lipidsTop, true);
      drawLeaflet(bioVizState.lipidsBot, false);

      bioVizState.lipProbes.forEach(function(pr) {
        ctx.fillStyle = "#16a34a";
        ctx.beginPath(); ctx.arc(bx + pr.x * bw, by + pr.y * bh, 4.2, 0, Math.PI * 2); ctx.fill();
      });

      drawLegendStrip(ctx, bx, by + bh - 10, bw, [
        { color: "#2563eb", label: "Head" },
        { color: "#dc2626", shape: "line", label: "cis C=C" },
        { color: "#eab308", shape: "sq", label: "Cholesterol" },
        { color: "#38bdf8", label: "H₂O" },
        { color: "#16a34a", label: "Solute" }
      ], textColor);

      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        const lbl = chol >= 32 ? "Liquid-Ordered (Lₒ)" : (fCur < 0.15 ? "Rigid Gel (Lᵦ)" : (fCur > 0.85 ? "Fluid (Lₐ)" : "Phase Coexistence"));
        return { x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh), lines: [lbl + " at " + tCur.toFixed(0) + " °C (Thickness " + thicknessNm.toFixed(2) + " nm)", (fCur * 100).toFixed(0) + "% fluid • " + (fCur > 0.55 ? "Permeable to solutes" : "Tight gel barrier")] };
      };
      return;
    }

    if (sub === "enzymes") {
      const inhType = document.getElementById("bioEnzInhType").value;
      const vmax = parseFloat(document.getElementById("bioEnzVmaxNum").value) || 100;
      const km = parseFloat(document.getElementById("bioEnzKmNum").value) || 2.0;
      const inhRatio = inhType === "none" ? 0 : (parseFloat(document.getElementById("bioEnzInhRatioNum").value) || 0);
      const nH = Math.max(0.3, Math.min(3.0, parseFloat(document.getElementById("bioEnzHill").value) || 1.0));
      const isHill = Math.abs(nH - 1.0) > 0.05;
      let a = 1, ap = 1;
      if (inhType === "comp") a = 1 + inhRatio;
      else if (inhType === "uncomp") ap = 1 + inhRatio;
      else if (inhType === "noncomp") { a = 1 + inhRatio; ap = 1 + inhRatio; }
      else if (inhType === "mixed") { a = 1 + inhRatio; ap = 1 + 0.45 * inhRatio; }

      if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const vmaxApp = vmax / ap, kmApp = km * Math.pow(a / ap, 1 / nH);
        const enzBadge = inhType === "none"
          ? (isHill ? '<span class="lab-status-pill warn">Allosteric Hill (n<sub>H</sub>=' + nH.toFixed(1) + ")</span>" : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Uninhibited</span>")
          : '<span class="lab-status-pill warn">' + ({ comp: "Competitive", uncomp: "Uncompetitive", noncomp: "Non-Competitive", mixed: "Mixed" }[inhType]) + " Inhibition</span>";
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Enzyme Mode</span>' + enzBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Apparent V<sub>max</sub></div><div class="res-metric-val">' + vmaxApp.toFixed(1) + ' µM/min</div><div class="res-metric-sub">Base: ' + vmax.toFixed(1) + " µM/min</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Apparent K<sub>m</sub></div><div class="res-metric-val">' + kmApp.toFixed(2) + ' mM</div><div class="res-metric-sub">α=' + a.toFixed(2) + ", α'=" + ap.toFixed(2) + "</div></div>" +
          "</div>";
        const sTerm = isHill ? ("[S]<sup>" + nH.toFixed(1) + "</sup>") : "[S]";
        const kTerm = isHill ? ("K<sub>m</sub><sup>" + nH.toFixed(1) + "</sup>") : "K<sub>m</sub>";
        const apP = Math.abs(ap - 1.0) > 0.01 ? (ap.toFixed(2) + "·") : "";
        const aP = Math.abs(a - 1.0) > 0.01 ? (a.toFixed(2) + "·") : "";
        setLabDynamicEq(
          "<span><strong>Rate Law:</strong> v<sub>0</sub> = V<sub>max</sub>" + sTerm + " / (" + apP + sTerm + " + " + aP + kTerm + ")</span>" +
          '<span class="mono">V<sub>max</sub>/K<sub>m</sub> = ' + (vmaxApp / kmApp).toFixed(1) + " min⁻¹</span>"
        );
      }

      conceptTitle.textContent = "Collision-Driven Active-Site & Allosteric Kinetics";
      conceptText.textContent =
        "Substrates dock into active sites to yield green products; competitive inhibitors compete directly, uncompetitive lock ES, and allosteric inhibitors distort the pocket.";

      const bx = 24, by = 30, bw = W - 48, bh = H - 56;
      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText(isHill ? "Cooperative Allosteric Dimers (T ⇌ R State)" : "Enzyme–Substrate–Inhibitor Binding Arena", bx, by - 8);

      bioVizState.enzMols.forEach(function(e) {
        const ex = bx + e.x * bw, ey = by + e.y * bh;
        if (e.flash > 0) {
          ctx.fillStyle = "rgba(34, 197, 94, " + (0.38 * e.flash).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(ex, ey, 30, 0, Math.PI * 2); ctx.fill();
        }
        const pinch = e.state === "inh_allo" ? 0.14 : (isHill ? (nH > 1 ? 0.28 + 0.26 * e.rState : 0.45 - 0.18 * e.rState) : 0.46);
        const bodyCol = e.state === "es" ? "#16a34a" : (e.state === "inh_comp" || e.state === "inh_uncomp" || e.state === "inh_allo" ? "#b91c1c" : (ptState.darkMode ? "#475569" : "#94a3b8"));
        ctx.fillStyle = bodyCol;
        ctx.beginPath(); ctx.arc(ex, ey, 21, pinch, Math.PI * 2 - pinch); ctx.lineTo(ex, ey); ctx.closePath(); ctx.fill();

        if (isHill) {
          ctx.fillStyle = e.rState > 0.4 ? "#2563eb" : (ptState.darkMode ? "#334155" : "#cbd5e1");
          ctx.beginPath(); ctx.arc(ex - 16, ey + 15, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffffff"; ctx.font = "700 9.5px Inter, sans-serif"; ctx.textAlign = "center";
          ctx.fillText(e.rState > 0.4 ? "R" : "T", ex - 16, ey + 18);
          ctx.textAlign = "left";
        }
      });

      bioVizState.enzSubs.forEach(function(s) {
        ctx.fillStyle = "#2563eb";
        ctx.beginPath(); ctx.arc(bx + s.x * bw, by + s.y * bh, 5.2, 0, Math.PI * 2); ctx.fill();
      });

      const nInhActive = inhType === "none" ? 0 : Math.min(10, Math.round(inhRatio * 2));
      for (let i = 0; i < nInhActive; i++) {
        const inh = bioVizState.enzInhs[i];
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(bx + inh.x * bw - 4.5, by + inh.y * bh - 4.5, 9, 9);
      }

      bioVizState.enzProds.forEach(function(p) {
        if (p.life > 0) {
          ctx.fillStyle = "rgba(34, 197, 94, " + p.life.toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(bx + p.x * bw, by + p.y * bh, 5, 0, Math.PI * 2); ctx.fill();
        }
      });

      drawLegendStrip(ctx, bx, by + bh - 10, bw, [
        { color: "#94a3b8", label: "Free E" },
        { color: "#16a34a", label: "ES / P" },
        { color: "#2563eb", label: "Substrate (S)" },
        { color: "#dc2626", shape: "sq", label: "Inhibitor (I)" }
      ], textColor);

      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        const esCnt = bioVizState.enzMols.filter(function(e) { return e.state === "es"; }).length;
        const inhCnt = bioVizState.enzMols.filter(function(e) { return e.state.indexOf("inh_") === 0; }).length;
        return { x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh), lines: ["Active ES: " + esCnt + "/4 • Inhibited: " + inhCnt + "/4", "Km = " + km.toFixed(1) + " mM • Hill nH = " + nH.toFixed(1)] };
      };
      return;
    }

    const gc = Math.max(20, Math.min(80, parseFloat(document.getElementById("bioNaGcNum").value) || 52));
    const saltMm = Math.max(10, parseFloat(document.getElementById("bioNaSalt").value) || 150);
    const bp = Math.max(12, parseFloat(document.getElementById("bioNaLen").value) || 40);
    const form = Math.max(0, Math.min(50, parseFloat(document.getElementById("bioNaForm").value) || 0));
    const a260 = Math.max(0.01, parseFloat(document.getElementById("bioNaA260").value) || 1.20);
    const a280 = Math.max(0.01, parseFloat(document.getElementById("bioNaA280").value) || 0.65);
    const tm = 81.5 + 16.6 * Math.log10(saltMm / 1000) + 0.41 * gc - 500 / bp - 0.63 * form;
    const dH = (7.5 + 0.025 * gc) * Math.min(bp, 45) * 1000;
    const theta = 1 / (1 + Math.exp((dH / 8.3144626) * (1 / (bioVizState.naTemp + 273.15) - 1 / (tm + 273.15))));

    if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const ratio = a260 / a280;
      const purityTag = ratio < 1.7 ? "Protein contam." : (ratio > 2.0 ? "RNA-rich" : "Pure dsDNA");
      const naBadge = ratio >= 1.75 && ratio <= 2.0
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Pure dsDNA (" + ratio.toFixed(2) + ")</span>"
        : '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " " + purityTag + " (" + ratio.toFixed(2) + ")</span>";
      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Sample Purity</span>' + naBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Melting Temp. T<sub>m</sub></div><div class="res-metric-val">' + tm.toFixed(1) + ' °C</div><div class="res-metric-sub">Stage T = ' + bioVizState.naTemp.toFixed(1) + " °C</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Melted / Rel. A<sub>260</sub></div><div class="res-metric-val">' + Math.round(theta * 100) + '%</div><div class="res-metric-sub">A₂₆₀/A₂₈₀ = ' + ratio.toFixed(2) + "</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>T<sub>m</sub> =</strong> 81.5 + 16.6·log<sub>10</sub>[Na⁺] + 0.41(%GC) − 500/N − 0.63(%Form)</span>" +
        '<span class="mono">T<sub>m</sub> = ' + tm.toFixed(1) + " °C • " + Math.round(theta * 100) + "% ssDNA</span>"
      );
    }

    conceptTitle.innerHTML = "dsDNA Melting Bubbles, Na⁺ Screening &amp; A₂₆₀/A₂₈₀ Purity";
    conceptText.innerHTML =
      "AT-rich interior segments unzip first into local melting bubbles before triple-bonded G≡C clamps separate; click the thermal bar below the helix to hold any temperature.";

    const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 64) * 0.60 } : { x: 20, y: 30, w: W * 0.62, h: H - 56 };
    const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 24, w: W - 40, h: (H - 64) * 0.34 } : { x: W * 0.68, y: 30, w: W * 0.28, h: H - 56 };

    ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
    ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);
    ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

    ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("Double Helix (" + bioVizState.naTemp.toFixed(0) + " °C vs Tm " + tm.toFixed(1) + " °C)", s1.x, s1.y - 8);
    ctx.fillText("UV Purity (A₂₆₀/A₂₈₀)", s2.x, s2.y - 8);

    const nPairs = 12;
    const midY = s1.y + s1.h * 0.37;
    const nGC = Math.round((gc / 100) * nPairs);
    const seqPattern = [0, 11, 1, 10, 2, 9, 3, 8, 4, 7, 5, 6];
    const isGcIdx = new Set(seqPattern.slice(0, nGC));
    const nSalt = Math.min(8, Math.max(1, Math.round(Math.log10(saltMm) * 2.5)));

    const topPts = [], botPts = [];
    for (let i = 0; i < nPairs; i++) {
      const px = s1.x + 26 + (i / (nPairs - 1)) * (s1.w - 52);
      const isGC = isGcIdx.has(i);
      const localTm = isGC ? (tm + 6.5) : (tm - 6.5);
      const pairOpen = 1 / (1 + Math.exp((dH / 8.3144626) * (1 / (bioVizState.naTemp + 273.15) - 1 / (localTm + 273.15))));
      const twist = Math.sin(i * 0.72 + emSimState.t * 0.55) * (1 - pairOpen * 0.85);
      const sep = 10 + Math.abs(twist) * 7 + pairOpen * (s1.h * 0.20);
      const ty = midY - sep, by = midY + sep;
      topPts.push([px, ty]); botPts.push([px, by]);

      if (pairOpen < 0.45) {
        ctx.strokeStyle = isGC ? "#16a34a" : "#f59e0b";
        ctx.lineWidth = 1.5;
        const nHb = isGC ? 3 : 2;
        for (let h = 0; h < nHb; h++) {
          const hx = px + (h - (nHb - 1) / 2) * 3.0;
          ctx.beginPath(); ctx.moveTo(hx, ty + 6); ctx.lineTo(hx, by - 6); ctx.stroke();
        }
      }

      ctx.fillStyle = isGC ? "#2563eb" : "#dc2626";
      ctx.fillRect(px - 3.8, ty, 7.6, 8);
      ctx.fillStyle = isGC ? "#16a34a" : "#f59e0b";
      ctx.fillRect(px - 3.8, by - 8, 7.6, 8);
    }

    ctx.strokeStyle = textColor; ctx.lineWidth = 2.8;
    [topPts, botPts].forEach(function(pts) {
      ctx.beginPath();
      pts.forEach(function(pt, i) { if (i === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); });
      ctx.stroke();
    });

    for (let k = 0; k < nSalt; k++) {
      const sx = s1.x + 24 + (k / Math.max(1, nSalt - 1)) * (s1.w - 48);
      const syOff = Math.sin(emSimState.t * 2.2 + k) * 3;
      ctx.fillStyle = "#06b6d4";
      ctx.beginPath(); ctx.arc(sx, midY - 26 - (k % 2) * 8 + syOff, 3.8, 0, Math.PI * 2); ctx.fill();
    }

    if (form > 5) {
      const nForm = Math.round((form / 50) * 5);
      for (let k = 0; k < nForm; k++) {
        const fx = s1.x + 38 + k * ((s1.w - 76) / Math.max(1, nForm));
        ctx.fillStyle = "#9333ea";
        ctx.fillRect(fx - 3, midY - 3, 6, 6);
      }
    }

    const barSc = { x: s1.x + 42, y: s1.y + s1.h - 36, w: s1.w - 84, h: 8 };
    const tmFrac = Math.max(0, Math.min(1, (tm - 20) / 85));
    const tFrac = Math.max(0, Math.min(1, (bioVizState.naTemp - 20) / 85));

    ctx.fillStyle = gridColor;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(barSc.x, barSc.y, barSc.w, barSc.h, 4);
    else ctx.rect(barSc.x, barSc.y, barSc.w, barSc.h);
    ctx.fill();

    ctx.fillStyle = "#7b1113";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(barSc.x, barSc.y, Math.max(6, tFrac * barSc.w), barSc.h, 4);
    else ctx.rect(barSc.x, barSc.y, Math.max(6, tFrac * barSc.w), barSc.h);
    ctx.fill();

    const tmX = barSc.x + tmFrac * barSc.w;
    ctx.fillStyle = "#d97706";
    ctx.fillRect(tmX - 1.5, barSc.y - 4, 3, barSc.h + 8);
    ctx.font = "700 9.5px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Tₘ", tmX, barSc.y - 8);

    const knobX = barSc.x + tFrac * barSc.w;
    const knobY = barSc.y + barSc.h / 2;
    ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113";
    ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(knobX, knobY, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = "700 9.5px JetBrains Mono, monospace";
    ctx.textAlign = "right";
    ctx.fillText("20°C", barSc.x - 6, knobY + 3);
    ctx.textAlign = "left";
    ctx.fillText("105°C", barSc.x + barSc.w + 6, knobY + 3);

    drawLegendStrip(ctx, s1.x, s1.y + s1.h - 11, s1.w, [
      { color: "#16a34a", label: "G≡C" },
      { color: "#f59e0b", label: "A=T" },
      { color: "#06b6d4", label: "Na⁺" },
      { color: "#9333ea", shape: "sq", label: "Formamide" }
    ], textColor);

    const uvMax = Math.max(a260 * 1.4, a280, 1.5);
    const uBarH = Math.min(s2.h - 52, s2.h * 0.56), uBarW = 20;
    const uTop = s2.y + Math.max(8, (s2.h - (uBarH + 32)) / 2);
    const x260 = s2.x + s2.w * 0.34 - uBarW / 2, x280 = s2.x + s2.w * 0.66 - uBarW / 2;
    const h260 = Math.min(uBarH, ((a260 * (1 + 0.38 * theta)) / uvMax) * uBarH);
    const h280 = Math.min(uBarH, (a280 / uvMax) * uBarH);

    ctx.strokeStyle = textColor;
    ctx.strokeRect(x260, uTop, uBarW, uBarH);
    ctx.strokeRect(x280, uTop, uBarW, uBarH);
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(x260 + 2, uTop + uBarH - h260, uBarW - 4, h260);
    ctx.fillStyle = "#9333ea";
    ctx.fillRect(x280 + 2, uTop + uBarH - h280, uBarW - 4, h280);

    ctx.fillStyle = textColor; ctx.font = "700 10.5px JetBrains Mono, monospace"; ctx.textAlign = "center";
    ctx.fillText("260", x260 + uBarW / 2, uTop + uBarH + 14);
    ctx.fillText("280", x280 + uBarW / 2, uTop + uBarH + 14);
    ctx.font = "700 11px JetBrains Mono, monospace";
    ctx.fillText("Ratio " + (a260 / a280).toFixed(2), s2.x + s2.w / 2, uTop + uBarH + 29);
    ctx.textAlign = "left";

    vlabState.hoverSolver = function(px, py) {
      if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
        return { x: px, y: py, noLine: true, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: ["Temp: " + bioVizState.naTemp.toFixed(1) + " °C (Drag slider to scrub)", Math.round(theta * 100) + "% melted • " + gc + "% GC"] };
      }
      return null;
    };
    function updateNaTempFromPx(px) {
      const f = Math.max(0, Math.min(1, (px - barSc.x) / barSc.w));
      bioVizState.naAutoSweep = false;
      bioVizState.naTemp = 20 + f * 85;
      renderActiveVLab();
    }
    vlabState.clickSolver = function(px, py) {
      if (px >= barSc.x - 10 && px <= barSc.x + barSc.w + 10 && py >= barSc.y - 16 && py <= barSc.y + barSc.h + 16) {
        updateNaTempFromPx(px);
      }
    };
    vlabState.dragSolver = function(px, py, isStart) {
      if (isStart && !(px >= barSc.x - 10 && px <= barSc.x + barSc.w + 10 && py >= barSc.y - 16 && py <= barSc.y + barSc.h + 16)) {
        return false;
      }
      updateNaTempFromPx(px);
      return true;
    };
  }
  
  const envSoilVizState = {
    ready: false,
    lastKey: "",
    soilBubbles: [],
    soilUptake: [],
    riverParts: [],
    riverFish: [],
    metalFlocs: [],
    gacIons: [],
    rainDrops: [],
    oceanCo2: [],
    oceanIons: [],
    oceanSparks: [],
    leachIons: [],
    xylemDots: [],
    smogHour: 13.5,
    smogAutoCycle: true,
    smogPlumes: [],
    smogCars: []
  };

  function initEnvSoilViz() {
    envSoilVizState.ready = true;
    envSoilVizState.lastKey = vlabState.active + ":" + (vlabState.envSub || "");

    envSoilVizState.soilBubbles = [];
    for (let i = 0; i < 14; i++) {
      envSoilVizState.soilBubbles.push({
        x: 0.14 + ((i * 0.17) % 0.72),
        life: (i * 0.11) % 1,
        spd: 0.24 + (i % 3) * 0.06
      });
    }
    envSoilVizState.soilUptake = [];
    for (let i = 0; i < 6; i++) {
      envSoilVizState.soilUptake.push({ life: (i / 6), branch: (i % 3) - 1 });
    }

    envSoilVizState.riverParts = [];
    for (let i = 0; i < 30; i++) {
      envSoilVizState.riverParts.push({
        x: (i / 30),
        y: 0.14 + ((i * 0.23) % 0.72),
        spd: 0.12 + (i % 4) * 0.025,
        isO2: i % 2 === 0
      });
    }
    envSoilVizState.riverFish = [
      { x: 0.18, y: 0.44, dir: 1 },
      { x: 0.68, y: 0.62, dir: -1 },
      { x: 0.84, y: 0.48, dir: 1 }
    ];

    envSoilVizState.metalFlocs = [];
    for (let i = 0; i < 18; i++) {
      envSoilVizState.metalFlocs.push({
        x: 0.12 + ((i * 0.21) % 0.76),
        y: 0.18 + ((i * 0.29) % 0.52),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.06),
        vy: 0.08 + (i % 3) * 0.04
      });
    }
    envSoilVizState.gacIons = [];
    for (let i = 0; i < 12; i++) {
      envSoilVizState.gacIons.push({
        x: 0.16 + ((i * 0.19) % 0.68),
        y: (i * 0.13) % 1,
        spd: 0.28 + (i % 3) * 0.06
      });
    }

    envSoilVizState.rainDrops = [];
    for (let i = 0; i < 22; i++) {
      envSoilVizState.rainDrops.push({
        x: 0.08 + ((i * 0.17) % 0.84),
        y: (i * 0.13) % 1,
        spd: 0.55 + (i % 3) * 0.12
      });
    }

    envSoilVizState.oceanCo2 = [];
    for (let i = 0; i < 14; i++) {
      envSoilVizState.oceanCo2.push({
        x: 0.10 + ((i * 0.23) % 0.80),
        y: 0.06 + ((i * 0.19) % 0.34),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.07),
        vy: 0.08 + (i % 3) * 0.03
      });
    }
    envSoilVizState.oceanIons = [];
    for (let i = 0; i < 16; i++) {
      envSoilVizState.oceanIons.push({
        x: 0.10 + ((i * 0.27) % 0.80),
        y: 0.38 + ((i * 0.21) % 0.36),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.05),
        vy: ((i % 3 === 0 ? 1 : -1) * 0.04)
      });
    }
    envSoilVizState.oceanSparks = [];
    for (let i = 0; i < 10; i++) {
      envSoilVizState.oceanSparks.push({
        x: 0.14 + (i % 5) * 0.17 + (i >= 5 ? 0.04 : -0.04),
        life: (i * 0.17) % 1
      });
    }

    envSoilVizState.leachIons = [];
    for (let i = 0; i < 18; i++) {
      envSoilVizState.leachIons.push({
        x: 0.12 + ((i * 0.19) % 0.76),
        y: 0.28 + ((i * 0.23) % 0.44),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.04),
        vy: 0.09 + (i % 3) * 0.03
      });
    }
    envSoilVizState.xylemDots = [];
    for (let i = 0; i < 8; i++) {
      envSoilVizState.xylemDots.push({ life: (i / 8), lane: i % 2 });
    }

    envSoilVizState.smogHour = 13.5;
    envSoilVizState.smogAutoCycle = true;
    envSoilVizState.smogPlumes = [];
    for (let i = 0; i < 16; i++) {
      envSoilVizState.smogPlumes.push({
        x: 0.12 + ((i * 0.17) % 0.76),
        y: 0.74 - ((i * 0.11) % 0.42),
        life: (i * 0.15) % 1,
        kind: i % 2 === 0 ? "no" : "voc"
      });
    }
    envSoilVizState.smogCars = [];
    for (let i = 0; i < 10; i++) {
      envSoilVizState.smogCars.push({
        x: (i / 10),
        dir: i % 2 === 0 ? 1 : -1,
        spd: 0.14 + (i % 3) * 0.04
      });
    }
  }

  function stepEnvSoilViz(dt) {
    const curKey = vlabState.active + ":" + (vlabState.envSub || "");
    if (!envSoilVizState.ready || envSoilVizState.lastKey !== curKey) initEnvSoilViz();

    if (vlabState.active === "soil") {
      const cec = parseFloat(document.getElementById("soilTexture")?.value) || 18;
      const basePH = Math.max(3.5, Math.min(7.0, parseFloat(document.getElementById("soilInitPhNum")?.value) || 4.65));
      const lime = parseFloat(document.getElementById("soilLimeNum")?.value) || 0;
      const soilPH = Math.min(7.8, basePH + (lime * 10.5) / cec);
      if (lime > 0.1 && soilPH < 7.2) {
        envSoilVizState.soilBubbles.forEach(function(b) {
          b.life += dt * b.spd * (0.6 + Math.min(2, lime * 0.2));
          if (b.life >= 1) b.life = 0;
        });
      }
      const uptakeSpd = (soilPH >= 5.2 && soilPH <= 7.4) ? 0.45 : 0.20;
      envSoilVizState.soilUptake.forEach(function(u) {
        u.life += dt * uptakeSpd;
        if (u.life >= 1) u.life = 0;
      });
      return;
    }

    const sub = vlabState.envSub || "watershed";
    if (sub === "watershed") {
      const wsMode = document.getElementById("envWsMode")?.value || "dosag";
      if (wsMode === "dosag") {
        const flow = Math.max(0.5, parseFloat(document.getElementById("envStreamFlow")?.value) || 2.0);
        const d = computeEnvDoSagParams();
        envSoilVizState.riverParts.forEach(function(p) {
          p.x += p.spd * (flow / 2.0) * dt;
          if (p.x > 1.0) p.x = 0.02;
        });
        envSoilVizState.riverFish.forEach(function(f) {
          const localDo = d.doAtKm(f.x * d.maxKm).doVal;
          const nextX = Math.max(0.05, Math.min(0.95, f.x + f.dir * 0.04));
          const nextDo = d.doAtKm(nextX * d.maxKm).doVal;
          if (localDo < 4.0) {
            f.x += f.dir * 0.015 * dt;
          } else if (localDo < 4.8) {
            f.dir = f.x * d.maxKm < d.critKm ? -1 : 1;
            f.x += f.dir * 0.095 * dt;
          } else {
            if (nextDo < 4.8) f.dir *= -1;
            f.x += f.dir * 0.055 * dt;
          }
          if (f.x < 0.06) { f.x = 0.06; f.dir = 1; }
          if (f.x > 0.94) { f.x = 0.94; f.dir = -1; }
        });
      } else if (wsMode === "metal") {
        const mSt = computeEnvMetalState();
        envSoilVizState.metalFlocs.forEach(function(m) {
          m.x += m.vx * dt;
          if (m.x < 0.08 || m.x > 0.92) m.vx *= -1;
          if (mSt.precipitates) {
            m.y += m.vy * dt;
            if (m.y > 0.86) m.y = 0.18;
          } else {
            m.y += Math.sin(emSimState.t * 2 + m.x * 10) * 0.06 * dt;
            if (m.y < 0.16) m.y = 0.16;
            if (m.y > 0.72) m.y = 0.72;
          }
        });
        envSoilVizState.gacIons.forEach(function(g) {
          g.y += g.spd * dt;
          if (g.y > 1.0) g.y = 0;
        });
      } else {
        const natAlk = parseFloat(document.getElementById("envWatershedAlk")?.value) || 65;
        const limeDose = Math.max(0, parseFloat(document.getElementById("envLimeRemed")?.value) || 0);
        const alkMg = natAlk + limeDose;
        const loadMeq = Math.max(0, parseFloat(document.getElementById("envAcidLoadNum")?.value) || 0.9);
        if (loadMeq > 0.02) {
          envSoilVizState.rainDrops.forEach(function(r) {
            r.y += r.spd * (0.5 + loadMeq * 0.35) * dt;
            if (r.y > 0.76) r.y = 0.18;
          });
        }
        if (loadMeq > 0.02 && alkMg > 10) {
          envSoilVizState.soilBubbles.forEach(function(b) {
            b.life += dt * b.spd;
            if (b.life >= 1) b.life = 0;
          });
        }
      }
      return;
    }
  
    if (sub === "ocean") {
      const pco2 = parseFloat(document.getElementById("envPco2Num")?.value) || 425;
      const flux = 0.6 + (pco2 / 600);
      envSoilVizState.oceanCo2.forEach(function(c) {
        c.x += c.vx * dt;
        c.y += c.vy * flux * dt;
        if (c.x < 0.08 || c.x > 0.92) c.vx *= -1;
        if (c.y > 0.44) c.y = 0.06;
      });
      envSoilVizState.oceanIons.forEach(function(ion) {
        ion.x += ion.vx * dt;
        ion.y += ion.vy * dt;
        if (ion.x < 0.08 || ion.x > 0.92) ion.vx *= -1;
        if (ion.y < 0.36 || ion.y > 0.72) ion.vy *= -1;
      });
      envSoilVizState.oceanSparks.forEach(function(sp) {
        sp.life += dt * 0.48;
        if (sp.life >= 1) sp.life = 0;
      });
      return;
    }

    if (sub === "leaching") {
      const lSt = computeEnvLeachingParams();
      const nMobile = Math.round((lSt.mobPct / 100) * envSoilVizState.leachIons.length);
      const edtaBoost = lSt.phytoMult > 1.65 ? 1.25 : 1.0;
      envSoilVizState.rainDrops.forEach(function(r) {
        r.y += r.spd * 0.45 * dt;
        if (r.y > 0.78) r.y = 0.14;
      });
      envSoilVizState.leachIons.forEach(function(ion, idx) {
        if (idx < nMobile) {
          ion.y += ion.vy * dt * (0.5 + lSt.mobPct / 65) * edtaBoost;
          if (ion.y > 0.88) ion.y = 0.29;
        } else {
          ion.x += Math.sin(emSimState.t * 2 + idx) * 0.015 * dt;
          if (ion.y > 0.67 || ion.y < 0.29) ion.y = 0.34 + ((idx * 0.11) % 0.31);
        }
      });
      envSoilVizState.xylemDots.forEach(function(xd) {
        xd.life += dt * (0.28 * lSt.phytoMult);
        if (xd.life >= 1) xd.life = 0;
      });
      return;
    }
    
    if (envSoilVizState.smogAutoCycle) {
      envSoilVizState.smogHour = (envSoilVizState.smogHour + dt * 1.4) % 24;
    }
    const inv = parseFloat(document.getElementById("envInversion")?.value) || 1.0;
    const windSpd = inv < 0.8 ? 0.22 : (inv > 1.2 ? 0.03 : 0.10);
    envSoilVizState.smogPlumes.forEach(function(p) {
      p.life += dt * 0.45;
      p.x += windSpd * dt;
      if (p.x > 0.92) p.x = 0.12;
      if (p.life >= 1) p.life = 0;
    });
    envSoilVizState.smogCars.forEach(function(c) {
      c.x = (c.x + c.dir * c.spd * dt + 1) % 1;
    });
  }

  function renderSoilViz(ctx, W, H, textColor, gridColor) {
    if (!envSoilVizState.ready || envSoilVizState.lastKey !== "soil:") initEnvSoilViz();
    const cec = parseFloat(document.getElementById("soilTexture").value) || 18;
    const crop = document.getElementById("soilCrop").value;
    const lime = parseFloat(document.getElementById("soilLimeNum").value) || 0;
    const basePH = Math.max(3.5, Math.min(7.0, parseFloat(document.getElementById("soilInitPhNum")?.value) || 4.65));
    const targetPH = ({ rice: 6.0, corn: 6.2, legume: 6.5 }[crop]) || 6.2;
    const soilPH = Math.min(7.8, basePH + (lime * 10.5) / cec);
    const baseSat = Math.min(100, Math.round(28 + ((soilPH - 4.5) / 2.8) * 72));
    const reqLime = Math.max(0, ((targetPH - basePH) * cec) / 10.5);
    const nA = Math.round(Math.max(25, Math.min(100, 100 - Math.abs(soilPH - 6.5) * 32)));
    const pA = Math.round(Math.max(15, Math.min(100, 100 - Math.abs(soilPH - 6.5) * 42)));
    const kA = Math.round(Math.max(30, Math.min(100, 100 - Math.abs(soilPH - 6.4) * 28)));
    const now = performance.now();

    if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const phBadge = Math.abs(soilPH - targetPH) <= 0.3
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Optimal Crop pH</span>"
        : (soilPH < targetPH - 0.3
          ? '<span class="lab-status-pill warn">Acidic — Needs Lime</span>'
          : (lime <= 0 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Above Target (No Lime Needed)</span>" : '<span class="lab-status-pill warn">Over-Limed (&gt; Target)</span>'));
      const fertRec = crop === "rice" ? "90-30-30 kg NPK/ha" : (crop === "corn" ? "120-60-60 kg NPK/ha" : "30-60-60 kg NPK/ha");
      document.getElementById("soilReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Liming Status</span>' + phBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Soil pH</div><div class="res-metric-val">' + soilPH.toFixed(2) + '</div><div class="res-metric-sub">' + baseSat + "% Base Sat.</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Lime Req. (pH ' + targetPH.toFixed(1) + ')</div><div class="res-metric-val">' + reqLime.toFixed(2) + ' t/ha</div><div class="res-metric-sub">' + fertRec + "</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>Exchange:</strong> 2 Soil–H⁺ + CaCO₃ → Soil–Ca²⁺ + H₂O + CO₂↑</span>" +
        '<span class="mono">CEC = ' + cec + " cmol(+)/kg • Base Sat. " + baseSat + "%</span>"
      );
      syncSoilLabChallenge();
      const barsEl = document.getElementById("soilNutrientBars");
      if (barsEl) {
        barsEl.innerHTML = [["Nitrogen (N)", nA], ["Phosphorus (P)", pA], ["Potassium (K)", kA]].map(function(it) {
          return '<div class="nutrient-row"><div class="nutrient-row-head"><span>' + it[0] + "</span><span>" + it[1] + '%</span></div><div class="nutrient-track"><div class="nutrient-fill" style="width:' + it[1] + '%"></div></div></div>';
        }).join("");
      }
    }

    document.getElementById("labConceptTitle").textContent = "Soil Clay Micelle Exchange & Rhizosphere Health";
    document.getElementById("labConceptText").textContent =
      "Dissolving CaCO₃ swaps out Al³⁺ and H⁺ on clay micelles with Ca²⁺, releasing locked-up phosphate and restoring root N–P–K uptake; over-liming above pH 7.4 causes Ca–P and micronutrient lockup.";

    const bx = 20, by = 28, bw = W - 40, bh = H - 52;
    const gndY = by + bh * 0.38;

    ctx.fillStyle = "rgba(56, 189, 248, 0.08)";
    ctx.fillRect(bx, by, bw, gndY - by);
    if (crop === "rice") {
      ctx.fillStyle = "rgba(14, 165, 233, 0.25)";
      ctx.fillRect(bx, gndY - 12, bw, 12);
    }
    ctx.fillStyle = ptState.darkMode ? "rgba(120, 53, 15, 0.42)" : "rgba(180, 83, 9, 0.16)";
    ctx.fillRect(bx, gndY, bw, by + bh - gndY);
    ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("Rhizosphere & Clay Micelles (CEC " + cec + " • pH " + soilPH.toFixed(2) + ")", bx, by - 8);

    const plantHealthy = soilPH >= 5.2 && soilPH <= 7.4;
    const rootDepth = plantHealthy ? (bh * 0.42) : (bh * 0.20);
    const stemX = bx + bw * 0.25;

    ctx.strokeStyle = plantHealthy ? "#16a34a" : "#ca8a04";
    ctx.lineCap = "round";
    if (crop === "rice") {
      ctx.lineWidth = 2.4;
      [-14, -4, 6, 16].forEach(function(off, idx) {
        ctx.beginPath();
        ctx.moveTo(stemX + off * 0.4, gndY);
        ctx.quadraticCurveTo(stemX + off * 1.1, gndY - bh * 0.18, stemX + off * 1.6, gndY - bh * (0.24 + (idx % 2) * 0.05));
        ctx.stroke();
      });
    } else if (crop === "corn") {
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(stemX, gndY); ctx.lineTo(stemX, gndY - bh * 0.30); ctx.stroke();
      ctx.lineWidth = 2.4;
      [-1, 1].forEach(function(dir, idx) {
        ctx.beginPath();
        ctx.moveTo(stemX, gndY - bh * (0.12 + idx * 0.06));
        ctx.quadraticCurveTo(stemX + dir * 24, gndY - bh * 0.28, stemX + dir * 36, gndY - bh * 0.16);
        ctx.stroke();
      });
      ctx.fillStyle = "#facc15";
      ctx.beginPath(); ctx.arc(stemX, gndY - bh * 0.31, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(stemX, gndY); ctx.lineTo(stemX, gndY - bh * 0.24); ctx.stroke();
      ctx.fillStyle = plantHealthy ? "#16a34a" : "#ca8a04";
      [[-14, -0.18], [14, -0.18], [0, -0.26]].forEach(function(lf) {
        ctx.beginPath(); ctx.arc(stemX + lf[0], gndY + bh * lf[1], 7, 0, Math.PI * 2); ctx.fill();
      });
    }

    ctx.strokeStyle = plantHealthy ? "#f8fafc" : "#b45309";
    ctx.lineWidth = 2.0;
    for (let r = -2; r <= 2; r++) {
      ctx.beginPath();
      ctx.moveTo(stemX, gndY);
      ctx.quadraticCurveTo(stemX + r * 14, gndY + rootDepth * 0.48, stemX + r * 20, gndY + rootDepth);
      ctx.stroke();
      if (crop === "legume" && soilPH >= 5.5 && r !== 0) {
        ctx.fillStyle = "#f472b6";
        ctx.beginPath(); ctx.arc(stemX + r * 11, gndY + rootDepth * 0.52, 3.6, 0, Math.PI * 2); ctx.fill();
      }
    }

    // NPK uptake dots follow exact quadratic Bézier root curves from tip toward stem
    envSoilVizState.soilUptake.forEach(function(u) {
      const r = u.branch;
      const t = 1 - u.life;
      const omt = 1 - t;
      const p1x = stemX + r * 14, p1y = gndY + rootDepth * 0.48;
      const p2x = stemX + r * 20, p2y = gndY + rootDepth;
      const ux = omt * omt * stemX + 2 * omt * t * p1x + t * t * p2x;
      const uy = omt * omt * gndY + 2 * omt * t * p1y + t * t * p2y;
      ctx.fillStyle = plantHealthy ? "#16a34a" : "#84cc16";
      ctx.beginPath(); ctx.arc(ux, uy, plantHealthy ? 3.2 : 2.1, 0, Math.PI * 2); ctx.fill();
    });

    const isFizzing = lime > 0.1 && soilPH < 7.2;
    if (lime > 0.1) {
      const nGrains = Math.min(8, Math.max(2, Math.round(lime * 0.9)));
      for (let g = 0; g < nGrains; g++) {
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1;
        ctx.fillRect(bx + bw * 0.45 + g * 11, gndY - 3, 5, 4);
        ctx.strokeRect(bx + bw * 0.45 + g * 11, gndY - 3, 5, 4);
      }
      if (isFizzing) {
        envSoilVizState.soilBubbles.forEach(function(b) {
          const lx = bx + bw * 0.44 + b.x * (bw * 0.18);
          const ly = gndY - 2 - b.life * (gndY - by - 12);
          ctx.fillStyle = "rgba(226, 232, 240, " + (1 - b.life).toFixed(2) + ")";
          ctx.strokeStyle = "rgba(71, 85, 105, " + ((1 - b.life) * 0.72).toFixed(2) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(lx, ly, 3.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
      }
    }

    const nMic = cec <= 10 ? 2 : (cec <= 20 ? 3 : 5);
    const startMX = bx + bw * 0.50, spanMX = bw * 0.42;
    const fracCa = Math.max(0.1, Math.min(0.95, baseSat / 100));

    for (let m = 0; m < nMic; m++) {
      const mx = startMX + (m / Math.max(1, nMic - 1)) * spanMX;
      const my = gndY + bh * (m % 2 === 0 ? 0.24 : 0.42);
      const mr = 14 + (cec > 20 ? 4 : 0);
      ctx.fillStyle = ptState.darkMode ? "#78350f" : "#a16207";
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.font = "700 8px Inter, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("CEC⁻", mx, my + 3);

      for (let c = 0; c < 6; c++) {
        const ang = (c * Math.PI) / 3 + emSimState.t * 0.15;
        const cx = mx + Math.cos(ang) * (mr + 7);
        const cy = my + Math.sin(ang) * (mr + 7);
        const isCa = (c / 6) < fracCa;
        ctx.fillStyle = isCa ? "#2563eb" : "#dc2626";
        ctx.beginPath(); ctx.arc(cx, cy, 4.0, 0, Math.PI * 2); ctx.fill();
      }
      if (soilPH < 5.5) {
        ctx.fillStyle = "#9333ea";
        ctx.fillRect(mx - 21, my + mr + 2, 5.5, 5.5);
      } else if (soilPH > 7.4) {
        ctx.fillStyle = "#ec4899";
        ctx.fillRect(mx - 21, my + mr + 2, 5.5, 5.5);
      }
    }
    ctx.textAlign = "left";

    const soilLegend = [
      { color: "#2563eb", label: "Ca²⁺" },
      { color: "#dc2626", label: "Al³⁺/H⁺" }
    ];
    if (lime > 0.1) soilLegend.push({ color: "#f8fafc", stroke: "#64748b", shape: "sq", label: "CaCO₃" });
    if (isFizzing) soilLegend.push({ color: "#e2e8f0", stroke: "#475569", label: "CO₂" });
    if (soilPH < 5.5) soilLegend.push({ color: "#9333ea", shape: "sq", label: "Al/Fe–P" });
    else if (soilPH > 7.4) soilLegend.push({ color: "#ec4899", shape: "sq", label: "Ca–P" });
    soilLegend.push({ color: "#16a34a", label: "NPK" });
    drawLegendPill(ctx, bx, by + bh, bw, soilLegend, textColor);

    vlabState.hoverSolver = function(px, py) {
      if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
      if (px < bx + bw * 0.44) {
        return { x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh), lines: ["Crop: " + crop.toUpperCase() + " (pH " + soilPH.toFixed(2) + ")", "Avail: N " + nA + "% • P " + pA + "% • K " + kA + "%"] };
      }
      const lockStatus = soilPH < 5.5 ? "Al/Fe–P fixation active" : (soilPH > 7.4 ? "Ca–P & Fe/Zn lockup (>7.4)" : "Phosphorus & cations unlocked");
      return { x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh), lines: ["CEC = " + cec + " • Base Sat.: " + baseSat + "%", lockStatus] };
    };
  }

  function renderEnvViz(ctx, W, H, textColor, gridColor) {
    const sub = vlabState.envSub || "watershed";
    const curKey = "envchem:" + sub;
    if (!envSoilVizState.ready || envSoilVizState.lastKey !== curKey) initEnvSoilViz();
    const isNarrow = W < 460;
    const now = performance.now();
    const out = document.getElementById("envReadout");
    const conceptTitle = document.getElementById("labConceptTitle");
    const conceptText = document.getElementById("labConceptText");

    if (sub === "watershed") {
      const wsMode = document.getElementById("envWsMode").value;
      if (wsMode === "dosag") {
        const d = computeEnvDoSagParams();
        const flow = Math.max(0.5, parseFloat(document.getElementById("envStreamFlow").value) || 2.0);
        const reaer = parseFloat(document.getElementById("envReaerFactor").value) || 1.0;
        const nut = Math.max(1.0, parseFloat(document.getElementById("envNutNum").value) || 1.4);

        if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
          vlabState.lastDomSyncMs = now;
          const badge = d.minDo >= 6
            ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Healthy (DO ≥ 6 mg/L)</span>"
            : (d.minDo >= 4 ? '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " Stressed (4–6 mg/L)</span>" : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Hypoxic (&lt; 4 mg/L)</span>");
          out.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
              '<span class="res-metric-label" style="margin:0;">Stream Health</span>' + badge +
            "</div>" +
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Critical Min. DO</div><div class="res-metric-val">' + d.minDo.toFixed(2) + ' mg/L</div><div class="res-metric-sub">x<sub>c</sub> = ' + d.critKm.toFixed(1) + " km</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">DO<sub>sat</sub> &amp; Eff. BOD</div><div class="res-metric-val">' + d.doSat.toFixed(2) + ' mg/L</div><div class="res-metric-sub">L<sub>0</sub> = ' + d.l0.toFixed(1) + " mg/L</div></div>" +
            "</div>";
          setLabDynamicEq(
            "<span><strong>Streeter–Phelps:</strong> D(t) = [k₁L₀/(k₂−k₁)](e<sup>−k₁t</sup> − e<sup>−k₂t</sup>) + D₀e<sup>−k₂t</sup></span>" +
            '<span class="mono">k₁=' + d.k1.toFixed(2) + " d⁻¹ • k₂=" + d.k2.toFixed(2) + " d⁻¹</span>"
          );
          syncWatershedChallenge("dosag");
        }

        conceptTitle.textContent = "River Eutrophication, Algal Blooms & DO Sag";
        conceptText.textContent =
          "Excess nutrient runoff drives surface algal mats and high BOD decay downstream until turbulent surface reaeration restores dissolved oxygen.";

        const rx = 20, ry = 30, rw = W - 40, rh = H - 54;
        const surfY = ry + rh * 0.22, bedY = ry + rh * 0.77;

        ctx.fillStyle = "rgba(148, 163, 184, 0.06)";
        ctx.fillRect(rx, ry, rw, surfY - ry);

        const grad = ctx.createLinearGradient(rx, 0, rx + rw, 0);
        const zoneRuns = [];
        let curZone = null;
        for (let s = 0; s <= 24; s++) {
          const frac = s / 24;
          const localDo = d.doAtKm(frac * d.maxKm).doVal;
          const col = localDo < 4.0
            ? "rgba(220, 38, 38, 0.26)"
            : (localDo < 6.0 ? "rgba(234, 179, 8, 0.22)" : "rgba(37, 99, 235, 0.22)");
          grad.addColorStop(frac, col);
          const zKey = localDo < 4.0 ? "Hypoxic (<4)" : (localDo < 6.0 ? "Stressed (4–6)" : "Healthy (≥6)");
          if (!curZone || curZone.key !== zKey) {
            curZone = { key: zKey, start: frac, end: frac, col: localDo < 4.0 ? "#b91c1c" : (localDo < 6.0 ? "#b45309" : "#1d4ed8") };
            zoneRuns.push(curZone);
          } else {
            curZone.end = frac;
          }
        }
        ctx.fillStyle = grad;
        ctx.fillRect(rx, surfY, rw, bedY - surfY);

        ctx.fillStyle = ptState.darkMode ? "rgba(120, 113, 108, 0.34)" : "rgba(168, 162, 158, 0.28)";
        ctx.fillRect(rx, bedY, rw, ry + rh - bedY);

        if (nut > 1.05) {
          const bloomStart = rx + rw * 0.10;
          const bloomW = Math.min(rw * 0.44, rw * (0.14 + (nut - 1.0) * 0.15));
          const algaeGrad = ctx.createLinearGradient(bloomStart, 0, bloomStart + bloomW, 0);
          algaeGrad.addColorStop(0, "rgba(22, 163, 74, 0.65)");
          algaeGrad.addColorStop(0.65, "rgba(101, 163, 13, 0.62)");
          algaeGrad.addColorStop(1, "rgba(133, 77, 14, 0.58)");
          ctx.fillStyle = algaeGrad;
          ctx.fillRect(bloomStart, surfY - 3.5, bloomW, 7);
          for (let dIdx = 0; dIdx < 6; dIdx++) {
            const dx = bloomStart + bloomW * (0.52 + dIdx * 0.08);
            const dropOff = ((emSimState.t * 22 + dIdx * 11) % 36);
            ctx.fillStyle = "rgba(120, 53, 15, " + (0.68 - dropOff / 58).toFixed(2) + ")";
            ctx.beginPath(); ctx.arc(dx, surfY + 6 + dropOff, 2.2, 0, Math.PI * 2); ctx.fill();
          }
        }

        ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.2; ctx.beginPath();
        const amp = reaer > 1.3 ? 5.2 : (reaer < 0.8 ? 1.2 : 2.8);
        for (let px = 0; px <= rw; px += 6) {
          const wy = surfY + Math.sin(px * 0.09 - emSimState.t * 4 * flow) * amp;
          if (px === 0) ctx.moveTo(rx + px, wy); else ctx.lineTo(rx + px, wy);
        }
        ctx.stroke();

        const critX = rx + (d.critKm / d.maxKm) * rw;
        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#dc2626";
        ctx.beginPath(); ctx.moveTo(critX, surfY); ctx.lineTo(critX, bedY); ctx.stroke();
        ctx.restore();

        ctx.font = "700 8.8px Inter, sans-serif";
        ctx.textAlign = "center";
        zoneRuns.forEach(function(z) {
          const zw = (z.end - z.start) * rw;
          if (zw >= 74) {
            ctx.fillStyle = ptState.darkMode ? "#f8fafc" : z.col;
            ctx.fillText(z.key, rx + ((z.start + z.end) / 2) * rw, surfY + 14);
          }
        });
        ctx.textAlign = "left";

        ctx.fillStyle = ptState.darkMode ? "#475569" : "#64748b";
        ctx.fillRect(rx - 4, ry + 6, 22, 13);
        ctx.fillStyle = "rgba(180, 83, 9, 0.58)";
        ctx.beginPath(); ctx.moveTo(rx + 18, ry + 12); ctx.lineTo(rx + 36, surfY + 12); ctx.lineTo(rx + 14, surfY + 12); ctx.closePath(); ctx.fill();

        envSoilVizState.riverParts.forEach(function(p) {
          const isUpstream = p.x < 0.045;
          const local = d.doAtKm(p.x * d.maxKm);
          const px = rx + p.x * rw, py = surfY + 22 + p.y * (bedY - surfY - 28);
          if (p.isO2) {
            const o2Val = isUpstream ? d.doSat : local.doVal;
            const rO2 = 1.8 + (o2Val / Math.max(1, d.doSat)) * 3.5;
            ctx.fillStyle = "rgba(56, 189, 248, 0.85)";
            ctx.beginPath(); ctx.arc(px, py, rO2, 0, Math.PI * 2); ctx.fill();
          } else if (!isUpstream) {
            const rBod = Math.min(5.2, 1.5 + (local.bodVal / 30) * 3.4);
            if (rBod > 1.8) {
              ctx.fillStyle = "rgba(180, 83, 9, 0.72)";
              ctx.beginPath(); ctx.arc(px, py, rBod, 0, Math.PI * 2); ctx.fill();
            }
          }
        });

        envSoilVizState.riverFish.forEach(function(f) {
          const fx = rx + f.x * rw, fy = surfY + 26 + f.y * (bedY - surfY - 34);
          const localDo = d.doAtKm(f.x * d.maxKm).doVal;
          const isHypoxic = localDo < 4.0;
          drawFishIcon(ctx, fx, fy, f.dir, isHypoxic ? "#94a3b8" : "#f59e0b", isHypoxic ? 0.35 : 0);
        });

        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(rx, ry, rw, rh);
        ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
        ctx.fillText("River Profile (0 km Effluent → " + d.maxKm + " km Downstream)", rx, ry - 8);
        ctx.font = "700 9.5px JetBrains Mono, monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "#dc2626";
        ctx.fillText("Crit: " + d.critKm.toFixed(0) + " km", Math.max(rx + 60, Math.min(rx + rw - 44, critX)), surfY - 12);
        ctx.textAlign = "left";
        ctx.fillStyle = textColor;
        ctx.font = "600 9.5px JetBrains Mono, monospace";
        ctx.fillText("0 km", rx + 8, bedY + 12);
        ctx.textAlign = "right";
        ctx.fillText(d.maxKm + " km", rx + rw - 8, bedY + 12);
        ctx.textAlign = "left";

        drawLegendPill(ctx, rx, ry + rh, rw, [
          { color: "#38bdf8", label: "O₂" },
          { color: "#b45309", label: "BOD" },
          { color: "#16a34a", shape: "line", label: "Algae" },
          { color: "#f59e0b", label: "Fish" },
          { color: "#dc2626", shape: "line", label: "Crit." }
        ], textColor);

        vlabState.hoverSolver = function(px, py) {
          if (px < rx || px > rx + rw || py < ry || py > ry + rh) return null;
          const km = Math.max(0, Math.min(d.maxKm, ((px - rx) / rw) * d.maxKm));
          const r = d.doAtKm(km);
          return { x: px, y: py, noLine: true, padL: rx, padR: W - (rx + rw), padT: ry, padB: H - (ry + rh), lines: [km.toFixed(1) + " km • DO = " + r.doVal.toFixed(2) + " mg/L", "BOD = " + r.bodVal.toFixed(1) + " mg/L"] };
        };
        return;
      }

      if (wsMode === "metal") {
        const mSt = computeEnvMetalState();
        const ion = mSt.ion, ph = mSt.ph, dose = mSt.dose;
        const afterPrecip = mSt.afterPrecip, ce = mSt.ce, passMcl = mSt.passMcl, precipitates = mSt.precipitates;

        if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
          vlabState.lastDomSyncMs = now;
          const mBadge = passMcl ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Compliant (≤ MCL)</span>" : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Exceeds MCL</span>";
          out.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
              '<span class="res-metric-label" style="margin:0;">Treatment Target (' + ion + "²⁺)</span>" + mBadge +
            "</div>" +
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Post-Precip. / Final</div><div class="res-metric-val">' + (ce < 0.01 ? formatLabNumberHtml(ce, 2) : ce.toFixed(3)) + ' mg/L</div><div class="res-metric-sub">Precip: ' + (afterPrecip < 0.01 ? formatLabNumberHtml(afterPrecip, 2) : afterPrecip.toFixed(2)) + " mg/L</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">MCL / Carbon</div><div class="res-metric-val">' + mSt.meta.mcl + ' mg/L</div><div class="res-metric-sub">' + dose.toFixed(1) + " g/L GAC</div></div>" +
            "</div>";
          setLabDynamicEq(
            "<span><strong>Two-Stage:</strong> " + ion + "²⁺ + 2 OH⁻ ⇌ " + ion + "(OH)₂(s) → GAC Adsorption</span>" +
            '<span class="mono">Effluent = ' + (ce < 0.01 ? formatLabNumberHtml(ce, 2) : ce.toFixed(3)) + " mg/L</span>"
          );
          syncWatershedChallenge("metal");
        }

        conceptTitle.textContent = "Hydroxide Flocculation & Activated Carbon Polishing";
        conceptText.textContent =
          "Alkaline pH precipitates metal hydroxides according to Kₛₚ before water flows through the submerged granular activated carbon column.";

        const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 68) * 0.46 } : { x: 20, y: 30, w: W * 0.43, h: H - 56 };
        const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 28, w: W - 40, h: (H - 68) * 0.48 } : { x: W * 0.53, y: 30, w: W * 0.43, h: H - 56 };

        ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
        ctx.fillText("pH " + ph.toFixed(1) + " Clarifier (" + (precipitates ? "Settling Flocs" : "Dissolved") + ")", s1.x, s1.y - 8);
        ctx.fillText("Activated Carbon Column (" + dose.toFixed(1) + " g/L)", s2.x, s2.y - 8);

        ctx.save();
        if (!isNarrow) {
          const pipeY1 = s1.y + s1.h * 0.24;
          ctx.strokeStyle = gridColor; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(s1.x + s1.w, pipeY1); ctx.lineTo(s2.x, pipeY1); ctx.stroke();
          ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.5;
          ctx.setLineDash([5, 5]); ctx.lineDashOffset = -emSimState.t * 24;
          ctx.beginPath(); ctx.moveTo(s1.x + s1.w, pipeY1); ctx.lineTo(s2.x, pipeY1); ctx.stroke();
        } else {
          const pipeX = s1.x + s1.w * 0.5;
          ctx.strokeStyle = gridColor; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(pipeX, s1.y + s1.h); ctx.lineTo(pipeX, s2.y); ctx.stroke();
          ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.2;
          ctx.setLineDash([4, 4]); ctx.lineDashOffset = -emSimState.t * 20;
          ctx.beginPath(); ctx.moveTo(pipeX, s1.y + s1.h); ctx.lineTo(pipeX, s2.y); ctx.stroke();
        }
        ctx.restore();

        ctx.fillStyle = precipitates ? "rgba(56, 189, 248, 0.12)" : "rgba(239, 68, 68, 0.16)";
        ctx.fillRect(s1.x, s1.y + 12, s1.w, s1.h - 12);
        if (precipitates) {
          ctx.fillStyle = ion === "Cu" ? "rgba(2, 132, 199, 0.45)" : "rgba(100, 116, 139, 0.42)";
          ctx.fillRect(s1.x + 1, s1.y + s1.h * 0.72, s1.w - 2, s1.h * 0.28 - 1);
        }
        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
        ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);

        envSoilVizState.metalFlocs.forEach(function(m) {
          ctx.fillStyle = precipitates ? (ion === "Cu" ? "#38bdf8" : "#64748b") : "#ef4444";
          ctx.beginPath(); ctx.arc(s1.x + m.x * s1.w, s1.y + 14 + m.y * (s1.h - 24), precipitates ? 4.8 : 3.6, 0, Math.PI * 2); ctx.fill();
        });

        const bedH = dose > 0.01 ? Math.max(12, Math.min(s2.h * 0.44, (dose / 5.0) * s2.h * 0.44)) : 0;
        const bedTop = s2.y + s2.h * 0.24;
        ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
        ctx.fillRect(s2.x, s2.y + 14, s2.w, bedTop - (s2.y + 14));
        ctx.fillStyle = passMcl ? "rgba(22, 163, 74, 0.20)" : "rgba(239, 68, 68, 0.20)";
        ctx.fillRect(s2.x + 1, bedTop + bedH, s2.w - 2, s2.y + s2.h - (bedTop + bedH) - 1);
        if (bedH > 0) {
          ctx.fillStyle = ptState.darkMode ? "#1e293b" : "#334155";
          ctx.fillRect(s2.x + 8, bedTop, s2.w - 16, bedH);
          for (let g = 0; g < 14; g++) {
            const gx = s2.x + 18 + ((g * 37) % Math.max(20, s2.w - 36));
            const gy = bedTop + 5 + ((g * 19) % Math.max(8, bedH - 10));
            ctx.fillStyle = "#64748b";
            ctx.beginPath(); ctx.arc(gx, gy, 3.0, 0, Math.PI * 2); ctx.fill();
          }
        } else {
          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = gridColor;
          ctx.beginPath(); ctx.moveTo(s2.x + 10, bedTop); ctx.lineTo(s2.x + s2.w - 10, bedTop); ctx.stroke();
          ctx.restore();
          ctx.fillStyle = textColor; ctx.font = "600 9.5px Inter, sans-serif"; ctx.textAlign = "center";
          ctx.fillText("No Carbon (Bypass)", s2.x + s2.w / 2, bedTop + 14);
          ctx.textAlign = "left";
        }
        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
        ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

        const breakFrac = afterPrecip > 1e-6 ? Math.min(1, ce / afterPrecip) : 0;
        envSoilVizState.gacIons.forEach(function(g, gIdx) {
          const gy = s2.y + 16 + g.y * (s2.h - 34);
          const inBed = bedH > 0 && gy >= bedTop && gy <= bedTop + bedH;
          const inEffluent = gy > bedTop + bedH;
          let alpha = 1.0;
          if (inBed) {
            const depthFrac = (gy - bedTop) / Math.max(1, bedH);
            if (passMcl || (gIdx / envSoilVizState.gacIons.length) >= breakFrac) {
              alpha = Math.max(0.08, 1 - depthFrac * 0.92);
            }
          } else if (inEffluent && (passMcl || (gIdx / envSoilVizState.gacIons.length) >= breakFrac)) {
            return;
          }
          ctx.fillStyle = inEffluent ? ("rgba(239, 68, 68, " + alpha.toFixed(2) + ")") : ("rgba(245, 158, 11, " + alpha.toFixed(2) + ")");
          ctx.beginPath(); ctx.arc(s2.x + g.x * s2.w, gy, 3.2, 0, Math.PI * 2); ctx.fill();
        });

        ctx.fillStyle = passMcl ? (ptState.darkMode ? "#4ade80" : "#15803d") : (ptState.darkMode ? "#fca5a5" : "#dc2626");
        ctx.font = "700 10px JetBrains Mono, monospace"; ctx.textAlign = "center";
        ctx.fillText(passMcl ? "Effluent ≤ MCL ✓" : "Breakthrough ⚠", s2.x + s2.w / 2, s2.y + 13);
        ctx.textAlign = "left";

        drawLegendPill(ctx, s1.x, s1.y + s1.h, s1.w, [
          { color: "#ef4444", label: "M²⁺" },
          { color: ion === "Cu" ? "#38bdf8" : "#64748b", label: ion + "(OH)₂ Floc" }
        ], textColor);
        drawLegendPill(ctx, s2.x, s2.y + s2.h, s2.w, [
          { color: "#334155", shape: "sq", label: "GAC" },
          { color: passMcl ? "#f59e0b" : "#ef4444", label: passMcl ? "Adsorbing" : "Breakthrough" }
        ], textColor);

        vlabState.hoverSolver = function(px, py) {
          if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
            return { x: px, y: py, noLine: true, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: [ion + "²⁺ after precip: " + afterPrecip.toFixed(3) + " mg/L", ion === "Pb" && ph > 9.8 ? "Amphoteric Pb(OH)₃⁻ redissolution" : "pH = " + ph.toFixed(1)] };
          }
          if (px >= s2.x && px <= s2.x + s2.w && py >= s2.y && py <= s2.y + s2.h) {
            return { x: px, y: py, noLine: true, padL: s2.x, padR: W - (s2.x + s2.w), padT: s2.y, padB: H - (s2.y + s2.h), lines: ["Final Effluent: " + ce.toFixed(3) + " mg/L", "Target MCL: " + mSt.meta.mcl + " mg/L"] };
          }
          return null;
        };
        return;
      }

      // Mode C: Acid Rain & CaCO3 Buffering
      const natAlk = parseFloat(document.getElementById("envWatershedAlk").value) || 65;
      const limeDose = Math.max(0, parseFloat(document.getElementById("envLimeRemed").value) || 0);
      const alkMg = natAlk + limeDose;
      const loadMeq = Math.max(0, parseFloat(document.getElementById("envAcidLoadNum").value) || 0.9);
      const capMeq = alkMg / 50.043;
      const rockLabel = natAlk >= 150 ? "Limestone" : (natAlk >= 50 ? "Mixed Loam" : "Granite");
      const lakePh = (function(alk, acidMeq) {
        const net = alk / 50.043 - acidMeq;
        if (net > 0.05) return Math.min(8.3, 6.45 + 0.9 * Math.log10(net / 0.1 + 1));
        if (net > -0.05) return 5.8 + (net + 0.05) * 6;
        return Math.max(3.2, -Math.log10(Math.max(1e-5, -net * 1e-3)));
      })(alkMg, loadMeq);

      if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const arBadge = lakePh >= 6.0 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Buffered (pH ≥ 6.0)</span>" : (lakePh >= 5.5 ? '<span class="lab-status-pill warn">Alkalinity Exhausted ⚠</span>' : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Acidified (&lt; 5.5)</span>");
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Watershed Status</span>' + arBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Buffered Lake pH</div><div class="res-metric-val">' + lakePh.toFixed(2) + '</div><div class="res-metric-sub">Cap: ' + capMeq.toFixed(2) + " meq/L</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Total Alkalinity</div><div class="res-metric-val">' + alkMg + ' mg/L</div><div class="res-metric-sub">Load: ' + loadMeq.toFixed(2) + " meq/L</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Neutralization:</strong> HCO₃⁻ + H⁺ → H₂CO₃ → H₂O + CO₂↑</span>" +
          '<span class="mono">Remaining Cap: ' + Math.max(0, capMeq - loadMeq).toFixed(2) + " meq/L</span>"
        );
        syncWatershedChallenge("acidrain");
      }

      conceptTitle.textContent = "Acid Rain Runoff, Bedrock Buffering & Lake Recovery";
      conceptText.textContent =
        "Carbonate-rich limestone basins or added CaCO₃ lime neutralize falling H⁺ droplets into CO₂ fizz, keeping lake pH safe above 6.0.";

      const bx = 20, by = 30, bw = W - 40, bh = H - 56;
      const lakeY = by + bh * 0.62;

      ctx.fillStyle = "rgba(100, 116, 139, 0.06)";
      ctx.fillRect(bx, by, bw, bh);

      ctx.fillStyle = lakePh >= 6.0 ? "rgba(37, 99, 235, 0.30)" : (lakePh >= 5.5 ? "rgba(234, 179, 8, 0.30)" : "rgba(220, 38, 38, 0.32)");
      ctx.fillRect(bx + bw * 0.30, lakeY, bw * 0.70, by + bh - lakeY);

      ctx.fillStyle = natAlk >= 150 ? (ptState.darkMode ? "#64748b" : "#cbd5e1") : (natAlk >= 50 ? (ptState.darkMode ? "#78350f" : "#a16207") : (ptState.darkMode ? "#334155" : "#475569"));
      ctx.beginPath();
      ctx.moveTo(bx, lakeY - 34); ctx.lineTo(bx + bw * 0.32, lakeY); ctx.lineTo(bx + bw * 0.44, by + bh); ctx.lineTo(bx, by + bh); ctx.closePath(); ctx.fill();

      ctx.save();
      ctx.clip();
      if (natAlk >= 150) {
        ctx.strokeStyle = "rgba(100, 116, 139, 0.36)"; ctx.lineWidth = 1.2;
        for (let ly = lakeY - 18; ly < by + bh; ly += 14) {
          ctx.beginPath(); ctx.moveTo(bx, ly); ctx.lineTo(bx + bw * 0.42, ly + 8); ctx.stroke();
        }
      } else if (natAlk >= 50) {
        ctx.fillStyle = "rgba(120, 53, 15, 0.28)";
        for (let p = 0; p < 16; p++) {
          ctx.beginPath(); ctx.arc(bx + ((p * 29) % (bw * 0.34)), lakeY - 4 + ((p * 19) % (by + bh - lakeY + 4)), 2.2, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.fillStyle = "rgba(226, 232, 240, 0.28)";
        for (let p = 0; p < 22; p++) {
          ctx.fillRect(bx + ((p * 23) % (bw * 0.34)), lakeY - 8 + ((p * 17) % (by + bh - lakeY + 8)), 2.4, 2.4);
        }
      }
      ctx.restore();

      ctx.fillStyle = (natAlk >= 150 && !ptState.darkMode) ? "#0f172a" : "#f8fafc";
      ctx.font = "700 9.5px Inter, sans-serif";
      ctx.fillText(rockLabel, bx + 8, lakeY + 20);

      const cloudCol = ptState.darkMode ? "rgba(71, 85, 105, 0.88)" : "rgba(100, 116, 139, 0.72)";
      ctx.fillStyle = cloudCol;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw, by + 28);
      const puffs = [[0.92, 34, 22], [0.80, 38, 28], [0.66, 36, 25], [0.51, 41, 31], [0.36, 35, 24], [0.22, 39, 29], [0.08, 34, 22]];
      puffs.forEach(function(pf) {
        ctx.arc(bx + bw * pf[0], by + pf[1] - 12, pf[2], 0, Math.PI, false);
      });
      ctx.lineTo(bx, by + 28);
      ctx.closePath();
      ctx.fill();

      if (limeDose > 0) {
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(bx + bw * 0.25, lakeY - 8, 10, Math.PI, 0); ctx.fill(); ctx.stroke();
        const nLime = Math.min(12, Math.max(3, Math.round(limeDose / 16)));
        for (let lIdx = 0; lIdx < nLime; lIdx++) {
          const lx = bx + bw * (0.34 + ((lIdx * 0.13 + emSimState.t * 0.04) % 0.60));
          const ly = lakeY + 12 + ((lIdx * 23) % Math.max(18, by + bh - lakeY - 28));
          ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
          ctx.beginPath(); ctx.arc(lx, ly, 2.3, 0, Math.PI * 2); ctx.fill();
        }
      }

      const activeFizz = loadMeq > 0.02 && alkMg > 10;
      if (activeFizz) {
        const reactFrac = Math.min(1, Math.min(loadMeq, capMeq) / 1.2);
        const nFizz = Math.max(3, Math.round(4 + reactFrac * 10));
        envSoilVizState.soilBubbles.slice(0, nFizz).forEach(function(b) {
          const fx = bx + bw * (0.33 + b.x * 0.63);
          const fy = lakeY + 12 - b.life * 26;
          ctx.fillStyle = "rgba(255, 255, 255, " + (1 - b.life).toFixed(2) + ")";
          ctx.strokeStyle = "rgba(71, 85, 105, " + ((1 - b.life) * 0.75).toFixed(2) + ")";
          ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.arc(fx, fy, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
      }

      if (lakePh >= 5.0) {
        const fx = bx + bw * 0.72 + Math.sin(emSimState.t) * (lakePh >= 5.8 ? 18 : 6);
        const fy = lakeY + (by + bh - lakeY) * 0.42;
        const stressed = lakePh < 5.8;
        drawFishIcon(ctx, fx, fy, Math.cos(emSimState.t) >= 0 ? 1 : -1, stressed ? "#94a3b8" : "#f59e0b", stressed ? 0.30 : 0);
        if (stressed) {
          ctx.fillStyle = textColor; ctx.font = "600 9px Inter, sans-serif";
          ctx.fillText("Acid Stress", fx - 22, fy - 11);
        }
      } else {
        ctx.fillStyle = ptState.darkMode ? "#fca5a5" : "#dc2626";
        ctx.font = "700 9.5px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Acidified (Fish Loss)", bx + bw * 0.68, lakeY + (by + bh - lakeY) * 0.45);
        ctx.textAlign = "left";
      }

      if (loadMeq > 0.02) {
        const nDrops = Math.min(22, Math.max(4, Math.round(loadMeq * 11)));
        envSoilVizState.rainDrops.slice(0, nDrops).forEach(function(r) {
          const rx = bx + r.x * bw, ry = by + 26 + r.y * (bh - 34);
          const surfLimit = r.x < 0.32 ? (lakeY - 34 + (r.x / 0.32) * 34) : lakeY;
          if (ry > surfLimit - 4) return;
          ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 2, ry + 8); ctx.stroke();
        });
      }

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText("Acid Rain (" + loadMeq.toFixed(2) + " meq H⁺/L) → Lake pH " + lakePh.toFixed(2), bx, by - 8);

      const arLegend = [
        { color: lakePh >= 6.0 ? "#2563eb" : "#dc2626", shape: "sq", label: "Lake" }
      ];
      if (loadMeq > 0.02) arLegend.unshift({ color: "#ef4444", shape: "line", label: "H⁺ Rain" });
      if (activeFizz) arLegend.push({ color: "#ffffff", stroke: "#64748b", label: "CO₂ Fizz" });
      if (limeDose > 0) arLegend.push({ color: "#f8fafc", stroke: "#94a3b8", shape: "sq", label: "CaCO₃" });
      if (lakePh >= 5.0) arLegend.push({ color: lakePh >= 5.8 ? "#f59e0b" : "#94a3b8", label: "Fish" });
      drawLegendPill(ctx, bx, by + bh, bw, arLegend, textColor);

      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        return {
          x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh),
          lines: [
            "Lake pH = " + lakePh.toFixed(2) + " (" + rockLabel + ")",
            "Load = " + loadMeq.toFixed(2) + " • Rem. Cap = " + Math.max(0, capMeq - loadMeq).toFixed(2) + " meq/L"
          ]
        };
      };
      return;
    }

    if (sub === "ocean") {
      const pco2 = Math.max(180, Math.min(1200, parseFloat(document.getElementById("envPco2Num").value) || 425));
      const sst = Math.max(0, Math.min(32, parseFloat(document.getElementById("envSst").value) || 20));
      const sal = Math.max(25, Math.min(38, parseFloat(document.getElementById("envSalinity").value) || 35));
      const st = computeEnvOceanState(pco2, sst, sal);

      if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const dic = Math.max(1, st.co2Aq + st.hco3 + st.co3);
        const omegaBadge = st.omega < 1.0 ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Shell Dissolution (Ω &lt; 1)</span>" : (st.omega < 3.0 ? '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " Calcifier Stress (1 ≤ Ω &lt; 3)</span>" : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Healthy Reef (Ω ≥ 3)</span>");
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Calcifier Health</span>' + omegaBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Surface Ocean pH</div><div class="res-metric-val">' + st.ph.toFixed(3) + '</div><div class="res-metric-sub">[CO₃²⁻] = ' + st.co3.toFixed(0) + " µmol/kg</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Aragonite Ω<sub>arag</sub></div><div class="res-metric-val">' + st.omega.toFixed(2) + '</div><div class="res-metric-sub">CO₃²⁻: ' + ((st.co3 / dic) * 100).toFixed(1) + "%</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Le Chatelier:</strong> CO₂(aq) + H₂O + CO₃²⁻ ⇌ 2 HCO₃⁻</span>" +
          '<span class="mono">pH = ' + st.ph.toFixed(3) + " • Ω = " + st.omega.toFixed(2) + "</span>"
        );
        syncOceanChallenge();
      }

      conceptTitle.innerHTML = "Air–Sea CO<sub>2</sub> Exchange &amp; Aragonite Coral Calcification";
      conceptText.innerHTML =
        "Dissolving atmospheric CO₂ lowers ocean pH and consumes CO₃²⁻ ions; reefs calcify vigorously at Ω ≥ 3, stall in the 1–3 stress zone, and shed dissolving Ca²⁺ below Ω = 1.";

      const bx = 20, by = 30, bw = W - 40, bh = H - 56;
      const surfY = by + bh * 0.26, bedY = by + bh * 0.80;

      ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
      ctx.fillRect(bx, by, bw, surfY - by);
      const warmTint = sst > 24 ? "rgba(14, 165, 233, 0.26)" : "rgba(37, 99, 235, 0.22)";
      ctx.fillStyle = st.omega < 1.0 ? "rgba(234, 179, 8, 0.16)" : warmTint;
      ctx.fillRect(bx, surfY, bw, bedY - surfY);
      ctx.fillStyle = ptState.darkMode ? "rgba(120, 113, 108, 0.36)" : "rgba(214, 211, 209, 0.50)";
      ctx.fillRect(bx, bedY, bw, by + bh - bedY);

      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let px = 0; px <= bw; px += 6) {
        const wy = surfY + Math.sin(px * 0.08 + emSimState.t * 2.5) * 3.5;
        if (px === 0) ctx.moveTo(bx + px, wy); else ctx.lineTo(bx + px, wy);
      }
      ctx.stroke();

      const nFlux = Math.min(4, Math.max(1, Math.round(pco2 / 300)));
      for (let f = 0; f < nFlux; f++) {
        const fx = bx + bw * (0.20 + f * 0.20);
        ctx.strokeStyle = "rgba(100, 116, 139, 0.55)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(fx, surfY - 12); ctx.lineTo(fx, surfY + 12); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(fx - 3.5, surfY + 7); ctx.lineTo(fx, surfY + 12); ctx.lineTo(fx + 3.5, surfY + 7); ctx.stroke();
      }

      const nCo2 = Math.min(14, Math.max(3, Math.round((pco2 / 1000) * 14)));
      for (let i = 0; i < nCo2; i++) {
        const c = envSoilVizState.oceanCo2[i];
        const cx = bx + c.x * bw, cy = by + c.y * bh;
        const isDissolved = cy > surfY;
        ctx.fillStyle = isDissolved ? "#94a3b8" : "#64748b";
        ctx.beginPath(); ctx.arc(cx, cy, 3.8, 0, Math.PI * 2); ctx.fill();
        if (isDissolved) {
          ctx.strokeStyle = "rgba(245, 158, 11, 0.80)";
          ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.arc(cx, cy, 5.8, 0, Math.PI * 2); ctx.stroke();
        }
      }

      const co3Frac = Math.max(0.05, Math.min(0.45, st.co3 / 360));
      const nCo3 = Math.round(co3Frac * envSoilVizState.oceanIons.length);
      envSoilVizState.oceanIons.forEach(function(ion, idx) {
        const ix = bx + ion.x * bw, iy = by + ion.y * bh;
        if (idx < nCo3) {
          ctx.fillStyle = "#16a34a";
          ctx.beginPath(); ctx.arc(ix, iy, 4.5, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = "#06b6d4";
          ctx.strokeStyle = "#0e7490";
          ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.arc(ix, iy, 4.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      });

      const coralCol = st.omega >= 3.0 ? "#f43f5e" : (st.omega >= 1.0 ? "#fda4af" : "#94a3b8");
      const coralH = st.omega >= 3.0 ? 34 : (st.omega >= 1.0 ? 26 : 16);
      for (let r = 0; r < 5; r++) {
        const cx = bx + bw * (0.16 + r * 0.17);
        ctx.strokeStyle = coralCol; ctx.lineWidth = 4.5; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx, bedY); ctx.lineTo(cx, bedY - coralH);
        ctx.moveTo(cx, bedY - coralH * 0.4); ctx.lineTo(cx - 11, bedY - coralH * 0.82);
        ctx.moveTo(cx, bedY - coralH * 0.4); ctx.lineTo(cx + 11, bedY - coralH * 0.82);
        ctx.stroke();

        const shX = cx + 19, shY = bedY - 1;
        ctx.fillStyle = st.omega < 1.0 ? "#94a3b8" : "#f8fafc";
        ctx.strokeStyle = st.omega < 1.0 ? "#64748b" : "#94a3b8";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(shX, shY, 7, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        [-3, 0, 3].forEach(function(rxOff) {
          ctx.beginPath(); ctx.moveTo(shX, shY); ctx.lineTo(shX + rxOff * 1.4, shY - 5); ctx.stroke();
        });
      }

      const nCalcSparks = st.omega >= 3.0 ? envSoilVizState.oceanSparks.length : (st.omega >= 1.0 ? 3 : 0);
      if (st.omega >= 1.0) {
        envSoilVizState.oceanSparks.slice(0, nCalcSparks).forEach(function(sp) {
          const sx = bx + sp.x * bw;
          const sy = bedY - 10 - (1 - sp.life) * 28;
          const op = (1 - Math.abs(sp.life - 0.5) * 2) * (st.omega >= 3.0 ? 1.0 : 0.45);
          ctx.fillStyle = "rgba(255, 255, 255, " + op.toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(sx, sy, 2.5, 0, Math.PI * 2); ctx.fill();
        });
      } else {
        envSoilVizState.oceanSparks.forEach(function(sp) {
          const sx = bx + sp.x * bw;
          const sy = bedY - 8 - sp.life * 28;
          ctx.fillStyle = "rgba(248, 113, 113, " + (1 - sp.life).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(sx, sy, 2.8, 0, Math.PI * 2); ctx.fill();
        });
      }

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
      const oceanHeader = isNarrow
        ? ("pCO₂ " + pco2 + " ppm • " + sst.toFixed(0) + "°C • Ω=" + st.omega.toFixed(2))
        : ("Air–Sea CO₂ (pCO₂ " + pco2 + " ppm • " + sst.toFixed(1) + "°C • " + sal.toFixed(0) + " PSU • Ω=" + st.omega.toFixed(2) + ")");
      ctx.fillText(oceanHeader, bx, by - 8);

      const reefLbl = st.omega < 1.0 ? "Dissolving Reef" : (st.omega < 3.0 ? "Stressed Reef" : "Healthy Reef");
      const ocLegend = [
        { color: "#64748b", label: "CO₂" },
        { color: "#16a34a", label: "CO₃²⁻" },
        { color: "#06b6d4", stroke: "#0e7490", label: "HCO₃⁻" },
        { color: coralCol, label: reefLbl }
      ];
      if (st.omega >= 3.0) ocLegend.push({ color: "#ffffff", stroke: "#94a3b8", label: "CaCO₃" });
      else if (st.omega < 1.0) ocLegend.push({ color: "#f87171", label: "Dissolving Ca²⁺" });
      drawLegendPill(ctx, bx, by + bh, bw, ocLegend, textColor);

      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        return {
          x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh),
          lines: [
            "pCO₂ = " + pco2 + " ppm • " + sst.toFixed(1) + "°C • " + sal.toFixed(0) + " PSU",
            "pH = " + st.ph.toFixed(3) + " • Ω(arag) = " + st.omega.toFixed(2) + " • [CO₃²⁻] = " + st.co3.toFixed(0)
          ]
        };
      };
      return;
    }

    if (sub === "leaching") {
      const lSt = computeEnvLeachingParams();
      const metal = lSt.metal, cec = lSt.cec, phytoMult = lSt.phytoMult;
      const ph = lSt.ph, eh = lSt.eh, som = lSt.som, yrs = lSt.yrs;
      const mobPct = lSt.mobPct, kPhyto = lSt.kPhyto, remPhyto = lSt.remPhyto;
      const speciesTxt = lSt.speciesTxt, redoxTxt = lSt.redoxTxt;

      if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const riskBadge = mobPct > 40 ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " High Leaching Risk</span>" : (mobPct > 15 ? '<span class="lab-status-pill warn">Moderate Mobility</span>' : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Immobilized (&lt;15%)</span>");
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Contaminant Fate (' + speciesTxt + ")</span>" + riskBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Mobile / Leachable</div><div class="res-metric-val">' + mobPct.toFixed(1) + '%</div><div class="res-metric-sub">Sorbed: ' + (100 - mobPct).toFixed(1) + "%</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">After ' + yrs + ' yr Phyto.</div><div class="res-metric-val">' + remPhyto.toFixed(1) + '% left</div><div class="res-metric-sub">Extracted: ' + (100 - remPhyto).toFixed(1) + "%</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Vadose Fate:</strong> " + speciesTxt + " (" + redoxTxt + " • pH " + ph.toFixed(1) + ", Eₕ " + eh + " mV)</span>" +
          '<span class="mono">Mobile ' + mobPct.toFixed(1) + "% • k<sub>phyto</sub> = " + kPhyto.toFixed(2) + " yr⁻¹</span>"
        );
        syncLeachingChallenge();
      }

      conceptTitle.innerHTML = "Vadose Leaching, E<sub>h</sub>–pH Speciation &amp; Xylem Phytoremediation";
      conceptText.innerHTML =
        "SOM/CEC pockets pin down immobile ions while hyperaccumulators draw mobile metals up xylem vessels; anoxic Eₕ &lt; +150 mV shifts Cr(VI)→Cr(III) and As(V)→As(III), and EDTA chelates mobilize soil ions.";

      const bx = 20, by = 30, bw = W - 40, bh = H - 56;
      const gndY = by + bh * 0.25, aqY = by + bh * 0.72;
      const somAlpha = Math.min(0.45, 0.10 + (som / 10) * 0.30);
      ctx.fillStyle = ptState.darkMode ? ("rgba(120, 53, 15, " + (somAlpha + 0.15).toFixed(2) + ")") : ("rgba(180, 83, 9, " + somAlpha.toFixed(2) + ")");
      ctx.fillRect(bx, gndY, bw, aqY - gndY);

      // Suboxic / Anoxic waterlogged shading when Eh < +150 mV
      if (eh < 150) {
        const anoxicFrac = Math.min(1, (150 - eh) / 350);
        const anoxY = gndY + (aqY - gndY) * (0.55 - anoxicFrac * 0.32);
        ctx.fillStyle = "rgba(15, 118, 110, " + (0.12 + anoxicFrac * 0.22).toFixed(2) + ")";
        ctx.fillRect(bx, anoxY, bw, aqY - anoxY);
      }

      ctx.fillStyle = "rgba(37, 99, 235, 0.26)";
      ctx.fillRect(bx, aqY, bw, by + bh - aqY);

      const isHyper = phytoMult > 1.2 && phytoMult < 1.65;
      const isEdta = phytoMult >= 1.65;
      const stX = bx + bw * 0.24;
      const shootTopY = by + (isHyper ? 4 : 8);

      ctx.strokeStyle = "#16a34a"; ctx.lineWidth = isHyper ? 4.0 : 3.2;
      ctx.beginPath(); ctx.moveTo(stX, gndY); ctx.lineTo(stX, shootTopY); ctx.stroke();

      const leafPairs = isHyper ? [[-13, 15, 10], [13, 15, 10], [-10, 6, 8], [10, 6, 8]] : [[-12, 16, 9], [12, 16, 9]];
      leafPairs.forEach(function(lf) {
        ctx.fillStyle = "#16a34a";
        ctx.beginPath();
        ctx.ellipse(stX + lf[0], by + lf[1], lf[2], 4.5, (lf[0] < 0 ? -1 : 1) * 0.4, 0, Math.PI * 2);
        ctx.fill();
        if (isHyper && mobPct > 12) {
          ctx.fillStyle = "#facc15";
          ctx.beginPath(); ctx.arc(stX + lf[0], by + lf[1], 2.0, 0, Math.PI * 2); ctx.fill();
        }
      });

      const rootBranches = isHyper ? [-3, -2, -1, 0, 1, 2, 3] : [-2, -1, 0, 1, 2];
      ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = isHyper ? 2.2 : 1.9;
      rootBranches.forEach(function(r) {
        ctx.beginPath();
        ctx.moveTo(stX, gndY);
        ctx.lineTo(stX + r * (isHyper ? 15 : 18), gndY + bh * (isHyper ? 0.36 : 0.32));
        ctx.stroke();
      });

      const nMob = Math.round((mobPct / 100) * envSoilVizState.leachIons.length);
      const mobCol = metal === "Cr"
        ? (eh > 320 ? "#eab308" : "#16a34a")
        : (metal === "As" ? (eh < 120 ? "#a855f7" : "#ec4899") : "#ef4444");

      envSoilVizState.xylemDots.forEach(function(xd) {
        const xy = gndY + 18 - xd.life * (gndY - shootTopY + 12);
        ctx.fillStyle = mobCol;
        ctx.beginPath(); ctx.arc(stX + (xd.lane === 0 ? -2 : 2), xy, 2.8, 0, Math.PI * 2); ctx.fill();
      });

      envSoilVizState.rainDrops.forEach(function(r) {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.65)"; ctx.lineWidth = 1.4;
        const rx = bx + r.x * bw, ry = by + r.y * (bh - 20);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry + 7); ctx.stroke();
      });

      envSoilVizState.leachIons.forEach(function(ion, idx) {
        const isMob = idx < nMob;
        const safeY = isMob ? ion.y : Math.min(0.67, Math.max(0.29, ion.y));
        const ix = bx + ion.x * bw, iy = by + safeY * (bh - 16);
        if (!isMob) {
          ctx.fillStyle = ptState.darkMode ? "#78350f" : "#92400e";
          ctx.beginPath(); ctx.arc(ix, iy, 6.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = isMob ? mobCol : "#16a34a";
        ctx.beginPath(); ctx.arc(ix, iy, 4.0, 0, Math.PI * 2); ctx.fill();
        if (isMob && isEdta) {
          ctx.strokeStyle = "#a855f7"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(ix, iy, 6.6, 0, Math.PI * 2); ctx.stroke();
        }
      });

      ctx.fillStyle = textColor; ctx.font = "600 9.5px Inter, sans-serif"; ctx.textAlign = "right";
      ctx.fillText("Deep Aquifer", bx + bw - 10, aqY + 15);
      ctx.textAlign = "left";

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
      const leachHeader = isNarrow
        ? (speciesTxt + " • " + redoxTxt + " • Mob. " + mobPct.toFixed(0) + "%")
        : ("Vadose Zone (" + speciesTxt + " • " + redoxTxt + " Eₕ=" + eh + " mV • Mobile " + mobPct.toFixed(0) + "%)");
      ctx.fillText(leachHeader, bx, by - 8);

      const leachLegend = [
        { color: "#16a34a", label: "Bound" },
        { color: mobCol, label: "Mobile/Xylem" },
        { color: "#38bdf8", shape: "line", label: "Rain" },
        { color: "#2563eb", shape: "sq", label: "Aquifer" }
      ];
      if (isEdta) leachLegend.push({ color: "#ffffff", stroke: "#a855f7", label: "EDTA" });
      else if (eh < 150) leachLegend.push({ color: "#0f766e", shape: "sq", label: "Anoxic" });
      drawLegendPill(ctx, bx, by + bh, bw, leachLegend, textColor);

      const stratTxt = isEdta ? "EDTA Chelate" : (isHyper ? "Hyperaccumulator" : "Brassica (Std.)");
      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        return {
          x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh),
          lines: [
            speciesTxt + " (" + redoxTxt + ") • Mobility " + mobPct.toFixed(1) + "%",
            stratTxt + " • " + remPhyto.toFixed(1) + "% left after " + yrs + " yr"
          ]
        };
      };
      return;
    }
    
    const sm = computeEnvSmogDiurnal();
    if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const o3Badge = sm.peakO3 > 70 ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Exceeds 70 ppb NAAQS</span>" : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Within 70 ppb Limit</span>";
      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Air Quality (' + sm.regime + ")</span>" + o3Badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Peak Afternoon O₃</div><div class="res-metric-val">' + sm.peakO3.toFixed(0) + ' ppb</div><div class="res-metric-sub">Peak ~' + Math.floor(sm.peakHr) + ":00" + (sm.isWeekend ? " • Weekend" : "") + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">VOC / NOₓ Ratio</div><div class="res-metric-val">' + sm.ratio.toFixed(1) + '</div><div class="res-metric-sub">Eff. NOₓ = ' + sm.noxEff.toFixed(0) + " ppb/d</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>Leighton + VOC:</strong> NO₂ + hν → NO + O  |  O + O₂ → O₃</span>" +
        '<span class="mono">' + sm.regime + " (Ratio " + sm.ratio.toFixed(1) + ")</span>"
      );
    }

    conceptTitle.innerHTML = "24-Hour Photochemical Smog, Traffic &amp; Inversion";
    conceptText.innerHTML =
      "Rush-hour NO and VOCs accumulate beneath morning thermal inversions until midday UV photolyzes NO₂ into afternoon O₃; drag the time slider below or scrub across the skyline.";

    const bx = 20, by = 30, bw = W - 40, bh = H - 72;
    const hr = envSoilVizState.smogHour;
    const idx = Math.min(sm.series.length - 1, Math.round(hr * 2));
    const curPt = sm.series[idx];
    const daySun = Math.max(0, Math.sin(((hr - 6) / 12) * Math.PI));
    const inv = parseFloat(document.getElementById("envInversion")?.value) || 1.0;
    const uvVal = parseFloat(document.getElementById("envUvLevel")?.value) || 1.0;
    const roadY = by + bh - 24;
    const skyH = roadY - by;

    // Diurnal boundary layer / inversion lid height (traps low in morning, lifts in afternoon)
    const thermalLift = Math.exp(-Math.pow((hr - 14.5) / 4.2, 2));
    const baseLidFrac = inv > 1.2 ? 0.54 : (inv < 0.8 ? 0.30 : 0.42);
    const liftDropFrac = inv > 1.2 ? 0.20 : (inv < 0.8 ? 0.20 : 0.26);
    const lidFrac = baseLidFrac - liftDropFrac * thermalLift;
    const lidY = by + skyH * lidFrac;

    ctx.fillStyle = daySun > 0.1
      ? ("rgba(56, 189, 248, " + (0.10 + daySun * 0.18).toFixed(2) + ")")
      : "rgba(15, 23, 42, 0.48)";
    ctx.fillRect(bx, by, bw, roadY - by);

    ctx.fillStyle = ptState.darkMode ? "rgba(30, 41, 59, 0.90)" : "rgba(71, 85, 105, 0.22)";
    ctx.fillRect(bx, roadY, bw, by + bh - roadY);

    // Realistic haze: brownish-amber as NO2 peaks in late morning -> milky/amber as O3 peaks ~14:00
    const no2Weight = Math.min(1, curPt.no2 / 38);
    const o3Weight = Math.min(1, Math.max(0, (curPt.o3 - 20) / 85));
    const totalHazeW = no2Weight + o3Weight + 1e-4;
    const o3Mix = o3Weight / totalHazeW;
    const no2Rgb = ptState.darkMode ? [180, 83, 24] : [162, 74, 16];
    const o3Rgb = ptState.darkMode ? [222, 180, 88] : [235, 206, 134];
    const hazeR = Math.round(no2Rgb[0] * (1 - o3Mix) + o3Rgb[0] * o3Mix);
    const hazeG = Math.round(no2Rgb[1] * (1 - o3Mix) + o3Rgb[1] * o3Mix);
    const hazeB = Math.round(no2Rgb[2] * (1 - o3Mix) + o3Rgb[2] * o3Mix);
    const hazeAlpha = Math.min(0.50, 0.06 + no2Weight * 0.22 + o3Weight * 0.28);

    const hazeTop = Math.max(by, lidY - 12);
    const hazeGrad = ctx.createLinearGradient(0, hazeTop, 0, roadY);
    hazeGrad.addColorStop(0, "rgba(" + hazeR + "," + hazeG + "," + hazeB + ", 0)");
    hazeGrad.addColorStop(Math.min(0.35, 18 / Math.max(24, roadY - hazeTop)), "rgba(" + hazeR + "," + hazeG + "," + hazeB + ", " + (hazeAlpha * 0.85).toFixed(2) + ")");
    hazeGrad.addColorStop(1, "rgba(" + hazeR + "," + hazeG + "," + hazeB + ", " + hazeAlpha.toFixed(2) + ")");
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(bx, hazeTop, bw, roadY - hazeTop);

    if (daySun > 0.02) {
      const sunX = bx + ((hr - 6) / 12) * bw;
      const sunY = by + skyH * 0.42 - daySun * (skyH * 0.30);

      // Faint yellow wavy hν UV rays radiating from sun into the smog layer
      const rayAngles = uvVal < 0.6 ? [-0.28, 0, 0.28] : [-0.52, -0.25, 0, 0.25, 0.52];
      const rayAlpha = Math.min(0.82, 0.26 + 0.40 * uvVal * daySun);
      const rayLen = Math.min(roadY - sunY - 22, 48 + daySun * 52 * Math.min(1.25, uvVal));
      ctx.save();
      ctx.strokeStyle = "rgba(250, 204, 21, " + rayAlpha.toFixed(2) + ")";
      ctx.fillStyle = "rgba(250, 204, 21, " + rayAlpha.toFixed(2) + ")";
      ctx.lineWidth = 1.7;
      rayAngles.forEach(function(ang, rIdx) {
        const dx = Math.sin(ang), dy = Math.cos(ang);
        const nx = dy, ny = -dx;
        const startR = 14, endR = startR + rayLen;
        ctx.beginPath();
        for (let s = 0; s <= 20; s++) {
          const dist = startR + (s / 20) * (endR - startR);
          const wave = Math.sin(dist * 0.35 - emSimState.t * 8 + rIdx) * 3.0 * (s / 20 > 0.1 && s / 20 < 0.9 ? 1 : 0.3);
          const rx = sunX + dx * dist + nx * wave;
          const ry = sunY + dy * dist + ny * wave;
          if (s === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
        }
        ctx.stroke();

        const tipX = sunX + dx * endR, tipY = sunY + dy * endR;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(tipX - dx * 5 + nx * 3, tipY - dy * 5 + ny * 3);
        ctx.lineTo(tipX - dx * 5 - nx * 3, tipY - dy * 5 - ny * 3);
        ctx.closePath();
        ctx.fill();
      });
      if (daySun > 0.18) {
        ctx.font = "italic 700 9.5px Inter, sans-serif";
        ctx.fillText("hν", sunX + 14, sunY + 24);
      }
      ctx.restore();

      ctx.fillStyle = "#facc15";
      ctx.beginPath(); ctx.arc(sunX, sunY, 11, 0, Math.PI * 2); ctx.fill();
    } else {
      const nightFrac = hr >= 18 ? (hr - 18) / 12 : (hr + 6) / 12;
      const nightMoon = Math.sin(nightFrac * Math.PI);
      const moonX = bx + nightFrac * bw;
      const moonY = by + skyH * 0.42 - nightMoon * (skyH * 0.30);

      ctx.fillStyle = "rgba(248, 250, 252, 0.72)";
      [ [0.14, 0.14], [0.32, 0.22], [0.58, 0.12], [0.76, 0.25] ].forEach(function(st) {
        ctx.beginPath(); ctx.arc(bx + st[0] * bw, by + st[1] * skyH, 1.4, 0, Math.PI * 2); ctx.fill();
      });

      ctx.save();
      ctx.translate(moonX, moonY);
      ctx.rotate(-0.35);
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, Math.PI * 0.5, Math.PI * 1.5, false);
      ctx.quadraticCurveTo(-5.5, 0, 0, 10.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Dashed Inversion / Mixing Layer Lid + Left-Side Temperature Profile Curve T(z)
    const isTrapping = inv > 1.2 || thermalLift < 0.45;
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = isTrapping ? "#f59e0b" : "rgba(148, 163, 184, 0.75)";
    ctx.lineWidth = isTrapping ? 2.0 : 1.5;
    ctx.beginPath(); ctx.moveTo(bx + 54, lidY); ctx.lineTo(bx + bw, lidY); ctx.stroke();
    ctx.restore();

    const tpX0 = bx + 12, tpTop = by + 16, tpBot = roadY - 8;
    const invStrength = (inv > 1.2 ? 1.0 : 0.72) * Math.max(0.08, 1 - thermalLift * (inv > 1.2 ? 0.42 : 0.90));
    const tSurfX = tpX0 + 20 + thermalLift * 10;
    const tKneeX = tpX0 + 10;
    const tNoseX = tKneeX + 16 * invStrength;
    const tTopX = tpX0 + 4;

    ctx.save();
    ctx.strokeStyle = ptState.darkMode ? "rgba(148, 163, 184, 0.45)" : "rgba(71, 85, 105, 0.40)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tpX0, tpTop); ctx.lineTo(tpX0, tpBot); ctx.stroke();

    ctx.strokeStyle = isTrapping ? "#f59e0b" : "#38bdf8";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(tSurfX, tpBot);
    ctx.lineTo(tKneeX, Math.min(tpBot - 4, lidY + 10));
    ctx.lineTo(tNoseX, Math.max(tpTop + 4, lidY - 6));
    ctx.lineTo(tTopX, tpTop);
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = "700 8.5px Inter, sans-serif";
    ctx.fillText("T(z)", tpX0 - 2, tpTop - 5);
    ctx.font = "600 9.5px Inter, sans-serif";
    ctx.fillText(isTrapping ? "Inversion Lid (Trapping)" : "Mixing Layer (Lifted)", bx + 60, lidY - 5);
    ctx.restore();

    const bHeights = [0.24, 0.35, 0.20, 0.40, 0.28, 0.33, 0.22];
    const bW = bw / (bHeights.length * 1.45);
    bHeights.forEach(function(bhFrac, bIdx) {
      const bH = bh * bhFrac;
      const bX = bx + 18 + bIdx * (bw - 36) / bHeights.length;
      ctx.fillStyle = ptState.darkMode ? "#1e293b" : "#334155";
      ctx.fillRect(bX, roadY - bH, bW, bH);
      if (daySun < 0.2) {
        ctx.fillStyle = "#fde047";
        ctx.fillRect(bX + 5, roadY - bH + 8, 4, 4);
        ctx.fillRect(bX + bW - 9, roadY - bH + 16, 4, 4);
      }
    });

    const rushScale = (Math.exp(-Math.pow((hr - 7.5) / 2.2, 2)) + 0.7 * Math.exp(-Math.pow((hr - 17.5) / 2.5, 2))) * (sm.isWeekend ? 0.6 : 1.0);
    const nCars = Math.max(2, Math.min(10, Math.round((2 + rushScale * 8) * (sm.noxEff / 60))));
    for (let c = 0; c < nCars; c++) {
      const car = envSoilVizState.smogCars[c];
      const cx = bx + 10 + car.x * (bw - 20);
      ctx.fillStyle = c % 2 === 0 ? "#ef4444" : "#3b82f6";
      ctx.fillRect(cx - 5, roadY - 5, 10, 4);
    }

    const maxPlumeRise = Math.max(26, roadY - lidY - 6);
    envSoilVizState.smogPlumes.forEach(function(p, pIdx) {
      const px = bx + p.x * bw;
      const py = roadY - 8 - p.life * maxPlumeRise;
      const showNo2Plume = p.kind === "no" && (pIdx % 4 === 0 || (daySun > 0.12 && p.life > 0.38));
      const pCol = p.kind === "voc"
        ? "rgba(168, 85, 247, "
        : (showNo2Plume ? "rgba(180, 83, 9, " : "rgba(148, 163, 184, ");
      ctx.fillStyle = pCol + (1 - p.life).toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(px, py, 3.6 + p.life * 3.8, 0, Math.PI * 2); ctx.fill();
    });

    const gW = 124, gH = 58;
    const gX = bx + bw - gW - 8, gY = by + 8;
    ctx.fillStyle = ptState.darkMode ? "rgba(15,23,42,0.82)" : "rgba(255,255,255,0.90)";
    ctx.strokeStyle = gridColor; ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(gX, gY, gW, gH, 7);
    else ctx.rect(gX, gY, gW, gH);
    ctx.fill(); ctx.stroke();
    [ ["NO", curPt.no, "#94a3b8", 0], ["NO₂", curPt.no2, "#b45309", 1], ["O₃", curPt.o3, "#eab308", 2] ].forEach(function(g) {
      const gy = gY + 8 + g[3] * 16;
      ctx.fillStyle = textColor; ctx.font = "700 10px JetBrains Mono, monospace";
      ctx.fillText(g[0], gX + 7, gy + 8);
      ctx.fillStyle = gridColor;
      ctx.fillRect(gX + 36, gy + 1, 52, 8);
      ctx.fillStyle = g[2];
      ctx.fillRect(gX + 36, gy + 1, Math.min(52, (g[1] / 140) * 52), 8);
      ctx.fillStyle = textColor; ctx.font = "600 9.5px JetBrains Mono, monospace"; ctx.textAlign = "right";
      ctx.fillText(String(Math.round(g[1])), gX + gW - 7, gy + 8);
      ctx.textAlign = "left";
    });

    ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(bx, by, bw, bh);
    const hrStr = String(Math.floor(hr)).padStart(2, "0") + ":" + (hr % 1 >= 0.5 ? "30" : "00");
    ctx.fillStyle = textColor; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("Diurnal Urban Airshed (" + hrStr + " • O₃ = " + curPt.o3.toFixed(0) + " ppb)", bx, by - 8);

    drawLegendPill(ctx, bx, by + bh, bw, [
      { color: "#94a3b8", label: "NO" },
      { color: "#b45309", label: "NO₂" },
      { color: "#a855f7", label: "VOC" },
      { color: "#eab308", shape: "sq", label: "O₃ Haze" },
      { color: "#facc15", shape: "line", label: "hν UV" }
    ], textColor);

    // Subtle interactive time-slider bar + Auto-cycle pill along bottom edge of canvas
    const sliderX = bx + 36, sliderW = Math.max(70, bw - 122), sliderY = by + bh + 18;
    const autoBtnW = 46, autoBtnH = 16, autoBtnX = bx + bw - autoBtnW, autoBtnY = sliderY - 8;
    const isAutoRunning = Boolean(envSoilVizState.smogAutoCycle && vlabState.animPlaying);
    const hrFrac = Math.max(0, Math.min(1, hr / 24));

    ctx.save();
    ctx.fillStyle = gridColor;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(sliderX, sliderY - 3, sliderW, 6, 3);
    else ctx.rect(sliderX, sliderY - 3, sliderW, 6);
    ctx.fill();

    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(sliderX, sliderY - 3, Math.max(6, hrFrac * sliderW), 6, 3);
    else ctx.rect(sliderX, sliderY - 3, Math.max(6, hrFrac * sliderW), 6);
    ctx.fill();

    [6, 12, 18].forEach(function(tickH) {
      const tx = sliderX + (tickH / 24) * sliderW;
      ctx.strokeStyle = textColor;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tx, sliderY + 4); ctx.lineTo(tx, sliderY + 7); ctx.stroke();
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = textColor;
      ctx.font = "600 8.5px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText(String(tickH).padStart(2, "0") + "h", tx, sliderY + 15);
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = textColor;
    ctx.font = "700 9px JetBrains Mono, monospace";
    ctx.textAlign = "right";
    ctx.fillText("00:00", sliderX - 5, sliderY + 3);
    ctx.textAlign = "left";
    ctx.fillText("24:00", sliderX + sliderW + 5, sliderY + 3);

    const knobX = sliderX + hrFrac * sliderW;
    ctx.fillStyle = "#d97706";
    ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(knobX, sliderY, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Auto-cycle toggle pill
    ctx.fillStyle = isAutoRunning ? "rgba(22, 163, 74, 0.16)" : "rgba(217, 119, 6, 0.18)";
    ctx.strokeStyle = isAutoRunning ? "#16a34a" : "#d97706";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(autoBtnX, autoBtnY, autoBtnW, autoBtnH, 8);
    else ctx.rect(autoBtnX, autoBtnY, autoBtnW, autoBtnH);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = isAutoRunning ? (ptState.darkMode ? "#4ade80" : "#15803d") : (ptState.darkMode ? "#fbbf24" : "#b45309");
    ctx.font = "700 8.5px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(isAutoRunning ? "Auto ✓" : "↻ Auto", autoBtnX + autoBtnW / 2, sliderY);
    ctx.restore();

    function smogHourFromPointer(px, py) {
      if (py >= by + bh + 4) {
        return Math.max(0, Math.min(23.9, ((px - sliderX) / sliderW) * 24));
      }
      return Math.max(0, Math.min(23.9, ((px - bx) / bw) * 24));
    }

    function isOnSmogAutoBtn(px, py) {
      return px >= autoBtnX && px <= autoBtnX + autoBtnW && py >= autoBtnY - 3 && py <= autoBtnY + autoBtnH + 3;
    }

    vlabState.hoverSolver = function(px, py) {
      if (isOnSmogAutoBtn(px, py)) {
        return {
          x: autoBtnX + autoBtnW / 2,
          y: sliderY,
          noLine: true,
          padL: bx,
          padR: W - (bx + bw),
          padT: by,
          padB: H - (sliderY + 14),
          lines: ["24h Auto-Cycle: " + (isAutoRunning ? "Running" : "Paused"), "Click to " + (isAutoRunning ? "hold current hour" : "resume 24h loop")]
        };
      }
      const onSlider = py >= sliderY - 12 && py <= sliderY + 18 && px >= sliderX - 10 && px <= sliderX + sliderW + 10;
      const onSky = px >= bx && px <= bx + bw && py >= by && py <= by + bh;
      if (!onSlider && !onSky) return null;
      return {
        x: onSlider ? knobX : px,
        y: onSlider ? sliderY : py,
        noLine: true,
        padL: bx,
        padR: W - (bx + bw),
        padT: by,
        padB: H - (sliderY + 14),
        lines: [hrStr + " • O₃ = " + curPt.o3.toFixed(1) + " ppb ", "NO = " + curPt.no.toFixed(1) + " • NO₂ = " + curPt.no2.toFixed(1) + " ppb"]
      };
    };
    function updateSmogHourFromPointer(px, py) {
      envSoilVizState.smogAutoCycle = false;
      envSoilVizState.smogHour = smogHourFromPointer(px, py);
      renderActiveVLab();
    }
    vlabState.clickSolver = function(px, py) {
      if (isOnSmogAutoBtn(px, py)) {
        if (isAutoRunning) {
          envSoilVizState.smogAutoCycle = false;
        } else {
          envSoilVizState.smogAutoCycle = true;
          vlabState.animPlaying = true;
          syncEmPlayBtn();
          startVLabLoop();
        }
        renderActiveVLab();
        return;
      }
      const onSlider = py >= sliderY - 12 && py <= sliderY + 18 && px >= sliderX - 10 && px <= sliderX + sliderW + 10;
      const onSky = px >= bx && px <= bx + bw && py >= by && py <= by + bh;
      if (onSlider || onSky) updateSmogHourFromPointer(px, py);
    };
    vlabState.dragSolver = function(px, py, isStart) {
      if (isStart) {
        if (isOnSmogAutoBtn(px, py)) return false;
        const onSlider = py >= sliderY - 12 && py <= sliderY + 18 && px >= sliderX - 10 && px <= sliderX + sliderW + 10;
        const onSky = px >= bx && px <= bx + bw && py >= by && py <= by + bh;
        if (!onSlider && !onSky) return false;
        envSoilVizState.smogDragFromSlider = onSlider;
      }
      updateSmogHourFromPointer(px, envSoilVizState.smogDragFromSlider ? sliderY : by + 10);
      return true;
    };
  }

  function renderVLabViz(ctx, W, H, textColor, gridColor) {
    if (vlabState.active === "biomolecules") {
      renderBioViz(ctx, W, H, textColor, gridColor);
      return;
    }
    if (vlabState.active === "soil") {
      renderSoilViz(ctx, W, H, textColor, gridColor);
      return;
    }
    if (vlabState.active === "envchem") {
      renderEnvViz(ctx, W, H, textColor, gridColor);
      return;
    }
  }
  
  function setupVirtualLabs() {
    const vlabTabsEl = document.getElementById("vlabTabs");
    function closeAllVlabMenus() {
      if (!vlabTabsEl) return;
      vlabTabsEl.querySelectorAll(".subtab-dropdown-menu").forEach(function(m) { m.classList.remove("open"); });
      vlabTabsEl.querySelectorAll("[data-vlab-hub]").forEach(function(b) { b.setAttribute("aria-expanded", "false"); });
      vlabTabsEl.classList.remove("menu-open");
    }
    function positionVlabMenu(btn, menu) {
      if (!btn || !menu) return;
      if (window.matchMedia("(max-width: 640px)").matches) {
        const rect = btn.getBoundingClientRect();
        const menuW = Math.min(window.innerWidth - 24, Math.max(282, menu.offsetWidth || 282));
        const left = Math.max(12, Math.min(rect.left, window.innerWidth - menuW - 12));
        menu.style.position = "fixed";
        menu.style.top = Math.round(rect.bottom + 6) + "px";
        menu.style.left = Math.round(left) + "px";
        menu.style.right = "auto";
        menu.style.zIndex = "90";
      } else {
        menu.style.position = "";
        menu.style.top = "";
        menu.style.left = "";
        menu.style.right = "";
        menu.style.zIndex = "";
      }
    }
    if (vlabTabsEl) {
      vlabTabsEl.addEventListener("scroll", closeAllVlabMenus, { passive: true });
      window.addEventListener("resize", closeAllVlabMenus);
      vlabTabsEl.addEventListener("click", function(e) {
        const item = e.target.closest(".subtab-dropdown-item[data-vlab]");
        if (item) {
          closeAllVlabMenus();
          activateVLab(item.dataset.vlab, item.dataset.vlabSub || null);
          return;
        }
        const hubBtn = e.target.closest("[data-vlab-hub]");
        if (hubBtn) {
          const hubKey = hubBtn.dataset.vlabHub;
          const menu = document.getElementById("vlabHubMenu-" + hubKey);
          const willOpen = menu && !menu.classList.contains("open");
          closeAllVlabMenus();
          if (menu && willOpen) {
            menu.classList.add("open");
            positionVlabMenu(hubBtn, menu);
            hubBtn.setAttribute("aria-expanded", "true");
            vlabTabsEl.classList.add("menu-open");
          }
        }
      });
      document.addEventListener("click", function(e) {
        if (!vlabTabsEl.contains(e.target)) closeAllVlabMenus();
      });
      document.addEventListener("keydown", function(e) {
        if (e.key === "Escape") closeAllVlabMenus();
      });
    }
    
    const labCanvas = document.getElementById("labCanvas");
    onEl("vlabZoomInBtn", "click", function() { setVLabZoom(vlabState.zoom + 0.05); });
    onEl("vlabZoomOutBtn", "click", function() { setVLabZoom(vlabState.zoom - 0.05); });
    onEl("vlabZoomResetBtn", "click", function() { resetVLabViewport(); renderActiveVLab(); });
    onEl("vlabPinBtn", "click", function() {
      if (vlabState.ghost) {
        vlabState.ghost = null;
        showPhotonToast("Baseline pin cleared");
      } else if (vlabState.ghostCandidate) {
        vlabState.ghost = JSON.parse(JSON.stringify(vlabState.ghostCandidate));
        showPhotonToast("Baseline curve pinned");
      } else {
        showPhotonToast("No curve available to pin in this lab", true);
      }
      syncVlabPinBtn();
      renderActiveVLab();
    });
    onEl("labChallengeActionBtn", "click", function() {
      if (typeof vlabState.challengeAction === "function") vlabState.challengeAction();
    });
    onEl("vlabExportBtn", "click", function() {
      const fmt = document.getElementById("vlabExportFormatSelect")?.value || "png";
      if (fmt === "png") {
        const c = document.getElementById("labCanvas");
        if (!c) return;
        const prevZ = vlabState.zoom, prevPX = vlabState.panX, prevPY = vlabState.panY, prevH = vlabState.hoverPt;
        vlabState.zoom = 1.0; vlabState.panX = 0; vlabState.panY = 0; vlabState.hoverPt = null;
        renderActiveVLab();
        const out = document.createElement("canvas");
        out.width = c.width;
        out.height = c.height;
        const octx = out.getContext("2d");
        octx.fillStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
        octx.fillRect(0, 0, out.width, out.height);
        octx.drawImage(c, 0, 0);
        vlabState.zoom = prevZ; vlabState.panX = prevPX; vlabState.panY = prevPY; vlabState.hoverPt = prevH;
        renderActiveVLab();
        const a = document.createElement("a");
        a.download = "photon-vlab-" + vlabState.active + ".png";
        a.href = out.toDataURL("image/png");
        a.click();
        return;
      }

      let rows = [];
      if (vlabState.active === "titration") {
        const acidType = document.getElementById("titAcidType").value;
        const ca = parseFloat(document.getElementById("titCaNum").value) || 0.1;
        const cb = parseFloat(document.getElementById("titCbNum").value) || 0.1;
        const va = Math.max(5, parseFloat(document.getElementById("titVaNum")?.value) || 25);
        const maxV = Math.max(50, Math.min(150, Math.ceil(((ca * va) / cb * 1.35) / 10) * 10));
        rows.push("Titrant_mL,pH");
        for (let v = 0; v <= maxV; v += 0.5) rows.push(v.toFixed(1) + "," + computeTitrationPH(acidType, ca, va, cb, v).toFixed(3));
      } else if (vlabState.active === "beer") {
        rows.push("Standard_Conc,Absorbance");
        document.querySelectorAll("#beerCalTbody tr").forEach(function(tr) {
          rows.push((tr.querySelector(".cal-c").value || "") + "," + (tr.querySelector(".cal-a").value || ""));
        });
      } else if (vlabState.active === "biomolecules") {
        if (vlabState.bioSub === "carbs") {
          const p = getBioCarbParams();
          if (p.showArrh) {
            rows.push("Temp_C,1000_over_T_Kinv,k_obs_min_inv,ln_k_obs");
            p.arrhPts.forEach(function(pt) { rows.push([pt.tc, pt.invT.toFixed(4), pt.k.toFixed(5), pt.lnK.toFixed(4)].join(",")); });
          } else if (p.mode === "mutarotation") {
            const anomer = document.getElementById("bioMutAnomer").value;
            const conc = Math.max(0.01, parseFloat(document.getElementById("bioMutConc").value) || 0.10);
            const alpha0 = anomer === "alpha" ? 112.2 : 18.7;
            rows.push("Time_min,Observed_Rotation_deg");
            for (let t = 0; t <= 120; t += 5) {
              rows.push(t + "," + ((52.7 + (alpha0 - 52.7) * Math.exp(-p.kCur * t)) * conc).toFixed(4));
            }
          } else {
            const a0 = document.getElementById("bioCarbSubstrate").value === "sucrose" ? 0.000 : 0.085;
            rows.push("Time_min,Absorbance_540nm");
            for (let t = 0; t <= 40; t += 2) {
              rows.push(t + "," + (a0 + (1.42 - a0) * (1 - Math.exp(-p.kCur * t))).toFixed(4));
            }
          }
        } else if (vlabState.bioSub === "lipids") {
          const chain = parseInt(document.getElementById("bioLipChain").value, 10) || 16;
          const db = parseInt(document.getElementById("bioLipDb").value, 10) || 0;
          const chol = Math.max(0, Math.min(45, parseFloat(document.getElementById("bioLipCholNum").value) || 0));
          const tm = ({ 12: -2.0, 14: 24.0, 16: 41.5, 18: 55.0, 20: 66.0 }[chain] || 41.5) - (db === 1 ? 43 : (db === 2 ? 68 : 0)) - chol * 0.14;
          const dHvH = Math.max(18, (320 - db * 75) * Math.exp(-chol / 20)) * 1000;
          rows.push("Temp_C,Fraction_Fluid");
          for (let tc = -40; tc <= 80; tc += 4) {
            rows.push(tc + "," + (1 / (1 + Math.exp((dHvH / 8.3144626) * (1 / (tc + 273.15) - 1 / (tm + 273.15))))).toFixed(4));
          }
        } else if (vlabState.bioSub === "enzymes") {
          const inhType = document.getElementById("bioEnzInhType").value;
          const vmax = parseFloat(document.getElementById("bioEnzVmaxNum").value) || 100;
          const km = parseFloat(document.getElementById("bioEnzKmNum").value) || 2.0;
          const inh = inhType === "none" ? 0 : (parseFloat(document.getElementById("bioEnzInhRatioNum").value) || 0);
          const nH = Math.max(1.0, parseFloat(document.getElementById("bioEnzHill").value) || 1.0);
          let a = 1, ap = 1;
          if (inhType === "comp") a = 1 + inh;
          else if (inhType === "uncomp") ap = 1 + inh;
          else if (inhType === "noncomp") { a = 1 + inh; ap = 1 + inh; }
          else if (inhType === "mixed") { a = 1 + inh; ap = 1 + 0.45 * inh; }
          rows.push("Substrate_mM,v0_Uninhibited,v0_Inhibited");
          for (let i = 0; i <= 20; i++) {
            const s = ((km * 5) / 20) * i;
            const v0 = (vmax * Math.pow(s, nH)) / (Math.pow(s, nH) + Math.pow(km, nH));
            const vi = (vmax * Math.pow(s, nH)) / (ap * Math.pow(s, nH) + a * Math.pow(km, nH));
            rows.push(s.toFixed(2) + "," + v0.toFixed(2) + "," + vi.toFixed(2));
          }
        } else {
          const gc = parseFloat(document.getElementById("bioNaGcNum").value) || 52;
          const salt = parseFloat(document.getElementById("bioNaSalt").value) || 150;
          const bp = parseFloat(document.getElementById("bioNaLen").value) || 40;
          const form = parseFloat(document.getElementById("bioNaForm").value) || 0;
          const tm = 81.5 + 16.6 * Math.log10(salt / 1000) + 0.41 * gc - 500 / bp - 0.63 * form;
          const dH = (7.5 + 0.025 * gc) * Math.min(bp, 45) * 1000;
          rows.push("Temp_C,Relative_A260");
          for (let tc = 20; tc <= 104; tc += 2) {
            const th = 1 / (1 + Math.exp((dH / 8.3144626) * (1 / (tc + 273.15) - 1 / (tm + 273.15))));
            rows.push(tc + "," + (1.0 + 0.38 * th).toFixed(4));
          }
        }
      } else if (vlabState.active === "soil") {
        const cec = parseFloat(document.getElementById("soilTexture").value) || 18;
        const basePH = parseFloat(document.getElementById("soilInitPhNum")?.value) || 4.65;
        rows.push("CaCO3_t_per_ha,Soil_pH");
        for (let l = 0; l <= 12; l += 0.5) rows.push(l.toFixed(1) + "," + Math.min(7.8, basePH + (l * 10.5) / cec).toFixed(3));
      } else if (vlabState.active === "envchem") {
        if (vlabState.envSub === "watershed") {
          const wsMode = document.getElementById("envWsMode").value;
          if (wsMode === "dosag") {
            const d = computeEnvDoSagParams();
            rows.push("Distance_km,DO_mgL,BOD_mgL");
            for (let km = 0; km <= d.maxKm; km += 2) {
              const p = d.doAtKm(km);
              rows.push(km + "," + p.doVal.toFixed(3) + "," + p.bodVal.toFixed(3));
            }
          } else {
            if (wsMode === "metal") {
              const ion = document.getElementById("envMetalIon").value;
              const c0 = Math.max(1, parseFloat(document.getElementById("envMetalInit").value) || 25);
              const meta = { Pb: { mw: 207.2, pksp: 19.8, amph: true }, Cu: { mw: 63.55, pksp: 19.3, amph: false }, Cd: { mw: 112.41, pksp: 14.4, amph: false } }[ion];
              rows.push("pH,Dissolved_" + ion + "_mgL");
              for (let pv = 5.0; pv <= 11.51; pv += 0.25) {
                const oh = Math.pow(10, pv - 14);
                let mMol = Math.pow(10, -meta.pksp) / (oh * oh);
                if (meta.amph && pv > 9.8) mMol += 1e-6 * Math.pow(10, pv - 9.8);
                rows.push(pv.toFixed(2) + "," + Math.min(c0, mMol * meta.mw * 1000).toExponential(3));
              }
            } else {
              const natAlk = parseFloat(document.getElementById("envWatershedAlk").value) || 65;
              const alkMg = natAlk + (parseFloat(document.getElementById("envLimeRemed").value) || 0);
              const fPh = function(a, ld) { const net = a / 50.043 - ld; return net > 0.05 ? Math.min(8.3, 6.45 + 0.9 * Math.log10(net / 0.1 + 1)) : (net > -0.05 ? 5.8 + (net + 0.05) * 6 : Math.max(3.2, -Math.log10(Math.max(1e-5, -net * 1e-3)))); };
              rows.push("Acid_Load_meqL,Buffered_pH,Granite_Unbuffered_pH");
              for (let ld = 0; ld <= 4.01; ld += 0.2) rows.push(ld.toFixed(2) + "," + fPh(alkMg, ld).toFixed(2) + "," + fPh(10, ld).toFixed(2));
            }
          }
        } else if (vlabState.envSub === "ocean") {
          const sst = parseFloat(document.getElementById("envSst").value) || 20;
          const sal = parseFloat(document.getElementById("envSalinity").value) || 35;
          rows.push("pCO2_ppm,Surface_pH,Omega_Aragonite,CO3_umol_kg");
          for (let c = 200; c <= 1000; c += 40) {
            const st = computeEnvOceanState(c, sst, sal);
            rows.push([c, st.ph.toFixed(3), st.omega.toFixed(3), st.co3.toFixed(1)].join(","));
          }
        } else if (vlabState.envSub === "leaching") {
          const metal = document.getElementById("envSoilMetal").value;
          const cec = parseFloat(document.getElementById("envSoilCec").value) || 16;
          const som = Math.max(0.5, parseFloat(document.getElementById("envSoilSom").value) || 2.5);
          const eh = parseFloat(document.getElementById("envSoilEhNum").value) || 380;
          const sorp = (cec * 0.45 + som * 5.0) / 18;
          rows.push("Soil_pH,Mobile_" + metal + "_Pct");
          for (let pv = 4.0; pv <= 8.51; pv += 0.25) {
            let mp = 0;
            if (metal === "Pb") mp = Math.max(1, Math.min(95, (72 * Math.exp(-(pv - 4.0) * 0.85)) / sorp));
            else if (metal === "Cd") mp = Math.max(2, Math.min(98, (92 * Math.exp(-(pv - 4.0) * 0.55)) / Math.sqrt(sorp)));
            else if (metal === "Cr") { const f6 = 1 / (1 + Math.exp(-(eh - 320) / 60)); mp = Math.max(2, Math.min(96, f6 * (55 + (pv - 4) * 8) / Math.sqrt(sorp) + (1 - f6) * 5)); }
            else { const f3 = 1 / (1 + Math.exp((eh - 120) / 65)); mp = Math.max(4, Math.min(96, (25 + (pv - 4.0) * 9 + f3 * 28) / Math.sqrt(sorp))); }
            rows.push(pv.toFixed(2) + "," + mp.toFixed(2));
          }
        } else {
          const sm = computeEnvSmogDiurnal();
          rows.push("Hour,NO_ppb,NO2_ppb,O3_ppb");
          sm.series.forEach(function(pt) { rows.push([pt.h.toFixed(1), pt.no.toFixed(2), pt.no2.toFixed(2), pt.o3.toFixed(2)].join(",")); });
        }
      } else if (vlabState.active === "chrom") {
        const cd = computeChromData();
        rows.push("Analyte,Polarity_Index,Elution_Mode,TLC_Rf,Retention_Time_min");
        cd.computed.forEach(function(an) {
          rows.push('"' + an.name + '",' + an.pol + "," + cd.elutionMode + "," + an.rf.toFixed(3) + "," + an.tr.toFixed(3));
        });
      } else if (vlabState.active === "kinetics") {
        const kp = getKineticsParams();
        rows.push("Time_s,Concentration_M");
        for (let i = 0; i <= 40; i++) {
          const t = (kp.maxT / 40) * i;
          const c = kp.order === 0 ? Math.max(0, kp.a0 - kp.kEff * t) : (kp.order === 1 ? kp.a0 * Math.exp(-kp.kEff * t) : kp.a0 / (1 + kp.kEff * kp.a0 * t));
          rows.push(t.toFixed(2) + "," + c.toFixed(5));
        }
      } else if (vlabState.active === "cft") {
        rows.push("Metal,Oxidation,Ligand,Geometry,Summary");
        rows.push([
          document.getElementById("cftMetal").value,
          document.getElementById("cftOx").value,
          document.getElementById("cftLigand").value,
          document.getElementById("cftGeom").value,
          '"' + (document.getElementById("cftColorLabel").textContent || "") + '"'
        ].join(","));
      } else if (vlabState.active === "electrochem") {
        const d = getElectrochemData();
        rows.push("Anode,Cathode,E0_V,E_cell_V,dG_kJ_mol,log10K");
        rows.push([d.anKey, d.catKey, d.e0Cell.toFixed(3), d.eCell.toFixed(4), d.dGkJ.toFixed(2), d.log10K.toFixed(2)].join(","));
      } else if (vlabState.active === "phase") {
        const sub = getPhaseParams();
        const R = 8.3144626, ttk = sub.tt + 273.15;
        rows.push("Boundary,Temp_C,Vapor_Pressure_atm");
        const minT = Math.min(-120, sub.tt - 50);
        for (let s = 0; s <= 10; s++) {
          const tv = minT + ((sub.tt - minT) / 10) * s;
          rows.push("Sublimation," + tv.toFixed(1) + "," + (sub.pt * Math.exp((-sub.hsub * 1000 / R) * (1 / (tv + 273.15) - 1 / ttk))).toExponential(3));
        }
        for (let s = 0; s <= 20; s++) {
          const tv = sub.tt + ((sub.tc - sub.tt) / 20) * s;
          rows.push("Vaporization," + tv.toFixed(1) + "," + Math.min(sub.pc, sub.pt * Math.exp((-sub.hvap * 1000 / R) * (1 / (tv + 273.15) - 1 / ttk))).toExponential(3));
        }
      } else if (vlabState.active === "speciation") {
        const type = document.getElementById("spType").value, p1 = parseFloat(document.getElementById("spPka1").value) || 4.2, p2 = parseFloat(document.getElementById("spPka2").value) || 4.95, lp = parseFloat(document.getElementById("spLogP").value) || 1.87;
        rows.push("pH,a0,a1,a2,logD");
        for (let p = 0; p <= 14; p += 0.5) {
          const r = computeSpeciationAtPh(type, p1, p2, lp, p);
          rows.push([p.toFixed(1), r.a0.toFixed(4), r.a1.toFixed(4), r.a2.toFixed(4), r.logD.toFixed(3)].join(","));
        }
      }
      const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "photon-vlab-" + vlabState.active + ".csv"; a.click();
      URL.revokeObjectURL(url);
    });

    if (labCanvas) {
      labCanvas.addEventListener("wheel", function(e) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.15 : -0.15;
        setVLabZoom(vlabState.zoom + delta);
      }, { passive: false });

      function toUntransformedPlotPt(clientX, clientY) {
        const rect = labCanvas.getBoundingClientRect();
        const W = parseFloat(labCanvas.dataset.cssW) || rect.width || 600;
        const H = parseFloat(labCanvas.dataset.cssH) || rect.height || 330;
        const mx = clientX - rect.left, my = clientY - rect.top;
        return {
          x: (mx - (W / 2 + vlabState.panX)) / vlabState.zoom + W / 2,
          y: (my - (H / 2 + vlabState.panY)) / vlabState.zoom + H / 2
        };
      }

      labCanvas.addEventListener("mousedown", function(e) {
        vlabState.didDrag = false;
        vlabState.dragStart = { x: e.clientX - vlabState.panX, y: e.clientY - vlabState.panY, rawX: e.clientX, rawY: e.clientY };
        if (typeof vlabState.dragSolver === "function") {
          const pt = toUntransformedPlotPt(e.clientX, e.clientY);
          if (vlabState.dragSolver(pt.x, pt.y, true)) vlabState.activeDragSlider = true;
        }
      });
      labCanvas.addEventListener("mousemove", function(e) {
        if (!vlabState.dragStart && typeof vlabState.hoverSolver === "function") {
          vlabState.hoverPt = toUntransformedPlotPt(e.clientX, e.clientY);
          renderActiveVLab();
        }
      });
      labCanvas.addEventListener("mouseleave", function() {
        if (vlabState.hoverPt) {
          vlabState.hoverPt = null;
          renderActiveVLab();
        }
      });
      labCanvas.addEventListener("click", function(e) {
        if (!vlabState.didDrag && typeof vlabState.clickSolver === "function") {
          const pt = toUntransformedPlotPt(e.clientX, e.clientY);
          vlabState.clickSolver(pt.x, pt.y);
        }
      });
      window.addEventListener("mousemove", function(e) {
        if (!vlabState.dragStart) return;
        if (Math.hypot(e.clientX - vlabState.dragStart.rawX, e.clientY - vlabState.dragStart.rawY) > 4) {
          vlabState.didDrag = true;
        }
        if (vlabState.activeDragSlider && typeof vlabState.dragSolver === "function") {
          const pt = toUntransformedPlotPt(e.clientX, e.clientY);
          vlabState.dragSolver(pt.x, pt.y, false);
        } else if (vlabState.zoom > 1.0) {
          vlabState.panX = e.clientX - vlabState.dragStart.x;
          vlabState.panY = e.clientY - vlabState.dragStart.y;
          clampVLabPan();
          renderActiveVLab();
        }
      });
      window.addEventListener("mouseup", function() {
        vlabState.dragStart = null;
        vlabState.activeDragSlider = false;
      });

      labCanvas.addEventListener("touchstart", function(e) {
        if (e.touches.length === 2) {
          vlabState.pinchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        } else if (e.touches.length === 1) {
          vlabState.didDrag = false;
          vlabState.dragStart = { x: e.touches[0].clientX - vlabState.panX, y: e.touches[0].clientY - vlabState.panY, rawX: e.touches[0].clientX, rawY: e.touches[0].clientY };
          if (typeof vlabState.dragSolver === "function") {
            const pt = toUntransformedPlotPt(e.touches[0].clientX, e.touches[0].clientY);
            if (vlabState.dragSolver(pt.x, pt.y, true)) vlabState.activeDragSlider = true;
          }
          if (typeof vlabState.hoverSolver === "function") {
            vlabState.hoverPt = toUntransformedPlotPt(e.touches[0].clientX, e.touches[0].clientY);
            renderActiveVLab();
          }
        }
      }, { passive: true });

      labCanvas.addEventListener("touchmove", function(e) {
        if (e.touches.length === 2 && vlabState.pinchDist) {
          e.preventDefault();
          const newDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          const scaleFactor = newDist / vlabState.pinchDist;
          vlabState.pinchDist = newDist;
          setVLabZoom(vlabState.zoom * scaleFactor);
        } else if (e.touches.length === 1 && vlabState.activeDragSlider && typeof vlabState.dragSolver === "function") {
          e.preventDefault();
          vlabState.didDrag = true;
          const pt = toUntransformedPlotPt(e.touches[0].clientX, e.touches[0].clientY);
          vlabState.dragSolver(pt.x, pt.y, false);
        } else if (e.touches.length === 1 && vlabState.dragStart && vlabState.zoom > 1.0) {
          e.preventDefault();
          vlabState.didDrag = true;
          vlabState.panX = e.touches[0].clientX - vlabState.dragStart.x;
          vlabState.panY = e.touches[0].clientY - vlabState.dragStart.y;
          clampVLabPan();
          renderActiveVLab();
        }
      }, { passive: false });

      labCanvas.addEventListener("touchend", function() {
        vlabState.dragStart = null;
        vlabState.pinchDist = null;
        vlabState.activeDragSlider = false;
      });
    }

    bindRangeAndNumber("titCa", "titCaNum", renderActiveVLab);
    bindRangeAndNumber("titCb", "titCbNum", renderActiveVLab);
    bindRangeAndNumber("titVol", "titVolNum", renderActiveVLab);
    onEl("titAcidType", "change", renderActiveVLab);
    onEl("titIndicator", "change", renderActiveVLab);
    onEl("titVaNum", "input", renderActiveVLab);
    onEl("titShowDeriv", "change", renderActiveVLab);

    onEl("realTitrationBtn", "click", function() {
      if (vlabState.titTimer) {
        stopAllVLabAnimations();
        renderActiveVLab();
        return;
      }
      const volSlider = document.getElementById("titVol");
      const volNum = document.getElementById("titVolNum");
      const getMaxTit = function() { return parseFloat(volSlider.max) || 50; };
      if (parseFloat(volNum.value) >= getMaxTit()) {
        volSlider.value = 0;
        volNum.value = "0.0";
      }
      document.getElementById("realTitrationBtn").innerHTML = UI_ICONS.pause + " Pause Drip";
      vlabState.titTimer = setInterval(function() {
        const maxTit = getMaxTit();
        const cur = parseFloat(volNum.value) || 0;
        if (cur >= maxTit) {
          stopAllVLabAnimations();
          renderActiveVLab();
          return;
        }
        const next = Math.min(maxTit, +(cur + 0.25).toFixed(2));
        volSlider.value = next;
        volNum.value = next.toFixed(1);
        vlabState.dripPhase = ((vlabState.dripPhase || 0) + 0.28) % 1;
        renderActiveVLab();
      }, 80);
    });

    onEl("dripTitrationBtn", "click", function() {
      const volSlider = document.getElementById("titVol");
      const volNum = document.getElementById("titVolNum");
      const next = Math.min(parseFloat(volSlider.max) || 50, +((parseFloat(volNum.value) || 0) + 0.5).toFixed(1));
      volSlider.value = next;
      volNum.value = next.toFixed(1);
      renderActiveVLab();
    });

    onEl("resetTitrationBtn", "click", function() {
      stopAllVLabAnimations();
      document.getElementById("titVol").value = 0;
      document.getElementById("titVolNum").value = "0.0";
      renderActiveVLab();
    });

    const defaultBeerStandards = [
      { c: 0, a: 0.002 },
      { c: 10, a: 0.186 },
      { c: 20, a: 0.371 },
      { c: 30, a: 0.554 },
      { c: 40, a: 0.742 },
      { c: 50, a: 0.925 }
    ];

    function renderBeerRows(rowsData) {
      const tbody = document.getElementById("beerCalTbody");
      if (!tbody) return;
      tbody.innerHTML = rowsData.map(function(row, idx) {
        return "<tr>" +
          '<td class="mono" style="color:var(--text-muted);font-weight:700;">' + (idx + 1) + "</td>" +
          '<td><input type="number" class="cal-c" step="any" value="' + row.c + '"></td>' +
          '<td><input type="number" class="cal-a" step="any" value="' + row.a + '"></td>' +
        "</tr>";
      }).join("");
      tbody.querySelectorAll("input").forEach(function(inp) {
        inp.addEventListener("input", renderActiveVLab);
      });
    }

    renderBeerRows(defaultBeerStandards);

    onEl("beerAddRowBtn", "click", function() {
      const tbody = document.getElementById("beerCalTbody");
      if (!tbody) return;
      const currentRows = Array.from(tbody.querySelectorAll("tr")).map(function(tr) {
        return {
          c: tr.querySelector(".cal-c").value,
          a: tr.querySelector(".cal-a").value
        };
      });
      if (currentRows.length >= 12) return;
      const last = currentRows[currentRows.length - 1] || { c: 0, a: 0 };
      const prev = currentRows[currentRows.length - 2] || { c: 0, a: 0 };
      const lastC = parseFloat(last.c);
      const lastA = parseFloat(last.a);
      const prevC = parseFloat(prev.c);
      const prevA = parseFloat(prev.a);
      const baseC = Number.isFinite(lastC) ? lastC : (Number.isFinite(prevC) ? prevC : 0);
      const baseA = Number.isFinite(lastA) ? lastA : (Number.isFinite(prevA) ? prevA : 0);
      const diffC = (Number.isFinite(lastC) && Number.isFinite(prevC)) ? (lastC - prevC) : 10;
      const diffA = (Number.isFinite(lastA) && Number.isFinite(prevA)) ? (lastA - prevA) : 0.18;
      const stepC = Math.max(1, diffC || 10);
      const stepA = Math.max(0.01, diffA || 0.18);
      currentRows.push({
        c: +(baseC + stepC).toFixed(2),
        a: +(baseA + stepA).toFixed(3)
      });
      renderBeerRows(currentRows);
      renderActiveVLab();
    });

    onEl("beerRemRowBtn", "click", function() {
      const tbody = document.getElementById("beerCalTbody");
      if (!tbody) return;
      const currentRows = Array.from(tbody.querySelectorAll("tr")).map(function(tr) {
        return {
          c: tr.querySelector(".cal-c").value,
          a: tr.querySelector(".cal-a").value
        };
      });
      if (currentRows.length <= 2) return;
      currentRows.pop();
      renderBeerRows(currentRows);
      renderActiveVLab();
    });

    onEl("beerConcUnit", "change", renderActiveVLab);
    onEl("beerUnkAbsNum", "input", renderActiveVLab);
    onEl("beerDilFactor", "input", renderActiveVLab);
    onEl("beerPathLen", "input", renderActiveVLab);
    document.querySelectorAll(".beer-preset-btn").forEach(function(btn) {
      btn.addEventListener("click", function() {
        const key = btn.dataset.beerPreset;
        const unitSel = document.getElementById("beerConcUnit");
        const absIn = document.getElementById("beerUnkAbsNum");
        const dilIn = document.getElementById("beerDilFactor");
        if (key === "phosphate") {
          if (unitSel) unitSel.value = "µM";
          renderBeerRows([{ c: 0, a: 0.002 }, { c: 10, a: 0.186 }, { c: 20, a: 0.371 }, { c: 30, a: 0.554 }, { c: 40, a: 0.742 }, { c: 50, a: 0.925 }]);
          if (absIn) absIn.value = "0.485";
          if (dilIn) dilIn.value = "1";
        } else if (key === "bradford") {
          if (unitSel) unitSel.value = "mg/L";
          renderBeerRows([{ c: 0, a: 0.000 }, { c: 100, a: 0.145 }, { c: 250, a: 0.352 }, { c: 500, a: 0.695 }, { c: 750, a: 1.020 }, { c: 1000, a: 1.310 }]);
          if (absIn) absIn.value = "0.520";
          if (dilIn) dilIn.value = "2";
        } else {
          if (absIn) absIn.value = "1.950";
          if (dilIn) dilIn.value = "1";
        }
        renderActiveVLab();
      });
    });

    document.querySelectorAll(".chrom-solv-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("chromSolv").value = btn.dataset.pol;
        document.getElementById("chromSolvNum").value = btn.dataset.pol;
        renderActiveVLab();
      });
    });
    onEl("bioCarbMode", "change", function() {
      const isMut = document.getElementById("bioCarbMode").value === "mutarotation";
      document.getElementById("bioCarbDnsBox").style.display = isMut ? "none" : "block";
      document.getElementById("bioCarbMutBox").style.display = isMut ? "block" : "none";
      vlabState.ghost = null;
      syncVlabPinBtn();
      renderActiveVLab();
    });
    bindRangeAndNumber("bioCarbTemp", "bioCarbTempNum", renderActiveVLab);
    bindRangeAndNumber("bioCarbPh", "bioCarbPhNum", renderActiveVLab);
    ["bioCarbSubstrate", "bioCarbEnzDose", "bioMutAnomer", "bioMutConc", "bioCarbShowArrh"].forEach(function(id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener(el.tagName === "INPUT" && el.type === "number" ? "input" : "change", function() {
        if (id === "bioCarbShowArrh") {
          vlabState.ghost = null;
          syncVlabPinBtn();
        }
        renderActiveVLab();
      });
    });
    
    bindRangeAndNumber("bioLipChol", "bioLipCholNum", renderActiveVLab);
    bindRangeAndNumber("bioLipTemp", "bioLipTempNum", renderActiveVLab);
    ["bioLipChain", "bioLipDb"].forEach(function(id) { onEl(id, "change", renderActiveVLab); });

    bindRangeAndNumber("bioEnzVmax", "bioEnzVmaxNum", renderActiveVLab);
    bindRangeAndNumber("bioEnzKm", "bioEnzKmNum", renderActiveVLab);
    bindRangeAndNumber("bioEnzInhRatio", "bioEnzInhRatioNum", renderActiveVLab);
    onEl("bioEnzInhType", "change", renderActiveVLab);
    onEl("bioEnzHill", "input", renderActiveVLab);

    bindRangeAndNumber("bioNaGc", "bioNaGcNum", renderActiveVLab);
    ["bioNaSalt", "bioNaLen", "bioNaForm", "bioNaA260", "bioNaA280"].forEach(function(id) { onEl(id, "input", renderActiveVLab); });
    onEl("bioNaShowDeriv", "change", renderActiveVLab);

    onEl("bioContextLinkerBtn", "click", function() {
      if (vlabState.bioSub === "carbs") {
        const p = getBioCarbParams();
        if (p.mode === "mutarotation") {
          const anomer = document.getElementById("bioMutAnomer").value;
          const conc = Math.max(0.01, parseFloat(document.getElementById("bioMutConc").value) || 0.10);
          const a0 = anomer === "alpha" ? 112.2 : 18.7;
          document.getElementById("polAlphaObs").value = (a0 * conc).toFixed(2);
          document.getElementById("polMass").value = conc.toFixed(2);
          document.getElementById("polMassUnit").value = "g";
          document.getElementById("polVol").value = "1.0";
          document.getElementById("polPathLen").value = "1.0";
          document.getElementById("polAlphaMax").value = "112.2";
          switchView("labassist");
          activateLabSubtab("othercalc", "polarimetry");
        } else {
          activateVLab("beer");
        }
      } else if (vlabState.bioSub === "lipids") {
        switchView("labassist");
        activateLabSubtab("technical", "fats");
      } else if (vlabState.bioSub === "enzymes") {
        switchView("labassist");
        activateLabSubtab("buffer");
      } else {
        switchView("labassist");
        activateLabSubtab("dilution");
      }
    });

    bindRangeAndNumber("soilLime", "soilLimeNum", renderActiveVLab);
    onEl("soilTexture", "change", renderActiveVLab);
    onEl("soilCrop", "change", renderActiveVLab);
    bindRangeAndNumber("soilInitPh", "soilInitPhNum", renderActiveVLab);
    onEl("envWsMode", "change", function() {
      const m = document.getElementById("envWsMode").value;
      document.getElementById("envWsDosagBox").style.display = m === "dosag" ? "block" : "none";
      document.getElementById("envWsMetalBox").style.display = m === "metal" ? "block" : "none";
      document.getElementById("envWsAcidBox").style.display = m === "acidrain" ? "block" : "none";
      vlabState.ghost = null;
      syncVlabPinBtn();
      renderActiveVLab();
    });

    bindRangeAndNumber("envBod", "envBodNum", renderActiveVLab);
    bindRangeAndNumber("envBodRemoval", "envBodRemovalNum", renderActiveVLab);
    bindRangeAndNumber("envNut", "envNutNum", renderActiveVLab);
    bindRangeAndNumber("envMetalPh", "envMetalPhNum", renderActiveVLab);
    bindRangeAndNumber("envCarbonDose", "envCarbonDoseNum", renderActiveVLab);
    bindRangeAndNumber("envAcidLoad", "envAcidLoadNum", renderActiveVLab);
    bindRangeAndNumber("envPco2", "envPco2Num", renderActiveVLab);
    bindRangeAndNumber("envSoilPh", "envSoilPhNum", renderActiveVLab);
    bindRangeAndNumber("envSoilEh", "envSoilEhNum", renderActiveVLab);
    bindRangeAndNumber("envNox", "envNoxNum", renderActiveVLab);
    bindRangeAndNumber("envVoc", "envVocNum", renderActiveVLab);

    document.querySelectorAll(".env-co2-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("envPco2").value = btn.dataset.pco2;
        document.getElementById("envPco2Num").value = btn.dataset.pco2;
        renderActiveVLab();
      });
    });

    ["envStreamTemp", "envStreamFlow", "envReaerFactor", "envMetalIon", "envMetalView", "envMetalInit", "envWatershedAlk", "envLimeRemed", "envOceanView", "envSst", "envSalinity", "envSoilMetal", "envSoilCec", "envPhytoPlant", "envSoilView", "envSoilSom", "envPhytoYears", "envUvLevel", "envInversion", "envSmogTemp", "envSmogWeekend"].forEach(function(id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener(el.tagName === "SELECT" || (el.tagName === "INPUT" && el.type === "checkbox") ? "change" : "input", function() {
        if (id === "envMetalView" || id === "envOceanView" || id === "envSoilView") {
          vlabState.ghost = null;
          syncVlabPinBtn();
        }
        renderActiveVLab();
      });
    });
    
    onEl("envContextLinkerBtn", "click", function() {
      if (vlabState.envSub === "watershed") {
        switchView("labassist");
        activateLabSubtab("technical", "water");
      } else if (vlabState.envSub === "ocean") {
        activateVLab("speciation");
      } else if (vlabState.envSub === "leaching") {
        switchView("labassist");
        activateLabSubtab("technical", "soil");
      } else {
        switchView("labassist");
        activateLabSubtab("othercalc", "kinetics");
      }
    });
  
    bindRangeAndNumber("chromSolv", "chromSolvNum", renderActiveVLab);
    bindRangeAndNumber("chromLen", "chromLenNum", renderActiveVLab);
    bindRangeAndNumber("chromFlow", "chromFlowNum", renderActiveVLab);
    onEl("chromStationary", "change", renderActiveVLab);
    ["chromAnalyteA", "chromAnalyteB", "chromAnalyteC"].forEach(function(id) {
      onEl(id, "change", renderActiveVLab);
    });

    onEl("chromElutionMode", "change", function() {
      const isGrad = document.getElementById("chromElutionMode").value === "gradient";
      document.getElementById("chromIsoMobileWrap").style.display = isGrad ? "none" : "block";
      document.getElementById("chromGradMobileWrap").style.display = isGrad ? "block" : "none";
      vlabState.ghost = null;
      syncVlabPinBtn();
      renderActiveVLab();
    });
    bindRangeAndNumber("chromGradStart", "chromGradStartNum", renderActiveVLab);
    bindRangeAndNumber("chromGradEnd", "chromGradEndNum", renderActiveVLab);
    bindRangeAndNumber("chromGradTime", "chromGradTimeNum", renderActiveVLab);
    
    onEl("runChromAnimBtn", "click", function() {
      if (vlabState.chromTimer) { stopAllVLabAnimations(); return; }
      vlabState.chromProgress = 0.05;
      document.getElementById("runChromAnimBtn").innerHTML = UI_ICONS.pause + " Running...";
      vlabState.chromTimer = setInterval(function() {
        vlabState.chromProgress += 0.03;
        if (vlabState.chromProgress >= 1.0) {
          vlabState.chromProgress = 1.0;
          stopAllVLabAnimations();
        }
        renderActiveVLab();
      }, 60);
    });

    onEl("resetChromAnimBtn", "click", function() {
      stopAllVLabAnimations();
      vlabState.chromProgress = 1.0;
      renderActiveVLab();
    });

    bindRangeAndNumber("kinK", "kinKNum", renderActiveVLab);
    bindRangeAndNumber("kinTemp", "kinTempNum", renderActiveVLab);
    bindRangeAndNumber("kinA0", "kinA0Num", renderActiveVLab);
    onEl("kinOrder", "change", renderActiveVLab);
    onEl("kinCatalyst", "change", renderActiveVLab);

    onEl("runKinAnimBtn", "click", function() {
      if (vlabState.kinTimer) { stopAllVLabAnimations(); return; }
      vlabState.kinTime = 0;
      document.getElementById("runKinAnimBtn").innerHTML = UI_ICONS.pause + " Animating...";
      vlabState.kinTimer = setInterval(function() {
        const maxT = getKineticsParams().maxT;
        vlabState.kinTime += maxT / 60;
        if (vlabState.kinTime > maxT) {
          vlabState.kinTime = 0;
          stopAllVLabAnimations();
        }
        renderActiveVLab();
      }, 60);
    });

    onEl("resetKinAnimBtn", "click", function() {
      stopAllVLabAnimations();
      vlabState.kinTime = 0;
      renderActiveVLab();
    });

    ["cftPreset", "cftMetal", "cftOx", "cftLigand", "cftGeom"].forEach(function(id) {
      onEl(id, "change", function() {
        if (id !== "cftPreset") {
          const p = document.getElementById("cftPreset");
          if (p) p.value = "custom";
        }
        renderActiveVLab();
      });
    });
    onEl("titToBufferBtn", "click", function() {
      const pkaMap = { acetic: "4.76", formic: "3.75", ammonium: "9.25" };
      const acidType = document.getElementById("titAcidType").value;
      if (acidType === "strong") return;
      const ca = parseFloat(document.getElementById("titCaNum").value) || 0.1;
      const cb = parseFloat(document.getElementById("titCbNum").value) || 0.1;
      const vb = parseFloat(document.getElementById("titVolNum").value) || 0;
      const va = parseFloat(document.getElementById("titVaNum")?.value) || 25;
      const curPh = computeTitrationPH(acidType, ca, va, cb, vb);
      const presetMap = { acetic: "acetate", formic: "custom", ammonium: "ammonium" };
      const bp = document.getElementById("bufPreset");
      if (bp) {
        bp.value = presetMap[acidType] || "custom";
        bp.dispatchEvent(new Event("change"));
      }
      document.getElementById("bufPka").value = pkaMap[acidType] || "4.76";
      if (acidType === "formic") {
        document.getElementById("bufMwHA").value = "46.03";
        document.getElementById("bufMwA").value = "68.01";
      }
      document.getElementById("bufPh").value = curPh.toFixed(2);
      switchView("labassist");
      activateLabSubtab("buffer");
      const calcBtn = document.getElementById("calcBufferBtn");
      if (calcBtn) calcBtn.click();
    });

    onEl("beerToUnitBtn", "click", function() {
      const valEl = document.querySelector("#beerReadout .res-metric-val");
      const text = valEl ? valEl.textContent : "";
      const m = text.match(/(-?[\d.]+)\s*(µM|mg\/L|mM)/);
      const unitMap = { "µM": "µM (µmol/L)", "mg/L": "ppm (mg/L)", "mM": "mM (mmol/L)" };
      if (m && parseFloat(m[1]) >= 0) {
        document.getElementById("unitCategory").value = "concentration";
        document.getElementById("unitCategory").dispatchEvent(new Event("change"));
        document.getElementById("unitVal").value = m[1];
        document.getElementById("unitFrom").value = unitMap[m[2]] || "µM (µmol/L)";
      }
      switchView("labassist");
      activateLabSubtab("converter");
      const cBtn = document.getElementById("convertUnitsBtn");
      if (cBtn) cBtn.click();
    });

    onEl("soilToTechBtn", "click", function() {
      switchView("labassist");
      activateLabSubtab("technical", "soil");
    });

    onEl("kinToRateLawBtn", "click", function() {
      const kp = getKineticsParams();
      document.getElementById("kinCalcOrder").value = String(kp.order);
      document.getElementById("kinSolveFor").value = "at";
      document.getElementById("kinSolveFor").dispatchEvent(new Event("change"));
      document.getElementById("kinValA0").value = kp.a0.toFixed(3);
      document.getElementById("kinValK").value = kp.kEff.toPrecision(4);
      document.getElementById("kinValT").value = kp.halfLife.toFixed(2);
      document.getElementById("arrEa").value = (kp.ea / 1000).toFixed(1);
      switchView("labassist");
      activateLabSubtab("othercalc", "kinetics");
      const rBtn = document.getElementById("calcRateLawBtn");
      if (rBtn) rBtn.click();
    });

    function jumpElementToPt(sym) {
      const el = ELEMENT_BY_SYMBOL[sym === "H2" ? "H" : sym];
      if (!el) return;
      ptState.selectedZ = el.z;
      updateInspector(el);
      renderGrid();
      switchView("periodic");
      const insp = document.getElementById("inspectorPanel");
      if (insp) insp.classList.add("open");
    }
    onEl("cftToPtBtn", "click", function() { jumpElementToPt(document.getElementById("cftMetal").value); });
    onEl("ecToPtAnBtn", "click", function() { jumpElementToPt(document.getElementById("ecAnode").value); });
    onEl("ecToPtCatBtn", "click", function() { jumpElementToPt(document.getElementById("ecCathode").value); });

    ["ecAnode", "ecCathode"].forEach(function(id) { onEl(id, "change", renderActiveVLab); });
    ["ecAnConc", "ecCatConc", "ecTempK"].forEach(function(id) { onEl(id, "input", renderActiveVLab); });

    bindRangeAndNumber("phTempC", "phTempCNum", renderActiveVLab);
    (function bindLogPressureSlider() {
      const r = document.getElementById("phPressAtm");
      const n = document.getElementById("phPressAtmNum");
      if (!r || !n) return;
      r.addEventListener("input", function() {
        const val = Math.pow(10, parseFloat(r.value));
        n.value = val < 0.1 ? val.toFixed(3) : (val < 10 ? val.toFixed(2) : val.toFixed(1));
        renderActiveVLab();
      });
      n.addEventListener("input", function() {
        const val = parseFloat(n.value);
        if (val > 0) {
          r.value = Math.max(-3, Math.min(2.398, Math.log10(val))).toFixed(3);
          renderActiveVLab();
        }
      });
    })();
    onEl("phPreset", "change", function() {
      document.getElementById("phCustomRow").style.display = document.getElementById("phPreset").value === "custom" ? "block" : "none";
      renderActiveVLab();
    });
    ["phTmIn", "phTbIn", "phHvapIn"].forEach(function(id) { onEl(id, "input", renderActiveVLab); });
    onEl("phImportCmpBtn", "click", function() {
      if (!sharedCmpData) {
        showPhotonToast("Search a compound in LabAssist → Compound Finder first", true);
        return;
      }
      const mpMatch = String(sharedCmpData.mp || "").match(/-?\d+(?:\.\d+)?/);
      const bpMatch = String(sharedCmpData.bp || "").match(/-?\d+(?:\.\d+)?/);
      document.getElementById("phPreset").value = "custom";
      document.getElementById("phCustomRow").style.display = "block";
      if (mpMatch) document.getElementById("phTmIn").value = mpMatch[0];
      if (bpMatch) document.getElementById("phTbIn").value = bpMatch[0];
      renderActiveVLab();
    });
    onEl("phToColligBtn", "click", function() {
      switchView("labassist");
      activateLabSubtab("othercalc", "colligative");
    });

    const SP_PRESETS = {
      benzoic: { type: "acid", pka1: 4.20, pka2: 4.95, logp: 1.87 },
      phenol:  { type: "acid", pka1: 9.95, pka2: 9.95, logp: 1.46 },
      amine:   { type: "base", pka1: 9.80, pka2: 9.80, logp: 1.60 },
      diprotic:{ type: "diprotic", pka1: 2.10, pka2: 4.95, logp: 1.21 }
    };
    onEl("spPreset", "change", function() {
      const p = SP_PRESETS[document.getElementById("spPreset").value];
      if (p) {
        document.getElementById("spType").value = p.type;
        document.getElementById("spPka1").value = p.pka1;
        document.getElementById("spPka2").value = p.pka2;
        document.getElementById("spLogP").value = p.logp;
      }
      const tp = document.getElementById("spType").value;
      document.getElementById("spPka2Group").style.display = (tp === "diprotic" || tp === "amphoteric") ? "flex" : "none";
      renderActiveVLab();
    });
    onEl("spType", "change", function() {
      const tp = document.getElementById("spType").value;
      document.getElementById("spPka2Group").style.display = (tp === "diprotic" || tp === "amphoteric") ? "flex" : "none";
      renderActiveVLab();
    });
    bindRangeAndNumber("spPh", "spPhNum", renderActiveVLab);
    ["spPka1", "spPka2", "spLogP", "spOrgRatio", "spWashN"].forEach(function(id) { onEl(id, "input", renderActiveVLab); });

    onEl("spImportDrawnBtn", "click", function() {
      if (!molState.atoms.length) {
        showPhotonToast("Draw a molecule in Structure Builder first", true);
        return;
      }
      const adj = {}, atomMap = {}, bondSum = {};
      molState.atoms.forEach(function(a) { atomMap[a.id] = a; adj[a.id] = []; bondSum[a.id] = 0; });
      molState.bonds.forEach(function(b) {
        const o = typeof b.order === "number" ? b.order : 1;
        if (adj[b.a] && adj[b.b]) { adj[b.a].push({ to: b.b, order: o }); adj[b.b].push({ to: b.a, order: o }); bondSum[b.a] += o; bondSum[b.b] += o; }
      });
      let clogp = 0, hasCooh = false, hasPhenol = false, hasAmine = false;
      molState.atoms.forEach(function(a) {
        const impH = Math.max(0, (VALENCES[a.element] || 4) - (bondSum[a.id] || 0) + (a.charge || 0));
        if (a.element === "C") {
          clogp += 0.45;
          const dO = adj[a.id].some(function(e) { return atomMap[e.to].element === "O" && e.order === 2; });
          const sO = adj[a.id].some(function(e) { return atomMap[e.to].element === "O" && e.order === 1 && adj[e.to].length === 1; });
          if (dO && sO) hasCooh = true;
        } else if (a.element === "O" || a.element === "N") {
          clogp -= 0.65;
          if (a.element === "O" && impH > 0 && adj[a.id][0]) {
            const p = adj[a.id][0].to;
            if (adj[p].some(function(e) { return e.order === 2 && atomMap[e.to].element === "C"; })) hasPhenol = true;
          }
          if (a.element === "N" && adj[a.id].every(function(e) { return e.order === 1; })) hasAmine = true;
        } else if (a.element === "Cl" || a.element === "Br" || a.element === "I") {
          clogp += 0.72;
        }
      });
      document.getElementById("spPreset").value = "custom";
      document.getElementById("spLogP").value = clogp.toFixed(2);
      if (hasCooh && hasAmine) {
        document.getElementById("spType").value = "amphoteric";
        document.getElementById("spPka1").value = "2.30";
        document.getElementById("spPka2").value = "9.60";
      } else if (hasCooh) {
        document.getElementById("spType").value = "acid";
        document.getElementById("spPka1").value = "4.20";
      } else if (hasAmine) {
        document.getElementById("spType").value = "base";
        document.getElementById("spPka1").value = "9.80";
      } else if (hasPhenol) {
        document.getElementById("spType").value = "acid";
        document.getElementById("spPka1").value = "9.95";
      } else {
        document.getElementById("spType").value = "neutral";
      }
      const tp = document.getElementById("spType").value;
      document.getElementById("spPka2Group").style.display = (tp === "diprotic" || tp === "amphoteric") ? "flex" : "none";
      renderActiveVLab();
    });

    onEl("spToBufferBtn", "click", function() {
      const bp = document.getElementById("bufPreset");
      if (bp) bp.value = "custom";
      document.getElementById("bufPka").value = document.getElementById("spPka1").value;
      document.getElementById("bufPh").value = document.getElementById("spPhNum").value;
      switchView("labassist");
      activateLabSubtab("buffer");
      const calcBtn = document.getElementById("calcBufferBtn");
      if (calcBtn) calcBtn.click();
    });
          
    function toggleVLabPlayback() {
      vlabState.animPlaying = !vlabState.animPlaying;
      if (vlabState.animPlaying) {
        envSoilVizState.smogAutoCycle = true;
        bioVizState.naAutoSweep = true;
      }
      vlabState.lastDomSyncMs = 0;
      syncEmPlayBtn();
      if (isVLabAnimating()) startVLabLoop();
      else {
        if (vlabState.rafId) { cancelAnimationFrame(vlabState.rafId); vlabState.rafId = null; }
        renderActiveVLab();
      }
    }
    
    onEl("emPlayPauseBtn", "click", toggleVLabPlayback);
    onEl("vlabVizPlayBtn", "click", toggleVLabPlayback);

    onEl("emResetSimBtn", "click", function() {
      resetEmSimulation();
      if (vlabState.active === "emerging") renderActiveVLab();
    });

    onEl("buretteSvg", "pointerdown", function(e) {
      if (vlabState.active !== "titration") return;
      const svg = document.getElementById("buretteSvg");
      if (!svg) return;
      const hitEl = e.target.closest && e.target.closest("#buretteStopcockHit");
      let nearStopcock = Boolean(hitEl);
      if (!nearStopcock) {
        const rect = svg.getBoundingClientRect();
        const svgY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 280;
        const svgX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
        nearStopcock = svgY >= 162 && svgY <= 190 && svgX >= 25 && svgX <= 82;
      }
      if (nearStopcock) {
        e.preventDefault();
        e.stopPropagation();
        document.getElementById("realTitrationBtn")?.click();
      }
    });

    const magBtnEl = document.getElementById("buretteMagBtn");
    const magPopEl = document.getElementById("buretteMagPopover");
    if (magBtnEl && magPopEl) {
      let magHideTimer = null;
      function closeBuretteMag() {
        if (magHideTimer) { clearTimeout(magHideTimer); magHideTimer = null; }
        magPopEl.classList.remove("open");
        magBtnEl.classList.remove("active");
        magBtnEl.setAttribute("aria-pressed", "false");
        vlabState.magPinned = false;
      }
      function armBuretteMagHide() {
        if (!magPopEl.classList.contains("open")) return;
        if (magHideTimer) { clearTimeout(magHideTimer); magHideTimer = null; }
        if (vlabState.titTimer) return;
        magHideTimer = setTimeout(function() {
          if (vlabState.titTimer) { armBuretteMagHide(); return; }
          closeBuretteMag();
        }, 3000);
      }
      vlabState.armBuretteMagHide = armBuretteMagHide;

      magBtnEl.addEventListener("click", function(e) {
        e.stopPropagation();
        if (magPopEl.classList.contains("open")) {
          closeBuretteMag();
        } else {
          magPopEl.classList.add("open");
          magBtnEl.classList.add("active");
          magBtnEl.setAttribute("aria-pressed", "true");
          vlabState.magPinned = true;
          renderBuretteMeniscusLoupe(parseFloat(document.getElementById("titVolNum").value) || 0);
          armBuretteMagHide();
        }
      });

      ["titVol", "titVolNum", "dripTitrationBtn", "realTitrationBtn", "resetTitrationBtn", "buretteSvg"].forEach(function(id) {
        onEl(id, "input", armBuretteMagHide);
        onEl(id, "click", armBuretteMagHide);
        onEl(id, "mousemove", armBuretteMagHide);
      });

      document.addEventListener("click", function(e) {
        if (!magPopEl.classList.contains("open")) return;
        if (e.target.closest("#buretteMagBtn, #titVol, #titVolNum, #dripTitrationBtn, #realTitrationBtn, #resetTitrationBtn, #buretteSvg")) return;
        closeBuretteMag();
      });

      document.addEventListener("keydown", function(e) {
        if (e.key === "Escape" && magPopEl.classList.contains("open")) closeBuretteMag();
      });
    }

    onEl("vlabModeToggleGroup", "click", function(e) {
      const btn = e.target.closest("[data-vlab-mode]");
      if (!btn) return;
      vlabState.mode = btn.dataset.vlabMode;
      vlabState.hoverPt = null;
      resetVLabViewport();
      syncVlabToolbarMode();
      syncEmPlayBtn();
      if (isVLabAnimating()) startVLabLoop();
      else {
        if (vlabState.rafId) { cancelAnimationFrame(vlabState.rafId); vlabState.rafId = null; }
        renderActiveVLab();
      }
    });

    const eqBtnEl = document.getElementById("vlabEqBtn");
    const eqPopEl = document.getElementById("vlabEqPopover");
    if (eqBtnEl && eqPopEl) {
      eqBtnEl.addEventListener("click", function(e) {
        e.stopPropagation();
        const isOpen = eqPopEl.classList.toggle("open");
        eqBtnEl.classList.toggle("open", isOpen);
        eqBtnEl.setAttribute("aria-expanded", String(isOpen));
      });
      eqPopEl.addEventListener("click", function(e) { e.stopPropagation(); });
      document.addEventListener("click", function(e) {
        if (!eqPopEl.contains(e.target) && e.target !== eqBtnEl) {
          eqPopEl.classList.remove("open");
          eqBtnEl.classList.remove("open");
          eqBtnEl.setAttribute("aria-expanded", "false");
        }
      });
      document.addEventListener("keydown", function(e) {
        if (e.key === "Escape" && eqPopEl.classList.contains("open")) {
          eqPopEl.classList.remove("open");
          eqBtnEl.classList.remove("open");
          eqBtnEl.setAttribute("aria-expanded", "false");
        }
      });
    }
    onEl("vlabEqCloseBtn", "click", function() {
      if (eqPopEl) eqPopEl.classList.remove("open");
      if (eqBtnEl) { eqBtnEl.classList.remove("open"); eqBtnEl.setAttribute("aria-expanded", "false"); }
    });
    onEl("vlabEqMoreBtn", "click", function() {
      vlabState.eqExpanded = !vlabState.eqExpanded;
      syncVlabEqExpandUi();
    });

    document.addEventListener("visibilitychange", function() {
      if (document.hidden) {
        if (vlabState.rafId) { cancelAnimationFrame(vlabState.rafId); vlabState.rafId = null; }
      } else if (isVLabAnimating() && document.getElementById("view-labs")?.classList.contains("active")) {
        startVLabLoop();
      }
    });
    
    function onEmParamChange() {
      vlabState.lastDomSyncMs = 0;
      renderActiveVLab();
    }

    onEl("emNanoMode", "change", function() {
      const isQd = document.getElementById("emNanoMode").value === "qd";
      document.getElementById("emNanoQdBox").style.display = isQd ? "block" : "none";
      document.getElementById("emNanoLsprBox").style.display = isQd ? "none" : "block";
      onEmParamChange();
    });
    bindRangeAndNumber("emNanoRadius", "emNanoRadiusNum", onEmParamChange);
    bindRangeAndNumber("emNanoDiam", "emNanoDiamNum", onEmParamChange);
    onEl("emNanoShell", "change", onEmParamChange);
    onEl("emNanoState", "change", onEmParamChange);

    onEl("emGreenMode", "change", function() {
      const isFlow = document.getElementById("emGreenMode").value === "flow";
      document.getElementById("emGreenFlowBox").style.display = isFlow ? "block" : "none";
      document.getElementById("emGreenPhotoBox").style.display = isFlow ? "none" : "block";
      onEmParamChange();
    });
    bindRangeAndNumber("emGreenRec", "emGreenRecNum", onEmParamChange);
    bindRangeAndNumber("emGreenFlowRate", "emGreenFlowRateNum", onEmParamChange);
    bindRangeAndNumber("emGreenPoll", "emGreenPollNum", onEmParamChange);
    ["emGreenSolvent", "emGreenLight", "emGreenCat"].forEach(function(id) {
      onEl(id, "change", onEmParamChange);
    });
    onEl("emCbMode", "change", function() {
      const isClick = document.getElementById("emCbMode").value === "click";
      document.getElementById("emCbClickBox").style.display = isClick ? "block" : "none";
      document.getElementById("emCbProtacBox").style.display = isClick ? "none" : "block";
      resetEmSimulation();
      onEmParamChange();
    });
    onEl("emCbClickType", "change", function() { resetEmSimulation(); onEmParamChange(); });
    onEl("emCbEnv", "change", function() { resetEmSimulation(); onEmParamChange(); });
    bindRangeAndNumber("emCbProbe", "emCbProbeNum", onEmParamChange);
    bindRangeAndNumber("emCbDose", "emCbDoseNum", onEmParamChange);
    onEl("emCbLinker", "change", onEmParamChange);
    onEl("emCompMode", "change", function() {
      const isMd = document.getElementById("emCompMode").value === "md";
      document.getElementById("emCompTempBox").style.display = isMd ? "block" : "none";
      initEmCompChem(!isMd);
      onEmParamChange();
    });
    onEl("emCompSys", "change", function() {
      initEmCompChem();
      onEmParamChange();
    });
    onEl("emCompSolv", "change", onEmParamChange);
    bindRangeAndNumber("emCompTemp", "emCompTempNum", onEmParamChange);
    onEl("emCompDistortBtn", "click", function() {
      initEmCompChem(true);
      onEmParamChange();
    });
  }
