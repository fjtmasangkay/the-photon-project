"use strict";

/* =====================================================================
     4. LABASSIST TOOLKIT (HISTORY, STOICHIOMETRY, BUFFER, UNITS & CONSTANTS)
  ===================================================================== */
  const CALC_HISTORY_KEY = "photon_calc_history_v1";
  const MAX_VISIBLE_HISTORY = 7;
  let calcHistory = [];
  let calcHistoryShowAll = false;
  let restoreRrlFromSnapshot = null;
  let reloadRrlFromStorage = null;

  try {
    const savedHist = JSON.parse(localStorage.getItem(CALC_HISTORY_KEY) || "[]");
    if (Array.isArray(savedHist)) calcHistory = savedHist.slice(0, 25);
  } catch (e) {
    calcHistory = [];
  }

  function saveCalcHistory() {
    try {
      localStorage.setItem(CALC_HISTORY_KEY, JSON.stringify(calcHistory));
    } catch (e) {}
  }

  function logCalculation(toolTitle, summaryText, meta) {
    if (calcHistory.length > 0 && calcHistory[0].tool === toolTitle && calcHistory[0].text === summaryText) {
      return;
    }
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    calcHistory.unshift({ tool: toolTitle, text: summaryText, time: timeStr, meta: meta || null });
    if (calcHistory.length > 25) calcHistory.pop();
    saveCalcHistory();
    renderCalcHistory();
  }

  function renderCalcHistory() {
    const listEl = document.getElementById("calcHistoryList");
    if (!listEl) return;
    if (calcHistory.length === 0) {
      listEl.innerHTML = '<div style="font-size:0.78rem;color:var(--text-muted);">Run any LabAssist tool to log results here.</div>';
      return;
    }

    const visibleItems = calcHistoryShowAll ? calcHistory : calcHistory.slice(0, MAX_VISIBLE_HISTORY);
    const itemsHtml = visibleItems.map(function(item, idx) {
      const canRerun = item.meta && item.meta.type === "rrl" && (item.meta.snapshot || typeof item.meta.restore === "function");
      const rerunBtn = canRerun
        ? '<button type="button" class="btn-small" style="padding:1px 6px;font-size:0.66rem;" data-rerun-rrl="' + idx + '">Re-run</button>'
        : "";
      return '<div class="history-item">' +
        '<div class="history-item-head"><span>' + item.tool + " • " + item.time + '</span><span style="display:inline-flex;gap:4px;">' + rerunBtn + '<button type="button" class="btn-small" style="padding:1px 6px;font-size:0.66rem;" data-copy-hist="' + idx + '">Copy</button></span></div>' +
        '<div class="history-item-body">' + item.text + "</div>" +
      "</div>";
    }).join("");

    const hiddenCount = calcHistory.length - MAX_VISIBLE_HISTORY;
    const toggleHtml = hiddenCount > 0
      ? '<button type="button" class="secondary-btn" id="toggleHistoryMoreBtn" style="width:100%;padding:6px 10px;font-size:0.74rem;">' +
          (calcHistoryShowAll ? "Hide older logs ▴" : "Show " + hiddenCount + " older log" + (hiddenCount === 1 ? "" : "s") + " ▾") +
        "</button>"
      : "";

    listEl.innerHTML = itemsHtml + toggleHtml;
  }
  let activeTechDomain = "foods";
  const TECH_DOMAIN_META = {
    foods: { short: "Foods & Feeds", full: "Foods and Feeds (Proximate Analysis)" },
    fats: { short: "Fats & Oils", full: "Fats and Oils (Lipid Characterization)" },
    soil: { short: "Soil & Fertilizer", full: "Soil and Fertilizer Analysis" },
    water: { short: "Water Quality", full: "Water Quality Analysis (Wet Chemistry & Gravimetry)" }
  };

  function activateTechDomain(domain) {
    if (!TECH_DOMAIN_META[domain]) domain = "foods";
    activeTechDomain = domain;
    const meta = TECH_DOMAIN_META[domain];

    const lbl = document.getElementById("techTabLabel");
    if (lbl) lbl.textContent = "Technical Analysis: " + meta.short;
    const heading = document.getElementById("techDomainHeading");
    if (heading) heading.textContent = meta.full;

    document.querySelectorAll("#techSubtabMenu [data-tech-domain]").forEach(function(b) {
      b.classList.toggle("active", b.dataset.techDomain === domain);
    });
    document.querySelectorAll("#techDomainPills [data-tech-domain]").forEach(function(b) {
      b.classList.toggle("active", b.dataset.techDomain === domain);
    });
    document.querySelectorAll("#subtab-technical .tech-domain-section").forEach(function(sec) {
      sec.classList.toggle("active", sec.id === "tech-domain-" + domain);
    });
  }

  let activeOtherDomain = "ice";
  const OTHER_DOMAIN_META = {
  ice: { short: "ICE & Equilibrium", full: "ICE Table &amp; Equilibrium" },
  ksp: { short: "Solubility", full: "K<sub>sp</sub> &amp; Solubility" },
  kinetics: { short: "Rate Law", full: "Rate Law &amp; Arrhenius" },
  colligative: { short: "Colligative", full: "Colligative Properties" },
  polarimetry: { short: "Polarimetry", full: "Polarimetry" },
  physical: { short: "Phys. Chem", full: "Physical Chemistry" },  
  inorganic: { short: "Inorganic", full: "Inorganic Chemistry &amp; Solid State" },
  green: { short: "Green Chem", full: "Green Chemistry Metrics" }
};
  
  function activateOtherDomain(domain) {
    if (!OTHER_DOMAIN_META[domain]) domain = "ice";
    activeOtherDomain = domain;
    const meta = OTHER_DOMAIN_META[domain];

    const lbl = document.getElementById("otherTabLabel");
    if (lbl) lbl.textContent = "Other Calculators: " + meta.short;
    const heading = document.getElementById("otherDomainHeading");
    if (heading) heading.innerHTML = meta.full;

    document.querySelectorAll("#otherSubtabMenu [data-other-domain]").forEach(function(b) {
      b.classList.toggle("active", b.dataset.otherDomain === domain);
    });
    document.querySelectorAll("#otherDomainPills [data-other-domain]").forEach(function(b) {
      b.classList.toggle("active", b.dataset.otherDomain === domain);
    });
    document.querySelectorAll("#subtab-othercalc .tech-domain-section").forEach(function(sec) {
      sec.classList.toggle("active", sec.id === "other-domain-" + domain);
    });
  }

  let activeOrgChemDomain = "mech";
  const ORGCHEM_DOMAIN_META = {
    mech: "Reaction Predictor",
    cip: "CIP Priority Ranker (R/S & E/Z)",
    fischer: "Fischer & Haworth Projection Converter",
    chair: "Chair Conformation & Newman Projection"
  };

  const ORGCHEM_SHORT_META = {
    mech: "Reaction Predictor",
    cip: "CIP Priority",
    fischer: "Fischer & Haworth",
    chair: "Chair & Newman"
  };

  function activateOrgChemDomain(domain) {
    if (!ORGCHEM_DOMAIN_META[domain]) domain = "mech";
    activeOrgChemDomain = domain;
    const heading = document.getElementById("orgChemDomainHeading");
    if (heading) heading.textContent = ORGCHEM_DOMAIN_META[domain];
    const lbl = document.getElementById("orgChemTabLabel");
    if (lbl) lbl.textContent = "OrgChem: " + (ORGCHEM_SHORT_META[domain] || ORGCHEM_DOMAIN_META[domain]);

    document.querySelectorAll("#orgChemSubtabMenu [data-orgchem-domain]").forEach(function(b) {
      b.classList.toggle("active", b.dataset.orgchemDomain === domain);
    });
    document.querySelectorAll("#orgChemDomainPills [data-orgchem-domain]").forEach(function(b) {
      b.classList.toggle("active", b.dataset.orgchemDomain === domain);
    });
    document.querySelectorAll("#subtab-orgchem .tech-domain-section").forEach(function(sec) {
      sec.classList.toggle("active", sec.id === "orgchem-domain-" + domain);
    });
  }
  
  function activateLabSubtab(subtabId, subDomain) {
    if (subtabId === "balancer" || subtabId === "yield") subtabId = "stoichiometry";
    if (subtabId === "proximate") { subtabId = "technical"; subDomain = subDomain || "foods"; }
    if (subtabId === "fats") { subtabId = "technical"; subDomain = subDomain || "fats"; }

    if (subtabId === "technical" && !document.getElementById("subtab-technical")) {
      const legacyId = subDomain === "fats" ? "fats" : "proximate";
      document.querySelectorAll("#labSubtabs .subtab-btn").forEach(function(b) {
        b.classList.toggle("active", b.id === "techSubtabBtn");
      });
      document.querySelectorAll("#view-labassist .tool-panel").forEach(function(p) {
        p.classList.toggle("active", p.id === "subtab-" + legacyId);
      });
      activeTechDomain = subDomain || "foods";
      const lbl = document.getElementById("techTabLabel");
      if (lbl && TECH_DOMAIN_META[activeTechDomain]) {
        lbl.textContent = "Technical Analysis: " + TECH_DOMAIN_META[activeTechDomain].short;
      }
      return;
    }
    
    document.querySelectorAll("#labSubtabs .subtab-btn").forEach(function(b) {
      const matchesDirect = b.dataset.subtab === subtabId;
      const matchesTech = subtabId === "technical" && b.id === "techSubtabBtn";
      const matchesOther = subtabId === "othercalc" && b.id === "otherSubtabBtn";
      const matchesOrgChem = subtabId === "orgchem" && b.id === "orgChemSubtabBtn";
      b.classList.toggle("active", matchesDirect || matchesTech || matchesOther || matchesOrgChem);
    });
    document.querySelectorAll("#view-labassist .tool-panel").forEach(function(p) {
      p.classList.toggle("active", p.id === "subtab-" + subtabId);
    });

    if (subtabId === "technical") {
      activateTechDomain(subDomain || activeTechDomain);
    } else if (subtabId === "othercalc") {
      activateOtherDomain(subDomain || activeOtherDomain);
    } else if (subtabId === "orgchem") {
      activateOrgChemDomain(subDomain || activeOrgChemDomain);
    } 
    const orgLbl = document.getElementById("orgChemTabLabel");
    const techLbl = document.getElementById("techTabLabel");
    const otherLbl = document.getElementById("otherTabLabel");
    if (orgLbl && subtabId !== "orgchem") orgLbl.textContent = "OrgChem";
    if (techLbl && subtabId !== "technical") techLbl.textContent = "Technical Analysis";
    if (otherLbl && subtabId !== "othercalc") otherLbl.textContent = "Other Calculators";

    if (subtabId === "technical") {
      activateTechDomain(subDomain || activeTechDomain);
    } else if (subtabId === "othercalc") {
      activateOtherDomain(subDomain || activeOtherDomain);
    } else if (subtabId === "orgchem") {
      activateOrgChemDomain(subDomain || activeOrgChemDomain);
    }
  }

  function gcd(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    while (b !== 0) { const t = b; b = a % b; a = t; }
    return a || 1;
  }

  let currentBalancedData = null;
  let currentStoichMeta = { minExtent: 0, limitingSpecies: null };
  let onStoichUpdated = null;

  function balanceChemicalEquation(rawEq) {
    const arrowParts = rawEq.split(/->|=>|→|=/);
    if (arrowParts.length !== 2) return { ok: false, msg: "Separate reactants and products with '->' or '='." };
    const reactants = arrowParts[0].split("+").map(function(s) { return s.trim(); }).filter(Boolean);
    const products = arrowParts[1].split("+").map(function(s) { return s.trim(); }).filter(Boolean);
    if (!reactants.length || !products.length) return { ok: false, msg: "Provide reactants and products." };

    const species = reactants.concat(products);
    const parsed = [];
    const initCoeffs = [];
    const elemSet = new Set();

    for (let i = 0; i < species.length; i++) {
      const mLead = species[i].match(/^(\d+)\s*(.+)$/);
      const initC = mLead ? parseInt(mLead[1], 10) : 1;
      const sp = mLead ? mLead[2].trim() : species[i];
      const counts = parseSubCounts(sp);
      if (!counts || Object.keys(counts).length === 0) return { ok: false, msg: "Unrecognized formula: " + species[i] };
      const mwRes = calculateMolarMass(sp);
      initCoeffs.push(initC);
      parsed.push({ formula: sp, displayFormula: formatChemFormula(sp), counts: counts, mw: mwRes.ok ? mwRes.mass : 0, isReactant: i < reactants.length });
      Object.keys(counts).forEach(function(el) { elemSet.add(el); });
    }

    const elements = Array.from(elemSet);
    const rows = elements.length;
    const cols = species.length;

    function isBalancedBy(coeffsArr) {
      return coeffsArr.every(function(c) { return c > 0; }) && elements.every(function(el) {
        let sum = 0;
        for (let c = 0; c < cols; c++) {
          const cnt = parsed[c].counts[el] || 0;
          sum += (parsed[c].isReactant ? cnt : -cnt) * coeffsArr[c];
        }
        return Math.abs(sum) < 1e-6;
      });
    }

    const M = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      const el = elements[r];
      for (let c = 0; c < cols; c++) {
        const val = parsed[c].counts[el] || 0;
        row.push(c < reactants.length ? val : -val);
      }
      M.push(row);
    }

    let lead = 0;
    const pivotCols = [];
    for (let r = 0; r < rows && lead < cols; r++) {
      let i = r;
      while (Math.abs(M[i][lead]) < 1e-9) {
        i++;
        if (i === rows) {
          i = r;
          lead++;
          if (lead === cols) break;
        }
      }
      if (lead === cols) break;
      const tmp = M[i]; M[i] = M[r]; M[r] = tmp;
      const div = M[r][lead];
      for (let j = 0; j < cols; j++) M[r][j] /= div;
      for (let k = 0; k < rows; k++) {
        if (k !== r) {
          const factor = M[k][lead];
          for (let j = 0; j < cols; j++) M[k][j] -= factor * M[r][j];
        }
      }
      pivotCols.push(lead);
      lead++;
    }

    const freeCols = [];
    for (let c = 0; c < cols; c++) {
      if (pivotCols.indexOf(c) === -1) freeCols.push(c);
    }
    if (freeCols.length === 0) return { ok: false, msg: "No positive integer balance found." };

    let coeffs = null;
    if (freeCols.length === 1) {
      const freeCol = freeCols[0];
      const vec = new Array(cols).fill(0);
      vec[freeCol] = 1;
      for (let r = 0; r < pivotCols.length; r++) vec[pivotCols[r]] = -M[r][freeCol];

      let scale = 1;
      for (let d = 1; d <= 1000; d++) {
        let allInt = true;
        for (let c = 0; c < cols; c++) {
          if (Math.abs(vec[c] * d - Math.round(vec[c] * d)) > 1e-5) { allInt = false; break; }
        }
        if (allInt) { scale = d; break; }
      }
      coeffs = vec.map(function(v) { return Math.round(v * scale); });
    } else if (isBalancedBy(initCoeffs)) {
      coeffs = initCoeffs.slice();
    } else if (freeCols.length === 2) {
      let bestSum = Infinity;
      for (let k1 = 1; k1 <= 8; k1++) {
        for (let k2 = 1; k2 <= 8; k2++) {
          const vec = new Array(cols).fill(0);
          vec[freeCols[0]] = k1;
          vec[freeCols[1]] = k2;
          for (let r = 0; r < pivotCols.length; r++) {
            vec[pivotCols[r]] = -(M[r][freeCols[0]] * k1 + M[r][freeCols[1]] * k2);
          }
          if (vec.every(function(v) { return v > 1e-5 && Math.abs(v - Math.round(v)) < 1e-5; })) {
            const cand = vec.map(function(v) { return Math.round(v); });
            const sum = cand.reduce(function(a, b) { return a + b; }, 0);
            if (sum < bestSum) { bestSum = sum; coeffs = cand; }
          }
        }
      }
    }

    if (!coeffs || coeffs.some(function(v) { return v <= 0; })) {
      return { ok: false, msg: "No unique integer balance found." };
    }

    let g = coeffs[0];
    for (let c = 1; c < cols; c++) g = gcd(g, coeffs[c]);
    const finalCoeffs = coeffs.map(function(v) { return v / g; });

    parsed.forEach(function(item, idx) { item.coeff = finalCoeffs[idx]; });

    const leftStr = parsed.filter(function(p) { return p.isReactant; }).map(function(p) {
      return (p.coeff > 1 ? p.coeff + " " : "") + p.displayFormula;
    }).join(" + ");

    const rightStr = parsed.filter(function(p) { return !p.isReactant; }).map(function(p) {
      return (p.coeff > 1 ? p.coeff + " " : "") + p.displayFormula;
    }).join(" + ");

    return { ok: true, text: leftStr + " → " + rightStr, species: parsed };
  }

  function formatIonicDisplay(baseFormula, charge) {
    const f = formatChemFormula(baseFormula);
    if (!charge) return f;
    const absC = Math.abs(charge);
    const sign = charge > 0 ? "⁺" : "⁻";
    return f + (absC > 1 ? toSuperscriptStr(String(absC)) : "") + sign;
  }

  function parseIonicSpecies(rawTerm) {
    let s = String(rawTerm || "").trim()
      .replace(/−/g, "-")
      .replace(/\((?:aq|s|l|g)\)\s*$/i, "")
      .replace(/\s+/g, "");
    if (!s) return null;

    if (/^(?:e-?|e\^-)$/i.test(s)) {
      return { base: "e", displayFormula: "e⁻", counts: {}, charge: -1, mw: 0, isElectron: true };
    }

    let charge = 0;
    let base = s;

    // 1. Explicit caret charge: e.g., Cr2O7^2-, Fe^3+, SO4^+2
    const caretM = s.match(/^(.+?)\^([+-]?\d+|\d*[+-])$/);
    if (caretM) {
      base = caretM[1];
      const cRaw = caretM[2];
      if (cRaw === "+") charge = 1;
      else if (cRaw === "-") charge = -1;
      else if (/^\d+[+-]$/.test(cRaw)) charge = (cRaw.endsWith("-") ? -1 : 1) * parseInt(cRaw.slice(0, -1), 10);
      else charge = parseInt(cRaw, 10);
    } else {
      // 2. Trailing +/- followed by digit: e.g., SO4-2, Fe+2
      const signNumM = s.match(/^(.+?)([+-])(\d+)$/);
      if (signNumM) {
        base = signNumM[1];
        charge = (signNumM[2] === "-" ? -1 : 1) * parseInt(signNumM[3], 10);
      } else {
        // 3. Monatomic ion with digit before +/-: e.g., Fe2+, Cu2+, Cr3+, S2-
        const monoM = s.match(/^([A-Z][a-z]?)([2-7])([+-])$/);
        if (monoM && ELEMENT_BY_SYMBOL[monoM[1]]) {
          base = monoM[1];
          charge = (monoM[3] === "-" ? -1 : 1) * parseInt(monoM[2], 10);
        } else if (/[+-]$/.test(s)) {
          base = s.slice(0, -1);
          charge = s.endsWith("-") ? -1 : 1;
        }
      }
    }

    base = base.replace(/\((?:aq|s|l|g)\)$/i, "");
    const counts = parseSubCounts(base);
    if (!counts || Object.keys(counts).length === 0) return null;
    const mwRes = calculateMolarMass(base);
    return {
      formula: base + (charge ? (charge > 0 ? "+" : "-") + (Math.abs(charge) > 1 ? Math.abs(charge) : "") : ""),
      base: base,
      displayFormula: formatIonicDisplay(base, charge),
      counts: counts,
      charge: charge,
      mw: mwRes.ok ? mwRes.mass : 0
    };
  }

  function isPureMediumSpecies(sp) {
    const c = sp.counts;
    const keys = Object.keys(c);
    if (sp.charge === 0 && keys.length === 2 && c.H === 2 && c.O === 1) return "H2O";
    if (sp.charge === 1 && keys.length === 1 && c.H === 1) return "H+";
    if (sp.charge === -1 && keys.length === 2 && c.O === 1 && c.H === 1) return "OH-";
    if (sp.isElectron) return "e-";
    return null;
  }

  function formatHalfSide(items) {
    return items.map(function(it) {
      return (it.coeff > 1 ? it.coeff + " " : "") + it.displayFormula;
    }).join(" + ");
  }

  function balanceSingleHalfAcidic(rSp, pSp) {
    const rKeys = Object.keys(rSp.counts).filter(function(k) { return k !== "H" && k !== "O"; });
    const pKeys = Object.keys(pSp.counts).filter(function(k) { return k !== "H" && k !== "O"; });
    let keyEl = rKeys.find(function(k) { return pKeys.indexOf(k) !== -1; });
    if (!keyEl) {
      const rAll = Object.keys(rSp.counts);
      const pAll = Object.keys(pSp.counts);
      keyEl = rAll.find(function(k) { return pAll.indexOf(k) !== -1; });
    }
    if (!keyEl) return null;

    const cR0 = rSp.counts[keyEl] || 0;
    const cP0 = pSp.counts[keyEl] || 0;
    if (!cR0 || !cP0) return null;

    const g0 = gcd(cR0, cP0);
    const cR = cP0 / g0;
    const cP = cR0 / g0;

    // Verify all non-H, non-O elements match between cR*rSp and cP*pSp
    const nonHO = new Set(rKeys.concat(pKeys));
    for (const el of nonHO) {
      if (Math.abs((rSp.counts[el] || 0) * cR - (pSp.counts[el] || 0) * cP) > 1e-6) return null;
    }

    const dO = (pSp.counts.O || 0) * cP - (rSp.counts.O || 0) * cR;
    const h2oL = dO > 0 ? dO : 0;
    const h2oR = dO < 0 ? -dO : 0;

    const dH = ((pSp.counts.H || 0) * cP + 2 * h2oR) - ((rSp.counts.H || 0) * cR + 2 * h2oL);
    const hPlusL = dH > 0 ? dH : 0;
    const hPlusR = dH < 0 ? -dH : 0;

    const qL = rSp.charge * cR + hPlusL;
    const qR = pSp.charge * cP + hPlusR;
    const neDiff = qL - qR; // >0 => reduction (e- on left); <0 => oxidation (e- on right)

    return {
      rSp: rSp, pSp: pSp, cR: cR, cP: cP,
      h2oL: h2oL, h2oR: h2oR,
      hPlusL: hPlusL, hPlusR: hPlusR,
      eL: neDiff > 0 ? neDiff : 0,
      eR: neDiff < 0 ? -neDiff : 0,
      nElectrons: Math.abs(neDiff),
      isReduction: neDiff > 0,
      isOxidation: neDiff < 0
    };
  }

  function convertHalfToBasic(hr) {
    let h2oL = hr.h2oL, h2oR = hr.h2oR;
    let ohL = 0, ohR = 0;
    if (hr.hPlusL > 0) {
      ohR += hr.hPlusL;
      h2oL += hr.hPlusL;
    }
    if (hr.hPlusR > 0) {
      ohL += hr.hPlusR;
      h2oR += hr.hPlusR;
    }
    const minW = Math.min(h2oL, h2oR);
    h2oL -= minW; h2oR -= minW;
    const minOh = Math.min(ohL, ohR);
    ohL -= minOh; ohR -= minOh;

    return {
      rSp: hr.rSp, pSp: hr.pSp, cR: hr.cR, cP: hr.cP,
      h2oL: h2oL, h2oR: h2oR,
      hPlusL: 0, hPlusR: 0,
      ohL: ohL, ohR: ohR,
      eL: hr.eL, eR: hr.eR,
      nElectrons: hr.nElectrons,
      isReduction: hr.isReduction,
      isOxidation: hr.isOxidation
    };
  }

  function formatHalfEquation(hr, medium) {
    const left = [{ coeff: hr.cR, displayFormula: hr.rSp.displayFormula }];
    const right = [{ coeff: hr.cP, displayFormula: hr.pSp.displayFormula }];
    if (hr.h2oL > 0) left.push({ coeff: hr.h2oL, displayFormula: "H₂O" });
    if (hr.h2oR > 0) right.push({ coeff: hr.h2oR, displayFormula: "H₂O" });
    if (medium === "acidic") {
      if (hr.hPlusL > 0) left.push({ coeff: hr.hPlusL, displayFormula: "H⁺" });
      if (hr.hPlusR > 0) right.push({ coeff: hr.hPlusR, displayFormula: "H⁺" });
    } else {
      if (hr.ohL > 0) left.push({ coeff: hr.ohL, displayFormula: "OH⁻" });
      if (hr.ohR > 0) right.push({ coeff: hr.ohR, displayFormula: "OH⁻" });
    }
    if (hr.eL > 0) left.push({ coeff: hr.eL, displayFormula: "e⁻" });
    if (hr.eR > 0) right.push({ coeff: hr.eR, displayFormula: "e⁻" });
    return formatHalfSide(left) + " → " + formatHalfSide(right);
  }

  function balanceRedoxByMatrix(rCore, pCore, medium) {
    const H2O_SP = { formula: "H2O", base: "H2O", displayFormula: "H₂O", counts: { H: 2, O: 1 }, charge: 0, mw: 18.015 };
    const ION_SP = medium === "basic"
      ? { formula: "OH-", base: "OH", displayFormula: "OH⁻", counts: { O: 1, H: 1 }, charge: -1, mw: 17.007 }
      : { formula: "H+", base: "H", displayFormula: "H⁺", counts: { H: 1 }, charge: 1, mw: 1.008 };

    const allSpecies = rCore.map(function(s) { return Object.assign({}, s, { sideSign: 1 }); })
      .concat(pCore.map(function(s) { return Object.assign({}, s, { sideSign: -1 }); }))
      .concat([Object.assign({}, H2O_SP, { sideSign: 1, isMedium: true }), Object.assign({}, ION_SP, { sideSign: 1, isMedium: true })]);

    const elemSet = new Set(["H", "O"]);
    allSpecies.forEach(function(sp) { Object.keys(sp.counts).forEach(function(el) { elemSet.add(el); }); });
    const elements = Array.from(elemSet);
    const rows = elements.length + 1;
    const cols = allSpecies.length;

    const M = [];
    for (let r = 0; r < elements.length; r++) {
      const el = elements[r];
      const row = [];
      for (let c = 0; c < cols; c++) row.push((allSpecies[c].counts[el] || 0) * allSpecies[c].sideSign);
      M.push(row);
    }
    const chgRow = [];
    for (let c = 0; c < cols; c++) chgRow.push(allSpecies[c].charge * allSpecies[c].sideSign);
    M.push(chgRow);

    let lead = 0;
    const pivotCols = [];
    for (let r = 0; r < rows && lead < cols; r++) {
      let i = r;
      while (Math.abs(M[i][lead]) < 1e-9) {
        i++;
        if (i === rows) {
          i = r;
          lead++;
          if (lead === cols) break;
        }
      }
      if (lead === cols) break;
      const tmp = M[i]; M[i] = M[r]; M[r] = tmp;
      const div = M[r][lead];
      for (let j = 0; j < cols; j++) M[r][j] /= div;
      for (let k = 0; k < rows; k++) {
        if (k !== r) {
          const factor = M[k][lead];
          for (let j = 0; j < cols; j++) M[k][j] -= factor * M[r][j];
        }
      }
      pivotCols.push(lead);
      lead++;
    }

    const freeCols = [];
    for (let c = 0; c < cols; c++) { if (pivotCols.indexOf(c) === -1) freeCols.push(c); }
    if (freeCols.length !== 1) return null;

    const vec = new Array(cols).fill(0);
    vec[freeCols[0]] = 1;
    for (let r = 0; r < pivotCols.length; r++) vec[pivotCols[r]] = -M[r][freeCols[0]];

    if (vec[0] < 0) {
      for (let c = 0; c < cols; c++) vec[c] = -vec[c];
    }

    let scale = 1;
    for (let d = 1; d <= 1000; d++) {
      let allInt = true;
      for (let c = 0; c < cols; c++) {
        if (Math.abs(vec[c] * d - Math.round(vec[c] * d)) > 1e-5) { allInt = false; break; }
      }
      if (allInt) { scale = d; break; }
    }
    const coeffs = vec.map(function(v) { return Math.round(v * scale); });
    const coreCount = rCore.length + pCore.length;
    for (let c = 0; c < coreCount; c++) {
      if (coeffs[c] <= 0) return null;
    }

    let g = 0;
    coeffs.forEach(function(v) { if (v !== 0) g = g ? gcd(g, Math.abs(v)) : Math.abs(v); });
    if (!g) return null;
    const finalCoeffs = coeffs.map(function(v) { return v / g; });

    const outSpecies = [];
    for (let c = 0; c < cols; c++) {
      const val = finalCoeffs[c];
      if (val === 0) continue;
      const sp = allSpecies[c];
      const isReact = sp.isMedium ? (val > 0) : (sp.sideSign === 1);
      outSpecies.push({
        formula: sp.formula,
        displayFormula: sp.displayFormula,
        counts: sp.counts,
        charge: sp.charge,
        mw: sp.mw,
        coeff: Math.abs(val),
        isReactant: isReact
      });
    }
    return outSpecies;
  }

  function balanceRedoxEquation(rawEq, medium) {
    const arrowParts = rawEq.split(/->|=>|→|=/);
    if (arrowParts.length !== 2) return { ok: false, msg: "Separate reactants and products with '->' or '='." };
    const rTerms = arrowParts[0].split(/\s*\+\s*|\s+(?=[A-Z])/).filter(Boolean);
    const pTerms = arrowParts[1].split(/\s*\+\s*|\s+(?=[A-Z])/).filter(Boolean);

    function splitSideTerms(str) {
      return str.split(/\s+\+\s+|(?<=[A-Za-z0-9)^])\+(?=[A-Z(])/).map(function(s) { return s.trim(); }).filter(Boolean);
    }
    const rListRaw = splitSideTerms(arrowParts[0]);
    const pListRaw = splitSideTerms(arrowParts[1]);
    if (!rListRaw.length || !pListRaw.length) return { ok: false, msg: "Provide reactants and products." };

    const rParsed = [], pParsed = [];
    for (let i = 0; i < rListRaw.length; i++) {
      const sp = parseIonicSpecies(rListRaw[i]);
      if (!sp) return { ok: false, msg: "Unrecognized formula or charge: " + rListRaw[i] };
      if (!isPureMediumSpecies(sp)) rParsed.push(sp);
    }
    for (let i = 0; i < pListRaw.length; i++) {
      const sp = parseIonicSpecies(pListRaw[i]);
      if (!sp) return { ok: false, msg: "Unrecognized formula or charge: " + pListRaw[i] };
      if (!isPureMediumSpecies(sp)) pParsed.push(sp);
    }

    if (!rParsed.length || !pParsed.length) {
      return { ok: false, msg: "Include the oxidized/reduced species (H⁺, OH⁻, and H₂O are added automatically)." };
    }

    let pairs = null;
    if (rParsed.length === 2 && pParsed.length === 2) {
      const sharesNonHO = function(a, b) {
        return Object.keys(a.counts).some(function(k) { return k !== "H" && k !== "O" && b.counts[k]; });
      };
      if (sharesNonHO(rParsed[0], pParsed[0]) || (!sharesNonHO(rParsed[0], pParsed[1]) && sharesNonHO(rParsed[1], pParsed[1]))) {
        pairs = [[rParsed[0], pParsed[0]], [rParsed[1], pParsed[1]]];
      } else {
        pairs = [[rParsed[0], pParsed[1]], [rParsed[1], pParsed[0]]];
      }
    } else if (rParsed.length === 1 && pParsed.length === 2) {
      const shares0 = Object.keys(rParsed[0].counts).some(function(k) { return k !== "H" && k !== "O" && pParsed[0].counts[k]; });
      const shares1 = Object.keys(rParsed[0].counts).some(function(k) { return k !== "H" && k !== "O" && pParsed[1].counts[k]; });
      if (shares0 && shares1) {
        pairs = [[rParsed[0], pParsed[0]], [rParsed[0], pParsed[1]]];
      } else if (shares0 && !shares1 && Object.keys(pParsed[1].counts).every(function(k) { return k === "H" || k === "O"; })) {
        const medR = pParsed[1].counts.O ? { formula: "H2O", base: "H2O", displayFormula: "H₂O", counts: { H: 2, O: 1 }, charge: 0, mw: 18.015 } : { formula: "H+", base: "H", displayFormula: "H⁺", counts: { H: 1 }, charge: 1, mw: 1.008 };
        pairs = [[rParsed[0], pParsed[0]], [medR, pParsed[1]]];
      }
    } else if (rParsed.length === 2 && pParsed.length === 1) {
      const shares0 = Object.keys(rParsed[0].counts).some(function(k) { return k !== "H" && k !== "O" && pParsed[0].counts[k]; });
      const shares1 = Object.keys(rParsed[1].counts).some(function(k) { return k !== "H" && k !== "O" && pParsed[0].counts[k]; });
      if (shares0 && shares1) {
        pairs = [[rParsed[0], pParsed[0]], [rParsed[1], pParsed[0]]];
      }
    }

    if (pairs) {
      const h1Acid = balanceSingleHalfAcidic(pairs[0][0], pairs[0][1]);
      const h2Acid = balanceSingleHalfAcidic(pairs[1][0], pairs[1][1]);
      if (h1Acid && h2Acid && ((h1Acid.isOxidation && h2Acid.isReduction) || (h1Acid.isReduction && h2Acid.isOxidation))) {
        const h1 = medium === "basic" ? convertHalfToBasic(h1Acid) : h1Acid;
        const h2 = medium === "basic" ? convertHalfToBasic(h2Acid) : h2Acid;
        const oxH = h1.isOxidation ? h1 : h2;
        const redH = h1.isReduction ? h1 : h2;

        const gE = gcd(oxH.nElectrons, redH.nElectrons);
        const multOx = redH.nElectrons / gE;
        const multRed = oxH.nElectrons / gE;
        const totalE = oxH.nElectrons * multOx;

        const netMap = {};
        function addToNet(sp, deltaCoeff) {
          if (!deltaCoeff) return;
          const key = sp.base + "|" + sp.charge;
          if (!netMap[key]) netMap[key] = { sp: sp, net: 0 };
          netMap[key].net += deltaCoeff;
        }
        const H2O_SP = { formula: "H2O", base: "H2O", displayFormula: "H₂O", counts: { H: 2, O: 1 }, charge: 0, mw: 18.015 };
        const HP_SP = { formula: "H+", base: "H", displayFormula: "H⁺", counts: { H: 1 }, charge: 1, mw: 1.008 };
        const OH_SP = { formula: "OH-", base: "OH", displayFormula: "OH⁻", counts: { O: 1, H: 1 }, charge: -1, mw: 17.007 };

        [[oxH, multOx], [redH, multRed]].forEach(function(item) {
          const h = item[0], m = item[1];
          addToNet(h.rSp, h.cR * m);
          addToNet(h.pSp, -h.cP * m);
          addToNet(H2O_SP, (h.h2oL - h.h2oR) * m);
          if (medium === "acidic") addToNet(HP_SP, (h.hPlusL - h.hPlusR) * m);
          else addToNet(OH_SP, ((h.ohL || 0) - (h.ohR || 0)) * m);
        });

        const rawNet = Object.values(netMap).filter(function(entry) { return entry.net !== 0; });
        let finalG = 0;
        rawNet.forEach(function(entry) { finalG = finalG ? gcd(finalG, Math.abs(entry.net)) : Math.abs(entry.net); });
        finalG = finalG || 1;

        const finalSpecies = rawNet.map(function(entry) {
          return {
            formula: entry.sp.formula,
            displayFormula: entry.sp.displayFormula,
            counts: entry.sp.counts,
            charge: entry.sp.charge,
            mw: entry.sp.mw,
            coeff: Math.abs(entry.net) / finalG,
            isReactant: entry.net > 0
          };
        });

        const leftStr = formatHalfSide(finalSpecies.filter(function(s) { return s.isReactant; }));
        const rightStr = formatHalfSide(finalSpecies.filter(function(s) { return !s.isReactant; }));

        return {
          ok: true,
          text: leftStr + " → " + rightStr,
          species: finalSpecies,
          redoxSteps: {
            medium: medium,
            oxHalf: formatHalfEquation(oxH, medium),
            redHalf: formatHalfEquation(redH, medium),
            multOx: multOx,
            multRed: multRed,
            totalE: totalE
          }
        };
      }
    }

    // Matrix fallback (handles multi-product / poly-element redox equations)
    const matSpecies = balanceRedoxByMatrix(rParsed, pParsed, medium);
    if (!matSpecies) {
      return { ok: false, msg: "Could not balance redox equation. Check element symbols, charges (e.g., Cr2O7^2-, Fe2+), and ensure both oxidation & reduction occur." };
    }
    const leftStr = formatHalfSide(matSpecies.filter(function(s) { return s.isReactant; }));
    const rightStr = formatHalfSide(matSpecies.filter(function(s) { return !s.isReactant; }));
    return {
      ok: true,
      text: leftStr + " → " + rightStr,
      species: matSpecies,
      redoxSteps: {
        medium: medium,
        matrixNote: "Balanced via element + net-charge conservation in " + (medium === "basic" ? "basic (OH⁻ / H₂O)" : "acidic (H⁺ / H₂O)") + " medium."
      }
    };
  }

  function renderStoichTable(speciesList) {
    const wrap = document.getElementById("stoichTableContainer");
    if (!wrap || !speciesList) return;
    currentBalancedData = speciesList;
    const rowsHtml = speciesList.map(function(sp, idx) {
      const defMass = sp.isReactant ? (idx === 0 ? "10.00" : "8.00") : "0.00";
      return '<tr data-sp-idx="' + idx + '">' +
        "<td><strong>" + sp.coeff + " " + sp.displayFormula + "</strong> (" + (sp.isReactant ? "Reactant" : "Product") + ")</td>" +
        "<td>" + sp.mw.toFixed(3) + "</td>" +
        '<td>' + (sp.isReactant ? '<input type="number" class="input-box stoich-mass-in" style="width:92px;padding:4px 6px;" value="' + defMass + '" step="any">' : "—") + "</td>" +
        '<td class="stoich-mol-cell">—</td>' +
        '<td class="stoich-theo-cell">—</td>' +
      "</tr>";
    }).join("");

    wrap.innerHTML =
      '<div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;color:var(--text-secondary);">Stoichiometry Table (edit masses in g)</div>' +
      '<table class="stoich-table"><thead><tr><th>Species</th><th>MW (g/mol)</th><th>Mass (g)</th><th>Moles</th><th>Status / Yield</th></tr></thead><tbody>' +
      rowsHtml + "</tbody></table>";
    wrap.querySelectorAll(".stoich-mass-in").forEach(function(inp) {
      inp.addEventListener("input", updateStoichCalculations);
    });
    updateStoichCalculations();
  }

  function updateStoichCalculations() {
    const wrap = document.getElementById("stoichTableContainer");
    if (!wrap || !currentBalancedData) return;
    const rows = wrap.querySelectorAll("tbody tr");
    let minExtent = Infinity;
    let limitingIdx = -1;

    rows.forEach(function(row, idx) {
      const sp = currentBalancedData[idx];
      if (!sp.isReactant) return;
      const inp = row.querySelector(".stoich-mass-in");
      const mass = Math.max(0, parseFloat(inp ? inp.value : "0") || 0);
      const mol = sp.mw > 0 ? mass / sp.mw : 0;
      const extent = mol / sp.coeff;
      if (extent < minExtent) {
        minExtent = extent;
        limitingIdx = idx;
      }
    });

    if (!Number.isFinite(minExtent)) minExtent = 0;
    currentStoichMeta = {
      minExtent: minExtent,
      limitingSpecies: limitingIdx >= 0 ? currentBalancedData[limitingIdx] : null
    };

    rows.forEach(function(row, idx) {
      const sp = currentBalancedData[idx];
      row.classList.toggle("stoich-limiting", idx === limitingIdx && minExtent > 0);
      const molCell = row.querySelector(".stoich-mol-cell");
      const theoCell = row.querySelector(".stoich-theo-cell");
      if (sp.isReactant) {
        const inp = row.querySelector(".stoich-mass-in");
        const mass = Math.max(0, parseFloat(inp ? inp.value : "0") || 0);
        const mol = sp.mw > 0 ? mass / sp.mw : 0;
        const remMol = Math.max(0, mol - minExtent * sp.coeff);
        molCell.textContent = mol.toFixed(4) + " mol";
        theoCell.innerHTML = idx === limitingIdx
          ? (minExtent > 0 ? '<span class="stoich-badge limit">Limiting</span> (0 g left)' : "—")
          : (minExtent > 0 ? '<span class="stoich-badge excess">Excess</span> (' + (remMol * sp.mw).toFixed(2) + " g left)" : "—");
      } else {
        const prodMol = minExtent * sp.coeff;
        const prodMass = prodMol * sp.mw;
        molCell.textContent = prodMol.toFixed(4) + " mol";
        theoCell.textContent = prodMass.toFixed(3) + " g formed";
      }
    });

    if (typeof onStoichUpdated === "function") onStoichUpdated();
  }
  
  const UNIT_TABLES = {
    mass: {
      base: "g",
      units: {
        "Da (Dalton)": 1.6605390666e-24,
        "amu / u (Unified Atomic Mass)": 1.6605390666e-24,
        "ng (Nanograms)": 1e-9,
        "µg (Micrograms)": 1e-6,
        "mg (Milligrams)": 1e-3,
        "g (Grams)": 1,
        "kg (Kilograms)": 1e3,
        "lb (Pounds)": 453.59237,
        "oz (Ounces)": 28.349523125
      }
    },
    volume: {
      base: "L",
      units: {
        "nL (Nanoliters)": 1e-9,
        "µL (Microliters)": 1e-6,
        "mm³ (Cubic Millimeters)": 1e-6,
        "mL (Milliliters)": 1e-3,
        "cm³ (Cubic Centimeters)": 1e-3,
        "L (Liters)": 1,
        "m³ (Cubic Meters)": 1e3
      }
    },
    density: {
      base: "g/cm³",
      units: {
        "g/cm³": 1,
        "g/mL": 1,
        "kg/L": 1,
        "kg/m³": 1e-3,
        "mg/mL": 1e-3,
        "lb/ft³": 0.0160184634
      }
    },
    length: {
      base: "m",
      units: {
        "pm (Picometers)": 1e-12,
        "Å (Angstroms)": 1e-10,
        "nm (Nanometers)": 1e-9,
        "µm (Micrometers)": 1e-6,
        "mm (Millimeters)": 1e-3,
        "cm (Centimeters)": 1e-2,
        "m (Meters)": 1
      }
    },
    energy: {
      base: "J",
      units: {
        "J (Joules)": 1,
        "kJ (Kilojoules)": 1e3,
        "cal (Thermochem. Calories)": 4.184,
        "kcal (Kilocalories)": 4184,
        "eV (Electronvolts)": 1.602176634e-19,
        "Eₕ (Hartree)": 4.3597447222060e-18,
        "Ry (Rydberg)": 2.1798723611030e-18
      }
    }
  };

  const PHYSICAL_CONSTANTS = {
    R: {
      name: "Molar Gas Constant (R)",
      options: [
        { label: "J·mol⁻¹·K⁻¹ (SI Derived)", val: "8.314462618", siBase: "8.314462618 kg·m²·s⁻²·mol⁻¹·K⁻¹" },
        { label: "kg·m²·s⁻²·mol⁻¹·K⁻¹ (Expanded SI Base)", val: "8.314462618", siBase: "8.314462618 kg·m²·s⁻²·mol⁻¹·K⁻¹" },
        { label: "L·atm·mol⁻¹·K⁻¹", val: "0.08205736608", siBase: "8.314462618 kg·m²·s⁻²·mol⁻¹·K⁻¹" },
        { label: "L·bar·mol⁻¹·K⁻¹", val: "0.08314462618", siBase: "8.314462618 kg·m²·s⁻²·mol⁻¹·K⁻¹" },
        { label: "L·torr·mol⁻¹·K⁻¹ (mmHg)", val: "62.36359822", siBase: "8.314462618 kg·m²·s⁻²·mol⁻¹·K⁻¹" },
        { label: "cal·mol⁻¹·K⁻¹ (Thermochemical)", val: "1.987204259", siBase: "8.314462618 kg·m²·s⁻²·mol⁻¹·K⁻¹" }
      ]
    },
    h: {
      name: "Planck Constant (h)",
      options: [
        { label: "J·s (SI Derived)", val: "6.62607015 × 10⁻³⁴", siBase: "6.62607015 × 10⁻³⁴ kg·m²·s⁻¹" },
        { label: "kg·m²·s⁻¹ (Expanded SI Base)", val: "6.62607015 × 10⁻³⁴", siBase: "6.62607015 × 10⁻³⁴ kg·m²·s⁻¹" },
        { label: "eV·s", val: "4.135667696 × 10⁻¹⁵", siBase: "6.62607015 × 10⁻³⁴ kg·m²·s⁻¹" },
        { label: "erg·s (CGS)", val: "6.62607015 × 10⁻²⁷", siBase: "6.62607015 × 10⁻³⁴ kg·m²·s⁻¹" }
      ]
    },
    kB: {
      name: "Boltzmann Constant (kᵦ)",
      options: [
        { label: "J·K⁻¹ (SI Derived)", val: "1.380649 × 10⁻²³", siBase: "1.380649 × 10⁻²³ kg·m²·s⁻²·K⁻¹" },
        { label: "kg·m²·s⁻²·K⁻¹ (Expanded SI Base)", val: "1.380649 × 10⁻²³", siBase: "1.380649 × 10⁻²³ kg·m²·s⁻²·K⁻¹" },
        { label: "eV·K⁻¹", val: "8.617333262 × 10⁻⁵", siBase: "1.380649 × 10⁻²³ kg·m²·s⁻²·K⁻¹" },
        { label: "cm⁻¹·K⁻¹ (Wavenumber equiv.)", val: "0.695034800", siBase: "1.380649 × 10⁻²³ kg·m²·s⁻²·K⁻¹" }
      ]
    },
    F: {
      name: "Faraday Constant (F)",
      options: [
        { label: "C·mol⁻¹ (SI Derived)", val: "96485.33212", siBase: "96485.33212 A·s·mol⁻¹" },
        { label: "A·s·mol⁻¹ (Expanded SI Base)", val: "96485.33212", siBase: "96485.33212 A·s·mol⁻¹" },
        { label: "J·V⁻¹·mol⁻¹", val: "96485.33212", siBase: "96485.33212 A·s·mol⁻¹" },
        { label: "kJ·V⁻¹·mol⁻¹", val: "96.48533212", siBase: "96485.33212 A·s·mol⁻¹" }
      ]
    },
    NA: {
      name: "Avogadro Constant (Nₐ)",
      options: [
        { label: "mol⁻¹ (Exact SI Base)", val: "6.02214076 × 10²³", siBase: "6.02214076 × 10²³ mol⁻¹" }
      ]
    },
    c: {
      name: "Speed of Light in Vacuum (c)",
      options: [
        { label: "m·s⁻¹ (Exact SI Base)", val: "2.99792458 × 10⁸", siBase: "2.99792458 × 10⁸ m·s⁻¹" },
        { label: "cm·s⁻¹ (CGS)", val: "2.99792458 × 10¹⁰", siBase: "2.99792458 × 10⁸ m·s⁻¹" }
      ]
    },
    e: {
      name: "Elementary Charge (e)",
      options: [
        { label: "C (SI Derived)", val: "1.602176634 × 10⁻¹⁹", siBase: "1.602176634 × 10⁻¹⁹ A·s" },
        { label: "A·s (Expanded SI Base)", val: "1.602176634 × 10⁻¹⁹", siBase: "1.602176634 × 10⁻¹⁹ A·s" },
        { label: "statC / Fr (Gaussian CGS esu)", val: "4.803204713 × 10⁻¹⁰", siBase: "1.602176634 × 10⁻¹⁹ A·s" }
      ]
    },
    stp: {
      name: "STP — Standard Temperature & Pressure (Post-1982 IUPAC)",
      options: [
        { label: "Pressure (P) — 1982–Present IUPAC", val: "1 bar (100 kPa)", siBase: "100,000 kg·m⁻¹·s⁻² (0.986923 atm)" },
        { label: "Temperature (T) — STP", val: "273.15 K (0 °C)", siBase: "273.15 K" },
        { label: "Ideal Gas Vₘ at Post-1982 STP (1 bar, 273.15 K)", val: "22.71095464 L·mol⁻¹", siBase: "0.02271095464 m³·mol⁻¹" },
        { label: "Comparison: Pre-1982 STP Vₘ (1 atm, 273.15 K)", val: "22.41396954 L·mol⁻¹", siBase: "0.02241396954 m³·mol⁻¹" },
        { label: "Comparison: SATP Vₘ (1 bar, 298.15 K / 25 °C)", val: "24.78957030 L·mol⁻¹", siBase: "0.02478957030 m³·mol⁻¹" }
      ]
    }
  };

    let lastCmpStructureSmiles = "";
    let lastCmpStructureTitle = "";
    let lastCmpStructureCid = null;
    let sharedCmpData = null;
    let cmpStructureMode = "smiles";

    function setStructurePillVisible(visible) { 
      const pill = document.getElementById("cmpRendererPill");
      if (!pill) return;
      pill.style.display = visible ? "inline-flex" : "none";
    }

    function syncStructurePillStyles() {
      const smiBtn = document.getElementById("cmpModeSmilesBtn");
      const pcBtn = document.getElementById("cmpModePubchemBtn");
      const activeBg = "var(--cmp-heading, #8A1538)";
      const activeColor = "#ffffff";
      const inactiveBg = "transparent";
      const inactiveColor = "var(--text-secondary, #475569)";

      if (smiBtn) {
        const isSmiles = cmpStructureMode === "smiles";
        smiBtn.style.background = isSmiles ? activeBg : inactiveBg;
        smiBtn.style.color = isSmiles ? activeColor : inactiveColor;
      }
      if (pcBtn) {
        const isPubchem = cmpStructureMode === "pubchem";
        pcBtn.style.background = isPubchem ? activeBg : inactiveBg;
        pcBtn.style.color = isPubchem ? activeColor : inactiveColor;
      }
    }

    function drawCurrentCompoundStructure() {
      const contentBox = document.getElementById("cmpStructureContent") || document.getElementById("cmpStructureBox");
      if (!contentBox) return;

      const hasStructureSource = Boolean((lastCmpStructureSmiles && lastCmpStructureSmiles.trim()) || lastCmpStructureCid);
      setStructurePillVisible(hasStructureSource);
      syncStructurePillStyles();

      if (cmpStructureMode === "pubchem") {
        renderPubchemStructureFallback(contentBox, lastCmpStructureCid, lastCmpStructureTitle);
      } else {
        renderCompoundStructure(lastCmpStructureSmiles, lastCmpStructureTitle, lastCmpStructureCid);
      }
    }
  
  function renderPubchemStructureFallback(containerEl, cid, titleStr) {
      if (!containerEl) return;

      const safeText = (typeof escapeHtml === "function")
        ? escapeHtml
        : function(s) {
            return String(s ?? "").replace(/[&<>"']/g, function(m) {
              return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m];
            });
          };

      if (!cid) {
        containerEl.innerHTML =
          '<svg id="cmpStructureSvg" viewBox="0 0 220 220" style="width:100%;height:100%;display:block;" role="img" aria-label="2D structure of ' +
          safeText(titleStr || "compound") +
          '"><text x="110" y="114" text-anchor="middle" fill="#64748b" font-size="11" font-family="Inter, sans-serif">Structure unavailable</text></svg>';
        return;
      }

      const isDark = Boolean(typeof ptState !== "undefined" && ptState.darkMode);
      const imgUrl = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/" + encodeURIComponent(cid) + "/PNG?image_size=300x300";
      const blendStyle = isDark
        ? "mix-blend-mode:screen;filter:brightness(1.06) contrast(1.08) invert(1) hue-rotate(180deg);"
        : "mix-blend-mode:multiply;filter:brightness(1.06) contrast(1.08);";

      containerEl.innerHTML =
        '<img src="' +
        imgUrl +
        '" alt="2D structure of ' +
        safeText(titleStr || "compound") +
        '" style="max-width:100%;max-height:100%;object-fit:contain;border-radius:6px;background:transparent;' +
        blendStyle +
        '" />';

      const imgEl = containerEl.querySelector("img");
      if (imgEl) {
        imgEl.addEventListener("error", function() {
          containerEl.innerHTML =
            '<div style="font-size:0.74rem;color:var(--text-secondary);text-align:center;padding:8px;">' +
              safeText("Unable to load 2D structure") +
            "</div>";
        });
      }
    }

    function renderCompoundStructure(smilesStr, titleStr, cidVal) {
      const contentBox = document.getElementById("cmpStructureContent");
      const hostBox = document.getElementById("cmpStructureBox");
      const svgEl = document.getElementById("cmpStructureSvg");
      const targetBox = contentBox || hostBox || (svgEl ? svgEl.parentElement : null);
      if (!targetBox) return;

      const cleanSmiles = (smilesStr || "").trim();
      lastCmpStructureSmiles = cleanSmiles;
      if (typeof titleStr === "string") {
        lastCmpStructureTitle = titleStr;
      }
      if (cidVal !== undefined) {
        lastCmpStructureCid = cidVal;
      }

      const safeText = (typeof escapeHtml === "function")
        ? escapeHtml
        : (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
          }[m]));

      if (!cleanSmiles) {
        setStructurePillVisible(Boolean(lastCmpStructureCid)); 
        targetBox.innerHTML =
          '<svg id="cmpStructureSvg" viewBox="0 0 220 220" style="width:100%;height:100%;display:block;" role="img" aria-label="2D structure of ' +
          safeText(lastCmpStructureTitle || "compound") +
          '"><text x="110" y="114" text-anchor="middle" fill="#64748b" font-size="11" font-family="Inter, sans-serif">No SMILES available</text></svg>';
        return;
      }

      if (typeof SmilesDrawer === "undefined") {
        setStructurePillVisible(true); 
        renderPubchemStructureFallback(targetBox, lastCmpStructureCid, lastCmpStructureTitle);
        return;
      }

      targetBox.innerHTML =
        '<svg id="cmpStructureSvg" viewBox="0 0 220 220" style="width:100%;height:100%;display:block;" role="img" aria-label="2D skeletal structure of ' +
        safeText(lastCmpStructureTitle || "compound") +
        '"></svg>';

      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      const drawerOptions = {
        width: 220,
        height: 220,
        bondThickness: 1.55,
        bondLength: 22,
        shortBondLength: 0.82,
        fontSizeLarge: 12,
        fontSizeSmall: 7,
        padding: 16,
        compactDrawing: true,
        explicitHydrogens: false,
        themes: {
          light: {
            C: "#0f172a",
            O: "#8A1538",
            N: "#1d4ed8",
            S: "#b45309",
            P: "#6d28d9",
            F: "#15803d",
            CL: "#15803d",
            BR: "#991b1b",
            I: "#581c87",
            H: "#475569",
            BACKGROUND: "transparent"
          },
          dark: {
            C: "#f8fafc",
            O: "#f472b6",
            N: "#60a5fa",
            S: "#fbbf24",
            P: "#c084fc",
            F: "#4ade80",
            CL: "#4ade80",
            BR: "#f87171",
            I: "#d8b4fe",
            H: "#cbd5e1",
            BACKGROUND: "transparent"
          }
        }
      };

      try {
        const SvgDrawerClass = SmilesDrawer.SvgDrawer || SmilesDrawer.Drawer;
        const svgDrawer = new SvgDrawerClass(drawerOptions);
        SmilesDrawer.parse(
          cleanSmiles,
          function(tree) {
            svgDrawer.draw(tree, "cmpStructureSvg", isDark ? "dark" : "light", null);

            requestAnimationFrame(function() { 
              if (cmpStructureMode !== "smiles") return;
              const svg = document.getElementById("cmpStructureSvg");
              if (!svg) return;
              const drawnShapes = svg.querySelectorAll("path, line, circle, ellipse, polygon, polyline").length;
              const box = typeof svg.getBBox === "function" ? svg.getBBox() : null;
              const isCollapsed = drawnShapes === 0 || !box || (box.width < 12 && box.height > 60);
              if (isCollapsed) {
                setStructurePillVisible(true);
              }
            });
          },
          function(err) {
            console.warn("SmilesDrawer parse issue:", err);
            setStructurePillVisible(true); 
          }
        );
      } catch (err) {
        console.warn("SmilesDrawer render issue:", err);
        setStructurePillVisible(true); 
      }
    }

    function formatIonHtml(raw) {
      const s = String(raw || "").trim();
      if (!s) return "";
      if (s.indexOf("^") !== -1) {
        const parts = s.split("^");
        const base = escapeHtml(parts[0]).replace(/([A-Za-z)\]])(\d+)/g, "$1<sub>$2</sub>");
        const chg = escapeHtml(parts.slice(1).join("^")).replace(/-/g, "−");
        return base + "<sup>" + chg + "</sup>";
      }
      const polyMatch = s.match(/^(NH4|H3O|PH4|AsH4)([+-])$/);
      if (polyMatch) {
        return escapeHtml(polyMatch[1]).replace(/(\d+)/g, "<sub>$1</sub>") + "<sup>" + escapeHtml(polyMatch[2].replace("-", "−")) + "</sup>";
      }
      const monoIon = s.match(/^([A-Z][a-z]?)([2-7])([+-])$/);
      if (monoIon && ELEMENT_BY_SYMBOL[monoIon[1]]) {
        return escapeHtml(monoIon[1]) + "<sup>" + escapeHtml(monoIon[2] + monoIon[3].replace("-", "−")) + "</sup>";
      }
      const bodyPlusDigit = s.match(/^([A-Za-z()0-9]*?[A-Za-z)])(\d*)([2-9]?[+-])$/);
      if (bodyPlusDigit) {
        let basePart = bodyPlusDigit[1];
        const subDigits = bodyPlusDigit[2];
        let chgPart = bodyPlusDigit[3];
        if (!subDigits && /^[2-9][+-]$/.test(chgPart) && /(?:NO|ClO|BrO|IO|MnO|HCO|PO|SO|CrO|C2O|H2PO)\d$/.test(basePart + chgPart[0])) {
          basePart += chgPart[0];
          chgPart = chgPart.slice(1);
        }
        const baseHtml = escapeHtml(basePart + subDigits).replace(/([A-Za-z)\]])(\d+)/g, "$1<sub>$2</sub>");
        return baseHtml + "<sup>" + escapeHtml(chgPart.replace(/-/g, "−")) + "</sup>";
      }
      return escapeHtml(s).replace(/([A-Za-z)\]])(\d+)/g, "$1<sub>$2</sub>");
    }
