"use strict";

  /* =====================================================================
     6. INTERACTIVE VIRTUAL LABS (MOBILE STACKED CHROMATOGRAPHY + ZOOM/PAN)
  ===================================================================== */
  const vlabState = {
    active: "basics",
    titSub: "acidbase",
    basicsSub: "equip",
    bioSub: "carbs",
    envSub: "watershed",
    specSub: "uvvis",
    chromSub: "tlc_hplc",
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
    challengeAction: null,
    lastBuretteOpts: null,
    lastTitCheck: null,
    _titCache: null,
    _lastTitReadoutHtml: "",
    _lastTitEqHtml: "",
    _lastTitConceptKey: "",
    _lastTitChKey: "",
    exportFormat: "png"
  };

  function getTitrationMaxV(vEq) {
    return Math.max(50, Math.ceil((Math.max(1, vEq) * 1.35) / 10) * 10);
  }

  function syncTitVolBounds(vEq) {
    const maxV = getTitrationMaxV(vEq);
    const titVolEl = document.getElementById("titVol");
    const titVolNumEl = document.getElementById("titVolNum");
    let v = parseFloat(titVolNumEl?.value);
    if (!Number.isFinite(v) || v < 0) v = 0;

    if (titVolEl && titVolEl.max !== String(maxV)) titVolEl.max = String(maxV);
    if (titVolNumEl && titVolNumEl.max !== String(maxV)) titVolNumEl.max = String(maxV);

    if (v > maxV) {
      v = maxV;
      if (titVolEl) titVolEl.value = String(maxV);
      if (titVolNumEl) titVolNumEl.value = maxV.toFixed(1);
    }
    return { maxV: maxV, v: v };
  }

  function setTitMoreExpanded(isOpen) {
    const wrap = document.getElementById("titMoreWrap");
    const btn = document.getElementById("titMoreToggleBtn");
    if (!wrap || !btn) return;
    const open = Boolean(isOpen);
    wrap.classList.toggle("expanded", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.title = open ? "Hide extra titration controls" : "Show more titration controls";
    btn.innerHTML = (open ? "Fewer Controls " : "More Controls ") + (open ? UI_ICONS.chevronUp : UI_ICONS.chevronDown);
  }

  function setChromMoreExpanded(isOpen) {
    const wrap = document.getElementById("chromMoreWrap");
    const btn = document.getElementById("chromMoreToggleBtn");
    if (!wrap || !btn) return;
    const open = Boolean(isOpen);
    wrap.classList.toggle("expanded", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.title = open ? "Hide extra chromatography controls" : "Show more chromatography controls";
    btn.innerHTML = (open ? "Fewer Controls " : "More Controls ") + (open ? UI_ICONS.chevronUp : UI_ICONS.chevronDown);
  }

  function syncPrecipMethodUi() {
    const mEl = document.getElementById("titPrecipMethod");
    if (!mEl) return;
    const m = mEl.value;
    const mohrWrap = document.getElementById("titPrecipMohrWrap");
    const cxLbl = document.getElementById("titPrecipCxLabel");
    const cagLbl = document.getElementById("titPrecipCagLabel");
    if (mohrWrap) mohrWrap.style.display = m === "mohr" ? "block" : "none";
    if (cxLbl) cxLbl.textContent = m === "volhard" ? "Excess Ag⁺ (M)" : "Halide Conc. (M)";
    if (cagLbl) cagLbl.textContent = m === "volhard" ? "Titrant KSCN (M)" : "Titrant AgNO₃ (M)";
  }

  function syncRedoxMethodUi() {
    const rEl = document.getElementById("titRedoxMode");
    if (!rEl) return;
    const isKm = rEl.value === "kmno4";
    const kBox = document.getElementById("titRedoxKmno4Box");
    const iBox = document.getElementById("titRedoxIodoBox");
    if (kBox) kBox.style.display = isKm ? "block" : "none";
    if (iBox) iBox.style.display = isKm ? "none" : "block";
    const ak = document.getElementById("titRedoxKmno4Analyte")?.value || "fe2";
    const hWrap = document.getElementById("titRedoxH3po4Wrap");
    if (hWrap) hWrap.style.display = (isKm && ak === "fe2") ? "flex" : "none";
  }

  function stopAllVLabAnimations() {
    if (vlabState.titTimer) { clearInterval(vlabState.titTimer); vlabState.titTimer = null; }
    if (vlabState.chromTimer) { clearInterval(vlabState.chromTimer); vlabState.chromTimer = null; }
    if (vlabState.kinTimer) { clearInterval(vlabState.kinTimer); vlabState.kinTimer = null; }
    const titBtn = document.getElementById("realTitrationBtn");
    if (titBtn) titBtn.innerHTML = UI_ICONS.play + " Run Titration";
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
    syncVlabCanvasLayoutClass();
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
    if (window.matchMedia("(max-width: 640px)").matches && typeof showPhotonToast === "function") {
      showPhotonToast("Zoom: " + Math.round(vlabState.zoom * 100) + "%");
    }
    const lc = document.getElementById("labCanvas");
    if (lc) lc.style.touchAction = vlabState.zoom > 1.0 ? "none" : "pan-y";
    renderActiveVLab();
  }

  const VLAB_HUB_DEFAULTS = {
    basics: "Basics",
    analytical: "Analytical",
    physinorg: "Physical & Inorganic",
    biomolecules: "Biomolecules",
    envsoil: "Environmental & Soils",
    emerging: "Emerging"
  };

  const VLAB_HUB_SHORT = {
    basics: "Basics",
    analytical: "Analytical",
    physinorg: "Phys & Inorg",
    biomolecules: "Biomolecules",
    envsoil: "Env & Soil",
    emerging: "Emerging"
  };

  function getActiveVlabMeta() {
    const labId = vlabState.active;
    const activeSub = labId === "titration"
      ? vlabState.titSub
      : (labId === "basics"
        ? vlabState.basicsSub
        : (labId === "beer"
          ? vlabState.specSub
          : (labId === "chrom"
            ? vlabState.chromSub
            : (labId === "biomolecules"
              ? vlabState.bioSub
              : (labId === "envchem" ? vlabState.envSub : (labId === "emerging" ? vlabState.emSub : null))))));
    return activeSub ? (VLAB_META_MAP[labId] && VLAB_META_MAP[labId][activeSub]) : VLAB_META_MAP[labId];
  }

  function syncVlabHubLabels() {
    const meta = getActiveVlabMeta();
    const activeHub = meta ? meta.hub : "analytical";
    const compact = window.matchMedia("(max-width: 640px)").matches;
    Object.keys(VLAB_HUB_DEFAULTS).forEach(function(hubKey) {
      const btn = document.getElementById("vlabHubBtn-" + hubKey);
      const lbl = document.getElementById("vlabHubLabel-" + hubKey);
      const isAct = hubKey === activeHub;
      if (btn) btn.classList.toggle("active", isAct);
      if (lbl) {
        lbl.textContent = compact
          ? VLAB_HUB_SHORT[hubKey]
          : (isAct && meta ? (VLAB_HUB_DEFAULTS[hubKey] + ": " + meta.short) : VLAB_HUB_DEFAULTS[hubKey]);
      }
    });
  }

  function getActiveVlabReadoutEl() {
    const map = {
      basics: "basicsReadout",
      titration: "titReadout",
      beer: (vlabState.specSub === "ftir_raman" ? "vrReadout" : "beerReadout"),
      biomolecules: "bioReadout",
      soil: "soilReadout",
      envchem: "envReadout",
      chrom: ({ tlc_hplc: "chromReadout", gc: "gcReadout", affinity: "affReadout", sec: "secReadout" }[vlabState.chromSub || "tlc_hplc"] || "chromReadout"),
      kinetics: "kinReadout",
      cft: "cftReadout",
      electrochem: "ecReadout",
      phase: "phReadout",
      speciation: "spReadout",
      emerging: "emReadout"
    };
    const id = map[vlabState.active];
    return id ? document.getElementById(id) : null;
  }

  function syncVlabMobileReadout() {
    const bar = document.getElementById("vlabMobileReadoutBar");
    if (!bar) return;
    const isStacked = window.matchMedia("(max-width: 1080px)").matches;
    const src = getActiveVlabReadoutEl();
    if (!isStacked || vlabState.active === "basics" || !src || !src.innerHTML.trim()) {
      bar.classList.remove("visible");
      if (bar.innerHTML) bar.innerHTML = "";
      vlabState._lastMobileReadoutSig = "";
      return;
    }

    const sig = vlabState.active + "|" + (vlabState.titSub || "") + "|" + (vlabState.basicsSub || "") + "|" + src.innerHTML;
    if (vlabState._lastMobileReadoutSig === sig) return;
    vlabState._lastMobileReadoutSig = sig;

    const pill = src.querySelector(".lab-status-pill");
    const metrics = Array.from(src.querySelectorAll(".res-metric"));
    const note = vlabState.active === "basics" ? src.querySelector(".res-note") : null;

    let html = "";
    if (pill) {
      const pClone = pill.cloneNode(true);
      pClone.removeAttribute("id");
      html += pClone.outerHTML;
    }
    if (metrics.length) {
      html += '<div class="vlab-mobile-readout-metrics">';
      metrics.forEach(function(m) {
        const lblEl = m.querySelector(".res-metric-label");
        const valEl = m.querySelector(".res-metric-val");
        if (!lblEl && !valEl) return;
        html += '<div class="vlab-mobile-metric-chip">' +
          '<span class="lbl">' + (lblEl ? lblEl.innerHTML : "") + "</span>" +
          '<span class="val">' + (valEl ? valEl.innerHTML : "") + "</span>" +
        "</div>";
      });
      html += "</div>";
    } else if (!pill) {
      html += '<div style="font-size:0.75rem;color:var(--text-secondary);">' + src.innerHTML + "</div>";
    }
    if (note && note.innerHTML.trim()) {
      html += '<div class="vlab-mobile-readout-note">' + note.innerHTML + "</div>";
    }

    bar.innerHTML = html;
    bar.classList.toggle("visible", Boolean(html));
  }

  function syncVlabMobileShell() {
    const isStacked = window.matchMedia("(max-width: 1080px)").matches;
    const promptEl = document.getElementById("basicsPromptText");
    const promptSlot = document.getElementById("vlabMobilePromptSlot");
    const promptHome = document.getElementById("basicsPromptHome");
    const liveCtrl = document.getElementById("basicsLiveControls");
    const showBasicsPrompt = isStacked && vlabState.active === "basics" && liveCtrl && liveCtrl.style.display !== "none";

    if (promptEl && promptSlot && promptHome && promptHome.parentNode) {
      if (showBasicsPrompt) {
        if (promptEl.parentElement !== promptSlot) promptSlot.appendChild(promptEl);
      } else if (promptEl.parentElement !== promptHome.parentNode) {
        promptHome.parentNode.insertBefore(promptEl, promptHome.nextSibling);
      }
    }
    const bCtx = typeof getActiveBasicsCtx === "function" ? getActiveBasicsCtx() : { kind: "" };
    const inlineCtrlKinds = ["glassware", "balance", "pipette", "ph_cal", "cuvette", "bunsen"];
    const inlineActKinds = inlineCtrlKinds.concat(["safety"]);
    const useInlineCtrl = showBasicsPrompt && inlineCtrlKinds.indexOf(bCtx.kind) >= 0;
    const useInlineAct = showBasicsPrompt && inlineActKinds.indexOf(bCtx.kind) >= 0;

    const quickSlot = document.getElementById("vlabMobileQuickCtrlSlot");
    const quickHome = document.getElementById("basicsQuickHome");
    const glsCtrl = document.getElementById("basicsGlasswareControls");
    const eqCtrl = document.getElementById("basicsEquipControls");
    if (quickSlot && quickHome && quickHome.parentNode && glsCtrl && eqCtrl) {
      if (useInlineCtrl) {
        if (glsCtrl.parentElement !== quickSlot) quickSlot.appendChild(glsCtrl);
        if (eqCtrl.parentElement !== quickSlot) quickSlot.appendChild(eqCtrl);
      } else {
        if (eqCtrl.parentElement !== quickHome.parentNode) quickHome.parentNode.insertBefore(eqCtrl, quickHome.nextSibling);
        if (glsCtrl.parentElement !== quickHome.parentNode) quickHome.parentNode.insertBefore(glsCtrl, quickHome.nextSibling);
      }
    }

    const actSlot = document.getElementById("vlabMobileActionSlot");
    const actHome = document.getElementById("basicsActionHome");
    const actBar = document.getElementById("basicsActionBar");
    if (actSlot && actHome && actHome.parentNode && actBar) {
      if (useInlineAct) {
        if (actBar.parentElement !== actSlot) actSlot.appendChild(actBar);
      } else if (actBar.parentElement !== actHome.parentNode) {
        actHome.parentNode.insertBefore(actBar, actHome.nextSibling);
      }
    }
    syncVlabHubLabels();
    syncVlabMobileReadout();
  }

  const VLAB_META_MAP = {
    basics: {
      equip:  { hub: "basics", short: "Glassware & Equipment",       full: "Basics — Glassware & Equipment" },
      safety: { hub: "basics", short: "Lab Safety & Waste Handling", full: "Basics — Lab Safety & Waste Handling" },
      docs:   { hub: "basics", short: "Documentation & Reporting",   full: "Basics — Documentation & Reporting" },
      exam:   { hub: "basics", short: "Practical Exam",              full: "Basics — Practical Exam" }
    },
    titration: {
      acidbase: { hub: "analytical", short: "Acid–Base",      full: "Titration — Acid–Base" },
      complex:  { hub: "analytical", short: "Complexometric", full: "Titration — Complexometric (EDTA)" },
      precip:   { hub: "analytical", short: "Precipitation",  full: "Titration — Precipitation (Argentometry)" },
      redox:    { hub: "analytical", short: "Redox",          full: "Titration — Redox (KMnO₄ / I₃⁻)" }
    },
    beer: {
      uvvis:      { hub: "analytical", short: "UV-Vis",       full: "Spectroscopy — UV-Vis" },
      ftir_raman: { hub: "analytical", short: "FTIR + Raman", full: "Spectroscopy — FTIR + Raman" }
    },
    chrom: {
      tlc_hplc:   { hub: "analytical", short: "TLC & HPLC",   full: "Chromatography — TLC & HPLC" },
      gc:         { hub: "analytical", short: "GC",           full: "Gas Chromatography (GC)" },
      sec:        { hub: "analytical", short: "SEC",          full: "Gel Filtration (SEC)" },
      affinity:   { hub: "analytical", short: "Affinity",     full: "Affinity Chromatography" }
    },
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
      nucleic:       { hub: "biomolecules", short: "Nucleic Acids" },
      bioenergetics: { hub: "biomolecules", short: "Bioenergetics" }
    },
    envchem: {
      watershed:{ hub: "envsoil", short: "Watershed",        full: "Watershed & Remediation" },
      ocean:    { hub: "envsoil", short: "Ocean CO₂",        full: "Ocean CO₂ & Acidification" },
      leaching: { hub: "envsoil", short: "Soil & Phyto",     full: "Soil Leaching & Phytoremediation" },
      smog:     { hub: "envsoil", short: "Smog & O₃",        full: "Photochemical Smog & O₃" },
      ecotox:   { hub: "envsoil", short: "Ecotoxicology",    full: "Ecotoxicology & Risk" }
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
    if (typeof setVlabExpanded === "function" && document.querySelector(".lab-canvas-box.vlab-expanded")) {
      setVlabExpanded(false);
    }
    vlabState.active = labId;
    vlabState._lastTitReadoutHtml = "";
    vlabState._lastTitEqHtml = "";
    vlabState._lastTitConceptKey = "";
    vlabState._lastTitChKey = "";

    if (labId === "titration") {
      const targetTit = subId || vlabState.titSub || "acidbase";
      vlabState.titSub = targetTit;
      ["acidbase", "complex", "precip", "redox"].forEach(function(id) {
        const p = document.getElementById("titPanel-" + id);
        if (p) p.style.display = id === targetTit ? "block" : "none";
      });
      const titHead = document.getElementById("titSidebarHeading");
      if (titHead && VLAB_META_MAP.titration[targetTit]) {
        titHead.textContent = VLAB_META_MAP.titration[targetTit].full.replace("Titration — ", "") + " Titration";
      }
      syncPrecipMethodUi();
      syncRedoxMethodUi();
      setTitMoreExpanded(false);
      const burSvg = document.getElementById("buretteSvg");
      if (burSvg) burSvg.dataset.built = "";
    } else if (labId === "basics") {
      const legacyBasicsMap = { glassware: "equip", equipment: "equip", sds: "safety", stats: "docs", notebook: "docs" };
      const rawBasics = subId || vlabState.basicsSub || "equip";
      const targetBasics = legacyBasicsMap[rawBasics] || (VLAB_META_MAP.basics[rawBasics] ? rawBasics : "equip");
      vlabState.basicsSub = targetBasics;
      const bHead = document.getElementById("basicsSidebarHeading");
      if (bHead && VLAB_META_MAP.basics[targetBasics]) {
        bHead.textContent = VLAB_META_MAP.basics[targetBasics].full.replace("Basics — ", "");
      }  
    } else if (labId === "beer") {
      const targetSpec = subId || vlabState.specSub || "uvvis";
      vlabState.specSub = targetSpec;
      ["uvvis", "ftir_raman"].forEach(function(id) {
        const p = document.getElementById("specPanel-" + id);
        if (p) p.style.display = id === targetSpec ? "block" : "none";
      });
    } else if (labId === "chrom") {
      const targetChrom = subId || vlabState.chromSub || "tlc_hplc";
      vlabState.chromSub = targetChrom;
      ["tlc_hplc", "gc", "sec", "affinity"].forEach(function(id) {
        const p = document.getElementById("chromPanel-" + id);
        if (p) p.style.display = id === targetChrom ? "block" : "none";
      });
      if (targetChrom === "tlc_hplc") setChromMoreExpanded(false);
    } else if (labId === "biomolecules") {
      const targetBio = subId || vlabState.bioSub || "carbs";
      vlabState.bioSub = targetBio;
      ["carbs", "lipids", "enzymes", "nucleic", "bioenergetics"].forEach(function(id) {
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
      ["watershed", "ocean", "leaching", "smog", "ecotox"].forEach(function(id) {
        const p = document.getElementById("envPanel-" + id);
        if (p) p.style.display = id === targetEnv ? "block" : "none";
      });
      const envHead = document.getElementById("envSidebarHeading");
      if (envHead && VLAB_META_MAP.envchem[targetEnv]) {
        envHead.textContent = VLAB_META_MAP.envchem[targetEnv].full;
      }
    } else if (labId === "emerging") {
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

    const activeSub = labId === "titration"
      ? vlabState.titSub
      : (labId === "basics"
        ? vlabState.basicsSub
        : (labId === "beer"
          ? vlabState.specSub
        : (labId === "chrom"
          ? vlabState.chromSub
          : (labId === "biomolecules"
            ? vlabState.bioSub
            : (labId === "envchem" ? vlabState.envSub : (labId === "emerging" ? vlabState.emSub : null))))));

    const meta = activeSub ? (VLAB_META_MAP[labId] && VLAB_META_MAP[labId][activeSub]) : VLAB_META_MAP[labId];
    const activeHub = meta ? meta.hub : "analytical";

    syncVlabHubLabels();
    const titleEl = document.getElementById("vlabPlotTitle");
    if (titleEl && meta) titleEl.textContent = meta.full || meta.short;

    document.querySelectorAll("#vlabTabs .subtab-dropdown-item").forEach(function(item) {
      const matchLab = item.dataset.vlab === labId;
      const matchSub = !item.dataset.vlabSub || item.dataset.vlabSub === activeSub;
      item.classList.toggle("active", matchLab && matchSub);
    });
    document.querySelectorAll("#vlabTabs .subtab-flyout-trigger").forEach(function(trig) {
      const grp = trig.closest(".subtab-flyout-group");
      trig.classList.toggle("has-active", Boolean(grp && grp.querySelector(".subtab-dropdown-item.active")));
    });

    ["basics", "titration", "beer", "biomolecules", "soil", "envchem", "chrom", "kinetics", "cft", "electrochem", "phase", "speciation", "emerging"].forEach(function(id) {
      const ctrl = document.getElementById("vlabControls-" + id);
      if (ctrl) ctrl.style.display = id === labId ? "block" : "none";
    });

    syncVlabToolbarMode();
    vlabState.hoverPt = null;
    vlabState.hoverSolver = null;
    vlabState.clickSolver = null;
    vlabState.ghost = null;
    vlabState.ghostCandidate = null;
    vlabState._titCache = null;
    syncVlabPinBtn();
    setLabDynamicEq("");
    setLabChallenge("", "", null);

    const burBox = document.getElementById("buretteVisualBox");
    if (burBox) {
      const showStage = labId === "titration" || (labId === "beer" && vlabState.specSub === "uvvis") || labId === "speciation";
      burBox.style.display = showStage ? "flex" : "none";
      const bSvg = document.getElementById("buretteSvg");
      if (bSvg && labId !== "titration") bSvg.dataset.built = "";
    }
    const labCanvasEl = document.getElementById("labCanvas");
    const basicsStageEl = document.getElementById("basicsStage");
    if (labCanvasEl) labCanvasEl.style.display = labId === "basics" ? "none" : "block";
    if (basicsStageEl) basicsStageEl.style.display = labId === "basics" ? "flex" : "none";
    const basicsStripEl = document.getElementById("basicsMasteryStrip");
    if (basicsStripEl) basicsStripEl.style.display = labId === "basics" ? "flex" : "none";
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
    syncVlabMobileShell();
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

  function getBuretteRefillReading(vb) {
    const safe = Math.max(0, vb);
    if (safe <= 50) return { reading: safe, refillIdx: 1 };
    const idx = Math.floor((safe - 1e-6) / 50) + 1;
    const rem = safe - (idx - 1) * 50;
    return { reading: rem, refillIdx: idx };
  }

  function renderBuretteMeniscusLoupe(vb, opts) {
    const o = opts || vlabState.lastBuretteOpts || {};
    const titFill = o.titrantColor || "rgba(56, 189, 248, 0.52)";
    const titStroke = o.titrantStroke || "rgba(14, 165, 233, 0.92)";
    const svg = document.getElementById("buretteMagSvg");
    const readout = document.getElementById("buretteMagReadout");
    if (!svg) return;

    const rf = getBuretteRefillReading(vb);
    if (readout) {
      readout.textContent = rf.refillIdx > 1
        ? (vb.toFixed(1) + " mL (B" + rf.refillIdx + ": " + rf.reading.toFixed(1) + ")")
        : (Math.max(0, vb).toFixed(2) + " mL");
    }

    const clamped = rf.reading;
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
    parts.push('<path d="M44,' + (centerY - 4) + " Q61," + (centerY + 4) + " 78," + (centerY - 4) + ' L78,116 L44,116 Z" fill="' + titFill + '"/>');
    parts.push('<path d="M44,' + (centerY - 4) + " Q61," + (centerY + 4) + " 78," + (centerY - 4) + '" fill="none" stroke="' + titStroke + '" stroke-width="1.6"/>');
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

  function buildStaticBuretteSvg(svg, strokeCol) {
    const scaleTop = 22, scaleH = 128;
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
    const buretteBodyPath = "M41,7 L43,14 L43,160 C43,166 47,168 47,172 L47,181 L48.8,199 L51.2,199 L53,181 L53,172 C53,168 57,166 57,160 L57,14 L59,7";
    const flaskTicks =
      '<line x1="25" y1="260" x2="31" y2="260" stroke="' + strokeCol + '" stroke-width="1" opacity="0.72"/>' +
      '<line x1="29" y1="250" x2="37.5" y2="250" stroke="' + strokeCol + '" stroke-width="1.15" opacity="0.82"/>' +
      '<line x1="33.5" y1="240" x2="39.5" y2="240" stroke="' + strokeCol + '" stroke-width="1" opacity="0.72"/>' +
      '<line x1="38" y1="230" x2="45.5" y2="230" stroke="' + strokeCol + '" stroke-width="1.15" opacity="0.82"/>';

    svg.innerHTML =
      '<defs><clipPath id="burTubeClip"><path d="' + buretteBodyPath + ' Z"/></clipPath></defs>' +
      '<g clip-path="url(#burTubeClip)"><path id="burLiqPath" d=""/></g>' +
      '<path id="burMeniscusPath" d="" fill="none" stroke-width="1.3"/>' +
      '<path d="M41,7 Q50,9.5 59,7" fill="none" stroke="' + strokeCol + '" stroke-width="1.6"/>' +
      '<path d="' + buretteBodyPath + '" fill="none" stroke="' + strokeCol + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<line x1="54.5" y1="16" x2="54.5" y2="156" stroke="#ffffff" stroke-width="1.5" opacity="0.30" stroke-linecap="round"/>' +
      ticksSvg +
      '<text id="burRefillBadge" x="62" y="18" font-size="7.5" font-weight="800" font-family="JetBrains Mono, monospace" fill="#d97706" style="display:none;"></text>' +
      '<rect x="42" y="172" width="16" height="8" rx="2.5" fill="' + (ptState.darkMode ? "rgba(30,41,59,0.7)" : "rgba(241,245,249,0.85)") + '" stroke="' + strokeCol + '" stroke-width="1.3"/>' +
      '<g id="buretteStopcockHit" style="cursor:pointer;">' +
        '<rect x="16" y="152" width="68" height="44" fill="transparent"/>' +
        '<rect id="burStopcockHandle" x="37" y="173" width="26" height="6" rx="2.2" fill="#7b1113"/>' +
        '<circle cx="50" cy="176" r="2.4" fill="#ffffff" opacity="0.88"/>' +
        '<text id="burStopcockText" x="67" y="178.5" font-size="7.5" font-weight="800" fill="#7b1113">OFF</text>' +
      "</g>" +
      '<g id="burDropsGroup" style="display:none;">' +
        '<path id="burDrop0" d="M50,-4 Q53,1 50,3.5 Q47,1 50,-4 Z" fill="#38bdf8"/>' +
        '<path id="burDrop1" d="M50,-4 Q53,1 50,3.5 Q47,1 50,-4 Z" fill="#38bdf8"/>' +
        '<ellipse id="burRipple" cx="50" cy="246" rx="4" ry="1" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="1.3"/>' +
      "</g>" +
      '<path d="M40,204 Q50,206.5 60,204" fill="none" stroke="' + strokeCol + '" stroke-width="1.6"/>' +
      '<path d="M42,205 L42,219 L22,264 Q19,272 29,272 L71,272 Q81,272 78,264 L58,219 L58,205" fill="none" stroke="' + strokeCol + '" stroke-width="1.9" stroke-linejoin="round"/>' +
      '<path id="burFlaskFill" d="M30,246 L70,246 L77,264 Q79,270 70,270 L30,270 Q21,270 23,264 Z" fill="rgba(226,232,240,0.45)"/>' +
      '<g id="burPrecipGroup"></g>' +
      flaskTicks +
      '<line x1="36" y1="228" x2="29" y2="258" stroke="#ffffff" stroke-width="2" opacity="0.28" stroke-linecap="round"/>';

    svg.dataset.built = "titration";
    svg.dataset.theme = ptState.darkMode ? "dark" : "light";
    svg.dataset.precipKey = "";
  }

  function renderBuretteGraphic(vb, ph, indicatorOrOpts, isDripping) {
    const isOpts = indicatorOrOpts && typeof indicatorOrOpts === "object";
    const opts = isOpts ? indicatorOrOpts : {};
    vlabState.lastBuretteOpts = isOpts ? opts : null;

    const svg = document.getElementById("buretteSvg");
    const phLabel = document.getElementById("buretteFlaskPh");
    const visTitle = document.getElementById("labVisualTitle");
    if (!svg) return;

    const nextReadout = opts.readoutText || ("pH " + ph.toFixed(2));
    if (phLabel && phLabel.textContent !== nextReadout) phLabel.textContent = nextReadout;
    if (visTitle) visTitle.classList.add("burette-title-left");

    const themeKey = ptState.darkMode ? "dark" : "light";
    if (svg.dataset.built !== "titration" || svg.dataset.theme !== themeKey) {
      buildStaticBuretteSvg(svg, ptState.darkMode ? "#cbd5e1" : "#334155");
    }

    const rf = getBuretteRefillReading(vb);
    const scaleTop = 22, scaleH = 128;
    const liqY = scaleTop + (rf.reading / 50) * scaleH;
    const titFill = opts.titrantColor || "rgba(56, 189, 248, 0.50)";
    const titStroke = opts.titrantStroke || "rgba(14, 165, 233, 0.92)";
    const dropColor = opts.dropColor || "#38bdf8";
    const flaskColor = opts.flaskColor || getIndicatorHexColor(indicatorOrOpts, ph);

    // Update meniscus & liquid column attributes only (no innerHTML rebuild)
    const liqEl = svg.querySelector("#burLiqPath");
    if (liqEl) {
      liqEl.setAttribute("d", "M43," + (liqY - 1.5).toFixed(1) + " Q50," + (liqY + 2.2).toFixed(1) + " 57," + (liqY - 1.5).toFixed(1) + " L57,200 L43,200 Z");
      liqEl.setAttribute("fill", titFill);
    }
    const menEl = svg.querySelector("#burMeniscusPath");
    if (menEl) {
      menEl.setAttribute("d", "M43.5," + (liqY - 1.5).toFixed(1) + " Q50," + (liqY + 2.2).toFixed(1) + " 56.5," + (liqY - 1.5).toFixed(1));
      menEl.setAttribute("stroke", titStroke);
    }

    // Refill badge when volume exceeds single 50 mL Class A burette
    const refillEl = svg.querySelector("#burRefillBadge");
    if (refillEl) {
      if (rf.refillIdx > 1) {
        refillEl.style.display = "";
        refillEl.textContent = "B" + rf.refillIdx + "↻";
      } else {
        refillEl.style.display = "none";
      }
    }

    // Stopcock state
    const scCol = isDripping ? "#16a34a" : "#7b1113";
    const scHandle = svg.querySelector("#burStopcockHandle");
    if (scHandle) {
      if (isDripping) {
        scHandle.setAttribute("x", "47"); scHandle.setAttribute("y", "168.5");
        scHandle.setAttribute("width", "6"); scHandle.setAttribute("height", "15");
      } else {
        scHandle.setAttribute("x", "37"); scHandle.setAttribute("y", "173");
        scHandle.setAttribute("width", "26"); scHandle.setAttribute("height", "6");
      }
      scHandle.setAttribute("fill", scCol);
    }
    const scTxt = svg.querySelector("#burStopcockText");
    if (scTxt) {
      scTxt.setAttribute("fill", scCol);
      scTxt.textContent = isDripping ? "ON" : "OFF";
    }

    // Falling drops & ripple
    const dropsGrp = svg.querySelector("#burDropsGroup");
    if (dropsGrp) {
      if (isDripping) {
        const dp = vlabState.dripPhase || 0;
        dropsGrp.style.display = "";
        const d0 = svg.querySelector("#burDrop0");
        const d1 = svg.querySelector("#burDrop1");
        const rip = svg.querySelector("#burRipple");
        if (d0) {
          d0.setAttribute("transform", "translate(0," + (202 + dp * 42).toFixed(1) + ")");
          d0.setAttribute("fill", dropColor);
        }
        if (d1) {
          d1.setAttribute("transform", "translate(0," + (202 + ((dp + 0.5) % 1) * 42).toFixed(1) + ")");
          d1.setAttribute("fill", dropColor);
        }
        if (rip) {
          const rAmp = 4 + dp * 14;
          rip.setAttribute("rx", rAmp.toFixed(1));
          rip.setAttribute("ry", (rAmp * 0.22).toFixed(1));
          rip.setAttribute("stroke", "rgba(255,255,255," + Math.max(0, 1 - dp).toFixed(2) + ")");
        }
      } else {
        dropsGrp.style.display = "none";
      }
    }

    // Flask liquid tint
    const flaskEl = svg.querySelector("#burFlaskFill");
    if (flaskEl && flaskEl.getAttribute("fill") !== flaskColor) {
      flaskEl.setAttribute("fill", flaskColor);
    }

    // Precipitate particles (only rebuild when bucket count or color changes)
    const pGrp = svg.querySelector("#burPrecipGroup");
    if (pGrp) {
      const pLevel = Math.max(0, Math.min(1, opts.precipLevel || 0));
      const pCol = opts.precipColor || "rgba(248, 250, 252, 0.88)";
      const nDots = pLevel > 0.02 ? Math.max(3, Math.round(pLevel * 18)) : 0;
      const pKey = nDots + "|" + pCol;
      if (svg.dataset.precipKey !== pKey) {
        svg.dataset.precipKey = pKey;
        let out = "";
        for (let i = 0; i < nDots; i++) {
          const px = 28 + ((i * 19.7) % 44);
          const py = 267.5 - ((i * 7.3) % (3 + pLevel * 7));
          out += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="1.5" fill="' + pCol + '"/>';
        }
        pGrp.innerHTML = out;
      }
    }

    const magPop = document.getElementById("buretteMagPopover");
    if (magPop && magPop.classList.contains("open")) {
      renderBuretteMeniscusLoupe(vb, opts);
    }
  }

  function renderActiveVLab() {
    if (vlabState.active === "basics") {
      if (typeof renderBasicsLab === "function") renderBasicsLab();
      return;
    }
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

  function syncVlabCanvasLayoutClass() {
    const box = document.querySelector("#view-labs .lab-canvas-box");
    if (!box) return;
    if (box.classList.contains("vlab-expanded")) return;
    const act = vlabState.active;
    let needsTall = false;
    if (act === "electrochem") {
      needsTall = true;
    } else if (act === "emerging") {
      needsTall = true;
    } else if (act === "biomolecules") {
      needsTall = (vlabState.mode === "viz" && (vlabState.bioSub === "carbs" || vlabState.bioSub === "nucleic" || vlabState.bioSub === "bioenergetics")) ||
                  (vlabState.mode !== "viz" && vlabState.bioSub === "enzymes");
    } else if (act === "chrom") {
      needsTall = vlabState.chromSub === "tlc_hplc" || vlabState.chromSub === "sec" ||
                  (vlabState.mode === "viz" && vlabState.chromSub === "affinity");
    } else if (act === "beer" && vlabState.specSub === "ftir_raman") {
      needsTall = (document.getElementById("vrDisplayMode")?.value || "dual") === "dual";
    } else if (act === "envchem" && vlabState.mode === "viz") {
      needsTall = (vlabState.envSub === "watershed" && (document.getElementById("envWsMode")?.value || "dosag") === "metal") ||
                  vlabState.envSub === "ecotox";
    }
    const wasTall = box.classList.contains("lab-canvas-box--tall");
    if (wasTall !== needsTall) {
      box.classList.toggle("lab-canvas-box--tall", needsTall);
      resizeLabCanvas();
    }
  }

  function setVlabExpanded(open) {
    const box = document.querySelector("#view-labs .lab-canvas-box");
    const backdrop = document.getElementById("vlabExpandBackdrop");
    const btn = document.getElementById("vlabExpandBtn");
    if (!box) return;

    const expand = Boolean(open);
    box.classList.toggle("vlab-expanded", expand);
    if (backdrop) backdrop.classList.toggle("open", expand);
    document.body.classList.toggle("vlab-expanded-open", expand);
    if (btn) btn.setAttribute("aria-pressed", String(expand));

    if (expand) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const w = Math.max(300, Math.min(Math.round(vw * 0.90), 1040));
      const h = Math.max(260, Math.min(Math.round(vh * 0.80), 680));
      box.style.width = w + "px";
      box.style.height = h + "px";
      box.style.left = Math.round((vw - w) / 2) + "px";
      box.style.top = Math.round((vh - h) / 2) + "px";
    } else {
      box.style.width = "";
      box.style.height = "";
      box.style.left = "";
      box.style.top = "";
      syncVlabCanvasLayoutClass();
    }
    resizeLabCanvas();
    renderActiveVLab();
  }

  function drawLabTopLegend(ctx, x, y, maxW, items, fontStr) {
    if (!items || !items.length) return 0;
    ctx.save();
    ctx.font = fontStr || "600 9.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    let cx = x, cy = y, lines = 1;
    items.forEach(function(it, idx) {
      if (!it || !it.text) return;
      const w = ctx.measureText(it.text).width;
      if (idx > 0 && cx + w > x + maxW) {
        cx = x;
        cy += 11;
        lines += 1;
      }
      ctx.fillStyle = it.color;
      ctx.fillText(it.text, cx, cy);
      cx += w + 10;
    });
    ctx.restore();
    return lines;
  }

  function drawLabAxesTitles(ctx, W, H, padL, padR, padT, padB, xTitle, yTitle, textColor) {
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    ctx.save();
    ctx.fillStyle = textColor;
    ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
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
    return labId === "biomolecules" || labId === "soil" || labId === "envchem" || (labId === "chrom" && (vlabState.chromSub === "sec" || vlabState.chromSub === "affinity"));
  }

  function isVLabAnimating() {
    return Boolean(vlabState.animPlaying && (vlabState.active === "emerging" || (hasVLabViz(vlabState.active) && vlabState.mode === "viz")));
  }

  function syncVlabToolbarMode() {
    const supportsViz = hasVLabViz(vlabState.active);
    const isBasics = vlabState.active === "basics";
    const isVizView = isBasics || vlabState.active === "emerging" || (supportsViz && vlabState.mode === "viz");
    const tb = document.querySelector("#view-labs .lab-graph-toolbar");
    if (tb) tb.classList.toggle("lab-graph-toolbar--inline", isBasics);

    const modeGrp = document.getElementById("vlabModeToggleGroup");
    if (modeGrp) {
      modeGrp.style.display = supportsViz ? "inline-flex" : "none";
      const modeBtn = document.getElementById("vlabModeToggleBtn");
      if (modeBtn) {
        const isViz = vlabState.mode === "viz";
        modeBtn.textContent = isViz ? "Graph" : "Visualize";
        modeBtn.title = isViz ? "Switch to Quantitative Graph" : "Switch to Interactive Visualization";
        modeBtn.setAttribute("aria-pressed", String(isViz));
      }
    }

    const vizPlayWrap = document.getElementById("vlabVizPlayWrap");
    if (vizPlayWrap) vizPlayWrap.style.display = (supportsViz && vlabState.mode === "viz") ? "inline-flex" : "none";

    const zoomGrp = document.getElementById("vlabZoomResetBtn")?.closest(".org-tool-group");
    if (zoomGrp) zoomGrp.classList.toggle("lab-zoom-hide-viz", isVizView);

    const pinGroup = document.getElementById("vlabPinBtn")?.closest(".org-tool-group");
    if (pinGroup) pinGroup.style.display = isVizView ? "none" : "";
    const expWrapEl = document.getElementById("vlabExportWrap");
    if (expWrapEl) expWrapEl.style.display = isBasics ? "none" : "";

    const isCompChem = vlabState.active === "emerging" && vlabState.emSub === "compchem";
    const fmtMeta = {
      png:      { short: "PNG",   tip: "Download PNG (Plot)" },
      csv:      { short: "CSV",   tip: "Download CSV (Data)" },
      xyz:      { short: "XYZ",   tip: "Download XYZ (3D Coords)" },
      xyz_traj: { short: "Traj.", tip: "Download XYZ (Trajectory)" }
    };
    const expMenu = document.getElementById("vlabExportMenu");
    if ((vlabState.exportFormat === "csv" && isVizView) || ((vlabState.exportFormat === "xyz" || vlabState.exportFormat === "xyz_traj") && !isCompChem)) {
      vlabState.exportFormat = "png";
    }
    if (expMenu) {
      expMenu.querySelectorAll("[data-vlab-export]").forEach(function(item) {
        const val = item.dataset.vlabExport;
        const visible = val === "png" || (val === "csv" && !isVizView) || ((val === "xyz" || val === "xyz_traj") && isCompChem);
        item.style.display = visible ? "" : "none";
        item.classList.toggle("active", val === vlabState.exportFormat);
      });
    }
    const metaFmt = fmtMeta[vlabState.exportFormat] || fmtMeta.png;
    const expLbl = document.getElementById("vlabExportLabel");
    const expBtn = document.getElementById("vlabExportBtn");
    if (expLbl) expLbl.textContent = metaFmt.short;
    if (expBtn) expBtn.title = metaFmt.tip;
  }

  function syncVlabEqExpandUi() {
    const extraEl = document.getElementById("vlabEqExtra");
    const moreBtn = document.getElementById("vlabEqMoreBtn");
    const hasExtra = Boolean(extraEl && extraEl.textContent.trim());
    if (moreBtn) {
      moreBtn.style.display = hasExtra ? "inline-flex" : "none";
      moreBtn.innerHTML = vlabState.eqExpanded ? UI_ICONS.chevronUp : UI_ICONS.chevronDown;
      const tip = vlabState.eqExpanded ? "Show less" : "Show more details";
      moreBtn.title = tip;
      moreBtn.setAttribute("aria-label", tip);
      moreBtn.setAttribute("aria-expanded", String(Boolean(vlabState.eqExpanded)));
    }
    if (extraEl) extraEl.style.display = (hasExtra && vlabState.eqExpanded) ? "block" : "none";
  }

  function setLabDynamicEq(htmlStr) {
    const btn = document.getElementById("vlabEqBtn");
    const pop = document.getElementById("vlabEqPopover");
    const priEl = document.getElementById("vlabEqPrimary");
    const extEl = document.getElementById("vlabEqExtra");
    if (!btn || !pop || !priEl || !extEl) return;

    const eqEnabled = typeof photonSettings !== "undefined" && Boolean(photonSettings.showEqPill);
    if (!htmlStr || !eqEnabled) {
      btn.classList.remove("visible", "open");
      btn.setAttribute("aria-expanded", "false");
      pop.classList.remove("open");
      priEl.innerHTML = "";
      extEl.innerHTML = "";
      vlabState._lastTitEqHtml = "";
      return;
    }

    if (vlabState.active === "titration" && vlabState._lastTitEqHtml === htmlStr && btn.classList.contains("visible")) {
      return;
    }
    if (vlabState.active === "titration") vlabState._lastTitEqHtml = htmlStr;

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
      vlabState._lastTitChKey = "";
      return;
    }
    const chKey = promptHtml + "|" + (btnLabel || "");
    if (vlabState.active === "titration" && vlabState._lastTitChKey === chKey && det.style.display === "block") {
      return;
    }
    if (vlabState.active === "titration") vlabState._lastTitChKey = chKey;
    det.style.display = "block";
    if (txt) txt.innerHTML = promptHtml;
    if (btn) {
      btn.style.display = btnLabel && onAction ? "inline-flex" : "none";
      btn.textContent = (btnLabel && onAction) ? btnLabel : "";
      btn.title = btnLabel || "";
      btn.setAttribute("aria-label", btnLabel || "Load challenge");
    }
  }

  function drawLabSecondaryYAxis(ctx, W, H, padL, padR, padT, padB, minY2, maxY2, title2, col, ticks) {
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const xRight = padL + plotW;
    const nTicks = ticks || 4;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "left";
    for (let i = 0; i <= nTicks; i++) {
      const v = minY2 + ((maxY2 - minY2) / nTicks) * i;
      const y = padT + plotH - (i / nTicks) * plotH;
      ctx.beginPath(); ctx.moveTo(xRight, y); ctx.lineTo(xRight + 4, y); ctx.stroke();
      ctx.fillText(Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1), xRight + 6, y + 3.5);
    }
    if (title2) {
      ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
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

    ctx.fillStyle = ptState.darkMode ? "rgba(24, 27, 34, 0.95)" : "rgba(255, 255, 255, 0.97)";
    ctx.strokeStyle = ptState.darkMode ? "#2a303d" : "#e2dfd7";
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
    svg.dataset.built = "cuvette";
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
    svg.dataset.built = "funnel";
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
