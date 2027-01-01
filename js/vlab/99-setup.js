"use strict";

  function setupVirtualLabs() {
    const vlabTabsEl = document.getElementById("vlabTabs");
    function closeAllVlabMenus() {
      if (!vlabTabsEl) return;
      vlabTabsEl.querySelectorAll(".subtab-dropdown-menu").forEach(function(m) { m.classList.remove("open"); });
      vlabTabsEl.querySelectorAll("[data-vlab-hub]").forEach(function(b) { b.setAttribute("aria-expanded", "false"); });
      vlabTabsEl.classList.remove("menu-open");
      vlabTabsEl.querySelectorAll(".subtab-flyout-group").forEach(function(g) { g.classList.remove("open"); });
      vlabTabsEl.querySelectorAll("[data-flyout-target]").forEach(function(b) { b.setAttribute("aria-expanded", "false"); });
    }
    function positionVlabMenu(btn, menu) {
      if (!btn || !menu) return;
      if (window.matchMedia("(max-width: 640px)").matches) {
        const rect = btn.getBoundingClientRect();
        const menuW = Math.min(window.innerWidth - 24, menu.offsetWidth || 240);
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
      window.addEventListener("scroll", function(e) {
        if (!vlabTabsEl.classList.contains("menu-open")) return;
        const tgt = e.target;
        if (tgt && typeof tgt.closest === "function" && tgt.closest("#vlabTabs .subtab-dropdown-menu")) return;
        closeAllVlabMenus();
      }, { passive: true, capture: true });
      vlabTabsEl.addEventListener("click", function(e) {
        const item = e.target.closest(".subtab-dropdown-item[data-vlab]");
        if (item) {
          closeAllVlabMenus();
          activateVLab(item.dataset.vlab, item.dataset.vlabSub || null);
          return;
        }
        const flyBtn = e.target.closest("[data-flyout-target]");
        if (flyBtn) {
          e.stopPropagation();
          const group = flyBtn.closest(".subtab-flyout-group");
          const willOpen = group && !group.classList.contains("open");
          vlabTabsEl.querySelectorAll(".subtab-flyout-group").forEach(function(g) {
            g.classList.remove("open");
            const tb = g.querySelector("[data-flyout-target]");
            if (tb) tb.setAttribute("aria-expanded", "false");
          });
          if (group && willOpen) {
            group.classList.add("open");
            flyBtn.setAttribute("aria-expanded", "true");
          }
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
    onEl("vlabExpandBtn", "click", function() {
      const box = document.querySelector("#view-labs .lab-canvas-box");
      if (typeof setVlabExpanded === "function") setVlabExpanded(!(box && box.classList.contains("vlab-expanded")));
    });
    onEl("vlabExpandCloseBtn", "click", function() {
      if (typeof setVlabExpanded === "function") setVlabExpanded(false);
    });
    onEl("vlabExpandBackdrop", "click", function() {
      if (typeof setVlabExpanded === "function") setVlabExpanded(false);
    });
    document.addEventListener("keydown", function(e) {
      if (e.key === "Escape" && document.querySelector(".lab-canvas-box.vlab-expanded")) {
        if (typeof setVlabExpanded === "function") setVlabExpanded(false);
      }
    });
    const expandBoxEl = document.querySelector("#view-labs .lab-canvas-box");
    if (expandBoxEl && typeof ResizeObserver === "function") {
      let boxResizeRaf = null;
      const boxObs = new ResizeObserver(function() {
        if (!expandBoxEl.classList.contains("vlab-expanded") || boxResizeRaf) return;
        boxResizeRaf = requestAnimationFrame(function() {
          boxResizeRaf = null;
          resizeLabCanvas();
          renderActiveVLab();
        });
      });
      boxObs.observe(expandBoxEl);
    }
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
    const vExpWrap = document.getElementById("vlabExportWrap");
    const vExpMenuBtn = document.getElementById("vlabExportMenuBtn");
    const vExpMenu = document.getElementById("vlabExportMenu");
    function closeVlabExportMenu() {
      if (vExpMenu) vExpMenu.classList.remove("open");
      if (vExpMenuBtn) vExpMenuBtn.setAttribute("aria-expanded", "false");
    }
    if (vExpMenuBtn && vExpMenu) {
      vExpMenuBtn.addEventListener("click", function(e) {
        e.stopPropagation();
        const willOpen = !vExpMenu.classList.contains("open");
        closeAllVlabMenus();
        vExpMenu.classList.toggle("open", willOpen);
        vExpMenuBtn.setAttribute("aria-expanded", String(willOpen));
        if (willOpen && vExpWrap && window.matchMedia("(max-width: 640px)").matches) {
          const rect = vExpWrap.getBoundingClientRect();
          const menuW = Math.min(window.innerWidth - 24, vExpMenu.offsetWidth || 120);
          const left = Math.max(12, Math.min(rect.right - menuW, window.innerWidth - menuW - 12));
          vExpMenu.style.position = "fixed";
          vExpMenu.style.top = Math.round(rect.bottom + 6) + "px";
          vExpMenu.style.left = Math.round(left) + "px";
          vExpMenu.style.right = "auto";
          vExpMenu.style.zIndex = "90";
        } else {
          vExpMenu.style.position = "";
          vExpMenu.style.top = "";
          vExpMenu.style.left = "auto";
          vExpMenu.style.right = "0";
          vExpMenu.style.zIndex = "";
        }
      });
      vExpMenu.addEventListener("click", function(e) {
        const item = e.target.closest("[data-vlab-export]");
        if (!item) return;
        vlabState.exportFormat = item.dataset.vlabExport || "png";
        syncVlabToolbarMode();
        closeVlabExportMenu();
      });
      document.addEventListener("click", function(e) {
        if (vExpWrap && !vExpWrap.contains(e.target)) closeVlabExportMenu();
      });
      document.addEventListener("keydown", function(e) {
        if (e.key === "Escape") closeVlabExportMenu();
      });
      const zoomCtrlEl = document.querySelector("#view-labs .lab-zoom-controls");
      if (zoomCtrlEl) zoomCtrlEl.addEventListener("scroll", closeVlabExportMenu, { passive: true });
      window.addEventListener("resize", closeVlabExportMenu);
    }
    onEl("vlabExportBtn", "click", function() {
      const fmt = vlabState.exportFormat || "png";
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

      if (fmt === "xyz" || fmt === "xyz_traj") {
        const sys = document.getElementById("emCompSys")?.value || "compchem";
        const mode = document.getElementById("emCompMode")?.value || "opt";
        function formatXyzFrame(atomsArr, coordsFlat, comment) {
          const lines = [String(atomsArr.length), comment];
          atomsArr.forEach(function(at, idx) {
            const x = coordsFlat ? coordsFlat[idx * 3] : at.x;
            const y = coordsFlat ? coordsFlat[idx * 3 + 1] : at.y;
            const z = coordsFlat ? coordsFlat[idx * 3 + 2] : at.z;
            lines.push(
              at.el.padEnd(3, " ") + " " +
              x.toFixed(6).padStart(12, " ") + " " +
              y.toFixed(6).padStart(12, " ") + " " +
              z.toFixed(6).padStart(12, " ")
            );
          });
          return lines.join("\n");
        }
        let xyzOut = "";
        if (fmt === "xyz") {
          xyzOut = formatXyzFrame(
            emSimState.ccAtoms,
            null,
            "Benzene CompChem (" + sys + ", " + mode + ") | E_pot=" + emSimState.ccEpot.toFixed(2) + " kJ/mol"
          );
        } else {
          const frames = emSimState.ccTrajFrames || [];
          xyzOut = frames.length
            ? frames.map(function(fr, fIdx) {
                return formatXyzFrame(emSimState.ccAtoms, fr.coords, "Frame " + (fIdx + 1) + " | E_pot=" + fr.ep.toFixed(2) + " kJ/mol | E_tot=" + fr.et.toFixed(2) + " kJ/mol");
              }).join("\n")
            : formatXyzFrame(emSimState.ccAtoms, null, "Frame 1 | E_pot=" + emSimState.ccEpot.toFixed(2) + " kJ/mol");
        }
        const blob = new Blob([xyzOut + "\n"], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "benzene-" + sys + (fmt === "xyz_traj" ? "-traj.xyz" : ".xyz");
        a.click();
        URL.revokeObjectURL(url);
        showPhotonToast(fmt === "xyz_traj" ? "Exported .xyz trajectory" : "Exported .xyz coordinates");
        return;
      }

      let rows = [];
      if (vlabState.active === "titration") {
        function buildTitCsv(header, vEqVal, maxVVal, evalFn, extraBreaks) {
          const pts = [];
          const windows = [[vEqVal - 2, vEqVal + 2]].concat((extraBreaks || []).map(function(b) { return [b - 2, b + 2]; }));
          let v = 0;
          while (v <= maxVVal + 1e-6) {
            const vc = Math.min(maxVVal, v);
            pts.push(vc.toFixed(2) + "," + evalFn(vc).toFixed(4));
            const inFine = windows.some(function(w) { return vc >= w[0] && vc <= w[1]; });
            v += inFine ? 0.05 : 0.5;
          }
          return [header].concat(pts);
        }

        if (vlabState.titSub === "complex" && typeof computeEdtaPM === "function") {
          const mk = document.getElementById("titEdtaMetal").value;
          const ph = parseFloat(document.getElementById("titEdtaPhNum").value) || 10.0;
          const cm = parseFloat(document.getElementById("titEdtaCmNum").value) || 0.01;
          const ct = parseFloat(document.getElementById("titEdtaCtNum").value) || 0.01;
          const vm = Math.max(5, parseFloat(document.getElementById("titEdtaVmNum").value) || 25);
          const vEqVal = (cm * vm) / ct;
          rows = buildTitCsv("Titrant_mL,pM", vEqVal, getTitrationMaxV(vEqVal),
            function(v) { return computeEdtaPM(mk, ph, cm, vm, ct, v); },
            mk === "hardness" ? [vEqVal * 0.7] : []);
        } else if (vlabState.titSub === "precip" && typeof computePrecipPAg === "function") {
          const mth = document.getElementById("titPrecipMethod").value;
          const hk = document.getElementById("titPrecipHalide").value;
          const cx = parseFloat(document.getElementById("titPrecipCxNum").value) || 0.05;
          const cag = parseFloat(document.getElementById("titPrecipCagNum").value) || 0.05;
          const vx = Math.max(5, parseFloat(document.getElementById("titPrecipVxNum").value) || 25);
          const vEqVal = (cx * vx) / cag;
          rows = buildTitCsv("Titrant_mL,pAg", vEqVal, getTitrationMaxV(vEqVal),
            function(v) { return computePrecipPAg(mth, hk, cx, vx, cag, v); },
            (mth !== "volhard" && hk === "mix_icl") ? [vEqVal * 0.5] : []);
        } else if (vlabState.titSub === "redox" && typeof computeRedoxPotential === "function") {
          const rMode = document.getElementById("titRedoxMode").value;
          const va = Math.max(5, parseFloat(document.getElementById("titRedoxVaNum").value) || 25);
          const ak = rMode === "kmno4" ? document.getElementById("titRedoxKmno4Analyte").value : document.getElementById("titRedoxIodoAnalyte").value;
          const ph = rMode === "kmno4" ? (parseFloat(document.getElementById("titRedoxPhNum").value) || 0.5) : 0;
          const h3po4 = rMode === "kmno4" && ak === "fe2" && Boolean(document.getElementById("titRedoxH3po4")?.checked);
          const cKi = rMode === "iodo" ? (parseFloat(document.getElementById("titRedoxKiNum")?.value) || 0.10) : 0.10;
          const starch = rMode === "iodo" ? (document.getElementById("titRedoxStarch")?.value || "auto") : "auto";
          const ca = parseFloat(document.getElementById(rMode === "kmno4" ? "titRedoxCaNum" : "titRedoxIodoCaNum").value) || 0.05;
          const ct = parseFloat(document.getElementById(rMode === "kmno4" ? "titRedoxCtNum" : "titRedoxIodoCtNum").value) || 0.01;
          const vEqVal = rMode === "kmno4"
            ? (((KMNO4_ANALYTES[ak] || KMNO4_ANALYTES.fe2).n * ca * va) / (5 * ct))
            : (((IODO_ANALYTES[ak] || IODO_ANALYTES.i3).nEq * ca * va) / ct);
          rows = buildTitCsv("Titrant_mL,E_V", vEqVal, getTitrationMaxV(vEqVal),
            function(v) { return computeRedoxPotential(rMode, ak, ph, h3po4, ca, va, ct, v, { cKi: cKi, starch: starch }); },
            starch === "early" && rMode === "iodo" ? [vEqVal * 0.96] : []);
        } else {
          const acidType = document.getElementById("titAcidType").value;
          const ca = parseFloat(document.getElementById("titCaNum").value) || 0.1;
          const cb = parseFloat(document.getElementById("titCbNum").value) || 0.1;
          const va = Math.max(5, parseFloat(document.getElementById("titVaNum")?.value) || 25);
          const vEqVal = (ca * va) / cb;
          rows = buildTitCsv("Titrant_mL,pH", vEqVal, getTitrationMaxV(vEqVal),
            function(v) { return computeTitrationPH(acidType, ca, va, cb, v); }, []);
        }
      } else if (vlabState.active === "beer") {
        if (vlabState.specSub === "ftir_raman" && typeof computeFtirRamanData === "function") {
          const d = computeFtirRamanData();
          rows.push("Wavenumber_cm-1,IR_Transmittance_Pct,IR_Absorbance,Raman_Intensity");
          const step = d.viewMode === "antistokes" ? 20 : 40;
          const minW = d.viewMode === "antistokes" ? -1200 : 100;
          const maxW = d.viewMode === "antistokes" ? 1200 : 4000;
          for (let w = maxW; w >= minW; w -= step) {
            const irA = (w >= 400 && d.viewMode !== "antistokes") ? d.evalIrAbs(w) : "";
            const irT = irA !== "" ? (Math.pow(10, -irA) * 100).toFixed(2) : "";
            const ramI = d.evalRaman(w).toFixed(4);
            rows.push([w, irT, irA !== "" ? irA.toFixed(4) : "", ramI].join(","));
          }
        } else {
          rows.push("Standard_Conc,Absorbance");
          document.querySelectorAll("#beerCalTbody tr").forEach(function(tr) {
            rows.push((tr.querySelector(".cal-c").value || "") + "," + (tr.querySelector(".cal-a").value || ""));
          });
        }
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
        } else if (vlabState.bioSub === "bioenergetics" && typeof computeBioenergeticsState === "function") {
          const be = computeBioenergeticsState();
          if (be.mode === "coupled" && be.coupledView === "alberty") {
            rows.push("pH,pMg,dG0_ATP_kJmol");
            for (let pv = 5.5; pv <= 8.51; pv += 0.25) rows.push([pv.toFixed(2), be.pmg.toFixed(1), computeBioAtpDg0(pv, be.pmg).toFixed(2)].join(","));
          } else if (be.mode === "coupled") {
            const RTln10 = 8.3144626e-3 * 298.15 * Math.LN10;
            rows.push("log10_ATP_Ratio,dG_ATP_kJmol,dG_Net_kJmol");
            for (let r = -2.0; r <= 4.01; r += 0.5) {
              const dA = be.dg0Atp - RTln10 * r;
              const dN = be.rxnKey === "atp_only" ? dA : (be.isAtpSynth ? (be.dgUncoupled - dA) : (be.dgUncoupled + dA));
              rows.push([r.toFixed(1), dA.toFixed(2), dN.toFixed(2)].join(","));
            }
          } else {
            rows.push("Donor,Agent,PMF_mV,PO_Ratio,O2_Rel_Pct");
            rows.push([be.donor, be.agent, be.pmfMv.toFixed(1), be.poRatio.toFixed(2), Math.round(be.o2Rate * 100)].join(","));
          }
        } else if (vlabState.bioSub === "bioenergetics" && typeof computeBioenergeticsState === "function") {
          const be = computeBioenergeticsState();
          if (be.mode === "coupled" && be.coupledView === "alberty") {
            rows.push("pH,pMg,dG0_ATP_kJmol");
            for (let pv = 5.5; pv <= 8.51; pv += 0.25) rows.push([pv.toFixed(2), be.pmg.toFixed(1), computeBioAtpDg0(pv, be.pmg).toFixed(2)].join(","));
          } else if (be.mode === "coupled") {
            const RTln10 = 8.3144626e-3 * 298.15 * Math.LN10;
            rows.push("log10_ATP_Ratio,dG_ATP_kJmol,dG_Net_kJmol");
            for (let r = -2.0; r <= 4.01; r += 0.5) {
              const dA = be.dg0Atp - RTln10 * r;
              const dN = be.rxnKey === "atp_only" ? dA : (be.isAtpSynth ? (be.dgUncoupled - dA) : (be.dgUncoupled + dA));
              rows.push([r.toFixed(1), dA.toFixed(2), dN.toFixed(2)].join(","));
            }
          } else {
            rows.push("Donor,Agent,PMF_mV,PO_Ratio,O2_Rel_Pct");
            rows.push([be.donor, be.agent, be.pmfMv.toFixed(1), be.poRatio.toFixed(2), Math.round(be.o2Rate * 100)].join(","));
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
        } else if (vlabState.envSub === "ecotox" && typeof computeEcotoxState === "function") {
          const ec = computeEcotoxState();
          if (ec.mode === "dose_ssd") {
            rows.push("Conc_ugL,Effect_Pct,TU_Total,Risk_RQ");
            for (let lc = -1.5; lc <= 3.51; lc += 0.25) {
              const c = Math.pow(10, lc);
              rows.push([c.toFixed(3), ec.effectAtConc(c, ec.tu2).toFixed(2), (c / ec.chem.ec50 + ec.tu2).toFixed(3), (c / ec.pnec).toFixed(3)].join(","));
            }
          } else if (ec.blmView === "blm") {
            rows.push("Hardness_mgL,BLM_LC50_ugL");
            for (let h = 20; h <= 300; h += 20) rows.push([h, ec.blmLc50At(ec.blmPh, h, ec.docMg).toFixed(2)].join(","));
          } else {
            rows.push("Trophic_Level,log10_Rel_Tissue,TMF");
            const base = Math.log10(Math.max(1, ec.bcf));
            [1, 2, 3, 4].forEach(function(tl) { rows.push([tl, (base + ec.tmfSlope * (tl - 1)).toFixed(3), ec.tmf.toFixed(3)].join(",")); });
          }
        } else {
          const sm = computeEnvSmogDiurnal();
          rows.push("Hour,NO_ppb,NO2_ppb,O3_ppb");
          sm.series.forEach(function(pt) { rows.push([pt.h.toFixed(1), pt.no.toFixed(2), pt.no2.toFixed(2), pt.o3.toFixed(2)].join(",")); });
        }
      } else if (vlabState.active === "chrom") {
        if (vlabState.chromSub === "gc" && typeof computeGcData === "function") {
          const gc = computeGcData();
          rows.push("Analyte,Boiling_Point_C,Retention_Time_min,Peak_Width_min,Plates_N");
          gc.peaks.forEach(function(pk) {
            rows.push('"' + pk.name + '",' + pk.bp + "," + pk.tr.toFixed(3) + "," + (4 * pk.sigma).toFixed(3) + "," + gc.platesN);
          });
        } else if (vlabState.chromSub === "affinity" && typeof computeAffinityData === "function") {
          const af = computeAffinityData();
          rows.push("Volume_mL,UV280_Signal,Eluent_Profile");
          for (let v = 0; v <= 30; v += 0.5) {
            rows.push(v.toFixed(1) + "," + af.signalAt(v).toFixed(4) + "," + af.eluentAt(v).toFixed(2));
          }
        } else if (vlabState.chromSub === "sec" && typeof computeSecData === "function") {
          const sc = computeSecData();
          rows.push("Species,MW_kDa,Kav,Elution_Vol_mL");
          sc.peaks.forEach(function(pk) {
            rows.push('"' + pk.name + '",' + pk.mw + "," + pk.kav.toFixed(4) + "," + pk.ve.toFixed(3));
          });
        } else {
          const cd = computeChromData();
          rows.push("Analyte,Polarity_Index,Elution_Mode,TLC_Rf,Retention_Time_min");
          cd.computed.forEach(function(an) {
            rows.push('"' + an.name + '",' + an.pol + "," + cd.elutionMode + "," + an.rf.toFixed(3) + "," + an.tr.toFixed(3));
          });
        }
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
        if (typeof emSimState !== "undefined") { emSimState.ccDragIdx = -1; emSimState.ccOrbiting = false; }
      });

      let touchHoverTimer = null;
      function clearTouchHoverSoon(delayMs) {
        if (touchHoverTimer) clearTimeout(touchHoverTimer);
        if (!vlabState.hoverPt) return;
        touchHoverTimer = setTimeout(function() {
          touchHoverTimer = null;
          if (vlabState.hoverPt && !vlabState.dragStart) {
            vlabState.hoverPt = null;
            renderActiveVLab();
          }
        }, delayMs);
      }

      labCanvas.addEventListener("touchstart", function(e) {
        if (touchHoverTimer) { clearTimeout(touchHoverTimer); touchHoverTimer = null; }
        if (e.touches.length === 2) {
          vlabState.hoverPt = null;
          vlabState.pinchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        } else if (e.touches.length === 1) {
          vlabState.didDrag = false;
          vlabState.dragStart = { x: e.touches[0].clientX - vlabState.panX, y: e.touches[0].clientY - vlabState.panY, rawX: e.touches[0].clientX, rawY: e.touches[0].clientY };
          if (typeof vlabState.dragSolver === "function") {
            const pt = toUntransformedPlotPt(e.touches[0].clientX, e.touches[0].clientY);
            if (vlabState.dragSolver(pt.x, pt.y, true, true)) {
              vlabState.activeDragSlider = true;
              vlabState.hoverPt = null;
              labCanvas.style.touchAction = "none";
              e.preventDefault();
            }
          }
          if (!vlabState.activeDragSlider && typeof vlabState.hoverSolver === "function") {
            vlabState.hoverPt = toUntransformedPlotPt(e.touches[0].clientX, e.touches[0].clientY);
            renderActiveVLab();
          }
        }
      }, { passive: false });

      labCanvas.addEventListener("touchmove", function(e) {
        if (e.touches.length === 2 && vlabState.pinchDist) {
          e.preventDefault();
          vlabState.hoverPt = null;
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
          vlabState.hoverPt = null;
          vlabState.panX = e.touches[0].clientX - vlabState.dragStart.x;
          vlabState.panY = e.touches[0].clientY - vlabState.dragStart.y;
          clampVLabPan();
          renderActiveVLab();
        }
      }, { passive: false });

      function endLabTouchGesture() {
        vlabState.dragStart = null;
        vlabState.pinchDist = null;
        vlabState.activeDragSlider = false;
        labCanvas.style.touchAction = vlabState.zoom > 1.0 ? "none" : "pan-y";
        if (typeof emSimState !== "undefined") { emSimState.ccDragIdx = -1; emSimState.ccOrbiting = false; }
        clearTouchHoverSoon(1500);
      }
      labCanvas.addEventListener("touchend", endLabTouchGesture);
      labCanvas.addEventListener("touchcancel", endLabTouchGesture);
    }

    bindRangeAndNumber("titCa", "titCaNum", renderActiveVLab);
    bindRangeAndNumber("titCb", "titCbNum", renderActiveVLab);
    bindRangeAndNumber("titVol", "titVolNum", renderActiveVLab);
    onEl("titAcidType", "change", renderActiveVLab);
    onEl("titIndicator", "change", renderActiveVLab);
    onEl("titVaNum", "input", renderActiveVLab);
    onEl("titShowDeriv", "change", renderActiveVLab);
    bindRangeAndNumber("titEdtaPh", "titEdtaPhNum", renderActiveVLab);
    bindRangeAndNumber("titEdtaCm", "titEdtaCmNum", renderActiveVLab);
    bindRangeAndNumber("titEdtaCt", "titEdtaCtNum", renderActiveVLab);
    onEl("titEdtaMetal", "change", function() {
      const m = document.getElementById("titEdtaMetal").value;
      if (typeof EDTA_METALS !== "undefined" && EDTA_METALS[m]) {
        const indEl = document.getElementById("titEdtaInd");
        const phEl = document.getElementById("titEdtaPh");
        const phNum = document.getElementById("titEdtaPhNum");
        if (indEl) indEl.value = EDTA_METALS[m].defInd;
        if (phEl) phEl.value = String(EDTA_METALS[m].optPh);
        if (phNum) phNum.value = EDTA_METALS[m].optPh.toFixed(1);
      }
      vlabState.ghost = null;
      syncVlabPinBtn();
      renderActiveVLab();
    });
    onEl("titEdtaInd", "change", renderActiveVLab);
    onEl("titEdtaVmNum", "input", renderActiveVLab);
    onEl("titEdtaShowDeriv", "change", renderActiveVLab);
    bindRangeAndNumber("titPrecipIndConc", "titPrecipIndConcNum", renderActiveVLab);
    bindRangeAndNumber("titPrecipPh", "titPrecipPhNum", renderActiveVLab);
    bindRangeAndNumber("titPrecipCx", "titPrecipCxNum", renderActiveVLab);
    bindRangeAndNumber("titPrecipCag", "titPrecipCagNum", renderActiveVLab);
    onEl("titPrecipMethod", "change", function() {
      syncPrecipMethodUi();
      vlabState.ghost = null; syncVlabPinBtn(); renderActiveVLab();
    });
    onEl("titPrecipHalide", "change", function() { vlabState.ghost = null; syncVlabPinBtn(); renderActiveVLab(); });
    onEl("titPrecipVxNum", "input", renderActiveVLab);
    onEl("titPrecipShowDeriv", "change", renderActiveVLab);

    bindRangeAndNumber("titRedoxPh", "titRedoxPhNum", renderActiveVLab);
    bindRangeAndNumber("titRedoxCa", "titRedoxCaNum", renderActiveVLab);
    bindRangeAndNumber("titRedoxCt", "titRedoxCtNum", renderActiveVLab);
    bindRangeAndNumber("titRedoxIodoCa", "titRedoxIodoCaNum", renderActiveVLab);
    bindRangeAndNumber("titRedoxIodoCt", "titRedoxIodoCtNum", renderActiveVLab);
    bindRangeAndNumber("titRedoxKi", "titRedoxKiNum", renderActiveVLab);
    setTitMoreExpanded(false);
    onEl("titMoreToggleBtn", "click", function() {
      const wrap = document.getElementById("titMoreWrap");
      setTitMoreExpanded(!(wrap && wrap.classList.contains("expanded")));
    });
    syncPrecipMethodUi();
    syncRedoxMethodUi();
    onEl("titRedoxMode", "change", function() {
      syncRedoxMethodUi();
      vlabState.ghost = null; syncVlabPinBtn(); renderActiveVLab();
    });
    onEl("titRedoxKmno4Analyte", "change", function() {
      const ak = document.getElementById("titRedoxKmno4Analyte").value;
      const hWrap = document.getElementById("titRedoxH3po4Wrap");
      if (hWrap) hWrap.style.display = ak === "fe2" ? "flex" : "none";
      if (typeof KMNO4_ANALYTES !== "undefined" && KMNO4_ANALYTES[ak]) {
        const a = KMNO4_ANALYTES[ak];
        document.getElementById("titRedoxCa").value = String(a.defCa);
        document.getElementById("titRedoxCaNum").value = a.defCa.toFixed(3);
        document.getElementById("titRedoxCt").value = String(a.defCt);
        document.getElementById("titRedoxCtNum").value = a.defCt.toFixed(3);
      }
      vlabState.ghost = null; syncVlabPinBtn(); renderActiveVLab();
    });
    onEl("titRedoxIodoAnalyte", "change", function() {
      const ak = document.getElementById("titRedoxIodoAnalyte").value;
      if (typeof IODO_ANALYTES !== "undefined" && IODO_ANALYTES[ak]) {
        const a = IODO_ANALYTES[ak];
        document.getElementById("titRedoxIodoCa").value = String(a.defCa);
        document.getElementById("titRedoxIodoCaNum").value = a.defCa.toFixed(3);
        document.getElementById("titRedoxIodoCt").value = String(a.defCt);
        document.getElementById("titRedoxIodoCtNum").value = a.defCt.toFixed(3);
      }
      vlabState.ghost = null; syncVlabPinBtn(); renderActiveVLab();
    });
    onEl("titRedoxH3po4", "change", renderActiveVLab);
    onEl("titRedoxStarch", "change", renderActiveVLab);
    onEl("titRedoxVaNum", "input", renderActiveVLab);
    onEl("titRedoxShowDeriv", "change", renderActiveVLab);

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

    function syncVrControlsVisibility() {
      const preset = document.getElementById("vrPreset")?.value || "chcl3";
      const vm = document.getElementById("vrDisplayMode")?.value || "dual";
      const irRow = document.getElementById("vrIrRow");
      const ramRow = document.getElementById("vrRamanRow");
      const tieWrap = document.getElementById("vrTieWrap");
      const dilWrap = document.getElementById("vrDilutionWrap");
      const aqWrap = document.getElementById("vrAqueousWrap");
      const atmWrap = document.getElementById("vrAtmBgWrap");
      const fluWrap = document.getElementById("vrFluoroWrap");
      if (irRow) irRow.style.display = (vm === "dual" || vm === "ftir") ? "block" : "none";
      if (ramRow) ramRow.style.display = vm === "ftir" ? "none" : "block";
      if (tieWrap) tieWrap.style.display = vm === "dual" ? "inline-flex" : "none";
      if (atmWrap) atmWrap.style.display = (vm === "dual" || vm === "ftir") ? "inline-flex" : "none";
      if (fluWrap) fluWrap.style.display = vm === "ftir" ? "none" : "inline-flex";
      if (dilWrap) dilWrap.style.display = (preset === "ethanol" && (vm === "dual" || vm === "ftir")) ? "block" : "none";
      if (aqWrap) aqWrap.style.display = preset === "ethanol" ? "inline-flex" : "none";
    }
    ["vrPreset", "vrDisplayMode", "vrIrYMode", "vrRes", "vrLaser", "vrTieLines", "vrAtmBg", "vrAqueous", "vrFluoro"].forEach(function(id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", function() {
        if (id === "vrPreset" || id === "vrDisplayMode") {
          vlabState.ghost = null;
          syncVlabPinBtn();
          syncVrControlsVisibility();
        }
        renderActiveVLab();
      });
    });
    bindRangeAndNumber("vrDil", "vrDilNum", renderActiveVLab);
    onEl("vrTempNum", "input", renderActiveVLab);
    syncVrControlsVisibility();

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

    onEl("bioBeMode", "change", function() {
      const isEtc = document.getElementById("bioBeMode").value === "etc";
      document.getElementById("bioBeCoupledBox").style.display = isEtc ? "none" : "block";
      document.getElementById("bioBeEtcBox").style.display = isEtc ? "block" : "none";
      vlabState.ghost = null;
      syncVlabPinBtn();
      renderActiveVLab();
    });
    bindRangeAndNumber("bioBePh", "bioBePhNum", renderActiveVLab);
    bindRangeAndNumber("bioBePmg", "bioBePmgNum", renderActiveVLab);
    bindRangeAndNumber("bioBeRatio", "bioBeRatioNum", renderActiveVLab);
    bindRangeAndNumber("bioBeDpsi", "bioBeDpsiNum", renderActiveVLab);
    bindRangeAndNumber("bioBeDph", "bioBeDphNum", renderActiveVLab);
    ["bioBeReaction", "bioBeCoupledView", "bioBeDonor", "bioBeAgent"].forEach(function(id) {
      onEl(id, "change", function() {
        if (id === "bioBeCoupledView" || id === "bioBeDonor") {
          vlabState.ghost = null;
          syncVlabPinBtn();
        }
        renderActiveVLab();
      });
    });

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
      } else if (vlabState.bioSub === "bioenergetics") {
        const beMode = document.getElementById("bioBeMode")?.value || "coupled";
        if (beMode === "etc") {
          activateVLab("electrochem");
        } else {
          document.getElementById("bufPh").value = document.getElementById("bioBePhNum")?.value || "7.0";
          switchView("labassist");
          activateLabSubtab("buffer");
        }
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

    onEl("envEcoMode", "change", function() {
      const isBlm = document.getElementById("envEcoMode").value === "blm_trophic";
      document.getElementById("envEcoDoseBox").style.display = isBlm ? "none" : "block";
      document.getElementById("envEcoBlmBox").style.display = isBlm ? "block" : "none";
      vlabState.ghost = null;
      syncVlabPinBtn();
      renderActiveVLab();
    });
    onEl("envEcoBlmView", "change", function() {
      const isTr = document.getElementById("envEcoBlmView").value === "trophic";
      document.getElementById("envEcoBlmSub").style.display = isTr ? "none" : "block";
      document.getElementById("envEcoTrophicSub").style.display = isTr ? "block" : "none";
      vlabState.ghost = null;
      syncVlabPinBtn();
      renderActiveVLab();
    });
    (function bindEcotoxLogConc() {
      const r = document.getElementById("envEcoConc");
      const n = document.getElementById("envEcoConcNum");
      if (!r || !n) return;
      r.addEventListener("input", function() {
        const val = Math.pow(10, parseFloat(r.value));
        n.value = val < 1 ? val.toFixed(2) : (val < 20 ? val.toFixed(1) : Math.round(val));
        renderActiveVLab();
      });
      n.addEventListener("input", function() {
        const val = parseFloat(n.value);
        if (val > 0) {
          r.value = Math.max(-1.3, Math.min(3.5, Math.log10(val))).toFixed(2);
          renderActiveVLab();
        }
      });
    })();
    bindRangeAndNumber("envEcoMixTu", "envEcoMixTuNum", renderActiveVLab);
    bindRangeAndNumber("envEcoBlmPh", "envEcoBlmPhNum", renderActiveVLab);
    bindRangeAndNumber("envEcoBlmHard", "envEcoBlmHardNum", renderActiveVLab);
    bindRangeAndNumber("envEcoBlmDoc", "envEcoBlmDocNum", renderActiveVLab);
    bindRangeAndNumber("envEcoLogKow", "envEcoLogKowNum", renderActiveVLab);
    ["envEcoChem", "envEcoView", "envEcoAf", "envEcoBlmMetal", "envEcoKmet"].forEach(function(id) {
      onEl(id, "change", function() {
        if (id === "envEcoChem" || id === "envEcoView") {
          vlabState.ghost = null;
          syncVlabPinBtn();
        }
        renderActiveVLab();
      });
    });
    onEl("envEcoHill", "input", renderActiveVLab);
    onEl("envEcoImportLogPBtn", "click", function() {
      const logpEl = document.getElementById("molLogpOut");
      const m = logpEl ? String(logpEl.textContent || "").match(/\/\s*(-?\d+(?:\.\d+)?)/) : null;
      if (molState.atoms.length && m) {
        const lp = Math.max(1.0, Math.min(8.5, parseFloat(m[1])));
        document.getElementById("envEcoLogKow").value = lp.toFixed(1);
        document.getElementById("envEcoLogKowNum").value = lp.toFixed(1);
        showPhotonToast("Imported cLogP = " + lp.toFixed(1) + " from Structure Builder");
        renderActiveVLab();
      } else {
        showPhotonToast("Draw a molecule in Structure Builder first", true);
      }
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
      } else if (vlabState.envSub === "ecotox") {
        const isTr = document.getElementById("envEcoMode")?.value === "blm_trophic" &&
                     document.getElementById("envEcoBlmView")?.value === "trophic";
        if (isTr) activateVLab("speciation");
        else {
          switchView("labassist");
          activateLabSubtab("technical", "water");
        }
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
    setChromMoreExpanded(false);
    onEl("chromMoreToggleBtn", "click", function() {
      const wrap = document.getElementById("chromMoreWrap");
      setChromMoreExpanded(!(wrap && wrap.classList.contains("expanded")));
    });

    onEl("gcOvenMode", "change", function() {
      const isProg = document.getElementById("gcOvenMode").value === "prog";
      document.getElementById("gcIsoBox").style.display = isProg ? "none" : "block";
      document.getElementById("gcProgBox").style.display = isProg ? "block" : "none";
      vlabState.ghost = null;
      syncVlabPinBtn();
      renderActiveVLab();
    });
    bindRangeAndNumber("gcIsoTemp", "gcIsoTempNum", renderActiveVLab);
    bindRangeAndNumber("gcRamp", "gcRampNum", renderActiveVLab);
    ["gcMixture", "gcPhase", "gcCarrier", "gcLen"].forEach(function(id) { onEl(id, "change", renderActiveVLab); });
    ["gcStartT", "gcEndT", "gcFlowNum"].forEach(function(id) { onEl(id, "input", renderActiveVLab); });

    bindRangeAndNumber("affWash", "affWashNum", renderActiveVLab);
    bindRangeAndNumber("affElute", "affEluteNum", renderActiveVLab);
    const AFF_SLIDER_RANGES = {
      his_ni: { wName: "Wash Concentration (mM)", wMin: 0, wMax: 80, wStep: 1, wDef: 20, eName: "Eluent Concentration (mM)", eMin: 50, eMax: 400, eStep: 5, eDef: 250 },
      gst:    { wName: "Wash Concentration (mM)", wMin: 0, wMax: 5,  wStep: 0.2, wDef: 1.0, eName: "Eluent Concentration (mM)", eMin: 5,  eMax: 25,  eStep: 0.5, eDef: 15 },
      igg:    { wName: "Wash Buffer (pH)",         wMin: 5.0, wMax: 7.4, wStep: 0.1, wDef: 6.5, eName: "Elution Buffer (pH)",     eMin: 2.6, eMax: 4.5, eStep: 0.1, eDef: 3.0 },
      cona:   { wName: "Wash Concentration (mM)", wMin: 0, wMax: 60, wStep: 1, wDef: 15, eName: "Eluent Concentration (mM)", eMin: 50, eMax: 300, eStep: 5, eDef: 200 }
    };
    onEl("affSystem", "change", function() {
      const key = document.getElementById("affSystem").value;
      const cfg = AFF_SLIDER_RANGES[key] || AFF_SLIDER_RANGES.his_ni;
      const wEl = document.getElementById("affWash"), wnEl = document.getElementById("affWashNum");
      const eEl = document.getElementById("affElute"), enEl = document.getElementById("affEluteNum");
      const wLbl = document.getElementById("affWashLabel"), eLbl = document.getElementById("affEluteLabel");
      if (wLbl) wLbl.textContent = cfg.wName;
      if (eLbl) eLbl.textContent = cfg.eName;
      if (wEl && wnEl) {
        wEl.min = String(cfg.wMin); wEl.max = String(cfg.wMax); wEl.step = String(cfg.wStep); wEl.value = String(cfg.wDef);
        wnEl.min = String(cfg.wMin); wnEl.max = String(cfg.wMax); wnEl.step = String(cfg.wStep); wnEl.value = String(cfg.wDef);
      }
      if (eEl && enEl) {
        eEl.min = String(cfg.eMin); eEl.max = String(cfg.eMax); eEl.step = String(cfg.eStep); eEl.value = String(cfg.eDef);
        enEl.min = String(cfg.eMin); enEl.max = String(cfg.eMax); enEl.step = String(cfg.eStep); enEl.value = String(cfg.eDef);
      }
      vlabState.ghost = null;
      syncVlabPinBtn();
      renderActiveVLab();
    });
    onEl("affElutionMode", "change", function() {
      vlabState.ghost = null;
      syncVlabPinBtn();
      renderActiveVLab();
    });
    onEl("affKd", "input", renderActiveVLab);

    bindRangeAndNumber("secUnkMw", "secUnkMwNum", renderActiveVLab);
    ["secResin", "secColVol", "secOligo"].forEach(function(id) {
      onEl(id, "change", function() {
        if (id === "secResin" || id === "secColVol") {
          vlabState.ghost = null;
          syncVlabPinBtn();
        }
        renderActiveVLab();
      });
    });
    onEl("secFlow", "input", renderActiveVLab);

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
      if (vlabState.titSub === "complex") {
        switchView("labassist");
        activateLabSubtab("technical", "water");
        return;
      }
      if (vlabState.titSub === "redox") {
        if (document.getElementById("titRedoxMode").value === "iodo") {
          switchView("labassist");
          activateLabSubtab("technical", "water");
        } else {
          activateVLab("electrochem");
        }
        return;
      }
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
        if (typeof affVizState !== "undefined") affVizState.autoCycle = true;
        if (typeof emSimState !== "undefined" && emSimState.ccReplayIdx >= 0) {
          emSimState.ccTrajFrames = emSimState.ccTrajFrames.slice(0, emSimState.ccReplayIdx + 1);
          emSimState.ccReplayIdx = -1;
        }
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

    onEl("vlabModeToggleBtn", "click", function() {
      vlabState.mode = vlabState.mode === "viz" ? "graph" : "viz";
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
      } else if (vlabState.active === "basics" && document.getElementById("view-labs")?.classList.contains("active")) {
        if (typeof syncBasicsBalanceDriftTimer === "function") syncBasicsBalanceDriftTimer();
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
    bindRangeAndNumber("emNanoAgg", "emNanoAggNum", onEmParamChange);
    ["emNanoMat", "emNanoExcite", "emNanoShell", "emNanoMetal"].forEach(function(id) {
      onEl(id, "change", onEmParamChange);
    });
    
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
    onEl("emGreenRespikeBtn", "click", function() {
      emSimState.photoC = 1.0;
      emSimState.photoHistory = [{ t: emSimState.t, c: 1.0 }];
      emSimState.photoDyes.forEach(function(d) { d.fade = 1.0; });
      onEmParamChange();
    });

    onEl("emCbMode", "change", function() {
      const isClick = document.getElementById("emCbMode").value === "click";
      document.getElementById("emCbClickBox").style.display = isClick ? "block" : "none";
      document.getElementById("emCbProtacBox").style.display = isClick ? "none" : "block";
      resetEmSimulation();
      onEmParamChange();
    });
    onEl("emCbClickType", "change", function() {
      const thptaWrap = document.getElementById("emCbThptaWrap");
      if (thptaWrap) thptaWrap.style.display = document.getElementById("emCbClickType").value === "cuaac" ? "flex" : "none";
      resetEmSimulation();
      onEmParamChange();
    });
    onEl("emCbEnv", "change", function() { resetEmSimulation(); onEmParamChange(); });
    onEl("emCbThpta", "change", function() { resetEmSimulation(); onEmParamChange(); });
    onEl("emCbResetRxnBtn", "click", function() { resetEmSimulation(); onEmParamChange(); });
    bindRangeAndNumber("emCbProbe", "emCbProbeNum", onEmParamChange);
    bindRangeAndNumber("emCbDose", "emCbDoseNum", onEmParamChange);
    onEl("emCbLinker", "change", onEmParamChange);
    onEl("emCompMode", "change", function() {
      const isMd = document.getElementById("emCompMode").value === "md";
      const mdBox = document.getElementById("emCompMdBox");
      if (mdBox) mdBox.style.display = isMd ? "block" : "none";
      initEmCompChem(!isMd);
      onEmParamChange();
    });
    onEl("emCompSys", "change", function() {
      initEmCompChem();
      onEmParamChange();
    });
    onEl("emCompSolv", "change", function() {
      const epsMap = { vacuum: "1.0", chloroform: "4.8", ethanol: "24.5", water: "78.4" };
      const val = epsMap[document.getElementById("emCompSolv").value];
      if (val) {
        document.getElementById("emCompEps").value = val;
        document.getElementById("emCompEpsNum").value = val;
      }
      onEmParamChange();
    });
    function onCompEpsSlide() {
      const solvSel = document.getElementById("emCompSolv");
      if (solvSel) solvSel.value = "custom";
      onEmParamChange();
    }
    bindRangeAndNumber("emCompEps", "emCompEpsNum", onCompEpsSlide);
    onEl("emCompEns", "change", function() {
      const isNvt = document.getElementById("emCompEns").value === "nvt";
      const tw = document.getElementById("emCompTempWrap");
      if (tw) tw.style.display = isNvt ? "block" : "none";
      onEmParamChange();
    });
    bindRangeAndNumber("emCompTemp", "emCompTempNum", onEmParamChange);
    bindRangeAndNumber("emCompDt", "emCompDtNum", onEmParamChange);
    ["emCompShowForces", "emCompShowHb", "emCompShowCharges"].forEach(function(id) {
      onEl(id, "change", onEmParamChange);
    });
    onEl("emCompDistortBtn", "click", function() {
      initEmCompChem(true);
      onEmParamChange();
    });
    onEl("emCompResetCamBtn", "click", function() {
      emSimState.ccYaw = 0.38;
      emSimState.ccPitch = 0.28;
      renderActiveVLab();
    });
    onEl("emCompReplay", "input", function(e) {
      const idx = parseInt(e.target.value, 10);
      if (vlabState.animPlaying) {
        vlabState.animPlaying = false;
        syncEmPlayBtn();
        if (vlabState.rafId) { cancelAnimationFrame(vlabState.rafId); vlabState.rafId = null; }
      }
      if (typeof loadCompReplayFrame === "function") loadCompReplayFrame(idx);
      vlabState.lastDomSyncMs = 0;
      renderActiveVLab();
    });
    function syncLabConceptPlacement() {
      const box = document.getElementById("labConceptBox");
      const grid = document.querySelector("#view-labs .lab-grid");
      const card = grid ? grid.querySelector(".canvas-card") : null;
      if (!box || !grid || !card) return;
      const isStacked = window.matchMedia("(max-width: 1080px)").matches;
      if (isStacked && box.parentElement !== grid) grid.appendChild(box);
      else if (!isStacked && box.parentElement !== card) card.appendChild(box);
      if (typeof syncVlabMobileShell === "function") syncVlabMobileShell();
    }
    syncLabConceptPlacement();
    let vlabResizeRaf = null;
    window.addEventListener("resize", function() {
      syncLabConceptPlacement();
      if (vlabResizeRaf) return;
      vlabResizeRaf = requestAnimationFrame(function() {
        vlabResizeRaf = null;
        if (document.getElementById("view-labs")?.classList.contains("active")) {
          resizeLabCanvas();
          renderActiveVLab();
        }
      });
    });
    
    const labSidebar = document.querySelector("#view-labs aside.org-sidebar");
    if (labSidebar && typeof MutationObserver === "function") {
      let readoutSyncQueued = false;
      const readoutObs = new MutationObserver(function(muts) {
        const hit = muts.some(function(m) {
          const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
          return el && el.closest(".result-banner");
        });
        if (!hit || readoutSyncQueued) return;
        readoutSyncQueued = true;
        requestAnimationFrame(function() {
          readoutSyncQueued = false;
          if (typeof syncVlabMobileReadout === "function") syncVlabMobileReadout();
        });
      });
      readoutObs.observe(labSidebar, { childList: true, subtree: true, characterData: true });
    }
    
    if (typeof setupBasicsLab === "function") setupBasicsLab();
    activateVLab("basics", "equip");
  }
