"use strict";

function onEl(id, event, fn) {
    const el = document.getElementById(id);
    if (el) el.addEventListener(event, fn);
  }

  let photonToastTimer = null;
  function showPhotonToast(msg, isWarn) {
    const t = document.getElementById("photonToast");
    if (!t || !msg) return;
    t.textContent = msg;
    t.classList.toggle("warn", Boolean(isWarn));
    t.classList.add("visible");
    if (photonToastTimer) clearTimeout(photonToastTimer);
    photonToastTimer = setTimeout(function() { t.classList.remove("visible"); }, 2200);
  }

  function copyTextModern(text, onCopied) {
    const str = String(text || "");
    if (!str) return;
    function fallback() {
      const tmp = document.createElement("textarea");
      tmp.value = str;
      tmp.style.position = "fixed";
      tmp.style.opacity = "0";
      document.body.appendChild(tmp);
      tmp.select();
      try {
        document.execCommand("copy");
        if (onCopied) onCopied();
        showPhotonToast("Copied to clipboard");
      } catch (err) {
        showPhotonToast("Copy failed", true);
      }
      document.body.removeChild(tmp);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(function() {
        if (onCopied) onCopied();
        showPhotonToast("Copied to clipboard");
      }).catch(fallback);
    } else {
      fallback();
    }
  }

  function bindTwoTapConfirm(btnId, onConfirmed, confirmText) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    let timer = null;
    let savedHtml = "";
    btn.addEventListener("click", function(e) {
      if (e && !e.isTrusted) {
        clearTimeout(timer);
        btn.dataset.confirmArmed = "";
        btn.classList.remove("confirm-armed");
        if (savedHtml) btn.innerHTML = savedHtml;
        onConfirmed(e);
        return;
      }
      if (btn.dataset.confirmArmed === "1") {
        clearTimeout(timer);
        btn.dataset.confirmArmed = "";
        btn.classList.remove("confirm-armed");
        if (savedHtml) btn.innerHTML = savedHtml;
        onConfirmed(e);
        return;
      }
      savedHtml = btn.innerHTML;
      btn.dataset.confirmArmed = "1";
      btn.classList.add("confirm-armed");
      btn.textContent = confirmText || "Confirm?";
      timer = setTimeout(function() {
        btn.dataset.confirmArmed = "";
        btn.classList.remove("confirm-armed");
        if (savedHtml) btn.innerHTML = savedHtml;
      }, 2800);
    });
  }

  function toSubscriptStr(str) {
    const map = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉", "+": "₊", "-": "₋" };
    return String(str).replace(/[0-9+-]/g, function(ch) { return map[ch] || ch; });
  }

  function toSuperscriptStr(str) {
    const map = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻" };
    return String(str).replace(/[0-9+-]/g, function(ch) { return map[ch] || ch; });
  }

  function formatChemFormula(raw) {
    return String(raw).replace(/([A-Za-z)\]])(\d+)/g, function(_, p1, p2) {
      return p1 + toSubscriptStr(p2);
    });
  }

  function formatLabNumberHtml(value, maxDecimals, options) {
    const num = typeof value === "number" ? value : parseFloat(String(value).replace(/,/g, ""));
    if (!Number.isFinite(num)) return String(value);
    if (num === 0) return "0";

    const absNum = Math.abs(num);
    const keepDecimalBelowOne = Boolean(options && options.keepDecimalBelowOne);
    const nf = (typeof photonSettings !== "undefined" && photonSettings.numFormat) || "auto";
    const useSci = nf === "sci"
      ? true
      : (nf === "dec"
        ? (absNum >= 1e9 || absNum < 1e-6)
        : (absNum >= 10000 || (!keepDecimalBelowOne && absNum < 1)));

    if (!useSci) {
      const dec = typeof maxDecimals === "number" ? maxDecimals : 4;
      return Number(num.toFixed(dec)).toLocaleString("en-US", {
        maximumFractionDigits: dec
      });
    }

    let exp = Math.floor(Math.log10(absNum));
    let mantissa = num / Math.pow(10, exp);
    const mantissaDec = typeof maxDecimals === "number" ? maxDecimals : 6;
    let roundedMantissa = Number(mantissa.toFixed(mantissaDec));

    if (Math.abs(roundedMantissa) >= 10) {
      roundedMantissa = Number((roundedMantissa / 10).toFixed(mantissaDec));
      exp += 1;
    }

    const cleanMantissa = roundedMantissa
      .toString()
      .replace(/(\.\d*?[1-9])0+$/, "$1")
      .replace(/\.0+$/, "");

    return cleanMantissa + " &times; 10<sup>" + exp + "</sup>";
  }

  function formatLabNumberText(value, maxDecimals) {
    return formatLabNumberHtml(value, maxDecimals)
      .replace(/ &times; 10<sup>(-?\d+)<\/sup>/g, function(_, exp) {
        return " × 10" + toSuperscriptStr(exp);
      });
  }

  function formatPctHtml(value, maxDecimals) {
    return formatLabNumberHtml(value, maxDecimals, { keepDecimalBelowOne: true });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function makeUiSvg(paths, cls) {
    return '<svg class="' + (cls || "ui-icon") + '" viewBox="0 0 24 24" aria-hidden="true">' + paths + "</svg>";
  }

  const UI_ICONS = {
    search: makeUiSvg('<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>'),
    arrowUp: makeUiSvg('<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>'),
    arrowDown: makeUiSvg('<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>'),
    arrowLeft: makeUiSvg('<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>'),
    arrowRight: makeUiSvg('<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>'),
    arrowBoth: makeUiSvg('<line x1="4" y1="12" x2="20" y2="12"/><polyline points="8 8 4 12 8 16"/><polyline points="16 8 20 12 16 16"/>'),
    swap: makeUiSvg('<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>'),
    chevronDown: makeUiSvg('<polyline points="6 9 12 15 18 9"/>'),
    chevronUp: makeUiSvg('<polyline points="18 15 12 9 6 15"/>'),  
    chevronRight: makeUiSvg('<polyline points="9 6 15 12 9 18"/>'),
    rotate: makeUiSvg('<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/>'),
    upload: makeUiSvg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>'),
    sun: makeUiSvg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>'),
    moon: makeUiSvg('<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'),
    message: makeUiSvg('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
    scale: makeUiSvg('<path d="M12 3v18"/><path d="M5 7h14"/><path d="M5 7l-2 6h4l-2-6z"/><path d="M19 7l-2 6h4l-2-6z"/><path d="M8 21h8"/>'),
    table: makeUiSvg('<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="3" x2="9" y2="21"/>'),
    cards: makeUiSvg('<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><rect x="14" y="14" width="7" height="7" rx="1.2"/>'),
    brush: makeUiSvg('<path d="M18.37 2.63L14 7l-1.59-1.59a2 2 0 0 0-2.82 0L8 7l9 9 1.59-1.59a2 2 0 0 0 0-2.82L17 10l4.37-4.37a2.12 2.12 0 1 0-3-3z"/><path d="M9 8c-2 3-4 3.5-7 4l8 10c2-1 6-5 6-7"/>'),
    play: makeUiSvg('<polygon points="6 4 20 12 6 20 6 4" style="fill:currentColor;stroke:none;"/>'),
    pause: makeUiSvg('<rect x="6" y="4" width="4" height="16" rx="1" style="fill:currentColor;stroke:none;"/><rect x="14" y="4" width="4" height="16" rx="1" style="fill:currentColor;stroke:none;"/>'),
    plus: makeUiSvg('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
    minus: makeUiSvg('<line x1="5" y1="12" x2="19" y2="12"/>'),
    arrowUpRight: makeUiSvg('<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>'),
    lock: makeUiSvg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    unlock: makeUiSvg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.9-1"/>'),
    more: makeUiSvg('<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>'),
    eye: makeUiSvg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: makeUiSvg('<path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.4 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94"/><path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c6.4 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>'),
    settings: makeUiSvg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
    download: makeUiSvg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'),
    trash: makeUiSvg('<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>'),
    keyboard: makeUiSvg('<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="6" y1="9" x2="6.01" y2="9"/><line x1="10" y1="9" x2="10.01" y2="9"/><line x1="14" y1="9" x2="14.01" y2="9"/><line x1="18" y1="9" x2="18.01" y2="9"/><line x1="7" y1="14" x2="17" y2="14"/>'),
    close: makeUiSvg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
    alertTriangle: makeUiSvg('<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'),
    pin: makeUiSvg('<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>'),
    target: makeUiSvg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>'),
    check: makeUiSvg('<polyline points="20 6 9 17 4 12"/>'),
    plusMinus: makeUiSvg('<line x1="12" y1="4.5" x2="12" y2="13.5"/><line x1="7.5" y1="9" x2="16.5" y2="9"/><line x1="7.5" y1="18.5" x2="16.5" y2="18.5"/>')
  };

  function upgradeStaticUiIcons() {
    const homeSearchIcon = document.querySelector(".home-search-input-wrap > span:first-child");
    if (homeSearchIcon) homeSearchIcon.innerHTML = UI_ICONS.search;
    const ptSearchIcon = document.querySelector("#view-periodic .search-icon");
    if (ptSearchIcon) ptSearchIcon.innerHTML = UI_ICONS.search;

    const launcherIcons = [
  makeUiSvg('<circle cx="12" cy="12" r="2.2"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(30 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(-30 12 12)"/>'),
  makeUiSvg('<path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7 15h10"/>'),
  makeUiSvg('<polygon points="12 3 19.8 7.5 19.8 16.5 12 21 4.2 16.5 4.2 7.5"/><circle cx="12" cy="12" r="4"/>'),
  makeUiSvg('<path d="M6 18h8"/><path d="M3 22h18"/><path d="M14 22a7 7 0 1 0 0-14h-1"/><path d="M9 14h2"/><path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z"/><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/>')
];
document.querySelectorAll(".launcher-card .launcher-icon").forEach(function(el, i) {
  if (launcherIcons[i]) {
    el.innerHTML = launcherIcons[i];
    el.querySelector("svg").style.width = "18px";
    el.querySelector("svg").style.height = "18px";
  }
});

    const molarIcon = document.querySelector("#toggleCalcDrawerBtn > span:first-child");
    if (molarIcon) molarIcon.innerHTML = UI_ICONS.scale;
    const layoutIcon = document.querySelector("#ptLayoutToggleBtn > span:first-child");
    if (layoutIcon) layoutIcon.innerHTML = ptPrefs.viewMode === "cards" ? UI_ICONS.cards : UI_ICONS.table;

    const sortDir = document.getElementById("sortDirBtn");
    if (sortDir) sortDir.innerHTML = ptState.sortAsc ? UI_ICONS.arrowUp : UI_ICONS.arrowDown;

    const themeIcon = document.getElementById("themeIcon");
    if (themeIcon) themeIcon.innerHTML = ptState.darkMode ? UI_ICONS.sun : UI_ICONS.moon;

    const paintPillLabel = document.querySelector("#ptPaintPill > span:first-child");
    if (paintPillLabel) paintPillLabel.innerHTML = UI_ICONS.brush + " Brush:";

    const zOut = document.getElementById("ptZoomOutBtn");
    if (zOut) zOut.innerHTML = UI_ICONS.minus;
    const zIn = document.getElementById("ptZoomInBtn");
    if (zIn) zIn.innerHTML = UI_ICONS.plus;

    const swapBtn = document.getElementById("swapUnitsBtn");
    if (swapBtn) swapBtn.innerHTML = UI_ICONS.swap;

    ["#orgChemSubtabBtn", "#techSubtabBtn", "#otherSubtabBtn", "#vlabTabs .subtab-btn", "[data-drawer-target]", "#molExtBtn"].forEach(function(sel) {
      document.querySelectorAll(sel).forEach(function(el) {
        if (el.innerHTML.indexOf("▾") !== -1) {
          el.innerHTML = el.innerHTML.replace(/\s*▾/g, " " + UI_ICONS.chevronDown);
        }
      });
    });
    document.querySelectorAll("[data-flyout-target]").forEach(function(el) {
      if (el.innerHTML.indexOf("▸") !== -1) {
        el.innerHTML = el.innerHTML.replace(/\s*▸/g, " " + UI_ICONS.chevronRight);
      }
    });
      
    const molFileBtn = document.getElementById("molImportFileBtn");
    if (molFileBtn) molFileBtn.innerHTML = UI_ICONS.upload + " File";
    const mol3dImport = document.getElementById("mol3dImportBtn");
    if (mol3dImport) mol3dImport.innerHTML = UI_ICONS.upload + " Import 3D";

    const fRot = document.getElementById("fischRot180Btn");
    if (fRot) fRot.innerHTML = UI_ICONS.rotate + " Rotate 180°";
    const fMir = document.getElementById("fischMirrorBtn");
    if (fMir) fMir.innerHTML = UI_ICONS.swap + " Mirror Image";

    ["#rrlPrevPageBtn", "#inorgPgFlowBackBtn"].forEach(function(sel) {
      const el = document.querySelector(sel);
      if (el) el.innerHTML = UI_ICONS.arrowLeft + " " + el.textContent.replace("←", "").trim();
    });
    ["#rrlNextPageBtn", "#fischToChairBtn"].forEach(function(sel) {
      const el = document.querySelector(sel);
      if (el) el.innerHTML = el.textContent.replace("→", "").trim() + " " + UI_ICONS.arrowRight;
    });

    document.querySelectorAll(".vlab-linker-btn").forEach(function(el) {
      const cleanHtml = el.innerHTML.replace(/\s*[→↗]/g, "").trim();
      el.innerHTML = "<span>" + cleanHtml + "</span> " + UI_ICONS.arrowUpRight;
    });

    ["#sendToCmpBtn", "#molOpenMolDrawBtn", "#molOpenMolViewBtn"].forEach(function(sel) {
      const el = document.querySelector(sel);
      if (el && el.textContent.indexOf("↗") !== -1) {
        el.innerHTML = el.textContent.replace(/\s*↗/g, "").trim() + " " + UI_ICONS.arrowUpRight;
      }
    });

    const moreBtn = document.getElementById("orgMobileMoreBtn");
    if (moreBtn) moreBtn.innerHTML = UI_ICONS.more + " <span>More</span>";
    
    const rTit = document.getElementById("realTitrationBtn");
    if (rTit) rTit.innerHTML = UI_ICONS.play + " Real Titration";
    const rChr = document.getElementById("runChromAnimBtn");
    if (rChr) rChr.innerHTML = UI_ICONS.play + " Run Elution";
    const rKin = document.getElementById("runKinAnimBtn");
    if (rKin) rKin.innerHTML = UI_ICONS.play + " Animate Decay";
    const emResetBtn = document.getElementById("emResetSimBtn");
    if (emResetBtn) emResetBtn.innerHTML = UI_ICONS.rotate + " Reset";
    if (typeof syncEmPlayBtn === "function") syncEmPlayBtn();
    ["feedbackCloseBtn", "ptPreviewCloseBtn", "ptCustomizeCloseBtn", "shortcutsCloseBtn", "vlabEqCloseBtn", "closeInspectorBtn"].forEach(function(id) {
      const btn = document.getElementById(id);
      if (btn) btn.innerHTML = UI_ICONS.close;
    });
    const inspPrev = document.getElementById("inspPrevBtn");
    if (inspPrev) inspPrev.innerHTML = UI_ICONS.arrowLeft;
    const inspNext = document.getElementById("inspNextBtn");
    if (inspNext) inspNext.innerHTML = UI_ICONS.arrowRight;
    const pinIcon = document.getElementById("vlabPinIcon");
    if (pinIcon) pinIcon.innerHTML = UI_ICONS.pin;
    const chIcon = document.getElementById("labChallengeIcon");
    if (chIcon) chIcon.innerHTML = UI_ICONS.target;
    const magBtn = document.getElementById("buretteMagBtn");
    if (magBtn) magBtn.innerHTML = UI_ICONS.search;
    const nbPmBtn = document.getElementById("basicsNbPmBtn");
    if (nbPmBtn) nbPmBtn.innerHTML = UI_ICONS.plusMinus;
    const dropBtn = document.getElementById("basicsAddDropBtn");
    if (dropBtn) dropBtn.innerHTML = UI_ICONS.plus + " Drop";
  }
  
  /* =====================================================================
     0. FEEDBACK MODAL
  ===================================================================== */
  function setupFeedbackWidget() {
    const fabBtn = document.getElementById("feedbackFabBtn");
    const modal = document.getElementById("feedbackModalOverlay");
    const closeBtn = document.getElementById("feedbackCloseBtn");
    const form = document.getElementById("feedbackForm");
    const statusBox = document.getElementById("feedbackStatusBox");
    const msgInput = document.getElementById("feedbackMessage");

    function setStatus(type, text) {
      if (!statusBox) return;
      statusBox.className = "feedback-status" + (type ? " " + type : "");
      statusBox.textContent = text || "";
    }

    function openFeedbackModal() {
      if (!modal) return;
      setStatus("", "");
      const activeSec = document.querySelector(".view-section.active");
      const modSel = document.getElementById("feedbackModule");
      if (activeSec && modSel) {
        const modMap = {
          "view-home": "General / Workbench",
          "view-periodic": "Periodic Table",
          "view-labassist": "LabAssist",
          "view-organic": "Structure Builder",
          "view-labs": "Virtual Labs"
        };
        if (modMap[activeSec.id]) modSel.value = modMap[activeSec.id];
      }
      modal.classList.add("open");
      if (msgInput) msgInput.focus();
    }
    window.openFeedbackModal = openFeedbackModal;
    if (fabBtn && modal) fabBtn.addEventListener("click", openFeedbackModal);

    if (closeBtn && modal) {
      closeBtn.addEventListener("click", function() {
        modal.classList.remove("open");
      });
    }

    if (modal) {
      modal.addEventListener("click", function(e) {
        if (e.target === modal) modal.classList.remove("open");
      });
    }

    document.addEventListener("keydown", function(e) {
      if (e.key === "Escape" && modal && modal.classList.contains("open")) {
        modal.classList.remove("open");
      }
    });

    if (form) {
      form.addEventListener("submit", function(e) {
        e.preventDefault();
        const category = document.getElementById("feedbackCategory").value;
        const moduleName = document.getElementById("feedbackModule").value;
        const message = (msgInput ? msgInput.value : "").trim();

        if (!message) {
          setStatus("error", "Please enter your feedback message before sending.");
          return;
        }

        const GITHUB_REPO_SLUG = "fjtmasangkay/the-photon-project"; // update if you rename repo to benzene
        const issueTitle = "[" + category + "] " + moduleName;
        const issueBody = "**Module:** " + moduleName + "\n**Category:** " + category + "\n\n" + message;
        const ghUrl = "https://github.com/" + GITHUB_REPO_SLUG + "/issues/new?title=" +
          encodeURIComponent(issueTitle) + "&body=" + encodeURIComponent(issueBody);

        window.open(ghUrl, "_blank", "noopener,noreferrer");
        if (msgInput) msgInput.value = "";
        setStatus("success", "Opening GitHub Issues with your feedback pre-filled!");
        setTimeout(function() {
          if (modal) modal.classList.remove("open");
          setStatus("", "");
        }, 1400);
      });
    }
  }

  /* =====================================================================
     1. NAVIGATION, RECENT TOOLS, ROTATING QUICK SUGGESTIONS & OPEN-ACCESS NEWS
  ===================================================================== */
  const RECENT_TOOLS_KEY = "photon_recent_tools_v2";
  const defaultRecentTools = [
    { label: "Periodic Table", view: "periodic" },
    { label: "Buffer Prep", view: "labassist", subtab: "buffer" },
    { label: "IR & NMR Spec", view: "organic", specTab: true },
    { label: "Titration Lab", view: "labs", vlab: "titration" }
  ];

  function switchView(viewId) {
    stopAllVLabAnimations();
    const insp = document.getElementById("inspectorPanel");
    if (insp) insp.classList.remove("open");
    document.querySelectorAll(".view-section").forEach(function(sec) {
      sec.classList.toggle("active", sec.id === "view-" + viewId);
    });
    document.querySelectorAll(".nav-tab-btn").forEach(function(btn) {
      btn.classList.toggle("active", btn.dataset.view === viewId);
    });
    window.scrollTo({ top: 0, behavior: "auto" });

    if (typeof window.refreshAllScrollCues === "function") {
      requestAnimationFrame(window.refreshAllScrollCues);
    }
    
    if (viewId === "organic") {
      if (typeof window.ensureOcl === "function") {
        window.ensureOcl().catch(function() {});
      }
      setTimeout(function() {
        resizeMolCanvas();
        centerMolViewport();
        drawMolecule();
        renderSpectroscopyPanel();
        if (molState.sideTab === "3d") {
          initOrResize3dViewer();
          refresh3dFromCanvas();
        }
      }, 20);
    } else if (viewId === "labs") {
      setTimeout(function() {
        resizeLabCanvas();
        if (typeof isVLabAnimating === "function" && isVLabAnimating()) startVLabLoop();
        else renderActiveVLab();
      }, 20);
    }
  }

  function trackRecentTool(label, targetView, extra) {
    try {
      let list = JSON.parse(localStorage.getItem(RECENT_TOOLS_KEY) || "null") || defaultRecentTools.slice();
      list = list.filter(function(item) { return item.label !== label; });
      const entry = { label: label, view: targetView || "home" };
      if (extra && extra.subtab) entry.subtab = extra.subtab;
      if (extra && extra.techDomain) entry.techDomain = extra.techDomain;
      if (extra && extra.otherDomain) entry.otherDomain = extra.otherDomain;
      if (extra && extra.orgChemDomain) entry.orgChemDomain = extra.orgChemDomain;
      if (extra && extra.vlab) entry.vlab = extra.vlab;
      if (extra && extra.specTab) entry.specTab = true;
      list.unshift(entry);
      if (list.length > 6) list.pop();
      localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(list));
      renderRecentTools();
    } catch (e) {}
  }

  function renderRecentTools() {
    const strip = document.getElementById("recentToolsStrip");
    if (!strip) return;
    let list = defaultRecentTools;
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_TOOLS_KEY) || "null");
      if (Array.isArray(saved) && saved.length > 0) list = saved;
    } catch (e) {}

    strip.innerHTML = list.map(function(item, idx) {
      const cleanLabel = String(item.label || "").replace(/\bKsp\b/g, "K<sub>sp</sub>");
      return '<button type="button" class="recent-pill" data-rec-idx="' + idx + '">' + cleanLabel + "</button>";
    }).join("");

    strip.querySelectorAll(".recent-pill").forEach(function(btn) {
      btn.addEventListener("click", function() {
        const item = list[parseInt(btn.dataset.recIdx, 10)];
        if (!item) return;
        switchView(item.view);
        if (item.subtab) activateLabSubtab(item.subtab, item.techDomain || item.otherDomain || item.orgChemDomain);
        if (item.vlab) activateVLab(item.vlab);
        if (item.specTab) activateOrgSideTab("spec");
      });
    });
  }

  const QUICK_SUGGESTIONS_POOL = [
    { label: "IR & NMR Spec Predictor", view: "organic", specTab: true },
    { label: "Buffer Prep", view: "labassist", subtab: "buffer" },
    { label: "Foods & Feeds (Proximate)", view: "labassist", subtab: "technical", techDomain: "foods" },
    { label: "Fats & Oils Analysis", view: "labassist", subtab: "technical", techDomain: "fats" },
    { label: "Soil & Fertilizer Lab", view: "labassist", subtab: "technical", techDomain: "soil" },
    { label: "Water Quality (DO/BOD/COD)", view: "labassist", subtab: "technical", techDomain: "water" },
    { label: "UV-Vis Standard Curve", view: "labs", vlab: "beer" },
    { label: "Titration Lab", view: "labs", vlab: "titration" },
    { label: "Unit, Conc. & SF Calculator", view: "labassist", subtab: "converter" },
    { label: "Stoichiometry & Yield", view: "labassist", subtab: "stoichiometry" },
    { label: "ICE Table & Equilibrium", view: "labassist", subtab: "othercalc", otherDomain: "ice" },
    { label: "Green Chemistry Metrics", view: "labassist", subtab: "othercalc", otherDomain: "green" },
    { label: "Colligative Properties", view: "labassist", subtab: "othercalc", otherDomain: "colligative" },
    { label: "Rate Law & Arrhenius", view: "labassist", subtab: "othercalc", otherDomain: "kinetics" },
    { label: "K<sub>sp</sub> & Solubility", view: "labassist", subtab: "othercalc", otherDomain: "ksp" },
    { label: "Polarimetry", view: "labassist", subtab: "othercalc", otherDomain: "polarimetry" },
    { label: "Physical Chemistry", view: "labassist", subtab: "othercalc", otherDomain: "physical" },
    { label: "Reaction Predictor (OChem)", view: "labassist", subtab: "orgchem", orgChemDomain: "mech" },
    { label: "CIP Priority (R/S & E/Z)", view: "labassist", subtab: "orgchem", orgChemDomain: "cip" },
    { label: "Fischer & Haworth", view: "labassist", subtab: "orgchem", orgChemDomain: "fischer" },
    { label: "Chair & Newman", view: "labassist", subtab: "orgchem", orgChemDomain: "chair" },
    { label: "Crystal Field & CFT Lab", view: "labs", vlab: "cft" },
    { label: "Chromatography Lab", view: "labs", vlab: "chrom" },
    { label: "Chemical Kinetics Lab", view: "labs", vlab: "kinetics" },
    { label: "Structure Builder", view: "organic" },
    { label: "Electrochemistry Lab", view: "labs", vlab: "electrochem" },
    { label: "Phase Diagram Lab", view: "labs", vlab: "phase" },
    { label: "Speciation & Extraction", view: "labs", vlab: "speciation" },
    { label: "Biomolecules Lab (Enzymes & DNA)", view: "labs", vlab: "biomolecules" },
    { label: "Environmental Chemistry Lab", view: "labs", vlab: "envchem" }
  ];

  function renderQuickSuggestions() {
    const row = document.getElementById("homeQuickRow");
    if (!row) return;
    const shuffled = QUICK_SUGGESTIONS_POOL.slice().sort(function() { return Math.random() - 0.5; }).slice(0, 5);
    row.innerHTML =
      '<span class="quick-row-label">Try:</span>' +
      '<div class="quick-chips-scroll scroll-fade-x" id="homeQuickChipsScroll">' +
        shuffled.map(function(s, i) {
          return '<button type="button" class="chip-btn" data-qs-idx="' + i + '"><span>' + s.label + "</span></button>";
        }).join("") +
      "</div>" +
      '<button type="button" class="chip-btn quick-refresh-btn" id="refreshQuickBtn" title="Shuffle suggestions" aria-label="Shuffle suggestions" style="display:inline-flex;align-items:center;justify-content:center;padding:4px 8px;"><svg viewBox="0 0 24 24" style="width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg></button>';
    onEl("refreshQuickBtn", "click", renderQuickSuggestions);
    const scrollEl = document.getElementById("homeQuickChipsScroll");
    if (scrollEl) {
      scrollEl.addEventListener("scroll", function() {
        if (typeof window.refreshAllScrollCues === "function") window.refreshAllScrollCues();
      }, { passive: true });
    }
    if (typeof window.refreshAllScrollCues === "function") {
      requestAnimationFrame(window.refreshAllScrollCues);
    }

    row.querySelectorAll("[data-qs-idx]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        const item = shuffled[parseInt(btn.dataset.qsIdx, 10)];
        if (!item) return;
        trackRecentTool(item.label, item.view, item);
        switchView(item.view);
        if (item.subtab) activateLabSubtab(item.subtab, item.techDomain || item.otherDomain || item.orgChemDomain);
        if (item.vlab) activateVLab(item.vlab);
        if (item.specTab) activateOrgSideTab("spec");
      });
    });
  }

  function renderMonthlyNews() {
    const grid = document.getElementById("chemNewsGrid");
    const badge = document.getElementById("newsMonthBadge");
    if (!grid) return;

    const now = new Date();
    const monthStr = now.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    if (badge) badge.textContent = monthStr;

    const headlines = [
      {
        rank: "#1",
        journal: "ACS Cent. Sci. (OA)",
        title: "Firefly-Geni: Iterative Generative Discovery of TADF Emitters",
        summary: "Closed-loop explainable AI evolves thermally activated delayed fluorescence candidates directly from peer-reviewed literature.",
        url: "https://doi.org/10.1021/acscentsci.6c01736"
      },
      {
        rank: "#2",
        journal: "Nature Chemistry",
        title: "Alkyl-Swap Platform for Late-Stage Editing of Secondary N-Methyl Amines",
        summary: "Chemists directly replace N-methyl groups with complex alkene fragments in one pot, accelerating medicinal chemistry library synthesis.",
        url: "https://doi.org/10.1038/s41557-026-02178-7"
      },
      {
        rank: "#3",
        journal: "Nature • ScienceDaily",
        title: "Selectivity Emerges from Indiscriminate Solvated-Electron Photoreduction",
        summary: "Photocatalytic release of free solvated electrons unlocks thermodynamically demanding reductions previously out of reach.",
        url: "https://www.sciencedaily.com/releases/2026/08/260807035147.htm"
      },
      {
        rank: "#4",
        journal: "ACS Cent. Sci. (OA)",
        title: "Coupled KA Oil Oxidation & O₂ Reduction for Greener Adipic Acid",
        summary: "Pairing cyclohexanone/cyclohexanol oxidation with electrochemical H₂O₂ generation eliminates N₂O greenhouse emissions.",
        url: "https://doi.org/10.1021/acscentsci.6c01029"
      },
      {
        rank: "#5",
        journal: "ScienceDaily • Würzburg",
        title: "Stable Oxoborane Molecules Isolated After a 60-Year Synthetic Challenge",
        summary: "Researchers capture elusive boron–oxygen multiple-bonded species at room temperature using diboracumulene precursors.",
        url: "https://www.sciencedaily.com/releases/2026/11/261103003205.htm"
      }
    ];

    grid.innerHTML = headlines.map(function(h) {
      return '<article class="news-card">' +
        '<div>' +
          '<div class="news-rank"><span>' + h.rank + '</span><span class="news-journal-tag">' + h.journal + "</span></div>" +
          "<h4>" + h.title + "</h4>" +
          "<p>" + h.summary + "</p>" +
        "</div>" +
        '<a class="news-link" href="' + h.url + '" target="_blank" rel="noopener noreferrer">Read Full Article ' + UI_ICONS.arrowRight + "</a>" +
      "</article>";
    }).join("");
  }

  /* ---- Shared Fuzzy Search & Live Autocomplete Engine ---- */
  const COMMON_REAGENTS = [
    "Acetone", "Acetic acid", "Acetonitrile", "Ammonia", "Ammonium chloride", "Ammonium hydroxide",
    "Aniline", "Ascorbic acid", "Aspirin", "Atrazine", "Barium chloride", "Benzene", "Benzoic acid",
    "Boric acid", "Borax", "Butanone", "Caffeine", "Calcium carbonate", "Calcium chloride",
    "Calcium hydroxide", "Carbon dioxide", "Carbon tetrachloride", "Chloroform", "Citric acid",
    "Copper sulfate", "Cyclohexane", "Dichloromethane", "Dimethyl sulfoxide", "Ethanol",
    "Ethyl acetate", "Ethylenediamine", "EDTA", "Formaldehyde", "Formic acid", "Fructose",
    "Glucose", "Glycerol", "Glyphosate", "Hexane", "Hydrazine", "Hydrochloric acid",
    "Hydrogen peroxide", "Ibuprofen", "Iodine", "Isopropanol", "Lactic acid", "Magnesium sulfate",
    "Methanol", "Methylene blue", "Naphthalene", "Nitric acid", "Oxalic acid", "Paracetamol",
    "Perchloric acid", "Phenol", "Phenolphthalein", "Phosphoric acid", "Potassium bromide",
    "Potassium carbonate", "Potassium chloride", "Potassium chromate", "Potassium dichromate",
    "Potassium hydroxide", "Potassium iodide", "Potassium nitrate", "Potassium permanganate",
    "Pyridine", "Salicylic acid", "Silver nitrate", "Sodium acetate", "Sodium bicarbonate",
    "Sodium carbonate", "Sodium chloride", "Sodium hydroxide", "Sodium hypochlorite",
    "Sodium nitrate", "Sodium sulfate", "Sodium thiosulfate", "Sucrose", "Sulfuric acid",
    "Tartaric acid", "Tetrahydrofuran", "Toluene", "Tris", "Urea", "Water", "Xylene"
  ];

  const pubchemAcCache = new Map();
  const openAlexAcCache = new Map();

  function setBoundedCache(map, key, val) {
    if (map.size >= 100) {
      const oldest = map.keys().next().value;
      map.delete(oldest);
    }
    map.set(key, val);
  }

  function damerauLevenshtein(a, b) {
    a = String(a || "").toLowerCase();
    b = String(b || "").toLowerCase();
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    const dp = new Array(m + 1);
    for (let i = 0; i <= m; i++) {
      dp[i] = new Array(n + 1).fill(0);
      dp[i][0] = i;
    }
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
        }
      }
    }
    return dp[m][n];
  }

  function isLikelyFormulaOrCode(raw) {
    const s = String(raw || "").trim();
    if (!s) return true;
    if (/^\d{2,7}-\d{2}-\d$/.test(s)) return true; // CAS number
    if (/^10\.\d{4,9}\/\S+$/i.test(s)) return true; // DOI
    if (/[()=#\[\]]/.test(s)) return true; // SMILES / formula brackets
    if (/^[A-Z][a-z]?\d*(?:[A-Z][a-z]?\d*)+$/.test(s)) return true; // formula like H2SO4, NaCl
    return false;
  }

  function getFuzzyWordMatches(rawQuery, candidates, maxResults) {
    const q = String(rawQuery || "").trim().toLowerCase();
    if (q.length < 2 || isLikelyFormulaOrCode(rawQuery)) return [];
    const scored = [];
    const seen = new Set();

    candidates.forEach(function(item) {
      const text = typeof item === "string" ? item : item.text;
      const lower = text.toLowerCase();
      if (lower === q || seen.has(lower)) return;

      // Best distance against full phrase or individual word tokens
      let bestDist = damerauLevenshtein(q, lower);
      let refLen = Math.max(q.length, lower.length);
      if (lower.indexOf(" ") !== -1 && q.indexOf(" ") === -1) {
        lower.split(/[\s,–—/()]+/).forEach(function(tok) {
          if (tok.length < 3) return;
          const d = damerauLevenshtein(q, tok);
          if (d < bestDist) {
            bestDist = d;
            refLen = Math.max(q.length, tok.length);
          }
        });
      }
      const maxAllowed = refLen <= 4 ? 1 : (refLen <= 7 ? 2 : 3);
      if (bestDist > 0 && bestDist <= maxAllowed && (1 - bestDist / refLen) >= 0.55) {
        seen.add(lower);
        scored.push({ item: item, text: text, dist: bestDist, sim: 1 - bestDist / refLen });
      }
    });

    scored.sort(function(a, b) {
      if (a.dist !== b.dist) return a.dist - b.dist;
      return b.sim - a.sim;
    });
    return scored.slice(0, maxResults || 3);
  }

  async function fetchPubchemAutocomplete(rawQuery, signal) {
    const q = String(rawQuery || "").trim();
    if (q.length < 2 || /^\d{2,7}-\d{2}-\d$/.test(q) || /[=#\[\]]/.test(q)) return [];
    const cacheKey = q.toLowerCase();
    if (pubchemAcCache.has(cacheKey)) return pubchemAcCache.get(cacheKey);

    try {
      const url = "https://pubchem.ncbi.nlm.nih.gov/rest/autocomplete/Compound/" + encodeURIComponent(q) + "/json?limit=5";
      const resp = await fetch(url, { signal: signal });
      if (!resp.ok) return [];
      const data = await resp.json();
      const list = (data && data.dictionary_terms && Array.isArray(data.dictionary_terms.compound))
        ? data.dictionary_terms.compound.slice(0, 5)
        : [];
      setBoundedCache(pubchemAcCache, cacheKey, list);
      return list;
    } catch (e) {
      return [];
    }
  }

  async function fetchOpenAlexAutocomplete(rawQuery, signal) {
    const q = String(rawQuery || "").trim();
    if (q.length < 3 || /^10\.\d{4,9}\//i.test(q) || /\b(AND|OR|NOT)\b/.test(q)) return [];
    const cacheKey = q.toLowerCase();
    if (openAlexAcCache.has(cacheKey)) return openAlexAcCache.get(cacheKey);

    try {
      const url = "https://api.openalex.org/autocomplete/works?q=" + encodeURIComponent(q);
      const resp = await fetch(url, { signal: signal });
      if (!resp.ok) return [];
      const data = await resp.json();
      const list = (Array.isArray(data && data.results) ? data.results : []).slice(0, 4).map(function(r) {
        const rawDoi = String(r.external_id || "").replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").trim();
        return {
          title: r.display_name || "Untitled Work",
          hint: r.hint || "",
          doi: /^10\.\d{4,9}\/\S+$/i.test(rawDoi) ? rawDoi : "",
          cited: typeof r.cited_by_count === "number" ? r.cited_by_count : null
        };
      });
      setBoundedCache(openAlexAcCache, cacheKey, list);
      return list;
    } catch (e) {
      return [];
    }
  }

  function setupFinderAutocomplete(inputId, opts) {
    const input = document.getElementById(inputId);
    if (!input || input.dataset.acAttached) return;
    input.dataset.acAttached = "1";
    input.setAttribute("autocomplete", "off");

    const wrap = document.createElement("div");
    wrap.className = "ac-wrap";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);

    const dropdown = document.createElement("div");
    dropdown.className = "search-dropdown";
    dropdown.setAttribute("role", "listbox");
    wrap.appendChild(dropdown);

    let timer = null;
    let ctrl = null;
    let reqSeq = 0;
    let activeIdx = -1;
    let itemActions = [];

    function closeDrop() {
      dropdown.classList.remove("open");
      activeIdx = -1;
    }

    function renderDrop(groups, dymItems) {
      itemActions = [];
      let html = "";

      if (dymItems && dymItems.length) {
        html += '<div class="search-dym-bar"><span>Did you mean:</span>' +
          dymItems.map(function(s, dIdx) {
            return '<button type="button" class="search-dym-chip" data-dym-idx="' + dIdx + '">' + escapeHtml(s) + "</button>";
          }).join("") + "</div>";
      }

      groups.forEach(function(grp) {
        if (!grp.items || !grp.items.length) return;
        html += '<div class="search-group-label">' + escapeHtml(grp.label) + "</div>";
        grp.items.forEach(function(it) {
          const idx = itemActions.length;
          itemActions.push(it.onPick);
          html += '<div class="search-result-item" data-ac-idx="' + idx + '" role="option">' +
            '<div class="search-result-main">' +
              '<span class="search-result-title">' + escapeHtml(it.title) + "</span>" +
              (it.sub ? '<span class="search-result-sub">' + escapeHtml(it.sub) + "</span>" : "") +
            "</div>" +
          "</div>";
        });
      });

      if (!html) { closeDrop(); return; }
      dropdown.innerHTML = html;
      dropdown.classList.add("open");
      activeIdx = -1;

      dropdown.querySelectorAll("[data-ac-idx]").forEach(function(row) {
        row.addEventListener("mousedown", function(e) {
          e.preventDefault();
          const fn = itemActions[parseInt(row.dataset.acIdx, 10)];
          closeDrop();
          if (fn) fn();
        });
      });
      dropdown.querySelectorAll("[data-dym-idx]").forEach(function(chip) {
        chip.addEventListener("mousedown", function(e) {
          e.preventDefault();
          const chosen = dymItems[parseInt(chip.dataset.dymIdx, 10)];
          closeDrop();
          if (chosen && opts.onPickDym) opts.onPickDym(chosen);
        });
      });
    }

    input.addEventListener("input", function() {
      const q = input.value.trim();
      if (timer) clearTimeout(timer);
      if (ctrl) { ctrl.abort(); ctrl = null; }
      if (q.length < (opts.minLen || 2)) { closeDrop(); return; }

      timer = setTimeout(async function() {
        const mySeq = ++reqSeq;
        ctrl = new AbortController();
        const res = await opts.fetchSuggestions(q, ctrl.signal);
        if (mySeq !== reqSeq || document.activeElement !== input) return;
        renderDrop(res.groups || [], res.dym || []);
      }, 280);
    });

    input.addEventListener("keydown", function(e) {
      if (!dropdown.classList.contains("open")) return;
      if (e.key === "Escape") { closeDrop(); return; }
      const rows = dropdown.querySelectorAll("[data-ac-idx]");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!rows.length) return;
        e.preventDefault();
        activeIdx = e.key === "ArrowDown" ? (activeIdx + 1) % rows.length : (activeIdx - 1 + rows.length) % rows.length;
        rows.forEach(function(r, i) { r.classList.toggle("active", i === activeIdx); });
        rows[activeIdx].scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter" && activeIdx >= 0 && itemActions[activeIdx]) {
        e.preventDefault();
        e.stopPropagation();
        const fn = itemActions[activeIdx];
        closeDrop();
        fn();
      } else if (e.key === "Enter") {
        closeDrop();
      }
    });

    input.addEventListener("blur", function() {
      setTimeout(closeDrop, 140);
    });
  }

  function setupHomeSearch() {
    const input = document.getElementById("homeSearchInput");
    const dropdown = document.getElementById("homeSearchDropdown");
    const goBtn = document.getElementById("homeSearchGoBtn");
    const clearSearchBtn = document.getElementById("homeSearchClearBtn");
    if (!input || !dropdown) return;

    let activeIdx = -1;
    let actionList = [];
    let dymList = [];
    let acTimer = null;
    let acCtrl = null;
    let acSeq = 0;

    const toolEntries = [
      { title: "Periodic Table (All 118 Elements)", tag: "Periodic Table", action: function() { switchView("periodic"); } },
      { title: "Spectral Lines Predictor & Peak Identifier", tag: "Structure Builder", action: function() { switchView("organic"); activateOrgSideTab("spec"); } },
      { title: "Molar Mass & Formula Calculator", tag: "Periodic Table", action: function() {
        switchView("periodic");
        const bar = document.getElementById("molarBar");
        const btn = document.getElementById("toggleCalcDrawerBtn");
        if (bar && bar.classList.contains("collapsed")) {
          bar.classList.remove("collapsed");
          if (btn) { btn.classList.add("open"); btn.setAttribute("aria-expanded", "true"); }
        }
        const fIn = document.getElementById("formulaInput");
        if (fIn) { fIn.focus(); fIn.select(); }
      } },
      { title: "Stoichiometry, Equation & Redox Balancer, Yield / Purity", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("stoichiometry"); } },
      { title: "Solution Prep & Stock Dilution", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("dilution"); } },
      { title: "Buffer Prep (Acetate, Citrate, Phosphate, Tris, Borate, Ammonium, Carbonate)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("buffer"); } },
      { title: "Compound Finder (PubChem Structure, Hazards & Ecotoxicity)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("compound"); } },
      { title: "Unit, Energy, Temperature & Significant Figures (SF) Calculator", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("converter"); } },
      { title: "Technical Analysis: Foods & Feeds (Moisture, Ash, Kjeldahl, Fat, Fiber, NFE)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("technical", "foods"); } },
      { title: "Technical Analysis: Fats & Oils (Acid No., Peroxide, Sap., SG, Iodine Value)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("technical", "fats"); } },
      { title: "Technical Analysis: Soil & Fertilizer (Moisture, BD, Walkley-Black SOM, Al³⁺, CEC, NPK)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("technical", "soil"); } },
      { title: "Technical Analysis: Water Quality (Winkler DO, BOD₅, COD, Alkalinity, Hardness, TS/TDS/TSS, LSI)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("technical", "water"); } },
      { title: "Other Calculators: ICE Table & Equilibrium (Kc, Kp)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "ice"); } },
      { title: "Other Calculators: Green Chemistry Metrics (Atom Economy, E-factor, PMI, RME)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "green"); } },
      { title: "Other Calculators: Colligative Properties (ΔTf, ΔTb, Osmotic Pressure, ΔP)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "colligative"); } },
      { title: "Other Calculators: Rate Law & Arrhenius Solver", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "kinetics"); } },
      { title: "Other Calculators: Ksp, Solubility & Precipitation Check", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "ksp"); } },
      { title: "Other Calculators: Polarimetry (Specific Rotation, % ee, Enantiomer Ratio)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "polarimetry"); } },
      { title: "Other Calculators: Physical Chemistry (EOS, Thermo, Phase/Lever, Debye-Hückel, Kohlrausch, Faraday, Quantum)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "physical"); } },
      { title: "Inorganic Chemistry: Solid State & XRD (Density, Bragg's Law, Defects)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "inorganic"); if (window._activateInorgCard) window._activateInorgCard("0"); } },
      { title: "Inorganic Chemistry: CFSE, Spin & Magnetism", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "inorganic"); if (window._activateInorgCard) window._activateInorgCard("1"); } },
      { title: "Inorganic Chemistry: Radius Ratio & Kapustinskii Lattice Energy", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "inorganic"); if (window._activateInorgCard) window._activateInorgCard("2"); } },
      { title: "Inorganic Chemistry: Born–Haber Cycle & Drago–Wayland", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "inorganic"); if (window._activateInorgCard) window._activateInorgCard("3"); } },
      { title: "Inorganic Chemistry: Point Group Identifier (Schoenflies & Hermann–Mauguin)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "inorganic"); if (window._activateInorgCard) window._activateInorgCard("4"); } },
      { title: "Inorganic Chemistry: Slater's Rules (Z_eff & Screening Constant)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "inorganic"); if (window._activateInorgCard) window._activateInorgCard("5"); } },
      { title: "Inorganic Chemistry: Nuclear Reactions Balancing (Decay, Series & Fission)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "inorganic"); if (window._activateInorgCard) window._activateInorgCard("6"); } },
      { title: "Inorganic Chemistry: Latimer, Frost & Pourbaix Redox Diagrams", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("othercalc", "inorganic"); if (window._activateInorgCard) window._activateInorgCard("7"); } },
      { title: "OrgChem Toolkit: Reaction Predictor (SN1/SN2/E1/E2/E1cb, Alkenes, EAS, SNAr)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("orgchem", "mech"); } },
      { title: "OrgChem Toolkit: CIP Priority Ranker (R/S & E/Z)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("orgchem", "cip"); } },
      { title: "OrgChem Toolkit: Fischer & Haworth Projection Converter", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("orgchem", "fischer"); } },
      { title: "OrgChem Toolkit: Chair Conformation & Newman Projection", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("orgchem", "chair"); } },
      { title: "RRL Finder (Literature Search)", tag: "LabAssist", action: function() { switchView("labassist"); activateLabSubtab("rrl"); } },
      { title: "2D Structure Builder & IUPAC Naming", tag: "Structure Builder", action: function() { switchView("organic"); activateOrgSideTab("props"); } },
      { title: "Titration: Acid–Base (Neutralization)", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("titration", "acidbase"); } },
      { title: "Titration: Complexometric (EDTA / pM / Hardness)", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("titration", "complex"); } },
      { title: "Titration: Precipitation (Argentometry: Mohr, Volhard, Fajans)", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("titration", "precip"); } },
      { title: "Titration: Redox (Permanganometry KMnO₄ & Starch Iodometry)", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("titration", "redox"); } },
      { title: "Basics: Glassware & Equipment (Burette, Pipettes, Balance, pH, Cuvette, Bunsen)", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("basics", "equip"); } },
      { title: "Basics: Lab Safety & Waste Handling (Hazards, Carboys, SDS / GHS)", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("basics", "safety"); } },
      { title: "Basics: Documentation & Reporting (Stats, QC & Lab Notebook)", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("basics", "docs"); } },
      { title: "Basics: Practical Exam & Certificate", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("basics", "exam"); } },
      { title: "UV-Vis Standard Curve & Linear Regression", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("beer"); } },
      { title: "Soil Fertility & Liming Lab", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("soil"); } },
      { title: "TLC & Column Chromatography Lab (Isocratic & Gradient)", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("chrom"); } },
      { title: "Chemical Kinetics & Arrhenius Lab", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("kinetics"); } },
      { title: "Crystal Field Splitting & Coordination Lab", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("cft"); } },
      { title: "Electrochemistry & Nernst Cell Lab", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("electrochem"); } },
      { title: "Phase Diagram & Clausius-Clapeyron Lab", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("phase"); } },
      { title: "pH Speciation & Extraction Lab", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("speciation"); } },
      { title: "Biomolecules Lab (Carbohydrates, Lipids, Enzymes, DNA Tm)", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("biomolecules"); } },
      { title: "Environmental Chemistry Lab (Watershed DO Sag, Ocean CO₂, Soil Phyto, Smog O₃)", tag: "Virtual Labs", action: function() { switchView("labs"); activateVLab("envchem"); } }
    ];

    const localFuzzyPool = [];
    toolEntries.forEach(function(t) {
      localFuzzyPool.push({ text: t.title.split(" (")[0], kind: "tool", entry: t });
    });
    ELEMENTS.forEach(function(el) {
      localFuzzyPool.push({ text: el.name, kind: "el", el: el });
    });
    COMMON_REAGENTS.forEach(function(name) {
      localFuzzyPool.push({ text: name, kind: "cmp", name: name });
    });

    function runOpenCompound(q) {
      dropdown.classList.remove("open");
      trackRecentTool("Compound Finder", "labassist", { subtab: "compound" });
      if (window._openCompoundSearch) window._openCompoundSearch(q);
      else {
        const cmpIn = document.getElementById("cmpQueryInput");
        if (cmpIn) cmpIn.value = q;
        switchView("labassist");
        activateLabSubtab("compound");
        document.getElementById("searchCompoundBtn")?.click();
      }
    }

    function runOpenRrl(q) {
      dropdown.classList.remove("open");
      trackRecentTool("RRL Finder", "labassist", { subtab: "rrl" });
      if (window._openRrlSearch) window._openRrlSearch(q);
      else {
        const rrlIn = document.getElementById("rrlQueryInput");
        if (rrlIn) rrlIn.value = q;
        switchView("labassist");
        activateLabSubtab("rrl");
        document.getElementById("rrlSearchBtn")?.click();
      }
    }

    function collectLocalMatches(q) {
      const ql = q.toLowerCase();
      const matches = [];
      toolEntries.forEach(function(t) {
        if (t.title.toLowerCase().indexOf(ql) !== -1 || t.tag.toLowerCase().indexOf(ql) !== -1) {
          matches.push({ title: t.title, tag: t.tag, sub: "", action: t.action, isTool: true });
        }
      });
      ELEMENTS.forEach(function(el) {
        if (String(el.z) === ql || el.symbol.toLowerCase() === ql || el.name.toLowerCase().indexOf(ql) !== -1) {
          matches.push({
            title: el.name + " (" + el.symbol + ", Z=" + el.z + ")",
            tag: "Element",
            sub: el.category,
            action: function() {
              ptState.selectedZ = el.z;
              updateInspector(el);
              renderGrid();
              switchView("periodic");
              document.getElementById("inspectorPanel")?.classList.add("open");
            }
          });
        }
      });
      return matches.slice(0, 5);
    }

    function renderHomeDropdown(query, localHits, cmpNames, rrlWorks, isFetchingRemote) {
      const q = query.trim();
      if (!q) { dropdown.classList.remove("open"); return; }

      actionList = [];
      dymList = [];
      let html = "";

      // Compute "Did you mean:" suggestions when local matches are empty or query has likely typo
      const exactOrPrefixCmp = (cmpNames && cmpNames.some(function(n) {
        return n.toLowerCase().indexOf(q.toLowerCase()) === 0;
      })) || COMMON_REAGENTS.some(function(r) {
        return r.toLowerCase().indexOf(q.toLowerCase()) === 0;
      });

      if (localHits.length === 0 && !exactOrPrefixCmp && !isFetchingRemote && !isLikelyFormulaOrCode(q)) {
        const fuzzy = getFuzzyWordMatches(q, localFuzzyPool, 4);
        const seenText = new Set();
        fuzzy.forEach(function(f) {
          const disp = f.item.kind === "el" ? f.item.el.name : f.text;
          if (!seenText.has(disp.toLowerCase())) {
            seenText.add(disp.toLowerCase());
            dymList.push({ label: disp, item: f.item });
          }
        });
        if (dymList.length) {
          html += '<div class="search-dym-bar"><span>Did you mean:</span>' +
            dymList.map(function(d, idx) {
              return '<button type="button" class="search-dym-chip" data-home-dym="' + idx + '">' + escapeHtml(d.label) + "</button>";
            }).join("") + "</div>";
        }
      }

      // Section 1: Tools & Elements
      if (localHits.length) {
        html += '<div class="search-group-label">Tools &amp; Elements</div>';
        localHits.forEach(function(m) {
          const idx = actionList.length;
          actionList.push(function() {
            dropdown.classList.remove("open");
            if (m.isTool) {
              const viewMap = { "Periodic Table": "periodic", "LabAssist": "labassist", "Structure Builder": "organic", "Virtual Labs": "labs" };
              trackRecentTool(m.title.split(" (")[0], viewMap[m.tag] || "home");
            }
            m.action();
          });
          html += '<div class="search-result-item" data-sr-idx="' + idx + '">' +
            '<div class="search-result-main"><span class="search-result-title">' + escapeHtml(m.title) + "</span>" +
            (m.sub ? '<span class="search-result-sub">' + escapeHtml(m.sub) + "</span>" : "") +
            "</div></div>";
        });
      }

      // Section 2: Compounds (PubChem)
      html += '<div class="search-group-label">Compounds (PubChem)</div>';
      if (cmpNames && cmpNames.length) {
        cmpNames.forEach(function(name) {
          const idx = actionList.length;
          actionList.push(function() { runOpenCompound(name); });
          html += '<div class="search-result-item" data-sr-idx="' + idx + '">' +
            '<div class="search-result-main"><span class="search-result-title">' + escapeHtml(name) + "</span></div></div>";
        });
      } else {
        const idxCmp = actionList.length;
        actionList.push(function() { runOpenCompound(q); });
        html += '<div class="search-result-item" data-sr-idx="' + idxCmp + '">' +
          '<div class="search-result-main"><span class="search-result-title">Search Compound Finder for "' + escapeHtml(q) + '"</span></div></div>';
      }

      // Section 3: Literature (OpenAlex)
      html += '<div class="search-group-label">Literature (RRL Finder)</div>';
      const idxRrlAll = actionList.length;
      actionList.push(function() { runOpenRrl(q); });
      html += '<div class="search-result-item" data-sr-idx="' + idxRrlAll + '">' +
        '<div class="search-result-main"><span class="search-result-title">Search papers for "' + escapeHtml(q) + '"</span></div></div>';

      if (rrlWorks && rrlWorks.length) {
        rrlWorks.forEach(function(w) {
          const idx = actionList.length;
          actionList.push(function() { runOpenRrl(w.doi || w.title); });
          const subParts = [];
          if (w.hint) subParts.push(w.hint);
          if (w.cited !== null) subParts.push("Cited: " + w.cited);
          html += '<div class="search-result-item" data-sr-idx="' + idx + '">' +
            '<div class="search-result-main"><span class="search-result-title">' + escapeHtml(w.title) + "</span>" +
            (subParts.length ? '<span class="search-result-sub">' + escapeHtml(subParts.join(" • ")) + "</span>" : "") +
            "</div></div>";
        });
      } else if (isFetchingRemote && q.length >= 2) {
        html += '<div class="search-loading-row">Fetching compound &amp; literature suggestions…</div>';
      }

      dropdown.innerHTML = html;
      activeIdx = 0;
      const firstRow = dropdown.querySelector('[data-sr-idx="0"]');
      if (firstRow) firstRow.classList.add("active");
      dropdown.classList.add("open");

      dropdown.querySelectorAll("[data-sr-idx]").forEach(function(row) {
        row.addEventListener("click", function() {
          const fn = actionList[parseInt(row.dataset.srIdx, 10)];
          if (fn) fn();
        });
      });

      dropdown.querySelectorAll("[data-home-dym]").forEach(function(btn) {
        btn.addEventListener("click", function() {
          const chosen = dymList[parseInt(btn.dataset.homeDym, 10)];
          if (!chosen) return;
          if (chosen.item.kind === "tool") {
            dropdown.classList.remove("open");
            chosen.item.entry.action();
          } else if (chosen.item.kind === "el") {
            dropdown.classList.remove("open");
            ptState.selectedZ = chosen.item.el.z;
            updateInspector(chosen.item.el);
            renderGrid();
            switchView("periodic");
            document.getElementById("inspectorPanel")?.classList.add("open");
          } else {
            input.value = chosen.label;
            runOpenCompound(chosen.label);
          }
        });
      });
    }

    function triggerHomeSearch(rawQuery) {
      const q = rawQuery.trim();
      if (acTimer) clearTimeout(acTimer);
      if (acCtrl) { acCtrl.abort(); acCtrl = null; }
      if (!q) { dropdown.classList.remove("open"); return; }

      const localHits = collectLocalMatches(q);
      const cachedCmp = pubchemAcCache.get(q.toLowerCase()) || [];
      const cachedRrl = openAlexAcCache.get(q.toLowerCase()) || [];
      const needsRemote = q.length >= 2 && (!pubchemAcCache.has(q.toLowerCase()) || (q.length >= 3 && !openAlexAcCache.has(q.toLowerCase())));

      renderHomeDropdown(q, localHits, cachedCmp, cachedRrl, needsRemote);
      if (!needsRemote) return;

      acTimer = setTimeout(async function() {
        const mySeq = ++acSeq;
        acCtrl = new AbortController();
        const [cmpRes, rrlRes] = await Promise.all([
          fetchPubchemAutocomplete(q, acCtrl.signal),
          fetchOpenAlexAutocomplete(q, acCtrl.signal)
        ]);
        if (mySeq !== acSeq || input.value.trim() !== q) return;
        renderHomeDropdown(q, localHits, cmpRes, rrlRes, false);
      }, 300);
    }

    input.addEventListener("input", function() {
      if (clearSearchBtn) clearSearchBtn.style.display = input.value ? "inline-block" : "none";
      triggerHomeSearch(input.value);
    });

    if (clearSearchBtn) {
      clearSearchBtn.addEventListener("click", function() {
        input.value = "";
        clearSearchBtn.style.display = "none";
        dropdown.classList.remove("open");
        input.focus();
      });
    }

    input.addEventListener("keydown", function(e) {
      if (e.key === "Escape") {
        dropdown.classList.remove("open");
        input.blur();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const rows = dropdown.querySelectorAll("[data-sr-idx]");
        if (!rows.length) return;
        e.preventDefault();
        activeIdx = e.key === "ArrowDown" ? (activeIdx + 1) % rows.length : (activeIdx - 1 + rows.length) % rows.length;
        rows.forEach(function(r, i) { r.classList.toggle("active", i === activeIdx); });
        rows[activeIdx].scrollIntoView({ block: "nearest" });
        return;
      }
      if (e.key === "Enter") {
        const q = input.value.trim();
        if (!q) return;
        const fn = actionList[Math.max(0, activeIdx)] || actionList[0];
        if (fn) {
          dropdown.classList.remove("open");
          fn();
        }
      }
    });

    if (goBtn) {
      goBtn.addEventListener("click", function() {
        const q = input.value.trim();
        if (!q) return;
        if (!dropdown.classList.contains("open")) triggerHomeSearch(q);
        const fn = actionList[Math.max(0, activeIdx)] || actionList[0];
        if (fn) {
          dropdown.classList.remove("open");
          fn();
        }
      });
    }

    document.addEventListener("click", function(e) {
      if (!e.target.closest(".home-search-box")) dropdown.classList.remove("open");
    });
  }
