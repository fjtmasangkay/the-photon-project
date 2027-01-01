"use strict";

  /* =====================================================================
     7. INITIALIZATION
  ===================================================================== */
  const PHOTON_SETTINGS_KEY = "photon_settings_v1";
  const DEFAULT_PHOTON_SETTINGS = {
    numFormat: "auto",
    rrlStyle: "apa7",
    touchLock: "auto",
    textScale: "md",
    showRecent: false,
    showNews: false,
    showEqPill: false
  };
  let photonSettings = Object.assign({}, DEFAULT_PHOTON_SETTINGS);

  function loadPhotonSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(PHOTON_SETTINGS_KEY) || "null");
      if (saved && typeof saved === "object") {
        photonSettings = Object.assign({}, DEFAULT_PHOTON_SETTINGS, saved);
      }
    } catch (e) {}
  }

  function savePhotonSettings() {
    try {
      localStorage.setItem(PHOTON_SETTINGS_KEY, JSON.stringify(photonSettings));
    } catch (e) {}
  }

  function applyPhotonSettings() {
    if (photonSettings.textScale === "sm" || photonSettings.textScale === "lg") {
      document.documentElement.dataset.scale = photonSettings.textScale;
    } else {
      delete document.documentElement.dataset.scale;
    }
    const rLbl = document.getElementById("recentToolsLabel");
    const rStrip = document.getElementById("recentToolsStrip");
    if (rLbl) rLbl.style.display = photonSettings.showRecent ? "" : "none";
    if (rStrip) rStrip.style.display = photonSettings.showRecent ? "" : "none";

    const news = document.querySelector(".news-panel");
    if (news) news.style.display = photonSettings.showNews ? "" : "none";
    const cbRecent = document.getElementById("setShowRecent");
    const cbNews = document.getElementById("setShowNews");
    if (cbRecent) cbRecent.checked = Boolean(photonSettings.showRecent);
    if (cbNews) cbNews.checked = Boolean(photonSettings.showNews);
    const cbEq = document.getElementById("setShowEqPill");
    if (cbEq) cbEq.checked = Boolean(photonSettings.showEqPill);
    if (!photonSettings.showEqPill) {
      const eqBtn = document.getElementById("vlabEqBtn");
      const eqPop = document.getElementById("vlabEqPopover");
      if (eqBtn) {
        eqBtn.classList.remove("visible", "open");
        eqBtn.setAttribute("aria-expanded", "false");
      }
      if (eqPop) eqPop.classList.remove("open");
    } else if (typeof renderActiveVLab === "function" && document.getElementById("view-labs")?.classList.contains("active")) {
      vlabState.lastDomSyncMs = 0;
      renderActiveVLab();
    }

    const rrlSel = document.getElementById("rrlCiteStyle");
    if (rrlSel && photonSettings.rrlStyle && rrlSel.value !== photonSettings.rrlStyle) {
      rrlSel.value = photonSettings.rrlStyle;
      rrlSel.dispatchEvent(new Event("change"));
    }
  }

  function setupSettingsMenu() {
    const btn = document.getElementById("settingsBtn");
    const wrap = document.getElementById("settingsWrap");
    const pop = document.getElementById("settingsPopover");
    const closeBtn = document.getElementById("settingsCloseBtn");
    const statusEl = document.getElementById("setDataStatus");
    const scOverlay = document.getElementById("shortcutsModalOverlay");
    if (!btn || !pop) return;

    btn.innerHTML = UI_ICONS.settings;
    if (closeBtn) closeBtn.innerHTML = UI_ICONS.close;
    const expBtn = document.getElementById("setExportBtn");
    const impBtn = document.getElementById("setImportBtn");
    const scBtn = document.getElementById("setShortcutsBtn");
    const fbBtn = document.getElementById("setFeedbackBtn");
    if (expBtn) expBtn.innerHTML = UI_ICONS.download + " Backup";
    if (impBtn) impBtn.innerHTML = UI_ICONS.upload + " Restore";
    if (scBtn) scBtn.innerHTML = UI_ICONS.keyboard + " Keys";
    if (fbBtn) fbBtn.innerHTML = UI_ICONS.message + " Feedback";
    const resetAllBtn = document.getElementById("setResetAllBtn");
    if (resetAllBtn) resetAllBtn.innerHTML = UI_ICONS.alertTriangle + " Reset All";
    const clearTargetBtn = document.getElementById("setClearTargetBtn");
    if (clearTargetBtn) clearTargetBtn.innerHTML = UI_ICONS.trash + " Clear Selected";

    let statusTimer = null;
    function flashStatus(msg) {
      if (!statusEl) return;
      statusEl.textContent = msg;
      if (statusTimer) clearTimeout(statusTimer);
      statusTimer = setTimeout(function() { statusEl.textContent = ""; }, 1800);
    }

    function readCount(key) {
      try {
        const arr = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(arr) ? arr.length : 0;
      } catch (e) { return 0; }
    }

    function syncSettingsUi() {
      document.getElementById("setNumFormat").value = photonSettings.numFormat;
      document.getElementById("setRrlStyle").value = photonSettings.rrlStyle;
      document.getElementById("setTouchLock").value = photonSettings.touchLock;
      document.getElementById("setTextScale").value = photonSettings.textScale;
      document.getElementById("setShowRecent").checked = Boolean(photonSettings.showRecent);
      document.getElementById("setShowNews").checked = Boolean(photonSettings.showNews);
      document.getElementById("setShowEqPill").checked = Boolean(photonSettings.showEqPill);

      const clearSel = document.getElementById("setClearTarget");
      if (clearSel) {
        const optHist = clearSel.querySelector('option[value="history"]');
        const optRrl = clearSel.querySelector('option[value="rrl"]');
        const optRecent = clearSel.querySelector('option[value="recent"]');
        if (optHist) optHist.textContent = "History (" + readCount("photon_calc_history_v1") + ")";
        if (optRrl) optRrl.textContent = "RRL (" + readCount("labassist_rrl_saved_v1") + ")";
        if (optRecent) optRecent.textContent = "Recent (" + readCount("photon_recent_tools_v2") + ")";
      }
    }

    function closePopover() {
      pop.classList.remove("open");
      btn.setAttribute("aria-expanded", "false");
      document.body.classList.remove("settings-open");
    }

    btn.addEventListener("click", function(e) {
      e.stopPropagation();
      const willOpen = !pop.classList.contains("open");
      pop.classList.toggle("open", willOpen);
      btn.setAttribute("aria-expanded", String(willOpen));
      document.body.classList.toggle("settings-open", willOpen);
      if (willOpen) syncSettingsUi();
    });
    if (closeBtn) closeBtn.addEventListener("click", closePopover);
    document.addEventListener("click", function(e) {
      if (wrap && !wrap.contains(e.target)) closePopover();
    });
    document.addEventListener("keydown", function(e) {
      if (e.key === "Escape") {
        closePopover();
        if (scOverlay) scOverlay.classList.remove("open");
      }
    });

    onEl("setNumFormat", "change", function(e) { photonSettings.numFormat = e.target.value; savePhotonSettings(); flashStatus("Saved"); });
    onEl("setRrlStyle", "change", function(e) { photonSettings.rrlStyle = e.target.value; savePhotonSettings(); applyPhotonSettings(); flashStatus("Saved"); });
    onEl("setTouchLock", "change", function(e) {
      photonSettings.touchLock = e.target.value;
      savePhotonSettings();
      if (e.target.value === "locked" || e.target.value === "unlocked") {
        molState.canvasLocked = e.target.value === "locked";
        const lBtn = document.getElementById("molLockBtn");
        if (lBtn) {
          lBtn.setAttribute("aria-pressed", String(molState.canvasLocked));
          lBtn.innerHTML = (molState.canvasLocked ? UI_ICONS.lock : UI_ICONS.unlock) + " " + (molState.canvasLocked ? "Locked" : "Unlock");
          lBtn.classList.toggle("active", molState.canvasLocked);
        }
      }
      flashStatus("Saved");
    });
    onEl("setTextScale", "change", function(e) { photonSettings.textScale = e.target.value; savePhotonSettings(); applyPhotonSettings(); flashStatus("Saved"); });
    onEl("setShowRecent", "change", function(e) { photonSettings.showRecent = Boolean(e.target.checked); savePhotonSettings(); applyPhotonSettings(); });
    onEl("setShowNews", "change", function(e) { photonSettings.showNews = Boolean(e.target.checked); savePhotonSettings(); applyPhotonSettings(); });
    onEl("setShowEqPill", "change", function(e) { photonSettings.showEqPill = Boolean(e.target.checked); savePhotonSettings(); applyPhotonSettings(); });

    onEl("setExportBtn", "click", function() {
      const backup = {
        format: "photon-backup-v1",
        exportedAt: new Date().toISOString(),
        settings: photonSettings,
        theme: localStorage.getItem("photon_theme_v1") || "light",
        ptPrefs: JSON.parse(localStorage.getItem("photon_pt_prefs_v1") || "null"),
        calcHistory: JSON.parse(localStorage.getItem("photon_calc_history_v1") || "[]"),
        rrlSaved: JSON.parse(localStorage.getItem("labassist_rrl_saved_v1") || "[]"),
        recentTools: JSON.parse(localStorage.getItem("photon_recent_tools_v2") || "null"),
        basicsProgress: JSON.parse(localStorage.getItem("photon_basics_progress_v2") || "null")
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "photon-backup.json"; a.click();
      URL.revokeObjectURL(url);
      flashStatus("Exported");
    });

    const impFile = document.getElementById("setImportFile");
    if (impBtn && impFile) {
      impBtn.addEventListener("click", function() { impFile.click(); });
      impFile.addEventListener("change", function(e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function() {
          try {
            const obj = JSON.parse(String(reader.result || ""));
            if (!obj || obj.format !== "photon-backup-v1") { flashStatus("Invalid file"); return; }
            if (obj.settings) { photonSettings = Object.assign({}, DEFAULT_PHOTON_SETTINGS, obj.settings); savePhotonSettings(); applyPhotonSettings(); }
            if (obj.theme === "dark" || obj.theme === "light") {
              localStorage.setItem("photon_theme_v1", obj.theme);
              ptState.darkMode = obj.theme === "dark";
              document.documentElement.setAttribute("data-theme", obj.theme);
              const ti = document.getElementById("themeIcon"), tl = document.getElementById("themeLabel");
              if (ti) ti.innerHTML = ptState.darkMode ? UI_ICONS.sun : UI_ICONS.moon;
              if (tl) tl.textContent = ptState.darkMode ? "Light" : "Dark";
            }
            if (obj.ptPrefs) { localStorage.setItem("photon_pt_prefs_v1", JSON.stringify(obj.ptPrefs)); loadPtPrefs(); applyPtPrefsToDom(); }
            renderLegend();
            renderGrid();
            drawMolecule();
            renderSpectroscopyPanel();
            renderActiveVLab();
            if (mol3dState.viewer) {
              mol3dState.viewer.setBackgroundColor(ptState.darkMode ? 0x0b1120 : 0xf8fafc, 1);
              mol3dState.viewer.render();
            }
            if (Array.isArray(obj.calcHistory)) {
              calcHistory = obj.calcHistory.slice(0, 25);
              saveCalcHistory();
              renderCalcHistory();
            }
            if (Array.isArray(obj.rrlSaved)) {
              localStorage.setItem("labassist_rrl_saved_v1", JSON.stringify(obj.rrlSaved));
              if (typeof reloadRrlFromStorage === "function") reloadRrlFromStorage();
            }
            if (Array.isArray(obj.recentTools)) localStorage.setItem("photon_recent_tools_v2", JSON.stringify(obj.recentTools));
            if (obj.basicsProgress && typeof obj.basicsProgress === "object") {
              localStorage.setItem("photon_basics_progress_v2", JSON.stringify(obj.basicsProgress));
              try { localStorage.removeItem("photon_basics_progress_v1"); } catch (e) {}
              if (typeof loadBasicsProgress === "function") loadBasicsProgress();
              if (vlabState.active === "basics" && typeof renderBasicsLab === "function") renderBasicsLab();
            }
            renderRecentTools();
            syncSettingsUi();
            flashStatus("Restored ✓");
          } catch (err) { flashStatus("Invalid file"); }
        };
        reader.readAsText(file);
        impFile.value = "";
      });
    }

    onEl("setClearTargetBtn", "click", function() {
      const target = (document.getElementById("setClearTarget") || {}).value;
      if (target === "history") {
        const ch = document.getElementById("clearHistoryBtn");
        if (ch) ch.click();
        flashStatus("History cleared");
      } else if (target === "rrl") {
        const cr = document.getElementById("rrlClearSavedBtn");
        if (cr) cr.click();
        flashStatus("RRL cleared");
      } else if (target === "recent") {
        try { localStorage.removeItem("photon_recent_tools_v2"); } catch (e) {}
        renderRecentTools();
        flashStatus("Recent cleared");
      } else if (target === "pt") {
        const rp = document.getElementById("ptResetAllBtn");
        if (rp) rp.click();
        flashStatus("PT reset");
      } else if (target === "basics") {
        try {
          localStorage.removeItem("photon_basics_progress_v2");
          localStorage.removeItem("photon_basics_progress_v1");
        } catch (e) {}
        if (typeof loadBasicsProgress === "function") loadBasicsProgress();
        if (vlabState.active === "basics" && typeof renderBasicsLab === "function") renderBasicsLab();
        flashStatus("Basics cleared");
      }
      syncSettingsUi();
    });
    bindTwoTapConfirm("setResetAllBtn", function() {
      photonSettings = Object.assign({}, DEFAULT_PHOTON_SETTINGS);
      savePhotonSettings();
      applyPhotonSettings();
      const ch = document.getElementById("clearHistoryBtn"); if (ch) ch.click();
      const cr = document.getElementById("rrlClearSavedBtn"); if (cr) cr.click();
      const rp = document.getElementById("ptResetAllBtn"); if (rp) rp.click();
      try { localStorage.removeItem("photon_recent_tools_v2"); } catch (e) {}
      try {
        localStorage.removeItem("photon_basics_progress_v2");
        localStorage.removeItem("photon_basics_progress_v1");
      } catch (e) {}
      if (typeof loadBasicsProgress === "function") loadBasicsProgress();
      if (vlabState.active === "basics" && typeof renderBasicsLab === "function") renderBasicsLab();
      renderRecentTools();
      syncSettingsUi();
      flashStatus("All reset");
    }, "Confirm Reset?");
    
    onEl("setShortcutsBtn", "click", function() {
      closePopover();
      if (scOverlay) scOverlay.classList.add("open");
    });
    onEl("shortcutsCloseBtn", "click", function() { if (scOverlay) scOverlay.classList.remove("open"); });
    if (scOverlay) {
      scOverlay.addEventListener("click", function(e) { if (e.target === scOverlay) scOverlay.classList.remove("open"); });
    }
    onEl("setFeedbackBtn", "click", function() {
      closePopover();
      const fab = document.getElementById("feedbackFabBtn");
      if (fab) fab.click();
    });
  }
  
  function initApp() {
    try {
      if (localStorage.getItem("photon_theme_v1") === "dark") {
        ptState.darkMode = true;
        document.documentElement.setAttribute("data-theme", "dark");
        const ti = document.getElementById("themeIcon"), tl = document.getElementById("themeLabel");
        if (ti) ti.innerHTML = UI_ICONS.sun;
        if (tl) tl.textContent = "Light";
      }
    } catch (e) {}
    setupFeedbackWidget();

    document.querySelectorAll(".nav-tab-btn").forEach(function(btn) {
      btn.addEventListener("click", function() { switchView(btn.dataset.view); });
    });

    onEl("brandHomeBtn", "click", function() { switchView("home"); });
    onEl("brandHomeBtn", "keydown", function(e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        switchView("home");
      }
    });

    document.querySelectorAll("[data-nav-target]").forEach(function(card) {
      function openCard() {
        if (card.dataset.toolName) trackRecentTool(card.dataset.toolName, card.dataset.navTarget);
        switchView(card.dataset.navTarget);
      }
      card.addEventListener("click", openCard);
      card.addEventListener("keydown", function(e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openCard();
        }
      });
    });
    
    onEl("themeToggle", "click", function() {
      ptState.darkMode = !ptState.darkMode;
      document.documentElement.setAttribute("data-theme", ptState.darkMode ? "dark" : "light");
      try { localStorage.setItem("photon_theme_v1", ptState.darkMode ? "dark" : "light"); } catch (e) {}
      document.getElementById("themeIcon").innerHTML = ptState.darkMode ? UI_ICONS.sun : UI_ICONS.moon;
      document.getElementById("themeLabel").textContent = ptState.darkMode ? "Light" : "Dark";
      renderLegend();
      renderGrid();
      drawMolecule();
      renderSpectroscopyPanel();
      renderActiveVLab();
      if (mol3dState.viewer) {
        mol3dState.viewer.setBackgroundColor(ptState.darkMode ? 0x0b1120 : 0xf8fafc, 1);
        mol3dState.viewer.render();
      }
      if (lastCmpStructureSmiles || lastCmpStructureCid) {
        drawCurrentCompoundStructure();
      }
    });

    window.addEventListener("resize", function() {
      resizeMolCanvas();
      drawMolecule();
      renderSpectroscopyPanel();
      resizeLabCanvas();
      renderActiveVLab();
      if (molState.sideTab === "3d" && mol3dState.viewer) {
       mol3dState.viewer.resize();
       mol3dState.viewer.render();
      }
    });

    const SCROLL_CUE_SELECTORS = [
      ".nav-tabs",
      "#filterPills",
      "#legendContainer",
      ".pt-grid-scroll",
      "#labSubtabs",
      "#vlabTabs",
      ".tech-domain-pills",
      "#orgMobileChemRail",
      "#homeQuickChipsScroll"
    ];

    function updateScrollCueEl(el) {
      if (!el) return;
      const canScroll = el.scrollWidth > el.clientWidth + 3;
      const canLeft = canScroll && el.scrollLeft > 3;
      const canRight = canScroll && (el.scrollLeft + el.clientWidth < el.scrollWidth - 3);
      el.classList.toggle("can-scroll-left", canLeft);
      el.classList.toggle("can-scroll-right", canRight);
    }

    function refreshAllScrollCues() {
      SCROLL_CUE_SELECTORS.forEach(function(sel) {
        document.querySelectorAll(sel).forEach(function(el) {
          el.classList.add("scroll-fade-x");
          updateScrollCueEl(el);
        });
      });
    }
    window.refreshAllScrollCues = refreshAllScrollCues;

    function setupHorizontalScrollCues() {
      SCROLL_CUE_SELECTORS.forEach(function(sel) {
        document.querySelectorAll(sel).forEach(function(el) {
          el.classList.add("scroll-fade-x");
          el.addEventListener("scroll", function() { updateScrollCueEl(el); }, { passive: true });
          el.addEventListener("click", function() { setTimeout(function() { updateScrollCueEl(el); }, 40); });
          updateScrollCueEl(el);
        });
      });
      window.addEventListener("resize", function() {
        requestAnimationFrame(refreshAllScrollCues);
      });
      if ("ResizeObserver" in window) {
        const ptScroll = document.querySelector(".pt-grid-scroll");
        const ptGrid = document.getElementById("periodicGrid");
        if (ptScroll && ptGrid) {
          const ro = new ResizeObserver(function() { updateScrollCueEl(ptScroll); });
          ro.observe(ptGrid);
          ro.observe(ptScroll);
        }
        const ptLegend = document.getElementById("legendContainer");
        if (ptLegend) {
          const roLegend = new ResizeObserver(function() { updateScrollCueEl(ptLegend); });
          roLegend.observe(ptLegend);
          if ("MutationObserver" in window) {
            new MutationObserver(function() { updateScrollCueEl(ptLegend); }).observe(ptLegend, { childList: true });
          }
        }
      }
    }

    renderQuickSuggestions();
    renderRecentTools();
    renderMonthlyNews();
    setupHomeSearch();
    setupPeriodicTableEvents();
    loadPtPrefs();
    loadPhotonSettings();
    applyPhotonSettings();
    applyPtPrefsToDom();
    setupPtCustomizer();
    renderLegend();
    renderGrid();
    updateMolarCalculator();
    setupLabAssist();
    setupOrganicBuilder();
    setupVirtualLabs();
    upgradeStaticUiIcons();
    setupSettingsMenu();
    setupHorizontalScrollCues();
  }

  document.addEventListener("keydown", function(e) {
    if (document.body.classList.contains("locked")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (document.querySelector(".feedback-modal-overlay.open")) return;

    if (e.key === "?") {
      e.preventDefault();
      const sc = document.getElementById("shortcutsModalOverlay");
      if (sc) sc.classList.toggle("open");
      return;
    }

    if (e.key === "/") {
      e.preventDefault();
      const homeActive = document.getElementById("view-home")?.classList.contains("active");
      const ptActive = document.getElementById("view-periodic")?.classList.contains("active");
      const laActive = document.getElementById("view-labassist")?.classList.contains("active");
      if (homeActive) document.getElementById("homeSearchInput")?.focus();
      else if (ptActive) document.getElementById("searchInput")?.focus();
      else if (laActive) {
        const rrlActive = document.getElementById("subtab-rrl")?.classList.contains("active");
        document.getElementById(rrlActive ? "rrlQueryInput" : "cmpQueryInput")?.focus();
      }
      return;
    }

    if (document.getElementById("view-periodic")?.classList.contains("active")) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        if (typeof ptState._step2D === "function") ptState._step2D(e.key);
        return;
      }
      if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        document.getElementById("toggleCalcDrawerBtn")?.click();
        return;
      }
    }

    if (document.getElementById("view-labs")?.classList.contains("active")) {
      if (/^[1-9]$/.test(e.key)) {
        const allItems = Array.from(document.querySelectorAll("#vlabTabs .subtab-dropdown-item[data-vlab]"));
        const uniqueLabs = [];
        const seenLabs = new Set();
        allItems.forEach(function(el) {
          if (!seenLabs.has(el.dataset.vlab)) {
            seenLabs.add(el.dataset.vlab);
            uniqueLabs.push(el);
          }
        });
        const target = uniqueLabs[parseInt(e.key, 10) - 1];     
        if (target) {
          e.preventDefault();
          activateVLab(target.dataset.vlab, target.dataset.vlabSub || null);
        }
        return;
      }
      if (e.key === " " && tag !== "BUTTON") {
        const playMap = { titration: "realTitrationBtn", chrom: "runChromAnimBtn", kinetics: "runKinAnimBtn" };
        const playId = playMap[vlabState.active];
        if (playId) {
          e.preventDefault();
          document.getElementById(playId)?.click();
        }
      }
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
  } else {
    initApp();
  }
