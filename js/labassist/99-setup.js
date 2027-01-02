"use strict";

  function setupLabAssist() {
    const techBtn = document.getElementById("techSubtabBtn");
    const techMenu = document.getElementById("techSubtabMenu");
    const techWrap = document.getElementById("techSubtabWrap");
    const otherBtn = document.getElementById("otherSubtabBtn");
    const otherMenu = document.getElementById("otherSubtabMenu");
    const otherWrap = document.getElementById("otherSubtabWrap");
    const orgChemBtn = document.getElementById("orgChemSubtabBtn");
    const orgChemMenu = document.getElementById("orgChemSubtabMenu");
    const orgChemWrap = document.getElementById("orgChemSubtabWrap");

    function closeAllSubtabMenus() {
      if (techMenu) techMenu.classList.remove("open");
      if (techBtn) techBtn.setAttribute("aria-expanded", "false");
      if (otherMenu) otherMenu.classList.remove("open");
      if (otherBtn) otherBtn.setAttribute("aria-expanded", "false");
      if (orgChemMenu) orgChemMenu.classList.remove("open");
      if (orgChemBtn) orgChemBtn.setAttribute("aria-expanded", "false");
    }
    
    function syncLabSubtabsMenuState() {
      const labSub = document.getElementById("labSubtabs");
      if (!labSub) return;
      const open = Boolean(
        (techMenu && techMenu.classList.contains("open")) ||
        (otherMenu && otherMenu.classList.contains("open")) ||
        (orgChemMenu && orgChemMenu.classList.contains("open"))
      );
      labSub.classList.toggle("menu-open", open);
    }
    
    function positionSubtabMenu(btn, menu) {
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

    onEl("labSubtabs", "scroll", closeAllSubtabMenus);
    window.addEventListener("resize", closeAllSubtabMenus);

    onEl("labSubtabs", "click", function(e) {
      const techItem = e.target.closest("#techSubtabMenu [data-tech-domain]");
      if (techItem) {
        activateLabSubtab("technical", techItem.dataset.techDomain);
        closeAllSubtabMenus();
        syncLabSubtabsMenuState();
        return;
      }
      const otherItem = e.target.closest("#otherSubtabMenu [data-other-domain]");
      if (otherItem) {
        activateLabSubtab("othercalc", otherItem.dataset.otherDomain);
        closeAllSubtabMenus();
        syncLabSubtabsMenuState();
        return;
      }
      const orgItem = e.target.closest("#orgChemSubtabMenu [data-orgchem-domain]");
      if (orgItem) {
        activateLabSubtab("orgchem", orgItem.dataset.orgchemDomain);
        closeAllSubtabMenus();
        syncLabSubtabsMenuState();
        return;
      }
      if (e.target.closest("#orgChemSubtabBtn")) {
        const willOpen = orgChemMenu && !orgChemMenu.classList.contains("open");
        closeAllSubtabMenus();
        if (orgChemMenu && willOpen) {
          orgChemMenu.classList.add("open");
          positionSubtabMenu(orgChemBtn, orgChemMenu);
        }
        if (orgChemBtn) orgChemBtn.setAttribute("aria-expanded", String(Boolean(willOpen)));
        syncLabSubtabsMenuState();
        return;
      }
      if (e.target.closest("#techSubtabBtn")) {
        const willOpen = techMenu && !techMenu.classList.contains("open");
        closeAllSubtabMenus();
        if (techMenu && willOpen) {
          techMenu.classList.add("open");
          positionSubtabMenu(techBtn, techMenu);
        }
        if (techBtn) techBtn.setAttribute("aria-expanded", String(Boolean(willOpen)));
        syncLabSubtabsMenuState();
        return;
      }
      if (e.target.closest("#otherSubtabBtn")) {
        const willOpen = otherMenu && !otherMenu.classList.contains("open");
        closeAllSubtabMenus();
        if (otherMenu && willOpen) {
          otherMenu.classList.add("open");
          positionSubtabMenu(otherBtn, otherMenu);
        }
        if (otherBtn) otherBtn.setAttribute("aria-expanded", String(Boolean(willOpen)));
        syncLabSubtabsMenuState();
        return;
      }
      const btn = e.target.closest(".subtab-btn[data-subtab]");
      if (btn) {
        closeAllSubtabMenus();
        syncLabSubtabsMenuState();
        activateLabSubtab(btn.dataset.subtab);
      }
    });

      onEl("techDomainPills", "click", function(e) {
      const pill = e.target.closest("[data-tech-domain]");
      if (pill) {
        closeAllSubtabMenus();
        syncLabSubtabsMenuState();
        activateLabSubtab("technical", pill.dataset.techDomain);
      }
    });

    onEl("otherDomainPills", "click", function(e) {
      const pill = e.target.closest("[data-other-domain]");
      if (pill) {
        closeAllSubtabMenus();
        syncLabSubtabsMenuState();
        activateLabSubtab("othercalc", pill.dataset.otherDomain);
      }
    });

    onEl("orgChemDomainPills", "click", function(e) {
      const pill = e.target.closest("[data-orgchem-domain]");
      if (pill) {
        closeAllSubtabMenus();
        syncLabSubtabsMenuState();
        activateLabSubtab("orgchem", pill.dataset.orgchemDomain);
      }
    });

    document.addEventListener("click", function(e) {
      const inTech = techWrap && techWrap.contains(e.target);
      const inOther = otherWrap && otherWrap.contains(e.target);
      const inOrg = orgChemWrap && orgChemWrap.contains(e.target);
      if (!inTech && !inOther && !inOrg) {
        closeAllSubtabMenus();
        syncLabSubtabsMenuState();
      }
    });
    document.addEventListener("keydown", function(e) {
      if (e.key === "Escape") {
        closeAllSubtabMenus();
        syncLabSubtabsMenuState();
      }
    });

    bindTwoTapConfirm("clearHistoryBtn", function() {
      calcHistory.length = 0;
      calcHistoryShowAll = false;
      saveCalcHistory();
      renderCalcHistory();
      showPhotonToast("Calculation history cleared");
    }, "Confirm?");

    onEl("exportHistoryBtn", "click", function() {
      if (!calcHistory.length) {
        showPhotonToast("No calculations in history yet", true);
        return;
      }
      const content = "BENZENE — LABASSIST CALCULATION LOG\n" +
        "Generated: " + new Date().toLocaleString() + "\n\n" +
        calcHistory.map(function(h) { return "[" + h.time + "] " + h.tool + ": " + h.text; }).join("\n");
      const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "benzene-labassist-log.txt";
      a.click();
      URL.revokeObjectURL(url);
    });

    onEl("calcHistoryList", "click", function(e) {
      const toggleBtn = e.target.closest("#toggleHistoryMoreBtn");
      if (toggleBtn) {
        calcHistoryShowAll = !calcHistoryShowAll;
        renderCalcHistory();
        return;
      }
      const rerunBtn = e.target.closest("[data-rerun-rrl]");
      if (rerunBtn) {
        const item = calcHistory[parseInt(rerunBtn.dataset.rerunRrl, 10)];
        if (item && item.meta) {
          activateLabSubtab("rrl");
          if (item.meta.snapshot && typeof restoreRrlFromSnapshot === "function") {
            restoreRrlFromSnapshot(item.meta.snapshot);
          } else if (typeof item.meta.restore === "function") {
            item.meta.restore();
          }
        }
        return;
      }
      const btn = e.target.closest("[data-copy-hist]");
      if (!btn) return;
      const item = calcHistory[parseInt(btn.dataset.copyHist, 10)];
      if (!item) return;
      copyTextModern(item.tool + ": " + item.text, function() {
        btn.textContent = "Copied";
        setTimeout(function() { btn.textContent = "Copy"; }, 1000);
      });
    });

setupLabCompound();
    setupLabStoichBuffer();
    setupLabTechnical();
    setupLabOtherGeneral();
    setupLabPhysChem();
    setupLabInorganic();
    setupLabOrgChem();
    setupLabRrl();
    
    function markLabPresetRows() {
      [
        "#eqPresetChips",
        "#mechDynamicPresets",
        "#cipRsPresets",
        "#cipEzPresets",
        "#pchemGasPresetsWrap",
        "#inorgSsPresetsWrap",
        "#inorgPgPresetChips"
      ].forEach(function(sel) {
        const el = document.querySelector(sel);
        if (el) el.classList.add("lab-preset-row");
      });

      document.querySelectorAll(
        "#view-labassist .cmp-preset, " +
        "#view-labassist .sf-preset, " +
        "#view-labassist .fisch-preset, " +
        "#view-labassist .chair-preset, " +
        "#view-labassist .newm-preset, " +
        "#view-labassist .ice-preset, " +
        "#view-labassist .grn-preset, " +
        "#view-labassist .vhf-preset, " +
        "#view-labassist .pol-preset, " +
        "#view-labassist .pchem-henry-preset, " +
        "#view-labassist .pchem-dh-preset, " +
        "#view-labassist .pchem-kohl-preset, " +
        "#view-labassist .pchem-diat-preset, " +
        "#view-labassist .inorg-xray-chip, " +
        "#view-labassist .inorg-bh-preset, " +
        "#view-labassist .slater-preset, " +
        "#view-labassist .nuc-series-preset, " +
        "#view-labassist .nuc-gen-preset"
      ).forEach(function(btn) {
        if (btn.parentElement) btn.parentElement.classList.add("lab-preset-row");
      });
    }

    markLabPresetRows();
  }
