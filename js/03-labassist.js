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
    
    // 1. Compound Finder
    let lastCompoundRecord = null;

    function extractDtxsid(rootSections) {
      if (!Array.isArray(rootSections) || !rootSections.length) return "";

      const namesSec = findPugSectionFlexible(rootSections, ["Names and Identifiers"]);
      const otherIdSec = namesSec && Array.isArray(namesSec.Section)
        ? findPugSectionFlexible(namesSec.Section, ["Other Identifiers"])
        : findPugSectionFlexible(rootSections, ["Other Identifiers"]);

      const dsstoxSec = otherIdSec && Array.isArray(otherIdSec.Section)
        ? findPugSectionFlexible(otherIdSec.Section, ["DSSTox Substance ID", "DSSTox"])
        : otherIdSec;

      const priorityPool = [];
      if (dsstoxSec) {
        collectDeepStrings(dsstoxSec, priorityPool, 30);
      }
      if (otherIdSec) {
        collectDeepStrings(otherIdSec, priorityPool, 80);
      }

      for (let i = 0; i < priorityPool.length; i++) {
        const match = String(priorityPool[i]).match(/\bDTXSID\d+\b/i);
        if (match) {
          return match[0].toUpperCase();
        }
      }

      const fallbackPool = [];
      collectDeepStrings({ Section: rootSections }, fallbackPool, 250);
      for (let i = 0; i < fallbackPool.length; i++) {
        const match = String(fallbackPool[i]).match(/\bDTXSID\d+\b/i);
        if (match) {
          return match[0].toUpperCase();
        }
      }

      return "";
    }

    const COMMON_P_CODE_MAP = {
      P203: "Obtain, read, and follow all safety instructions before use.",
      P210: "Keep away from heat, hot surface, sparks, open flames and other ignition sources. No smoking.",
      P220: "Keep away from clothing and other combustible materials.",
      P222: "Do not allow contact with air.",
      P223: "Do not allow contact with water.",
      P233: "Keep container tightly closed.",
      P235: "Keep cool.",
      P250: "Do not subject to grinding/shock/friction/etc.",
      P260: "Do not breathe dust, fume, gas, mist, vapors, or spray.",
      P261: "Avoid breathing dust, fume, gas, mist, vapors, or spray.",
      P262: "Do not get in eyes, on skin, or on clothing.",
      P264: "Wash hands and exposed skin thoroughly after handling.",
      P265: "Do not touch eyes.",
      P270: "Do not eat, drink, or smoke when using this product.",
      P271: "Use only outdoors or in a well-ventilated area.",
      P272: "Contaminated work clothing should not be allowed out of the workplace.",
      P273: "Avoid release to the environment.",
      P280: "Wear complete PPE such as nitrile gloves, chemical-resistant lab coat, and safety glasses or goggles.",
      P301: "If swallowed, seek medical help.",
      P316: "Get emergency medical help immediately.",
      P317: "Get medical help.",
      P318: "If exposed or concerned, get medical advice.",
      P319: "Get medical help if you feel unwell.",
      P321: "Specific treatment may be required; follow first-aid guidance.",
      P330: "Rinse mouth.",
      P331: "Do NOT induce vomiting.",
      P333: "If skin irritation or rash occurs, get medical help.",
      P337: "If eye irritation persists, get medical help.",
      P338: "Remove contact lenses, if present and easy to do; continue rinsing.",
      P340: "If inhaled, remove person to fresh air and keep comfortable for breathing.",
      P352: "Wash with plenty of water.",
      P354: "Immediately rinse with water for several minutes.",
      P361: "Take off immediately all contaminated clothing.",
      P362: "Take off contaminated clothing.",
      P363: "Wash contaminated clothing before reuse.",
      P364: "And wash it before reuse.",
      P391: "Collect spillage.",
      P402: "Store in a dry place.",
      P403: "Store in a well-ventilated place.",
      P404: "Store in a closed container.",
      P405: "Store locked up.",
      P410: "Protect from sunlight.",
      P412: "Do not expose to temperatures exceeding 50 °C / 122 °F.",
      P501: "Dispose of contents and container in accordance with local/regional regulations."
    };

    function translatePCodeExpression(expr) {
      const normalized = String(expr || "").replace(/\s+/g, "").toUpperCase();
      if (!normalized) return null;

      if (COMMON_P_CODE_MAP[normalized]) {
        return normalized + ": " + COMMON_P_CODE_MAP[normalized];
      }

      const parts = normalized.split("+").map(function(p) {
        return p.startsWith("P") ? p : "P" + p;
      });
      const translations = [];

      parts.forEach(function(code) {
        const msg = COMMON_P_CODE_MAP[code];
        if (msg && translations.indexOf(msg) === -1) {
          translations.push(msg);
        }
      });

      return translations.length ? normalized + ": " + translations.join(" ") : null;
    }

    function extractPrecautionStatements(rootSections, ghsSec) {
      const rawItems = [];

      if (ghsSec) {
        const pool = Array.isArray(ghsSec.Section) ? ghsSec.Section : [ghsSec];
        const pSec = findPugSectionFlexible(pool, [
          "Precautionary Statement Codes",
          "Precautionary Statements",
          "Precautionary",
          "Prevention",
          "Response",
          "Storage",
          "Disposal"
        ]);
        if (pSec) {
          rawItems.push.apply(rawItems, extractPugStrings(pSec, 12));
        }
      }

      if (!rawItems.length) {
        const candidateSections = [];
        if (ghsSec) candidateSections.push(ghsSec);
        findPugSectionsByKeyword(rootSections, ["safety", "hazard", "ghs", "precaution"]).forEach(function(sec) {
          if (candidateSections.indexOf(sec) === -1) candidateSections.push(sec);
        });

        const deepStrings = [];
        candidateSections.forEach(function(sec) {
          collectDeepStrings(sec, deepStrings, 60);
        });

        deepStrings.forEach(function(str) {
          if (
            /\bP\d{3}[A-Z]?\b/.test(str) ||
            /\b(?:wear protective|avoid breathing|keep away from|wash (?:hands|skin|thoroughly)|store in a (?:well-ventilated|cool)|do not (?:eat, drink|breathe))\b/i.test(str)
          ) {
            if (rawItems.indexOf(str) === -1) rawItems.push(str);
          }
        });
      }

      const readable = [];
      const seenReadable = new Set();
      const unmappedCodes = [];
      const seenCodes = new Set();
      const textItems = [];

      rawItems.forEach(function(item) {
        const cleaned = String(item)
          .replace(/\s*\([^)]*click each P-code[^)]*\)/gi, "")
          .replace(/\s+/g, " ")
          .trim();

        if (!cleaned) return;

        const matches = cleaned.match(/\bP\d{3}[A-Z]?(?:\s*\+\s*P?\d{3}[A-Z]?)*\b/gi);
        if (matches && matches.length) {
          matches.forEach(function(m) {
            const normCode = m.replace(/\s+/g, "").toUpperCase();
            const labeledPhrase = translatePCodeExpression(normCode);
            if (labeledPhrase) {
              if (!seenReadable.has(labeledPhrase)) {
                seenReadable.add(labeledPhrase);
                readable.push(labeledPhrase);
              }
            } else if (!seenCodes.has(normCode)) {
              seenCodes.add(normCode);
              unmappedCodes.push(normCode);
            }
          });
        } else if (textItems.indexOf(cleaned) === -1) {
          textItems.push(cleaned);
        }
      });

      const finalList = dedupeHazardList(readable.concat(textItems), 6);
      if (finalList.length < 6 && unmappedCodes.length) {
        finalList.push("Other P-codes listed: " + unmappedCodes.slice(0, 8).join(", "));
      }

      return finalList.slice(0, 6);
    }

    function buildTailoredPrecautionFallback(hazardsList, appearanceText, odorText) {
      const combinedContext = [
        Array.isArray(hazardsList) ? hazardsList.join(" ") : "",
        appearanceText || "",
        odorText || ""
      ].join(" ");

      const notes = [];

      if (/\b(?:H22\d|H23\d|flammable|extremely flammable|highly flammable)\b/i.test(combinedContext)) {
        notes.push("Keep away from heat, sparks, open flames, and ignition sources.");
      }
      if (/\b(?:H27\d|oxidizing|may cause or intensify fire)\b/i.test(combinedContext)) {
        notes.push("Keep away from combustible and reducing materials.");
      }
      if (/\b(?:H290|H314|H318|corrosive|burns)\b/i.test(combinedContext)) {
        notes.push("Avoid contact with skin and eyes; use chemical-resistant gloves and eye protection.");
      }
      if (/\b(?:H30\d|H31\d|H33\d|toxic|fatal|harmful)\b/i.test(combinedContext)) {
        notes.push("Avoid inhalation, ingestion, and skin contact; handle with appropriate containment.");
      }
      if (/\b(?:H335|H336|vapor|vapour|fume|dust|aerosol|pungent|irritating)\b/i.test(combinedContext)) {
        notes.push("Use in a well-ventilated area or local exhaust/fume hood to limit vapor or dust exposure.");
      }
      if (/\b(?:H40\d|H41\d|aquatic|environment)\b/i.test(combinedContext)) {
        notes.push("Avoid release to the environment and follow proper chemical waste disposal.");
      }

      if (notes.length) {
        return notes.slice(0, 3).join(" ");
      }

      return "No precautions found in the sources.";
    }

    function extractPugStrings(sectionObj, maxItems) {
      const results = [];
      function walk(node) {
        if (!node || results.length >= (maxItems || 4)) return;
        if (node.Information && Array.isArray(node.Information)) {
          node.Information.forEach(function(info) {
            if (results.length >= (maxItems || 4)) return;
            const swm = info.Value && info.Value.StringWithMarkup;
            if (Array.isArray(swm)) {
              swm.forEach(function(item) {
                if (item.String && results.length < (maxItems || 4)) {
                  const clean = item.String.replace(/\s+/g, " ").trim();
                  if (clean && results.indexOf(clean) === -1) results.push(clean);
                }
              });
            } else if (info.Value && Array.isArray(info.Value.Number)) {
              const unit = info.Value.Unit || "";
              const numStr = info.Value.Number.join(", ") + (unit ? " " + unit : "");
              if (results.indexOf(numStr) === -1) results.push(numStr);
            }
          });
        }
        if (node.Section && Array.isArray(node.Section)) {
          node.Section.forEach(walk);
        }
      }
      walk(sectionObj);
      return results;
    }

    function formatBracketSignalWord(str) {
      return String(str || "").replace(
        /(\[(?:Danger|Warning))\s+(?=[A-Za-z])/g,
        "$1: "
      );
    }

    function findPugSection(sections, headingName) {
      if (!Array.isArray(sections)) return null;
      for (let i = 0; i < sections.length; i++) {
        const s = sections[i];
        if (s.TOCHeading && s.TOCHeading.toLowerCase() === headingName.toLowerCase()) return s;
        if (s.Section) {
          const found = findPugSection(s.Section, headingName);
          if (found) return found;
        }
      }
      return null;
    }

    function findPugSectionFlexible(sections, headingNamesOrKeywords) {
      if (!Array.isArray(sections)) return null;
      const targets = Array.isArray(headingNamesOrKeywords)
        ? headingNamesOrKeywords
        : [headingNamesOrKeywords];
      const lowerTargets = targets
        .map(function(t) { return String(t || "").toLowerCase().trim(); })
        .filter(Boolean);

      function walkExact(list) {
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          const heading = (s.TOCHeading || "").toLowerCase().trim();
          if (heading && lowerTargets.indexOf(heading) !== -1) return s;
          if (Array.isArray(s.Section)) {
            const found = walkExact(s.Section);
            if (found) return found;
          }
        }
        return null;
      }

      function walkPartial(list) {
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          const heading = (s.TOCHeading || "").toLowerCase().trim();
          if (
            heading &&
            lowerTargets.some(function(kw) { return heading.indexOf(kw) !== -1; })
          ) {
            return s;
          }
          if (Array.isArray(s.Section)) {
            const found = walkPartial(s.Section);
            if (found) return found;
          }
        }
        return null;
      }

      return walkExact(sections) || walkPartial(sections);
    }

    function cleanAppearanceText(rawText, compoundTitle) {
      if (!rawText) return "Not reported";

      let text = String(rawText)
        .replace(/\s*\([^)]*(?:NTP|USCG|HSDB|NIOSH|EPA|OECD|CAMEO|WHO|FAO|19\d\d|20\d\d)[^)]*\)/gi, "")
        .replace(/\s+/g, " ")
        .trim();

      const sentences = text.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [text];
      const kept = [];

      const clutterPattern =
        /\b(?:mixes with|miscible|immiscible|soluble in|insoluble in|solubility|dissolves in|flash point|boiling point|melting point|sublimes|decomposes|vapor pressure|vapor density|vapors? (?:are|may be)|flash back|confined spaces|sewers|buildings|used (?:to|in|for|as)|application(?:s)?|herbicide|pesticide|fertilizer|solvent|ingredient|reagent|manufactur(?:e|ing)|produc(?:e|tion)|petroleum|iron and steel|reacts? with|reaction(?:s)?|reactivity|corrosive|explosive|flammable|toxic|poison|irritant|hazard(?:ous)?|fire-?fighting|extinguish|foam|dry chemical|water spray|may explode|long[- ]term exposure|short[- ]term exposure|rate of onset|persistence:|odor threshold:|source\/use\/other hazard|will char|char wood|unlikely to cause a fire|sinks in water|floats on water)\b/i;

      for (let i = 0; i < sentences.length; i++) {
        let s = sentences[i].trim();
        if (!s) continue;

        if (i === 0) {
          const escapedTitle = (compoundTitle || "")
            .trim()
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

          if (escapedTitle) {
            s = s.replace(
              new RegExp("^(?:" + escapedTitle + "|[a-z0-9\\-(),\\s]+?)\\s+(?:appears as|is a|is an|is)\\s+", "i"),
              ""
            );
          } else {
            s = s.replace(/^[A-Za-z0-9\-(),\s]+?\s+(?:appears as|is a|is an|is)\s+/i, "");
          }

          s = s
            .replace(/\s+with a\s+(?:faintly\s+|characteristic\s+|sweet(?:ish)?\s+|pungent\s+|mild\s+|strong\s+)?odor\b.*$/i, "")
            .replace(/\s+(?:used\s+(?:to|in|for|as)|soluble|miscible|reacts)\b.*$/i, "")
            .replace(/;\s*(?:completely\s+)?(?:mixes|miscible|soluble|insoluble)\b.*$/i, "")
            .trim();
        }

        if (clutterPattern.test(s)) {
          if (kept.length > 0) break;
          continue;
        }

        kept.push(s);
        if (kept.length >= 1 || kept.join(" ").length >= 160) break;
      }

      let result = (kept.join(" ") || sentences[0] || text).trim();
      result = result.replace(/^[a-z]/, function(ch) { return ch.toUpperCase(); });
      return result.length > 220 ? result.slice(0, 217).replace(/\s+\S*$/, "") + "…" : result;
    }

    function splitAndCleanValues(rawList, options) {
      if (!Array.isArray(rawList) || !rawList.length) return [];
      const opts = typeof options === "boolean" ? { stripDensityNotes: options } : (options || {});
      const stripDensityNotes = Boolean(opts.stripDensityNotes);
      const preferMetric = Boolean(opts.preferMetric);

      const out = [];
      rawList.forEach(function(item) {
        String(item)
          .split(/\s*(?:\s+;\s+|\s*\|\s*)\s*/)
          .forEach(function(part) {
            let clean = part
              .replace(/\s*\([^)]*(?:NTP|USCG|HSDB|NIOSH|EPA|OECD|CAMEO|WHO|FAO|19\d\d|20\d\d)[^)]*\)/gi, "")
              .replace(/\s+/g, " ")
              .trim();

            if (stripDensityNotes) {
              clean = clean
                .replace(/\s*(?:at\s+-?\d+(?:\.\d+)?\s*°F\s*)?[-–—]\s*(?:Less dense than water|More dense than water|Denser than water|will float|sinks in water|heavier than air|lighter than air)[^;.]*/gi, "")
                .replace(/\s*[-–—]\s*(?:Denser than water|Less dense than water|More dense than water|will float|sinks in water)[^;.]*/gi, "")
                .replace(/\s*;\s*(?:will float|sinks in water|less dense than water|more dense than water|denser than water)[^;.]*/gi, "")
                .trim();
            }

            if (preferMetric && /\b(?:°F|lb\/ft³|lb\/gal)\b/i.test(clean) && !/\b(?:g\/cm³|g\/mL|g\/cu\s*cm|kg\/L|kg\/m³|°C)\b/i.test(clean)) {
              return;
            }

            if (clean && out.indexOf(clean) === -1) out.push(clean);
          });
      });
      return out;
    }

    function formatPrimaryAndSecondary(rawList, preferredPattern, maxSecondary, isDensityField) {
      const vals = splitAndCleanValues(rawList, {
        stripDensityNotes: Boolean(isDensityField),
        preferMetric: Boolean(isDensityField)
      });
      if (!vals.length) return '<div class="res-metric-val" style="font-size:0.92rem;">Not reported</div>';

      let primaryIdx = 0;
      if (preferredPattern) {
        const foundIdx = vals.findIndex(function(v) { return preferredPattern.test(v); });
        if (foundIdx !== -1) primaryIdx = foundIdx;
      }

      const primary = vals[primaryIdx];
      const secondary = vals
        .filter(function(_, idx) { return idx !== primaryIdx; })
        .slice(0, maxSecondary || 2);

      const primaryHtml =
        '<div class="res-metric-val" style="font-size:0.94rem;line-height:1.25;overflow-wrap:anywhere;">' +
        escapeHtml(primary) +
        "</div>";
      if (!secondary.length) return primaryHtml;

      const secondaryHtml =
        '<div style="font-size:0.74rem;font-weight:500;color:var(--text-secondary);line-height:1.35;margin-top:4px;overflow-wrap:anywhere;">' +
          escapeHtml(secondary.join(" • ")) +
        "</div>";

      return primaryHtml + secondaryHtml;
    }

    function dedupeHazardList(rawHazards, limit) {
      const maxItems = limit || 6;
      const seenCodes = new Set();
      const seenNorm = new Set();
      const out = [];

      (rawHazards || []).forEach(function(h) {
        String(h)
          .split(/\s*(?:\||•)\s*/)
          .map(function(s) { return s.replace(/\s+/g, " ").trim(); })
          .filter(Boolean)
          .forEach(function(part) {
            if (out.length >= maxItems) return;

            const codeMatch = part.match(/\b(H\d{3}[A-Z]?)\b/i);
            const codeKey = codeMatch ? codeMatch[1].toUpperCase() : null;

            const strippedQualifiers = part
              .replace(/\b(H\d{3}[A-Z]?)\s*\([^)]*\)/gi, "$1")
              .replace(/\s*\([^)]*%[^)]*\)/g, "")
              .replace(/\s*\[[^\]]*\]/g, "")
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, " ")
              .trim();

            if ((codeKey && seenCodes.has(codeKey)) || seenNorm.has(strippedQualifiers)) {
              return;
            }

            if (codeKey) seenCodes.add(codeKey);
            seenNorm.add(strippedQualifiers);
            out.push(part.replace(/\s*\([^)]*%[^)]*\)/g, ""));
          });
      });

      return out;
    }

    function findPugSectionsByKeyword(sections, keywords, matches) {
      const found = matches || [];
      if (!Array.isArray(sections)) return found;
      const lowerKeywords = keywords.map(function(k) { return String(k).toLowerCase(); });

      for (let i = 0; i < sections.length; i++) {
        const s = sections[i];
        const heading = (s.TOCHeading || "").toLowerCase();
        const matchesAny = lowerKeywords.some(function(kw) { return heading.indexOf(kw) !== -1; });
        if (matchesAny && found.indexOf(s) === -1) {
          found.push(s);
        }
        if (Array.isArray(s.Section)) {
          findPugSectionsByKeyword(s.Section, keywords, found);
        }
      }
      return found;
    }

    function collectDeepStrings(node, outList, maxItems) {
      const limit = maxItems || 40;
      if (!node || outList.length >= limit) return;

      if (typeof node === "string") {
        const clean = node.replace(/\s+/g, " ").trim();
        if (clean && outList.indexOf(clean) === -1) outList.push(clean);
        return;
      }

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length && outList.length < limit; i++) {
          collectDeepStrings(node[i], outList, limit);
        }
        return;
      }

      if (typeof node === "object") {
        if (typeof node.String === "string") {
          collectDeepStrings(node.String, outList, limit);
        }
        const keys = Object.keys(node);
        for (let i = 0; i < keys.length && outList.length < limit; i++) {
          const k = keys[i];
          if (k === "TOCHeading" || k === "Description" || k === "URL" || k === "Reference") continue;
          collectDeepStrings(node[k], outList, limit);
        }
      }
    }

    function extractHazardStatements(rootSections, ghsSec) {
      const candidateSections = [];
      if (ghsSec) candidateSections.push(ghsSec);

      const safetySections = findPugSectionsByKeyword(rootSections, ["safety", "hazard", "ghs"]);
      safetySections.forEach(function(sec) {
        if (candidateSections.indexOf(sec) === -1) candidateSections.push(sec);
      });

      const rawStrings = [];
      candidateSections.forEach(function(sec) {
        collectDeepStrings(sec, rawStrings, 60);
      });

      const hStatements = [];
      const descriptiveHazards = [];

      rawStrings.forEach(function(str) {
        if (/\bH\d{3}[A-Z]?\b/.test(str)) {
          if (hStatements.indexOf(str) === -1) hStatements.push(str);
        } else if (
          /\b(flammable|explosive|toxic|harmful|corrosive|irritant|carcinogenic|mutagenic|sensitizer|asphyxiant|oxidizing)\b/i.test(str) &&
          str.length <= 180 &&
          descriptiveHazards.indexOf(str) === -1
        ) {
          descriptiveHazards.push(str);
        }
      });

      const combined = hStatements.length ? hStatements : descriptiveHazards;
      return combined.slice(0, 6).map(formatBracketSignalWord);
    }

    function formatMagentaSection(label, itemsOrText, fallbackText, isEcotox, totalCount) {
      const labelHtml =
        '<strong style="font-weight:700;color:var(--cmp-heading, #8A1538);">' +
        escapeHtml(label) +
        ":</strong>";

      if (typeof itemsOrText === "string") {
        return (
          '<div class="res-note" style="color:var(--text-primary);">' +
            labelHtml + " " + escapeHtml(itemsOrText || fallbackText) +
          "</div>"
        );
      }

      if (!Array.isArray(itemsOrText) || !itemsOrText.length) {
        return (
          '<div class="res-note" style="color:var(--text-primary);">' +
            labelHtml + " " + escapeHtml(fallbackText) +
          "</div>"
        );
      }

      const lis = itemsOrText.map(function(entry) {
        const clean = isEcotox
          ? String(entry)
              .replace(/\/([A-Z][a-z]+\s+[a-z]+)\//g, "$1")
              .replace(/\/(static|semi-static|flow-through)\//gi, "$1")
              .replace(/\s+/g, " ")
              .trim()
          : String(entry).replace(/\s+/g, " ").trim();
        return '<li style="margin-bottom:4px;color:var(--text-primary);">' + escapeHtml(clean) + "</li>";
      });

      const noteFooter =
        isEcotox && typeof totalCount === "number" && totalCount > itemsOrText.length
          ? '<div style="font-size:0.74rem;color:var(--text-secondary);margin-top:4px;">Showing top ' +
              itemsOrText.length +
              " of " +
              totalCount +
              " records — open PubChem for full ecotoxicity data.</div>"
          : "";
const isCollapsible = label === "GHS Hazards" || label === "Precautions" || label === "Ecotoxicity";
      if (isCollapsible) {
        const openAttr = (label === "GHS Hazards" && itemsOrText.length <= 3) ? " open" : "";
        return (
          '<details class="res-note" style="color:var(--text-primary);"' + openAttr + ">" +
            '<summary style="cursor:pointer;user-select:none;font-weight:700;color:var(--cmp-heading, #8A1538);">' +
              escapeHtml(label) + " (" + itemsOrText.length + ")" +
            "</summary>" +
            '<ul style="margin:6px 0 0 18px;padding:0;color:var(--text-primary);">' +
              lis.join("") +
            "</ul>" +
            noteFooter +
          "</details>"
        );
      }

      return (
        '<div class="res-note" style="color:var(--text-primary);">' +
          labelHtml +
          '<ul style="margin:4px 0 0 18px;padding:0;color:var(--text-primary);">' +
            lis.join("") +
          "</ul>" +
          noteFooter +
        "</div>"
      );
    }

    function renderCompoundDisclaimerBanner(containerEl) {
      if (!containerEl) return;

      const safeText = (typeof escapeHtml === "function")
        ? escapeHtml
        : function(s) {
            return String(s ?? "").replace(/[&<>"']/g, function(m) {
              return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m];
            });
          };

      const msg =
        "Results may be inaccurate, incomplete, or misleading. " +
        "You are responsible for verifying all data against primary sources before using it.";

      containerEl.innerHTML =
        '<div role="note" style="' +
          "margin:4px 0 10px;" +
          "padding:7px 10px;" +
          "border-radius:6px;" +
          "border-left:3px solid var(--cmp-heading, #8A1538);" +
          "background:var(--bg-secondary, rgba(138, 21, 56, 0.05));" +
          "color:var(--text-secondary);" +
          "font-size:0.74rem;" +
          "line-height:1.4;" +
        '">' +
          '<strong style="color:var(--cmp-heading, #8A1538);">Disclaimer:</strong> ' +
          safeText(msg) +
        "</div>";
    }

    async function runCompoundLookup(logIt) {
      const qInput = document.getElementById("cmpQueryInput");
      const out = document.getElementById("compoundResultBox");
      const expBtn = document.getElementById("exportCompoundCardBtn");
      if (!qInput || !out) return;

      const rawQ = qInput.value.trim();
      if (!rawQ) {
        out.classList.add("error");
        out.textContent = "Enter a compound name, CAS number, formula, or SMILES.";
        return;
      }

      out.classList.remove("error");
      out.innerHTML = '<div style="font-size:0.82rem;color:var(--text-primary);">Searching for <strong>' + escapeHtml(rawQ) + "</strong>…</div>";
      if (expBtn) expBtn.disabled = true;
      const searchBtn = document.getElementById("searchCompoundBtn");
      if (searchBtn) { searchBtn.disabled = true; searchBtn.textContent = "Searching…"; }

      try {
        const propFields = "Title,IUPACName,MolecularFormula,MolecularWeight,InChIKey,ExactMass,XLogP,TPSA,HBondDonorCount,HBondAcceptorCount,RotatableBondCount,IsomericSMILES,CanonicalSMILES,ConnectivitySMILES";
        const propUrl = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/" + encodeURIComponent(rawQ) + "/property/" + propFields + "/JSON";
        let propResp = await fetch(propUrl);
        if (!propResp.ok) {
          const smilesUrl = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/smiles/" + encodeURIComponent(rawQ) + "/property/" + propFields + "/JSON";
          propResp = await fetch(smilesUrl);
        }
        if (!propResp.ok) throw new Error("Compound not found in database.");

        const propJson = await propResp.json();
        const props = propJson.PropertyTable.Properties[0];
        const cid = props.CID;
        const title = props.Title || rawQ;
        const iupac = props.IUPACName || "Not indexed";
        const smiles =
          props.IsomericSMILES ||
          props.CanonicalSMILES ||
          props.ConnectivitySMILES ||
          props.SMILES ||
          "";
        const rawFormula = props.MolecularFormula || "—";
        const formula = formatChemFormula(rawFormula);
        const mw = props.MolecularWeight ? Number(props.MolecularWeight).toFixed(3) + " g/mol" : "—";
        let casNum = "", pkaHtml = "", flashPtHtml = "", solubText = "";

        let appearance = "Not reported";
        let odor = "Not reported";
        let mpHtml = "Not reported";
        let bpHtml = "Not reported";
        let densityHtml = "Not reported";
        let mpSummary = "Not reported";
        let bpSummary = "Not reported";
        let ghsHazards = [];
        let ghsPrecautions = [];
        let ecotoxAll = [];

        const nistUrl = "https://webbook.nist.gov/cgi/cbook.cgi?Name=" + encodeURIComponent(title) + "&Units=SI";
        const pubchemPageUrl = "https://pubchem.ncbi.nlm.nih.gov/compound/" + cid;
        let comptoxUrl = "https://comptox.epa.gov/dashboard/";

        const viewResp = await fetch("https://pubchem.ncbi.nlm.nih.gov/rest/pug_view/data/compound/" + cid + "/JSON");
        if (viewResp.ok) {
          const viewJson = await viewResp.json();
          const rootSections = (viewJson.Record && viewJson.Record.Section) || [];

          const dtxsid = extractDtxsid(rootSections);
          if (dtxsid) {
            comptoxUrl = "https://comptox.epa.gov/dashboard/chemical/details/" + encodeURIComponent(dtxsid);
          }

          const physSec = findPugSectionFlexible(rootSections, [
            "Experimental Properties",
            "Chemical and Physical Properties",
            "Physical and Chemical Properties"
          ]);

          if (physSec) {
            const physPool = physSec.Section || [physSec];
            const descSec = findPugSectionFlexible(physPool, [
              "Physical Description",
              "Color/Form",
              "Color / Form",
              "Physical State",
              "Appearance"
            ]);
            const odorSec = findPugSectionFlexible(physPool, ["Odor"]);
            const mpSec = findPugSectionFlexible(physPool, [
              "Melting Point",
              "Melting point"
            ]);
            const bpSec = findPugSectionFlexible(physPool, [
              "Boiling Point",
              "Boiling point"
            ]);
            const densSec = findPugSectionFlexible(physPool, [
              "Density",
              "Specific Gravity",
              "Relative Density"
            ]);
            const casSec = findPugSectionFlexible(rootSections, ["CAS"]);
            const casArr = extractPugStrings(casSec, 1);
            if (casArr.length) {
              const cm = casArr[0].match(/\b\d{2,7}-\d{2}-\d\b/);
              if (cm) casNum = cm[0];
            }
            const pkaArr = extractPugStrings(findPugSectionFlexible(physPool, ["Dissociation Constants", "pKa"]), 2);
            const solArr = extractPugStrings(findPugSectionFlexible(physPool, ["Solubility"]), 2);
            if (pkaArr.length) pkaHtml = '<div class="res-metric"><div class="res-metric-label">pKₐ</div>' + formatPrimaryAndSecondary(pkaArr, /pKa/i, 1, false) + "</div>";
            if (solArr.length) solubText = splitAndCleanValues(solArr, false).slice(0, 2).join(" • ");
  
            const descArr = extractPugStrings(descSec, 2);
            const odorArr = extractPugStrings(odorSec, 1);
            const mpArr = extractPugStrings(mpSec, 5);
            const bpArr = extractPugStrings(bpSec, 5);
            const densArr = extractPugStrings(densSec, 5);

            if (descArr.length) {
              appearance = cleanAppearanceText(descArr[0], title);
            }
            if (odorArr.length) {
              odor = odorArr[0].replace(/\s*\([^)]*\)/g, "").trim();
            }

            mpHtml = formatPrimaryAndSecondary(mpArr, /°C/i, 2, false);
            bpHtml = formatPrimaryAndSecondary(bpArr, /°C/i, 2, false);
            densityHtml = formatPrimaryAndSecondary(densArr, /g\/(?:cm³|mL|cu\s*cm|kg\/L)/i, 2, true);

            const cleanMpList = splitAndCleanValues(mpArr, false);
            const cleanBpList = splitAndCleanValues(bpArr, false);
            mpSummary = cleanMpList.find(function(v) { return /°C/i.test(v); }) || cleanMpList[0] || "Not reported";
            bpSummary = cleanBpList.find(function(v) { return /°C/i.test(v); }) || cleanBpList[0] || "Not reported";
          }

          const safetySec = findPugSection(rootSections, "Safety and Hazards");
          const ghsSec = safetySec && safetySec.Section ? findPugSection(safetySec.Section, "GHS Classification") : null;
          ghsHazards = extractHazardStatements(rootSections, ghsSec);

          if (ghsSec) {
            ghsPrecautions = extractPrecautionStatements(rootSections, ghsSec);
          }

          const toxSec = findPugSection(rootSections, "Toxicity");
          if (toxSec && toxSec.Section) {
            const ecoSec =
              findPugSection(toxSec.Section, "Ecotoxicity Values") ||
              findPugSection(toxSec.Section, "Environmental Fate/Exposure");
            ecotoxAll = extractPugStrings(ecoSec, 8);
          }
        }

        lastCompoundRecord = {
          cid: cid,
          title: title,
          iupac: iupac,
          smiles: smiles,
          formula: rawFormula,
          mw: mw,
          appearance: appearance,
          odor: odor,
          mp: mpSummary,
          bp: bpSummary,
          density: densityHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
          ghsHazards: ghsHazards,
          ghsPrecautions: ghsPrecautions,
          ecotox: ecotoxAll
        };
        sharedCmpData = lastCompoundRecord;
        if (expBtn) expBtn.disabled = false;

        const hazardsSplit = dedupeHazardList(ghsHazards, 6);
        const precautionsSplit = dedupeHazardList(ghsPrecautions, 6);
        const tailoredPrecautionFallback = buildTailoredPrecautionFallback(
          hazardsSplit,
          appearance,
          odor
        );

        if (lastCompoundRecord) {
          lastCompoundRecord.precautionsFallback = tailoredPrecautionFallback;
        }

        out.classList.remove("error");
        out.innerHTML =
          '<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin-bottom:14px;">' +
            '<div id="cmpStructureBox" style="position:relative;background:var(--bg-primary);border:1px solid var(--border-color);border-radius:10px;padding:8px 8px 34px;flex:0 0 auto;width:min(240px,100%);aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;overflow:hidden;">' +
              '<div id="cmpStructureContent" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden;">' +
                '<svg id="cmpStructureSvg" viewBox="0 0 220 220" style="width:100%;height:100%;display:block;" role="img" aria-label="2D skeletal structure of ' + escapeHtml(title) + '"></svg>' +
              "</div>" +
              '<div id="cmpRendererPill" role="group" aria-label="Structure renderer" style="display:none;position:absolute;bottom:8px;left:50%;transform:translateX(-50%);align-items:center;padding:2px;border-radius:999px;background:var(--bg-secondary, #f1f5f9);border:1px solid var(--border-color);box-shadow:0 2px 6px rgba(0,0,0,0.08);z-index:2;">' + 
                '<button type="button" id="cmpModeSmilesBtn" style="border:none;border-radius:999px;padding:3px 10px;font-size:0.68rem;font-weight:700;cursor:pointer;line-height:1.2;transition:all 0.15s ease;">SMILES</button>' +
                '<button type="button" id="cmpModePubchemBtn" style="border:none;border-radius:999px;padding:3px 10px;font-size:0.68rem;font-weight:700;cursor:pointer;line-height:1.2;transition:all 0.15s ease;">PubChem</button>' +
              "</div>" +
            "</div>" +
            '<div style="flex:1;min-width:210px;">' +
              '<div class="res-metric-label">CID ' + cid + (casNum ? " • CAS " + escapeHtml(casNum) : "") + "</div>" +
              '<div style="font-size:1.12rem;font-weight:800;margin:2px 0;color:var(--text-primary);">' + escapeHtml(title) + " (" + formula + ")</div>" +
              '<div style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:8px;"><strong style="color:var(--text-primary);">IUPAC:</strong> ' + escapeHtml(iupac) + "</div>" +
              '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:0.74rem;">' +
                (smiles ? '<button type="button" class="btn-small" id="loadCmpToBuilderBtn">Open in Structure Builder</button>' : "") +
                '<a href="' + pubchemPageUrl + '" target="_blank" rel="noopener noreferrer" class="news-link">PubChem ' + UI_ICONS.arrowUpRight + "</a>" +
                '<a href="' + nistUrl + '" target="_blank" rel="noopener noreferrer" class="news-link">NIST WebBook ' + UI_ICONS.arrowUpRight + "</a>" +
                '<a href="' + comptoxUrl + '" target="_blank" rel="noopener noreferrer" class="news-link">CompTox ' + UI_ICONS.arrowUpRight + "</a>" +
              "</div>" +
            "</div>" +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Molecular Weight</div><div class="res-metric-val">' + escapeHtml(mw) + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Melting Point</div>' + mpHtml + "</div>" +
            '<div class="res-metric"><div class="res-metric-label">Boiling Point</div>' + bpHtml + "</div>" +
            '<div class="res-metric"><div class="res-metric-label">Density</div>' + densityHtml + "</div>" +
            pkaHtml +
          "</div>" +
          (solubText ? formatMagentaSection("Solubility", solubText, "Not reported", false) : "") +
          formatMagentaSection("Appearance / State", appearance, "Not reported", false) +
          formatMagentaSection("Odor", odor, "Not reported", false) +
          formatMagentaSection("GHS Hazards", hazardsSplit.slice(0, 6), "None listed in PUG View.", false) +
          formatMagentaSection(
            "Precautions",
            precautionsSplit.length ? precautionsSplit.slice(0, 6) : tailoredPrecautionFallback,
            "No precautions found in the sources.",
            false
          ) +
          formatMagentaSection("Ecotoxicity", ecotoxAll.slice(0, 3), "No primary ecotoxicity values listed.", true, ecotoxAll.length);

        lastCmpStructureSmiles = smiles;
        lastCmpStructureTitle = title;
        lastCmpStructureCid = cid;
        const isComplexSaltOrMetal = !smiles || smiles.indexOf(".") !== -1 || /\[(Cr|Fe|Cu|Pt|Pd|Zn|Mg|Na|K|Ca|Al|Hg|Pb|As)/i.test(smiles);
        cmpStructureMode = isComplexSaltOrMetal ? "pubchem" : "smiles";        
        drawCurrentCompoundStructure();

        const smiBtn = document.getElementById("cmpModeSmilesBtn");
        const pcBtn = document.getElementById("cmpModePubchemBtn");
        if (smiBtn) {
          smiBtn.addEventListener("click", function() {
            cmpStructureMode = "smiles";
            drawCurrentCompoundStructure();
          });
        }
        if (pcBtn) {
          pcBtn.addEventListener("click", function() {
            cmpStructureMode = "pubchem";
            drawCurrentCompoundStructure();
          });
        }

        const loadBtn = document.getElementById("loadCmpToBuilderBtn");
        if (loadBtn && smiles) {
          loadBtn.addEventListener("click", function() {
            const smiInput = document.getElementById("smilesImportInput");
            if (smiInput) smiInput.value = smiles;
            switchView("organic");
            importSmilesOrFormula(smiles);
          });
        }

        if (logIt) {
          logCalculation("Compound Finder", title + " (CID " + cid + ", " + rawFormula + ") | MW: " + mw + " | MP: " + mpSummary + " | BP: " + bpSummary);
        }
} catch (err) {
        out.classList.add("error");
        out.textContent = err.message || "Unable to retrieve compound data.";
        // Asynchronous "Did you mean:" suggestions from local reagent dictionary + PubChem
        (async function() {
          const localDym = getFuzzyWordMatches(rawQ, COMMON_REAGENTS, 4).map(function(m) { return m.text; });
          const pcDym = await fetchPubchemAutocomplete(rawQ);
          const merged = Array.from(new Set(pcDym.concat(localDym))).filter(function(s) {
            return s.toLowerCase() !== rawQ.toLowerCase();
          }).slice(0, 4);
          if (!merged.length || !out.classList.contains("error")) return;
          const bar = document.createElement("div");
          bar.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px;font-weight:500;";
          bar.innerHTML = "<span>Did you mean:</span>" + merged.map(function(s) {
            return '<button type="button" class="search-dym-chip" data-cmp-dym="' + escapeHtml(s) + '">' + escapeHtml(s) + "</button>";
          }).join("");
          out.appendChild(bar);
          bar.querySelectorAll("[data-cmp-dym]").forEach(function(btn) {
            btn.addEventListener("click", function() {
              qInput.value = btn.dataset.cmpDym;
              runCompoundLookup(true);
            });
          });
        })();
      }
      finally {
        if (searchBtn) { searchBtn.disabled = false; searchBtn.textContent = "Search"; }
      }
    }

    window._openCompoundSearch = function(queryStr) {
      const qEl = document.getElementById("cmpQueryInput");
      if (qEl) qEl.value = queryStr;
      switchView("labassist");
      activateLabSubtab("compound");
      runCompoundLookup(true);
    };

    setupFinderAutocomplete("cmpQueryInput", {
      minLen: 2,
      fetchSuggestions: async function(q, signal) {
        const pc = await fetchPubchemAutocomplete(q, signal);
        const fuzzy = pc.length ? [] : getFuzzyWordMatches(q, COMMON_REAGENTS, 3).map(function(m) { return m.text; });
        const groups = [];
        if (pc.length) {
          groups.push({
            label: "PubChem Compounds",
            items: pc.map(function(name) {
              return {
                title: name,
                tag: "PubChem",
                onPick: function() {
                  document.getElementById("cmpQueryInput").value = name;
                  runCompoundLookup(true);
                }
              };
            })
          });
        }
        return { groups: groups, dym: fuzzy };
      },
      onPickDym: function(val) {
        document.getElementById("cmpQueryInput").value = val;
        runCompoundLookup(true);
      }
    });

    onEl("searchCompoundBtn", "click", function() { runCompoundLookup(true); });
    const cmpInput = document.getElementById("cmpQueryInput");
    if (cmpInput) {
      cmpInput.addEventListener("keydown", function(e) {
        if (e.key === "Enter") {
          e.preventDefault();
          runCompoundLookup(true);
        }
      });
    }
    document.querySelectorAll(".cmp-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        if (cmpInput) cmpInput.value = btn.dataset.cmp;
        runCompoundLookup(true);
      });
    });

    onEl("exportCompoundCardBtn", "click", function() {
      if (!lastCompoundRecord) return;
      const r = lastCompoundRecord;
      const txt = [
        "COMPOUND DATA SHEET",
        "Generated: " + new Date().toLocaleString(),
        "------------------------------------------------------------",
        "Compound: " + r.title + " (CID: " + r.cid + ")",
        "IUPAC Name: " + r.iupac,
        "Formula: " + r.formula,
        "Molecular Weight: " + r.mw,
        "Appearance / State: " + r.appearance,
        "Odor: " + r.odor,
        "Melting Point: " + r.mp,
        "Boiling Point: " + r.bp,
        "Density: " + r.density,
        "",
        "HAZARDS:",
        r.ghsHazards.length ? r.ghsHazards.join("\n") : "None listed",
        "",
        "PRECAUTIONS:",
        r.ghsPrecautions.length ? r.ghsPrecautions.join("\n") : (r.precautionsFallback || "No precautions found in the sources."),
        "",
        "ECOTOXICITY:",
        r.ecotox.length ? r.ecotox.join("\n") : "None listed"
      ].join("\n");

      const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "photon-compound-" + r.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".txt";
      a.click();
      URL.revokeObjectURL(url);
    });

    renderCompoundDisclaimerBanner(document.getElementById("compoundDisclaimerBanner"));

    // 2. Stoichiometry & Yield (Merged Balancer + Yield & Purity)
    function populateYieldTargetProducts() {
      const sel = document.getElementById("yldTargetProductSelect");
      if (!sel || !currentBalancedData) return;
      const prevIdx = sel.value;
      const products = currentBalancedData
        .map(function(sp, idx) { return { sp: sp, idx: idx }; })
        .filter(function(item) { return !item.sp.isReactant; });

      sel.innerHTML = products.map(function(item) {
        return '<option value="' + item.idx + '">' + item.sp.displayFormula + " (coeff " + item.sp.coeff + ", MW " + item.sp.mw.toFixed(3) + " g/mol)</option>";
      }).join("");

      if (prevIdx && products.some(function(item) { return String(item.idx) === String(prevIdx); })) {
        sel.value = prevIdx;
      }
    }

    function calculateYieldAndPurity(logIt) {
      const modeEl = document.getElementById("yldModeSelect");
      const mode = modeEl ? modeEl.value : "manual";
      const mAct = parseFloat(document.getElementById("yldActualMass").value);
      const purityPct = parseFloat(document.getElementById("yldProductPurity").value);
      const out = document.getElementById("yieldResult");
      const linkedSummaryEl = document.getElementById("yldLinkedSummary");
      if (!out) return;

      if (isNaN(mAct) || mAct < 0 || !(purityPct > 0 && purityPct <= 100)) {
        out.classList.add("error");
        out.textContent = "Actual mass must be ≥ 0 and Product Purity must be between 0 and 100%.";
        return;
      }

      let theo = 0;
      let limitingLabel = "—";
      let limitingMolText = "—";
      let prodName = "Product";

      if (mode === "linked") {
        const sel = document.getElementById("yldTargetProductSelect");
        const prodIdx = sel ? parseInt(sel.value, 10) : -1;
        const targetProd = currentBalancedData && currentBalancedData[prodIdx];
        const extent = currentStoichMeta.minExtent || 0;
        const limSp = currentStoichMeta.limitingSpecies;

        if (!targetProd || !(extent > 0)) {
          if (linkedSummaryEl) linkedSummaryEl.textContent = "Enter reactant mass(es) above";
          out.classList.add("error");
          out.textContent = "Enter positive reactant mass(es) in the Stoichiometry table above to compute theoretical yield.";
          return;
        }

        const theoMol = extent * targetProd.coeff;
        theo = theoMol * targetProd.mw;
        prodName = targetProd.displayFormula;
        limitingLabel = limSp ? limSp.displayFormula : "Limiting Reactant";
        limitingMolText = (extent * (limSp ? limSp.coeff : 1)).toFixed(4) + " mol";
        if (linkedSummaryEl) {
          linkedSummaryEl.textContent = theo.toFixed(3) + " g " + prodName + " (" + theoMol.toFixed(4) + " mol)";
        }
      } else {
        const mR = parseFloat(document.getElementById("yldLimitingMass").value);
        const mwR = parseFloat(document.getElementById("yldLimitingMW").value);
        const cR = parseFloat(document.getElementById("yldCoeffR").value);
        const cP = parseFloat(document.getElementById("yldCoeffP").value);
        const mwP = parseFloat(document.getElementById("yldProdMW").value);
        if (!(mR > 0 && mwR > 0 && cR > 0 && cP > 0 && mwP > 0)) {
          out.classList.add("error");
          out.textContent = "All masses, molecular weights, and coefficients must be positive.";
          return;
        }
        const molR = mR / mwR;
        theo = molR * (cP / cR) * mwP;
        limitingMolText = molR.toFixed(5) + " mol";
      }

      out.classList.remove("error");
      const pureMass = mAct * (purityPct / 100);
      const crudePct = (mAct / theo) * 100;
      const purePct = (pureMass / theo) * 100;

      const yieldNote = purePct > 100.05
        ? '<div class="res-note" style="color:#dc2626;"><strong>Warning:</strong> Pure yield exceeds 100% — check for residual moisture/solvent, unremoved byproducts, or purity entry.</div>'
        : (purityPct < 100
          ? '<div class="res-note">Crude yield is ' + formatPctHtml(crudePct, 2) + "% before purity correction (" + purityPct.toFixed(1) + "% w/w).</div>"
          : "");

      const theoCardHtml = mode === "manual"
        ? '<div class="res-metric"><div class="res-metric-label">Theo. Yield</div><div class="res-metric-val">' + formatLabNumberHtml(theo, 3) + " g</div></div>"
        : "";

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">' + (mode === "linked" ? "Limiting (" + limitingLabel + ")" : "Limiting Moles") + '</div><div class="res-metric-val">' + limitingMolText + "</div></div>" +
          theoCardHtml +
          '<div class="res-metric"><div class="res-metric-label">% Yield</div><div class="res-metric-val">' + formatPctHtml(purePct, 2) + "%</div></div>" +
        "</div>" + yieldNote;

      if (logIt) {
        logCalculation("Stoichiometry & Yield", prodName + " | Theo: " + theo.toFixed(3) + " g | Pure Actual: " + pureMass.toFixed(3) + " g (" + purePct.toFixed(2) + "%)");
      }
    }

    onStoichUpdated = function() {
      populateYieldTargetProducts();
      calculateYieldAndPurity(false);
    };

    const yldModeSel = document.getElementById("yldModeSelect");
    if (yldModeSel) {
      yldModeSel.addEventListener("change", function() {
        const isLinked = yldModeSel.value === "linked";
        const lf = document.getElementById("yldLinkedFields");
        const mf = document.getElementById("yldManualFields");
        if (lf) lf.style.display = isLinked ? "block" : "none";
        if (mf) mf.style.display = isLinked ? "none" : "block";
        calculateYieldAndPurity(false);
      });
    }

    onEl("yldTargetProductSelect", "change", function() { calculateYieldAndPurity(false); });
    ["yldActualMass", "yldProductPurity", "yldLimitingMass", "yldLimitingMW", "yldCoeffR", "yldCoeffP", "yldProdMW"].forEach(function(id) {
      onEl(id, "input", function() { calculateYieldAndPurity(false); });
    });
    onEl("calcYieldBtn", "click", function() { calculateYieldAndPurity(true); });

    function runBalancer(logIt) {
      const eqInput = document.getElementById("eqInput");
      const out = document.getElementById("eqResultBox");
      if (!eqInput || !out) return;
      const modeVal = document.getElementById("eqBalanceMode")?.value || "molecular";
      const res = modeVal === "molecular"
        ? balanceChemicalEquation(eqInput.value)
        : balanceRedoxEquation(eqInput.value, modeVal === "redox_base" ? "basic" : "acidic");
      if (!res.ok) {
        out.classList.add("error");
        out.textContent = res.msg;
        return;
      }
      out.classList.remove("error");

      let stepsHtml = "";
      if (res.redoxSteps) {
        const rs = res.redoxSteps;
        if (rs.oxHalf && rs.redHalf) {
          stepsHtml =
            '<details class="res-note" style="cursor:pointer;">' +
              '<summary style="font-weight:700;color:var(--cmp-heading, #8A1538);user-select:none;">Half-Reaction Steps (' + (rs.medium === "basic" ? "Basic" : "Acidic") + " • " + rs.totalE + " e⁻ transferred)</summary>" +
              '<ol class="protocol-steps" style="margin-top:6px;">' +
                '<li><strong>Oxidation Half:</strong> <span class="mono">' + rs.oxHalf + "</span>" + (rs.multOx > 1 ? " <em>(×" + rs.multOx + ")</em>" : "") + "</li>" +
                '<li><strong>Reduction Half:</strong> <span class="mono">' + rs.redHalf + "</span>" + (rs.multRed > 1 ? " <em>(×" + rs.multRed + ")</em>" : "") + "</li>" +
                "<li><strong>Equalize &amp; Cancel:</strong> Multiply to cancel " + rs.totalE + " e⁻, then cancel common H₂O / " + (rs.medium === "basic" ? "OH⁻" : "H⁺") + " species.</li>" +
              "</ol>" +
            "</details>";
        } else if (rs.matrixNote) {
          stepsHtml = '<div class="res-note">' + rs.matrixNote + "</div>";
        }
      }

      out.innerHTML =
        '<div class="res-metric-label">Balanced Equation</div>' +
        '<div class="mono" style="font-size:1.05rem;font-weight:700;margin-top:2px;">' + res.text + "</div>" +
        stepsHtml;
      renderStoichTable(res.species);
      if (logIt) logCalculation(modeVal === "molecular" ? "Balancer" : ("Redox (" + (modeVal === "redox_base" ? "Basic" : "Acidic") + ")"), res.text);
    }

    const EQ_PRESETS = {
      molecular: [
        { label: "Iron Reduction", eq: "Fe2O3 + CO -> Fe + CO2" },
        { label: "Glucose Combustion", eq: "C6H12O6 + O2 -> CO2 + H2O" },
        { label: "Phosphate Acidulation", eq: "Ca3(PO4)2 + H2SO4 -> CaSO4 + H3PO4" }
      ],
      redox_acid: [
        { label: "MnO₄⁻ + Fe²⁺", eq: "MnO4- + Fe2+ -> Mn2+ + Fe3+" },
        { label: "Cr₂O₇²⁻ + C₂O₄²⁻", eq: "Cr2O7^2- + C2O4^2- -> Cr3+ + CO2" },
        { label: "Cu + NO₃⁻", eq: "Cu + NO3- -> Cu2+ + NO" }
      ],
      redox_base: [
        { label: "MnO₄⁻ + I⁻", eq: "MnO4- + I- -> MnO2 + I2" },
        { label: "Cl₂ Disprop.", eq: "Cl2 -> Cl- + ClO3-" },
        { label: "Cr(OH)₃ + ClO⁻", eq: "Cr(OH)3 + ClO- -> CrO4^2- + Cl-" }
      ]
    };

    function renderEqPresetChips(mode) {
      const box = document.getElementById("eqPresetChips");
      const lbl = document.getElementById("eqInputLabel");
      if (lbl) {
        lbl.innerHTML = mode === "molecular"
          ? "Equation (use <code>-&gt;</code> or <code>=</code>)"
          : "Ionic Equation (use <code>-&gt;</code> or <code>=</code>; charges like <code>MnO4-</code>, <code>Cr2O7^2-</code>, <code>Fe2+</code>)";
      }
      if (!box) return;
      const list = EQ_PRESETS[mode] || EQ_PRESETS.molecular;
      box.innerHTML = list.map(function(p) {
        return '<button type="button" class="chip-btn eq-preset" data-eq="' + escapeHtml(p.eq) + '">' + p.label + "</button>";
      }).join("");
      box.querySelectorAll(".eq-preset").forEach(function(btn) {
        btn.addEventListener("click", function() {
          document.getElementById("eqInput").value = btn.dataset.eq;
          runBalancer(true);
        });
      });
    }

    onEl("eqBalanceMode", "change", function(e) {
      const m = e.target.value;
      renderEqPresetChips(m);
      const inp = document.getElementById("eqInput");
      const allPresetEqs = [].concat(EQ_PRESETS.molecular, EQ_PRESETS.redox_acid, EQ_PRESETS.redox_base).map(function(p) { return p.eq; });
      if (inp && (!inp.value.trim() || allPresetEqs.indexOf(inp.value.trim()) !== -1)) {
        if (m === "redox_acid") inp.value = EQ_PRESETS.redox_acid[0].eq;
        else if (m === "redox_base") inp.value = EQ_PRESETS.redox_base[0].eq;
        else inp.value = EQ_PRESETS.molecular[0].eq;
      }
      runBalancer(false);
    });

    onEl("balanceEqBtn", "click", function() { runBalancer(true); });
    onEl("eqInput", "keydown", function(e) { if (e.key === "Enter") { e.preventDefault(); runBalancer(true); } });
    renderEqPresetChips("molecular");
    runBalancer(false);
    
    // 3. Dilution & Solution Protocol
    function runDilutionCalc(logIt) {
      const c1 = parseFloat(document.getElementById("dilC1").value);
      const c2 = parseFloat(document.getElementById("dilC2").value);
      const v2 = parseFloat(document.getElementById("dilV2").value);
      const out = document.getElementById("dilutionResult");
      if (!(c1 > 0 && c2 >= 0 && v2 > 0) || c2 > c1) {
        out.classList.add("error");
        out.textContent = "Ensure C₁ ≥ C₂ > 0 and V₂ > 0.";
        return;
      }
      out.classList.remove("error");
      const v1 = (c2 * v2) / c1;
      const solventVol = v2 - v1;
      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Aliquot Volume (V₁)</div><div class="res-metric-val">' + formatLabNumberHtml(v1, 2) + " mL</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Diluent Added</div><div class="res-metric-val">' + formatLabNumberHtml(solventVol, 2) + " mL</div></div>" +
        "</div>" +
        '<ol class="protocol-steps">' +
          "<li>Pipette <strong>" + formatLabNumberHtml(v1, 2) + " mL</strong> of " + formatLabNumberHtml(c1, 4) + " M stock into a clean " + formatLabNumberHtml(v2, 2) + " mL volumetric flask.</li>" +
          "<li>Add ~" + (v2 * 0.6).toFixed(0) + " mL solvent and swirl gently.</li>" +
          "<li>Dilute to the <strong>" + v2.toFixed(2) + " mL</strong> mark and invert 10×.</li>" +
        "</ol>";
      if (logIt) logCalculation("Dilution", "V₁ = " + v1.toFixed(2) + " mL of " + c1 + " M → " + v2 + " mL of " + c2 + " M");
    }
    ["dilC1", "dilC2", "dilV2"].forEach(function(id) { onEl(id, "input", function() { runDilutionCalc(false); }); });
    onEl("calcDilutionBtn", "click", function() { runDilutionCalc(true); });
    runDilutionCalc(false);

    function runSolidSolCalc(logIt) {
      const f = document.getElementById("solFormula").value;
      const dispF = formatChemFormula(f);
      const m = parseFloat(document.getElementById("solMolarity").value);
      const vMl = parseFloat(document.getElementById("solVol").value);
      const out = document.getElementById("solidSolResult");
      const mwRes = calculateMolarMass(f);
      if (!mwRes.ok || !(m > 0 && vMl > 0)) {
        out.classList.add("error");
        out.textContent = "Enter valid formula, molarity, and volume.";
        return;
      }
      out.classList.remove("error");
      const grams = m * (vMl / 1000) * mwRes.mass;
      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Mass Required</div><div class="res-metric-val">' + formatLabNumberHtml(grams, 3) + " g</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Molar Mass</div><div class="res-metric-val">' + formatLabNumberHtml(mwRes.mass, 3) + " g/mol</div></div>" +
        "</div>" +
        '<ol class="protocol-steps">' +
          "<li>Weigh <strong>" + formatLabNumberHtml(grams, 3) + " g</strong> of " + dispF + " on an analytical balance.</li>" +
          "<li>Dissolve completely in ~" + (vMl * 0.6).toFixed(0) + " mL deionized water.</li>" +
          "<li>Transfer to a <strong>" + vMl + " mL</strong> volumetric flask and dilute to the mark.</li>" +
        "</ol>";
      if (logIt) logCalculation("Solution Prep", grams.toFixed(3) + " g " + dispF + " in " + vMl + " mL (" + m + " M)");
    }
    ["solFormula", "solMolarity", "solVol"].forEach(function(id) { onEl(id, "input", function() { runSolidSolCalc(false); }); });
    onEl("calcSolidSolBtn", "click", function() { runSolidSolCalc(true); });
    runSolidSolCalc(false);
    
    // 4. Advanced Buffer Prep
    const bufPreset = document.getElementById("bufPreset");
    const bufPka = document.getElementById("bufPka");
    const bufPrepMode = document.getElementById("bufPrepMode");
    const unitLabelMap = { "1e-6": "µL", "1e-3": "mL", "1": "L" };
    const massLabelMap = { "1e-3": "mg", "1": "g", "1e3": "kg" };

    let bufNotesOpen = false;
    const BUFFER_SYSTEM_PRESETS = {
      acetate: {
        pka: 4.76,
        mode: "solids",
        mwHA: 60.05,
        mwA: 82.03,
        slRole: "solidA_liqHA",
        slSolidMW: 82.03,
        slLiqMW: 60.05,
        slDensity: 1.05,
        slPurity: 99.7,
        neutDir: "acid_plus_base",
        neutSolidMW: 60.05
      },
      citrate: {
        pka: 4.76,
        mode: "solids",
        mwHA: 214.11,
        mwA: 236.09,
        slRole: "solidA_liqHA",
        slSolidMW: 294.10,
        slLiqMW: 210.14,
        slDensity: 1.54,
        slPurity: 100.0,
        neutDir: "acid_plus_base",
        neutSolidMW: 192.12
      },
      phosphate: {
        pka: 7.20,
        mode: "solids",
        mwHA: 136.09,
        mwA: 141.96,
        slRole: "solidA_liqHA",
        slSolidMW: 141.96,
        slLiqMW: 98.00,
        slDensity: 1.685,
        slPurity: 85.0,
        neutDir: "acid_plus_base",
        neutSolidMW: 136.09
      },
      tris: {
        pka: 8.06,
        mode: "solids",
        mwHA: 157.60,
        mwA: 121.14,
        slRole: "solidHA_liqA",
        slSolidMW: 157.60,
        slLiqMW: 121.14,
        slDensity: 1.03,
        slPurity: 99.0,
        neutDir: "acid_plus_base",
        neutSolidMW: 157.60
      },
      borate: {
        pka: 9.24,
        mode: "neutralization",
        mwHA: 61.83,
        mwA: 137.86,
        slRole: "solidHA_liqA",
        slSolidMW: 61.83,
        slLiqMW: 40.00,
        slDensity: 1.00,
        slPurity: 100.0,
        neutDir: "acid_plus_base",
        neutSolidMW: 61.83
      },
      ammonium: {
        pka: 9.25,
        mode: "solid_liquid",
        mwHA: 53.49,
        mwA: 17.03,
        slRole: "solidHA_liqA",
        slSolidMW: 53.49,
        slLiqMW: 17.03,
        slDensity: 0.90,
        slPurity: 28.0,
        neutDir: "acid_plus_base",
        neutSolidMW: 53.49
      },
      carbonate: {
        pka: 10.33,
        mode: "solids",
        mwHA: 84.01,
        mwA: 105.99,
        slRole: "solidA_liqHA",
        slSolidMW: 105.99,
        slLiqMW: 62.03,
        slDensity: 1.00,
        slPurity: 100.0,
        neutDir: "acid_plus_base",
        neutSolidMW: 84.01
      }
    };

    const BUFFER_PREP_NOTES = {
      acetate: [
        "<strong>Fume Hood &amp; Corrosivity:</strong> Glacial acetic acid (17.4 M, ρ ≈ 1.05 g/mL) is volatile and corrosive—pipette in a fume hood.",
        "<strong>Hydrate Check:</strong> Default A⁻ MW (82.03 g/mol) is anhydrous CH₃COONa (hygroscopic); if using trihydrate (CH₃COONa·3H₂O), update A⁻ MW to <strong>136.08 g/mol</strong>.",
        "<strong>Alternative Scheme &amp; Storage:</strong> Can be prepared by titrating glacial acetic acid with 1 M NaOH (or KOH for K⁺-required assays); filter-sterilize (0.22 µm) to prevent fungal growth."
      ],
      citrate: [
        "<strong>Triprotic System:</strong> Citric acid has three overlapping pKₐs (3.13, 4.76, 6.40), buffering across pH 3.0–6.2. Default Solids uses monosodium/disodium citrate (pKₐ₂ = 4.76).",
        "<strong>Metal Chelation Clash:</strong> Citrate strongly chelates Ca²⁺, Mg²⁺, and Fe³⁺—avoid in assays requiring free divalent metal cofactors unless chelation is intended.",
        "<strong>Alternative Scheme &amp; Hydrates:</strong> Commonly made by mixing <strong>Citric Acid Monohydrate (MW 210.14)</strong> and <strong>Trisodium Citrate Dihydrate (MW 294.10)</strong>, or by titrating citric acid with NaOH; store at 4 °C or filter-sterilize to prevent mold."
      ],
      phosphate: [
        "<strong>Precipitation Clash:</strong> Phosphate precipitates Ca²⁺, Mg²⁺, Zn²⁺, and Fe³⁺—avoid with hard water or divalent-cation enzyme buffers.",
        "<strong>Hydrate &amp; Counterion Check:</strong> Default MWs match KH₂PO₄ (136.09) + anhydrous Na₂HPO₄ (141.96). For all-sodium or heptahydrate salts, use NaH₂PO₄·H₂O (<strong>137.99</strong>) / Na₂HPO₄·7H₂O (<strong>268.07</strong>). Avoid K⁺ salts if running SDS-PAGE.",
        "<strong>Optional Reagents &amp; Alt. Scheme:</strong> Add 137 mM NaCl + 2.7 mM KCl for isotonic PBS, or titrate H₃PO₄ / NaH₂PO₄ with NaOH (Partial Neutralization)."
      ],
      tris: [
        "<strong>Temperature Sensitivity:</strong> Tris pKₐ drops sharply with warming (ΔpKₐ/ΔT ≈ −0.028 K⁻¹)—always measure and adjust pH at the exact working temperature.",
        "<strong>Electrode &amp; Reactivity Clashes:</strong> Single-junction Ag/AgCl pH electrodes clog via Tris–Ag⁺ complexes (use a double-junction or calomel electrode). Primary amine clashes with aldehydes (glutaraldehyde, formaldehyde) and NHS-esters.",
        "<strong>Alternative Scheme:</strong> Most commonly prepared by dissolving solid <strong>Tris base (MW 121.14)</strong> and titrating down with concentrated/1 M HCl (switch Neutralization Direction to <em>Base + Strong Acid</em>)."
      ],
      borate: [
        "<strong>Polyborate &amp; Temperature Shifts:</strong> Above ~0.05 M, borate forms polyborate species (B₃O₃(OH)₄⁻) that shift effective pKₐ; pKₐ also drifts slightly with temperature (−0.008 K⁻¹).",
        "<strong>Cis-Diol &amp; CO₂ Clashes:</strong> Borate forms covalent complexes with cis-diols (sugars, ribose/RNA, glycerol, catechol)—avoid in carbohydrate assays unless intended (e.g., TBE). Alkaline borate absorbs atmospheric CO₂; keep capped.",
        "<strong>Solubility &amp; Alternative Scheme:</strong> Boric acid (H₃BO₃, MW 61.83) dissolves slowly in cold water (warm gently ≤ 40 °C). Alt. prep: mix Boric Acid + <strong>Borax (Na₂B₄O₇·10H₂O, MW 381.37)</strong>, noting 1 mol Borax provides 2 mol H₃BO₃ + 2 mol B(OH)₄⁻."
      ],
      ammonium: [
        "<strong>Volatility &amp; pH Drift:</strong> NH₃ gas escapes rapidly from open vessels, causing pH to drift downward—prepare fresh, cap tightly, and handle concentrated NH₄OH (~28–30% w/w) in a fume hood.",
        "<strong>Reactivity &amp; Complexation Clashes:</strong> Ammonia coordinates Cu²⁺, Ni²⁺, Ag⁺, and Zn²⁺, and reacts with aldehydes, ketones, and hypochlorite.",
        "<strong>Alternative Scheme:</strong> Weigh solid <strong>NH₄Cl (MW 53.49)</strong> and partially neutralize with standardized NaOH, or dilute aqueous NH₄OH and titrate with HCl."
      ],
      carbonate: [
        "<strong>Atmospheric CO₂ Drift:</strong> Alkaline carbonate absorbs CO₂ from air (lowering pH) while acidic/neutral solutions degas CO₂—cap tightly and do not sparge or autoclave open.",
        "<strong>Solubility &amp; Thermal Limit:</strong> NaHCO₃ has moderate solubility (~96 g/L at 20 °C) and decomposes above ~40 °C releasing CO₂; dissolve at room temperature. Precipitates Ca²⁺ and Mg²⁺.",
        "<strong>Alternative Scheme:</strong> Dissolve NaHCO₃ (MW 84.01) and titrate upward with 1 M NaOH (Partial Neutralization), or mix NaHCO₃ + Na₂CO₃ (anhydrous 105.99 / decahydrate 286.14)."
      ],
      custom: [
        "<strong>Hydrate &amp; Activity Check:</strong> Verify anhydrous vs. hydrate molar masses on the reagent bottle; at ionic strengths &gt; 0.1 M, activity coefficients shift measured pH by 0.05–0.20 units from ideal Henderson–Hasselbalch.",
        "<strong>CO₂ &amp; Temperature Precautions:</strong> Buffers above pH 8.5 slowly absorb atmospheric CO₂ (cap tightly), and amine buffers shift pKₐ with temperature—calibrate the pH meter at working temperature."
      ]
    };
    
    function setPrepModePanels(mode) {
      ["solids", "stocks", "solid_liquid", "neutralization"].forEach(function(id) {
        const panel = document.getElementById("bufInputs-" + id);
        if (panel) panel.style.display = id === mode ? "block" : "none";
      });
    }

    function applyBufferPreset(key) {
      const preset = BUFFER_SYSTEM_PRESETS[key];
      if (!preset) return;

      const pkaStr = preset.pka.toFixed(2);
      if (bufPka) bufPka.value = pkaStr;

      const bufPh = document.getElementById("bufPh");
      if (bufPh) bufPh.value = pkaStr;

      const mwHAEl = document.getElementById("bufMwHA");
      const mwAEl = document.getElementById("bufMwA");
      if (mwHAEl) mwHAEl.value = preset.mwHA.toFixed(2);
      if (mwAEl) mwAEl.value = preset.mwA.toFixed(2);

      const slRoleEl = document.getElementById("bufSLRole");
      const slSolidMwEl = document.getElementById("bufSLSolidMW");
      const slLiqMwEl = document.getElementById("bufSLLiqMW");
      const slDensEl = document.getElementById("bufSLLiqDensity");
      const slPurityEl = document.getElementById("bufSLLiqPurity");
      if (slRoleEl) slRoleEl.value = preset.slRole;
      if (slSolidMwEl) slSolidMwEl.value = preset.slSolidMW.toFixed(2);
      if (slLiqMwEl) slLiqMwEl.value = preset.slLiqMW.toFixed(2);
      if (slDensEl) slDensEl.value = preset.slDensity;
      const slDensUnitEl = document.getElementById("bufSLDensityUnit");
      if (slDensUnitEl) slDensUnitEl.value = "1";
      if (slPurityEl) slPurityEl.value = preset.slPurity;

      const neutDirEl = document.getElementById("bufNeutDirection");
      const neutMwEl = document.getElementById("bufNeutSolidMW");
      if (neutDirEl) neutDirEl.value = preset.neutDir;
      if (neutMwEl) neutMwEl.value = preset.neutSolidMW.toFixed(2);

      if (bufPrepMode) {
        bufPrepMode.value = preset.mode;
        setPrepModePanels(preset.mode);
      }
    }

    if (bufPreset) {
      bufPreset.addEventListener("change", function() {
        applyBufferPreset(bufPreset.value);
        computeBufferRecipe(false);
      });
    }
    if (bufPka && bufPreset) {
      bufPka.addEventListener("input", function() { bufPreset.value = "custom"; });
    }

    if (bufPrepMode) {
      bufPrepMode.addEventListener("change", function() {
        setPrepModePanels(bufPrepMode.value);
        computeBufferRecipe(false);
      });
    }

    function computeBufferRecipe(logIt) {
      const pka = parseFloat(document.getElementById("bufPka").value);
      const ph = parseFloat(document.getElementById("bufPh").value);
      const concRaw = parseFloat(document.getElementById("bufConc").value);
      const concFactor = parseFloat(document.getElementById("bufConcUnit").value);
      const volRaw = parseFloat(document.getElementById("bufVol").value);
      const volFactor = parseFloat(document.getElementById("bufVolUnit").value);
      const mode = document.getElementById("bufPrepMode").value;
      const out = document.getElementById("bufferResult");
      if (!out) return;

      const concM = concRaw * concFactor;
      const volL = volRaw * volFactor;

      if (isNaN(pka) || isNaN(ph) || !(concM > 0 && volL > 0)) {
        out.classList.add("error");
        out.textContent = "Enter valid pKₐ, target pH, buffer concentration, and final volume.";
        return;
      }

      const ratio = Math.pow(10, ph - pka);
      const haConc = concM / (1 + ratio);
      const aConc = concM - haConc;
      const molHA = haConc * volL;
      const molA = aConc * volL;
      const totalMol = concM * volL;

      let recipeHtml = "";
      let summaryLog = "[A⁻]/[HA] = " + ratio.toFixed(3);

      if (mode === "solids") {
        const mwHA = parseFloat(document.getElementById("bufMwHA").value);
        const mwA = parseFloat(document.getElementById("bufMwA").value);
        const outMassFactor = parseFloat(document.getElementById("bufOutMassUnit").value);
        const massUnitStr = massLabelMap[document.getElementById("bufOutMassUnit").value] || "g";
        if (!(mwHA > 0 && mwA > 0)) {
          out.classList.add("error");
          out.textContent = "Enter positive molar masses for HA and A⁻.";
          return;
        }
        const mHA = (molHA * mwHA) / outMassFactor;
        const mA = (molA * mwA) / outMassFactor;
        recipeHtml =
          '<div class="res-grid" style="margin-top:8px;">' +
            '<div class="res-metric"><div class="res-metric-label">Weak Acid (HA) Mass</div><div class="res-metric-val">' + formatLabNumberHtml(mHA, 3) + " " + massUnitStr + '</div><div class="res-metric-sub">' + formatLabNumberHtml(molHA * 1000, 2) + " mmol</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Conj. Base (A⁻) Mass</div><div class="res-metric-val">' + formatLabNumberHtml(mA, 3) + " " + massUnitStr + '</div><div class="res-metric-sub">' + formatLabNumberHtml(molA * 1000, 2) + " mmol</div></div>" +
          "</div>" +
          '<ol class="protocol-steps">' +
            "<li>Weigh <strong>" + formatLabNumberHtml(mHA, 3) + " " + massUnitStr + "</strong> of weak acid (HA) and <strong>" + formatLabNumberHtml(mA, 3) + " " + massUnitStr + "</strong> of conjugate base salt (A⁻).</li>" +
            "<li>Dissolve both solids in ~80% of final solvent volume, verify pH (" + ph.toFixed(2) + "), and dilute to final volume.</li>" +
          "</ol>";
        summaryLog += " | HA: " + mHA.toFixed(3) + " " + massUnitStr + ", A⁻: " + mA.toFixed(3) + " " + massUnitStr;
      } else if (mode === "stocks") {
        const sHA = parseFloat(document.getElementById("bufStockHA").value) * parseFloat(document.getElementById("bufStockHAUnit").value);
        const sA = parseFloat(document.getElementById("bufStockA").value) * parseFloat(document.getElementById("bufStockAUnit").value);
        const outVolFactor = parseFloat(document.getElementById("bufOutVolUnit").value);
        const volUnitStr = unitLabelMap[document.getElementById("bufOutVolUnit").value] || "mL";
        if (!(sHA > 0 && sA > 0)) {
          out.classList.add("error");
          out.textContent = "Enter positive stock solution concentrations.";
          return;
        }
        const vHA_L = molHA / sHA;
        const vA_L = molA / sA;
        const vWater_L = volL - (vHA_L + vA_L);
        if (vWater_L < -1e-9) {
          out.classList.add("error");
          out.textContent = "Stock concentrations are too dilute to reach target buffer molarity (" + (vHA_L + vA_L).toFixed(3) + " L > " + volL.toFixed(3) + " L).";
          return;
        }
        const vHA_out = vHA_L / outVolFactor;
        const vA_out = vA_L / outVolFactor;
        const vW_out = Math.max(0, vWater_L) / outVolFactor;
        recipeHtml =
          '<div class="res-grid" style="margin-top:8px;">' +
            '<div class="res-metric"><div class="res-metric-label">HA Stock Aliquot</div><div class="res-metric-val">' + formatLabNumberHtml(vHA_out, 2) + " " + volUnitStr + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">A⁻ Stock Aliquot</div><div class="res-metric-val">' + formatLabNumberHtml(vA_out, 2) + " " + volUnitStr + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Deionized Water</div><div class="res-metric-val">' + formatLabNumberHtml(vW_out, 2) + " " + volUnitStr + "</div></div>" +
          "</div>" +
          '<ol class="protocol-steps">' +
            "<li>Combine <strong>" + formatLabNumberHtml(vHA_out, 2) + " " + volUnitStr + "</strong> of HA stock and <strong>" + formatLabNumberHtml(vA_out, 2) + " " + volUnitStr + "</strong> of A⁻ stock.</li>" +
            "<li>Dilute with <strong>" + formatLabNumberHtml(vW_out, 2) + " " + volUnitStr + "</strong> deionized water to final volume and mix thoroughly.</li>" +
          "</ol>";
        summaryLog += " | V(HA): " + vHA_out.toFixed(2) + " " + volUnitStr + ", V(A⁻): " + vA_out.toFixed(2) + " " + volUnitStr;
      } else if (mode === "solid_liquid") {
        const role = document.getElementById("bufSLRole").value;
        const solidMW = parseFloat(document.getElementById("bufSLSolidMW").value);
        const liqMW = parseFloat(document.getElementById("bufSLLiqMW").value);
        const densVal = parseFloat(document.getElementById("bufSLLiqDensity").value) * parseFloat(document.getElementById("bufSLDensityUnit").value);
        const purityPct = parseFloat(document.getElementById("bufSLLiqPurity").value);
        const massFactor = parseFloat(document.getElementById("bufSLMassUnit").value);
        const massUnitStr = massLabelMap[document.getElementById("bufSLMassUnit").value] || "g";
        const outVolFactor = parseFloat(document.getElementById("bufSLVolUnit").value);
        const volUnitStr = unitLabelMap[document.getElementById("bufSLVolUnit").value] || "mL";

        if (!(solidMW > 0 && liqMW > 0 && densVal > 0 && purityPct > 0 && purityPct <= 100)) {
          out.classList.add("error");
          out.textContent = "Enter valid MWs, liquid density, and purity (0–100%).";
          return;
        }

        const molSolid = role === "solidA_liqHA" ? molA : molHA;
        const molLiq = role === "solidA_liqHA" ? molHA : molA;
        const solidGrams = molSolid * solidMW;
        const liqPureGrams = molLiq * liqMW;
        const liqSolutionGrams = liqPureGrams / (purityPct / 100);
        const liqMl = liqSolutionGrams / densVal;
        const liqVolL = liqMl / 1000;

        const solidOut = solidGrams / massFactor;
        const liqVolOut = liqVolL / outVolFactor;
        const solidLabel = role === "solidA_liqHA" ? "Solid Conj. Base (A⁻)" : "Solid Weak Acid (HA)";
        const liqLabel = role === "solidA_liqHA" ? "Liquid Weak Acid (HA)" : "Liquid Conj. Base (A⁻)";

        recipeHtml =
          '<div class="res-grid" style="margin-top:8px;">' +
            '<div class="res-metric"><div class="res-metric-label">' + solidLabel + '</div><div class="res-metric-val">' + formatLabNumberHtml(solidOut, 3) + " " + massUnitStr + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">' + liqLabel + '</div><div class="res-metric-val">' + formatLabNumberHtml(liqVolOut, 3) + " " + volUnitStr + "</div></div>" +
          "</div>" +
          '<ol class="protocol-steps">' +
            "<li>Weigh <strong>" + formatLabNumberHtml(solidOut, 3) + " " + massUnitStr + "</strong> of the solid component and dissolve in ~75% solvent.</li>" +
            "<li>Pipette <strong>" + formatLabNumberHtml(liqVolOut, 3) + " " + volUnitStr + "</strong> of the liquid reagent (ρ = " + densVal.toFixed(3) + " g/cm³, " + purityPct + "% w/w) and dilute to volume.</li>" +
          "</ol>";
        summaryLog += " | Solid: " + solidOut.toFixed(3) + " " + massUnitStr + ", Liq: " + liqVolOut.toFixed(3) + " " + volUnitStr;
      } else if (mode === "neutralization") {
        const dir = document.getElementById("bufNeutDirection").value;
        const solidMW = parseFloat(document.getElementById("bufNeutSolidMW").value);
        const titrantM = parseFloat(document.getElementById("bufNeutTitrantConc").value) * parseFloat(document.getElementById("bufNeutTitrantUnit").value);
        const massFactor = parseFloat(document.getElementById("bufNeutMassUnit").value);
        const massUnitStr = massLabelMap[document.getElementById("bufNeutMassUnit").value] || "g";
        const outVolFactor = parseFloat(document.getElementById("bufNeutVolUnit").value);
        const volUnitStr = unitLabelMap[document.getElementById("bufNeutVolUnit").value] || "mL";

        if (!(solidMW > 0 && titrantM > 0)) {
          out.classList.add("error");
          out.textContent = "Enter valid starting solid MW and strong titrant concentration.";
          return;
        }

        const startGrams = totalMol * solidMW;
        const molTitrantNeeded = dir === "acid_plus_base" ? molA : molHA;
        const titrantVolL = molTitrantNeeded / titrantM;

        if (titrantVolL > volL) {
          out.classList.add("error");
          out.textContent = "Strong titrant volume (" + (titrantVolL * 1000).toFixed(1) + " mL) exceeds final buffer volume.";
          return;
        }

        const solidOut = startGrams / massFactor;
        const titrantVolOut = titrantVolL / outVolFactor;
        const startLabel = dir === "acid_plus_base" ? "Total Weak Acid (HA)" : "Total Conj. Base (A⁻)";
        const titrantLabel = dir === "acid_plus_base" ? "Strong Base (OH⁻)" : "Strong Acid (H₃O⁺)";

        recipeHtml =
          '<div class="res-grid" style="margin-top:8px;">' +
            '<div class="res-metric"><div class="res-metric-label">' + startLabel + '</div><div class="res-metric-val">' + formatLabNumberHtml(solidOut, 3) + " " + massUnitStr + '</div><div class="res-metric-sub">' + formatLabNumberHtml(totalMol * 1000, 2) + " mmol total</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">' + titrantLabel + '</div><div class="res-metric-val">' + formatLabNumberHtml(titrantVolOut, 2) + " " + volUnitStr + '</div><div class="res-metric-sub">' + formatLabNumberHtml(molTitrantNeeded * 1000, 2) + " mmol reacted</div></div>" +
          "</div>" +
          '<ol class="protocol-steps">' +
            "<li>Weigh <strong>" + formatLabNumberHtml(solidOut, 3) + " " + massUnitStr + "</strong> of starting solid and dissolve in ~60% final solvent volume.</li>" +
            "<li>Add <strong>" + formatLabNumberHtml(titrantVolOut, 2) + " " + volUnitStr + "</strong> of strong titrant to generate the conjugate pair in situ, then dilute to final volume.</li>" +
          "</ol>";
        summaryLog += " | Start: " + solidOut.toFixed(3) + " " + massUnitStr + " + " + titrantVolOut.toFixed(2) + " " + volUnitStr + " titrant";
      }

      out.classList.remove("error");
      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Ratio [A⁻] / [HA]</div><div class="res-metric-val">' + formatLabNumberHtml(ratio, 3) + '</div><div class="res-metric-sub">pH ' + ph.toFixed(2) + " vs pKₐ " + pka.toFixed(2) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">[A⁻] / [HA] Conc.</div><div class="res-metric-val">' + formatLabNumberHtml(aConc, 4) + " / " + formatLabNumberHtml(haConc, 4) + " M</div></div>" +
        "</div>" +
        (Math.abs(ph - pka) > 1.0
          ? '<div class="res-note" style="color:#d97706;"><strong>Capacity Warning:</strong> Target pH (' + ph.toFixed(2) + ") is outside optimal buffering range (pKₐ ± 1 = " + (pka - 1).toFixed(2) + "–" + (pka + 1).toFixed(2) + ").</div>"
          : "") +
        recipeHtml +
        (function() {
          const presetKey = (bufPreset && bufPreset.value) || "custom";
          const noteItems = BUFFER_PREP_NOTES[presetKey] || BUFFER_PREP_NOTES.custom;
          return '<details class="res-note" id="bufNotesDetails" style="cursor:pointer;"' + (bufNotesOpen ? " open" : "") + ">" +
            '<summary style="font-weight:700;color:var(--cmp-heading, #8A1538);user-select:none;">Preparation Notes, Precautions &amp; Alternatives</summary>' +
            '<ul style="margin:6px 0 0 18px;padding:0;line-height:1.45;color:var(--text-secondary);">' +
              noteItems.map(function(n) { return '<li style="margin-bottom:4px;">' + n + "</li>"; }).join("") +
            "</ul>" +
          "</details>";
        })() +
        '<div style="margin-top:8px;"><button type="button" class="btn-small" id="copyBufferRecipeBtn">Copy Recipe</button></div>';

      onEl("copyBufferRecipeBtn", "click", function() {
        const steps = Array.from(out.querySelectorAll(".protocol-steps li")).map(function(li, i) { return (i + 1) + ". " + li.textContent.trim(); }).join("\n");
        const txt = "Buffer pH " + ph.toFixed(2) + " (pKₐ " + pka.toFixed(2) + ", " + concRaw + " " + (concFactor === 1 ? "M" : "mM") + ", " + volRaw + " " + (unitLabelMap[document.getElementById("bufVolUnit").value] || "mL") + ")\n" + steps;
        const btn = document.getElementById("copyBufferRecipeBtn");
        copyTextModern(txt, function() {
          if (btn) { btn.textContent = "Copied"; setTimeout(function() { btn.textContent = "Copy Recipe"; }, 1100); }
        });
      });
      
      if (logIt) logCalculation("Buffer pH " + ph.toFixed(2), summaryLog);
    }
    
    [
      "bufPka", "bufPh", "bufConc", "bufConcUnit", "bufVol", "bufVolUnit",
      "bufMwHA", "bufMwA", "bufOutMassUnit", "bufStockHA", "bufStockHAUnit",
      "bufStockA", "bufStockAUnit", "bufOutVolUnit", "bufSLRole", "bufSLSolidMW",
      "bufSLLiqMW", "bufSLLiqDensity", "bufSLDensityUnit", "bufSLLiqPurity",
      "bufSLMassUnit", "bufSLVolUnit", "bufNeutDirection", "bufNeutSolidMW",
      "bufNeutTitrantConc", "bufNeutTitrantUnit", "bufNeutMassUnit", "bufNeutVolUnit"
    ].forEach(function(id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener(el.tagName === "SELECT" ? "change" : "input", function() { computeBufferRecipe(false); });
    });

    onEl("calcBufferBtn", "click", function() { computeBufferRecipe(true); });
    computeBufferRecipe(false);

    // 5. Unified Unit & Concentration Converter + SF Calculator + Constants
    const unitCat = document.getElementById("unitCategory");
    const unitFrom = document.getElementById("unitFrom");
    const unitTo = document.getElementById("unitTo");
    const unitMwGroup = document.getElementById("unitMwGroup");
    const unitValInput = document.getElementById("unitVal");

    const CONC_UNIT_LABELS = [
      "M (mol/L)",
      "mM (mmol/L)",
      "µM (µmol/L)",
      "nM (nmol/L)",
      "ppm (mg/L)",
      "ppb (µg/L)",
      "% w/v (g/100 mL)",
      "g/L"
    ];

    function concToMolar(val, unit, mw) {
      if (unit === "M (mol/L)") return val;
      if (unit === "mM (mmol/L)") return val * 1e-3;
      if (unit === "µM (µmol/L)") return val * 1e-6;
      if (unit === "nM (nmol/L)") return val * 1e-9;
      if (unit === "g/L") return val / mw;
      if (unit === "ppm (mg/L)") return (val * 1e-3) / mw;
      if (unit === "ppb (µg/L)") return (val * 1e-6) / mw;
      if (unit === "% w/v (g/100 mL)") return (val * 10) / mw;
      return NaN;
    }

    function molarToConc(molar, unit, mw) {
      if (unit === "M (mol/L)") return molar;
      if (unit === "mM (mmol/L)") return molar * 1e3;
      if (unit === "µM (µmol/L)") return molar * 1e6;
      if (unit === "nM (nmol/L)") return molar * 1e9;
      if (unit === "g/L") return molar * mw;
      if (unit === "ppm (mg/L)") return molar * mw * 1e3;
      if (unit === "ppb (µg/L)") return molar * mw * 1e6;
      if (unit === "% w/v (g/100 mL)") return (molar * mw) / 10;
      return NaN;
    }

    const TEMP_UNIT_LABELS = ["°C (Celsius)", "K (Kelvin)", "°F (Fahrenheit)"];

    function tempToKelvin(val, unit) {
      if (unit === "K (Kelvin)") return val;
      if (unit === "°C (Celsius)") return val + 273.15;
      if (unit === "°F (Fahrenheit)") return (val - 32) * (5 / 9) + 273.15;
      return NaN;
    }

    function kelvinToTemp(k, unit) {
      if (unit === "K (Kelvin)") return k;
      if (unit === "°C (Celsius)") return k - 273.15;
      if (unit === "°F (Fahrenheit)") return (k - 273.15) * (9 / 5) + 32;
      return NaN;
    }

    function populateUnitDropdowns() {
      if (!unitCat || !unitFrom || !unitTo) return;
      const isConc = unitCat.value === "concentration";
      const isTemp = unitCat.value === "temperature";
      if (unitMwGroup) unitMwGroup.style.display = isConc ? "flex" : "none";

      if (isConc) {
        unitFrom.innerHTML = CONC_UNIT_LABELS.map(function(k) {
          return '<option value="' + k + '">' + k + "</option>";
        }).join("");
        unitTo.innerHTML = CONC_UNIT_LABELS.map(function(k) {
          return '<option value="' + k + '"' + (k === "ppm (mg/L)" ? " selected" : "") + ">" + k + "</option>";
        }).join("");
      } else if (isTemp) {
        unitFrom.innerHTML = TEMP_UNIT_LABELS.map(function(k) {
          return '<option value="' + k + '">' + k + "</option>";
        }).join("");
        unitTo.innerHTML = TEMP_UNIT_LABELS.map(function(k, i) {
          return '<option value="' + k + '"' + (i === 1 ? " selected" : "") + ">" + k + "</option>";
        }).join("");
      } else {
        const table = UNIT_TABLES[unitCat.value].units;
        const keys = Object.keys(table);
        unitFrom.innerHTML = keys.map(function(k) { return '<option value="' + k + '">' + k + "</option>"; }).join("");
        unitTo.innerHTML = keys.map(function(k, i) { return '<option value="' + k + '"' + (i === 1 ? " selected" : "") + ">" + k + "</option>"; }).join("");
      }
    }

    function runUnitConversion(logIt) {
      const val = parseFloat(unitValInput ? unitValInput.value : "");
      const out = document.getElementById("unitConvResult");
      if (!out || isNaN(val)) {
        if (out) { out.classList.add("error"); out.textContent = "Enter a valid numeric value."; }
        return;
      }

      const fromKey = unitFrom.value;
      const toKey = unitTo.value;

      if (unitCat.value === "concentration") {
        const mw = parseFloat(document.getElementById("unitConcMW").value);
        if (!(mw > 0)) {
          out.classList.add("error");
          out.textContent = "Enter a positive solute molar mass (g/mol).";
          return;
        }
        const molar = concToMolar(val, fromKey, mw);
        const converted = molarToConc(molar, toKey, mw);
        const formatted = Math.abs(converted) < 1e-3 || Math.abs(converted) >= 1e6
          ? formatLabNumberText(converted, 6)
          : converted.toFixed(6);

        out.classList.remove("error");
        out.innerHTML =
          '<div class="res-metric-label">Result (' + toKey + ')</div>' +
          '<div class="res-metric-val" style="margin-top:2px;">' + formatLabNumberHtml(converted, 6) + "</div>";

        if (logIt) logCalculation("Conc. Converter", val + " " + fromKey + " = " + formatted + " " + toKey + " (MW " + mw + ")");
        return;
      }

      if (unitCat.value === "temperature") {
        const kelvin = tempToKelvin(val, fromKey);
        if (kelvin < -1e-9) {
          out.classList.add("error");
          out.textContent = "Temperature cannot be below absolute zero (0 K / −273.15 °C).";
          return;
        }
        const converted = kelvinToTemp(Math.max(0, kelvin), toKey);
        const formatted = Number(converted.toFixed(4)).toString();
        out.classList.remove("error");
        out.innerHTML =
          '<div class="res-metric-label">Result (' + toKey + ')</div>' +
          '<div class="res-metric-val" style="margin-top:2px;">' + formatLabNumberHtml(converted, 4, { keepDecimalBelowOne: true }) + "</div>";
        if (logIt) logCalculation("Temp. Converter", val + " " + fromKey + " = " + formatted + " " + toKey);
        return;
      }

      const table = UNIT_TABLES[unitCat.value].units;
      const baseVal = val * table[fromKey];
      const converted = baseVal / table[toKey];
      const formatted = Math.abs(converted) < 1e-3 || Math.abs(converted) >= 1e6
        ? formatLabNumberText(converted, 6)
        : converted.toFixed(6);

      out.classList.remove("error");
      out.innerHTML =
        '<div class="res-metric-label">Result (' + toKey + ')</div>' +
        '<div class="res-metric-val" style="margin-top:2px;">' + formatLabNumberHtml(converted, 6) + "</div>";
      if (logIt) logCalculation("Unit Converter", val + " " + fromKey + " = " + formatted + " " + toKey);
    }
    
    if (unitCat) {
      unitCat.addEventListener("change", function() {
        populateUnitDropdowns();
        runUnitConversion(false);
      });
      populateUnitDropdowns();
      runUnitConversion(false);
    }
    onEl("unitFrom", "change", function() { runUnitConversion(false); });
    onEl("unitTo", "change", function() { runUnitConversion(false); });
    onEl("unitVal", "input", function() { runUnitConversion(false); });
    onEl("unitConcMW", "input", function() { runUnitConversion(false); });
    onEl("swapUnitsBtn", "click", function() {
      if (!unitFrom || !unitTo) return;
      const tmp = unitFrom.value;
      unitFrom.value = unitTo.value;
      unitTo.value = tmp;
      runUnitConversion(false);
    });
    onEl("convertUnitsBtn", "click", function() { runUnitConversion(true); });

    // Significant Figures (SF) Calculator (PEMDAS + Exponents + exact(n) + Guard Digits)
    function parseSigFigLiteral(rawToken) {
      const str = rawToken.trim();
      const val = parseFloat(str);
      if (!Number.isFinite(val)) throw new Error("Invalid number: " + str);

      const parts = str.toLowerCase().split("e");
      let mantissa = parts[0].replace(/^[+-]/, "");
      const exp = parts[1] ? parseInt(parts[1], 10) : 0;
      const hasDot = mantissa.indexOf(".") !== -1;

      let sf = 0;
      let mantDecPlaces = 0;

      if (hasDot) {
        const dotParts = mantissa.split(".");
        const intPart = dotParts[0] || "";
        const fracPart = dotParts[1] || "";
        mantDecPlaces = fracPart.length;

        const allDigits = intPart + fracPart;
        const firstNonZero = allDigits.search(/[1-9]/);
        sf = firstNonZero === -1 ? Math.max(1, fracPart.length) : (allDigits.length - firstNonZero);
      } else {
        const cleanInt = mantissa.replace(/^0+/, "") || "0";
        if (cleanInt === "0") {
          sf = 1;
          mantDecPlaces = 0;
        } else {
          const strippedTrailing = cleanInt.replace(/0+$/, "");
          const trailingZeros = cleanInt.length - strippedTrailing.length;
          sf = strippedTrailing.length;
          mantDecPlaces = -trailingZeros;
        }
      }

      return {
        val: val,
        sigFigs: Math.max(1, sf),
        decPlaces: mantDecPlaces - exp,
        isExact: false,
        isPlainInteger: !hasDot && exp === 0,
        text: rawToken
      };
    }

    function roundToDecPlaces(val, dp) {
      if (val === 0) return 0;
      if (!Number.isFinite(dp)) return val;
      const sign = val < 0 ? -1 : 1;
      const abs = Math.abs(val);
      if (dp >= 0 && dp <= 15) {
        const factor = Math.pow(10, dp);
        return sign * (Math.round(abs * factor + 1e-12) / factor);
      }
      if (dp < 0 && dp >= -15) {
        const factor = Math.pow(10, -dp);
        return sign * Math.round(abs / factor + 1e-12) * factor;
      }
      return val;
    }

    function roundToSigFigsVal(val, sf) {
      if (val === 0 || !Number.isFinite(sf)) return val;
      const p = Math.floor(Math.log10(Math.abs(val)));
      const dp = sf - 1 - p;
      return roundToDecPlaces(val, dp);
    }

    function effectiveSigFigsFromDecPlaces(val, dp) {
      if (!Number.isFinite(dp)) return Infinity;
      const rounded = roundToDecPlaces(val, dp);
      if (rounded === 0) return Math.max(1, dp + 1);
      const p = Math.floor(Math.log10(Math.abs(rounded)));
      return Math.max(1, p + dp + 1);
    }

    function effectiveDecPlacesFromSigFigs(val, sf) {
      if (!Number.isFinite(sf)) return Infinity;
      const rounded = roundToSigFigsVal(val, sf);
      if (rounded === 0) return Math.max(0, sf - 1);
      const p = Math.floor(Math.log10(Math.abs(rounded)));
      return sf - 1 - p;
    }

    function formatSigFigNode(node) {
      if (node.isExact) {
        return { display: String(node.val), sci: "", sfLabel: "Exact (∞)" };
      }
      const sf = node.sigFigs;
      const dp = node.decPlaces;
      const rounded = roundToDecPlaces(node.val, dp);

      let displayStr = "";
      let sciStr = "";

      if (rounded === 0) {
        displayStr = dp > 0 && dp <= 12 ? (0).toFixed(dp) : "0";
      } else {
        const abs = Math.abs(rounded);
        if (abs >= 1e6 || abs < 1e-3) {
          const expParts = rounded.toExponential(Math.max(0, sf - 1)).split("e");
          const expNum = parseInt(expParts[1], 10);
          displayStr = expParts[0] + " &times; 10<sup>" + expNum + "</sup>";
          sciStr = displayStr;
        } else if (dp >= 0) {
          displayStr = rounded.toFixed(Math.min(12, dp));
        } else {
          displayStr = String(rounded);
          const expParts = rounded.toExponential(Math.max(0, sf - 1)).split("e");
          const expNum = parseInt(expParts[1], 10);
          sciStr = expParts[0] + " &times; 10<sup>" + expNum + "</sup>";
        }
      }

      return {
        display: displayStr,
        sci: sciStr,
        sfLabel: sf + " SF (" + (dp >= 0 ? dp + " dp" : "10<sup>" + (-dp) + "</sup>") + ")"
      };
    }

    function evaluateSigFigExpression(rawExpr) {
      const expr = String(rawExpr || "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").trim();
      if (!expr) throw new Error("Enter an arithmetic expression.");

      // Tokenize expression into numbers, exact(...), operators, and parentheses
      const tokens = [];
      let i = 0;
      while (i < expr.length) {
        const ch = expr[i];
        if (/\s/.test(ch)) { i++; continue; }

        if (expr.slice(i, i + 6).toLowerCase() === "exact(") {
          const closeIdx = expr.indexOf(")", i + 6);
          if (closeIdx === -1) throw new Error("Unclosed exact(...) wrapper.");
          const inner = expr.slice(i + 6, closeIdx).trim();
          if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(inner)) {
            throw new Error("exact(...) must contain a single number.");
          }
          const numVal = parseFloat(inner);
          tokens.push({
            type: "NUM",
            node: { val: numVal, sigFigs: Infinity, decPlaces: Infinity, isExact: true, isPlainInteger: true, text: "exact(" + inner + ")" }
          });
          i = closeIdx + 1;
          continue;
        }

        if (/[0-9.]/.test(ch)) {
          const m = expr.slice(i).match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
          if (!m) throw new Error("Malformed number near: " + expr.slice(i, i + 10));
          tokens.push({ type: "NUM", node: parseSigFigLiteral(m[0]) });
          i += m[0].length;
          continue;
        }

        if ("+-*/^()".indexOf(ch) !== -1) {
          const prev = tokens[tokens.length - 1];
          if (ch === "-" && (!prev || prev.type === "OP" || prev.type === "LPAREN")) {
            tokens.push({ type: "OP", op: "u-" });
          } else if (ch === "(") {
            tokens.push({ type: "LPAREN" });
          } else if (ch === ")") {
            tokens.push({ type: "RPAREN" });
          } else {
            tokens.push({ type: "OP", op: ch });
          }
          i++;
          continue;
        }

        throw new Error("Unsupported character '" + ch + "'. Use numbers, + - * / ^ ( ), or exact(n).");
      }

      // Shunting-Yard to RPN
      const prec = { "+": 1, "-": 1, "*": 2, "/": 2, "u-": 3, "^": 4 };
      const rightAssoc = { "^": true, "u-": true };
      const output = [];
      const opStack = [];

      tokens.forEach(function(tok) {
        if (tok.type === "NUM") {
          output.push(tok);
        } else if (tok.type === "LPAREN") {
          opStack.push(tok);
        } else if (tok.type === "RPAREN") {
          while (opStack.length && opStack[opStack.length - 1].type !== "LPAREN") {
            output.push(opStack.pop());
          }
          if (!opStack.length) throw new Error("Mismatched parentheses.");
          opStack.pop();
        } else if (tok.type === "OP") {
          while (opStack.length) {
            const top = opStack[opStack.length - 1];
            if (top.type !== "OP") break;
            if ((rightAssoc[tok.op] && prec[tok.op] < prec[top.op]) || (!rightAssoc[tok.op] && prec[tok.op] <= prec[top.op])) {
              output.push(opStack.pop());
            } else {
              break;
            }
          }
          opStack.push(tok);
        }
      });

      while (opStack.length) {
        const top = opStack.pop();
        if (top.type === "LPAREN") throw new Error("Mismatched parentheses.");
        output.push(top);
      }

      // Evaluate RPN while recording PEMDAS steps & propagating guard digits
      const evalStack = [];
      const steps = [];

      output.forEach(function(tok) {
        if (tok.type === "NUM") {
          evalStack.push(tok.node);
          return;
        }

        if (tok.op === "u-") {
          if (evalStack.length < 1) throw new Error("Invalid unary minus.");
          const a = evalStack.pop();
          evalStack.push({
            val: -a.val,
            sigFigs: a.sigFigs,
            decPlaces: a.decPlaces,
            isExact: a.isExact,
            isPlainInteger: a.isPlainInteger,
            text: "-" + a.text
          });
          return;
        }

        if (evalStack.length < 2) throw new Error("Malformed arithmetic expression.");
        const b = evalStack.pop();
        const a = evalStack.pop();
        let resVal = 0, resSf = 1, resDp = 0, resExact = false, ruleText = "";

        if (tok.op === "+" || tok.op === "-") {
          resVal = tok.op === "+" ? (a.val + b.val) : (a.val - b.val);
          if (a.isExact && b.isExact) {
            resExact = true; resSf = Infinity; resDp = Infinity;
            ruleText = "Exact arithmetic";
          } else {
            resDp = Math.min(a.decPlaces, b.decPlaces);
            resSf = effectiveSigFigsFromDecPlaces(resVal, resDp);
            const aDpStr = a.isExact ? "∞" : (a.decPlaces + " dp");
            const bDpStr = b.isExact ? "∞" : (b.decPlaces + " dp");
            ruleText = (tok.op === "+" ? "Addition" : "Subtraction") + ": min(" + aDpStr + ", " + bDpStr + ") → " + resDp + " dp (" + resSf + " SF)";
          }
        } else if (tok.op === "*" || tok.op === "/") {
          if (tok.op === "/" && b.val === 0) throw new Error("Division by zero.");
          resVal = tok.op === "*" ? (a.val * b.val) : (a.val / b.val);
          if (a.isExact && b.isExact) {
            resExact = true; resSf = Infinity; resDp = Infinity;
            ruleText = "Exact arithmetic";
          } else {
            resSf = Math.min(a.sigFigs, b.sigFigs);
            resDp = effectiveDecPlacesFromSigFigs(resVal, resSf);
            const aSfStr = a.isExact ? "∞" : (a.sigFigs + " SF");
            const bSfStr = b.isExact ? "∞" : (b.sigFigs + " SF");
            ruleText = (tok.op === "*" ? "Multiplication" : "Division") + ": min(" + aSfStr + ", " + bSfStr + ") → " + resSf + " SF";
          }
        } else if (tok.op === "^") {
          resVal = Math.pow(a.val, b.val);
          if (!Number.isFinite(resVal)) throw new Error("Exponent result is undefined or out of range.");
          if (a.isExact && b.isExact) {
            resExact = true; resSf = Infinity; resDp = Infinity;
            ruleText = "Exact exponentiation";
          } else if (a.isExact && a.val === 10 && !b.isExact) {
            resSf = Math.max(1, b.decPlaces);
            resDp = effectiveDecPlacesFromSigFigs(resVal, resSf);
            ruleText = "Base-10 antilog: exponent " + b.decPlaces + " dp → " + resSf + " SF";
          } else if (b.isExact || b.isPlainInteger) {
            resSf = a.sigFigs;
            resDp = effectiveDecPlacesFromSigFigs(resVal, resSf);
            ruleText = "Power rule: keep base precision → " + (resExact ? "∞" : resSf + " SF");
          } else {
            resSf = Math.min(a.sigFigs, b.sigFigs);
            resDp = effectiveDecPlacesFromSigFigs(resVal, resSf);
            ruleText = "Power (measured exp.): min(" + a.sigFigs + " SF, " + b.sigFigs + " SF) → " + resSf + " SF";
          }
        }

        const resNode = {
          val: resVal,
          sigFigs: resSf,
          decPlaces: resDp,
          isExact: resExact,
          isPlainInteger: false,
          text: "(" + a.text + " " + tok.op + " " + b.text + ")"
        };
        const fmt = formatSigFigNode(resNode);
        steps.push({
          stepNum: steps.length + 1,
          subExpr: a.text + " " + tok.op + " " + b.text,
          rule: ruleText,
          roundedPreview: fmt.display,
          carriedRaw: Number(resVal.toPrecision(10)).toString()
        });
        evalStack.push(resNode);
      });

      if (evalStack.length !== 1) throw new Error("Invalid expression syntax.");
      return { finalNode: evalStack[0], steps: steps };
    }

    let sfStepsOpen = false;
    function runSfCalculator(logIt) {
      const inp = document.getElementById("sfExprInput");
      const out = document.getElementById("sfResultBox");
      if (!inp || !out) return;
      try {
        const res = evaluateSigFigExpression(inp.value);
        const fmt = formatSigFigNode(res.finalNode);
        const rawStr = Number(res.finalNode.val.toPrecision(12)).toString();

        out.classList.remove("error");
        const stepsRows = res.steps.map(function(st) {
          return "<tr>" +
            "<td class='mono'>" + st.stepNum + "</td>" +
            "<td class='mono'>" + escapeHtml(st.subExpr) + "</td>" +
            "<td>" + escapeHtml(st.rule) + "</td>" +
            "<td class='mono'><strong>" + st.roundedPreview + "</strong> <span style='color:var(--text-muted);font-size:0.68rem;'>(carried: " + st.carriedRaw + ")</span></td>" +
          "</tr>";
        }).join("");

        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Reported Value</div><div class="res-metric-val">' + fmt.display + "</div>" + (fmt.sci && fmt.sci !== fmt.display ? '<div class="res-metric-sub">Sci: ' + fmt.sci + "</div>" : "") + "</div>" +
            '<div class="res-metric"><div class="res-metric-label">Precision</div><div class="res-metric-val" style="font-size:0.84rem;">' + fmt.sfLabel + '</div><div class="res-metric-sub">Unrounded: ' + rawStr + "</div></div>" +
          "</div>" +
          (res.steps.length > 0
            ? '<div style="margin-top:10px;"><button type="button" class="btn-small" id="sfToggleStepsBtn">' + (sfStepsOpen ? "Hide Steps ▴" : "Show Steps ▾") + "</button></div>" +
              '<div class="sf-steps-wrap' + (sfStepsOpen ? " open" : "") + '" id="sfStepsWrap">' +
                '<table class="sf-steps-table"><thead><tr><th>#</th><th>Operation</th><th>Rule</th><th>Intermediate</th></tr></thead><tbody>' + stepsRows + "</tbody></table>" +
              "</div>"
            : "");

        onEl("sfToggleStepsBtn", "click", function() {
          sfStepsOpen = !sfStepsOpen;
          const wrap = document.getElementById("sfStepsWrap");
          const tBtn = document.getElementById("sfToggleStepsBtn");
          if (wrap) wrap.classList.toggle("open", sfStepsOpen);
          if (tBtn) tBtn.textContent = sfStepsOpen ? "Hide Steps ▴" : "Show Steps ▾";
        });

        if (logIt) {
          const plainAns = fmt.display.replace(/ &times; 10<sup>(-?\d+)<\/sup>/g, " × 10^$1");
          logCalculation("SF Calculator", inp.value.trim() + " = " + plainAns + " [" + fmt.sfLabel + "]");
        }
      } catch (err) {
        out.classList.add("error");
        out.textContent = err.message || "Unable to evaluate expression.";
      }
    }

    onEl("calcSfBtn", "click", function() { runSfCalculator(true); });
    onEl("sfExprInput", "input", function() { runSfCalculator(false); });
    onEl("sfExprInput", "keydown", function(e) {
      if (e.key === "Enter") {
        e.preventDefault();
        runSfCalculator(true);
      }
    });
    document.querySelectorAll(".sf-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        const inp = document.getElementById("sfExprInput");
        if (inp) inp.value = btn.dataset.sf;
        runSfCalculator(true);
      });
    });
    runSfCalculator(false);

    const constSelect = document.getElementById("constSelect");
    const constUnitSelect = document.getElementById("constUnitSelect");
    const constResultBox = document.getElementById("constResultBox");

    function updateConstantUnits() {
      if (!constSelect || !constUnitSelect) return;
      const entry = PHYSICAL_CONSTANTS[constSelect.value];
      if (!entry) return;
      constUnitSelect.innerHTML = entry.options.map(function(opt, idx) {
        return '<option value="' + idx + '">' + opt.label + "</option>";
      }).join("");
      renderConstantValue();
    }

    function renderConstantValue() {
      if (!constSelect || !constUnitSelect || !constResultBox) return;
      const entry = PHYSICAL_CONSTANTS[constSelect.value];
      const opt = entry && entry.options[parseInt(constUnitSelect.value, 10)];
      if (!opt) return;
      constResultBox.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">' + entry.name + '</div><div class="res-metric-val">' + opt.val + '</div><div class="res-metric-sub">' + opt.label + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Expanded SI Base Units</div><div class="res-metric-val" style="font-size:0.84rem;">' + opt.siBase + "</div></div>" +
        "</div>";
    }

    if (constSelect && constUnitSelect) {
      constSelect.addEventListener("change", updateConstantUnits);
      constUnitSelect.addEventListener("change", renderConstantValue);
      updateConstantUnits();
    }
    
    // 7. Technical Analysis — Shared state & interpretation helper
    const techFoodsSync = { moist: 11.00, ash: 4.70, prot: 24.34, fat: 17.00, fiber: 8.50 };
    const techWaterSync = { tds: 340.0, cah: 103.1, alk: 146.0 };

    function renderInterp(text) {
      return '<details class="res-note" style="cursor:pointer;"><summary style="font-weight:700;color:var(--text-secondary);user-select:none;">Interpretation</summary><div style="margin-top:4px;line-height:1.45;">' + text + "</div></details>";
    }

    // --- 7A. Foods and Feeds ---
    function runMoistureAsh(logIt) {
      const wS = parseFloat(document.getElementById("proxSampleW").value);
      const wD = parseFloat(document.getElementById("proxDriedW").value);
      const wA = parseFloat(document.getElementById("proxAshW").value);
      const out = document.getElementById("moistureAshResult");
      if (!(wS > 0 && wD > 0 && wD <= wS && wA >= 0 && wA <= wD)) {
        out.classList.add("error");
        out.textContent = "Ensure Sample ≥ Dried ≥ Ash ≥ 0.";
        return;
      }
      out.classList.remove("error");
      const moisture = ((wS - wD) / wS) * 100;
      const dm = 100 - moisture;
      const ashAsIs = (wA / wS) * 100;
      const ashDry = (wA / wD) * 100;
      techFoodsSync.moist = +moisture.toFixed(2);
      techFoodsSync.ash = +ashAsIs.toFixed(2);

      const moistNote = moisture > 14
        ? "Moisture above 14% elevates mold and spoilage risk during dry storage."
        : (moisture < 8 ? "Low moisture indicates strong shelf stability." : "Moisture falls in a typical air-dry grain/feed storage range.");
      const ashNote = ashDry > 10
        ? "High ash (>10% DM) suggests mineral-rich material or possible soil/mineral adulteration."
        : "Crude ash reflects total inorganic mineral residue remaining after ignition.";

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Moisture</div><div class="res-metric-val">' + formatPctHtml(moisture, 2) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Dry Matter</div><div class="res-metric-val">' + formatPctHtml(dm, 2) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Ash (as-is / dry)</div><div class="res-metric-val">' + formatPctHtml(ashAsIs, 2) + "% / " + formatPctHtml(ashDry, 2) + "%</div></div>" +
        "</div>" +
        renderInterp(moistNote + " " + ashNote);
      if (logIt) logCalculation("Foods: Moisture & Ash", "Moisture: " + moisture.toFixed(2) + "%, Ash (as-is): " + ashAsIs.toFixed(2) + "%");
    }
    onEl("calcMoistureAshBtn", "click", function() { runMoistureAsh(true); });

    function runKjeldahl(logIt) {
      const w = parseFloat(document.getElementById("kjSampleW").value);
      const n = parseFloat(document.getElementById("kjNormality").value);
      const vs = parseFloat(document.getElementById("kjVolSample").value);
      const vb = parseFloat(document.getElementById("kjVolBlank").value);
      const factor = parseFloat(document.getElementById("kjFactor").value);
      const out = document.getElementById("kjeldahlResult");
      if (!(w > 0 && n > 0 && vs >= vb)) {
        out.classList.add("error");
        out.textContent = "Ensure sample mass > 0 and V<sub>sample</sub> ≥ V<sub>blank</sub>.";
        return;
      }
      out.classList.remove("error");
      const pctN = ((vs - vb) * n * 14.007 / (w * 1000)) * 100;
      const pctProt = pctN * factor;
      techFoodsSync.prot = +pctProt.toFixed(2);

      const protNote = pctProt >= 20
        ? "High protein concentration suitable as a primary protein supplement or legume/meat matrix."
        : (pctProt >= 8 ? "Moderate protein level typical of cereal grains or balanced rations." : "Low protein content; sample is likely dominated by carbohydrates, water, or fiber.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Nitrogen (%N)</div><div class="res-metric-val">' + formatPctHtml(pctN, 3) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Crude Protein (×' + factor.toFixed(2) + ')</div><div class="res-metric-val">' + formatPctHtml(pctProt, 2) + "%</div></div>" +
        "</div>" +
        renderInterp(protNote + " (Includes any non-protein nitrogen present.)");
      if (logIt) logCalculation("Foods: Kjeldahl", "%N = " + pctN.toFixed(3) + "%, Crude Protein = " + pctProt.toFixed(2) + "%");
    }
    onEl("calcKjeldahlBtn", "click", function() { runKjeldahl(true); });

    function runCrudeFat(logIt) {
      const w = parseFloat(document.getElementById("fatSampleW").value);
      const f0 = parseFloat(document.getElementById("fatFlaskEmpty").value);
      const f1 = parseFloat(document.getElementById("fatFlaskFull").value);
      const out = document.getElementById("fatResult");
      if (!(w > 0 && f1 >= f0)) {
        out.classList.add("error");
        out.textContent = "Ensure sample mass > 0 and final flask ≥ tare weight.";
        return;
      }
      out.classList.remove("error");
      const lipid = f1 - f0;
      const pctFat = (lipid / w) * 100;
      techFoodsSync.fat = +pctFat.toFixed(2);

      const fatNote = pctFat >= 15
        ? "High ether-extract lipid fraction, contributing dense caloric energy."
        : (pctFat >= 4 ? "Moderate lipid content typical of oilseed meals or formulated feeds." : "Low crude fat content, characteristic of lean grains, forages, or defatted meals.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Lipid Mass</div><div class="res-metric-val">' + formatLabNumberHtml(lipid, 3) + " g</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Crude Fat</div><div class="res-metric-val">' + formatPctHtml(pctFat, 2) + "%</div></div>" +
        "</div>" +
        renderInterp(fatNote);
      if (logIt) logCalculation("Foods: Crude Fat", lipid.toFixed(3) + " g (" + pctFat.toFixed(2) + "%)");
    }
    onEl("calcFatBtn", "click", function() { runCrudeFat(true); });

    function runCrudeFiber(logIt) {
      const wS = parseFloat(document.getElementById("cfSampleW").value);
      const wDried = parseFloat(document.getElementById("cfDriedResW").value);
      const wAsh = parseFloat(document.getElementById("cfAshResW").value);
      const out = document.getElementById("crudeFiberResult");
      if (!(wS > 0 && wDried >= wAsh && wAsh >= 0)) {
        out.classList.add("error");
        out.textContent = "Ensure sample mass > 0 and Dried Residue ≥ Ignited Ash.";
        return;
      }
      out.classList.remove("error");
      const loss = wDried - wAsh;
      const pctFiber = (loss / wS) * 100;
      techFoodsSync.fiber = +pctFiber.toFixed(2);

      const fibNote = pctFiber > 15
        ? "High structural fiber (>15%) indicates a roughage/forage-rich sample with lower monogastric digestibility."
        : (pctFiber >= 5 ? "Moderate crude fiber providing structural bulk." : "Low crude fiber typical of refined flours, concentrates, or low-hull grains.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Loss on Ignition</div><div class="res-metric-val">' + formatLabNumberHtml(loss, 3) + " g</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Crude Fiber</div><div class="res-metric-val">' + formatPctHtml(pctFiber, 2) + "%</div></div>" +
        "</div>" +
        renderInterp(fibNote);
      if (logIt) logCalculation("Foods: Crude Fiber", loss.toFixed(3) + " g (" + pctFiber.toFixed(2) + "%)");
    }
    onEl("calcCrudeFiberBtn", "click", function() { runCrudeFiber(true); });

    function runNfe(logIt) {
      const m = parseFloat(document.getElementById("nfeMoist").value);
      const a = parseFloat(document.getElementById("nfeAsh").value);
      const p = parseFloat(document.getElementById("nfeProt").value);
      const f = parseFloat(document.getElementById("nfeFat").value);
      const fb = parseFloat(document.getElementById("nfeFiber").value);
      const out = document.getElementById("nfeResult");
      if ([m, a, p, f, fb].some(function(v) { return isNaN(v) || v < 0; })) {
        out.classList.add("error");
        out.textContent = "All proximate percentages must be non-negative numbers.";
        return;
      }
      const sum5 = m + a + p + f + fb;
      if (sum5 > 100.001) {
        out.classList.add("error");
        out.textContent = "Sum of Moisture + Ash + Protein + Fat + Fiber (" + sum5.toFixed(2) + "%) exceeds 100%.";
        return;
      }
      out.classList.remove("error");
      const nfe = Math.max(0, 100 - sum5);
      const totalCarb = nfe + fb;
      const kcal = 4 * p + 9 * f + 4 * nfe;
      const kj = kcal * 4.184;

      const nfeNote = nfe >= 50
        ? "High NFE (≥50%) indicates abundant soluble, readily digestible carbohydrates (starches and sugars)."
        : (nfe >= 20 ? "Moderate NFE provides balanced digestible carbohydrate energy alongside protein/lipid fractions." : "Low NFE (<20%) reflects a sample dominated by protein, fat, water, or structural fiber.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">NFE (Soluble Carbs)</div><div class="res-metric-val">' + formatPctHtml(nfe, 2) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Total Carbs (NFE+CF)</div><div class="res-metric-val">' + formatPctHtml(totalCarb, 2) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Est. Energy (Atwater)</div><div class="res-metric-val">' + formatLabNumberHtml(kcal, 1) + ' kcal</div><div class="res-metric-sub">' + formatLabNumberHtml(kj, 0) + " kJ / 100 g</div></div>" +
        "</div>" +
        renderInterp(nfeNote);
      if (logIt) logCalculation("Foods: % NFE", "NFE = " + nfe.toFixed(2) + "% | Total Carbs = " + totalCarb.toFixed(2) + "% | " + kcal.toFixed(1) + " kcal/100g");
    }
    onEl("calcNfeBtn", "click", function() { runNfe(true); });
    onEl("syncNfeBtn", "click", function() {
      document.getElementById("nfeMoist").value = techFoodsSync.moist.toFixed(2);
      document.getElementById("nfeAsh").value = techFoodsSync.ash.toFixed(2);
      document.getElementById("nfeProt").value = techFoodsSync.prot.toFixed(2);
      document.getElementById("nfeFat").value = techFoodsSync.fat.toFixed(2);
      document.getElementById("nfeFiber").value = techFoodsSync.fiber.toFixed(2);
      runNfe(false);
    });
    
    // --- 7B. Fats and Oils ---
    function runAcidNumber(logIt) {
      const w = parseFloat(document.getElementById("anOilMass").value);
      const n = parseFloat(document.getElementById("anKohNorm").value);
      const vs = parseFloat(document.getElementById("anSampleVol").value);
      const vb = parseFloat(document.getElementById("anBlankVol").value);
      const ffaFactor = parseFloat(document.getElementById("anFfaFactor").value);
      const out = document.getElementById("acidNumberResult");
      if (!(w > 0 && n > 0 && vs >= vb)) {
        out.classList.add("error");
        out.textContent = "Ensure oil mass > 0, KOH normality > 0, and V<sub>sample</sub> ≥ V<sub>blank</sub>.";
        return;
      }
      out.classList.remove("error");
      const vNet = vs - vb;
      const acidNum = (vNet * n * 56.11) / w;
      const pctFfa = (vNet * n * ffaFactor) / w;

      const anNote = acidNum <= 0.6
        ? "Low acid value (≤0.6 mg KOH/g) meets typical Codex refined-oil freshness limits with minimal triglyceride hydrolysis."
        : (acidNum <= 4.0 ? "Moderate free fatty acids; acceptable for crude or virgin oils, though refining may be needed for long storage." : "Elevated hydrolytic rancidity (>4.0 mg KOH/g) indicates significant lipid breakdown or poor moisture storage.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Acid Number</div><div class="res-metric-val">' + formatLabNumberHtml(acidNum, 2) + " mg KOH/g</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">% Free Fatty Acid</div><div class="res-metric-val">' + formatPctHtml(pctFfa, 2) + "%</div></div>" +
        "</div>" +
        renderInterp(anNote);
      if (logIt) logCalculation("Fats: Acid No. & FFA", "AN = " + acidNum.toFixed(2) + " mg KOH/g | %FFA = " + pctFfa.toFixed(2) + "%");
    }
    onEl("calcAcidNumberBtn", "click", function() { runAcidNumber(true); });

    function runPeroxide(logIt) {
      const w = parseFloat(document.getElementById("pvOilMass").value);
      const n = parseFloat(document.getElementById("pvThioNorm").value);
      const vs = parseFloat(document.getElementById("pvSampleVol").value);
      const vb = parseFloat(document.getElementById("pvBlankVol").value);
      const out = document.getElementById("peroxideResult");
      if (!(w > 0 && n > 0 && vs >= vb)) {
        out.classList.add("error");
        out.textContent = "Ensure oil mass > 0, titrant normality > 0, and V<sub>sample</sub> ≥ V<sub>blank</sub>.";
        return;
      }
      out.classList.remove("error");
      const pvMeq = ((vs - vb) * n * 1000) / w;
      const pvMmol = pvMeq / 2;

      const pvNote = pvMeq <= 5.0
        ? "Low peroxide value (≤5 meq O₂/kg) indicates fresh oil with minimal primary autoxidation."
        : (pvMeq <= 10.0 ? "Moderate hydroperoxide buildup; early stage of lipid oxidation." : "High peroxide value (>10 meq O₂/kg) exceeds typical edible-oil freshness limits and signals oxidative rancidity.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Peroxide Value</div><div class="res-metric-val">' + formatLabNumberHtml(pvMeq, 2) + " meq O₂/kg</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Peroxide (mmol)</div><div class="res-metric-val">' + formatLabNumberHtml(pvMmol, 2) + " mmol O₂/kg</div></div>" +
        "</div>" +
        renderInterp(pvNote);
      if (logIt) logCalculation("Fats: Peroxide Value", pvMeq.toFixed(2) + " meq O₂/kg (" + pvMmol.toFixed(2) + " mmol/kg)");
    }
    onEl("calcPeroxideBtn", "click", function() { runPeroxide(true); });

    function runSapNumber(logIt) {
      const w = parseFloat(document.getElementById("snOilMass").value);
      const n = parseFloat(document.getElementById("snHclNorm").value);
      const vb = parseFloat(document.getElementById("snBlankVol").value);
      const vs = parseFloat(document.getElementById("snSampleVol").value);
      const out = document.getElementById("sapNumberResult");
      if (!(w > 0 && n > 0 && vb > vs)) {
        out.classList.add("error");
        out.textContent = "Ensure oil mass > 0, HCl normality > 0, and V<sub>blank</sub> > V<sub>sample</sub>.";
        return;
      }
      out.classList.remove("error");
      const sapNum = ((vb - vs) * n * 56.11) / w;
      const meanMW = (3 * 56.11 * 1000) / sapNum;

      const snNote = sapNum >= 235
        ? "High saponification value (≥235 mg KOH/g) reflects short- to medium-chain fatty acids (typical of coconut or palm kernel oil)."
        : (sapNum >= 180 ? "Typical C16–C18 long-chain triglyceride range (e.g., palm, soybean, corn, or olive oil)." : "Low saponification value (<180 mg KOH/g) suggests very long-chain fatty acids (e.g., C20–C22) or unsaponifiable hydrocarbons.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Saponification No.</div><div class="res-metric-val">' + formatLabNumberHtml(sapNum, 2) + " mg KOH/g</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Mean Mol. Weight</div><div class="res-metric-val">' + formatLabNumberHtml(meanMW, 2) + " g/mol</div></div>" +
        "</div>" +
        renderInterp(snNote);
      if (logIt) logCalculation("Fats: Saponification", "SN = " + sapNum.toFixed(2) + " mg KOH/g | Mean MW = " + meanMW.toFixed(2) + " g/mol");
    }
    onEl("calcSapNumberBtn", "click", function() { runSapNumber(true); });

    function runSpecificGravity(logIt) {
      const wEmpty = parseFloat(document.getElementById("sgEmptyW").value);
      const wWater = parseFloat(document.getElementById("sgWaterW").value);
      const wOil = parseFloat(document.getElementById("sgOilW").value);
      const tempC = parseFloat(document.getElementById("sgTempC").value);
      const refTemp = parseFloat(document.getElementById("sgRefTemp").value);
      const out = document.getElementById("specificGravityResult");
      if (!(wWater > wEmpty && wOil > wEmpty) || isNaN(tempC)) {
        out.classList.add("error");
        out.textContent = "Ensure filled pycnometer weights exceed empty tare weight.";
        return;
      }
      out.classList.remove("error");
      const apparentSG = (wOil - wEmpty) / (wWater - wEmpty);
      const correctedSG = apparentSG + 0.00064 * (tempC - refTemp);

      const sgNote = correctedSG >= 0.905 && correctedSG <= 0.935
        ? "Corrected specific gravity lies within the normal edible vegetable oil range (0.905–0.935); higher values generally correlate with greater unsaturation or shorter chains."
        : "Value falls outside the typical vegetable oil band (0.905–0.935), which may indicate castor/specialty lipids, thermal polymerization, or adulteration.";

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Apparent SG (' + tempC.toFixed(1) + '°C)</div><div class="res-metric-val">' + formatLabNumberHtml(apparentSG, 4) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Corrected SG (' + refTemp + '/' + refTemp + '°C)</div><div class="res-metric-val">' + formatLabNumberHtml(correctedSG, 4) + "</div></div>" +
        "</div>" +
        renderInterp(sgNote);
      if (logIt) logCalculation("Fats: Specific Gravity", "Apparent = " + apparentSG.toFixed(4) + " | Corrected (" + refTemp + "°C) = " + correctedSG.toFixed(4));
    }
    onEl("calcSpecificGravityBtn", "click", function() { runSpecificGravity(true); });

    function runIodineValue(logIt) {
      const w = parseFloat(document.getElementById("ivOilMass").value);
      const n = parseFloat(document.getElementById("ivThioNorm").value);
      const vb = parseFloat(document.getElementById("ivBlankVol").value);
      const vs = parseFloat(document.getElementById("ivSampleVol").value);
      const out = document.getElementById("iodineValueResult");
      if (!(w > 0 && n > 0 && vb >= vs)) {
        out.classList.add("error");
        out.textContent = "Ensure oil mass > 0, titrant normality > 0, and V<sub>blank</sub> ≥ V<sub>sample</sub>.";
        return;
      }
      out.classList.remove("error");
      const iv = ((vb - vs) * n * 12.69) / w;
      const unsatClass = iv < 70
        ? "Saturated / Non-drying fat (e.g., coconut, palm kernel, or tallow) with high oxidative stability."
        : (iv < 100
          ? "Monounsaturated / Non-drying oil (e.g., olive, palm, or peanut oil) with balanced heat stability."
          : (iv <= 130
            ? "Semi-drying polyunsaturated oil (e.g., corn, sesame, or soybean oil), moderately prone to oxidation."
            : "Drying oil (>130 g I₂/100 g, e.g., linseed/flaxseed) rich in polyunsaturation and rapid oxidation/polymerization tendency."));

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Iodine Value</div><div class="res-metric-val">' + formatLabNumberHtml(iv, 2) + " g I₂/100 g</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Net Thiosulfate</div><div class="res-metric-val">' + formatLabNumberHtml(vb - vs, 2) + " mL</div></div>" +
        "</div>" +
        renderInterp(unsatClass);
      if (logIt) logCalculation("Fats: Iodine Value", iv.toFixed(2) + " g I₂/100 g");
    }
    onEl("calcIodineValueBtn", "click", function() { runIodineValue(true); 
    });

    // --- 7C. Soil and Fertilizer ---
    function runSoilMoisture(logIt) {
      const wt = parseFloat(document.getElementById("soilMoistTare").value);
      const wm = parseFloat(document.getElementById("soilMoistWet").value);
      const wd = parseFloat(document.getElementById("soilMoistDry").value);
      const out = document.getElementById("soilMoistResult");
      if (!(wm >= wd && wd > wt && wt >= 0)) {
        out.classList.add("error");
        out.textContent = "Ensure Can+Moist ≥ Can+Dry > Can Tare.";
        return;
      }
      out.classList.remove("error");
      const waterMass = wm - wd;
      const drySoil = wd - wt;
      const moistSoil = wm - wt;
      const thetaG = (waterMass / drySoil) * 100;
      const wetBasis = (waterMass / moistSoil) * 100;
      const mcf = moistSoil / drySoil;

      const smNote = thetaG < 10
        ? "Air-dry to very dry soil (<10% oven-dry basis). Multiply air-dry lab assays by MCF (" + mcf.toFixed(4) + ") to report on an oven-dry basis."
        : (thetaG <= 35
          ? "Moist upland field range (10–35%). Apply MCF (" + mcf.toFixed(4) + ") when converting wet-soil extractions to oven-dry weight."
          : "High water content (>35%), typical of saturated, flooded paddy, or high-organic/clay soils.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Gravimetric Moisture (θ<sub>g</sub>)</div><div class="res-metric-val">' + formatPctHtml(thetaG, 2) + '%</div><div class="res-metric-sub">Oven-dry basis (' + formatPctHtml(wetBasis, 2) + "% wet)</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Moisture Corr. Factor</div><div class="res-metric-val">' + formatLabNumberHtml(mcf, 4) + '</div><div class="res-metric-sub">' + formatLabNumberHtml(waterMass, 3) + " g H₂O / " + formatLabNumberHtml(drySoil, 3) + " g dry</div></div>" +
        "</div>" +
        renderInterp(smNote);
      if (logIt) logCalculation("Soil: Gravimetric Moisture", "θ(g) = " + thetaG.toFixed(2) + "% | MCF = " + mcf.toFixed(4));
    }
    onEl("calcSoilMoistBtn", "click", function() { runSoilMoisture(true); });

    function runSoilBd(logIt) {
      const wc = parseFloat(document.getElementById("soilBdTare").value);
      const wcd = parseFloat(document.getElementById("soilBdDryCore").value);
      const vol = parseFloat(document.getElementById("soilBdVol").value);
      const ps = parseFloat(document.getElementById("soilBdParticle").value);
      const out = document.getElementById("soilBdResult");
      if (!(wcd > wc && vol > 0 && ps > 0)) {
        out.classList.add("error");
        out.textContent = "Ensure Core+Dry > Core Tare, Core Volume > 0, and Particle Density > 0.";
        return;
      }
      out.classList.remove("error");
      const dryMass = wcd - wc;
      const bd = dryMass / vol;
      const porosity = Math.max(0, (1 - bd / ps) * 100);
      const furrowMassKg = bd * 2000000;

      const bdNote = bd < 1.10
        ? "Low bulk density (<1.10 g/cm³) and high porosity indicate loose, well-aerated, or organic/volcanic ash soil."
        : (bd <= 1.45
          ? "Favorable bulk density (1.10–1.45 g/cm³) with adequate pore space for root penetration and drainage."
          : (bd <= 1.65
            ? "Moderate compaction (1.45–1.65 g/cm³); root growth and infiltration may begin to slow in fine-textured soils."
            : "Severe compaction (>1.65 g/cm³) with restricted porosity (<40%), impeding root elongation and aeration."));

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Bulk Density (ρ<sub>b</sub>)</div><div class="res-metric-val">' + formatLabNumberHtml(bd, 3) + ' g/cm³</div><div class="res-metric-sub">' + formatLabNumberHtml(dryMass, 2) + " g dry soil</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Total Porosity (φ)</div><div class="res-metric-val">' + formatPctHtml(porosity, 1) + '%</div><div class="res-metric-sub">20 cm ha slice: ' + formatLabNumberHtml(furrowMassKg / 1000, 0) + " t/ha</div></div>" +
        "</div>" +
        renderInterp(bdNote);
      if (logIt) logCalculation("Soil: Bulk Density", "ρ(b) = " + bd.toFixed(3) + " g/cm³ | Porosity = " + porosity.toFixed(1) + "%");
    }
    onEl("calcSoilBdBtn", "click", function() { runSoilBd(true); });

    function runWalkleyBlack(logIt) {
      const w = parseFloat(document.getElementById("wbSoilMass").value);
      const vCr = parseFloat(document.getElementById("wbCrVol").value);
      const nCr = parseFloat(document.getElementById("wbCrNorm").value);
      const vb = parseFloat(document.getElementById("wbFeBlank").value);
      const vs = parseFloat(document.getElementById("wbFeSample").value);
      const f = parseFloat(document.getElementById("wbRecFactor").value);
      const somFac = parseFloat(document.getElementById("wbSomFactor").value);
      const out = document.getElementById("walkleyBlackResult");
      if (!(w > 0 && vCr > 0 && nCr > 0 && vb > 0 && vs >= 0 && vb >= vs && f > 0 && somFac > 0)) {
        out.classList.add("error");
        out.textContent = "Ensure positive soil/dichromate values and Blank FeSO₄ titer ≥ Sample titer.";
        return;
      }
      out.classList.remove("error");
      const nFe = (vCr * nCr) / vb;
      const meqNet = (vb - vs) * nFe;
      const ocUncorr = ((meqNet * 0.003) / w) * 100;
      const soc = ocUncorr * f;
      const som = soc * somFac;

      let wbNote = som < 1.7
        ? "Very low SOM (<1.7% / <1.0% SOC), indicating low organic N reserve and weak aggregate stability."
        : (som < 3.4
          ? "Moderate SOM (1.7–3.4%), typical of cultivated tropical upland soils; benefits from compost or residue incorporation."
          : "High SOM (≥3.4%), supporting strong CEC, water retention, and microbial nutrient cycling.");
      if (vs < 0.2 * vb) {
        wbNote += " Warning: >80% of dichromate was consumed (V<sub>sample</sub> < 20% V<sub>blank</sub>)—repeat with a smaller soil mass.";
      }

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Soil Organic Carbon</div><div class="res-metric-val">' + formatPctHtml(soc, 2) + '%</div><div class="res-metric-sub">Uncorrected: ' + formatPctHtml(ocUncorr, 2) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Organic Matter (SOM)</div><div class="res-metric-val">' + formatPctHtml(som, 2) + '%</div><div class="res-metric-sub">N(FeSO₄) = ' + nFe.toFixed(3) + " N</div></div>" +
        "</div>" +
        renderInterp(wbNote);
      if (logIt) logCalculation("Soil: Walkley-Black", "%SOC = " + soc.toFixed(2) + "% | %SOM = " + som.toFixed(2) + "%");
    }
    onEl("calcWalkleyBlackBtn", "click", function() { runWalkleyBlack(true); });

    function runExchAcidity(logIt) {
      const w = parseFloat(document.getElementById("eaSoilMass").value);
      const vExt = parseFloat(document.getElementById("eaExtVol").value);
      const vAliq = parseFloat(document.getElementById("eaAliqVol").value);
      const nNaoh = parseFloat(document.getElementById("eaNaohNorm").value);
      const vNaohS = parseFloat(document.getElementById("eaNaohSample").value);
      const vNaohB = parseFloat(document.getElementById("eaNaohBlank").value);
      const nHcl = parseFloat(document.getElementById("eaHclNorm").value);
      const vHclS = parseFloat(document.getElementById("eaHclSample").value);
      const vHclB = parseFloat(document.getElementById("eaHclBlank").value);
      const unitStr = document.getElementById("eaUnit").value;
      const out = document.getElementById("exchAcidityResult");
      if (!(w > 0 && vExt > 0 && vAliq > 0 && vAliq <= vExt && nNaoh > 0 && nHcl > 0 && vNaohS >= vNaohB && vHclS >= vHclB)) {
        out.classList.add("error");
        out.textContent = "Ensure Aliquot ≤ Extract Vol., positive normalities, and Sample titers ≥ Blank titers.";
        return;
      }
      out.classList.remove("error");
      const df = vExt / vAliq;
      const exchAcid = ((vNaohS - vNaohB) * nNaoh * df * 100) / w;
      const exchAl = ((vHclS - vHclB) * nHcl * df * 100) / w;
      const exchH = Math.max(0, exchAcid - exchAl);

      const alNote = exchAl > 2.0
        ? "High exchangeable Al³⁺ (>2.0 " + unitStr + ") poses severe aluminum root-toxicity risk; agricultural liming is strongly recommended."
        : (exchAl >= 0.5
          ? "Moderate exchangeable Al³⁺ (0.5–2.0 " + unitStr + "); Al-sensitive legumes and upland crops may benefit from liming."
          : "Low exchangeable Al³⁺ (<0.5 " + unitStr + "), indicating minimal aluminum phytotoxicity risk.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Exch. Acidity (H⁺+Al³⁺)</div><div class="res-metric-val">' + formatLabNumberHtml(exchAcid, 2) + " " + unitStr + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Exchangeable Al³⁺</div><div class="res-metric-val">' + formatLabNumberHtml(exchAl, 2) + " " + unitStr + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Exchangeable H⁺</div><div class="res-metric-val">' + formatLabNumberHtml(exchH, 2) + " " + unitStr + "</div></div>" +
        "</div>" +
        renderInterp(alNote);
      if (logIt) logCalculation("Soil: Exch. Acidity & Al³⁺", "Acidity = " + exchAcid.toFixed(2) + " | Al³⁺ = " + exchAl.toFixed(2) + " " + unitStr);
    }
    onEl("calcExchAcidityBtn", "click", function() { runExchAcidity(true); });

    function runCec(logIt) {
      const w = parseFloat(document.getElementById("cecSoilMass").value);
      const vExt = parseFloat(document.getElementById("cecExtVol").value);
      const vAliq = parseFloat(document.getElementById("cecAliqVol").value);
      const nAcid = parseFloat(document.getElementById("cecAcidNorm").value);
      const vs = parseFloat(document.getElementById("cecSampleVol").value);
      const vb = parseFloat(document.getElementById("cecBlankVol").value);
      const unitStr = document.getElementById("cecUnit").value;
      const out = document.getElementById("cecResult");
      if (!(w > 0 && vExt > 0 && vAliq > 0 && vAliq <= vExt && nAcid > 0 && vs >= vb)) {
        out.classList.add("error");
        out.textContent = "Ensure Aliquot ≤ Extract Vol., positive acid normality, and V<sub>sample</sub> ≥ V<sub>blank</sub>.";
        return;
      }
      out.classList.remove("error");
      const cec = ((vs - vb) * nAcid * (vExt / vAliq) * 100) / w;

      const cecNote = cec < 6
        ? "Very low CEC (<6 " + unitStr + ", typical of sandy/kaolinitic soils); prone to cation leaching—apply fertilizers in split doses."
        : (cec < 15
          ? "Low-to-moderate CEC (6–15 " + unitStr + "), providing modest nutrient retention and pH buffering."
          : (cec <= 25
            ? "Medium-to-good CEC (15–25 " + unitStr + "), typical of fertile loams/clay loams with solid K⁺/Ca²⁺/Mg²⁺ holding capacity."
            : "High CEC (>25 " + unitStr + "), indicative of 2:1 smectite clay or humus-rich soil with strong nutrient and pH buffering."));

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Cation Exchange Capacity</div><div class="res-metric-val">' + formatLabNumberHtml(cec, 2) + " " + unitStr + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Dilution Factor</div><div class="res-metric-val">×' + formatLabNumberHtml(vExt / vAliq, 2) + "</div></div>" +
        "</div>" +
        renderInterp(cecNote);
      if (logIt) logCalculation("Soil: CEC", cec.toFixed(2) + " " + unitStr);
    }
    onEl("calcCecBtn", "click", function() { runCec(true); });

    function runExtNutrient(logIt) {
      const nutType = document.getElementById("nutType").value;
      const w = parseFloat(document.getElementById("nutSoilMass").value);
      const vExt = parseFloat(document.getElementById("nutExtVol").value);
      const df = parseFloat(document.getElementById("nutDilFactor").value);
      const cExt = parseFloat(document.getElementById("nutConcMgL").value);
      const depth = parseFloat(document.getElementById("nutDepthCm").value);
      const bd = parseFloat(document.getElementById("nutBulkDens").value);
      const out = document.getElementById("extNutrientResult");
      if (!(w > 0 && vExt > 0 && df > 0 && cExt >= 0 && depth > 0 && bd > 0)) {
        out.classList.add("error");
        out.textContent = "Ensure soil mass, extractant volume, dilution factor, depth, and bulk density are positive.";
        return;
      }
      out.classList.remove("error");
      const mgPerKg = (cExt * vExt * df) / w;
      const kgPerHa = mgPerKg * bd * depth * 0.1;

      let oxideMetricHtml = "";
      let nutNote = "";
      let logStr = "";

      if (nutType === "P") {
        const p2o5MgKg = mgPerKg * 2.2914;
        const p2o5KgHa = kgPerHa * 2.2914;
        oxideMetricHtml = '<div class="res-metric"><div class="res-metric-label">P₂O₅ Equivalent</div><div class="res-metric-val">' + formatLabNumberHtml(p2o5MgKg, 2) + ' mg/kg</div><div class="res-metric-sub">' + formatLabNumberHtml(p2o5KgHa, 1) + " kg P₂O₅/ha</div></div>";
        nutNote = mgPerKg < 10
          ? "Low extractable P (<10 mg/kg by typical Olsen thresholds), suggesting phosphorus fertilization is needed."
          : (mgPerKg <= 20
            ? "Moderate available P (10–20 mg/kg); maintenance phosphate application recommended for high-yielding crops."
            : "Adequate-to-high extractable P (>20 mg/kg), sufficient for most crops without heavy P buildup.");
        logStr = "P = " + mgPerKg.toFixed(2) + " mg/kg (" + kgPerHa.toFixed(1) + " kg/ha) | P₂O₅ = " + p2o5KgHa.toFixed(1) + " kg/ha";
      } else if (nutType === "K") {
        const k2oMgKg = mgPerKg * 1.2046;
        const k2oKgHa = kgPerHa * 1.2046;
        oxideMetricHtml = '<div class="res-metric"><div class="res-metric-label">K₂O Equivalent</div><div class="res-metric-val">' + formatLabNumberHtml(k2oMgKg, 2) + ' mg/kg</div><div class="res-metric-sub">' + formatLabNumberHtml(k2oKgHa, 1) + " kg K₂O/ha</div></div>";
        nutNote = mgPerKg < 80
          ? "Low exchangeable K (<80 mg/kg), indicating likely crop potassium deficiency and response to potash."
          : (mgPerKg <= 150
            ? "Moderate exchangeable K (80–150 mg/kg); monitor crop removal and apply maintenance K."
            : "Sufficient exchangeable K (>150 mg/kg) for general crop production.");
        logStr = "K = " + mgPerKg.toFixed(2) + " mg/kg (" + kgPerHa.toFixed(1) + " kg/ha) | K₂O = " + k2oKgHa.toFixed(1) + " kg/ha";
      } else {
        nutNote = mgPerKg < 20
          ? "Low mineral nitrogen pool (<20 mg/kg); supplemental split N fertilization is usually required."
          : (mgPerKg <= 50
            ? "Moderate available mineral N (20–50 mg/kg) for active crop uptake."
            : "High available mineral N (>50 mg/kg); avoid excessive N topdressing to prevent leaching.");
        logStr = "Mineral N = " + mgPerKg.toFixed(2) + " mg/kg (" + kgPerHa.toFixed(1) + " kg/ha)";
      }

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Elemental Conc.</div><div class="res-metric-val">' + formatLabNumberHtml(mgPerKg, 2) + " mg/kg</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Field Stock (' + depth + ' cm)</div><div class="res-metric-val">' + formatLabNumberHtml(kgPerHa, 1) + " kg/ha</div></div>" +
          oxideMetricHtml +
        "</div>" +
        renderInterp(nutNote);
      if (logIt) logCalculation("Soil: Extractable Nutrient", logStr);
    }
    onEl("calcExtNutrientBtn", "click", function() { runExtNutrient(true); 
    });

    // --- 7D. Water Quality ---
    function runWinklerDo(logIt) {
      const vSample = parseFloat(document.getElementById("doSampleVol").value);
      const nThio = parseFloat(document.getElementById("doThioNorm").value);
      const vThio = parseFloat(document.getElementById("doThioVol").value);
      const tempC = parseFloat(document.getElementById("doTempC").value);
      const vBottle = parseFloat(document.getElementById("doBottleVol").value);
      const vReag = parseFloat(document.getElementById("doReagVol").value);
      const out = document.getElementById("winklerDoResult");
      if (!(vSample > 0 && nThio > 0 && vThio >= 0 && vBottle > vReag && vReag >= 0) || isNaN(tempC)) {
        out.classList.add("error");
        out.textContent = "Ensure positive aliquot/normality, Bottle Vol. > Displaced Reagents ≥ 0, and valid temperature.";
        return;
      }
      out.classList.remove("error");
      const vEff = vSample * ((vBottle - vReag) / vBottle);
      const doMgL = (vThio * nThio * 8000) / vEff;

      const tk = tempC + 273.15;
      const lnDoSat = -139.34411 + 1.575701e5 / tk - 6.642308e7 / (tk * tk) + 1.243800e10 / Math.pow(tk, 3) - 8.621949e11 / Math.pow(tk, 4);
      const doSat = Math.exp(lnDoSat);
      const pctSat = (doMgL / doSat) * 100;

      const doNote = doMgL < 2.0
        ? "Hypoxic/anoxic water (<2.0 mg/L DO), severely stressful or lethal to fish and aerobic aquatic fauna."
        : (doMgL < 5.0
          ? "Low DO (2.0–5.0 mg/L), indicating oxygen depletion from organic loading or thermal stratification."
          : (pctSat > 110
            ? "Healthy to supersaturated DO (≥5.0 mg/L, " + pctSat.toFixed(0) + "% sat.), often caused by active algal photosynthesis or turbulence."
            : "Well-oxygenated water (≥5.0 mg/L DO) capable of supporting healthy warm-water aquatic life."));

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Dissolved Oxygen</div><div class="res-metric-val">' + formatLabNumberHtml(doMgL, 2) + ' mg/L</div><div class="res-metric-sub">V<sub>eff</sub> = ' + vEff.toFixed(2) + " mL</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">% Saturation (' + tempC.toFixed(1) + '°C)</div><div class="res-metric-val">' + formatPctHtml(pctSat, 1) + '%</div><div class="res-metric-sub">100% sat = ' + doSat.toFixed(2) + " mg/L</div></div>" +
        "</div>" +
        renderInterp(doNote);
      if (logIt) logCalculation("Water: Winkler DO", doMgL.toFixed(2) + " mg/L (" + pctSat.toFixed(1) + "% sat at " + tempC.toFixed(1) + "°C)");
    }
    onEl("calcWinklerDoBtn", "click", function() { runWinklerDo(true); });

    function runBod5(logIt) {
      const do0 = parseFloat(document.getElementById("bodDo0").value);
      const do5 = parseFloat(document.getElementById("bodDo5").value);
      const vs = parseFloat(document.getElementById("bodSampleVol").value);
      const vb = parseFloat(document.getElementById("bodBottleVol").value);
      const seedVs = parseFloat(document.getElementById("bodSeedVolS").value) || 0;
      const seedVc = parseFloat(document.getElementById("bodSeedVolC").value);
      const b1 = parseFloat(document.getElementById("bodSeedB1").value);
      const b2 = parseFloat(document.getElementById("bodSeedB2").value);
      const out = document.getElementById("bod5Result");
      if (!(vs > 0 && vb >= vs && do0 >= 0 && do5 >= 0 && seedVs >= 0)) {
        out.classList.add("error");
        out.textContent = "Ensure Bottle Vol. ≥ Sample Vol. > 0 and non-negative DO values.";
        return;
      }
      if (seedVs > 0 && !(seedVc > 0 && b1 >= b2)) {
        out.classList.add("error");
        out.textContent = "For seeded BOD₅, ensure Seed Control Vol. > 0 and B₁ ≥ B₂.";
        return;
      }
      out.classList.remove("error");
      const p = vs / vb;
      const f = seedVs > 0 ? (seedVs / seedVc) : 0;
      const depletion = do0 - do5;
      const seedCorr = seedVs > 0 ? (b1 - b2) * f : 0;
      const bod5 = (depletion - seedCorr) / p;

      const validMsg = (depletion >= 2.0 && do5 >= 1.0)
        ? "Meets APHA 5210B dilution criteria (depletion ≥ 2.0 mg/L and residual DO₅ ≥ 1.0 mg/L)."
        : "APHA 5210B validity warning: " + (depletion < 2.0 ? "DO depletion < 2.0 mg/L (increase sample volume). " : "") + (do5 < 1.0 ? "Residual DO₅ < 1.0 mg/L (use greater dilution)." : "");

      const bodNote = bod5 < 3
        ? "Very clean surface water (<3 mg/L BOD₅) with minimal biodegradable organic load."
        : (bod5 <= 10
          ? "Low-to-moderate organic enrichment (3–10 mg/L BOD₅)."
          : (bod5 <= 30
            ? "Elevated biodegradable organic load (10–30 mg/L BOD₅), typical of treated effluent or polluted waters."
            : "High-strength organic wastewater (>30 mg/L BOD₅) capable of causing severe downstream oxygen sag."));

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">BOD₅</div><div class="res-metric-val">' + formatLabNumberHtml(bod5, 2) + ' mg/L</div><div class="res-metric-sub">Dilution P = ' + p.toFixed(4) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">DO Depletion</div><div class="res-metric-val">' + formatLabNumberHtml(depletion, 2) + ' mg/L</div><div class="res-metric-sub">' + (seedVs > 0 ? "Seed corr: " + seedCorr.toFixed(2) + " mg/L" : "Unseeded") + "</div></div>" +
        "</div>" +
        renderInterp(bodNote + " " + validMsg);
      if (logIt) logCalculation("Water: BOD₅", bod5.toFixed(2) + " mg/L (P = " + p.toFixed(3) + ")");
    }
    onEl("calcBod5Btn", "click", function() { runBod5(true); });
    onEl("bodSeedVolS", "input", function() {
      const wrap = document.getElementById("bodSeedExtraWrap");
      const v = parseFloat(document.getElementById("bodSeedVolS").value) || 0;
      if (wrap) wrap.style.display = v > 0 ? "block" : "none";
    });

    function runCod(logIt) {
      const vs = parseFloat(document.getElementById("codSampleVol").value);
      const df = parseFloat(document.getElementById("codDilFactor").value);
      const nFas = parseFloat(document.getElementById("codFasNorm").value);
      const vb = parseFloat(document.getElementById("codBlankVol").value);
      const va = parseFloat(document.getElementById("codSampleTiter").value);
      const out = document.getElementById("codResult");
      if (!(vs > 0 && df > 0 && nFas > 0 && vb >= va && va >= 0)) {
        out.classList.add("error");
        out.textContent = "Ensure positive sample volume, dilution factor, FAS normality, and Blank ≥ Sample FAS titer.";
        return;
      }
      out.classList.remove("error");
      const cod = ((vb - va) * nFas * 8000 * df) / vs;

      let codNote = cod < 20
        ? "Low total oxidizable organics (<20 mg O₂/L), characteristic of unpolluted freshwater."
        : (cod <= 100
          ? "Moderate COD (20–100 mg O₂/L), indicating measurable organic or oxidizable inorganic demand."
          : "High COD (>100 mg O₂/L), characteristic of municipal/industrial wastewater requiring treatment.");
      if (va < 0.2 * vb) {
        codNote += " Note: Sample FAS titer is <20% of blank—dilute sample and re-digest to prevent dichromate exhaustion.";
      }

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">COD</div><div class="res-metric-val">' + formatLabNumberHtml(cod, 1) + " mg O₂/L</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Net FAS (V<sub>b</sub> − V<sub>a</sub>)</div><div class="res-metric-val">' + formatLabNumberHtml(vb - va, 2) + " mL</div></div>" +
        "</div>" +
        renderInterp(codNote);
      if (logIt) logCalculation("Water: COD (FAS)", cod.toFixed(1) + " mg O₂/L");
    }
    onEl("calcCodBtn", "click", function() { runCod(true); });

    function runAlkalinity(logIt) {
      const vs = parseFloat(document.getElementById("alkSampleVol").value);
      const nAcid = parseFloat(document.getElementById("alkAcidNorm").value);
      const vp = parseFloat(document.getElementById("alkVp").value);
      const vt = parseFloat(document.getElementById("alkVt").value);
      const out = document.getElementById("alkalinityResult");
      if (!(vs > 0 && nAcid > 0 && vp >= 0 && vt >= vp)) {
        out.classList.add("error");
        out.textContent = "Ensure Sample Vol. > 0, Acid Normality > 0, and Total Titer (T) ≥ Phenolphthalein Titer (P) ≥ 0.";
        return;
      }
      out.classList.remove("error");
      const pAlk = (vp * nAcid * 50000) / vs;
      const tAlk = (vt * nAcid * 50000) / vs;
      techWaterSync.alk = +tAlk.toFixed(2);

      let ohAlk = 0, co3Alk = 0, hco3Alk = 0, caseLabel = "";
      const tol = Math.max(0.05, tAlk * 0.005);

      if (pAlk <= tol) {
        caseLabel = "P = 0 (Bicarbonate only)";
        hco3Alk = tAlk;
      } else if (Math.abs(pAlk - tAlk) <= tol) {
        caseLabel = "P = T (Hydroxide only)";
        ohAlk = tAlk;
      } else if (Math.abs(pAlk - tAlk / 2) <= tol) {
        caseLabel = "P = ½T (Carbonate only)";
        co3Alk = tAlk;
      } else if (pAlk < tAlk / 2) {
        caseLabel = "P < ½T (Carbonate + Bicarbonate)";
        co3Alk = 2 * pAlk;
        hco3Alk = tAlk - 2 * pAlk;
      } else {
        caseLabel = "P > ½T (Hydroxide + Carbonate)";
        ohAlk = 2 * pAlk - tAlk;
        co3Alk = 2 * (tAlk - pAlk);
      }

      const ohIon = ohAlk * (17.007 / 50.043);
      const co3Ion = co3Alk * (30.0045 / 50.043);
      const hco3Ion = hco3Alk * (61.017 / 50.043);

      const capNote = tAlk < 20
        ? "Low buffering capacity (<20 mg CaCO₃/L); water is vulnerable to rapid pH drops from acid inputs."
        : (tAlk <= 200
          ? "Well-buffered natural water (20–200 mg CaCO₃/L) supporting stable aquatic pH."
          : "High alkalinity (>200 mg CaCO₃/L), indicative of hard/calcareous waters or caustic industrial streams with scaling potential.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Total (T) / Phen. (P)</div><div class="res-metric-val">' + formatLabNumberHtml(tAlk, 1) + " / " + formatLabNumberHtml(pAlk, 1) + '</div><div class="res-metric-sub">mg CaCO₃/L (' + caseLabel + ")</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">OH⁻ Alkalinity</div><div class="res-metric-val">' + formatLabNumberHtml(ohAlk, 1) + ' mg/L</div><div class="res-metric-sub">' + formatLabNumberHtml(ohIon, 1) + " mg OH⁻/L</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">CO₃²⁻ Alkalinity</div><div class="res-metric-val">' + formatLabNumberHtml(co3Alk, 1) + ' mg/L</div><div class="res-metric-sub">' + formatLabNumberHtml(co3Ion, 1) + " mg CO₃²⁻/L</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">HCO₃⁻ Alkalinity</div><div class="res-metric-val">' + formatLabNumberHtml(hco3Alk, 1) + ' mg/L</div><div class="res-metric-sub">' + formatLabNumberHtml(hco3Ion, 1) + " mg HCO₃⁻/L</div></div>" +
        "</div>" +
        renderInterp("Stoichiometric regime: <strong>" + caseLabel + "</strong>. " + capNote);
      if (logIt) logCalculation("Water: Alkalinity Speciation", "T = " + tAlk.toFixed(1) + " | P = " + pAlk.toFixed(1) + " mg CaCO₃/L (" + caseLabel + ")");
    }
    onEl("calcAlkalinityBtn", "click", function() { runAlkalinity(true); });

    function runHardness(logIt) {
      const vs = parseFloat(document.getElementById("hdSampleVol").value);
      const mEdta = parseFloat(document.getElementById("hdEdtaMol").value);
      const vTot = parseFloat(document.getElementById("hdTotalVol").value);
      const vCa = parseFloat(document.getElementById("hdCaVol").value) || 0;
      const vb = parseFloat(document.getElementById("hdBlankVol").value) || 0;
      const out = document.getElementById("hardnessResult");
      if (!(vs > 0 && mEdta > 0 && vTot >= vb && vb >= 0)) {
        out.classList.add("error");
        out.textContent = "Ensure Sample Vol. > 0, EDTA Molarity > 0, and Total Titer ≥ Blank.";
        return;
      }
      if (vCa > 0 && (vCa < vb || vCa > vTot)) {
        out.classList.add("error");
        out.textContent = "Calcium titer must lie between Blank and Total Hardness titer (or set to 0 to skip).";
        return;
      }
      out.classList.remove("error");
      const totHard = ((vTot - vb) * mEdta * 100086.9) / vs;
      let caHtml = "";
      let caHard = null;

      if (vCa > 0) {
        caHard = ((vCa - vb) * mEdta * 100086.9) / vs;
        const mgHard = Math.max(0, totHard - caHard);
        const caIon = caHard * (40.078 / 100.087);
        const mgIon = mgHard * (24.305 / 100.087);
        techWaterSync.cah = +caHard.toFixed(1);
        caHtml =
          '<div class="res-metric"><div class="res-metric-label">Ca²⁺ Hardness</div><div class="res-metric-val">' + formatLabNumberHtml(caHard, 1) + ' mg/L</div><div class="res-metric-sub">' + formatLabNumberHtml(caIon, 1) + " mg Ca²⁺/L</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Mg²⁺ Hardness</div><div class="res-metric-val">' + formatLabNumberHtml(mgHard, 1) + ' mg/L</div><div class="res-metric-sub">' + formatLabNumberHtml(mgIon, 1) + " mg Mg²⁺/L</div></div>";
      }

      const hardClass = totHard <= 60
        ? "Soft water (0–60 mg CaCO₃/L); minimal boiler/pipe scale risk, though very soft water can be slightly corrosive."
        : (totHard <= 120
          ? "Moderately hard water (61–120 mg CaCO₃/L), generally well-balanced for domestic and agricultural use."
          : (totHard <= 180
            ? "Hard water (121–180 mg CaCO₃/L); soap curdling and moderate scale deposition may occur on heating."
            : "Very hard water (>180 mg CaCO₃/L) with high Ca²⁺/Mg²⁺ scaling potential in boilers, heaters, and drip emitters."));

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Total Hardness</div><div class="res-metric-val">' + formatLabNumberHtml(totHard, 1) + " mg CaCO₃/L</div></div>" +
          caHtml +
        "</div>" +
        renderInterp(hardClass);
      if (logIt) logCalculation("Water: Hardness", "Total = " + totHard.toFixed(1) + " mg CaCO₃/L" + (caHard !== null ? " | Ca = " + caHard.toFixed(1) : ""));
    }
    onEl("calcHardnessBtn", "click", function() { runHardness(true); });

    const solidsModeEl = document.getElementById("solidsMode");
    const solTdsRowEl = document.getElementById("solTdsRow");
    if (solidsModeEl && solTdsRowEl) {
      solidsModeEl.addEventListener("change", function() {
        solTdsRowEl.style.display = solidsModeEl.value === "direct" ? "grid" : "none";
      });
    }

    function runWaterSolids(logIt) {
      const mode = document.getElementById("solidsMode").value;
      const vTs = parseFloat(document.getElementById("solTsVol").value);
      const wTs0 = parseFloat(document.getElementById("solTsTare").value);
      const wTs1 = parseFloat(document.getElementById("solTsFinal").value);

      const vTss = parseFloat(document.getElementById("solTssVol").value);
      const wTss0 = parseFloat(document.getElementById("solTssTare").value);
      const wTss1 = parseFloat(document.getElementById("solTssFinal").value);

      const out = document.getElementById("waterSolidsResult");
      if (!(vTs > 0 && vTss > 0 && wTs1 >= wTs0 && wTss1 >= wTss0)) {
        out.classList.add("error");
        out.textContent = "Ensure sample volumes > 0 and Final dried weights ≥ Tare weights.";
        return;
      }

      const ts = ((wTs1 - wTs0) * 1e6) / vTs;
      const tss = ((wTss1 - wTss0) * 1e6) / vTss;
      let tds = 0;
      let balanceSub = "Computed as TS − TSS";

      if (mode === "direct") {
        const vTds = parseFloat(document.getElementById("solTdsVol").value);
        const wTds0 = parseFloat(document.getElementById("solTdsTare").value);
        const wTds1 = parseFloat(document.getElementById("solTdsFinal").value);
        if (!(vTds > 0 && wTds1 >= wTds0)) {
          out.classList.add("error");
          out.textContent = "Ensure TDS sample volume > 0 and Final TDS dish weight ≥ Tare.";
          return;
        }
        tds = ((wTds1 - wTds0) * 1e6) / vTds;
        const pctDiff = ts > 0 ? (Math.abs(ts - (tss + tds)) / ts) * 100 : 0;
        balanceSub = "Mass-balance check: " + pctDiff.toFixed(1) + "% diff vs TS";
      } else {
        if (tss > ts) {
          out.classList.add("error");
          out.textContent = "TSS (" + tss.toFixed(1) + " mg/L) exceeds TS (" + ts.toFixed(1) + " mg/L); check dish/filter weights.";
          return;
        }
        tds = ts - tss;
      }

      techWaterSync.tds = +tds.toFixed(1);
      out.classList.remove("error");

      const tssNote = tss <= 25
        ? "Low suspended solids (TSS ≤ 25 mg/L), indicating clear water with minimal particulate turbidity."
        : (tss <= 80
          ? "Moderate suspended solids (25–80 mg/L), indicating noticeable silt or particulate matter."
          : "High suspended solids (>80 mg/L), capable of clogging irrigation emitters or harming benthic habitats.");
      const tdsNote = tds < 500
        ? "Low-salinity freshwater (TDS < 500 mg/L), suitable for drinking and general irrigation."
        : (tds <= 1000
          ? "Moderately mineralized water (500–1000 mg/L TDS)."
          : "High dissolved solids (>1000 mg/L TDS), indicating brackish/saline conditions with salt-accumulation risk.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Total Solids (TS)</div><div class="res-metric-val">' + formatLabNumberHtml(ts, 1) + " mg/L</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Suspended (TSS)</div><div class="res-metric-val">' + formatLabNumberHtml(tss, 1) + " mg/L</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Dissolved (TDS)</div><div class="res-metric-val">' + formatLabNumberHtml(tds, 1) + ' mg/L</div><div class="res-metric-sub">' + balanceSub + "</div></div>" +
        "</div>" +
        renderInterp(tssNote + " " + tdsNote);
      if (logIt) logCalculation("Water: TS/TDS/TSS", "TS = " + ts.toFixed(1) + " | TDS = " + tds.toFixed(1) + " | TSS = " + tss.toFixed(1) + " mg/L");
    }
    onEl("calcWaterSolidsBtn", "click", function() { runWaterSolids(true); });

    function runLsi(logIt) {
      const ph = parseFloat(document.getElementById("lsiPh").value);
      const tempC = parseFloat(document.getElementById("lsiTempC").value);
      const tds = parseFloat(document.getElementById("lsiTds").value);
      const cah = parseFloat(document.getElementById("lsiCaH").value);
      const alk = parseFloat(document.getElementById("lsiAlk").value);
      const out = document.getElementById("lsiResult");
      if (isNaN(ph) || isNaN(tempC) || !(tds > 0 && cah > 0 && alk > 0)) {
        out.classList.add("error");
        out.textContent = "Ensure valid pH, temperature, and positive TDS, Ca Hardness, and Total Alkalinity.";
        return;
      }
      out.classList.remove("error");
      const A = (Math.log10(tds) - 1) / 10;
      const B = -13.12 * Math.log10(tempC + 273.15) + 34.55;
      const C = Math.log10(cah) - 0.4;
      const D = Math.log10(alk);
      const pHs = (9.3 + A + B) - (C + D);
      const lsi = ph - pHs;

      const lsiNote = lsi < -0.5
        ? "Undersaturated / Corrosive water (LSI < −0.5): tends to dissolve protective CaCO₃ films and corrode metal piping."
        : (lsi <= 0.5
          ? "Balanced / Stable water (−0.5 ≤ LSI ≤ +0.5): near CaCO₃ saturation equilibrium with minimal corrosion or scaling."
          : "Supersaturated / Scale-forming water (LSI > +0.5): tends to precipitate CaCO₃ scale inside pipes, boilers, and heat exchangers.");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Langelier Index (LSI)</div><div class="res-metric-val">' + (lsi >= 0 ? "+" : "") + lsi.toFixed(2) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Saturation pH (pH<sub>s</sub>)</div><div class="res-metric-val">' + pHs.toFixed(2) + '</div><div class="res-metric-sub">Measured pH = ' + ph.toFixed(2) + "</div></div>" +
        "</div>" +
        renderInterp(lsiNote);
      if (logIt) logCalculation("Water: LSI", "LSI = " + (lsi >= 0 ? "+" : "") + lsi.toFixed(2) + " (pH(s) = " + pHs.toFixed(2) + ")");
    }
    onEl("calcLsiBtn", "click", function() { runLsi(true); });
    onEl("syncLsiBtn", "click", function() {
      document.getElementById("lsiTds").value = techWaterSync.tds.toFixed(1);
      document.getElementById("lsiCaH").value = techWaterSync.cah.toFixed(1);
      document.getElementById("lsiAlk").value = techWaterSync.alk.toFixed(1);
      runLsi(false);
    });

    // Initialize all Technical Analysis default displays
    runMoistureAsh(false);
    runKjeldahl(false);
    runCrudeFat(false);
    runCrudeFiber(false);
    runNfe(false);
    runAcidNumber(false);
    runPeroxide(false);
    runSapNumber(false);
    runSpecificGravity(false);
    runIodineValue(false);
    runSoilMoisture(false);
    runSoilBd(false);
    runWalkleyBlack(false);
    runExchAcidity(false);
    runCec(false);
    runExtNutrient(false);
    runWinklerDo(false);
    runBod5(false);
    runCod(false);
    runAlkalinity(false);
    runHardness(false);
    runWaterSolids(false);
    runLsi(false);

    const techLiveMap = {
      moistureAshResult: runMoistureAsh, kjeldahlResult: runKjeldahl, fatResult: runCrudeFat,
      crudeFiberResult: runCrudeFiber, nfeResult: runNfe, acidNumberResult: runAcidNumber,
      peroxideResult: runPeroxide, sapNumberResult: runSapNumber, specificGravityResult: runSpecificGravity,
      iodineValueResult: runIodineValue, soilMoistResult: runSoilMoisture, soilBdResult: runSoilBd,
      walkleyBlackResult: runWalkleyBlack, exchAcidityResult: runExchAcidity, cecResult: runCec,
      extNutrientResult: runExtNutrient, winklerDoResult: runWinklerDo, bod5Result: runBod5,
      codResult: runCod, alkalinityResult: runAlkalinity, hardnessResult: runHardness,
      waterSolidsResult: runWaterSolids, lsiResult: runLsi
    };
    const techPanelEl = document.getElementById("subtab-technical");
    if (techPanelEl) {
      const handleTechLive = function(e) {
        const card = e.target.closest(".form-card");
        if (!card) return;
        const resDiv = card.querySelector(".result-banner[id]");
        if (resDiv && techLiveMap[resDiv.id]) techLiveMap[resDiv.id](false);
      };
      techPanelEl.addEventListener("input", handleTechLive);
      techPanelEl.addEventListener("change", handleTechLive);
    }

    // 8. Other Calculators — Part 1: ICE Table & Green Chemistry
    let iceSpeciesList = [];
    let iceStepsOpen = false;

    function splitSideSpecies(sideStr) {
      const trimmed = sideStr.trim();
      if (!trimmed) return [];
      if (/\s+\+\s+/.test(trimmed)) {
        return trimmed.split(/\s+\+\s+/).map(function(s) { return s.trim(); }).filter(Boolean);
      }
      return trimmed.split(/(?<=[a-z0-9)])\+(?=[0-9]*[A-Z])/g).map(function(s) { return s.trim(); }).filter(Boolean);
    }

    function parseIceEquation(rawEq) {
      const halves = rawEq.split(/<->|<=>|⇌|->|=/);
      if (halves.length !== 2) return { ok: false, msg: "Separate reactants and products with '<->' or '->'." };
      const rTokens = splitSideSpecies(halves[0]);
      const pTokens = splitSideSpecies(halves[1]);
      if (!rTokens.length || !pTokens.length) return { ok: false, msg: "Include both reactants and products." };

      const parsed = [];
      let gasDeltaN = 0;
      function parseTerm(tok, isReactant) {
        const m = tok.match(/^(\d+(?:\.\d+)?)?\s*(.+?)\s*(?:\((g|aq|s|l)\))?$/i);
        if (!m) return null;
        const coeff = m[1] ? parseFloat(m[1]) : 1;
        const formula = m[2].trim();
        const phase = m[3] ? m[3].toLowerCase() : "aq";
        const active = phase !== "s" && phase !== "l";
        if (phase === "g") gasDeltaN += isReactant ? -coeff : coeff;
        return {
          coeff: coeff,
          formula: formula,
          display: formatChemFormula(formula) + "(" + phase + ")",
          phase: phase,
          active: active,
          isReactant: isReactant
        };
      }

      for (let i = 0; i < rTokens.length; i++) {
        const sp = parseTerm(rTokens[i], true);
        if (!sp) return { ok: false, msg: "Invalid term: " + rTokens[i] };
        parsed.push(sp);
      }
      for (let i = 0; i < pTokens.length; i++) {
        const sp = parseTerm(pTokens[i], false);
        if (!sp) return { ok: false, msg: "Invalid term: " + pTokens[i] };
        parsed.push(sp);
      }

      return { ok: true, species: parsed, gasDeltaN: gasDeltaN };
    }

    function renderIceTableInputs(defaults) {
      const eqIn = document.getElementById("iceEqInput");
      const wrap = document.getElementById("iceInitialWrap");
      const dnIn = document.getElementById("kpConvDn");
      if (!eqIn || !wrap) return;

      const parsed = parseIceEquation(eqIn.value);
      if (!parsed.ok) {
        iceSpeciesList = [];
        wrap.innerHTML = '<div class="result-banner error">' + parsed.msg + "</div>";
        return;
      }
      iceSpeciesList = parsed.species;
      if (dnIn) dnIn.value = String(parsed.gasDeltaN);

      const unitStr = document.getElementById("iceUnit").value;
      const rows = iceSpeciesList.map(function(sp, idx) {
        const defVal = Array.isArray(defaults) && defaults[idx] !== undefined
          ? defaults[idx]
          : (sp.active ? (sp.isReactant ? "0.50" : "0") : "1");
        return "<tr>" +
          "<td><strong>" + sp.coeff + " " + sp.display + "</strong></td>" +
          "<td>" + (sp.isReactant ? "Reactant" : "Product") + (sp.active ? "" : " (omitted)") + "</td>" +
          '<td>' + (sp.active
            ? '<input type="number" class="input-box mono ice-init-in" data-idx="' + idx + '" style="width:105px;padding:4px 6px;" value="' + defVal + '" min="0" step="any">'
            : "—") + "</td>" +
        "</tr>";
      }).join("");

      wrap.innerHTML =
        '<table class="stoich-table"><thead><tr><th>Species</th><th>Role</th><th>Initial (' + unitStr + ")</th></tr></thead><tbody>" +
        rows + "</tbody></table>";
    }

    function solveIceEquilibrium(logIt) {
      const out = document.getElementById("iceResultBox");
      const kVal = parseFloat(document.getElementById("iceKVal").value);
      const kType = document.getElementById("iceKType").value;
      const unitStr = document.getElementById("iceUnit").value;
      if (!out) return;

      if (!iceSpeciesList.length) {
        out.classList.add("error");
        out.textContent = "Parse a valid equilibrium equation first.";
        return;
      }
      if (!(kVal > 0)) {
        out.classList.add("error");
        out.textContent = "Equilibrium constant K must be > 0.";
        return;
      }

      const initials = iceSpeciesList.map(function(sp, idx) {
        if (!sp.active) return 0;
        const inp = document.querySelector('.ice-init-in[data-idx="' + idx + '"]');
        return Math.max(0, parseFloat(inp ? inp.value : "0") || 0);
      });

      const activeReacts = iceSpeciesList.map(function(s, i) { return { sp: s, i: i }; }).filter(function(o) { return o.sp.active && o.sp.isReactant; });
      const activeProds = iceSpeciesList.map(function(s, i) { return { sp: s, i: i }; }).filter(function(o) { return o.sp.active && !o.sp.isReactant; });

      if (!activeReacts.length && !activeProds.length) {
        out.classList.add("error");
        out.textContent = "Reaction must contain at least one gaseous or aqueous species.";
        return;
      }

      let xMin = -Infinity;
      let xMax = Infinity;
      activeReacts.forEach(function(o) { xMax = Math.min(xMax, initials[o.i] / o.sp.coeff); });
      activeProds.forEach(function(o) { xMin = Math.max(xMin, -initials[o.i] / o.sp.coeff); });

      function logQ(x) {
        let sum = 0;
        for (let k = 0; k < activeProds.length; k++) {
          const o = activeProds[k];
          const c = initials[o.i] + o.sp.coeff * x;
          if (c <= 0) return -1e9;
          sum += o.sp.coeff * Math.log(c);
        }
        for (let k = 0; k < activeReacts.length; k++) {
          const o = activeReacts[k];
          const c = initials[o.i] - o.sp.coeff * x;
          if (c <= 0) return 1e9;
          sum -= o.sp.coeff * Math.log(c);
        }
        return sum;
      }

      const logK = Math.log(kVal);
      let lo = Number.isFinite(xMin) ? xMin : -1;
      let hi = Number.isFinite(xMax) ? xMax : 1;

      if (!Number.isFinite(xMin)) {
        while (logQ(lo) > logK && lo > -1e12) lo *= 2;
      }
      if (!Number.isFinite(xMax)) {
        while (logQ(hi) < logK && hi < 1e12) hi *= 2;
      }

      const span = Math.max(1e-12, hi - lo);
      let a = lo + 1e-14 * span;
      let b = hi - 1e-14 * span;
      for (let iter = 0; iter < 90; iter++) {
        const mid = 0.5 * (a + b);
        if (logQ(mid) < logK) a = mid; else b = mid;
      }
      const x = 0.5 * (a + b);

      // Compute Q_initial vs K
      const hasZeroDenom = activeReacts.some(function(o) { return initials[o.i] === 0; });
      let shiftLabel = "At Equilibrium (Q = K)";
      if (hasZeroDenom) {
        shiftLabel = "Shifts Left ← (Q > K)";
      } else {
        const qInit = Math.exp(logQ(0));
        if (qInit < kVal * 0.9999) shiftLabel = "Shifts Right → (Q < K)";
        else if (qInit > kVal * 1.0001) shiftLabel = "Shifts Left ← (Q > K)";
      }

      // 5% approximation check on smallest positive initial active species
      const posInits = initials.filter(function(v, idx) { return iceSpeciesList[idx].active && v > 0; });
      let approxText = "N/A";
      if (posInits.length) {
        const minInit = Math.min.apply(null, posInits);
        const pctRatio = (Math.abs(x) / minInit) * 100;
        approxText = pctRatio <= 5 ? ("5% Rule Valid (" + pctRatio.toFixed(2) + "%)") : ("Exact Solver (" + pctRatio.toFixed(1) + "% > 5%)");
      }

      const iceRowsHtml = iceSpeciesList.map(function(sp, idx) {
        if (!sp.active) {
          return "<tr><td><strong>" + sp.display + "</strong></td><td>—</td><td>—</td><td>— (omitted)</td></tr>";
        }
        const iVal = initials[idx];
        const sign = sp.isReactant ? "−" : "+";
        const cStr = sign + (sp.coeff === 1 ? "x" : sp.coeff + "x");
        const eqVal = Math.max(0, iVal + (sp.isReactant ? -sp.coeff : sp.coeff) * x);
        return "<tr>" +
          "<td><strong>" + sp.display + "</strong></td>" +
          "<td class='mono'>" + formatLabNumberHtml(iVal, 4) + "</td>" +
          "<td class='mono'>" + cStr + "</td>" +
          "<td class='mono'><strong>" + formatLabNumberHtml(eqVal, 4) + " " + unitStr + "</strong></td>" +
        "</tr>";
      }).join("");

      out.classList.remove("error");
      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Reaction Extent (x)</div><div class="res-metric-val">' + formatLabNumberHtml(x, 4) + " " + unitStr + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Direction (' + kType + ')</div><div class="res-metric-val" style="font-size:0.84rem;">' + shiftLabel + '</div><div class="res-metric-sub">' + approxText + "</div></div>" +
        "</div>" +
        '<div class="stoich-table-wrap"><table class="stoich-table"><thead><tr><th>Species</th><th>Initial</th><th>Change</th><th>Equilibrium</th></tr></thead><tbody>' + iceRowsHtml + "</tbody></table></div>";

      if (logIt) logCalculation("ICE Equilibrium", document.getElementById("iceEqInput").value + " | x = " + x.toPrecision(4) + " " + unitStr);
    }

    onEl("iceBuildBtn", "click", function() { renderIceTableInputs(); solveIceEquilibrium(false); });
    onEl("iceEqInput", "keydown", function(e) { if (e.key === "Enter") { e.preventDefault(); renderIceTableInputs(); solveIceEquilibrium(false); } });
    onEl("iceUnit", "change", function() { renderIceTableInputs(); solveIceEquilibrium(false); });
    onEl("solveIceBtn", "click", function() { solveIceEquilibrium(true); });
    document.querySelectorAll(".ice-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("iceEqInput").value = btn.dataset.eq;
        document.getElementById("iceKVal").value = btn.dataset.k;
        document.getElementById("iceKType").value = btn.dataset.ktype;
        document.getElementById("iceUnit").value = btn.dataset.unit;
        const defs = btn.dataset.init.split(",");
        renderIceTableInputs(defs);
        solveIceEquilibrium(true);
      });
    });

    function runKpKcConversion(logIt) {
      const dir = document.getElementById("kpConvDir").value;
      const kIn = parseFloat(document.getElementById("kpConvVal").value);
      const dn = parseFloat(document.getElementById("kpConvDn").value);
      const tempVal = parseFloat(document.getElementById("kpConvTemp").value);
      const tempUnit = document.getElementById("kpConvTempUnit").value;
      const out = document.getElementById("kpConvResult");
      if (!(kIn > 0) || isNaN(dn) || isNaN(tempVal)) {
        out.classList.add("error");
        out.textContent = "Enter positive K, integer Δn, and valid temperature.";
        return;
      }
      const tk = tempUnit === "C" ? tempVal + 273.15 : tempVal;
      if (!(tk > 0)) {
        out.classList.add("error");
        out.textContent = "Temperature must exceed absolute zero.";
        return;
      }
      out.classList.remove("error");
      const rtPow = Math.pow(0.082057366 * tk, dn);
      const kOut = dir === "kc_to_kp" ? (kIn * rtPow) : (kIn / rtPow);
      const outLbl = dir === "kc_to_kp" ? "K<sub>p</sub>" : "K<sub>c</sub>";
      const logLbl = dir === "kc_to_kp" ? "K(p)" : "K(c)";

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">' + outLbl + '</div><div class="res-metric-val">' + formatLabNumberHtml(kOut, 4) + '</div><div class="res-metric-sub">T = ' + tk.toFixed(2) + " K, Δn = " + dn + "</div></div>" +
        "</div>";
      if (logIt) logCalculation("K(p) ↔ K(c)", logLbl + " = " + formatLabNumberText(kOut, 4) + " (T=" + tk.toFixed(1) + " K, Δn=" + dn + ")");
    }
    onEl("calcKpConvBtn", "click", function() { runKpKcConversion(true); });

    renderIceTableInputs(["0.50", "0"]);
    solveIceEquilibrium(false);
    runKpKcConversion(false);

    // --- 8B. Green Chemistry Metrics ---
    let grnParsedSpecies = [];
    let grnAuxItems = [
      { name: "Ethanol / Acetic Acid Solvent", role: "Solvent", mass: 25.0 },
      { name: "Deionized Water (Wash)", role: "Water", mass: 20.0 }
    ];
    let grnStepsOpen = false;

    function renderGreenAuxList() {
      const box = document.getElementById("grnAuxList");
      if (!box) return;
      if (!grnAuxItems.length) {
        box.innerHTML = '<div style="font-size:0.76rem;color:var(--text-muted);">No solvents or auxiliaries added.</div>';
        return;
      }
      box.innerHTML = grnAuxItems.map(function(item, idx) {
        return '<div style="display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) 95px auto;gap:6px;align-items:center;">' +
          '<input type="text" class="input-box grn-aux-name" data-idx="' + idx + '" value="' + escapeHtml(item.name) + '" placeholder="Material name">' +
          '<select class="input-box grn-aux-role" data-idx="' + idx + '">' +
            '<option value="Solvent"' + (item.role === "Solvent" ? " selected" : "") + '>Solvent</option>' +
            '<option value="Water"' + (item.role === "Water" ? " selected" : "") + '>Water</option>' +
            '<option value="Catalyst"' + (item.role === "Catalyst" ? " selected" : "") + '>Catalyst / Aux</option>' +
          "</select>" +
          '<input type="number" class="input-box mono grn-aux-mass" data-idx="' + idx + '" value="' + item.mass + '" min="0" step="any" title="Mass (g)">' +
          '<button type="button" class="btn-small grn-aux-del" data-idx="' + idx + '">✕</button>' +
        "</div>";
      }).join("");

      box.querySelectorAll(".grn-aux-name").forEach(function(el) {
        el.addEventListener("input", function() { grnAuxItems[parseInt(el.dataset.idx, 10)].name = el.value; });
      });
      box.querySelectorAll(".grn-aux-role").forEach(function(el) {
        el.addEventListener("change", function() { grnAuxItems[parseInt(el.dataset.idx, 10)].role = el.value; });
      });
      box.querySelectorAll(".grn-aux-mass").forEach(function(el) {
        el.addEventListener("input", function() { grnAuxItems[parseInt(el.dataset.idx, 10)].mass = parseFloat(el.value) || 0; });
      });
      box.querySelectorAll(".grn-aux-del").forEach(function(el) {
        el.addEventListener("click", function() {
          grnAuxItems.splice(parseInt(el.dataset.idx, 10), 1);
          renderGreenAuxList();
          runGreenMetrics(false);
        });
      });
    }

    function parseGreenEquation() {
      const eqIn = document.getElementById("grnEqInput");
      const prodSel = document.getElementById("grnTargetProd");
      const rWrap = document.getElementById("grnReactantInputsWrap");
      if (!eqIn || !prodSel || !rWrap) return;

      const res = balanceChemicalEquation(eqIn.value);
      if (!res.ok) {
        grnParsedSpecies = [];
        prodSel.innerHTML = "";
        rWrap.innerHTML = '<div class="result-banner error">' + res.msg + "</div>";
        return;
      }
      grnParsedSpecies = res.species;

      const prods = grnParsedSpecies.map(function(s, i) { return { s: s, i: i }; }).filter(function(o) { return !o.s.isReactant; });
      prodSel.innerHTML = prods.map(function(o) {
        return '<option value="' + o.i + '">' + o.s.displayFormula + " (coeff " + o.s.coeff + ", MW " + o.s.mw.toFixed(2) + ")</option>";
      }).join("");

      const reacts = grnParsedSpecies.map(function(s, i) { return { s: s, i: i }; }).filter(function(o) { return o.s.isReactant; });
      const rows = reacts.map(function(o, rIdx) {
        const defMass = rIdx === 0 ? "10.00" : "12.00";
        return "<tr>" +
          "<td><strong>" + o.s.coeff + " " + o.s.displayFormula + "</strong></td>" +
          "<td>" + o.s.mw.toFixed(3) + "</td>" +
          '<td><input type="number" class="input-box mono grn-react-mass" data-idx="' + o.i + '" style="width:105px;padding:4px 6px;" value="' + defMass + '" min="0" step="any"></td>' +
        "</tr>";
      }).join("");

      rWrap.innerHTML =
        '<div class="res-note" style="margin-top:0;border-top:none;margin-bottom:6px;">Balanced: <strong class="mono">' + res.text + "</strong></div>" +
        '<table class="stoich-table"><thead><tr><th>Reactant</th><th>MW (g/mol)</th><th>Mass Charged (g)</th></tr></thead><tbody>' + rows + "</tbody></table>";
    }

    function runGreenMetrics(logIt) {
      const out = document.getElementById("greenResultBox");
      const prodSel = document.getElementById("grnTargetProd");
      const mAct = parseFloat(document.getElementById("grnActualMass").value);
      if (!out || !grnParsedSpecies.length) return;

      const prodIdx = prodSel ? parseInt(prodSel.value, 10) : -1;
      const targetProd = grnParsedSpecies[prodIdx];
      if (!targetProd || !(mAct > 0)) {
        out.classList.add("error");
        out.textContent = "Parse a balanced reaction and enter Isolated Product Mass > 0.";
        return;
      }

      const reacts = grnParsedSpecies.map(function(s, i) { return { s: s, i: i }; }).filter(function(o) { return o.s.isReactant; });
      let stoichReactMwSum = 0;
      let totalReactMass = 0;
      let minExtent = Infinity;
      let totalReactCarbonMol = 0;

      reacts.forEach(function(o) {
        stoichReactMwSum += o.s.coeff * o.s.mw;
        const inp = document.querySelector('.grn-react-mass[data-idx="' + o.i + '"]');
        const m = Math.max(0, parseFloat(inp ? inp.value : "0") || 0);
        totalReactMass += m;
        const mol = o.s.mw > 0 ? m / o.s.mw : 0;
        minExtent = Math.min(minExtent, mol / o.s.coeff);
        totalReactCarbonMol += mol * (o.s.counts.C || 0);
      });

      if (!(totalReactMass > 0 && Number.isFinite(minExtent) && minExtent > 0)) {
        out.classList.add("error");
        out.textContent = "Enter positive reactant masses above.";
        return;
      }

      let solventCatMass = 0;
      let waterMass = 0;
      grnAuxItems.forEach(function(it) {
        const m = Math.max(0, Number(it.mass) || 0);
        if (it.role === "Water") waterMass += m;
        else solventCatMass += m;
      });

      const theoYield = minExtent * targetProd.coeff * targetProd.mw;
      const pctYield = (mAct / theoYield) * 100;
      const atomEcon = ((targetProd.coeff * targetProd.mw) / stoichReactMwSum) * 100;
      const rme = (mAct / totalReactMass) * 100;

      const prodCarbons = targetProd.counts.C || 0;
      const prodMol = mAct / targetProd.mw;
      const hasCarbon = totalReactCarbonMol > 0 && prodCarbons > 0;
      const carbonEff = hasCarbon ? ((prodMol * prodCarbons) / totalReactCarbonMol) * 100 : null;

      const simpleEf = Math.max(0, (totalReactMass + solventCatMass - mAct) / mAct);
      const completeEf = Math.max(0, (totalReactMass + solventCatMass + waterMass - mAct) / mAct);
      const pmi = completeEf + 1;

      out.classList.remove("error");
      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Atom Economy</div><div class="res-metric-val">' + formatPctHtml(atomEcon, 1) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">% Yield / RME</div><div class="res-metric-val">' + formatPctHtml(pctYield, 1) + "% / " + formatPctHtml(rme, 1) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">E-Factor (sEF / cEF)</div><div class="res-metric-val">' + simpleEf.toFixed(2) + " / " + completeEf.toFixed(2) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">PMI / Carbon Eff.</div><div class="res-metric-val">' + pmi.toFixed(2) + " / " + (carbonEff !== null ? formatPctHtml(carbonEff, 1) + "%" : "N/A") + "</div></div>" +
        "</div>" +
        '<div style="margin-top:10px;"><button type="button" class="btn-small" id="grnToggleStepsBtn">' + (grnStepsOpen ? "Hide Mass Balance ▴" : "Show Mass Balance ▾") + "</button></div>" +
        '<div class="sf-steps-wrap' + (grnStepsOpen ? " open" : "") + '" id="grnStepsWrap">' +
          '<table class="sf-steps-table"><tbody>' +
            "<tr><td><strong>Theoretical Yield</strong></td><td class='mono'>" + theoYield.toFixed(3) + " g</td></tr>" +
            "<tr><td><strong>Total Reactants Mass</strong></td><td class='mono'>" + totalReactMass.toFixed(2) + " g</td></tr>" +
            "<tr><td><strong>Solvents &amp; Catalysts</strong></td><td class='mono'>" + solventCatMass.toFixed(2) + " g</td></tr>" +
            "<tr><td><strong>Process Water</strong></td><td class='mono'>" + waterMass.toFixed(2) + " g</td></tr>" +
            "<tr><td><strong>Total Waste (Complete)</strong></td><td class='mono'>" + Math.max(0, totalReactMass + solventCatMass + waterMass - mAct).toFixed(2) + " g</td></tr>" +
          "</tbody></table>" +
        "</div>";

      onEl("grnToggleStepsBtn", "click", function() {
        grnStepsOpen = !grnStepsOpen;
        const w = document.getElementById("grnStepsWrap");
        const b = document.getElementById("grnToggleStepsBtn");
        if (w) w.classList.toggle("open", grnStepsOpen);
        if (b) b.textContent = grnStepsOpen ? "Hide Mass Balance ▴" : "Show Mass Balance ▾";
      });

      if (logIt) logCalculation("Green Chemistry", "AE=" + atomEcon.toFixed(1) + "% | Yield=" + pctYield.toFixed(1) + "% | RME=" + rme.toFixed(1) + "% | cEF=" + completeEf.toFixed(2) + " | PMI=" + pmi.toFixed(2));
    }

    onEl("grnParseBtn", "click", function() { parseGreenEquation(); runGreenMetrics(false); });
    onEl("grnEqInput", "keydown", function(e) { if (e.key === "Enter") { e.preventDefault(); parseGreenEquation(); runGreenMetrics(false); } });
    onEl("grnTargetProd", "change", function() { runGreenMetrics(false); });
    onEl("grnAddAuxBtn", "click", function() {
      grnAuxItems.push({ name: "Solvent / Reagent", role: "Solvent", mass: 10.0 });
      renderGreenAuxList();
    });
    onEl("calcGreenBtn", "click", function() { runGreenMetrics(true); });
    document.querySelectorAll(".grn-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("grnEqInput").value = btn.dataset.eq;
        parseGreenEquation();
        runGreenMetrics(true);
      });
    });

    renderGreenAuxList();
    parseGreenEquation();
    runGreenMetrics(false);

    // --- 8C. Colligative Properties ---
    const COL_SOLVENTS = {
      water: { kf: 1.86, kb: 0.512, tf: 0.0, tb: 100.0, mw: 18.015, p0: 23.76 },
      benzene: { kf: 5.12, kb: 2.53, tf: 5.50, tb: 80.10, mw: 78.11, p0: 95.1 },
      cyclohexane: { kf: 20.2, kb: 2.79, tf: 6.55, tb: 80.74, mw: 84.16, p0: 97.6 },
      camphor: { kf: 37.7, kb: 5.61, tf: 178.4, tb: 204.0, mw: 152.23, p0: 0.65 },
      ethanol: { kf: 1.99, kb: 1.22, tf: -114.1, tb: 78.37, mw: 46.07, p0: 59.0 },
      acetic: { kf: 3.90, kb: 3.07, tf: 16.60, tb: 117.9, mw: 60.05, p0: 15.4 }
    };

    function syncColligativeUi() {
      const prop = document.getElementById("colProp").value;
      const solveFor = document.getElementById("colSolveFor").value;
      const solvKey = document.getElementById("colSolvent").value;
      const solv = COL_SOLVENTS[solvKey];

      const isPi = prop === "pi";
      const isDp = prop === "dp";
      document.getElementById("colW1Group").style.display = isPi ? "none" : "flex";
      document.getElementById("colVolGroup").style.display = isPi ? "flex" : "none";
      document.getElementById("colConstGroup").style.display = isPi ? "none" : "flex";
      document.getElementById("colExtraRow").style.display = (isPi || isDp) ? "grid" : "none";
      document.getElementById("colSolventMwGroup").style.display = isDp ? "flex" : "none";
      document.getElementById("colTempGroup").style.display = isPi ? "flex" : "none";

      document.getElementById("colM2Group").style.display = solveFor === "prop" ? "flex" : "none";
      document.getElementById("colMeasGroup").style.display = solveFor === "mw" ? "flex" : "none";

      const constLbl = document.getElementById("colConstLabel");
      const constInp = document.getElementById("colConstVal");
      const measLbl = document.getElementById("colMeasLabel");
      if (prop === "dtf") {
        constLbl.innerHTML = "K<sub>f</sub> (°C·kg/mol)";
        measLbl.innerHTML = "Measured ΔT<sub>f</sub> (°C)";
        if (solv) constInp.value = solv.kf;
      } else if (prop === "dtb") {
        constLbl.innerHTML = "K<sub>b</sub> (°C·kg/mol)";
        measLbl.innerHTML = "Measured ΔT<sub>b</sub> (°C)";
        if (solv) constInp.value = solv.kb;
      } else if (prop === "dp") {
        constLbl.innerHTML = "Pure Solvent P° (mmHg)";
        measLbl.innerHTML = "Measured ΔP (mmHg)";
        if (solv) constInp.value = solv.p0;
      } else {
        measLbl.innerHTML = "Measured π (atm)";
      }
      if (solv) document.getElementById("colSolventMw").value = solv.mw;
    }

    function runColligative(logIt) {
      const prop = document.getElementById("colProp").value;
      const solveFor = document.getElementById("colSolveFor").value;
      const solvKey = document.getElementById("colSolvent").value;
      const solv = COL_SOLVENTS[solvKey];
      const iVal = parseFloat(document.getElementById("colI").value);
      const w2 = parseFloat(document.getElementById("colW2").value);
      const w1 = parseFloat(document.getElementById("colW1").value);
      const volMl = parseFloat(document.getElementById("colVolMl").value);
      const m2In = parseFloat(document.getElementById("colM2").value);
      const meas = parseFloat(document.getElementById("colMeasuredVal").value);
      const kOrP0 = parseFloat(document.getElementById("colConstVal").value);
      const m1 = parseFloat(document.getElementById("colSolventMw").value);
      const tempVal = parseFloat(document.getElementById("colTemp").value);
      const tk = document.getElementById("colTempUnit").value === "C" ? tempVal + 273.15 : tempVal;
      const out = document.getElementById("colligativeResult");

      if (!(iVal > 0 && w2 > 0)) {
        out.classList.add("error");
        out.innerHTML = "van 't Hoff factor i and Solute Mass w<sub>2</sub> must be &gt; 0.";
        return;
      }
      out.classList.remove("error");

      if (prop === "dtf" || prop === "dtb") {
        if (!(w1 > 0 && kOrP0 > 0)) {
          out.classList.add("error");
          out.innerHTML = "Solvent mass w<sub>1</sub> and K<sub>f</sub>/K<sub>b</sub> must be &gt; 0.";
          return;
        }
        const kgSolv = w1 / 1000;
        if (solveFor === "prop") {
          if (!(m2In > 0)) { out.classList.add("error"); out.innerHTML = "Solute MW M<sub>2</sub> must be &gt; 0."; return; }
          const m = (w2 / m2In) / kgSolv;
          const dT = iVal * kOrP0 * m;
          const newT = solv ? (prop === "dtf" ? solv.tf - dT : solv.tb + dT) : null;
          const lbl = prop === "dtf" ? "ΔT<sub>f</sub>" : "ΔT<sub>b</sub>";
          const logLbl = prop === "dtf" ? "ΔT(f)" : "ΔT(b)";
          out.innerHTML =
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">' + lbl + '</div><div class="res-metric-val">' + formatLabNumberHtml(dT, 3) + " °C</div></div>" +
              (newT !== null ? '<div class="res-metric"><div class="res-metric-label">' + (prop === "dtf" ? "New Freezing Pt." : "New Boiling Pt.") + '</div><div class="res-metric-val">' + newT.toFixed(2) + " °C</div></div>" : "") +
              '<div class="res-metric"><div class="res-metric-label">Molality (m)</div><div class="res-metric-val">' + formatLabNumberHtml(m, 4) + " mol/kg</div></div>" +
            "</div>";
          if (logIt) logCalculation("Colligative", logLbl + " = " + dT.toFixed(3) + " °C (m = " + m.toFixed(3) + " m)");
        } else {
          if (!(meas > 0)) { out.classList.add("error"); out.innerHTML = "Measured ΔT must be &gt; 0."; return; }
          const m2 = (iVal * kOrP0 * w2) / (meas * kgSolv);
          const m = meas / (iVal * kOrP0);
          out.innerHTML =
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Solute Molar Mass (M₂)</div><div class="res-metric-val">' + formatLabNumberHtml(m2, 2) + " g/mol</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">Molality (m)</div><div class="res-metric-val">' + formatLabNumberHtml(m, 4) + " mol/kg</div></div>" +
            "</div>";
          if (logIt) logCalculation("Colligative MW", "M₂ = " + m2.toFixed(2) + " g/mol");
        }
      } else if (prop === "pi") {
        if (!(volMl > 0 && tk > 0)) {
          out.classList.add("error");
          out.innerHTML = "Solution volume and absolute temperature must be &gt; 0.";
          return;
        }
        const vL = volMl / 1000;
        const R = 0.082057366;
        if (solveFor === "prop") {
          if (!(m2In > 0)) { out.classList.add("error"); out.innerHTML = "Solute MW M<sub>2</sub> must be &gt; 0."; return; }
          const M = (w2 / m2In) / vL;
          const piAtm = iVal * M * R * tk;
          out.innerHTML =
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Osmotic Pressure (π)</div><div class="res-metric-val">' + formatLabNumberHtml(piAtm, 3) + ' atm</div><div class="res-metric-sub">' + (piAtm * 101.325).toFixed(1) + " kPa • " + (piAtm * 760).toFixed(0) + " mmHg</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">Molarity (M)</div><div class="res-metric-val">' + formatLabNumberHtml(M, 4) + " M</div></div>" +
            "</div>";
          if (logIt) logCalculation("Colligative π", "π = " + piAtm.toFixed(3) + " atm (" + M.toFixed(4) + " M)");
        } else {
          if (!(meas > 0)) { out.classList.add("error"); out.innerHTML = "Measured π must be &gt; 0."; return; }
          const m2 = (iVal * w2 * R * tk) / (meas * vL);
          out.innerHTML =
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Solute Molar Mass (M₂)</div><div class="res-metric-val">' + formatLabNumberHtml(m2, 2) + " g/mol</div></div>" +
            "</div>";
          if (logIt) logCalculation("Colligative MW (π)", "M₂ = " + m2.toFixed(2) + " g/mol");
        }
      } else {
        if (!(w1 > 0 && kOrP0 > 0 && m1 > 0)) {
          out.classList.add("error");
          out.innerHTML = "Solvent mass, P°, and Solvent MW M<sub>1</sub> must be &gt; 0.";
          return;
        }
        const n1 = w1 / m1;
        if (solveFor === "prop") {
          if (!(m2In > 0)) { out.classList.add("error"); out.innerHTML = "Solute MW M<sub>2</sub> must be &gt; 0."; return; }
          const n2 = w2 / m2In;
          const xEff = (iVal * n2) / (iVal * n2 + n1);
          const dP = xEff * kOrP0;
          const pSoln = kOrP0 - dP;
          out.innerHTML =
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Lowering (ΔP)</div><div class="res-metric-val">' + formatLabNumberHtml(dP, 3) + " mmHg</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">Solution P</div><div class="res-metric-val">' + formatLabNumberHtml(pSoln, 3) + " mmHg</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">Eff. Mole Frac.</div><div class="res-metric-val">' + formatLabNumberHtml(xEff, 5) + "</div></div>" +
            "</div>";
          if (logIt) logCalculation("Colligative ΔP", "ΔP = " + dP.toFixed(3) + " mmHg | P(soln) = " + pSoln.toFixed(3) + " mmHg");
        } else {
          if (!(meas > 0 && meas < kOrP0)) { out.classList.add("error"); out.innerHTML = "Measured ΔP must satisfy 0 &lt; ΔP &lt; P°."; return; }
          const frac = meas / kOrP0;
          const n2 = (n1 * frac) / (iVal * (1 - frac));
          const m2 = w2 / n2;
          out.innerHTML =
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Solute Molar Mass (M₂)</div><div class="res-metric-val">' + formatLabNumberHtml(m2, 2) + " g/mol</div></div>" +
            "</div>";
          if (logIt) logCalculation("Colligative MW (ΔP)", "M₂ = " + m2.toFixed(2) + " g/mol");
        }
      }
    }
    
    onEl("colProp", "change", function() { syncColligativeUi(); runColligative(false); });
    onEl("colSolveFor", "change", function() { syncColligativeUi(); runColligative(false); });
    onEl("colSolvent", "change", function() { syncColligativeUi(); runColligative(false); });
    onEl("calcColligativeBtn", "click", function() { runColligative(true); });

    let lastCalcVhf = 1.85;
    function syncVhfUi() {
      const dir = document.getElementById("vhfDir").value;
      document.getElementById("vhfAlphaGroup").style.display = dir === "alpha_to_i" ? "flex" : "none";
      document.getElementById("vhfIGroup").style.display = dir === "i_to_alpha" ? "flex" : "none";
    }

    function runVhf(logIt) {
      const proc = document.getElementById("vhfProcess").value;
      const dir = document.getElementById("vhfDir").value;
      const n = parseFloat(document.getElementById("vhfN").value);
      const out = document.getElementById("vhfResult");
      if (!(n >= 2)) {
        out.classList.add("error");
        out.textContent = "n must be ≥ 2.";
        return;
      }
      out.classList.remove("error");

      if (dir === "alpha_to_i") {
        const alphaPct = parseFloat(document.getElementById("vhfAlpha").value);
        if (isNaN(alphaPct) || alphaPct < 0 || alphaPct > 100) {
          out.classList.add("error");
          out.textContent = "Degree α must be between 0% and 100%.";
          return;
        }
        const alpha = alphaPct / 100;
        const iOut = proc === "dissoc" ? (1 + alpha * (n - 1)) : (1 - alpha * (1 - 1 / n));
        lastCalcVhf = iOut;
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">van \'t Hoff Factor (i)</div><div class="res-metric-val">' + formatLabNumberHtml(iOut, 4) + "</div></div>" +
          "</div>";
        if (logIt) logCalculation("van 't Hoff i", "i = " + iOut.toFixed(4) + " (n=" + n + ", α=" + alphaPct + "%)");
      } else {
        const iIn = parseFloat(document.getElementById("vhfIIn").value);
        if (!(iIn > 0)) { out.classList.add("error"); out.textContent = "Measured i must be > 0."; return; }
        const alpha = proc === "dissoc" ? ((iIn - 1) / (n - 1)) : ((1 - iIn) / (1 - 1 / n));
        if (alpha < -1e-6 || alpha > 1 + 1e-6) {
          out.classList.add("error");
          out.textContent = "Measured i (" + iIn + ") is outside valid physical bounds for n=" + n + " (" + proc + ").";
          return;
        }
        const alphaPct = Math.max(0, Math.min(100, alpha * 100));
        lastCalcVhf = iIn;
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Degree (α)</div><div class="res-metric-val">' + formatPctHtml(alphaPct, 2) + "%</div></div>" +
          "</div>";
        if (logIt) logCalculation("van 't Hoff α", "α = " + alphaPct.toFixed(2) + "% (i=" + iIn + ", n=" + n + ")");
      }
    }

    onEl("vhfDir", "change", function() { syncVhfUi(); runVhf(false); });
    onEl("vhfProcess", "change", function() { runVhf(false); });
    onEl("calcVhfBtn", "click", function() { runVhf(true); });
    onEl("applyVhfBtn", "click", function() {
      runVhf(false);
      document.getElementById("colI").value = lastCalcVhf.toFixed(4);
      runColligative(false);
    });
    document.querySelectorAll(".vhf-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("vhfProcess").value = btn.dataset.mode;
        document.getElementById("vhfDir").value = "alpha_to_i";
        document.getElementById("vhfN").value = btn.dataset.n;
        document.getElementById("vhfAlpha").value = btn.dataset.alpha;
        syncVhfUi();
        runVhf(false);
      });
    });

    syncColligativeUi();
    runColligative(false);
    syncVhfUi();
    runVhf(false);

    // --- 8D. Rate Law & Arrhenius ---
    function syncRateLawFields() {
      const target = document.getElementById("kinSolveFor").value;
      document.getElementById("kinValAt").disabled = target === "at";
      document.getElementById("kinValA0").disabled = target === "a0";
      document.getElementById("kinValK").disabled = target === "k";
      document.getElementById("kinValT").disabled = target === "t";
    }

    function runRateLawSolver(logIt) {
      const order = parseInt(document.getElementById("kinCalcOrder").value, 10);
      const target = document.getElementById("kinSolveFor").value;
      const tUnit = document.getElementById("kinTimeUnit").value;
      let a0 = parseFloat(document.getElementById("kinValA0").value);
      let at = parseFloat(document.getElementById("kinValAt").value);
      let k = parseFloat(document.getElementById("kinValK").value);
      let t = parseFloat(document.getElementById("kinValT").value);
      const out = document.getElementById("rateLawResult");

      if (target === "at") {
        if (!(a0 > 0 && k > 0 && t >= 0)) { out.classList.add("error"); out.innerHTML = "Ensure [A]<sub>0</sub> &gt; 0, k &gt; 0, t ≥ 0."; return; }
        at = order === 0 ? Math.max(0, a0 - k * t) : (order === 1 ? a0 * Math.exp(-k * t) : 1 / (1 / a0 + k * t));
        document.getElementById("kinValAt").value = at.toPrecision(4);
      } else if (target === "a0") {
        if (!(at > 0 && k > 0 && t >= 0)) { out.classList.add("error"); out.innerHTML = "Ensure [A]<sub>t</sub> &gt; 0, k &gt; 0, t ≥ 0."; return; }
        if (order === 2 && (1 / at - k * t) <= 0) { out.classList.add("error"); out.innerHTML = "1/[A]<sub>t</sub> − kt must be &gt; 0 for 2nd order."; return; }
        a0 = order === 0 ? (at + k * t) : (order === 1 ? at * Math.exp(k * t) : 1 / (1 / at - k * t));
        document.getElementById("kinValA0").value = a0.toPrecision(4);
      } else if (target === "k") {
        if (!(a0 > at && at > 0 && t > 0) && !(order === 0 && a0 >= at && at >= 0 && t > 0)) {
          out.classList.add("error"); out.innerHTML = "Ensure [A]<sub>0</sub> &gt; [A]<sub>t</sub> &gt; 0 and t &gt; 0."; return;
        }
        k = order === 0 ? ((a0 - at) / t) : (order === 1 ? (Math.log(a0 / at) / t) : ((1 / at - 1 / a0) / t));
        document.getElementById("kinValK").value = k.toPrecision(4);
      } else if (target === "t") {
        if (!(a0 > at && at > 0 && k > 0) && !(order === 0 && a0 >= at && at >= 0 && k > 0)) {
          out.classList.add("error"); out.innerHTML = "Ensure [A]<sub>0</sub> &gt; [A]<sub>t</sub> &gt; 0 and k &gt; 0."; return;
        }
        t = order === 0 ? ((a0 - at) / k) : (order === 1 ? (Math.log(a0 / at) / k) : ((1 / at - 1 / a0) / k));
        document.getElementById("kinValT").value = t.toPrecision(4);
      }

      const kUnit = order === 0 ? "M·" + tUnit + "⁻¹" : (order === 1 ? tUnit + "⁻¹" : "M⁻¹·" + tUnit + "⁻¹");
      const tHalf = order === 0 ? (a0 / (2 * k)) : (order === 1 ? (Math.LN2 / k) : (1 / (k * a0)));
      const pctRem = (at / a0) * 100;
      const ansMap = {
        at: { lbl: "Final [A]<sub>t</sub>", logLbl: "[A](t) = " + formatLabNumberText(at, 4) + " M", val: formatLabNumberHtml(at, 4) + " M" },
        a0: { lbl: "Initial [A]<sub>0</sub>", logLbl: "[A]₀ = " + formatLabNumberText(a0, 4) + " M", val: formatLabNumberHtml(a0, 4) + " M" },
        k: { lbl: "Rate Constant k", logLbl: "k = " + formatLabNumberText(k, 4) + " " + kUnit, val: formatLabNumberHtml(k, 4) + " " + kUnit },
        t: { lbl: "Elapsed Time t", logLbl: "t = " + formatLabNumberText(t, 3) + " " + tUnit, val: formatLabNumberHtml(t, 3) + " " + tUnit }
      };

      out.classList.remove("error");
      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">' + ansMap[target].lbl + '</div><div class="res-metric-val">' + ansMap[target].val + '</div><div class="res-metric-sub">' + pctRem.toFixed(1) + "% remaining</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Half-Life (t<sub>1/2</sub>)</div><div class="res-metric-val">' + formatLabNumberHtml(tHalf, 3) + " " + tUnit + "</div></div>" +
        "</div>";
      if (logIt) logCalculation("Rate Law (" + order + "°)", ansMap[target].logLbl + " | t₁/₂ = " + formatLabNumberText(tHalf, 3) + " " + tUnit);
    }

    onEl("kinSolveFor", "change", function() { syncRateLawFields(); runRateLawSolver(false); });
    onEl("kinCalcOrder", "change", function() { runRateLawSolver(false); });
    onEl("calcRateLawBtn", "click", function() { runRateLawSolver(true); });

    const defaultKinRuns = [
      { a: 0.10, b: 0.10, r: 2.0e-3 },
      { a: 0.20, b: 0.10, r: 4.0e-3 },
      { a: 0.10, b: 0.20, r: 8.0e-3 }
    ];

    function renderKinRuns(runs) {
      const tb = document.getElementById("kinRunsTbody");
      if (!tb) return;
      tb.innerHTML = runs.map(function(row, idx) {
        return "<tr>" +
          "<td class='mono'>" + (idx + 1) + "</td>" +
          '<td><input type="text" class="kin-r-a" value="' + row.a + '"></td>' +
          '<td><input type="text" class="kin-r-b" value="' + row.b + '"></td>' +
          '<td><input type="text" class="kin-r-rate" value="' + row.r + '"></td>' +
        "</tr>";
      }).join("");
    }
    renderKinRuns(defaultKinRuns);

    onEl("kinAddRunBtn", "click", function() {
      const tb = document.getElementById("kinRunsTbody");
      if (!tb || tb.querySelectorAll("tr").length >= 5) return;
      const rows = Array.from(tb.querySelectorAll("tr")).map(function(tr) {
        return { a: tr.querySelector(".kin-r-a").value, b: tr.querySelector(".kin-r-b").value, r: tr.querySelector(".kin-r-rate").value };
      });
      rows.push({ a: "0.20", b: "0.20", r: "1.6e-2" });
      renderKinRuns(rows);
    });
    onEl("kinRemRunBtn", "click", function() {
      const tb = document.getElementById("kinRunsTbody");
      if (!tb || tb.querySelectorAll("tr").length <= 2) return;
      const rows = Array.from(tb.querySelectorAll("tr")).map(function(tr) {
        return { a: tr.querySelector(".kin-r-a").value, b: tr.querySelector(".kin-r-b").value, r: tr.querySelector(".kin-r-rate").value };
      });
      rows.pop();
      renderKinRuns(rows);
    });
    onEl("kinFitMode", "change", function() {
      const isInit = document.getElementById("kinFitMode").value === "initial";
      document.getElementById("kinInitRatesBox").style.display = isInit ? "block" : "none";
      document.getElementById("kinConcTimeBox").style.display = isInit ? "none" : "block";
    });

    function linearFitR2(xs, ys) {
      const n = xs.length;
      let sx = 0, sy = 0, sxy = 0, sx2 = 0, sy2 = 0;
      for (let i = 0; i < n; i++) {
        sx += xs[i]; sy += ys[i]; sxy += xs[i] * ys[i]; sx2 += xs[i] * xs[i]; sy2 += ys[i] * ys[i];
      }
      const den = n * sx2 - sx * sx;
      if (Math.abs(den) < 1e-14) return { slope: 0, intercept: 0, r2: 0 };
      const slope = (n * sxy - sx * sy) / den;
      const intercept = (sy - slope * sx) / n;
      const rDen = Math.sqrt(Math.max(0, (n * sx2 - sx * sx) * (n * sy2 - sy * sy)));
      const r = rDen > 0 ? (n * sxy - sx * sy) / rDen : 0;
      return { slope: slope, intercept: intercept, r2: r * r };
    }

    function solve3x3(A, b) {
      const M = A.map(function(row, i) { return row.concat([b[i]]); });
      for (let col = 0; col < 3; col++) {
        let piv = col;
        for (let r = col + 1; r < 3; r++) {
          if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
        }
        const tmp = M[col]; M[col] = M[piv]; M[piv] = tmp;
        if (Math.abs(M[col][col]) < 1e-12) return null;
        for (let j = col; j < 4; j++) M[col][j] /= M[col][col];
        for (let r = 0; r < 3; r++) {
          if (r !== col) {
            const f = M[r][col];
            for (let j = col; j < 4; j++) M[r][j] -= f * M[col][j];
          }
        }
      }
      return [M[0][3], M[1][3], M[2][3]];
    }

    function runOrderFit(logIt) {
      const mode = document.getElementById("kinFitMode").value;
      const out = document.getElementById("orderFitResult");
      if (mode === "initial") {
        const rows = Array.from(document.querySelectorAll("#kinRunsTbody tr")).map(function(tr) {
          return {
            a: parseFloat(tr.querySelector(".kin-r-a").value),
            b: parseFloat(tr.querySelector(".kin-r-b").value) || 0,
            r: parseFloat(tr.querySelector(".kin-r-rate").value)
          };
        }).filter(function(row) { return row.a > 0 && row.r > 0; });

        if (rows.length < 2) { out.classList.add("error"); out.textContent = "Enter at least 2 valid runs ([A] > 0 and Rate > 0)."; return; }
        const hasB = rows.every(function(rw) { return rw.b > 0; });
        const bVaries = hasB && rows.some(function(rw) { return Math.abs(rw.b - rows[0].b) > 1e-12; });

        if (!bVaries) {
          const fit = linearFitR2(rows.map(function(rw) { return Math.log(rw.a); }), rows.map(function(rw) { return Math.log(rw.r); }));
          const m = fit.slope;
          const k = Math.exp(fit.intercept);
          out.classList.remove("error");
          out.innerHTML =
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Order in [A] (m)</div><div class="res-metric-val">' + m.toFixed(2) + "</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">Rate Constant (k)</div><div class="res-metric-val">' + formatLabNumberHtml(k, 4) + '</div><div class="res-metric-sub">R² = ' + fit.r2.toFixed(4) + "</div></div>" +
            "</div>";
          if (logIt) logCalculation("Initial Rates", "Rate = " + formatLabNumberText(k, 3) + "[A]" + toSuperscriptStr(Math.abs(m - Math.round(m)) < 0.02 ? String(Math.round(m)) : m.toFixed(2)));
        } else {
          if (rows.length < 3) { out.classList.add("error"); out.textContent = "Need at least 3 runs when varying both [A] and [B]."; return; }
          const X = rows.map(function(rw) { return [1, Math.log(rw.a), Math.log(rw.b)]; });
          const Y = rows.map(function(rw) { return Math.log(rw.r); });
          const XtX = [[0,0,0],[0,0,0],[0,0,0]];
          const XtY = [0,0,0];
          for (let i = 0; i < rows.length; i++) {
            for (let p = 0; p < 3; p++) {
              XtY[p] += X[i][p] * Y[i];
              for (let q = 0; q < 3; q++) XtX[p][q] += X[i][p] * X[i][q];
            }
          }
          const beta = solve3x3(XtX, XtY);
          if (!beta) { out.classList.add("error"); out.textContent = "Runs are collinear—vary [A] and [B] independently."; return; }
          const k = Math.exp(beta[0]);
          const m = beta[1], n = beta[2];
          out.classList.remove("error");
          out.innerHTML =
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Orders (m, n)</div><div class="res-metric-val">' + m.toFixed(2) + " , " + n.toFixed(2) + '</div><div class="res-metric-sub">Overall: ' + (m + n).toFixed(2) + "</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">Rate Constant (k)</div><div class="res-metric-val">' + formatLabNumberHtml(k, 4) + "</div></div>" +
            "</div>";
          if (logIt) {
            const mExp = toSuperscriptStr(Math.abs(m - Math.round(m)) < 0.02 ? String(Math.round(m)) : m.toFixed(2));
            const nExp = toSuperscriptStr(Math.abs(n - Math.round(n)) < 0.02 ? String(Math.round(n)) : n.toFixed(2));
            logCalculation("Initial Rates", "Rate = " + formatLabNumberText(k, 3) + "[A]" + mExp + "[B]" + nExp);
          }
        }
      } else {
        const lines = (document.getElementById("kinCtData").value || "").trim().split(/\n+/);
        const pts = [];
        lines.forEach(function(ln) {
          const parts = ln.trim().split(/[\s,;]+/);
          if (parts.length >= 2) {
            const tv = parseFloat(parts[0]), av = parseFloat(parts[1]);
            if (Number.isFinite(tv) && av > 0) pts.push({ t: tv, a: av });
          }
        });
        if (pts.length < 3) { out.classList.add("error"); out.textContent = "Enter at least 3 valid 't, [A]' lines ([A] > 0)."; return; }
        const ts = pts.map(function(p) { return p.t; });
        const f0 = linearFitR2(ts, pts.map(function(p) { return p.a; }));
        const f1 = linearFitR2(ts, pts.map(function(p) { return Math.log(p.a); }));
        const f2 = linearFitR2(ts, pts.map(function(p) { return 1 / p.a; }));
        const candidates = [
          { ord: "0th", r2: f0.r2, k: -f0.slope },
          { ord: "1st", r2: f1.r2, k: -f1.slope },
          { ord: "2nd", r2: f2.r2, k: f2.slope }
        ].sort(function(x, y) { return y.r2 - x.r2; });

        out.classList.remove("error");
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Best Fit Order</div><div class="res-metric-val">' + candidates[0].ord + ' Order</div><div class="res-metric-sub">R² = ' + candidates[0].r2.toFixed(5) + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Est. Rate Constant (k)</div><div class="res-metric-val">' + formatLabNumberHtml(candidates[0].k, 4) + "</div></div>" +
          "</div>" +
          '<div class="res-note">R² check: 0th = ' + f0.r2.toFixed(4) + " | 1st = " + f1.r2.toFixed(4) + " | 2nd = " + f2.r2.toFixed(4) + "</div>";
        if (logIt) logCalculation("Order Fit", "Best = " + candidates[0].ord + " (R²=" + candidates[0].r2.toFixed(4) + ", k=" + formatLabNumberText(candidates[0].k, 3) + ")");
      }
    }
    onEl("calcOrderFitBtn", "click", function() { runOrderFit(true); });

    function syncArrheniusUi() {
      const sf = document.getElementById("arrSolveFor").value;
      const isA = sf === "k_from_A";
      document.getElementById("arrK2Group").style.display = isA ? "none" : "flex";
      document.getElementById("arrT2Group").style.display = isA ? "none" : "flex";
      document.getElementById("arrAGroup").style.display = isA ? "flex" : "none";
      document.getElementById("arrK1").disabled = isA || sf === "k1";
      document.getElementById("arrK2").disabled = sf === "k2";
      document.getElementById("arrT2").disabled = sf === "t2";
      document.getElementById("arrEa").disabled = sf === "ea";
    }

    function runArrhenius(logIt) {
      const sf = document.getElementById("arrSolveFor").value;
      const unit = document.getElementById("arrTempUnit").value;
      const R = 8.314462618;
      let k1 = parseFloat(document.getElementById("arrK1").value);
      let k2 = parseFloat(document.getElementById("arrK2").value);
      const t1Raw = parseFloat(document.getElementById("arrT1").value);
      const t2Raw = parseFloat(document.getElementById("arrT2").value);
      let eaKj = parseFloat(document.getElementById("arrEa").value);
      const A = parseFloat(document.getElementById("arrA").value);
      const out = document.getElementById("arrheniusResult");

      const T1 = unit === "C" ? t1Raw + 273.15 : t1Raw;
      const T2 = unit === "C" ? t2Raw + 273.15 : t2Raw;
      if (!(T1 > 0) || (sf !== "k_from_A" && sf !== "t2" && !(T2 > 0))) {
        out.classList.add("error");
        out.textContent = "Temperatures must exceed absolute zero.";
        return;
      }
      out.classList.remove("error");

      if (sf === "ea") {
        if (!(k1 > 0 && k2 > 0) || Math.abs(T1 - T2) < 1e-9) { out.classList.add("error"); out.innerHTML = "Enter positive k<sub>1</sub>, k<sub>2</sub> and T<sub>1</sub> ≠ T<sub>2</sub>."; return; }
        const eaJ = (R * Math.log(k2 / k1)) / (1 / T1 - 1 / T2);
        eaKj = eaJ / 1000;
        document.getElementById("arrEa").value = eaKj.toFixed(2);
        const preA = k1 * Math.exp(eaJ / (R * T1));
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Activation Energy (E<sub>a</sub>)</div><div class="res-metric-val">' + formatLabNumberHtml(eaKj, 2) + " kJ/mol</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Pre-exp. Factor (A)</div><div class="res-metric-val">' + formatLabNumberHtml(preA, 3) + "</div></div>" +
          "</div>";
        if (logIt) logCalculation("Arrhenius", "Eₐ = " + eaKj.toFixed(2) + " kJ/mol");
      } else if (sf === "k2") {
        if (!(k1 > 0) || isNaN(eaKj)) { out.classList.add("error"); out.innerHTML = "Enter positive k<sub>1</sub> and E<sub>a</sub>."; return; }
        k2 = k1 * Math.exp(((eaKj * 1000) / R) * (1 / T1 - 1 / T2));
        document.getElementById("arrK2").value = k2.toPrecision(4);
        out.innerHTML =
          '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Rate Constant k<sub>2</sub></div><div class="res-metric-val">' + formatLabNumberHtml(k2, 4) + "</div></div></div>";
        if (logIt) logCalculation("Arrhenius", "k₂ = " + formatLabNumberText(k2, 4) + " at " + T2.toFixed(1) + " K");
      } else if (sf === "t2") {
        if (!(k1 > 0 && k2 > 0 && eaKj > 0)) { out.classList.add("error"); out.innerHTML = "Enter positive k<sub>1</sub>, k<sub>2</sub>, and E<sub>a</sub>."; return; }
        const invT2 = 1 / T1 - (R / (eaKj * 1000)) * Math.log(k2 / k1);
        if (invT2 <= 0) { out.classList.add("error"); out.textContent = "Resulting temperature is physically invalid."; return; }
        const t2K = 1 / invT2;
        const t2Disp = unit === "C" ? (t2K - 273.15) : t2K;
        document.getElementById("arrT2").value = t2Disp.toFixed(2);
        out.innerHTML =
          '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Temperature T<sub>2</sub></div><div class="res-metric-val">' + t2Disp.toFixed(2) + " " + (unit === "C" ? "°C" : "K") + '</div><div class="res-metric-sub">' + t2K.toFixed(2) + " K</div></div></div>";
        if (logIt) logCalculation("Arrhenius", "T₂ = " + t2Disp.toFixed(2) + " " + unit);
      } else {
        if (!(A > 0) || isNaN(eaKj)) { out.classList.add("error"); out.innerHTML = "Enter positive A and E<sub>a</sub>."; return; }
        const kOut = A * Math.exp(-(eaKj * 1000) / (R * T1));
        out.innerHTML =
          '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Rate Constant k(T)</div><div class="res-metric-val">' + formatLabNumberHtml(kOut, 4) + "</div></div></div>";
        if (logIt) logCalculation("Arrhenius", "k = " + formatLabNumberText(kOut, 4) + " at " + T1.toFixed(1) + " K");
      }
    }

    onEl("arrSolveFor", "change", function() { syncArrheniusUi(); runArrhenius(false); });
    onEl("calcArrheniusBtn", "click", function() { runArrhenius(true); });

    syncRateLawFields();
    runRateLawSolver(false);
    runOrderFit(false);
    syncArrheniusUi();
    runArrhenius(false);

    // --- 8E. Ksp & Solubility ---
    const KSP_SALTS = {
      agcl: { x: 1, y: 1, ksp: "1.77e-10", mw: 143.32 },
      caf2: { x: 1, y: 2, ksp: "3.45e-11", mw: 78.07 },
      pbi2: { x: 1, y: 2, ksp: "9.8e-9", mw: 461.01 },
      ag2cro4: { x: 2, y: 1, ksp: "1.12e-12", mw: 331.73 },
      feoh3: { x: 1, y: 3, ksp: "2.79e-39", mw: 106.87 },
      baso4: { x: 1, y: 1, ksp: "1.08e-10", mw: 233.39 },
      caco3: { x: 1, y: 1, ksp: "3.36e-9", mw: 100.09 },
      ca3po4: { x: 3, y: 2, ksp: "2.07e-33", mw: 310.18 }
    };

    function syncKspUi() {
      const mode = document.getElementById("kspMode").value;
      document.getElementById("kspValGroup").style.display = mode === "s_to_ksp" ? "none" : "flex";
      document.getElementById("kspSolInGroup").style.display = mode === "s_to_ksp" ? "flex" : "none";
      document.getElementById("kspCommonGroup").style.display = mode === "common_ion" ? "grid" : "none";
    }

    onEl("kspPreset", "change", function() {
      const s = KSP_SALTS[document.getElementById("kspPreset").value];
      if (s) {
        document.getElementById("kspX").value = s.x;
        document.getElementById("kspY").value = s.y;
        document.getElementById("kspVal").value = s.ksp;
        document.getElementById("kspMw").value = s.mw;
        const sPure = Math.pow(parseFloat(s.ksp) / (Math.pow(s.x, s.x) * Math.pow(s.y, s.y)), 1 / (s.x + s.y));
        const solUnit = document.getElementById("kspSolUnit").value;
        document.getElementById("kspSolIn").value = (solUnit === "gL" ? sPure * s.mw : sPure).toExponential(2);
        runKsp(false);
      }
    });
    onEl("kspMode", "change", function() { syncKspUi(); runKsp(false); });

    function runKsp(logIt) {
      const mode = document.getElementById("kspMode").value;
      const x = parseInt(document.getElementById("kspX").value, 10);
      const y = parseInt(document.getElementById("kspY").value, 10);
      const mw = parseFloat(document.getElementById("kspMw").value);
      const out = document.getElementById("kspResultBox");
      if (!(x >= 1 && y >= 1 && mw > 0)) {
        out.classList.add("error");
        out.textContent = "Ensure x ≥ 1, y ≥ 1, and Salt MW > 0.";
        return;
      }
      out.classList.remove("error");

      if (mode === "s_to_ksp") {
        const sRaw = parseFloat(document.getElementById("kspSolIn").value);
        const sUnit = document.getElementById("kspSolUnit").value;
        if (!(sRaw > 0)) { out.classList.add("error"); out.textContent = "Solubility s must be > 0."; return; }
        const sMol = sUnit === "gL" ? (sRaw / mw) : sRaw;
        const ksp = Math.pow(x * sMol, x) * Math.pow(y * sMol, y);
        document.getElementById("kspVal").value = ksp.toExponential(2);
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">K<sub>sp</sub></div><div class="res-metric-val">' + formatLabNumberHtml(ksp, 3) + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Molar / Mass Sol.</div><div class="res-metric-val">' + formatLabNumberHtml(sMol, 3) + ' M</div><div class="res-metric-sub">' + formatLabNumberHtml(sMol * mw, 3) + " g/L</div></div>" +
          "</div>";
        if (logIt) logCalculation("Kₛₚ Solver", "Kₛₚ = " + formatLabNumberText(ksp, 2) + " (s = " + formatLabNumberText(sMol, 2) + " M)");
        return;
      }

      const ksp = parseFloat(document.getElementById("kspVal").value);
      if (!(ksp > 0)) { out.classList.add("error"); out.innerHTML = "K<sub>sp</sub> must be &gt; 0."; return; }
      const sPure = Math.pow(ksp / (Math.pow(x, x) * Math.pow(y, y)), 1 / (x + y));

      if (mode === "ksp_to_s") {
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Molar Solubility (s)</div><div class="res-metric-val">' + formatLabNumberHtml(sPure, 3) + " M</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Mass Solubility</div><div class="res-metric-val">' + formatLabNumberHtml(sPure * mw, 3) + ' g/L</div><div class="res-metric-sub">' + formatLabNumberHtml(sPure * mw * 1000, 2) + " mg/L</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Eq. [M] / [A]</div><div class="res-metric-val" style="font-size:0.8rem;">' + formatLabNumberHtml(x * sPure, 2) + " / " + formatLabNumberHtml(y * sPure, 2) + " M</div></div>" +
          "</div>";
        if (logIt) logCalculation("Kₛₚ → Solubility", "s = " + formatLabNumberText(sPure, 2) + " M (" + formatLabNumberText(sPure * mw, 2) + " g/L)");
      } else {
        const cm = Math.max(0, parseFloat(document.getElementById("kspCm").value) || 0);
        const ca = Math.max(0, parseFloat(document.getElementById("kspCa").value) || 0);
        if (Math.pow(cm, x) * Math.pow(ca, y) >= ksp) {
          out.innerHTML =
            '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Common-Ion Solubility</div><div class="res-metric-val">0 M (Already Saturated)</div></div></div>';
          return;
        }
        const logK = Math.log(ksp);
        let lo = 0, hi = sPure;
        for (let iter = 0; iter < 90; iter++) {
          const mid = 0.5 * (lo + hi);
          const lq = x * Math.log(x * mid + cm) + y * Math.log(y * mid + ca);
          if (lq < logK) lo = mid; else hi = mid;
        }
        const sCommon = 0.5 * (lo + hi);
        const reductionPct = (1 - sCommon / sPure) * 100;
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Common-Ion Sol. (s)</div><div class="res-metric-val">' + formatLabNumberHtml(sCommon, 3) + ' M</div><div class="res-metric-sub">' + formatLabNumberHtml(sCommon * mw, 3) + " g/L</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Pure Water Sol.</div><div class="res-metric-val">' + formatLabNumberHtml(sPure, 3) + ' M</div><div class="res-metric-sub">Reduced by ' + reductionPct.toFixed(2) + "%</div></div>" +
          "</div>";
        if (logIt) logCalculation("Kₛₚ Common-Ion", "s = " + formatLabNumberText(sCommon, 2) + " M (vs pure " + formatLabNumberText(sPure, 2) + " M)");
      }
    }
    onEl("calcKspBtn", "click", function() { runKsp(true); });

    function runQsp(logIt) {
      const cm = parseFloat(document.getElementById("qspCm").value);
      const v1 = parseFloat(document.getElementById("qspV1").value);
      const ca = parseFloat(document.getElementById("qspCa").value);
      const v2 = parseFloat(document.getElementById("qspV2").value);
      const x = parseInt(document.getElementById("qspX").value, 10);
      const y = parseInt(document.getElementById("qspY").value, 10);
      const ksp = parseFloat(document.getElementById("qspKsp").value);
      const out = document.getElementById("qspResultBox");
      if (!(cm >= 0 && ca >= 0 && v1 > 0 && v2 > 0 && x >= 1 && y >= 1 && ksp > 0)) {
        out.classList.add("error");
        out.innerHTML = "Ensure positive volumes, coefficients, K<sub>sp</sub>, and non-negative concentrations.";
        return;
      }
      out.classList.remove("error");
      const vTot = v1 + v2;
      const cmMix = (cm * v1) / vTot;
      const caMix = (ca * v2) / vTot;
      const qsp = Math.pow(cmMix, x) * Math.pow(caMix, y);
      const ratio = qsp / ksp;

      const statusBadge = qsp > ksp * 1.0001
        ? '<span class="stoich-badge limit">Precipitate Forms (Q &gt; K<sub>sp</sub>)</span>'
        : (qsp < ksp * 0.9999
          ? '<span class="stoich-badge excess">No Precipitate (Q &lt; K<sub>sp</sub>)</span>'
          : '<span class="stoich-badge excess">At Saturation (Q = K<sub>sp</sub>)</span>');

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Reaction Quotient (Q)</div><div class="res-metric-val">' + formatLabNumberHtml(qsp, 3) + '</div><div class="res-metric-sub">Q / K<sub>sp</sub> = ' + formatLabNumberHtml(ratio, 2) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Mixed [M] / [A]</div><div class="res-metric-val" style="font-size:0.8rem;">' + formatLabNumberHtml(cmMix, 2) + " / " + formatLabNumberHtml(caMix, 2) + " M</div></div>" +
        "</div>" +
        '<div class="res-note">' + statusBadge + "</div>";
      if (logIt) logCalculation("Precipitation Check", "Q = " + formatLabNumberText(qsp, 2) + (qsp > ksp ? " > Kₛₚ (Precipitates)" : " ≤ Kₛₚ (Clear)"));
    }
    
    onEl("calcQspBtn", "click", function() { runQsp(true); });
    onEl("syncQspBtn", "click", function() {
      document.getElementById("qspX").value = document.getElementById("kspX").value;
      document.getElementById("qspY").value = document.getElementById("kspY").value;
      document.getElementById("qspKsp").value = document.getElementById("kspVal").value;
      runQsp(false);
    });

    syncKspUi();
    runKsp(false);
    runQsp(false);

    // --- 8F. Polarimetry ---
    function runPolarimetry(logIt) {
      const aObs = parseFloat(document.getElementById("polAlphaObs").value);
      const aMax = parseFloat(document.getElementById("polAlphaMax").value);
      const mRaw = parseFloat(document.getElementById("polMass").value);
      const mUnit = document.getElementById("polMassUnit").value;
      const volMl = parseFloat(document.getElementById("polVol").value);
      const lRaw = parseFloat(document.getElementById("polPathLen").value);
      const lUnit = document.getElementById("polPathUnit").value;
      const out = document.getElementById("polResultBox");

      if (isNaN(aObs) || !(mRaw > 0 && volMl > 0 && lRaw > 0)) {
        out.classList.add("error");
        out.innerHTML = "Enter valid α<sub>obs</sub> and positive mass, volume, and path length.";
        return;
      }
      out.classList.remove("error");

      const massG = mUnit === "mg" ? mRaw / 1000 : mRaw;
      const concGml = massG / volMl;
      const pathDm = lUnit === "cm" ? lRaw / 10 : lRaw;
      const specRot = aObs / (concGml * pathDm);

      let eeHtml = "";
      let eeLog = "";
      if (!isNaN(aMax) && Math.abs(aMax) > 1e-9) {
        const rawEe = (specRot / aMax) * 100;
        const absEe = Math.min(100, Math.abs(rawEe));
        const major = 50 + absEe / 2;
        const minor = 100 - major;
        const signMatch = (specRot * aMax >= 0) ? "Same sign as pure ref." : "Opposite enantiomer to ref.";
        const warn = Math.abs(rawEe) > 100.5 ? " (Exceeds 100% — check inputs)" : "";
        eeHtml =
          '<div class="res-metric"><div class="res-metric-label">% ee</div><div class="res-metric-val">' + formatPctHtml(absEe, 1) + '%</div><div class="res-metric-sub">' + signMatch + warn + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Major : Minor</div><div class="res-metric-val" style="font-size:0.84rem;">' + major.toFixed(1) + "% : " + minor.toFixed(1) + "%</div></div>";
        eeLog = " | %ee = " + absEe.toFixed(1) + "%";
      }

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Specific Rotation [α]</div><div class="res-metric-val">' + (specRot >= 0 ? "+" : "") + specRot.toFixed(2) + '°</div><div class="res-metric-sub">c = ' + concGml.toFixed(4) + " g/mL, l = " + pathDm.toFixed(2) + " dm</div></div>" +
          eeHtml +
        "</div>";
      if (logIt) logCalculation("Polarimetry", "[α] = " + specRot.toFixed(2) + "°" + eeLog);
    }

    onEl("calcPolBtn", "click", function() { runPolarimetry(true); });
    document.querySelectorAll(".pol-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("polAlphaObs").value = btn.dataset.aobs;
        document.getElementById("polMass").value = btn.dataset.m;
        document.getElementById("polMassUnit").value = "g";
        document.getElementById("polVol").value = btn.dataset.v;
        document.getElementById("polPathLen").value = btn.dataset.l;
        document.getElementById("polPathUnit").value = "dm";
        document.getElementById("polAlphaMax").value = btn.dataset.amax;
        runPolarimetry(true);
      });
    });

    function runEeConv(logIt) {
      const mode = document.getElementById("eeConvMode").value;
      const val = parseFloat(document.getElementById("eeInputVal").value);
      const out = document.getElementById("eeResultBox");
      if (isNaN(val)) { out.classList.add("error"); out.textContent = "Enter a valid percentage."; return; }

      let ee = 0, major = 50, minor = 50;
      if (mode === "ee_to_er") {
        if (val < 0 || val > 100) { out.classList.add("error"); out.textContent = "% ee must be between 0 and 100."; return; }
        ee = val; major = 50 + ee / 2; minor = 100 - major;
      } else {
        if (val < 50 || val > 100) { out.classList.add("error"); out.textContent = "% Major must be between 50 and 100."; return; }
        major = val; minor = 100 - major; ee = major - minor;
      }
      out.classList.remove("error");
      const erText = minor > 0.01 ? ((major / minor).toFixed(2) + " : 1") : "100 : 0 (Pure)";
      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">% ee</div><div class="res-metric-val">' + ee.toFixed(1) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Major : Minor</div><div class="res-metric-val" style="font-size:0.86rem;">' + major.toFixed(1) + "% : " + minor.toFixed(1) + '%</div><div class="res-metric-sub">er ≈ ' + erText + "</div></div>" +
        "</div>";
      if (logIt) logCalculation("Polarimetry ee", ee.toFixed(1) + "% ee (" + major.toFixed(1) + ":" + minor.toFixed(1) + ")");
    }

    onEl("eeConvMode", "change", function() {
      const lbl = document.getElementById("eeInputLabel");
      const isEe = document.getElementById("eeConvMode").value === "ee_to_er";
      if (lbl) lbl.textContent = isEe ? "Enantiomeric Excess (% ee)" : "Major Enantiomer (%)";
      document.getElementById("eeInputVal").value = isEe ? "80.0" : "90.0";
      runEeConv(false);
    });
    onEl("calcEeBtn", "click", function() { runEeConv(true); });
    runPolarimetry(false);
    runEeConv(false);

    // Live-recalculate ICE, Green, Colligative, Rate Law/Arrhenius, Ksp/Qsp, Polarimetry on input/change
    function bindLiveDomain(elId, excludeIds, fn) {
      const el = document.getElementById(elId);
      if (!el) return;
      const h = function(e) {
        if (excludeIds && excludeIds.indexOf(e.target.id) !== -1) return;
        fn(e);
      };
      el.addEventListener("input", h);
      el.addEventListener("change", h);
    }
    bindLiveDomain("other-domain-ice", ["iceEqInput"], function(e) {
      if (e.target.closest("#kpConvDir, #kpConvVal, #kpConvDn, #kpConvTemp, #kpConvTempUnit")) runKpKcConversion(false);
      else solveIceEquilibrium(false);
    });
    bindLiveDomain("other-domain-green", ["grnEqInput"], function() { runGreenMetrics(false); });
    bindLiveDomain("other-domain-colligative", null, function(e) {
      if (e.target.closest("#vhfProcess, #vhfDir, #vhfN, #vhfAlpha, #vhfIIn")) runVhf(false);
      else runColligative(false);
    });
    bindLiveDomain("other-domain-kinetics", null, function(e) {
      if (e.target.closest("#arrSolveFor, #arrTempUnit, #arrK1, #arrK2, #arrT1, #arrT2, #arrEa, #arrA")) runArrhenius(false);
      else if (e.target.closest("#kinFitMode, #kinCtData") || e.target.closest("#kinRunsTbody")) runOrderFit(false);
      else runRateLawSolver(false);
    });
    bindLiveDomain("other-domain-ksp", null, function(e) {
      if (e.target.closest("#qspCm, #qspV1, #qspCa, #qspV2, #qspX, #qspY, #qspKsp")) runQsp(false);
      else runKsp(false);
    });
    bindLiveDomain("other-domain-polarimetry", null, function(e) {
      if (e.target.closest("#eeConvMode, #eeInputVal")) runEeConv(false);
      else runPolarimetry(false);
    });

    const PCHEM_C = {
      R: 8.314462618,
      R_L_atm: 0.08205736608,
      R_L_bar: 0.08314462618,
      h: 6.62607015e-34,
      c: 2.99792458e8,
      kB: 1.380649e-23,
      NA: 6.02214076e23,
      F: 96485.33212,
      e: 1.602176634e-19,
      me: 9.1093837015e-31,
      mp: 1.67262192369e-27,
      u: 1.6605390666e-27,
      g: 9.80665,
      R_inf: 10973731.56816,
      sigmaSB: 5.670374419e-8,
      bWien: 2.897771955e-3
    };

    const PCHEM_GASES = {
      N2:  { M: 28.014, Tc: 126.20, Pc: 33.98,  w: 0.037,  a: 1.370,  b: 0.0387, d: 0.374 },
      CO2: { M: 44.009, Tc: 304.13, Pc: 73.77,  w: 0.224,  a: 3.658,  b: 0.0429, d: 0.330 },
      CH4: { M: 16.043, Tc: 190.56, Pc: 45.99,  w: 0.011,  a: 2.303,  b: 0.0431, d: 0.380 },
      H2O: { M: 18.015, Tc: 647.10, Pc: 220.64, w: 0.344,  a: 5.537,  b: 0.0305, d: 0.265 },
      NH3: { M: 17.031, Tc: 405.40, Pc: 113.33, w: 0.256,  a: 4.225,  b: 0.0371, d: 0.290 },
      O2:  { M: 31.999, Tc: 154.58, Pc: 50.43,  w: 0.022,  a: 1.382,  b: 0.0319, d: 0.346 },
      He:  { M: 4.0026, Tc: 5.195,  Pc: 2.275,  w: -0.390, a: 0.0346, b: 0.0238, d: 0.260 }
    };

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

    // Exact Cardano / Trigonometric solver for Z³ + c2·Z² + c1·Z + c0 = 0
    function solveCubicReal(c2, c1, c0) {
      const p = c1 - (c2 * c2) / 3;
      const q = (2 * c2 * c2 * c2) / 27 - (c2 * c1) / 3 + c0;
      const disc = (q * q) / 4 + (p * p * p) / 27;
      let roots = [];
      if (disc > 1e-15) {
        const sd = Math.sqrt(disc);
        roots = [Math.cbrt(-q / 2 + sd) + Math.cbrt(-q / 2 - sd) - c2 / 3];
      } else if (Math.abs(disc) <= 1e-15) {
        const u = Math.cbrt(-q / 2);
        roots = [2 * u - c2 / 3, -u - c2 / 3];
      } else {
        const r = Math.sqrt(-(p * p * p) / 27);
        const phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r))));
        const m = 2 * Math.cbrt(r);
        roots = [
          m * Math.cos(phi / 3) - c2 / 3,
          m * Math.cos((phi + 2 * Math.PI) / 3) - c2 / 3,
          m * Math.cos((phi + 4 * Math.PI) / 3) - c2 / 3
        ];
      }
      // Newton-Raphson polish
      return roots.map(function(z) {
        let x = z;
        for (let k = 0; k < 6; k++) {
          const fx = ((x + c2) * x + c1) * x + c0;
          const dfx = (3 * x + 2 * c2) * x + c1;
          if (Math.abs(dfx) < 1e-14) break;
          x -= fx / dfx;
        }
        return x;
      }).sort(function(a, b) { return a - b; });
    }

    function pchemPressureToAtm(v, u) {
      if (u === "bar") return v / 1.01325;
      if (u === "kPa") return v / 101.325;
      if (u === "mmHg") return v / 760.0;
      return v;
    }
    function pchemAtmToPressure(atm, u) {
      if (u === "bar") return atm * 1.01325;
      if (u === "kPa") return atm * 101.325;
      if (u === "mmHg") return atm * 760.0;
      return atm;
    }
    function pchemVolToL(v, u) {
      if (u === "mL") return v * 1e-3;
      if (u === "m3") return v * 1e3;
      return v;
    }
    function pchemLToVol(L, u) {
      if (u === "mL") return L * 1e3;
      if (u === "m3") return L * 1e-3;
      return L;
    }

    // --- Card 1: Gases & Kinetic Theory ---
    function syncPchemGasUi() {
      const m = document.getElementById("pchemGasMode").value;
      document.getElementById("pchemGasIdealBox").style.display = m === "ideal_mix" ? "block" : "none";
      document.getElementById("pchemGasEosBox").style.display = m === "cubic_eos" ? "block" : "none";
      document.getElementById("pchemGasRedBox").style.display = m === "reduced" ? "block" : "none";
      document.getElementById("pchemGasKmtBox").style.display = m === "kmt" ? "block" : "none";

      const isSub = document.getElementById("pchemIdealSub").value;
      document.getElementById("pchemIdealPvBox").style.display = isSub === "ideal" ? "block" : "none";
      document.getElementById("pchemDaltonBox").style.display = isSub === "dalton" ? "block" : "none";
      document.getElementById("pchemBaroBox").style.display = isSub === "baro" ? "block" : "none";

      const sol = document.getElementById("pchemIdSolve").value;
      document.getElementById("pchemIdP").disabled = sol === "P";
      document.getElementById("pchemIdV").disabled = sol === "V";
      document.getElementById("pchemIdN").disabled = sol === "n";
      document.getElementById("pchemIdT").disabled = sol === "T";

      const eosSol = document.getElementById("pchemEosSolve").value;
      document.getElementById("pchemEosPGroup").style.display = eosSol === "V" ? "flex" : "none";
      document.getElementById("pchemEosVGroup").style.display = eosSol === "P" ? "flex" : "none";
    }

    function runPchemGas(logIt) {
      const mode = document.getElementById("pchemGasMode").value;
      const out = document.getElementById("pchemGasResult");
      if (!out) return;
      out.classList.remove("error");

      if (mode === "ideal_mix") {
        const sub = document.getElementById("pchemIdealSub").value;
        if (sub === "ideal") {
          const target = document.getElementById("pchemIdSolve").value;
          const pU = document.getElementById("pchemIdPUnit").value;
          const vU = document.getElementById("pchemIdVUnit").value;
          const tU = document.getElementById("pchemIdTUnit").value;
          let P = pchemPressureToAtm(parseFloat(document.getElementById("pchemIdP").value), pU);
          let V = pchemVolToL(parseFloat(document.getElementById("pchemIdV").value), vU);
          let n = parseFloat(document.getElementById("pchemIdN").value);
          const rawT = parseFloat(document.getElementById("pchemIdT").value);
          let T = tU === "C" ? rawT + 273.15 : rawT;
          let label = "", valHtml = "", logStr = "";

          if (target === "P") {
            if (!(V > 0 && n > 0 && T > 0)) { out.classList.add("error"); out.innerHTML = "Ensure V, n, and T(K) &gt; 0."; return; }
            P = (n * PCHEM_C.R_L_atm * T) / V;
            const pDisp = pchemAtmToPressure(P, pU);
            document.getElementById("pchemIdP").value = pDisp.toPrecision(4);
            label = "Pressure (P)"; valHtml = formatLabNumberHtml(pDisp, 4) + " " + pU; logStr = "P = " + pDisp.toPrecision(4) + " " + pU;
          } else if (target === "V") {
            if (!(P > 0 && n > 0 && T > 0)) { out.classList.add("error"); out.innerHTML = "Ensure P, n, and T(K) &gt; 0."; return; }
            V = (n * PCHEM_C.R_L_atm * T) / P;
            const vDisp = pchemLToVol(V, vU);
            document.getElementById("pchemIdV").value = vDisp.toPrecision(4);
            label = "Volume (V)"; valHtml = formatLabNumberHtml(vDisp, 4) + " " + vU; logStr = "V = " + vDisp.toPrecision(4) + " " + vU;
          } else if (target === "n") {
            if (!(P > 0 && V > 0 && T > 0)) { out.classList.add("error"); out.innerHTML = "Ensure P, V, and T(K) &gt; 0."; return; }
            n = (P * V) / (PCHEM_C.R_L_atm * T);
            document.getElementById("pchemIdN").value = n.toPrecision(4);
            label = "Moles (n)"; valHtml = formatLabNumberHtml(n, 4) + " mol"; logStr = "n = " + n.toPrecision(4) + " mol";
          } else {
            if (!(P > 0 && V > 0 && n > 0)) { out.classList.add("error"); out.innerHTML = "Ensure P, V, and n &gt; 0."; return; }
            T = (P * V) / (n * PCHEM_C.R_L_atm);
            const tDisp = tU === "C" ? T - 273.15 : T;
            document.getElementById("pchemIdT").value = tDisp.toFixed(2);
            label = "Temperature (T)"; valHtml = formatLabNumberHtml(tDisp, 2) + " " + (tU === "C" ? "°C" : "K"); logStr = "T = " + tDisp.toFixed(2) + " " + tU;
          }
          const Vm = V / n;
          out.innerHTML = '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">' + label + '</div><div class="res-metric-val">' + valHtml + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Molar Vol. V<sub>m</sub></div><div class="res-metric-val">' + formatLabNumberHtml(Vm, 3) + " L/mol</div></div>" +
          "</div>";
          if (logIt) logCalculation("Ideal Gas", logStr + " | V(m) = " + Vm.toFixed(3) + " L/mol");
        } else if (sub === "dalton") {
          const nA = parseFloat(document.getElementById("pchemDalNa").value), mA = parseFloat(document.getElementById("pchemDalMa").value);
          const nB = parseFloat(document.getElementById("pchemDalNb").value), mB = parseFloat(document.getElementById("pchemDalMb").value);
          const Ptot = parseFloat(document.getElementById("pchemDalPtot").value);
          if (!(nA >= 0 && nB >= 0 && nA + nB > 0 && mA > 0 && mB > 0 && Ptot > 0)) { out.classList.add("error"); out.innerHTML = "Enter valid non-negative moles, positive M, and P<sub>tot</sub>."; return; }
          const nTot = nA + nB, xA = nA / nTot, xB = nB / nTot;
          const pA = xA * Ptot, pB = xB * Ptot, mAvg = xA * mA + xB * mB;
          out.innerHTML = '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">P<sub>A</sub> / P<sub>B</sub> (atm)</div><div class="res-metric-val">' + pA.toFixed(3) + " / " + pB.toFixed(3) + '</div><div class="res-metric-sub">y<sub>A</sub>=' + xA.toFixed(3) + ", y<sub>B</sub>=" + xB.toFixed(3) + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Mean Molar Mass</div><div class="res-metric-val">' + mAvg.toFixed(2) + " g/mol</div></div>" +
          "</div>";
          if (logIt) logCalculation("Dalton's Law", "P(A)=" + pA.toFixed(3) + ", P(B)=" + pB.toFixed(3) + " atm | M(avg)=" + mAvg.toFixed(2));
        } else {
          const P0 = parseFloat(document.getElementById("pchemBaroP0").value), h = parseFloat(document.getElementById("pchemBaroH").value);
          const M = parseFloat(document.getElementById("pchemBaroM").value), T = parseFloat(document.getElementById("pchemBaroT").value);
          if (!(P0 > 0 && M > 0 && T > 0) || isNaN(h)) { out.classList.add("error"); out.innerHTML = "Enter positive P<sub>0</sub>, M, T, and valid altitude h."; return; }
          const P = P0 * Math.exp((-(M * 1e-3) * PCHEM_C.g * h) / (PCHEM_C.R * T));
          out.innerHTML = '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">P(h) at ' + h + ' m</div><div class="res-metric-val">' + formatLabNumberHtml(P, 4) + ' atm</div><div class="res-metric-sub">' + (P * 760).toFixed(1) + " mmHg (" + ((P / P0) * 100).toFixed(1) + "% of P₀)</div></div>" +
          "</div>";
          if (logIt) logCalculation("Barometric Law", "P(" + h + " m) = " + P.toFixed(4) + " atm");
        }
      } else if (mode === "cubic_eos") {
        const model = document.getElementById("pchemEosModel").value;
        const sol = document.getElementById("pchemEosSolve").value;
        const T = parseFloat(document.getElementById("pchemEosT").value);
        const Tc = parseFloat(document.getElementById("pchemEosTc").value);
        const Pc = parseFloat(document.getElementById("pchemEosPc").value);
        const w = parseFloat(document.getElementById("pchemEosW").value) || 0;
        const R = PCHEM_C.R_L_bar;
        if (!(T > 0 && Tc > 0 && Pc > 0)) { out.classList.add("error"); out.innerHTML = "Ensure T, T<sub>c</sub>, and P<sub>c</sub> are positive."; return; }

        let aT = 0, b = 0, name = "";
        if (model === "vdw") {
          name = "vdW";
          aT = (27 / 64) * (R * R * Tc * Tc) / Pc;
          b = (R * Tc) / (8 * Pc);
        } else if (model === "rk") {
          name = "RK";
          aT = 0.42748 * (R * R * Math.pow(Tc, 2.5)) / (Pc * Math.sqrt(T));
          b = 0.08664 * (R * Tc) / Pc;
        } else {
          name = "PR";
          const kappa = 0.37464 + 1.54226 * w - 0.26992 * w * w;
          const alpha = Math.pow(1 + kappa * (1 - Math.sqrt(T / Tc)), 2);
          aT = 0.45724 * (R * R * Tc * Tc) / Pc * alpha;
          b = 0.07780 * (R * Tc) / Pc;
        }

        if (sol === "P") {
          const Vm = parseFloat(document.getElementById("pchemEosV").value);
          if (!(Vm > b)) { out.classList.add("error"); out.innerHTML = "V<sub>m</sub> must exceed covolume b (" + b.toFixed(4) + " L/mol)."; return; }
          let P = 0;
          if (model === "vdw") P = (R * T) / (Vm - b) - aT / (Vm * Vm);
          else if (model === "rk") P = (R * T) / (Vm - b) - aT / (Vm * (Vm + b));
          else P = (R * T) / (Vm - b) - aT / (Vm * (Vm + b) + b * (Vm - b));
          const P_id = (R * T) / Vm;
          const Z = (P * Vm) / (R * T);
          const dev = ((P - P_id) / P_id) * 100;
          out.innerHTML = '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">' + name + ' Pressure (P)</div><div class="res-metric-val">' + formatLabNumberHtml(P, 3) + ' bar</div><div class="res-metric-sub">Ideal: ' + P_id.toFixed(2) + " bar (" + (dev >= 0 ? "+" : "") + dev.toFixed(1) + "%)</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Compressibility (Z)</div><div class="res-metric-val">' + Z.toFixed(4) + "</div></div>" +
          "</div>";
          if (logIt) logCalculation("Cubic EOS (" + name + ")", "P = " + P.toFixed(3) + " bar | Z = " + Z.toFixed(4));
        } else {
          const P = parseFloat(document.getElementById("pchemEosP").value);
          if (!(P > 0)) { out.classList.add("error"); out.innerHTML = "Ensure P &gt; 0."; return; }
          const A = (aT * P) / (R * R * T * T);
          const B = (b * P) / (R * T);
          let roots;
          if (model === "vdw") roots = solveCubicReal(-(1 + B), A, -A * B);
          else if (model === "rk") roots = solveCubicReal(-1, A - B - B * B, -A * B);
          else roots = solveCubicReal(-(1 - B), A - 3 * B * B - 2 * B, -(A * B - B * B - B * B * B));

          const valid = roots.filter(function(z) { return z > B; });
          if (!valid.length) { out.classList.add("error"); out.innerHTML = "No physical root found for Z &gt; B."; return; }
          const Zv = valid[valid.length - 1], Vv = (Zv * R * T) / P;
          const Vid = (R * T) / P;
          const twoPhase = valid.length >= 2 && T < Tc;
          const liqHtml = twoPhase
            ? '<div class="res-metric"><div class="res-metric-label">Liquid Root V<sub>m,L</sub></div><div class="res-metric-val">' + formatLabNumberHtml((valid[0] * R * T) / P, 4) + ' L/mol</div><div class="res-metric-sub">Z<sub>L</sub> = ' + valid[0].toFixed(4) + "</div></div>"
            : "";
          out.innerHTML = '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">' + (twoPhase ? "Vapor Root V<sub>m,V</sub>" : name + " Molar Vol. V<sub>m</sub>") + '</div><div class="res-metric-val">' + formatLabNumberHtml(Vv, 4) + ' L/mol</div><div class="res-metric-sub">Z = ' + Zv.toFixed(4) + " (Ideal: " + Vid.toFixed(3) + " L/mol)</div></div>" +
            liqHtml +
          '</div><div class="res-note">' + (T >= Tc ? "Supercritical regime (T ≥ T<sub>c</sub>): single fluid root." : (twoPhase ? "Two-phase region (T &lt; T<sub>c</sub>): both liquid &amp; vapor roots found." : "Single real root at this (T, P).")) + "</div>";
          if (logIt) logCalculation("Cubic EOS (" + name + ")", "V(m) = " + Vv.toFixed(4) + " L/mol | Z = " + Zv.toFixed(4));
        }
      } else if (mode === "reduced") {
        const T = parseFloat(document.getElementById("pchemRedT").value), P = parseFloat(document.getElementById("pchemRedP").value), V = parseFloat(document.getElementById("pchemRedV").value);
        const a = parseFloat(document.getElementById("pchemRedA").value), b = parseFloat(document.getElementById("pchemRedB").value);
        if (!(T > 0 && P > 0 && V > 0 && a > 0 && b > 0)) { out.classList.add("error"); out.innerHTML = "All values must be positive."; return; }
        const R = PCHEM_C.R_L_bar;
        const Tc = (8 * a) / (27 * R * b), Pc = a / (27 * b * b), Vc = 3 * b, Tb = a / (R * b);
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">T<sub>r</sub> / P<sub>r</sub> / V<sub>r</sub></div><div class="res-metric-val" style="font-size:0.84rem;">' + (T / Tc).toFixed(3) + " / " + (P / Pc).toFixed(3) + " / " + (V / Vc).toFixed(2) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Boyle Temp. T<sub>B</sub></div><div class="res-metric-val">' + Tb.toFixed(1) + ' K</div><div class="res-metric-sub">T<sub>c</sub>=' + Tc.toFixed(1) + " K, P<sub>c</sub>=" + Pc.toFixed(1) + " bar</div></div>" +
        "</div>";
        if (logIt) logCalculation("Reduced States", "T(r)=" + (T / Tc).toFixed(3) + ", P(r)=" + (P / Pc).toFixed(3) + ", T(B)=" + Tb.toFixed(1) + " K");
      } else {
        const M = parseFloat(document.getElementById("pchemKmtM").value), T = parseFloat(document.getElementById("pchemKmtT").value);
        const P = parseFloat(document.getElementById("pchemKmtP").value), dNm = parseFloat(document.getElementById("pchemKmtD").value);
        if (!(M > 0 && T > 0 && P > 0 && dNm > 0)) { out.classList.add("error"); out.innerHTML = "Ensure M, T, P, and diameter d &gt; 0."; return; }
        const Mkg = M * 1e-3, dM = dNm * 1e-9, Ppa = P * 1e5;
        const vMp = Math.sqrt((2 * PCHEM_C.R * T) / Mkg);
        const vAvg = Math.sqrt((8 * PCHEM_C.R * T) / (Math.PI * Mkg));
        const vRms = Math.sqrt((3 * PCHEM_C.R * T) / Mkg);
        const sigma = Math.PI * dM * dM;
        const nDens = Ppa / (PCHEM_C.kB * T);
        const mfp = 1 / (Math.SQRT2 * sigma * nDens);
        const zColl = Math.SQRT2 * sigma * vAvg * nDens;
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">v<sub>mp</sub> / v<sub>avg</sub> / v<sub>rms</sub></div><div class="res-metric-val" style="font-size:0.8rem;">' + vMp.toFixed(0) + " / " + vAvg.toFixed(0) + " / " + vRms.toFixed(0) + ' m/s</div><div class="res-metric-sub">KE = ' + (1.5 * PCHEM_C.R * T / 1000).toFixed(2) + " kJ/mol</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Mean Free Path λ</div><div class="res-metric-val">' + formatLabNumberHtml(mfp * 1e9, 1) + ' nm</div><div class="res-metric-sub">z = ' + formatLabNumberHtml(zColl, 2) + " s⁻¹</div></div>" +
        "</div>";
        if (logIt) logCalculation("KMT / Maxwell", "v(rms)=" + vRms.toFixed(0) + " m/s | λ=" + (mfp * 1e9).toFixed(1) + " nm");
      }
    }

    // --- Card 2: Thermodynamics & Equilibria ---
    function syncPchemThermoUi() {
      const m = document.getElementById("pchemThermoMode").value;
      document.getElementById("pchemThWorkBox").style.display = m === "work" ? "block" : "none";
      document.getElementById("pchemThCarnotBox").style.display = m === "carnot" ? "block" : "none";
      document.getElementById("pchemThGibbsBox").style.display = m === "gibbs" ? "block" : "none";
      document.getElementById("pchemThVhBox").style.display = m === "vant_hoff" ? "block" : "none";

      const proc = document.getElementById("pchemWkProc").value;
      const isIso = proc === "iso_rev" || proc === "iso_irrev";
      const isHeat = proc === "isobaric" || proc === "isochoric";
      document.getElementById("pchemWkT2Group").style.display = isHeat ? "flex" : "none";
      document.getElementById("pchemWkVolRow").style.display = isHeat ? "none" : "grid";
      document.getElementById("pchemWkPextGroup").style.display = proc === "iso_irrev" ? "flex" : "none";
      document.getElementById("pchemWkCvGroup").style.display = (isHeat || proc === "adiab_rev") ? "flex" : "none";

      const vhSol = document.getElementById("pchemVhSolve").value;
      document.getElementById("pchemVhK2").disabled = vhSol === "K2";
      document.getElementById("pchemVhDH").disabled = vhSol === "dH";
      document.getElementById("pchemVhT2").disabled = vhSol === "T2";
    }

    function runPchemThermo(logIt) {
      const m = document.getElementById("pchemThermoMode").value;
      const out = document.getElementById("pchemThermoResult");
      if (!out) return;
      out.classList.remove("error");

      if (m === "work") {
        const proc = document.getElementById("pchemWkProc").value;
        const n = parseFloat(document.getElementById("pchemWkN").value);
        const T1 = parseFloat(document.getElementById("pchemWkT1").value);
        const T2in = parseFloat(document.getElementById("pchemWkT2").value);
        const V1 = parseFloat(document.getElementById("pchemWkV1").value);
        const V2 = parseFloat(document.getElementById("pchemWkV2").value);
        const Pext = parseFloat(document.getElementById("pchemWkPext").value);
        const Cv = parseFloat(document.getElementById("pchemWkCv").value);
        const Cp = Cv + PCHEM_C.R;
        if (!(n > 0 && T1 > 0)) { out.classList.add("error"); out.innerHTML = "Ensure n &gt; 0 and T<sub>1</sub> &gt; 0."; return; }

        let q = 0, w = 0, dU = 0, dH = 0, dS = 0, extra = "";
        if (proc === "iso_rev") {
          if (!(V1 > 0 && V2 > 0)) { out.classList.add("error"); out.innerHTML = "Ensure V<sub>1</sub>, V<sub>2</sub> &gt; 0."; return; }
          w = -n * PCHEM_C.R * T1 * Math.log(V2 / V1); q = -w; dS = n * PCHEM_C.R * Math.log(V2 / V1);
          extra = "ΔS<sub>surr</sub> = " + (-dS).toFixed(2) + " J/K • ΔS<sub>tot</sub> = 0";
        } else if (proc === "iso_irrev") {
          if (!(V1 > 0 && V2 > 0 && Pext >= 0)) { out.classList.add("error"); out.innerHTML = "Ensure V<sub>1</sub>, V<sub>2</sub> &gt; 0 and P<sub>ext</sub> ≥ 0."; return; }
          w = -Pext * (V2 - V1) * 101.325; q = -w; dS = n * PCHEM_C.R * Math.log(V2 / V1);
          const dSurr = -q / T1;
          extra = "ΔS<sub>surr</sub> = " + dSurr.toFixed(2) + " • ΔS<sub>tot</sub> = " + (dS + dSurr).toFixed(2) + " J/K";
        } else if (proc === "isobaric") {
          if (!(T2in > 0 && Cv > 0)) { out.classList.add("error"); out.innerHTML = "Ensure T<sub>2</sub>, C<sub>v</sub> &gt; 0."; return; }
          q = n * Cp * (T2in - T1); dH = q; dU = n * Cv * (T2in - T1); w = -n * PCHEM_C.R * (T2in - T1);
          dS = n * Cp * Math.log(T2in / T1);
          extra = "C<sub>p,m</sub> = " + Cp.toFixed(2) + " J·mol⁻¹·K⁻¹";
        } else if (proc === "isochoric") {
          if (!(T2in > 0 && Cv > 0)) { out.classList.add("error"); out.innerHTML = "Ensure T<sub>2</sub>, C<sub>v</sub> &gt; 0."; return; }
          w = 0; q = n * Cv * (T2in - T1); dU = q; dH = n * Cp * (T2in - T1);
          dS = n * Cv * Math.log(T2in / T1);
          extra = "Constant volume: w = 0";
        } else {
          if (!(V1 > 0 && V2 > 0 && Cv > 0)) { out.classList.add("error"); out.innerHTML = "Ensure V<sub>1</sub>, V<sub>2</sub>, C<sub>v</sub> &gt; 0."; return; }
          const gamma = Cp / Cv;
          const T2 = T1 * Math.pow(V1 / V2, gamma - 1);
          q = 0; dU = n * Cv * (T2 - T1); w = dU; dH = n * Cp * (T2 - T1); dS = 0;
          extra = "γ = " + gamma.toFixed(3) + " • Final T<sub>2</sub> = " + T2.toFixed(1) + " K";
        }
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">q / w (kJ)</div><div class="res-metric-val">' + (q / 1000).toFixed(3) + " / " + (w / 1000).toFixed(3) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">ΔU / ΔH (kJ)</div><div class="res-metric-val">' + (dU / 1000).toFixed(3) + " / " + (dH / 1000).toFixed(3) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">ΔS<sub>sys</sub> (J/K)</div><div class="res-metric-val">' + dS.toFixed(2) + "</div></div>" +
        '</div><div class="res-note">' + extra + "</div>";
        if (logIt) logCalculation("1st Law Work", "q=" + (q / 1000).toFixed(2) + " kJ, w=" + (w / 1000).toFixed(2) + " kJ, ΔS=" + dS.toFixed(2) + " J/K");
      } else if (m === "carnot") {
        const Th = parseFloat(document.getElementById("pchemCarTh").value), Tc = parseFloat(document.getElementById("pchemCarTc").value), Qh = parseFloat(document.getElementById("pchemCarQh").value);
        if (!(Th > Tc && Tc > 0 && Qh > 0)) { out.classList.add("error"); out.innerHTML = "Ensure T<sub>h</sub> &gt; T<sub>c</sub> &gt; 0 and |q<sub>h</sub>| &gt; 0."; return; }
        const eta = 1 - Tc / Th, Wmax = eta * Qh, Qc = Qh - Wmax;
        const copRef = Tc / (Th - Tc), copHp = Th / (Th - Tc);
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Efficiency (η)</div><div class="res-metric-val">' + (eta * 100).toFixed(2) + '%</div><div class="res-metric-sub">W<sub>max</sub>=' + Wmax.toFixed(2) + " kJ, |q<sub>c</sub>|=" + Qc.toFixed(2) + " kJ</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">COP (Ref. / Heat Pump)</div><div class="res-metric-val">' + copRef.toFixed(2) + " / " + copHp.toFixed(2) + "</div></div>" +
        "</div>";
        if (logIt) logCalculation("Carnot Cycle", "η=" + (eta * 100).toFixed(1) + "% | W(max)=" + Wmax.toFixed(2) + " kJ");
      } else if (m === "gibbs") {
        const dH = parseFloat(document.getElementById("pchemGbDH").value), dS = parseFloat(document.getElementById("pchemGbDS").value);
        const T = parseFloat(document.getElementById("pchemGbT").value), dU = parseFloat(document.getElementById("pchemGbDU").value);
        const dCp = parseFloat(document.getElementById("pchemGbDCp").value) || 0;
        if (isNaN(dH) || isNaN(dS) || !(T > 0)) { out.classList.add("error"); out.innerHTML = "Enter valid ΔH°, ΔS°, and T &gt; 0."; return; }
        const dG = dH - (T * dS) / 1000;
        const dA = isNaN(dU) ? null : (dU - (T * dS) / 1000);
        const log10K = (-dG * 1000) / (PCHEM_C.R * T * Math.LN10);
        const dH_T = dH + (dCp / 1000) * (T - 298.15);
        const sameSign = (dH > 0 && dS > 0) || (dH < 0 && dS < 0);
        const tCross = sameSign ? ((dH * 1000) / dS).toFixed(1) + " K" : (dH < 0 && dS > 0 ? "All T" : "Never");
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">ΔG (kJ/mol)</div><div class="res-metric-val">' + dG.toFixed(2) + '</div><div class="res-metric-sub">' + (dG < 0 ? "Spontaneous" : "Non-spontaneous") + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">log₁₀ K<sub>eq</sub> / T*</div><div class="res-metric-val">' + log10K.toFixed(2) + '</div><div class="res-metric-sub">Crossover T* = ' + tCross + "</div></div>" +
          (dA !== null ? '<div class="res-metric"><div class="res-metric-label">ΔA / Kirchhoff ΔH(T)</div><div class="res-metric-val" style="font-size:0.84rem;">' + dA.toFixed(2) + " / " + dH_T.toFixed(2) + " kJ</div></div>" : "") +
        "</div>";
        if (logIt) logCalculation("Gibbs / Helmholtz", "ΔG=" + dG.toFixed(2) + " kJ/mol | log₁₀K=" + log10K.toFixed(2) + " at " + T + " K");
      } else {
        const sol = document.getElementById("pchemVhSolve").value;
        let K1 = parseFloat(document.getElementById("pchemVhK1").value), K2 = parseFloat(document.getElementById("pchemVhK2").value);
        let T1 = parseFloat(document.getElementById("pchemVhT1").value), T2 = parseFloat(document.getElementById("pchemVhT2").value);
        let dH = parseFloat(document.getElementById("pchemVhDH").value);
        if (!(K1 > 0 && T1 > 0)) { out.classList.add("error"); out.innerHTML = "Ensure K<sub>1</sub> &gt; 0 and T<sub>1</sub> &gt; 0."; return; }
        let lbl = "", val = "", logLbl = "";
        if (sol === "K2") {
          if (!(T2 > 0) || isNaN(dH)) { out.classList.add("error"); out.innerHTML = "Enter T<sub>2</sub> &gt; 0 and ΔH°."; return; }
          K2 = K1 * Math.exp((-(dH * 1000) / PCHEM_C.R) * (1 / T2 - 1 / T1));
          document.getElementById("pchemVhK2").value = K2.toPrecision(4);
          lbl = "K<sub>2</sub> at " + T2 + " K"; logLbl = "K₂ at " + T2 + " K"; val = formatLabNumberHtml(K2, 4);
        } else if (sol === "dH") {
          if (!(K2 > 0 && T2 > 0) || Math.abs(T1 - T2) < 1e-6) { out.classList.add("error"); out.innerHTML = "Ensure K<sub>2</sub>, T<sub>2</sub> &gt; 0 and T<sub>1</sub> ≠ T<sub>2</sub>."; return; }
          dH = ((-PCHEM_C.R * Math.log(K2 / K1)) / (1 / T2 - 1 / T1)) / 1000;
          document.getElementById("pchemVhDH").value = dH.toFixed(2);
          lbl = "ΔH° (Reaction)"; logLbl = lbl; val = dH.toFixed(2) + " kJ/mol";
        } else {
          if (!(K2 > 0) || isNaN(dH) || Math.abs(dH) < 1e-6) { out.classList.add("error"); out.innerHTML = "Ensure K<sub>2</sub> &gt; 0 and ΔH° ≠ 0."; return; }
          const invT2 = 1 / T1 - (PCHEM_C.R / (dH * 1000)) * Math.log(K2 / K1);
          if (invT2 <= 0) { out.classList.add("error"); out.innerHTML = "Calculated T<sub>2</sub> is non-physical."; return; }
          T2 = 1 / invT2;
          document.getElementById("pchemVhT2").value = T2.toFixed(2);
          lbl = "Temperature T<sub>2</sub>"; logLbl = "Temperature T₂"; val = T2.toFixed(2) + " K";
        }
        const logVal = sol === "K2" ? formatLabNumberText(K2, 4) : (sol === "dH" ? dH.toFixed(2) + " kJ/mol" : T2.toFixed(2) + " K");
        out.innerHTML = '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">' + lbl + '</div><div class="res-metric-val">' + val + "</div></div></div>";
        if (logIt) logCalculation("van 't Hoff", logLbl + " = " + logVal);
      }
    }

    // --- Card 3: Phase & Solution Equilibria ---
    function syncPchemPhaseUi() {
      const m = document.getElementById("pchemPhaseMode").value;
      document.getElementById("pchemPhClapBox").style.display = m === "clapeyron" ? "block" : "none";
      document.getElementById("pchemPhRhBox").style.display = m === "raoult_henry" ? "block" : "none";
      document.getElementById("pchemPhLeverBox").style.display = m === "lever_rule" ? "block" : "none";
      document.getElementById("pchemPhMixBox").style.display = m === "mixing_sol" ? "block" : "none";

      const clapSub = document.getElementById("pchemClapSub").value;
      document.getElementById("pchemCcFields").style.display = clapSub === "cc" ? "block" : "none";
      document.getElementById("pchemClapFields").style.display = clapSub === "clap" ? "block" : "none";
      const ccSol = document.getElementById("pchemCcSolve").value;
      document.getElementById("pchemCcP2").disabled = ccSol === "P2";
      document.getElementById("pchemCcT2").disabled = ccSol === "T2";
      document.getElementById("pchemCcDH").disabled = ccSol === "dH";

      const rhSub = document.getElementById("pchemRhSub").value;
      document.getElementById("pchemRaoultFields").style.display = rhSub === "raoult" ? "block" : "none";
      document.getElementById("pchemHenryFields").style.display = rhSub === "henry" ? "block" : "none";
    }

    function buildPxySvg(pA0, pB0, xA, yA, pTot) {
      const fg = ptState.darkMode ? "#cbd5e1" : "#334155";
      const pMax = Math.max(pA0, pB0, 1) * 1.1;
      const W = 280, H = 135, pL = 36, pR = 12, pT = 12, pB = 22, pw = W - pL - pR, ph = H - pT - pB;
      const toX = function(x) { return pL + x * pw; };
      const toY = function(p) { return pT + ph - (p / pMax) * ph; };
      const dewPts = [];
      for (let i = 0; i <= 25; i++) {
        const y = i / 25;
        const p = (pA0 * pB0) / (pA0 + y * (pB0 - pA0));
        dewPts.push(toX(y).toFixed(1) + "," + toY(p).toFixed(1));
      }
      return '<div class="pchem-svg-box" style="margin-top:8px;min-height:110px;">' +
        '<svg viewBox="0 0 ' + W + " " + H + '" style="max-width:300px;">' +
          '<rect x="' + pL + '" y="' + pT + '" width="' + pw + '" height="' + ph + '" fill="none" stroke="' + fg + '" stroke-opacity="0.35"/>' +
          '<line x1="' + toX(0) + '" y1="' + toY(pB0).toFixed(1) + '" x2="' + toX(1) + '" y2="' + toY(pA0).toFixed(1) + '" stroke="#2563eb" stroke-width="2"/>' +
          '<polyline fill="none" stroke="#16a34a" stroke-width="2" points="' + dewPts.join(" ") + '"/>' +
          '<line x1="' + toX(xA).toFixed(1) + '" y1="' + toY(pTot).toFixed(1) + '" x2="' + toX(yA).toFixed(1) + '" y2="' + toY(pTot).toFixed(1) + '" stroke="#d97706" stroke-width="1.6" stroke-dasharray="3,2"/>' +
          '<circle cx="' + toX(xA).toFixed(1) + '" cy="' + toY(pTot).toFixed(1) + '" r="3.5" fill="#2563eb"/>' +
          '<circle cx="' + toX(yA).toFixed(1) + '" cy="' + toY(pTot).toFixed(1) + '" r="3.5" fill="#16a34a"/>' +
          '<text x="' + pL + '" y="' + (H - 5) + '" font-size="9" fill="' + fg + '">0</text>' +
          '<text x="' + (pL + pw / 2) + '" y="' + (H - 5) + '" text-anchor="middle" font-size="9" fill="' + fg + '"><tspan>x</tspan><tspan dy="2" font-size="6.8">A</tspan><tspan dy="-2"> (blue) / y</tspan><tspan dy="2" font-size="6.8">A</tspan><tspan dy="-2"> (green)</tspan></text>' +
          '<text x="' + (pL + pw - 4) + '" y="' + (H - 5) + '" text-anchor="end" font-size="9" fill="' + fg + '">1</text>' +
          '<text x="' + (pL - 4) + '" y="' + (pT + 8) + '" text-anchor="end" font-size="8.5" fill="' + fg + '">' + Math.round(pMax) + "</text>" +
        "</svg></div>";
    }

    function runPchemPhase(logIt) {
      const m = document.getElementById("pchemPhaseMode").value;
      const out = document.getElementById("pchemPhaseResult");
      if (!out) return;
      out.classList.remove("error");

      if (m === "clapeyron") {
        const sub = document.getElementById("pchemClapSub").value;
        if (sub === "cc") {
          const sol = document.getElementById("pchemCcSolve").value;
          let P1 = parseFloat(document.getElementById("pchemCcP1").value), P2 = parseFloat(document.getElementById("pchemCcP2").value);
          let T1 = parseFloat(document.getElementById("pchemCcT1").value), T2 = parseFloat(document.getElementById("pchemCcT2").value);
          let dH = parseFloat(document.getElementById("pchemCcDH").value);
          if (!(P1 > 0 && T1 > 0)) { out.classList.add("error"); out.innerHTML = "Ensure P<sub>1</sub>, T<sub>1</sub> &gt; 0."; return; }
          let lbl = "", val = "", logLbl = "";
          if (sol === "P2") {
            if (!(T2 > 0 && dH > 0)) { out.classList.add("error"); out.innerHTML = "Ensure T<sub>2</sub>, ΔH<sub>vap</sub> &gt; 0."; return; }
            P2 = P1 * Math.exp((-(dH * 1000) / PCHEM_C.R) * (1 / T2 - 1 / T1));
            document.getElementById("pchemCcP2").value = P2.toPrecision(4);
            lbl = "P<sub>2</sub> at " + T2 + " K"; logLbl = "P₂ at " + T2 + " K"; val = formatLabNumberHtml(P2, 4) + " atm (" + (P2 * 760).toFixed(1) + " mmHg)";
          } else if (sol === "T2") {
            if (!(P2 > 0 && dH > 0)) { out.classList.add("error"); out.innerHTML = "Ensure P<sub>2</sub>, ΔH<sub>vap</sub> &gt; 0."; return; }
            const invT2 = 1 / T1 - (PCHEM_C.R / (dH * 1000)) * Math.log(P2 / P1);
            if (invT2 <= 0) { out.classList.add("error"); out.innerHTML = "Invalid T<sub>2</sub> result."; return; }
            T2 = 1 / invT2;
            document.getElementById("pchemCcT2").value = T2.toFixed(2);
            lbl = "Boiling Temp. T<sub>2</sub>"; logLbl = "Boiling Temp. T₂"; val = T2.toFixed(2) + " K (" + (T2 - 273.15).toFixed(2) + " °C)";
          } else {
            if (!(P2 > 0 && T2 > 0) || Math.abs(T1 - T2) < 1e-6) { out.classList.add("error"); out.innerHTML = "Ensure P<sub>2</sub>, T<sub>2</sub> &gt; 0 and T<sub>1</sub> ≠ T<sub>2</sub>."; return; }
            dH = ((-PCHEM_C.R * Math.log(P2 / P1)) / (1 / T2 - 1 / T1)) / 1000;
            document.getElementById("pchemCcDH").value = dH.toFixed(2);
            lbl = "ΔH<sub>vap</sub>"; logLbl = "ΔH(vap)"; val = dH.toFixed(2) + " kJ/mol";
          }
          const logVal = sol === "P2" ? formatLabNumberText(P2, 4) + " atm" : (sol === "T2" ? T2.toFixed(2) + " K" : dH.toFixed(2) + " kJ/mol");
          out.innerHTML = '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">' + lbl + '</div><div class="res-metric-val">' + val + "</div></div></div>";
          if (logIt) logCalculation("Clausius–Clapeyron", logLbl + " = " + logVal);
        } else {
          const dH = parseFloat(document.getElementById("pchemClDH").value), Tm = parseFloat(document.getElementById("pchemClTm").value);
          const dV = parseFloat(document.getElementById("pchemClDV").value), dP = parseFloat(document.getElementById("pchemClDP").value);
          if (!(dH > 0 && Tm > 0) || Math.abs(dV) < 1e-9 || isNaN(dP)) { out.classList.add("error"); out.innerHTML = "Ensure ΔH<sub>fus</sub>, T<sub>m</sub> &gt; 0 and ΔV<sub>fus</sub> ≠ 0."; return; }
          const dPdT_PaK = (dH * 1000) / (Tm * (dV * 1e-6));
          const dPdT_atmK = dPdT_PaK / 101325;
          const dT = dP / dPdT_atmK;
          out.innerHTML = '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Slope dP/dT</div><div class="res-metric-val">' + dPdT_atmK.toFixed(2) + " atm/K</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">New T<sub>m</sub> (ΔP=' + dP + ' atm)</div><div class="res-metric-val">' + (Tm + dT).toFixed(3) + ' K</div><div class="res-metric-sub">ΔT = ' + (dT >= 0 ? "+" : "") + dT.toFixed(4) + " K</div></div>" +
          "</div>";
          if (logIt) logCalculation("Clapeyron (S–L)", "dP/dT=" + dPdT_atmK.toFixed(2) + " atm/K | T(m)'=" + (Tm + dT).toFixed(3) + " K");
        }
      } else if (m === "raoult_henry") {
        const sub = document.getElementById("pchemRhSub").value;
        if (sub === "raoult") {
          const pA0 = parseFloat(document.getElementById("pchemRlPa").value), pB0 = parseFloat(document.getElementById("pchemRlPb").value);
          const xA = Math.max(0, Math.min(1, parseFloat(document.getElementById("pchemRlXa").value) || 0));
          if (!(pA0 > 0 && pB0 > 0)) { out.classList.add("error"); out.innerHTML = "Ensure P°<sub>A</sub> and P°<sub>B</sub> &gt; 0."; return; }
          const pA = xA * pA0, pB = (1 - xA) * pB0, pTot = pA + pB, yA = pA / pTot;
          out.innerHTML = '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">P<sub>tot</sub> (P<sub>A</sub> / P<sub>B</sub>)</div><div class="res-metric-val">' + pTot.toFixed(2) + ' mmHg</div><div class="res-metric-sub">' + pA.toFixed(1) + " / " + pB.toFixed(1) + " mmHg</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Vapor Mole Frac. y<sub>A</sub></div><div class="res-metric-val">' + yA.toFixed(4) + '</div><div class="res-metric-sub">y<sub>B</sub> = ' + (1 - yA).toFixed(4) + "</div></div>" +
          "</div>" + buildPxySvg(pA0, pB0, xA, yA, pTot);
          if (logIt) logCalculation("Raoult's Law", "P(tot)=" + pTot.toFixed(2) + " mmHg | x(A)=" + xA.toFixed(2) + " → y(A)=" + yA.toFixed(3));
        } else {
          const kH = parseFloat(document.getElementById("pchemHnKh").value), P = parseFloat(document.getElementById("pchemHnP").value);
          if (!(kH > 0 && P >= 0)) { out.classList.add("error"); out.innerHTML = "Ensure k<sub>H</sub> &gt; 0 and P ≥ 0."; return; }
          const C = kH * P;
          out.innerHTML = '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Dissolved Conc. (C)</div><div class="res-metric-val">' + formatLabNumberHtml(C, 4) + ' M</div><div class="res-metric-sub">' + formatLabNumberHtml(C * 1000, 3) + " mM</div></div></div>";
          if (logIt) logCalculation("Henry's Law", "C = " + C.toExponential(3) + " M at P = " + P + " atm");
        }
      } else if (m === "lever_rule") {
        const C = parseInt(document.getElementById("pchemPrC").value, 10), P = parseInt(document.getElementById("pchemPrP").value, 10);
        const nTot = parseFloat(document.getElementById("pchemLvN").value);
        const xA = parseFloat(document.getElementById("pchemLvXa").value), zA = parseFloat(document.getElementById("pchemLvZa").value), yA = parseFloat(document.getElementById("pchemLvYa").value);
        if (!(C >= 1 && P >= 1 && nTot > 0)) { out.classList.add("error"); out.innerHTML = "Ensure C ≥ 1, P ≥ 1, and Total Moles &gt; 0."; return; }
        const F = C - P + 2, Fcond = C - P + 1;
        const lo = Math.min(xA, yA), hi = Math.max(xA, yA);
        if (Math.abs(yA - xA) < 1e-9 || zA < lo - 1e-9 || zA > hi + 1e-9) {
          out.classList.add("error"); out.innerHTML = "Ensure z<sub>A</sub> lies between x<sub>A</sub> and y<sub>A</sub> (with x<sub>A</sub> ≠ y<sub>A</sub>)."; return;
        }
        const fL = (yA - zA) / (yA - xA), fV = (zA - xA) / (yA - xA);
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Degrees of Freedom</div><div class="res-metric-val">F = ' + F + '</div><div class="res-metric-sub">Condensed F\' = ' + Fcond + (F < 0 ? " (Impossible)" : "") + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Liquid / Vapor Frac.</div><div class="res-metric-val">' + (fL * 100).toFixed(1) + "% / " + (fV * 100).toFixed(1) + '%</div><div class="res-metric-sub">' + (fL * nTot).toFixed(2) + " / " + (fV * nTot).toFixed(2) + " mol</div></div>" +
        "</div>";
        if (logIt) logCalculation("Lever & Phase Rule", "F=" + F + " | f(L)=" + (fL * 100).toFixed(1) + "%, f(V)=" + (fV * 100).toFixed(1) + "%");
      } else {
        const nA = parseFloat(document.getElementById("pchemMxNa").value), nB = parseFloat(document.getElementById("pchemMxNb").value);
        const T = parseFloat(document.getElementById("pchemMxT").value), dH = parseFloat(document.getElementById("pchemSolDH").value), Tm = parseFloat(document.getElementById("pchemSolTm").value);
        if (!(nA > 0 && nB > 0 && T > 0 && dH > 0 && Tm > 0)) { out.classList.add("error"); out.innerHTML = "Ensure all inputs are positive."; return; }
        const nTot = nA + nB, xA = nA / nTot, xB = nB / nTot;
        const dSmix = -nTot * PCHEM_C.R * (xA * Math.log(xA) + xB * Math.log(xB));
        const dGmix = (-T * dSmix) / 1000;
        const x2Sol = Math.min(1, Math.exp((-(dH * 1000) / PCHEM_C.R) * (1 / T - 1 / Tm)));
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">ΔG<sub>mix</sub> / ΔS<sub>mix</sub></div><div class="res-metric-val">' + dGmix.toFixed(3) + ' kJ</div><div class="res-metric-sub">' + dSmix.toFixed(2) + " J/K (ΔH<sub>mix</sub> = 0)</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Ideal Solubility x₂</div><div class="res-metric-val">' + formatLabNumberHtml(x2Sol, 4) + '</div><div class="res-metric-sub">' + (T >= Tm ? "T ≥ T<sub>m</sub> (miscible)" : "at " + T + " K") + "</div></div>" +
        "</div>";
        if (logIt) logCalculation("Mixing & Solubility", "ΔG(mix)=" + dGmix.toFixed(3) + " kJ | x₂=" + x2Sol.toPrecision(4));
      }
    }

    // --- Card 4: Electrochemistry & Electrolytes ---
    let pchemDhIons = [
      { sym: "Na+", c: 0.10, z: 1, a: 450 },
      { sym: "Cl-", c: 0.10, z: -1, a: 300 }
    ];

    function renderPchemDhTable() {
      const tb = document.getElementById("pchemDhTbody");
      if (!tb) return;
      tb.innerHTML = pchemDhIons.map(function(row, idx) {
        return "<tr>" +
          '<td><input type="text" class="pdh-sym" data-idx="' + idx + '" value="' + escapeHtml(row.sym) + '"></td>' +
          '<td><input type="number" class="pdh-c" data-idx="' + idx + '" step="any" value="' + row.c + '"></td>' +
          '<td><input type="number" class="pdh-z" data-idx="' + idx + '" step="1" value="' + row.z + '"></td>' +
          '<td><input type="number" class="pdh-a" data-idx="' + idx + '" step="10" value="' + row.a + '"></td>' +
        "</tr>";
      }).join("");
      tb.querySelectorAll("input").forEach(function(inp) {
        inp.addEventListener("input", function() {
          const idx = parseInt(inp.dataset.idx, 10);
          if (inp.classList.contains("pdh-sym")) pchemDhIons[idx].sym = inp.value;
          else if (inp.classList.contains("pdh-c")) pchemDhIons[idx].c = parseFloat(inp.value) || 0;
          else if (inp.classList.contains("pdh-z")) pchemDhIons[idx].z = parseInt(inp.value, 10) || 0;
          else if (inp.classList.contains("pdh-a")) pchemDhIons[idx].a = parseFloat(inp.value) || 300;
          runPchemEc(false);
        });
      });
    }

    function syncPchemEcUi() {
      const m = document.getElementById("pchemEcMode").value;
      document.getElementById("pchemEcDebyeBox").style.display = m === "debye" ? "block" : "none";
      document.getElementById("pchemEcCondBox").style.display = m === "conductivity" ? "block" : "none";
      document.getElementById("pchemEcFarBox").style.display = m === "faraday" ? "block" : "none";
      document.getElementById("pchemEcDgBox").style.display = m === "dg_e_k" ? "block" : "none";

      const fSol = document.getElementById("pchemFarSolve").value;
      document.getElementById("pchemFarI").disabled = fSol === "current";
      document.getElementById("pchemFarT").disabled = fSol === "time";
      document.getElementById("pchemFarMTargetGroup").style.display = fSol === "mass" ? "none" : "flex";
    }

    function runPchemEc(logIt) {
      const m = document.getElementById("pchemEcMode").value;
      const out = document.getElementById("pchemEcResult");
      if (!out) return;
      out.classList.remove("error");

      if (m === "debye") {
        let I = 0;
        pchemDhIons.forEach(function(ion) { if (ion.c > 0 && ion.z !== 0) I += 0.5 * ion.c * ion.z * ion.z; });
        if (!(I > 0)) { out.classList.add("error"); out.innerHTML = "Add at least one charged ion with c &gt; 0."; return; }
        const sqrtI = Math.sqrt(I), A = 0.509, B = 0.00328;
        const rowsHtml = pchemDhIons.filter(function(i) { return i.c > 0 && i.z !== 0; }).map(function(ion) {
          const gLim = Math.pow(10, -A * ion.z * ion.z * sqrtI);
          const gExt = Math.pow(10, -(A * ion.z * ion.z * sqrtI) / (1 + B * ion.a * sqrtI));
          return "<tr><td><strong>" + formatIonHtml(ion.sym) + "</strong></td><td class='mono'>" + gLim.toFixed(3) + "</td><td class='mono'><strong>" + gExt.toFixed(3) + "</strong></td><td class='mono'>" + (ion.c * gExt).toPrecision(3) + " M</td></tr>";
        }).join("");
        const warn = I > 0.1 ? "Ionic strength &gt; 0.1 M — Extended DH loses accuracy." : (I > 0.01 ? "Use Extended DH (Limiting Law best for I &lt; 0.01 M)." : "Inside Limiting Law range (I ≤ 0.01 M).");
        out.innerHTML = '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Ionic Strength (I)</div><div class="res-metric-val">' + formatLabNumberHtml(I, 4) + ' M</div><div class="res-metric-sub">√I = ' + sqrtI.toFixed(4) + "</div></div></div>" +
          '<div class="stoich-table-wrap"><table class="stoich-table"><thead><tr><th>Ion</th><th>γ (Lim.)</th><th>γ (Ext.)</th><th>Activity a</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div><div class="res-note">' + warn + "</div>";
        if (logIt) logCalculation("Debye–Hückel", "I = " + I.toFixed(4) + " M (" + pchemDhIons.length + " ions)");
      } else if (m === "conductivity") {
        const GmS = parseFloat(document.getElementById("pchemCondG").value), Kcell = parseFloat(document.getElementById("pchemCondKcell").value);
        const c = parseFloat(document.getElementById("pchemCondC").value);
        const lp = parseFloat(document.getElementById("pchemCondLp").value), lm = parseFloat(document.getElementById("pchemCondLm").value);
        const vp = parseInt(document.getElementById("pchemCondVp").value, 10) || 1, vm = parseInt(document.getElementById("pchemCondVm").value, 10) || 1;
        if (!(GmS > 0 && Kcell > 0 && c > 0 && lp > 0 && lm > 0)) { out.classList.add("error"); out.innerHTML = "All conductivity inputs must be positive."; return; }
        const kappa = (GmS * 1e-3) * Kcell; // S/cm
        const LamM = (kappa * 1000) / c;    // S·cm²/mol
        const Lam0 = vp * lp + vm * lm;
        const alpha = Math.min(1, LamM / Lam0);
        const Ka = alpha < 0.9999 ? (c * alpha * alpha) / (1 - alpha) : Infinity;
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">κ / Λ<sub>m</sub></div><div class="res-metric-val" style="font-size:0.84rem;">' + formatLabNumberHtml(kappa * 1e3, 3) + " mS/cm</div><div class='res-metric-sub'>Λ<sub>m</sub> = " + LamM.toFixed(2) + " S·cm²/mol</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Λ°<sub>m</sub> / α</div><div class="res-metric-val" style="font-size:0.84rem;">' + Lam0.toFixed(1) + ' S·cm²/mol</div><div class="res-metric-sub">α = ' + (alpha * 100).toFixed(2) + "%" + (Number.isFinite(Ka) ? " • K<sub>a</sub>=" + formatLabNumberHtml(Ka, 2) : "") + "</div></div>" +
        "</div>";
        if (logIt) logCalculation("Kohlrausch / Ostwald", "Λ(m)=" + LamM.toFixed(2) + ", Λ°(m)=" + Lam0.toFixed(1) + ", α=" + (alpha * 100).toFixed(2) + "%");
      } else if (m === "faraday") {
        const sol = document.getElementById("pchemFarSolve").value;
        const I = parseFloat(document.getElementById("pchemFarI").value), tVal = parseFloat(document.getElementById("pchemFarT").value), tFac = parseFloat(document.getElementById("pchemFarTUnit").value);
        const mIn = parseFloat(document.getElementById("pchemFarMassIn").value), z = parseInt(document.getElementById("pchemFarZ").value, 10);
        const Mw = parseFloat(document.getElementById("pchemFarMw").value), eff = Math.max(0.01, Math.min(100, parseFloat(document.getElementById("pchemFarEff").value) || 100)) / 100;
        if (!(z >= 1 && Mw > 0)) { out.classList.add("error"); out.innerHTML = "Ensure z ≥ 1 and M &gt; 0."; return; }
        if (sol === "mass") {
          if (!(I > 0 && tVal > 0)) { out.classList.add("error"); out.innerHTML = "Ensure I &gt; 0 and t &gt; 0."; return; }
          const Q = I * (tVal * tFac), n = (Q * eff) / (z * PCHEM_C.F), mass = n * Mw;
          out.innerHTML = '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Mass Deposited</div><div class="res-metric-val">' + formatLabNumberHtml(mass, 4) + ' g</div><div class="res-metric-sub">' + formatLabNumberHtml(n, 4) + " mol • " + (n * 22.414).toFixed(3) + " L STP</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Total Charge (Q)</div><div class="res-metric-val">' + formatLabNumberHtml(Q, 1) + " C</div></div>" +
          "</div>";
          if (logIt) logCalculation("Faraday Electrolysis", mass.toFixed(4) + " g (" + Q.toFixed(0) + " C, z=" + z + ")");
        } else if (sol === "time") {
          if (!(I > 0 && mIn > 0)) { out.classList.add("error"); out.innerHTML = "Ensure I &gt; 0 and Target mass &gt; 0."; return; }
          const Qreq = ((mIn / Mw) * z * PCHEM_C.F) / eff, tSec = Qreq / I;
          document.getElementById("pchemFarT").value = (tSec / tFac).toFixed(2);
          out.innerHTML = '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Required Time</div><div class="res-metric-val">' + (tSec / 60).toFixed(2) + ' min</div><div class="res-metric-sub">' + tSec.toFixed(1) + " s • Q=" + Qreq.toFixed(0) + " C</div></div></div>";
          if (logIt) logCalculation("Faraday Electrolysis", "t = " + (tSec / 60).toFixed(2) + " min for " + mIn + " g");
        } else {
          if (!(tVal > 0 && mIn > 0)) { out.classList.add("error"); out.innerHTML = "Ensure t &gt; 0 and Target mass &gt; 0."; return; }
          const Qreq = ((mIn / Mw) * z * PCHEM_C.F) / eff, Ireq = Qreq / (tVal * tFac);
          document.getElementById("pchemFarI").value = Ireq.toFixed(3);
          out.innerHTML = '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Required Current</div><div class="res-metric-val">' + Ireq.toFixed(3) + ' A</div><div class="res-metric-sub">Q = ' + Qreq.toFixed(0) + " C</div></div></div>";
          if (logIt) logCalculation("Faraday Electrolysis", "I = " + Ireq.toFixed(3) + " A for " + mIn + " g");
        }
      } else {
        const type = document.getElementById("pchemDgInType").value, val = parseFloat(document.getElementById("pchemDgVal").value);
        const n = parseInt(document.getElementById("pchemDgN").value, 10), T = parseFloat(document.getElementById("pchemDgT").value);
        if (isNaN(val) || !(n >= 1 && T > 0)) { out.classList.add("error"); out.innerHTML = "Enter valid value, n ≥ 1, and T &gt; 0."; return; }
        let E0 = 0, dG0 = 0, logK = 0;
        if (type === "E0") { E0 = val; dG0 = (-n * PCHEM_C.F * E0) / 1000; logK = (-dG0 * 1000) / (PCHEM_C.R * T * Math.LN10); }
        else if (type === "dG0") { dG0 = val; E0 = (-dG0 * 1000) / (n * PCHEM_C.F); logK = (-dG0 * 1000) / (PCHEM_C.R * T * Math.LN10); }
        else { logK = val; dG0 = (-PCHEM_C.R * T * Math.LN10 * logK) / 1000; E0 = (-dG0 * 1000) / (n * PCHEM_C.F); }
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">E° (V)</div><div class="res-metric-val">' + (E0 >= 0 ? "+" : "") + E0.toFixed(4) + " V</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">ΔG° (kJ/mol)</div><div class="res-metric-val">' + dG0.toFixed(2) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">log₁₀ K</div><div class="res-metric-val">' + logK.toFixed(2) + '</div><div class="res-metric-sub">' + (E0 > 0 ? "Spontaneous" : (E0 < 0 ? "Non-spontaneous" : "Equilibrium")) + "</div></div>" +
        "</div>";
        if (logIt) logCalculation("ΔG° ↔ E° ↔ K", "E°=" + E0.toFixed(3) + " V | ΔG°=" + dG0.toFixed(2) + " kJ/mol | log₁₀K=" + logK.toFixed(2));
      }
    }

    // --- Card 5: Quantum, Spectroscopy & Stat. Thermo (CHEM 115 U1-5,7 • CHEM 111 III.F) ---
    function syncPchemQmUi() {
      const m = document.getElementById("pchemQmMode").value;
      document.getElementById("pchemQmPhotonBox").style.display = m === "photon" ? "block" : "none";
      document.getElementById("pchemQmRydBox").style.display = m === "rydberg" ? "block" : "none";
      document.getElementById("pchemQmPibBox").style.display = m === "pib" ? "block" : "none";
      document.getElementById("pchemQmSpecBox").style.display = m === "rot_vib" ? "block" : "none";
      document.getElementById("pchemQmStatBox").style.display = m === "stat" ? "block" : "none";

      const dim = parseInt(document.getElementById("pchemPibDim").value, 10);
      document.getElementById("pchemPibLyGrp").style.display = dim >= 2 ? "flex" : "none";
      document.getElementById("pchemPibNyGrp").style.display = dim >= 2 ? "flex" : "none";
      document.getElementById("pchemPibLzGrp").style.display = dim >= 3 ? "flex" : "none";
      document.getElementById("pchemPibNzGrp").style.display = dim >= 3 ? "flex" : "none";
    }

    function emRegionInfo(nm) {
      if (nm < 0.01) return { name: "Gamma Ray", hex: "#9333ea" };
      if (nm < 10) return { name: "X-Ray", hex: "#6366f1" };
      if (nm < 380) return { name: "Ultraviolet (UV)", hex: "#7c3aed" };
      if (nm < 450) return { name: "Visible (Violet)", hex: "#6d28d9" };
      if (nm < 495) return { name: "Visible (Blue)", hex: "#2563eb" };
      if (nm < 570) return { name: "Visible (Green)", hex: "#16a34a" };
      if (nm < 590) return { name: "Visible (Yellow)", hex: "#eab308" };
      if (nm < 620) return { name: "Visible (Orange)", hex: "#f97316" };
      if (nm < 750) return { name: "Visible (Red)", hex: "#dc2626" };
      if (nm < 1e6) return { name: "Infrared (IR)", hex: "#991b1b" };
      return { name: "Microwave / Radio", hex: "#64748b" };
    }

    function runPchemQm(logIt) {
      const m = document.getElementById("pchemQmMode").value;
      const out = document.getElementById("pchemQmResult");
      const svgBox = document.getElementById("pchemQmSvgBox");
      if (!out || !svgBox) return;
      out.classList.remove("error");
      const fg = ptState.darkMode ? "#e2e8f0" : "#1e293b";

      if (m === "photon") {
        const t = document.getElementById("pchemPhInType").value, v = parseFloat(document.getElementById("pchemPhInVal").value);
        const phi = parseFloat(document.getElementById("pchemPePhi").value) || 0;
        const bbT = parseFloat(document.getElementById("pchemBbT").value) || 5778;
        const dbV = parseFloat(document.getElementById("pchemDbV").value) || 0;
        if (!(v > 0)) { out.classList.add("error"); out.innerHTML = "Input value must be &gt; 0."; return; }
        let nm = v;
        if (t === "THz") nm = (PCHEM_C.c / (v * 1e12)) * 1e9;
        else if (t === "cm-1") nm = 1e7 / v;
        else if (t === "eV") nm = (PCHEM_C.h * PCHEM_C.c) / (v * PCHEM_C.e) * 1e9;
        else if (t === "kJ") nm = (PCHEM_C.h * PCHEM_C.c * PCHEM_C.NA) / (v * 1000) * 1e9;

        const eJ = (PCHEM_C.h * PCHEM_C.c) / (nm * 1e-9);
        const eEv = eJ / PCHEM_C.e, eKj = (eJ * PCHEM_C.NA) / 1000, freqTHz = (PCHEM_C.c / (nm * 1e-9)) * 1e-12, wn = 1e7 / nm;
        const kMax = eEv - phi, lam0 = phi > 0 ? (1239.84 / phi) : 0;
        const bbLamNm = (PCHEM_C.bWien / bbT) * 1e9, bbJ = PCHEM_C.sigmaSB * Math.pow(bbT, 4);
        const dbLamPm = dbV > 0 ? (PCHEM_C.h / (PCHEM_C.me * dbV)) * 1e12 : 0;
        const reg = emRegionInfo(nm);
        const pos = Math.max(4, Math.min(96, ((Math.log10(nm) - 0) / 7) * 100));

        svgBox.innerHTML = '<svg viewBox="0 0 320 74" style="max-width:340px;">' +
          '<defs><linearGradient id="pchemEmGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#6366f1"/><stop offset="36%" stop-color="#7c3aed"/><stop offset="40%" stop-color="#2563eb"/><stop offset="44%" stop-color="#16a34a"/><stop offset="48%" stop-color="#dc2626"/><stop offset="70%" stop-color="#7f1d1d"/><stop offset="100%" stop-color="#64748b"/></linearGradient></defs>' +
          '<rect x="14" y="24" width="292" height="18" rx="6" fill="url(#pchemEmGrad)"/>' +
          '<circle cx="' + (14 + pos * 2.92).toFixed(1) + '" cy="33" r="6" fill="#fff" stroke="#0f172a" stroke-width="2"/>' +
          '<text x="160" y="14" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + fg + '">' + reg.name + " (" + (nm >= 1e4 || nm < 0.1 ? nm.toExponential(2) : nm.toFixed(1)) + ' nm)</text>' +
          '<text x="16" y="58" font-size="8.5" fill="' + fg + '">X-ray / UV</text><text x="145" y="58" font-size="8.5" fill="' + fg + '">Vis</text><text x="275" y="58" font-size="8.5" fill="' + fg + '">IR / MW</text>' +
        "</svg>";

        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Photon Energy</div><div class="res-metric-val">' + eEv.toFixed(3) + ' eV</div><div class="res-metric-sub">' + eKj.toFixed(1) + " kJ/mol</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">ν / ν̃</div><div class="res-metric-val" style="font-size:0.82rem;">' + formatLabNumberHtml(freqTHz, 2) + ' THz</div><div class="res-metric-sub">' + Math.round(wn).toLocaleString() + " cm⁻¹</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Photoelectric K<sub>max</sub></div><div class="res-metric-val" style="font-size:0.82rem;">' + (kMax >= 0 ? kMax.toFixed(3) + " eV" : "No Emission") + '</div><div class="res-metric-sub">λ₀ = ' + (lam0 ? lam0.toFixed(1) + " nm" : "—") + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Blackbody / de Broglie</div><div class="res-metric-val" style="font-size:0.8rem;">λ<sub>max</sub> ' + bbLamNm.toFixed(0) + ' nm</div><div class="res-metric-sub">j*=' + formatLabNumberHtml(bbJ, 2) + " W/m² • e⁻ λ=" + dbLamPm.toFixed(1) + " pm</div></div>" +
        "</div>";
        if (logIt) logCalculation("Quantum Photon", nm.toFixed(1) + " nm = " + eEv.toFixed(3) + " eV (" + reg.name + ")");
      } else if (m === "rydberg") {
        const Z = parseInt(document.getElementById("pchemRydZ").value, 10);
        const ni = parseInt(document.getElementById("pchemRydNi").value, 10), nf = parseInt(document.getElementById("pchemRydNf").value, 10);
        if (!(Z >= 1 && ni >= 1 && nf >= 1 && ni !== nf)) { out.classList.add("error"); out.innerHTML = "Ensure Z ≥ 1 and n<sub>i</sub> ≠ n<sub>f</sub>."; return; }
        const nLow = Math.min(ni, nf), nHi = Math.max(ni, nf);
        const wnCm = (PCHEM_C.R_inf * Z * Z * (1 / (nLow * nLow) - 1 / (nHi * nHi))) / 100;
        const nm = 1e7 / wnCm, dE = 13.605693 * Z * Z * (1 / (nf * nf) - 1 / (ni * ni));
        const series = ["", "Lyman (UV)", "Balmer (Vis)", "Paschen (IR)", "Brackett (IR)", "Pfund (IR)"][nLow] || ("n=" + nLow);
        const reg = emRegionInfo(nm);
        const y1 = 114 - (1 - 1 / (ni * ni)) * 92, y2 = 114 - (1 - 1 / (nf * nf)) * 92;
        svgBox.innerHTML = '<svg viewBox="0 0 280 128" style="max-width:290px;">' +
          [1, 2, 3, 4, 5].map(function(n) {
            const yy = 114 - (1 - 1 / (n * n)) * 92;
            return '<line x1="36" y1="' + yy.toFixed(1) + '" x2="245" y2="' + yy.toFixed(1) + '" stroke="' + fg + '" stroke-opacity="0.35"/><text x="10" y="' + (yy + 3).toFixed(1) + '" font-size="9" fill="' + fg + '">n=' + n + "</text>";
          }).join("") +
          '<line x1="140" y1="' + y1.toFixed(1) + '" x2="140" y2="' + y2.toFixed(1) + '" stroke="' + reg.hex + '" stroke-width="2.6"/>' +
          '<circle cx="140" cy="' + y2.toFixed(1) + '" r="4.5" fill="' + reg.hex + '"/>' +
          '<text x="155" y="' + ((y1 + y2) / 2 + 3).toFixed(1) + '" font-size="10" font-weight="700" fill="' + reg.hex + '">' + (ni > nf ? "Emission" : "Absorption") + " " + nm.toFixed(1) + " nm</text>" +
        "</svg>";
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">' + series + '</div><div class="res-metric-val">' + nm.toFixed(2) + ' nm</div><div class="res-metric-sub">' + Math.round(wnCm).toLocaleString() + " cm⁻¹</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">ΔE (n=' + ni + " → " + nf + ')</div><div class="res-metric-val">' + (dE >= 0 ? "+" : "") + dE.toFixed(3) + ' eV</div><div class="res-metric-sub">' + (dE * 96.485).toFixed(1) + " kJ/mol</div></div>" +
        "</div>";
        if (logIt) logCalculation("Rydberg", "Z=" + Z + " (" + ni + "→" + nf + "): " + nm.toFixed(2) + " nm (" + series + ")");
      } else if (m === "pib") {
        const dim = parseInt(document.getElementById("pchemPibDim").value, 10);
        const mass = document.getElementById("pchemPibMassSel").value === "p" ? PCHEM_C.mp : PCHEM_C.me;
        const Lx = parseFloat(document.getElementById("pchemPibLx").value) * 1e-9;
        const Ly = parseFloat(document.getElementById("pchemPibLy").value) * 1e-9;
        const Lz = parseFloat(document.getElementById("pchemPibLz").value) * 1e-9;
        const nx = parseInt(document.getElementById("pchemPibNx").value, 10);
        const ny = parseInt(document.getElementById("pchemPibNy").value, 10);
        const nz = parseInt(document.getElementById("pchemPibNz").value, 10);
        if (!(Lx > 0 && nx >= 1) || (dim >= 2 && !(Ly > 0 && ny >= 1)) || (dim >= 3 && !(Lz > 0 && nz >= 1))) {
          out.classList.add("error"); out.innerHTML = "Ensure box lengths &gt; 0 and quantum numbers ≥ 1."; return;
        }
        const pre = (PCHEM_C.h * PCHEM_C.h) / (8 * mass);
        const term = (nx * nx) / (Lx * Lx) + (dim >= 2 ? (ny * ny) / (Ly * Ly) : 0) + (dim >= 3 ? (nz * nz) / (Lz * Lz) : 0);
        const zpeTerm = 1 / (Lx * Lx) + (dim >= 2 ? 1 / (Ly * Ly) : 0) + (dim >= 3 ? 1 / (Lz * Lz) : 0);
        const En_eV = (pre * term) / PCHEM_C.e, zpe_eV = (pre * zpeTerm) / PCHEM_C.e;
        const ptsPsi = [], ptsProb = [];
        for (let i = 0; i <= 60; i++) {
          const frac = i / 60, px = 20 + frac * 240;
          const s = Math.sin(nx * Math.PI * frac);
          ptsPsi.push(px.toFixed(1) + "," + (62 - s * 36).toFixed(1));
          ptsProb.push(px.toFixed(1) + "," + (108 - s * s * 38).toFixed(1));
        }
        svgBox.innerHTML = '<svg viewBox="0 0 280 120" style="max-width:300px;">' +
          '<rect x="20" y="16" width="240" height="92" fill="none" stroke="' + fg + '" stroke-opacity="0.35"/>' +
          '<line x1="20" y1="62" x2="260" y2="62" stroke="' + fg + '" stroke-opacity="0.25" stroke-dasharray="3,2"/>' +
          '<polyline fill="none" stroke="#2563eb" stroke-width="2" points="' + ptsPsi.join(" ") + '"/>' +
          '<polyline fill="none" stroke="#16a34a" stroke-width="1.8" stroke-dasharray="4,2" points="' + ptsProb.join(" ") + '"/>' +
          '<text x="24" y="12" font-size="9.5" font-weight="700" fill="' + fg + '">ψ (blue) &amp; |ψ|² (green) • nₓ=' + nx + " (" + (nx - 1) + " nodes)</text>" +
        "</svg>";
        let nextHtml = "";
        if (dim === 1) {
          const dE_next = (pre * ((nx + 1) * (nx + 1) - nx * nx)) / (Lx * Lx);
          const lamNext = ((PCHEM_C.h * PCHEM_C.c) / dE_next) * 1e9;
          nextHtml = '<div class="res-metric"><div class="res-metric-label">Next Jump (' + nx + "→" + (nx + 1) + ')</div><div class="res-metric-val">' + lamNext.toFixed(1) + ' nm</div><div class="res-metric-sub">' + (dE_next / PCHEM_C.e).toFixed(3) + " eV</div></div>";
        }
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">' + dim + 'D Energy E<sub>n</sub></div><div class="res-metric-val">' + formatLabNumberHtml(En_eV, 4) + ' eV</div><div class="res-metric-sub">ZPE = ' + formatLabNumberHtml(zpe_eV, 4) + " eV</div></div>" +
          nextHtml +
        "</div>";
        if (logIt) logCalculation("Particle in a Box (" + dim + "D)", "E = " + En_eV.toPrecision(4) + " eV");
      } else if (m === "rot_vib") {
        const m1 = parseFloat(document.getElementById("pchemRvM1").value), m2 = parseFloat(document.getElementById("pchemRvM2").value);
        const rPm = parseFloat(document.getElementById("pchemRvR").value), k = parseFloat(document.getElementById("pchemRvK").value);
        const J = parseInt(document.getElementById("pchemRvJ").value, 10) || 0;
        if (!(m1 > 0 && m2 > 0 && rPm > 0 && k > 0)) { out.classList.add("error"); out.innerHTML = "Ensure masses, bond length r, and k &gt; 0."; return; }
        const mu = ((m1 * m2) / (m1 + m2)) * PCHEM_C.u;
        const rM = rPm * 1e-12, I = mu * rM * rM;
        const B_m = PCHEM_C.h / (8 * Math.PI * Math.PI * PCHEM_C.c * I);
        const B_cm = B_m / 100, B_GHz = (B_m * PCHEM_C.c) * 1e-9;
        const rotLine = 2 * B_cm * (J + 1);
        const vibHz = (1 / (2 * Math.PI)) * Math.sqrt(k / mu), vibCm = (vibHz / PCHEM_C.c) / 100;
        const zpeKj = (0.5 * PCHEM_C.h * vibHz * PCHEM_C.NA) / 1000;
        svgBox.innerHTML = '<svg viewBox="0 0 280 86" style="max-width:300px;">' +
          '<text x="140" y="14" text-anchor="middle" font-size="10" font-weight="700" fill="' + fg + '">Pure Rotational Lines (Spacing = 2B = ' + (2 * B_cm).toFixed(2) + " cm⁻¹)</text>" +
          '<line x1="20" y1="64" x2="260" y2="64" stroke="' + fg + '" stroke-opacity="0.45"/>' +
          [0, 1, 2, 3, 4, 5].map(function(j) {
            const x = 35 + j * 42;
            const h = 18 + (j === J ? 26 : (16 - Math.abs(j - 2) * 3));
            const col = j === J ? "#dc2626" : "#2563eb";
            return '<line x1="' + x + '" y1="64" x2="' + x + '" y2="' + (64 - h) + '" stroke="' + col + '" stroke-width="2.5"/><text x="' + x + '" y="78" text-anchor="middle" font-size="8.5" fill="' + fg + '">' + j + "→" + (j + 1) + "</text>";
          }).join("") +
        "</svg>";
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Rotational B (MW)</div><div class="res-metric-val">' + B_cm.toFixed(3) + ' cm⁻¹</div><div class="res-metric-sub">' + B_GHz.toFixed(2) + " GHz • J=" + J + "→" + (J + 1) + ": " + rotLine.toFixed(2) + " cm⁻¹</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Vibrational ν̃₀ (IR)</div><div class="res-metric-val">' + vibCm.toFixed(1) + ' cm⁻¹</div><div class="res-metric-sub">ZPE = ' + zpeKj.toFixed(2) + " kJ/mol</div></div>" +
        "</div>";
        if (logIt) logCalculation("Rotational & Vibrational", "B=" + B_cm.toFixed(3) + " cm⁻¹ | ν̃₀=" + vibCm.toFixed(1) + " cm⁻¹");
      } else {
        const wn = parseFloat(document.getElementById("pchemStWn").value), gRatio = parseFloat(document.getElementById("pchemStG").value);
        const T = parseFloat(document.getElementById("pchemStT").value), W = parseFloat(document.getElementById("pchemStW").value);
        const B = parseFloat(document.getElementById("pchemStB").value), sig = parseInt(document.getElementById("pchemStSig").value, 10) || 1;
        const M = parseFloat(document.getElementById("pchemStM").value), V = parseFloat(document.getElementById("pchemStV").value);
        if (!(T > 0 && gRatio > 0 && W > 0 && B > 0 && M > 0 && V > 0)) { out.classList.add("error"); out.innerHTML = "Ensure all statistical inputs are positive."; return; }
        const dE_J = PCHEM_C.h * PCHEM_C.c * (wn * 100);
        const boltz = gRatio * Math.exp(-dE_J / (PCHEM_C.kB * T));
        const p1 = 1 / (1 + boltz), p2 = boltz / (1 + boltz);
        const S_boltz = PCHEM_C.kB * Math.log(W);
        const mKg = (M * 1e-3) / PCHEM_C.NA;
        const lamTh = PCHEM_C.h / Math.sqrt(2 * Math.PI * mKg * PCHEM_C.kB * T);
        const qTrans = (V * 1e-3) / Math.pow(lamTh, 3);
        const qRot = (PCHEM_C.kB * T) / (sig * PCHEM_C.h * PCHEM_C.c * (B * 100));
        const qVib = wn > 0 ? (1 / (1 - Math.exp(-dE_J / (PCHEM_C.kB * T)))) : 1;
        svgBox.innerHTML = '<svg viewBox="0 0 260 96" style="max-width:270px;">' +
          '<text x="130" y="14" text-anchor="middle" font-size="10" font-weight="700" fill="' + fg + '">Boltzmann Population (2-Level)</text>' +
          '<rect x="52" y="' + (76 - p1 * 50).toFixed(1) + '" width="50" height="' + (p1 * 50).toFixed(1) + '" rx="4" fill="#2563eb"/>' +
          '<rect x="158" y="' + (76 - p2 * 50).toFixed(1) + '" width="50" height="' + (p2 * 50).toFixed(1) + '" rx="4" fill="#dc2626"/>' +
          '<text x="77" y="90" text-anchor="middle" font-size="9.5" fill="' + fg + '">N₁ (' + (p1 * 100).toFixed(1) + "%)</text>" +
          '<text x="183" y="90" text-anchor="middle" font-size="9.5" fill="' + fg + '">N₂ (' + (p2 * 100).toFixed(1) + "%)</text>" +
        "</svg>";
        out.innerHTML = '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">N₂ / N₁ Ratio</div><div class="res-metric-val">' + formatLabNumberHtml(boltz, 4) + '</div><div class="res-metric-sub">q<sub>vib</sub> = ' + qVib.toFixed(3) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">S = k<sub>B</sub> ln W</div><div class="res-metric-val">' + formatLabNumberHtml(S_boltz, 3) + ' J/K</div><div class="res-metric-sub">q<sub>rot</sub> = ' + qRot.toFixed(1) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">q<sub>trans</sub></div><div class="res-metric-val">' + formatLabNumberHtml(qTrans, 3) + "</div></div>" +
        "</div>";
        if (logIt) logCalculation("Stat. Thermo", "N₂/N₁=" + boltz.toPrecision(3) + " | q(rot)=" + qRot.toFixed(1) + " | q(vib)=" + qVib.toFixed(2));
      }
    }

    // --- Physical Chemistry Listeners ---
    document.querySelectorAll(".pchem-gas-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        const g = PCHEM_GASES[btn.dataset.gas];
        if (!g) return;
        document.getElementById("pchemDalMa").value = g.M;
        document.getElementById("pchemBaroM").value = g.M;
        document.getElementById("pchemEosTc").value = g.Tc;
        document.getElementById("pchemEosPc").value = g.Pc;
        document.getElementById("pchemEosW").value = g.w;
        document.getElementById("pchemRedA").value = g.a;
        document.getElementById("pchemRedB").value = g.b;
        document.getElementById("pchemKmtM").value = g.M;
        document.getElementById("pchemKmtD").value = g.d;
        runPchemGas(false);
      });
    });

    document.querySelectorAll(".pchem-henry-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("pchemHnKh").value = btn.dataset.kh;
        runPchemPhase(false);
      });
    });

    document.querySelectorAll(".pchem-dh-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        pchemDhIons = btn.dataset.spec.split(",").map(function(entry) {
          const p = entry.split(":");
          return { sym: p[0], c: parseFloat(p[1]), z: parseInt(p[2], 10), a: parseFloat(p[3]) };
        });
        renderPchemDhTable();
        runPchemEc(false);
      });
    });
    onEl("pchemDhAddBtn", "click", function() {
      pchemDhIons.push({ sym: "K+", c: 0.05, z: 1, a: 300 });
      renderPchemDhTable();
      runPchemEc(false);
    });
    onEl("pchemDhRemBtn", "click", function() {
      if (pchemDhIons.length > 1) { pchemDhIons.pop(); renderPchemDhTable(); runPchemEc(false); }
    });

    document.querySelectorAll(".pchem-kohl-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("pchemCondLp").value = btn.dataset.lp;
        document.getElementById("pchemCondLm").value = btn.dataset.lm;
        document.getElementById("pchemCondVp").value = btn.dataset.vp;
        document.getElementById("pchemCondVm").value = btn.dataset.vm;
        runPchemEc(false);
      });
    });

    document.querySelectorAll(".pchem-diat-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("pchemRvM1").value = btn.dataset.m1;
        document.getElementById("pchemRvM2").value = btn.dataset.m2;
        document.getElementById("pchemRvR").value = btn.dataset.r;
        document.getElementById("pchemRvK").value = btn.dataset.k;
        runPchemQm(false);
      });
    });

    ["pchemGasMode", "pchemIdealSub", "pchemIdSolve", "pchemEosSolve"].forEach(function(id) {
      onEl(id, "change", function() { syncPchemGasUi(); runPchemGas(false); });
    });
    ["pchemThermoMode", "pchemWkProc", "pchemVhSolve"].forEach(function(id) {
      onEl(id, "change", function() { syncPchemThermoUi(); runPchemThermo(false); });
    });
    ["pchemPhaseMode", "pchemClapSub", "pchemCcSolve", "pchemRhSub"].forEach(function(id) {
      onEl(id, "change", function() { syncPchemPhaseUi(); runPchemPhase(false); });
    });
    ["pchemEcMode", "pchemFarSolve"].forEach(function(id) {
      onEl(id, "change", function() { syncPchemEcUi(); runPchemEc(false); });
    });
    ["pchemQmMode", "pchemPibDim"].forEach(function(id) {
      onEl(id, "change", function() { syncPchemQmUi(); runPchemQm(false); });
    });

    onEl("calcPchemGasBtn", "click", function() { runPchemGas(true); });
    onEl("calcPchemThermoBtn", "click", function() { runPchemThermo(true); });
    onEl("calcPchemPhaseBtn", "click", function() { runPchemPhase(true); });
    onEl("calcPchemEcBtn", "click", function() { runPchemEc(true); });
    onEl("calcPchemQmBtn", "click", function() { runPchemQm(true); });

    const pchemPanelEl = document.getElementById("other-domain-physical");
    if (pchemPanelEl) {
      const pchemLiveHandler = function(e) {
        const card = e.target.closest(".form-card");
        if (!card) return;
        const r = card.querySelector(".result-banner[id]");
        if (!r) return;
        if (r.id === "pchemGasResult") runPchemGas(false);
        else if (r.id === "pchemThermoResult") runPchemThermo(false);
        else if (r.id === "pchemPhaseResult") runPchemPhase(false);
        else if (r.id === "pchemEcResult") runPchemEc(false);
        else if (r.id === "pchemQmResult") runPchemQm(false);
      };
      pchemPanelEl.addEventListener("input", pchemLiveHandler);
      pchemPanelEl.addEventListener("change", pchemLiveHandler);
    }

    renderPchemDhTable();
    syncPchemGasUi(); runPchemGas(false);
    syncPchemThermoUi(); runPchemThermo(false);
    syncPchemPhaseUi(); runPchemPhase(false);
    syncPchemEcUi(); runPchemEc(false);
    syncPchemQmUi(); runPchemQm(false);
    
    // --- 8G. Inorganic Chemistry & Solid State ---
    const INORG_SHANNON_RADII = {
      Li: { r: 76, z: 1 }, Na: { r: 102, z: 1 }, K: { r: 138, z: 1 }, Rb: { r: 152, z: 1 }, Cs: { r: 167, z: 1 },
      Mg: { r: 72, z: 2 }, Ca: { r: 100, z: 2 }, Ba: { r: 135, z: 2 }, Zn: { r: 74, z: 2 }, Ti: { r: 61, z: 4 }, Al: { r: 54, z: 3 },
      F: { r: 133, z: 1 }, Cl: { r: 181, z: 1 }, Br: { r: 196, z: 1 }, I: { r: 220, z: 1 }, O: { r: 140, z: 2 }, S: { r: 184, z: 2 }
    };

    const INORG_DRAGO_ACIDS = {
      I2: { e: 1.00, c: 1.00 }, Phenol: { e: 4.33, c: 0.44 }, BMe3: { e: 6.14, c: 1.70 },
      SbCl5: { e: 7.38, c: 5.15 }, SO2: { e: 0.92, c: 0.81 }, BF3: { e: 9.88, c: 1.62 }
    };

    const INORG_DRAGO_BASES = {
      Pyridine: { e: 1.17, c: 6.40 }, Et3N: { e: 0.99, c: 11.09 }, Et2O: { e: 0.96, c: 3.25 },
      THF: { e: 0.98, c: 4.29 }, Me2S: { e: 0.34, c: 7.41 }, EtOAc: { e: 0.97, c: 1.74 }
    };

    function runInorgSolidState(logIt) {
      const mode = document.getElementById("inorgSsMode").value;
      const out = document.getElementById("inorgSsResult");
      if (!out) return;
      out.classList.remove("error");

      if (mode === "density") {
        const M = parseFloat(document.getElementById("inorgSsM").value);
        const Z = parseFloat(document.getElementById("inorgSsZ").value);
        const solve = document.getElementById("inorgSsSolve").value;
        const NA = 6.02214076e23;
        if (!(M > 0 && Z > 0)) { out.classList.add("error"); out.innerHTML = "Ensure M &gt; 0 and Z &gt; 0."; return; }

        if (solve === "rho") {
          const aVal = parseFloat(document.getElementById("inorgSsA").value);
          const aUnit = document.getElementById("inorgSsAUnit").value;
          if (!(aVal > 0)) { out.classList.add("error"); out.innerHTML = "Ensure edge length a &gt; 0."; return; }
          const aCm = aUnit === "pm" ? aVal * 1e-10 : aVal * 1e-8;
          const vCell = Math.pow(aCm, 3);
          const rho = (Z * M) / (NA * vCell);
          document.getElementById("inorgSsRho").value = rho.toFixed(3);
          out.innerHTML =
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Density (ρ)</div><div class="res-metric-val">' + formatLabNumberHtml(rho, 3) + ' g/cm³</div><div class="res-metric-sub">V<sub>cell</sub> = ' + (vCell * 1e24).toFixed(1) + " Å³</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">Edge (a)</div><div class="res-metric-val">' + aVal.toFixed(1) + " " + aUnit + '</div><div class="res-metric-sub">Z = ' + Z + "</div></div>" +
            "</div>";
          if (logIt) logCalculation("Solid State", "ρ = " + rho.toFixed(3) + " g/cm³ (a = " + aVal + " " + aUnit + ", Z = " + Z + ")");
        } else {
          const rho = parseFloat(document.getElementById("inorgSsRho").value);
          if (!(rho > 0)) { out.classList.add("error"); out.innerHTML = "Ensure density ρ &gt; 0."; return; }
          const vCell = (Z * M) / (NA * rho);
          const aCm = Math.cbrt(vCell);
          const aPm = aCm * 1e10;
          const aAng = aCm * 1e8;
          document.getElementById("inorgSsA").value = aPm.toFixed(1);
          document.getElementById("inorgSsAUnit").value = "pm";
          out.innerHTML =
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Edge Length (a)</div><div class="res-metric-val">' + aPm.toFixed(1) + ' pm</div><div class="res-metric-sub">' + aAng.toFixed(3) + " Å</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">Cell Volume (V<sub>cell</sub>)</div><div class="res-metric-val">' + (vCell * 1e24).toFixed(1) + " Å³</div></div>" +
            "</div>";
          if (logIt) logCalculation("Solid State", "a = " + aPm.toFixed(1) + " pm (" + aAng.toFixed(3) + " Å)");
        }
      } else if (mode === "bragg") {
        const lambda = parseFloat(document.getElementById("inorgBraggWave").value);
        const n = parseFloat(document.getElementById("inorgBraggOrder").value);
        const thetaDeg = parseFloat(document.getElementById("inorgBraggTheta").value);
        const hklTokens = (document.getElementById("inorgBraggHkl").value || "1,0,0").split(/[\s,]+/).map(Number);
        if (!(lambda > 0 && n > 0 && thetaDeg > 0 && thetaDeg < 90)) { out.classList.add("error"); out.innerHTML = "Ensure λ &gt; 0, n &gt; 0, and 0 &lt; θ &lt; 90°."; return; }
        const dSpacing = (n * lambda) / (2 * Math.sin((thetaDeg * Math.PI) / 180));
        const h = hklTokens[0] || 1, k = hklTokens[1] || 0, l = hklTokens[2] || 0;
        const aCubic = dSpacing * Math.sqrt(h * h + k * k + l * l);
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">d<sub>' + h + k + l + '</sub></div><div class="res-metric-val">' + dSpacing.toFixed(4) + ' Å</div><div class="res-metric-sub">2θ = ' + (thetaDeg * 2).toFixed(2) + "°</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Cubic a</div><div class="res-metric-val">' + aCubic.toFixed(4) + ' Å</div><div class="res-metric-sub">' + (aCubic * 100).toFixed(1) + " pm</div></div>" +
          "</div>";
        if (logIt) logCalculation("Bragg's Law", "d(" + h + k + l + ") = " + dSpacing.toFixed(4) + " Å | a = " + aCubic.toFixed(4) + " Å");
      } else if (mode === "coord") {
        const c = Math.max(0, parseFloat(document.getElementById("inorgSiteCorner").value) || 0);
        const e = Math.max(0, parseFloat(document.getElementById("inorgSiteEdge").value) || 0);
        const f = Math.max(0, parseFloat(document.getElementById("inorgSiteFace").value) || 0);
        const b = Math.max(0, parseFloat(document.getElementById("inorgSiteBody").value) || 0);
        const netZ = c / 8 + e / 4 + f / 2 + b;
        const hint = netZ === 1 ? "Primitive (SC / CsCl)" : (netZ === 2 ? "BCC" : (netZ === 4 ? "FCC / NaCl" : (netZ === 8 ? "Diamond / Spinel" : "Custom")));
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Atoms / Cell (Z)</div><div class="res-metric-val">' + formatLabNumberHtml(netZ, 3) + '</div><div class="res-metric-sub">' + hint + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Breakdown</div><div class="res-metric-val" style="font-size:0.78rem;">' + (c / 8).toFixed(2) + " + " + (e / 4).toFixed(2) + " + " + (f / 2).toFixed(2) + " + " + b.toFixed(1) + "</div></div>" +
          "</div>";
        if (logIt) logCalculation("Cell Counter", "Z = " + netZ.toFixed(3));
      } else {
        const defType = document.getElementById("inorgDefType").value;
        const H_eV = parseFloat(document.getElementById("inorgDefH").value);
        const T = parseFloat(document.getElementById("inorgDefTemp").value);
        const N_sites = parseFloat(document.getElementById("inorgDefSites").value);
        const Ni_sites = parseFloat(document.getElementById("inorgDefInterSites").value);
        if (!(H_eV > 0 && T > 0 && N_sites > 0) || (defType === "frenkel" && !(Ni_sites > 0))) {
          out.classList.add("error"); out.innerHTML = "Ensure ΔH &gt; 0, T &gt; 0, and site counts &gt; 0."; return;
        }
        const kB_eV = 8.617333262e-5;
        const boltz = Math.exp(-H_eV / (2 * kB_eV * T));
        const defectConc = defType === "frenkel" ? (Math.sqrt(N_sites * Ni_sites) * boltz) : (N_sites * boltz);
        const frac = defectConc / N_sites;
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">' + (defType === "frenkel" ? "Frenkel" : "Schottky") + ' Ratio (n/N)</div><div class="res-metric-val">' + formatLabNumberHtml(frac, 3) + '</div><div class="res-metric-sub">T = ' + T + " K</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Defect Conc. (n)</div><div class="res-metric-val">' + formatLabNumberHtml(defectConc, 3) + " cm⁻³</div></div>" +
          "</div>";
        if (logIt) logCalculation(defType === "frenkel" ? "Frenkel Defects" : "Schottky Defects", "n = " + formatLabNumberText(defectConc, 3) + " cm⁻³ at " + T + " K");
      }
    }

    function runInorgCoord(logIt) {
      const mode = document.getElementById("inorgCoordMode").value;
      const out = document.getElementById("inorgCoordResult");
      if (!out) return;
      out.classList.remove("error");

      if (mode === "cfse") {
        const geom = document.getElementById("inorgCoordGeom").value;
        const lig = document.getElementById("inorgCoordLigand").value;
        const mKey = document.getElementById("inorgCoordMetal").value;
        const P = parseFloat(document.getElementById("inorgCoordPairing").value) || 17500;
        const dCountMap = { Ti3: 1, V3: 2, Cr3: 3, Cr2: 4, Fe3: 5, Fe2: 6, Co2: 7, Ni2: 8, Cu2: 9 };
        const dCount = dCountMap[mKey] || 6;
        const ligD = { I: 7500, Cl: 9200, F: 11500, H2O: 13800, NH3: 21500, en: 23500, CN: 32000 };
        let delta = ligD[lig] || 13800;
        if (geom === "tet") delta *= 4 / 9;
        if (geom === "sqp") delta *= 1.30;

        const isLowSpin = geom === "sqp" || (geom === "oct" && delta > P && dCount >= 4 && dCount <= 7);
        let low = 0, high = 0, unpaired = 0, cfseDq = 0, configHtml = "", jtNote = "None";

        function cfseTermHtml(base, sub, sup) {
          return '<span class="cfse-orb-term">' + base +
            '<span class="cfse-orb-scripts"><span>' + sup + "</span><span>" + sub + "</span></span></span>";
        }

        if (geom === "oct") {
          if (isLowSpin) { low = Math.min(6, dCount); high = Math.max(0, dCount - 6); }
          else { low = Math.min(3, dCount) + Math.max(0, Math.min(3, dCount - 5)); high = dCount - low; }
          unpaired = (low <= 3 ? low : 6 - low) + (high <= 2 ? high : 4 - high);
          cfseDq = -0.4 * low + 0.6 * high;
          configHtml = cfseTermHtml("t", "2g", low) + cfseTermHtml("e", "g", high);
          if (high === 1 || high === 3) jtNote = "Strong (e<sub>g</sub>)";
          else if (low !== 0 && low !== 3 && low !== 6) jtNote = "Weak (t<sub>2g</sub>)";
        } else if (geom === "tet") {
          low = Math.min(2, dCount) + Math.max(0, Math.min(2, dCount - 5)); high = dCount - low;
          unpaired = (low <= 2 ? low : 4 - low) + (high <= 3 ? high : 6 - high);
          cfseDq = -0.6 * low + 0.4 * high;
          configHtml = cfseTermHtml("e", "", low) + cfseTermHtml("t", "2", high);
          if (high === 1 || high === 2 || high === 4 || high === 5) jtNote = "Weak–Mod.";
        } else {
          low = Math.min(8, dCount); high = Math.max(0, dCount - 8);
          unpaired = (low <= 4 ? low : 8 - low) + high;
          cfseDq = -0.85 * low + 1.23 * high;
          configHtml = cfseTermHtml("d", "xz,yz,z²,xy", low) + cfseTermHtml("d", "x²−y²", high);
        }
        
        const muSo = Math.sqrt(unpaired * (unpaired + 2));
        const cfseKj = cfseDq * delta * 0.0119626;
        const deltaSub = geom === "oct" ? "Δ<sub>o</sub>" : (geom === "tet" ? "Δ<sub>t</sub>" : "Δ<sub>sp</sub>");
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">' + (isLowSpin ? "Low-Spin" : "High-Spin") + " (d<sup>" + dCount + '</sup>)</div><div class="res-metric-val">' + configHtml + '</div><div class="res-metric-sub">CFSE = ' + cfseDq.toFixed(2) + " " + deltaSub + " (" + cfseKj.toFixed(1) + " kJ/mol)</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">μ<sub>so</sub> &amp; Jahn–Teller</div><div class="res-metric-val">' + muSo.toFixed(2) + ' μ<sub>B</sub></div><div class="res-metric-sub">' + unpaired + " e⁻ • JT: " + jtNote + "</div></div>" +
          "</div>";
        if (logIt) logCalculation("CFSE", (isLowSpin ? "Low-Spin" : "High-Spin") + " d" + toSuperscriptStr(String(dCount)) + " | CFSE = " + cfseDq.toFixed(2) + " Δ | μ(so) = " + muSo.toFixed(2) + " μ(B)");
      } else if (mode === "delta_units") {
        const v = parseFloat(document.getElementById("inorgUnitInVal").value);
        const t = document.getElementById("inorgUnitInType").value;
        if (!(v > 0)) { out.classList.add("error"); out.innerHTML = "Enter value &gt; 0."; return; }
        let lambdaNm = t === "nm" ? v : (t === "cm-1" ? 1e7 / v : (t === "eV" ? 1239.84 / v : 119626.6 / v));
        const wn = 1e7 / lambdaNm, eV = 1239.84 / lambdaNm, kJ = 119626.6 / lambdaNm;
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">λ</div><div class="res-metric-val">' + lambdaNm.toFixed(1) + " nm</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Δ</div><div class="res-metric-val">' + Math.round(wn).toLocaleString() + " cm⁻¹</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Energy</div><div class="res-metric-val">' + eV.toFixed(3) + ' eV</div><div class="res-metric-sub">' + kJ.toFixed(1) + " kJ/mol</div></div>" +
          "</div>";
        if (logIt) logCalculation("Δ Conversion", lambdaNm.toFixed(1) + " nm = " + Math.round(wn) + " cm⁻¹ = " + kJ.toFixed(1) + " kJ/mol");
      } else {
        const magMode = document.getElementById("inorgMagMode").value;
        if (magMode === "n_to_mu") {
          const n = parseInt(document.getElementById("inorgMagN").value, 10);
          const mu = Math.sqrt(n * (n + 2));
          out.innerHTML = '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Spin-Only μ<sub>so</sub></div><div class="res-metric-val">' + mu.toFixed(3) + ' μ<sub>B</sub></div><div class="res-metric-sub">n = ' + n + " unpaired e⁻</div></div></div>";
          if (logIt) logCalculation("Magnetic Moment", "n = " + n + " → μ(so) = " + mu.toFixed(3) + " μ(B)");
        } else {
          const muExp = parseFloat(document.getElementById("inorgMagMu").value);
          if (!(muExp > 0)) { out.classList.add("error"); out.innerHTML = "Enter μ<sub>eff</sub> &gt; 0."; return; }
          const nSolved = -1 + Math.sqrt(1 + muExp * muExp);
          const nRound = Math.round(nSolved);
          out.innerHTML = '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Unpaired e⁻ (n)</div><div class="res-metric-val">~' + nRound + '</div><div class="res-metric-sub">Exact: ' + nSolved.toFixed(2) + "</div></div></div>";
          if (logIt) logCalculation("Magnetic Moment", "μ(eff) = " + muExp + " μ(B) → n ≈ " + nRound);
        }
      }
    }

    function runInorgIonic(logIt) {
      const rc = parseFloat(document.getElementById("inorgRadC").value);
      const ra = parseFloat(document.getElementById("inorgRadA").value);
      const zP = parseFloat(document.getElementById("inorgZplus").value);
      const zM = parseFloat(document.getElementById("inorgZminus").value);
      const nu = parseFloat(document.getElementById("inorgNu").value);
      const out = document.getElementById("inorgIonicResult");
      if (!out) return;
      if (!(rc > 0 && ra > 0 && zP > 0 && zM > 0 && nu >= 2)) {
        out.classList.add("error"); out.innerHTML = "Ensure positive radii, charges, and ν ≥ 2."; return;
      }
      out.classList.remove("error");

      const ratio = rc / ra;
      let geom = "Octahedral", cn = "6", proto = "NaCl (Rock Salt)";
      if (ratio < 0.155) { geom = "Linear"; cn = "2"; proto = "Linear / Chain"; }
      else if (ratio < 0.225) { geom = "Trigonal Planar"; cn = "3"; proto = "B₂O₃ type"; }
      else if (ratio < 0.414) { geom = "Tetrahedral"; cn = "4"; proto = "ZnS (Sphalerite)"; }
      else if (ratio < 0.732) { geom = "Octahedral"; cn = "6"; proto = "NaCl (Rock Salt)"; }
      else if (ratio <= 1.000) { geom = "Cubic"; cn = "8"; proto = "CsCl"; }
      else { geom = "Close-Packed"; cn = "12"; proto = "Interstitial / Alloy"; }

      const d_pm = rc + ra;
      const uKap = (120200.0 * nu * Math.abs(zP * zM) / d_pm) * (1 - 34.5 / d_pm);

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">r⁺ / r⁻ Ratio</div><div class="res-metric-val">' + ratio.toFixed(3) + '</div><div class="res-metric-sub">CN = ' + cn + " (" + geom + ")</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Structure</div><div class="res-metric-val" style="font-size:0.86rem;">' + proto + '</div><div class="res-metric-sub">d = ' + d_pm.toFixed(0) + " pm</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Lattice Energy (U<sub>L</sub>)</div><div class="res-metric-val">' + formatLabNumberHtml(uKap, 1) + " kJ/mol</div></div>" +
        "</div>";
      if (logIt) logCalculation("Radius Ratio & Kapustinskii", "r⁺/r⁻ = " + ratio.toFixed(3) + " (" + proto + ") | U(L) = " + uKap.toFixed(1) + " kJ/mol");
    }

    function runInorgEnergetics(logIt) {
      const mode = document.getElementById("inorgEnMode").value;
      const out = document.getElementById("inorgEnResult");
      if (!out) return;
      out.classList.remove("error");

      if (mode === "born_haber") {
        const sub = parseFloat(document.getElementById("inorgBhSub").value);
        const ie = parseFloat(document.getElementById("inorgBhIe").value);
        const bde = parseFloat(document.getElementById("inorgBhBde").value);
        const ea = parseFloat(document.getElementById("inorgBhEa").value);
        const hf = parseFloat(document.getElementById("inorgBhHf").value);
        if ([sub, ie, bde, ea, hf].some(isNaN)) { out.classList.add("error"); out.innerHTML = "Enter valid enthalpy values."; return; }
        const uL = sub + ie + bde + ea - hf;
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Lattice Energy (U<sub>L</sub>)</div><div class="res-metric-val">' + formatLabNumberHtml(uL, 1) + " kJ/mol</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">ΔH<sub>f</sub>°</div><div class="res-metric-val">' + hf.toFixed(1) + " kJ/mol</div></div>" +
          "</div>" +
          '<details class="res-note" style="cursor:pointer;"><summary style="font-weight:700;color:var(--text-secondary);">Hess\'s Law Breakdown</summary>' +
          '<div class="mono" style="margin-top:4px;font-size:0.73rem;">U<sub>L</sub> = ' + sub + " + " + ie + " + " + bde + " + (" + ea + ") − (" + hf + ") = " + uL.toFixed(1) + " kJ/mol</div></details>";
        if (logIt) logCalculation("Born–Haber", "U(L) = " + uL.toFixed(1) + " kJ/mol");
      } else {
        const aKey = document.getElementById("inorgDragoAcid").value;
        const bKey = document.getElementById("inorgDragoBase").value;
        const A = INORG_DRAGO_ACIDS[aKey], B = INORG_DRAGO_BASES[bKey];
        if (!A || !B) return;
        const eTerm = A.e * B.e, cTerm = A.c * B.c;
        const dH_kcal = -(eTerm + cTerm), dH_kJ = dH_kcal * 4.184;
        const covPct = (cTerm / (eTerm + cTerm)) * 100;
        out.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Adduct ΔH</div><div class="res-metric-val">' + dH_kJ.toFixed(2) + ' kJ/mol</div><div class="res-metric-sub">' + dH_kcal.toFixed(2) + " kcal/mol</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">HSAB Character</div><div class="res-metric-val">' + covPct.toFixed(0) + '% Cov.</div><div class="res-metric-sub">' + (100 - covPct).toFixed(0) + "% Electrostatic</div></div>" +
          "</div>";
        if (logIt) logCalculation("Drago–Wayland", aKey + " + " + bKey + " → ΔH = " + dH_kJ.toFixed(2) + " kJ/mol");
      }
    }

    // --- Card 5: Point Group Identifier (Schoenflies & Hermann-Mauguin) ---
    const POINT_GROUP_DB = [
      { id: "C1", sf: "C<sub>1</sub>", hm: "1", order: 1, elems: "E", chiral: true, polar: true, inv: false, ex: "CHBrClF, CHFClBr", geom: "asym" },
      { id: "Cs", sf: "C<sub>s</sub>", hm: "m", order: 2, elems: "E, σ", chiral: false, polar: true, inv: false, ex: "H₂C=CHCl, SOCl₂", geom: "bent" },
      { id: "Ci", sf: "C<sub>i</sub>", hm: '<span class="hm-bar">1</span>', order: 2, elems: "E, i", chiral: false, polar: false, inv: true, ex: "meso-Tartaric (stagg.), [Fe(ox)₂]²⁻ trans", geom: "inv" },
      { id: "C2", sf: "C<sub>2</sub>", hm: "2", order: 2, elems: "E, C<sub>2</sub>", chiral: true, polar: true, inv: false, ex: "H₂O₂ (skew), gauche-C₂H₄Cl₂", geom: "c2" },
      { id: "C3", sf: "C<sub>3</sub>", hm: "3", order: 3, elems: "E, 2 C<sub>3</sub>", chiral: true, polar: true, inv: false, ex: "P(CH₃)₃ (twisted), [Fe(bpy)₃]²⁺-type", geom: "pyr" },
      { id: "C2v", sf: "C<sub>2v</sub>", hm: "mm2", order: 4, elems: "E, C<sub>2</sub>, 2 σ<sub>v</sub>", chiral: false, polar: true, inv: false, ex: "H₂O, SO₂, CH₂Cl₂, cis-[ML₄X₂]", geom: "bent" },
      { id: "C3v", sf: "C<sub>3v</sub>", hm: "3m", order: 6, elems: "E, 2 C<sub>3</sub>, 3 σ<sub>v</sub>", chiral: false, polar: true, inv: false, ex: "NH₃, PCl₃, CHCl₃, fac-[ML₃X₃]", geom: "pyr" },
      { id: "C4v", sf: "C<sub>4v</sub>", hm: "4mm", order: 8, elems: "E, 2 C<sub>4</sub>, C<sub>2</sub>, 2 σ<sub>v</sub>, 2 σ<sub>d</sub>", chiral: false, polar: true, inv: false, ex: "BrF₅, [Mn(CO)₅Cl], [VO(acac)₂]", geom: "sqpyr" },
      { id: "C5v", sf: "C<sub>5v</sub>", hm: "5m", order: 10, elems: "E, 2 C<sub>5</sub>, 2 C<sub>5</sub><sup>2</sup>, 5 σ<sub>v</sub>", chiral: false, polar: true, inv: false, ex: "[Mn(CO)₃(Cp)], C₅H₅⁻ cap", geom: "pyr" },
      { id: "C6v", sf: "C<sub>6v</sub>", hm: "6mm", order: 12, elems: "E, 2 C<sub>6</sub>, 2 C<sub>3</sub>, C<sub>2</sub>, 3 σ<sub>v</sub>, 3 σ<sub>d</sub>", chiral: false, polar: true, inv: false, ex: "[Cr(CO)₃(C₆H₆)] (stagg.)", geom: "pyr" },
      { id: "C2h", sf: "C<sub>2h</sub>", hm: "2/m", order: 4, elems: "E, C<sub>2</sub>, i, σ<sub>h</sub>", chiral: false, polar: false, inv: true, ex: "trans-C₂H₂Cl₂, trans-N₂F₂", geom: "planar" },
      { id: "C3h", sf: "C<sub>3h</sub>", hm: '<span class="hm-bar">6</span>', order: 6, elems: "E, 2 C<sub>3</sub>, σ<sub>h</sub>, 2 S<sub>3</sub>", chiral: false, polar: false, inv: false, ex: "B(OH)₃ (planar propeller)", geom: "tri" },
      { id: "C4h", sf: "C<sub>4h</sub>", hm: "4/m", order: 8, elems: "E, 2 C<sub>4</sub>, C<sub>2</sub>, i, 2 S<sub>4</sub>, σ<sub>h</sub>", chiral: false, polar: false, inv: true, ex: "Substituted porphyrins (pinwheel)", geom: "sqp" },
      { id: "D2", sf: "D<sub>2</sub>", hm: "222", order: 4, elems: "E, 3 C<sub>2</sub>", chiral: true, polar: false, inv: false, ex: "Twisted biphenyl (θ ≠ 0°, 90°)", geom: "c2" },
      { id: "D3", sf: "D<sub>3</sub>", hm: "32", order: 6, elems: "E, 2 C<sub>3</sub>, 3 C<sub>2</sub>", chiral: true, polar: false, inv: false, ex: "[Co(en)₃]³⁺, [Fe(ox)₃]³⁻", geom: "oct" },
      { id: "D4", sf: "D<sub>4</sub>", hm: "422", order: 8, elems: "E, 2 C<sub>4</sub>, C<sub>2</sub>, 4 C<sub>2</sub>'", chiral: true, polar: false, inv: false, ex: "Twisted square-antiprism", geom: "sqp" },
      { id: "D2h", sf: "D<sub>2h</sub>", hm: "mmm", order: 8, elems: "E, 3 C<sub>2</sub>, i, 3 σ", chiral: false, polar: false, inv: true, ex: "C₂H₄, B₂H₆, N₂O₄, Naphthalene", geom: "planar" },
      { id: "D3h", sf: "D<sub>3h</sub>", hm: '<span class="hm-bar">6</span>m2', order: 12, elems: "E, 2 C<sub>3</sub>, 3 C<sub>2</sub>, σ<sub>h</sub>, 2 S<sub>3</sub>, 3 σ<sub>v</sub>", chiral: false, polar: false, inv: false, ex: "BF₃, PF₅, PCl₅, [Fe(Cp)₂] (eclipsed-type)", geom: "tbp" },
      { id: "D4h", sf: "D<sub>4h</sub>", hm: "4/mmm", order: 16, elems: "E, 2 C<sub>4</sub>, C<sub>2</sub>, 4 C<sub>2</sub>', i, 2 S<sub>4</sub>, σ<sub>h</sub>, 4 σ<sub>v</sub>", chiral: false, polar: false, inv: true, ex: "XeF₄, [PtCl₄]²⁻, trans-[ML₄X₂]", geom: "sqp" },
      { id: "D5h", sf: "D<sub>5h</sub>", hm: '<span class="hm-bar">10</span>m2', order: 20, elems: "E, 2 C<sub>5</sub>, 2 C<sub>5</sub><sup>2</sup>, 5 C<sub>2</sub>, σ<sub>h</sub>, 2 S<sub>5</sub>, 2 S<sub>5</sub><sup>3</sup>, 5 σ<sub>v</sub>", chiral: false, polar: false, inv: false, ex: "Ferrocene (eclipsed), IF₇", geom: "sand" },
      { id: "D6h", sf: "D<sub>6h</sub>", hm: "6/mmm", order: 24, elems: "E, 2 C<sub>6</sub>, 2 C<sub>3</sub>, C<sub>2</sub>, 6 C<sub>2</sub>', i, 2 S<sub>3</sub>, 2 S<sub>6</sub>, σ<sub>h</sub>, 6 σ", chiral: false, polar: false, inv: true, ex: "Benzene, [Cr(C₆H₆)₂] (eclipsed)", geom: "hex" },
      { id: "D2d", sf: "D<sub>2d</sub>", hm: '<span class="hm-bar">4</span>2m', order: 8, elems: "E, 2 S<sub>4</sub>, C<sub>2</sub>, 2 C<sub>2</sub>', 2 σ<sub>d</sub>", chiral: false, polar: false, inv: false, ex: "Allene (H₂C=C=CH₂), B₂Cl₄ (perp.)", geom: "tet" },
      { id: "D3d", sf: "D<sub>3d</sub>", hm: '<span class="hm-bar">3</span>m', order: 12, elems: "E, 2 C<sub>3</sub>, 3 C<sub>2</sub>, i, 2 S<sub>6</sub>, 3 σ<sub>d</sub>", chiral: false, polar: false, inv: true, ex: "Ethane (stagg.), Cyclohexane (chair)", geom: "inv" },
      { id: "D4d", sf: "D<sub>4d</sub>", hm: '<span class="hm-bar">8</span>2m', order: 16, elems: "E, 2 S<sub>8</sub>, 2 C<sub>4</sub>, 2 S<sub>8</sub><sup>3</sup>, C<sub>2</sub>, 4 C<sub>2</sub>', 4 σ<sub>d</sub>", chiral: false, polar: false, inv: false, ex: "S₈ (crown), [Mn₂(CO)₁₀] (stagg.)", geom: "sand" },
      { id: "D5d", sf: "D<sub>5d</sub>", hm: '<span class="hm-bar">5</span>m', order: 20, elems: "E, 2 C<sub>5</sub>, 2 C<sub>5</sub><sup>2</sup>, 5 C<sub>2</sub>, i, 2 S<sub>10</sub>, 2 S<sub>10</sub><sup>3</sup>, 5 σ<sub>d</sub>", chiral: false, polar: false, inv: true, ex: "Ferrocene (staggered)", geom: "sand" },
      { id: "S4", sf: "S<sub>4</sub>", hm: '<span class="hm-bar">4</span>', order: 4, elems: "E, S<sub>4</sub>, C<sub>2</sub>, S<sub>4</sub><sup>3</sup>", chiral: false, polar: false, inv: false, ex: "C(CH₂Cl)₄ (S₄ conformer)", geom: "tet" },
      { id: "S6", sf: "S<sub>6</sub>", hm: '<span class="hm-bar">3</span>', order: 6, elems: "E, 2 C<sub>3</sub>, i, 2 S<sub>6</sub>", chiral: false, polar: false, inv: true, ex: "Hexamethylbenzene (geared)", geom: "inv" },
      { id: "Cinfv", sf: "C<sub>∞v</sub>", hm: "∞m", order: "∞", elems: "E, 2 C<sub>∞</sub><sup>φ</sup>, ∞ σ<sub>v</sub>", chiral: false, polar: true, inv: false, ex: "CO, HCl, HCN, N₂O, OCS", geom: "lin" },
      { id: "Dinfh", sf: "D<sub>∞h</sub>", hm: "∞/mm", order: "∞", elems: "E, 2 C<sub>∞</sub><sup>φ</sup>, ∞ σ<sub>v</sub>, i, 2 S<sub>∞</sub><sup>φ</sup>, ∞ C<sub>2</sub>", chiral: false, polar: false, inv: true, ex: "CO₂, N₂, O₂, C₂H₂, [ICl₂]⁻, XeF₂", geom: "lin" },
      { id: "T", sf: "T", hm: "23", order: 12, elems: "E, 4 C<sub>3</sub>, 4 C<sub>3</sub><sup>2</sup>, 3 C<sub>2</sub>", chiral: true, polar: false, inv: false, ex: "C(t-Bu)₄ (geared)", geom: "tet" },
      { id: "Td", sf: "T<sub>d</sub>", hm: '<span class="hm-bar">4</span>3m', order: 24, elems: "E, 8 C<sub>3</sub>, 3 C<sub>2</sub>, 6 S<sub>4</sub>, 6 σ<sub>d</sub>", chiral: false, polar: false, inv: false, ex: "CH₄, [MnO₄]⁻, [Ni(CO)₄], P₄", geom: "tet" },
      { id: "Th", sf: "T<sub>h</sub>", hm: 'm<span class="hm-bar">3</span>', order: 24, elems: "E, 4 C<sub>3</sub>, 4 C<sub>3</sub><sup>2</sup>, 3 C<sub>2</sub>, i, 4 S<sub>6</sub>, 4 S<sub>6</sub><sup>5</sup>, 3 σ", chiral: false, polar: false, inv: true, ex: "[Fe(H₂O)₆]²⁺ (idealized)", geom: "oct" },
      { id: "O", sf: "O", hm: "432", order: 24, elems: "E, 8 C<sub>3</sub>, 6 C<sub>2</sub>, 6 C<sub>4</sub>, 3 C<sub>2</sub>'", chiral: true, polar: false, inv: false, ex: "Chiral octahedral cages", geom: "oct" },
      { id: "Oh", sf: "O<sub>h</sub>", hm: 'm<span class="hm-bar">3</span>m', order: 48, elems: "E, 8 C<sub>3</sub>, 6 C<sub>2</sub>, 6 C<sub>4</sub>, 3 C<sub>2</sub>', i, 6 S<sub>4</sub>, 8 S<sub>6</sub>, 3 σ<sub>h</sub>, 6 σ<sub>d</sub>", chiral: false, polar: false, inv: true, ex: "SF₆, [Cr(NH₃)₆]³⁺, [Fe(CN)₆]⁴⁻", geom: "oct" },
      { id: "I", sf: "I", hm: "532", order: 60, elems: "E, 24 C<sub>5</sub>, 20 C<sub>3</sub>, 15 C<sub>2</sub>", chiral: true, polar: false, inv: false, ex: "Chiral icosahedral capsids", geom: "ico" },
      { id: "Ih", sf: "I<sub>h</sub>", hm: 'm<span class="hm-bar">3</span><span class="hm-bar">5</span>', order: 120, elems: "E, 24 C<sub>5</sub>, 20 C<sub>3</sub>, 15 C<sub>2</sub>, i, 24 S<sub>10</sub>, 20 S<sub>6</sub>, 15 σ", chiral: false, polar: false, inv: true, ex: "C₆₀, [B₁₂H₁₂]²⁻", geom: "ico" }
    ];

    const PG_BY_ID = {};
    POINT_GROUP_DB.forEach(function(g) { PG_BY_ID[g.id] = g; });

    function getPgSvg(geom) {
      const fg = ptState.darkMode ? "#e2e8f0" : "#1e293b";
      const mut = ptState.darkMode ? "rgba(148,163,184,0.45)" : "rgba(100,116,139,0.42)";
      const acc = "#dc2626";
      const blu = "#2563eb";
      let body = "";
      if (geom === "lin") {
        body = '<line x1="14" y1="36" x2="82" y2="36" stroke="' + fg + '" stroke-width="2.4" stroke-linecap="round"/>' +
          '<circle cx="22" cy="36" r="4.5" fill="' + acc + '"/><circle cx="48" cy="36" r="5.5" fill="' + fg + '"/><circle cx="74" cy="36" r="4.5" fill="' + acc + '"/>';
      } else if (geom === "bent") {
        body = '<line x1="48" y1="14" x2="48" y2="62" stroke="' + mut + '" stroke-width="1.2" stroke-dasharray="3,2"/>' +
          '<line x1="48" y1="24" x2="22" y2="52" stroke="' + fg + '" stroke-width="2.4" stroke-linecap="round"/>' +
          '<line x1="48" y1="24" x2="74" y2="52" stroke="' + fg + '" stroke-width="2.4" stroke-linecap="round"/>' +
          '<circle cx="48" cy="24" r="5.5" fill="' + fg + '"/><circle cx="22" cy="52" r="4.5" fill="' + acc + '"/><circle cx="74" cy="52" r="4.5" fill="' + acc + '"/>';
      } else if (geom === "tri") {
        body = '<line x1="48" y1="36" x2="48" y2="12" stroke="' + fg + '" stroke-width="2.2"/><line x1="48" y1="36" x2="26" y2="50" stroke="' + fg + '" stroke-width="2.2"/><line x1="48" y1="36" x2="70" y2="50" stroke="' + fg + '" stroke-width="2.2"/>' +
          '<circle cx="48" cy="36" r="5" fill="' + fg + '"/><circle cx="48" cy="12" r="4" fill="' + acc + '"/><circle cx="26" cy="50" r="4" fill="' + acc + '"/><circle cx="70" cy="50" r="4" fill="' + acc + '"/>';
      } else if (geom === "pyr") {
        body = '<line x1="48" y1="18" x2="22" y2="52" stroke="' + fg + '" stroke-width="2.2"/><line x1="48" y1="18" x2="48" y2="56" stroke="' + fg + '" stroke-width="2.2"/><line x1="48" y1="18" x2="74" y2="52" stroke="' + fg + '" stroke-width="2.2"/>' +
          '<circle cx="48" cy="18" r="5.5" fill="' + blu + '"/><circle cx="22" cy="52" r="3.8" fill="' + acc + '"/><circle cx="48" cy="56" r="3.8" fill="' + acc + '"/><circle cx="74" cy="52" r="3.8" fill="' + acc + '"/>';
      } else if (geom === "tet") {
        body = '<line x1="48" y1="36" x2="48" y2="12" stroke="' + fg + '" stroke-width="2.2"/><line x1="48" y1="36" x2="23" y2="52" stroke="' + fg + '" stroke-width="2.2"/>' +
          '<polygon points="48,36 74,53 67,58" fill="' + fg + '"/><line x1="48" y1="36" x2="68" y2="27" stroke="' + fg + '" stroke-width="1.8" stroke-dasharray="3,2"/>' +
          '<circle cx="48" cy="36" r="5" fill="' + acc + '"/><circle cx="48" cy="12" r="3.6" fill="' + fg + '"/><circle cx="23" cy="52" r="3.6" fill="' + fg + '"/>';
      } else if (geom === "sqp" || geom === "planar") {
        body = '<polygon points="20,36 48,18 76,36 48,54" fill="rgba(37,99,235,0.08)" stroke="' + fg + '" stroke-width="2"/>' +
          '<line x1="20" y1="36" x2="76" y2="36" stroke="' + mut + '" stroke-width="1.2"/><line x1="48" y1="18" x2="48" y2="54" stroke="' + mut + '" stroke-width="1.2"/>' +
          '<circle cx="48" cy="36" r="5" fill="' + acc + '"/><circle cx="20" cy="36" r="3.5" fill="' + blu + '"/><circle cx="76" cy="36" r="3.5" fill="' + blu + '"/><circle cx="48" cy="18" r="3.5" fill="' + blu + '"/><circle cx="48" cy="54" r="3.5" fill="' + blu + '"/>';
      } else if (geom === "tbp") {
        body = '<line x1="48" y1="10" x2="48" y2="62" stroke="' + fg + '" stroke-width="2.2"/><polygon points="20,36 48,26 76,36 48,46" fill="rgba(37,99,235,0.08)" stroke="' + fg + '" stroke-width="1.9"/>' +
          '<circle cx="48" cy="36" r="5" fill="' + acc + '"/><circle cx="48" cy="10" r="3.6" fill="' + blu + '"/><circle cx="48" cy="62" r="3.6" fill="' + blu + '"/>';
      } else if (geom === "oct" || geom === "sqpyr") {
        body = '<line x1="48" y1="10" x2="48" y2="62" stroke="' + fg + '" stroke-width="2"/><polygon points="18,36 48,24 78,36 48,48" fill="rgba(37,99,235,0.08)" stroke="' + fg + '" stroke-width="2"/>' +
          '<circle cx="48" cy="36" r="5" fill="' + acc + '"/><circle cx="48" cy="10" r="3.4" fill="' + blu + '"/><circle cx="48" cy="62" r="3.4" fill="' + blu + '"/><circle cx="18" cy="36" r="3.4" fill="' + blu + '"/><circle cx="78" cy="36" r="3.4" fill="' + blu + '"/>';
      } else if (geom === "hex" || geom === "sand") {
        body = '<polygon points="48,12 71,24 71,48 48,60 25,48 25,24" fill="rgba(37,99,235,0.07)" stroke="' + fg + '" stroke-width="2.1"/>' +
          '<circle cx="48" cy="36" r="11" fill="none" stroke="' + acc + '" stroke-width="1.6"/>';
      } else {
        body = '<polygon points="48,10 74,26 64,58 32,58 22,26" fill="rgba(37,99,235,0.07)" stroke="' + fg + '" stroke-width="2"/>' +
          '<circle cx="48" cy="36" r="4.5" fill="' + acc + '"/>';
      }
      return '<svg width="96" height="72" viewBox="0 0 96 72" style="flex-shrink:0;background:var(--bg-primary);border:1px solid var(--border-color);border-radius:8px;">' + body + "</svg>";
    }

    function renderPointGroupCard(pgId) {
      const g = PG_BY_ID[pgId];
      const out = document.getElementById("inorgPgResultBox");
      if (!g || !out) return;
      out.innerHTML =
        '<div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">' +
          getPgSvg(g.geom) +
          '<div style="flex:1;min-width:0;">' +
            '<div style="display:flex;flex-wrap:wrap;gap:14px;align-items:baseline;">' +
              '<div><div class="res-metric-label">Schoenflies</div><div class="mono" style="font-size:1.25rem;font-weight:800;color:var(--brand-maroon);">' + g.sf + "</div></div>" +
              '<div><div class="res-metric-label">Hermann–Mauguin</div><div class="mono" style="font-size:1.2rem;font-weight:800;color:var(--brand-green);">' + g.hm + "</div></div>" +
              '<div><div class="res-metric-label">Order (h)</div><div class="mono" style="font-size:1rem;font-weight:700;">' + g.order + "</div></div>" +
            "</div>" +
            '<div class="mono" style="font-size:0.72rem;color:var(--text-secondary);margin-top:3px;">Elements: ' + g.elems + "</div>" +
          "</div>" +
        "</div>" +
        '<div class="res-grid" style="grid-template-columns:minmax(105px,0.8fr) minmax(145px,1.25fr);">' +
          '<div class="res-metric"><div class="res-metric-label">Chiral / Polar</div><div class="res-metric-val" style="font-size:0.82rem;white-space:nowrap;">' + (g.chiral ? "Chiral" : "Achiral") + " • " + (g.polar ? "Polar" : "Nonpolar") + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">IR / Raman</div><div class="res-metric-val" style="font-size:0.8rem;white-space:nowrap;">' + (g.inv ? "Mutual Exclusion (i)" : "Coincident Modes") + "</div></div>" +
          '<div class="res-metric" style="grid-column:1 / -1;"><div class="res-metric-label">Examples</div><div class="res-metric-val" style="font-size:0.78rem;color:var(--text-primary);">' + g.ex + "</div></div>" +
        "</div>";
    }
    
    // Guided Flowchart State Machine
    let pgFlowState = { step: "linear", n: 2, history: [] };
    const PG_FLOW_NODES = {
      linear: { q: "Is the molecule linear?", opts: [["Yes", "lin_inv"], ["No", "high_sym"]] },
      lin_inv: { q: "Does it have an inversion center (i)?", opts: [["Yes (e.g., CO₂)", "res:Dinfh"], ["No (e.g., CO, HCN)", "res:Cinfv"]] },
      high_sym: { q: "Two or more C<sub>n</sub> axes with n ≥ 3 (cubic / icosahedral)?", opts: [["Yes", "high_which"], ["No", "has_cn"]] },
      high_which: { q: "Which high-symmetry polyhedron?", opts: [["Tetrahedron (T)", "high_t"], ["Octahedron (O)", "high_o"], ["Icosahedron (I)", "high_i"]] },
      high_t: { q: "Mirror planes present?", opts: [["σ<sub>d</sub> planes (T<sub>d</sub>)", "res:Td"], ["i + σ<sub>h</sub> (T<sub>h</sub>)", "res:Th"], ["None (T)", "res:T"]] },
      high_o: { q: "Inversion center / σ planes present?", opts: [["Yes (O<sub>h</sub>)", "res:Oh"], ["No (O)", "res:O"]] },
      high_i: { q: "Inversion center / σ planes present?", opts: [["Yes (I<sub>h</sub>)", "res:Ih"], ["No (I)", "res:I"]] },
      has_cn: { q: "Highest proper rotation axis C<sub>n</sub>?", opts: [["None (n = 1)", "low_sym"], ["C<sub>2</sub>", "pick:2"], ["C<sub>3</sub>", "pick:3"], ["C<sub>4</sub>", "pick:4"], ["C<sub>5</sub>", "pick:5"], ["C<sub>6</sub>", "pick:6"]] },
      low_sym: { q: "Any mirror plane (σ) or inversion center (i)?", opts: [["Mirror σ (C<sub>s</sub>)", "res:Cs"], ["Inversion i (C<sub>i</sub>)", "res:Ci"], ["Neither (C<sub>1</sub>)", "res:C1"]] },
      perp_c2: { q: "Are there n perpendicular C<sub>2</sub> axes (⊥ C<sub>n</sub>)?", opts: [["Yes (D group)", "d_sigma_h"], ["No (C / S group)", "c_sigma_h"]] },
      d_sigma_h: { q: "Horizontal mirror plane σ<sub>h</sub> (⊥ C<sub>n</sub>)?", opts: [["Yes (D<sub>nh</sub>)", "res_dyn:Dnh"], ["No → Dihedral σ<sub>d</sub>", "d_sigma_d"]] },
      d_sigma_d: { q: "Are there n dihedral mirror planes (σ<sub>d</sub>)?", opts: [["Yes (D<sub>nd</sub>)", "res_dyn:Dnd"], ["No (D<sub>n</sub>)", "res_dyn:Dn"]] },
      c_sigma_h: { q: "Horizontal mirror plane σ<sub>h</sub> (⊥ C<sub>n</sub>)?", opts: [["Yes (C<sub>nh</sub>)", "res_dyn:Cnh"], ["No", "c_sigma_v"]] },
      c_sigma_v: { q: "Are there n vertical mirror planes (σ<sub>v</sub>)?", opts: [["Yes (C<sub>nv</sub>)", "res_dyn:Cnv"], ["No", "c_s2n"]] },
      c_s2n: { q: "Coaxial improper axis S<sub>2n</sub> present?", opts: [["Yes (S<sub>2n</sub>)", "res_dyn:S2n"], ["No (C<sub>n</sub>)", "res_dyn:Cn"]] }
    };

    function resolveDynPointGroup(tmpl, n) {
      if (tmpl === "Dnh") return PG_BY_ID["D" + n + "h"] ? "D" + n + "h" : "D4h";
      if (tmpl === "Dnd") return PG_BY_ID["D" + n + "d"] ? "D" + n + "d" : "D3d";
      if (tmpl === "Dn") return PG_BY_ID["D" + n] ? "D" + n : "D3";
      if (tmpl === "Cnh") return PG_BY_ID["C" + n + "h"] ? "C" + n + "h" : "C2h";
      if (tmpl === "Cnv") return PG_BY_ID["C" + n + "v"] ? "C" + n + "v" : "C2v";
      if (tmpl === "S2n") return PG_BY_ID["S" + (2 * n)] ? "S" + (2 * n) : "S4";
      return PG_BY_ID["C" + n] ? "C" + n : "C2";
    }

    function renderPgFlowStep() {
      const qEl = document.getElementById("inorgPgFlowQuestion");
      const optEl = document.getElementById("inorgPgFlowOptions");
      const pathEl = document.getElementById("inorgPgFlowPath");
      const backBtn = document.getElementById("inorgPgFlowBackBtn");
      if (!qEl || !optEl) return;

      if (backBtn) backBtn.disabled = pgFlowState.history.length === 0;
      if (pathEl) pathEl.innerHTML = "Step " + (pgFlowState.history.length + 1) + (pgFlowState.n > 1 && pgFlowState.history.some(function(h) { return h.step === "perp_c2"; }) ? " • Principal C<sub>" + pgFlowState.n + "</sub>" : "");

      const node = PG_FLOW_NODES[pgFlowState.step];
      if (!node) return;
      qEl.innerHTML = node.q;
      optEl.innerHTML = node.opts.map(function(o, idx) {
        return '<button type="button" class="chip-btn inorg-pg-opt" data-idx="' + idx + '"><span>' + o[0] + "</span></button>";
      }).join("");
      
      optEl.querySelectorAll(".inorg-pg-opt").forEach(function(btn) {
        btn.addEventListener("click", function() {
          const target = node.opts[parseInt(btn.dataset.idx, 10)][1];
          if (target.indexOf("res:") === 0) {
            renderPointGroupCard(target.split(":")[1]);
          } else if (target.indexOf("res_dyn:") === 0) {
            renderPointGroupCard(resolveDynPointGroup(target.split(":")[1], pgFlowState.n));
          } else if (target.indexOf("pick:") === 0) {
            pgFlowState.history.push({ step: pgFlowState.step, n: pgFlowState.n });
            pgFlowState.n = parseInt(target.split(":")[1], 10);
            pgFlowState.step = "perp_c2";
            renderPgFlowStep();
          } else {
            pgFlowState.history.push({ step: pgFlowState.step, n: pgFlowState.n });
            pgFlowState.step = target;
            renderPgFlowStep();
          }
        });
      });
    }

    function setupPointGroupHelper() {
      const sel = document.getElementById("inorgPgSelect");
      const chips = document.getElementById("inorgPgPresetChips");
      const searchIn = document.getElementById("inorgPgSearchInput");
      if (sel) {
        sel.innerHTML = POINT_GROUP_DB.map(function(g) {
          return '<option value="' + g.id + '"' + (g.id === "C2v" ? " selected" : "") + ">" + g.id.replace("inf", "∞") + " (" + g.hm.replace(/<[^>]+>/g, "") + ")</option>";
        }).join("");
        sel.addEventListener("change", function() { renderPointGroupCard(sel.value); });
      }
      if (chips) {
        const quick = [
          ["H₂O (C<sub>2v</sub>)", "C2v"], ["NH₃ (C<sub>3v</sub>)", "C3v"], ["BF₃ (D<sub>3h</sub>)", "D3h"], ["CH₄ (T<sub>d</sub>)", "Td"],
          ["SF₆ (O<sub>h</sub>)", "Oh"], ["PF₅ (D<sub>3h</sub>)", "D3h"], ["XeF₄ (D<sub>4h</sub>)", "D4h"], ["[Co(en)₃]³⁺ (D<sub>3</sub>)", "D3"],
          ["Fe(Cp)₂ (D<sub>5d</sub>)", "D5d"], ["CO₂ (D<sub>∞h</sub>)", "Dinfh"], ["Allene (D<sub>2d</sub>)", "D2d"], ["C₆₀ (I<sub>h</sub>)", "Ih"]
        ];
        chips.innerHTML = quick.map(function(q) {
          return '<button type="button" class="chip-btn inorg-pg-chip" data-pg="' + q[1] + '"><span>' + q[0] + "</span></button>";
        }).join("");
        chips.querySelectorAll(".inorg-pg-chip").forEach(function(b) {
          b.addEventListener("click", function() {
            if (sel) sel.value = b.dataset.pg;
            renderPointGroupCard(b.dataset.pg);
          });
        });
      }
      if (searchIn) {
        searchIn.addEventListener("input", function() {
          const q = searchIn.value.trim().toLowerCase().replace(/[\s_-]/g, "");
          if (!q) return;
          const hit = POINT_GROUP_DB.find(function(g) {
            const hmClean = g.hm.replace(/<[^>]+>/g, "").toLowerCase();
            return g.id.toLowerCase() === q || hmClean === q || g.ex.toLowerCase().replace(/[\s_-]/g, "").indexOf(q) !== -1;
          });
          if (hit) {
            if (sel) sel.value = hit.id;
            renderPointGroupCard(hit.id);
          }
        });
      }

      onEl("inorgPgTabFlow", "click", function() {
        document.getElementById("inorgPgTabFlow").classList.add("active");
        document.getElementById("inorgPgTabLookup").classList.remove("active");
        document.getElementById("inorgPgFlowView").style.display = "block";
        document.getElementById("inorgPgLookupView").style.display = "none";
      });
      onEl("inorgPgTabLookup", "click", function() {
        document.getElementById("inorgPgTabLookup").classList.add("active");
        document.getElementById("inorgPgTabFlow").classList.remove("active");
        document.getElementById("inorgPgLookupView").style.display = "block";
        document.getElementById("inorgPgFlowView").style.display = "none";
      });
      onEl("inorgPgFlowBackBtn", "click", function() {
        const prev = pgFlowState.history.pop();
        if (prev) { pgFlowState.step = prev.step; pgFlowState.n = prev.n; renderPgFlowStep(); }
      });
      onEl("inorgPgFlowResetBtn", "click", function() {
        pgFlowState = { step: "linear", n: 2, history: [] };
        renderPgFlowStep();
      });

      renderPgFlowStep();
      renderPointGroupCard("C2v");
    }

    // --- Inorganic Chemistry Listeners ---
    onEl("inorgSsMode", "change", function() {
      const m = document.getElementById("inorgSsMode").value;
      document.getElementById("inorgSsDensityBox").style.display = m === "density" ? "block" : "none";
      document.getElementById("inorgSsBraggBox").style.display = m === "bragg" ? "block" : "none";
      document.getElementById("inorgSsCoordBox").style.display = m === "coord" ? "block" : "none";
      document.getElementById("inorgSsDefectBox").style.display = m === "defect" ? "block" : "none";
      document.getElementById("inorgSsPresetsWrap").style.display = (m === "density" || m === "bragg") ? "flex" : "none";
      runInorgSolidState(false);
    });
    onEl("inorgSsSolve", "change", function() {
      const isRho = document.getElementById("inorgSsSolve").value === "rho";
      document.getElementById("inorgSsAGroup").style.display = isRho ? "flex" : "none";
      document.getElementById("inorgSsRhoGroup").style.display = isRho ? "none" : "flex";
      runInorgSolidState(false);
    });
    onEl("inorgDefType", "change", function() {
      document.getElementById("inorgDefInterGroup").style.display = document.getElementById("inorgDefType").value === "frenkel" ? "flex" : "none";
      runInorgSolidState(false);
    });
    document.querySelectorAll(".inorg-xray-chip").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("inorgBraggWave").value = btn.dataset.wave;
        runInorgSolidState(false);
      });
    });
    onEl("calcInorgSsBtn", "click", function() { runInorgSolidState(true); });
    ["inorgSsM", "inorgSsZ", "inorgSsA", "inorgSsAUnit", "inorgSsRho", "inorgBraggWave", "inorgBraggOrder", "inorgBraggTheta", "inorgBraggHkl", "inorgSiteCorner", "inorgSiteEdge", "inorgSiteFace", "inorgSiteBody", "inorgDefTemp", "inorgDefH", "inorgDefSites", "inorgDefInterSites"].forEach(function(id) {
      onEl(id, "input", function() { runInorgSolidState(false); });
      onEl(id, "change", function() { runInorgSolidState(false); });
    });
    document.querySelectorAll(".inorg-ss-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("inorgSsM").value = btn.dataset.m;
        document.getElementById("inorgSsZ").value = btn.dataset.z;
        document.getElementById("inorgSsA").value = btn.dataset.a;
        document.getElementById("inorgSsRho").value = btn.dataset.rho;
        document.getElementById("inorgSsAUnit").value = "pm";
        document.getElementById("inorgBraggHkl").value = btn.dataset.hkl;
        runInorgSolidState(false);
      });
    });

    onEl("inorgCoordMode", "change", function() {
      const m = document.getElementById("inorgCoordMode").value;
      document.getElementById("inorgCoordCfseBox").style.display = m === "cfse" ? "block" : "none";
      document.getElementById("inorgCoordUnitsBox").style.display = m === "delta_units" ? "block" : "none";
      document.getElementById("inorgCoordMagBox").style.display = m === "mag_mom" ? "block" : "none";
      runInorgCoord(false);
    });
    onEl("inorgMagMode", "change", function() {
      const isN = document.getElementById("inorgMagMode").value === "n_to_mu";
      document.getElementById("inorgMagNGroup").style.display = isN ? "flex" : "none";
      document.getElementById("inorgMagMuGroup").style.display = isN ? "none" : "flex";
      runInorgCoord(false);
    });
    onEl("calcInorgCoordBtn", "click", function() { runInorgCoord(true); });
    ["inorgCoordMetal", "inorgCoordLigand", "inorgCoordGeom", "inorgCoordPairing", "inorgUnitInVal", "inorgUnitInType", "inorgMagN", "inorgMagMu"].forEach(function(id) {
      onEl(id, "input", function() { runInorgCoord(false); });
      onEl(id, "change", function() { runInorgCoord(false); });
    });

    onEl("inorgIonicPreset", "change", function() {
      const p = document.getElementById("inorgIonicPreset").value;
      const presets = {
        NaCl: { c: "Na", a: "Cl", zp: 1, zm: 1, nu: 2 }, CsCl: { c: "Cs", a: "Cl", zp: 1, zm: 1, nu: 2 },
        ZnS: { c: "Zn", a: "S", zp: 2, zm: 2, nu: 2 }, CaF2: { c: "Ca", a: "F", zp: 2, zm: 1, nu: 3 },
        TiO2: { c: "Ti", a: "O", zp: 4, zm: 2, nu: 3 }, MgO: { c: "Mg", a: "O", zp: 2, zm: 2, nu: 2 }
      };
      if (presets[p]) {
        const item = presets[p];
        document.getElementById("inorgCation").value = item.c;
        document.getElementById("inorgAnion").value = item.a;
        document.getElementById("inorgRadC").value = INORG_SHANNON_RADII[item.c].r;
        document.getElementById("inorgRadA").value = INORG_SHANNON_RADII[item.a].r;
        document.getElementById("inorgZplus").value = item.zp;
        document.getElementById("inorgZminus").value = item.zm;
        document.getElementById("inorgNu").value = item.nu;
      }
      runInorgIonic(false);
    });
    onEl("inorgCation", "change", function() {
      const c = document.getElementById("inorgCation").value;
      if (INORG_SHANNON_RADII[c]) {
        document.getElementById("inorgRadC").value = INORG_SHANNON_RADII[c].r;
        document.getElementById("inorgZplus").value = INORG_SHANNON_RADII[c].z;
      }
      document.getElementById("inorgIonicPreset").value = "custom";
      runInorgIonic(false);
    });
    onEl("inorgAnion", "change", function() {
      const a = document.getElementById("inorgAnion").value;
      if (INORG_SHANNON_RADII[a]) {
        document.getElementById("inorgRadA").value = INORG_SHANNON_RADII[a].r;
        document.getElementById("inorgZminus").value = INORG_SHANNON_RADII[a].z;
      }
      document.getElementById("inorgIonicPreset").value = "custom";
      runInorgIonic(false);
    });
    onEl("calcInorgIonicBtn", "click", function() { runInorgIonic(true); });
    ["inorgRadC", "inorgRadA", "inorgZplus", "inorgZminus", "inorgNu"].forEach(function(id) {
      onEl(id, "input", function() {
        document.getElementById("inorgIonicPreset").value = "custom";
        runInorgIonic(false);
      });
    });

    onEl("inorgEnMode", "change", function() {
      const isBh = document.getElementById("inorgEnMode").value === "born_haber";
      document.getElementById("inorgBhBox").style.display = isBh ? "block" : "none";
      document.getElementById("inorgDragoBox").style.display = isBh ? "none" : "block";
      runInorgEnergetics(false);
    });
    document.querySelectorAll(".inorg-bh-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("inorgBhSub").value = btn.dataset.sub;
        document.getElementById("inorgBhIe").value = btn.dataset.ie;
        document.getElementById("inorgBhBde").value = btn.dataset.bde;
        document.getElementById("inorgBhEa").value = btn.dataset.ea;
        document.getElementById("inorgBhHf").value = btn.dataset.hf;
        runInorgEnergetics(false);
      });
    });
    onEl("calcInorgEnBtn", "click", function() { runInorgEnergetics(true); });
    ["inorgBhSub", "inorgBhIe", "inorgBhBde", "inorgBhEa", "inorgBhHf", "inorgDragoAcid", "inorgDragoBase"].forEach(function(id) {
      onEl(id, "input", function() { runInorgEnergetics(false); });
      onEl(id, "change", function() { runInorgEnergetics(false); });
    });

    runInorgSolidState(false);
    runInorgCoord(false);
    runInorgIonic(false);
    runInorgEnergetics(false);
    setupPointGroupHelper();

    // --- 8H. Slater's Rules (Z_eff) & Nuclear Reactions ---
    const SLATER_GROUP_DEFS = [
      { id: "1s",    n: 1, type: "1s", subs: ["1s"] },
      { id: "2s,2p", n: 2, type: "sp", subs: ["2s", "2p"] },
      { id: "3s,3p", n: 3, type: "sp", subs: ["3s", "3p"] },
      { id: "3d",    n: 3, type: "df", subs: ["3d"] },
      { id: "4s,4p", n: 4, type: "sp", subs: ["4s", "4p"] },
      { id: "4d",    n: 4, type: "df", subs: ["4d"] },
      { id: "4f",    n: 4, type: "df", subs: ["4f"] },
      { id: "5s,5p", n: 5, type: "sp", subs: ["5s", "5p"] },
      { id: "5d",    n: 5, type: "df", subs: ["5d"] },
      { id: "5f",    n: 5, type: "df", subs: ["5f"] },
      { id: "6s,6p", n: 6, type: "sp", subs: ["6s", "6p"] },
      { id: "6d",    n: 6, type: "df", subs: ["6d"] },
      { id: "7s,7p", n: 7, type: "sp", subs: ["7s", "7p"] }
    ];

    const AUFBAU_ORDER = [
      ["1s", 2], ["2s", 2], ["2p", 6], ["3s", 2], ["3p", 6], ["4s", 2], ["3d", 10], ["4p", 6],
      ["5s", 2], ["4d", 10], ["5p", 6], ["6s", 2], ["4f", 14], ["5d", 10], ["6p", 6],
      ["7s", 2], ["5f", 14], ["6d", 10], ["7p", 6]
    ];

    const NOBLE_CORE_Z = { He: 2, Ne: 10, Ar: 18, Kr: 36, Xe: 54, Rn: 86 };
    const SUP_TO_ASCII = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };

    function parseElementSubshells(z, charge) {
      const el = ELEMENT_BY_Z[z];
      if (!el) return null;
      const counts = {};
      const cfg = String(el.config || "").replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, function(ch) { return SUP_TO_ASCII[ch] || ch; });
      const coreM = cfg.match(/^\[([A-Za-z]+)\]/);
      if (coreM && NOBLE_CORE_Z[coreM[1]]) {
        let rem = NOBLE_CORE_Z[coreM[1]];
        for (let i = 0; i < AUFBAU_ORDER.length && rem > 0; i++) {
          const take = Math.min(rem, AUFBAU_ORDER[i][1]);
          counts[AUFBAU_ORDER[i][0]] = take;
          rem -= take;
        }
      }
      const re = /(\d[spdf])(\d+)/g;
      let m;
      while ((m = re.exec(cfg)) !== null) {
        counts[m[1]] = parseInt(m[2], 10);
      }

      if (charge > 0) {
        // Ionization removes highest principal n first; within same n removes p -> s -> d -> f
        const subRank = { f: 1, d: 2, s: 3, p: 4 };
        let toRem = charge;
        const activeKeys = Object.keys(counts).filter(function(k) { return counts[k] > 0; }).sort(function(a, b) {
          const na = parseInt(a[0], 10), nb = parseInt(b[0], 10);
          if (nb !== na) return nb - na;
          return (subRank[b[1]] || 0) - (subRank[a[1]] || 0);
        });
        for (let i = 0; i < activeKeys.length && toRem > 0; i++) {
          const k = activeKeys[i];
          const take = Math.min(toRem, counts[k]);
          counts[k] -= take;
          if (counts[k] <= 0) delete counts[k];
          toRem -= take;
        }
      } else if (charge < 0) {
        let toAdd = Math.abs(charge);
        for (let i = 0; i < AUFBAU_ORDER.length && toAdd > 0; i++) {
          const sub = AUFBAU_ORDER[i][0], cap = AUFBAU_ORDER[i][1];
          const cur = counts[sub] || 0;
          if (cur < cap) {
            const add = Math.min(toAdd, cap - cur);
            counts[sub] = cur + add;
            toAdd -= add;
          }
        }
      }
      return counts;
    }

    function getOccupiedSlaterGroups(z, charge) {
      const subCounts = parseElementSubshells(z, charge);
      if (!subCounts) return [];
      const groups = [];
      SLATER_GROUP_DEFS.forEach(function(def) {
        let cnt = 0;
        const parts = [];
        def.subs.forEach(function(sub) {
          if (subCounts[sub]) {
            cnt += subCounts[sub];
            parts.push(sub + toSuperscriptStr(String(subCounts[sub])));
          }
        });
        if (cnt > 0) {
          groups.push({ id: def.id, n: def.n, type: def.type, count: cnt, notation: "(" + parts.join(" ") + ")" });
        }
      });
      return groups;
    }

    function syncSlaterTargetOptions(preferredGroupId) {
      const z = parseInt(document.getElementById("slaterElemSelect")?.value, 10) || 26;
      const chg = parseInt(document.getElementById("slaterCharge")?.value, 10) || 0;
      const tgtSel = document.getElementById("slaterTargetGroup");
      if (!tgtSel) return;
      const groups = getOccupiedSlaterGroups(z, chg);
      if (!groups.length) {
        tgtSel.innerHTML = '<option value="">No electrons</option>';
        return;
      }
      const prev = preferredGroupId || tgtSel.value;
      tgtSel.innerHTML = groups.map(function(g) {
        return '<option value="' + g.id + '">' + g.id + "  " + g.notation + "</option>";
      }).join("");
      if (prev && groups.some(function(g) { return g.id === prev; })) {
        tgtSel.value = prev;
      } else {
        tgtSel.value = groups[groups.length - 1].id;
      }
    }

    function runSlaterCalc(logIt) {
      const z = parseInt(document.getElementById("slaterElemSelect")?.value, 10) || 26;
      const chg = parseInt(document.getElementById("slaterCharge")?.value, 10) || 0;
      const targetId = document.getElementById("slaterTargetGroup")?.value;
      const out = document.getElementById("slaterResultBox");
      const el = ELEMENT_BY_Z[z];
      if (!out || !el) return;

      const groups = getOccupiedSlaterGroups(z, chg);
      if (!groups.length) {
        out.classList.remove("error");
        out.innerHTML = '<div class="res-note" style="margin-top:0;border-top:none;">' + el.symbol + (chg > 0 ? toSuperscriptStr(String(chg)) + "⁺" : "") + " has 0 electrons — no screening to evaluate.</div>";
        return;
      }

      let tIdx = groups.findIndex(function(g) { return g.id === targetId; });
      if (tIdx === -1) tIdx = groups.length - 1;
      const target = groups[tIdx];

      let sigma = 0;
      const rowsHtml = [];
      for (let i = 0; i <= tIdx; i++) {
        const g = groups[i];
        const effCount = i === tIdx ? (g.count - 1) : g.count;
        let weight = 0;
        if (i === tIdx) {
          weight = g.type === "1s" ? 0.30 : 0.35;
        } else if (target.type === "sp") {
          weight = g.n === target.n - 1 ? 0.85 : 1.00;
        } else {
          weight = 1.00;
        }
        const contrib = effCount * weight;
        sigma += contrib;
        rowsHtml.push(
          "<tr>" +
            "<td class='mono'><strong>" + g.notation + "</strong></td>" +
            "<td class='mono'>" + effCount + (i === tIdx ? " (n−1)" : "") + "</td>" +
            "<td class='mono'>" + weight.toFixed(2) + "</td>" +
            "<td class='mono'>" + contrib.toFixed(2) + "</td>" +
          "</tr>"
        );
      }

      const zEff = z - sigma;
      const chgStr = chg === 0 ? "" : ((Math.abs(chg) > 1 ? toSuperscriptStr(String(Math.abs(chg))) : "") + (chg > 0 ? "⁺" : "⁻"));
      const spLabel = el.symbol + chgStr;

      out.classList.remove("error");
      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Effective Charge (Z<sub>eff</sub>)</div><div class="res-metric-val">' + zEff.toFixed(2) + '</div><div class="res-metric-sub">' + spLabel + " (Z=" + z + ") • " + target.id + " e⁻</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Screening (<span style="text-transform:none;">σ</span>)</div><div class="res-metric-val">' + sigma.toFixed(2) + '</div><div class="res-metric-sub">' + groups.map(function(g) { return g.notation; }).join(" ") + "</div></div>" +
        "</div>" +
        '<details class="res-note" style="cursor:pointer;">' +
          '<summary style="font-weight:700;color:var(--cmp-heading, #8A1538);user-select:none;">Slater Grouping Breakdown</summary>' +
          '<div class="stoich-table-wrap" style="margin-top:6px;"><table class="stoich-table"><thead><tr><th>Group</th><th>e⁻</th><th>Weight</th><th>σ Contrib.</th></tr></thead><tbody>' + rowsHtml.join("") + "</tbody></table></div>" +
        "</details>";

      if (logIt) logCalculation("Slater's Rules", spLabel + " (" + target.id + "): σ = " + sigma.toFixed(2) + " → Z(eff) = " + zEff.toFixed(2));
    }

    function setupSlaterRulesCalc() {
      const elSel = document.getElementById("slaterElemSelect");
      if (elSel) {
        elSel.innerHTML = ELEMENTS.map(function(el) {
          return '<option value="' + el.z + '"' + (el.z === 26 ? " selected" : "") + ">" + el.z + " — " + el.symbol + " (" + el.name + ")</option>";
        }).join("");
        elSel.addEventListener("change", function() {
          syncSlaterTargetOptions();
          runSlaterCalc(false);
        });
      }
      onEl("slaterCharge", "input", function() {
        syncSlaterTargetOptions();
        runSlaterCalc(false);
      });
      onEl("slaterTargetGroup", "change", function() { runSlaterCalc(false); });
      onEl("calcSlaterBtn", "click", function() { runSlaterCalc(true); });
      document.querySelectorAll(".slater-preset").forEach(function(btn) {
        btn.addEventListener("click", function() {
          if (elSel) elSel.value = btn.dataset.z;
          document.getElementById("slaterCharge").value = btn.dataset.chg;
          syncSlaterTargetOptions(btn.dataset.grp);
          runSlaterCalc(true);
        });
      });
      syncSlaterTargetOptions("4s,4p");
      runSlaterCalc(false);
    }

    // --- Nuclear Reactions Balancing ---
    function renderNuclideHtml(aVal, zVal, sym) {
      return '<span style="display:inline-flex;align-items:center;gap:2px;vertical-align:middle;line-height:1;font-family:var(--font-mono);">' +
        '<span style="display:inline-flex;flex-direction:column;align-items:flex-end;font-size:0.68em;line-height:1.05;font-weight:700;">' +
          "<span>" + aVal + "</span>" +
          "<span>" + zVal + "</span>" +
        "</span>" +
        '<span style="font-weight:800;">' + escapeHtml(sym) + "</span>" +
      "</span>";
    }

    function parseNuclearToken(raw) {
      let s = String(raw || "").trim()
        .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, function(ch) { return SUP_TO_ASCII[ch] || ch; })
        .replace(/\s+/g, "");
      if (!s) return null;

      let coeff = 1, isUnknownCoeff = false;
      const qCoeffM = s.match(/^\?\*?(.+)$/);
      if (qCoeffM) {
        isUnknownCoeff = true;
        s = qCoeffM[1];
      } else if (/^(\d+)\((.+)\)$/.test(s)) {
        const pm = s.match(/^(\d+)\((.+)\)$/);
        coeff = parseInt(pm[1], 10);
        s = pm[2];
      } else {
        const leadM = s.match(/^(\d+)\*(.+)$/);
        if (leadM) {
          coeff = parseInt(leadM[1], 10);
          s = leadM[2];
        }
      }

      if (s === "?" || /^X$/i.test(s)) {
        return { isUnknownNuclide: true, coeff: coeff };
      }

      const lower = s.toLowerCase();
      if (lower === "alpha" || lower === "α" || lower === "4he" || lower === "he-4" || lower === "4,2he") {
        return { coeff: coeff, isUnknownCoeff: isUnknownCoeff, A: 4, Z: 2, sym: "He", text: "⁴₂He" };
      }
      if (lower === "beta-" || lower === "β-" || lower === "e-" || lower === "0,-1e" || lower === "0,-1β") {
        return { coeff: coeff, isUnknownCoeff: isUnknownCoeff, A: 0, Z: -1, sym: "e", text: "⁰₋₁e" };
      }
      if (lower === "beta+" || lower === "β+" || lower === "e+" || lower === "0,+1e" || lower === "0,1e") {
        return { coeff: coeff, isUnknownCoeff: isUnknownCoeff, A: 0, Z: 1, sym: "e", text: "⁰₊₁e" };
      }
      if (lower === "gamma" || lower === "γ" || lower === "0,0γ" || lower === "0gamma") {
        return { coeff: coeff, isUnknownCoeff: isUnknownCoeff, A: 0, Z: 0, sym: "γ", text: "⁰₀γ" };
      }
      if (lower === "n" || lower === "1n" || lower === "1,0n" || lower === "0n") {
        return { coeff: coeff, isUnknownCoeff: isUnknownCoeff, A: 1, Z: 0, sym: "n", text: "¹₀n" };
      }
      if (lower === "p" || lower === "1p" || lower === "1h" || lower === "1,1h" || lower === "h-1") {
        return { coeff: coeff, isUnknownCoeff: isUnknownCoeff, A: 1, Z: 1, sym: "H", text: "¹₁H" };
      }
      if (lower === "2h" || lower === "h-2" || lower === "d") {
        return { coeff: coeff, isUnknownCoeff: isUnknownCoeff, A: 2, Z: 1, sym: "H", text: "²₁H" };
      }
      if (lower === "3h" || lower === "h-3" || lower === "t") {
        return { coeff: coeff, isUnknownCoeff: isUnknownCoeff, A: 3, Z: 1, sym: "H", text: "³₁H" };
      }

      // Match 238U, U-238, or 238-U
      let aVal = null, sym = null;
      let m = s.match(/^(\d{1,3})[-]?([A-Za-z]{1,2})$/);
      if (m) {
        aVal = parseInt(m[1], 10);
        sym = m[2][0].toUpperCase() + (m[2][1] ? m[2][1].toLowerCase() : "");
      } else {
        m = s.match(/^([A-Za-z]{1,2})[-]?(\d{1,3})$/);
        if (m) {
          sym = m[1][0].toUpperCase() + (m[1][1] ? m[1][1].toLowerCase() : "");
          aVal = parseInt(m[2], 10);
        }
      }
      if (!sym || !ELEMENT_BY_SYMBOL[sym] || !(aVal >= 1)) return null;
      const el = ELEMENT_BY_SYMBOL[sym];
      return { coeff: coeff, isUnknownCoeff: isUnknownCoeff, A: aVal, Z: el.z, sym: el.symbol, text: aVal + el.symbol };
    }

    function splitNuclearSide(sideStr) {
      return sideStr.split(/\s*\+\s*/).map(function(tok) {
        const spaceCoeffM = tok.trim().match(/^(\?|\d+)\s+(.+)$/);
        if (spaceCoeffM) return (spaceCoeffM[1] === "?" ? "?*" : spaceCoeffM[1] + "*") + spaceCoeffM[2].trim();
        return tok.trim();
      }).filter(Boolean);
    }

    function formatSolvedDaughterHtml(A, Z) {
      if (A === 0 && Z === 0) return renderNuclideHtml(0, 0, "γ");
      if (A === 0 && Z === -1) return renderNuclideHtml(0, -1, "e");
      if (A === 0 && Z === 1) return renderNuclideHtml(0, "+1", "e");
      if (A === 1 && Z === 0) return renderNuclideHtml(1, 0, "n");
      if (A === 4 && Z === 2) return renderNuclideHtml(4, 2, "He") + " (α)";
      const el = ELEMENT_BY_Z[Z];
      if (!el) return null;
      return renderNuclideHtml(A, Z, el.symbol);
    }

    function runNuclearCalc(logIt) {
      const mode = document.getElementById("nucModeSelect")?.value || "series";
      const out = document.getElementById("nuclearResultBox");
      if (!out) return;

      if (mode === "series") {
        const parentRaw = document.getElementById("nucParentIn")?.value || "";
        const parent = parseNuclearToken(parentRaw);
        const prevEl = document.getElementById("nucParentPreview");
        if (prevEl) {
          prevEl.innerHTML = (parent && !parent.isUnknownNuclide && ELEMENT_BY_Z[parent.Z])
            ? renderNuclideHtml(parent.A, parent.Z, parent.sym)
            : "";
        }
        if (!parent || parent.isUnknownNuclide || !ELEMENT_BY_Z[parent.Z]) {
          out.classList.add("error");
          out.textContent = "Enter a valid parent isotope (e.g., 238U, 214Pb, or U-238).";
          return;
        }

        const cA = Math.max(0, parseInt(document.getElementById("nucCntAlpha").value, 10) || 0);
        const cBm = Math.max(0, parseInt(document.getElementById("nucCntBetaM").value, 10) || 0);
        const cBp = Math.max(0, parseInt(document.getElementById("nucCntBetaP").value, 10) || 0);
        const cG = Math.max(0, parseInt(document.getElementById("nucCntGamma").value, 10) || 0);
        const cN = Math.max(0, parseInt(document.getElementById("nucCntN").value, 10) || 0);
        const cP = Math.max(0, parseInt(document.getElementById("nucCntP").value, 10) || 0);
        const cEc = Math.max(0, parseInt(document.getElementById("nucCntEc").value, 10) || 0);

        const aProdSum = cA * 4 + cN * 1 + cP * 1;
        const zProdSum = cA * 2 + cBm * (-1) + cBp * 1 + cP * 1;
        const aLeft = parent.A;
        const zLeft = parent.Z + cEc * (-1);

        const dA = aLeft - aProdSum;
        const dZ = zLeft - zProdSum;
        const daughterEl = ELEMENT_BY_Z[dZ];

        if (!daughterEl || dA < dZ) {
          out.classList.add("error");
          out.textContent = "Resulting nuclide (A=" + dA + ", Z=" + dZ + ") is outside valid elements (Z = 1–118, A ≥ Z).";
          return;
        }

        const emittedTerms = [];
        const aTermsStr = [], zTermsStr = [];
        function pushTerm(cnt, aVal, zVal, sym) {
          if (cnt <= 0) return;
          const nHtml = renderNuclideHtml(aVal, zVal, sym);
          emittedTerms.push(cnt > 1 ? (cnt + "(" + nHtml + ")") : nHtml);
          aTermsStr.push(cnt > 1 ? (cnt + "(" + aVal + ")") : String(aVal));
          zTermsStr.push(cnt > 1 ? (cnt + "(" + zVal + ")") : String(zVal));
        }
        pushTerm(cBm, 0, -1, "e");
        pushTerm(cBp, 0, "+1", "e");
        pushTerm(cA, 4, 2, "He");
        pushTerm(cN, 1, 0, "n");
        pushTerm(cP, 1, 1, "H");
        pushTerm(cG, 0, 0, "γ");

        const leftHtml = renderNuclideHtml(parent.A, parent.Z, parent.sym) +
          (cEc > 0 ? " + " + (cEc > 1 ? cEc + "(" + renderNuclideHtml(0, -1, "e") + ")" : renderNuclideHtml(0, -1, "e")) : "");
        const setupEqHtml = leftHtml + " → " + renderNuclideHtml("A", "Z", "X") + (emittedTerms.length ? " + " + emittedTerms.join(" + ") : "");
        const finalEqHtml = leftHtml + " → " + renderNuclideHtml(dA, dZ, daughterEl.symbol) + (emittedTerms.length ? " + " + emittedTerms.join(" + ") : "");

        out.classList.remove("error");
        out.innerHTML =
          '<div style="font-size:0.98rem;font-weight:700;margin-bottom:8px;overflow-x:auto;">' + finalEqHtml + "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Final Nuclide</div><div class="res-metric-val">' + renderNuclideHtml(dA, dZ, daughterEl.symbol) + '</div><div class="res-metric-sub">' + daughterEl.name + " (Z = " + dZ + ")</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Conservation</div><div class="res-metric-val" style="font-size:0.84rem;">A = ' + dA + " • Z = " + dZ + '</div><div class="res-metric-sub">N = ' + (dA - dZ) + " neutrons</div></div>" +
          "</div>" +
          '<details class="res-note" style="cursor:pointer;">' +
            '<summary style="font-weight:700;color:var(--cmp-heading, #8A1538);user-select:none;">Step-by-Step Solution</summary>' +
            '<ol class="protocol-steps" style="margin-top:6px;">' +
              "<li><strong>Set up equation:</strong> " + setupEqHtml + "</li>" +
              "<li><strong>Solve for A (top):</strong> <span class='mono'>" + parent.A + " = A" + (aTermsStr.length ? " + " + aTermsStr.join(" + ") : "") + " ⇒ <strong>A = " + dA + "</strong></span></li>" +
              "<li><strong>Solve for Z (bottom):</strong> <span class='mono'>" + parent.Z + (cEc > 0 ? " + " + (cEc > 1 ? cEc + "(−1)" : "(−1)") : "") + " = Z" + (zTermsStr.length ? " + " + zTermsStr.join(" + ") : "") + " ⇒ <strong>Z = " + dZ + "</strong></span></li>" +
              "<li><strong>Identify element:</strong> Atomic number <strong>" + dZ + "</strong> is <strong>" + daughterEl.name + " (" + daughterEl.symbol + ")</strong>.</li>" +
            "</ol>" +
          "</details>";

        if (logIt) logCalculation("Nuclear Decay", parent.A + parent.sym + " → " + dA + daughterEl.symbol);
      } else {
        const eqStr = document.getElementById("nucEqInput")?.value || "";
        const halves = eqStr.split(/->|=>|→|=/);
        if (halves.length !== 2) {
          out.classList.add("error");
          out.textContent = "Separate reactants and products with '->' or '='.";
          return;
        }
        const lRaw = splitNuclearSide(halves[0]), rRaw = splitNuclearSide(halves[1]);
        if (!lRaw.length || !rRaw.length) {
          out.classList.add("error");
          out.textContent = "Provide both reactant and product nuclides.";
          return;
        }

        const lParsed = [], rParsed = [];
        for (let i = 0; i < lRaw.length; i++) {
          const t = parseNuclearToken(lRaw[i]);
          if (!t) { out.classList.add("error"); out.textContent = "Unrecognized nuclear term: " + lRaw[i]; return; }
          lParsed.push(t);
        }
        for (let i = 0; i < rRaw.length; i++) {
          const t = parseNuclearToken(rRaw[i]);
          if (!t) { out.classList.add("error"); out.textContent = "Unrecognized nuclear term: " + rRaw[i]; return; }
          rParsed.push(t);
        }

        const unks = [];
        lParsed.forEach(function(t) { if (t.isUnknownNuclide || t.isUnknownCoeff) unks.push({ side: "L", term: t }); });
        rParsed.forEach(function(t) { if (t.isUnknownNuclide || t.isUnknownCoeff) unks.push({ side: "R", term: t }); });
        if (unks.length > 1) {
          out.classList.add("error");
          out.textContent = "Include at most one unknown '?' term.";
          return;
        }

        let sumAL = 0, sumZL = 0, sumAR = 0, sumZR = 0;
        lParsed.forEach(function(t) { if (!t.isUnknownNuclide && !t.isUnknownCoeff) { sumAL += t.coeff * t.A; sumZL += t.coeff * t.Z; } });
        rParsed.forEach(function(t) { if (!t.isUnknownNuclide && !t.isUnknownCoeff) { sumAR += t.coeff * t.A; sumZR += t.coeff * t.Z; } });

        let ansLabel = "Balanced!";
        if (unks.length === 1) {
          const u = unks[0];
          const reqA = u.side === "R" ? (sumAL - sumAR) : (sumAR - sumAL);
          const reqZ = u.side === "R" ? (sumZL - sumZR) : (sumZR - sumZL);
          if (u.term.isUnknownNuclide) {
            const solvedHtml = formatSolvedDaughterHtml(reqA, reqZ);
            if (!solvedHtml) {
              out.classList.add("error");
              out.textContent = "Solved missing term (A=" + reqA + ", Z=" + reqZ + ") is not a valid nuclide/particle.";
              return;
            }
            u.term.solvedHtml = solvedHtml;
            ansLabel = "Missing: " + solvedHtml;
          } else {
            let k = null;
            if (u.term.A !== 0) k = reqA / u.term.A;
            else if (u.term.Z !== 0) k = reqZ / u.term.Z;
            if (!(k > 0 && Math.abs(k - Math.round(k)) < 1e-6) || Math.round(k) * u.term.A !== reqA || Math.round(k) * u.term.Z !== reqZ) {
              out.classList.add("error");
              out.textContent = "No positive integer coefficient for '" + u.term.sym + "' balances both A and Z.";
              return;
            }
            u.term.coeff = Math.round(k);
            ansLabel = "Coeff = " + u.term.coeff + " (" + u.term.coeff + " " + renderNuclideHtml(u.term.A, u.term.Z, u.term.sym) + ")";
          }
        } else if (sumAL !== sumAR || sumZL !== sumZR) {
          out.classList.add("error");
          out.textContent = "Unbalanced: Left (A=" + sumAL + ", Z=" + sumZL + ") ≠ Right (A=" + sumAR + ", Z=" + sumZR + ").";
          return;
        }

        function fmtList(arr) {
          return arr.map(function(t) {
            if (t.solvedHtml) return t.solvedHtml;
            const nH = renderNuclideHtml(t.A, t.Z, t.sym);
            return t.coeff > 1 ? (t.coeff + " " + nH) : nH;
          }).join(" + ");
        }
        const fullHtml = fmtList(lParsed) + " → " + fmtList(rParsed);

        out.classList.remove("error");
        out.innerHTML =
          '<div style="font-size:0.96rem;font-weight:700;margin-bottom:8px;overflow-x:auto;">' + fullHtml + "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Solved Result</div><div class="res-metric-val" style="font-size:0.88rem;">' + ansLabel + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Balance Check</div><div class="res-metric-val" style="font-size:0.84rem;">A = ' + Math.max(sumAL, sumAR) + " • Z = " + Math.max(sumZL, sumZR) + "</div></div>" +
          "</div>";

        if (logIt) logCalculation("Nuclear Equation", eqStr + " | " + ansLabel.replace(/<[^>]+>/g, ""));
      }
    }

    function setupNuclearBalancer() {
      onEl("nucModeSelect", "change", function() {
        const isSer = document.getElementById("nucModeSelect").value === "series";
        document.getElementById("nucSeriesBox").style.display = isSer ? "block" : "none";
        document.getElementById("nucGeneralBox").style.display = isSer ? "none" : "block";
        runNuclearCalc(false);
      });
      ["nucParentIn", "nucCntAlpha", "nucCntBetaM", "nucCntBetaP", "nucCntGamma", "nucCntN", "nucCntP", "nucCntEc", "nucEqInput"].forEach(function(id) {
        onEl(id, "input", function() { runNuclearCalc(false); });
      });
      document.querySelectorAll(".nuc-series-preset").forEach(function(btn) {
        btn.addEventListener("click", function() {
          document.getElementById("nucModeSelect").value = "series";
          document.getElementById("nucSeriesBox").style.display = "block";
          document.getElementById("nucGeneralBox").style.display = "none";
          document.getElementById("nucParentIn").value = btn.dataset.parent;
          document.getElementById("nucCntAlpha").value = btn.dataset.a;
          document.getElementById("nucCntBetaM").value = btn.dataset.bm;
          document.getElementById("nucCntBetaP").value = btn.dataset.bp;
          document.getElementById("nucCntGamma").value = btn.dataset.g;
          document.getElementById("nucCntN").value = btn.dataset.n;
          document.getElementById("nucCntP").value = btn.dataset.p;
          document.getElementById("nucCntEc").value = btn.dataset.ec;
          runNuclearCalc(true);
        });
      });
      document.querySelectorAll(".nuc-gen-preset").forEach(function(btn) {
        btn.addEventListener("click", function() {
          document.getElementById("nucModeSelect").value = "general";
          document.getElementById("nucSeriesBox").style.display = "none";
          document.getElementById("nucGeneralBox").style.display = "block";
          document.getElementById("nucEqInput").value = btn.dataset.eq;
          runNuclearCalc(true);
        });
      });
      onEl("calcNuclearBtn", "click", function() { runNuclearCalc(true); });
      runNuclearCalc(false);
    }

    setupSlaterRulesCalc();
    setupNuclearBalancer();

    const LATIMER_PRESETS = {
      mn_acid: [
        { sp: "MnO4-", ox: 7, eNext: 0.56 },
        { sp: "MnO4^2-", ox: 6, eNext: 2.26 },
        { sp: "MnO2", ox: 4, eNext: 0.95 },
        { sp: "Mn3+", ox: 3, eNext: 1.51 },
        { sp: "Mn2+", ox: 2, eNext: -1.18 },
        { sp: "Mn", ox: 0, eNext: null }
      ],
      mn_base: [
        { sp: "MnO4-", ox: 7, eNext: 0.56 },
        { sp: "MnO4^2-", ox: 6, eNext: 0.60 },
        { sp: "MnO2", ox: 4, eNext: 0.15 },
        { sp: "Mn2O3", ox: 3, eNext: -0.25 },
        { sp: "Mn(OH)2", ox: 2, eNext: -1.56 },
        { sp: "Mn", ox: 0, eNext: null }
      ],
      cl_acid: [
        { sp: "ClO4-", ox: 7, eNext: 1.20 },
        { sp: "ClO3-", ox: 5, eNext: 1.18 },
        { sp: "HClO2", ox: 3, eNext: 1.67 },
        { sp: "HClO", ox: 1, eNext: 1.63 },
        { sp: "Cl2", ox: 0, eNext: 1.36 },
        { sp: "Cl-", ox: -1, eNext: null }
      ],
      cl_base: [
        { sp: "ClO4-", ox: 7, eNext: 0.37 },
        { sp: "ClO3-", ox: 5, eNext: 0.30 },
        { sp: "ClO2-", ox: 3, eNext: 0.68 },
        { sp: "ClO-", ox: 1, eNext: 0.42 },
        { sp: "Cl2", ox: 0, eNext: 1.36 },
        { sp: "Cl-", ox: -1, eNext: null }
      ],
      cr_acid: [
        { sp: "Cr2O7^2-", ox: 6, eNext: 1.33 },
        { sp: "Cr3+", ox: 3, eNext: -0.41 },
        { sp: "Cr2+", ox: 2, eNext: -0.91 },
        { sp: "Cr", ox: 0, eNext: null }
      ],
      fe_acid: [
        { sp: "FeO4^2-", ox: 6, eNext: 2.20 },
        { sp: "Fe3+", ox: 3, eNext: 0.771 },
        { sp: "Fe2+", ox: 2, eNext: -0.440 },
        { sp: "Fe", ox: 0, eNext: null }
      ],
      cu_acid: [
        { sp: "Cu2+", ox: 2, eNext: 0.153 },
        { sp: "Cu+", ox: 1, eNext: 0.520 },
        { sp: "Cu", ox: 0, eNext: null }
      ],
      v_acid: [
        { sp: "VO2+", ox: 5, eNext: 1.00 },
        { sp: "VO2+", ox: 4, eNext: 0.34, labelOverride: "VO²⁺" },
        { sp: "V3+", ox: 3, eNext: -0.26 },
        { sp: "V2+", ox: 2, eNext: -1.13 },
        { sp: "V", ox: 0, eNext: null }
      ],
      n_acid: [
        { sp: "NO3-", ox: 5, eNext: 0.80 },
        { sp: "N2O4", ox: 4, eNext: 1.07 },
        { sp: "HNO2", ox: 3, eNext: 1.00 },
        { sp: "NO", ox: 2, eNext: 1.59 },
        { sp: "N2O", ox: 1, eNext: 1.77 },
        { sp: "N2", ox: 0, eNext: -1.87 },
        { sp: "NH3OH+", ox: -1, eNext: 1.41 },
        { sp: "N2H5+", ox: -2, eNext: 1.28 },
        { sp: "NH4+", ox: -3, eNext: null }
      ]
    };

    let latSteps = JSON.parse(JSON.stringify(LATIMER_PRESETS.mn_acid));

    function latStepHtml(step) {
      return step.labelOverride ? escapeHtml(step.labelOverride) : formatIonHtml(step.sp);
    }

    function latStepText(step) {
      if (step.labelOverride) return step.labelOverride;
      const raw = String(step.sp || "").trim();
      const caretM = raw.match(/^(.+?)\^(\d*[+-])$/);
      if (caretM) return formatChemFormula(caretM[1]) + toSuperscriptStr(caretM[2]);
      const monoM = raw.match(/^([A-Z][a-z]?)([2-7])([+-])$/);
      if (monoM && ELEMENT_BY_SYMBOL[monoM[1]]) return monoM[1] + toSuperscriptStr(monoM[2] + monoM[3]);
      const tailM = raw.match(/^(.+?)([+-])$/);
      if (tailM) return formatChemFormula(tailM[1]) + toSuperscriptStr(tailM[2]);
      return formatChemFormula(raw);
    }

    function renderLatCustomTable() {
      const tb = document.getElementById("latCustomTbody");
      if (!tb) return;
      tb.innerHTML = latSteps.map(function(st, idx) {
        const isLast = idx === latSteps.length - 1;
        return "<tr>" +
          '<td><input type="text" class="lat-ed-sp" data-idx="' + idx + '" value="' + escapeHtml(st.sp) + '"></td>' +
          '<td><input type="number" class="lat-ed-ox" data-idx="' + idx + '" step="1" value="' + st.ox + '"></td>' +
          "<td>" + (isLast ? '<span class="mono" style="color:var(--text-muted);">—</span>' : '<input type="number" class="lat-ed-e" data-idx="' + idx + '" step="0.01" value="' + st.eNext + '">') + "</td>" +
        "</tr>";
      }).join("");

      tb.querySelectorAll(".lat-ed-sp").forEach(function(inp) {
        inp.addEventListener("input", function() {
          const i = parseInt(inp.dataset.idx, 10);
          latSteps[i].sp = inp.value;
          delete latSteps[i].labelOverride;
          document.getElementById("latPresetSel").value = "custom";
          syncLatSkipSelects(true);
          runLatimerFrost(false);
        });
      });
      tb.querySelectorAll(".lat-ed-ox").forEach(function(inp) {
        inp.addEventListener("input", function() {
          const i = parseInt(inp.dataset.idx, 10);
          latSteps[i].ox = parseFloat(inp.value) || 0;
          document.getElementById("latPresetSel").value = "custom";
          syncLatSkipSelects(true);
          runLatimerFrost(false);
        });
      });
      tb.querySelectorAll(".lat-ed-e").forEach(function(inp) {
        inp.addEventListener("input", function() {
          const i = parseInt(inp.dataset.idx, 10);
          latSteps[i].eNext = parseFloat(inp.value) || 0;
          document.getElementById("latPresetSel").value = "custom";
          runLatimerFrost(false);
        });
      });
    }

    function syncLatSkipSelects(keepSelection) {
      const sSel = document.getElementById("latStartSel");
      const eSel = document.getElementById("latEndSel");
      if (!sSel || !eSel) return;
      const prevS = keepSelection ? sSel.value : "0";
      const prevE = keepSelection ? eSel.value : String(Math.max(1, latSteps.length - 1));
      const opts = latSteps.map(function(st, i) {
        return '<option value="' + i + '">' + latStepText(st) + " (" + (st.ox > 0 ? "+" : "") + st.ox + ")</option>";
      }).join("");
      sSel.innerHTML = opts;
      eSel.innerHTML = opts;
      sSel.value = prevS && parseInt(prevS, 10) < latSteps.length ? prevS : "0";
      eSel.value = prevE && parseInt(prevE, 10) < latSteps.length ? prevE : String(Math.max(1, latSteps.length - 1));
    }

    function runLatimerFrost(logIt) {
      const chainEl = document.getElementById("latChainDisplay");
      const frostEl = document.getElementById("latFrostSvgBox");
      const outEl = document.getElementById("latResultBox");
      const sSel = document.getElementById("latStartSel");
      const eSel = document.getElementById("latEndSel");
      if (!chainEl || !frostEl || !outEl || latSteps.length < 2) return;

      // 1. Compute Frost Y-values (DeltaG°/F relative to Ox = 0)
      const frostY = new Array(latSteps.length).fill(0);
      let zeroIdx = latSteps.findIndex(function(st) { return st.ox === 0; });
      if (zeroIdx === -1) zeroIdx = latSteps.length - 1;
      for (let i = zeroIdx - 1; i >= 0; i--) {
        const dn = latSteps[i].ox - latSteps[i + 1].ox;
        frostY[i] = frostY[i + 1] + dn * Number(latSteps[i].eNext || 0);
      }
      for (let i = zeroIdx + 1; i < latSteps.length; i++) {
        const dn = latSteps[i - 1].ox - latSteps[i].ox;
        frostY[i] = frostY[i - 1] - dn * Number(latSteps[i - 1].eNext || 0);
      }

      // 2. Andrew's Monotone Chain — Lower Convex Hull (global thermodynamic stability envelope)
      const sortedPts = latSteps.map(function(st, i) {
        return { ox: st.ox, y: frostY[i], idx: i };
      }).sort(function(a, b) { return a.ox - b.ox; });

      const lowerHull = [];
      sortedPts.forEach(function(pt) {
        while (lowerHull.length >= 2) {
          const a = lowerHull[lowerHull.length - 2];
          const b = lowerHull[lowerHull.length - 1];
          const cross = (b.ox - a.ox) * (pt.y - a.y) - (b.y - a.y) * (pt.ox - a.ox);
          if (cross <= 1e-9) lowerHull.pop();
          else break;
        }
        lowerHull.push(pt);
      });

      function lowerHullYAt(oxVal) {
        if (lowerHull.length < 2) return frostY[0];
        for (let k = 0; k < lowerHull.length - 1; k++) {
          const p1 = lowerHull[k], p2 = lowerHull[k + 1];
          if (oxVal >= p1.ox - 1e-9 && oxVal <= p2.ox + 1e-9) {
            const t = Math.abs(p2.ox - p1.ox) < 1e-9 ? 0 : (oxVal - p1.ox) / (p2.ox - p1.ox);
            return p1.y + t * (p2.y - p1.y);
          }
        }
        return oxVal <= lowerHull[0].ox ? lowerHull[0].y : lowerHull[lowerHull.length - 1].y;
      }

      // Flag any species strictly above the lower convex hull as unstable to disproportionation
      const dispFlags = latSteps.map(function(st, i) {
        if (i === 0 || i === latSteps.length - 1) return false;
        return (frostY[i] - lowerHullYAt(st.ox)) > 1e-4;
      });

      // 3. Render horizontal Latimer chain
      const chainParts = [];
      latSteps.forEach(function(st, i) {
        const isDisp = dispFlags[i];
        const boxStyle = isDisp
          ? "border:1.5px solid #d97706;background:rgba(217,119,6,0.12);"
          : "border:1px solid var(--border-color);background:var(--bg-primary);";
        chainParts.push(
          '<div style="display:inline-flex;flex-direction:column;align-items:center;padding:5px 10px;border-radius:7px;' + boxStyle + '">' +
            '<span style="font-size:0.86rem;font-weight:800;">' + latStepHtml(st) + "</span>" +
            '<span class="mono" style="font-size:0.65rem;color:var(--text-muted);display:inline-flex;align-items:center;gap:3px;">' +
              (st.ox > 0 ? "+" : "") + st.ox +
              (isDisp ? (' <span style="color:#d97706;">' + UI_ICONS.alertTriangle.replace('class="ui-icon"', 'class="ui-icon" style="width:10px;height:10px;"') + "</span>") : "") +
            "</span>" +
          "</div>"
        );
        if (i < latSteps.length - 1) {
          const eVal = Number(st.eNext || 0);
          chainParts.push(
            '<div style="display:inline-flex;flex-direction:column;align-items:center;min-width:54px;margin:0 6px;">' +
              '<span class="mono" style="font-size:0.71rem;font-weight:700;color:var(--brand-green);margin-bottom:2px;">' + (eVal >= 0 ? "+" : "") + eVal.toFixed(2) + " V</span>" +
              '<svg class="ui-icon" viewBox="0 0 36 12" style="width:36px;height:12px;color:var(--text-muted);" aria-hidden="true"><line x1="2" y1="6" x2="32" y2="6"/><polyline points="27 2 33 6 27 10"/></svg>' +
            "</div>"
          );
        }
      });
      chainEl.style.display = "flex";
      chainEl.innerHTML = '<div style="display:inline-flex;align-items:center;min-width:max-content;margin:0 auto;">' + chainParts.join("") + "</div>";
      
      // 4. Compute skip-step reduction potential
      const idxA = parseInt(sSel ? sSel.value : "0", 10) || 0;
      const idxB = parseInt(eSel ? eSel.value : String(latSteps.length - 1), 10);
      const loIdx = Math.min(idxA, idxB), hiIdx = Math.max(idxA, idxB);

      let sumNE = 0, sumN = 0;
      for (let i = loIdx; i < hiIdx; i++) {
        const dn = latSteps[i].ox - latSteps[i + 1].ox;
        const ev = Number(latSteps[i].eNext || 0);
        sumNE += dn * ev;
        sumN += dn;
      }
      const eSkip = sumN !== 0 ? (sumNE / sumN) : 0;
      const dGkJ = -(Math.abs(sumN) * 96.485332 * eSkip);
      const dispNames = latSteps.filter(function(_, i) { return dispFlags[i]; }).map(latStepHtml);

      outEl.classList.remove("error");
      if (loIdx === hiIdx || sumN === 0) {
        outEl.innerHTML = '<div class="res-note" style="margin-top:0;border-top:none;">Select two different oxidation states to compute a skip-step potential.</div>';
      } else {
        outEl.innerHTML =
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label" style="text-transform:none;">' + latStepHtml(latSteps[loIdx]) + " → " + latStepHtml(latSteps[hiIdx]) + '</div><div class="res-metric-val">' + (eSkip >= 0 ? "+" : "") + eSkip.toFixed(3) + ' V</div><div class="res-metric-sub">n = ' + Math.abs(sumN) + " e⁻ • ΔG° = " + dGkJ.toFixed(1) + " kJ/mol</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Disproportionation</div><div class="res-metric-val" style="font-size:0.82rem;">' + (dispNames.length ? dispNames.join(", ") : "None") + '</div><div class="res-metric-sub">' + (dispNames.length ? "Above Lower Convex Hull" : "All states on stability envelope") + "</div></div>" +
          "</div>";
        if (logIt) logCalculation("Latimer / Frost", latStepText(latSteps[loIdx]) + " → " + latStepText(latSteps[hiIdx]) + ": E° = " + eSkip.toFixed(3) + " V");
      }

      // 5. Render Frost Diagram SVG + Lower Convex Hull Stability Envelope
      let minOx = Infinity, maxOx = -Infinity, minY = Infinity, maxY = -Infinity;
      let sinkIdx = 0;
      latSteps.forEach(function(st, i) {
        if (st.ox < minOx) minOx = st.ox;
        if (st.ox > maxOx) maxOx = st.ox;
        if (frostY[i] < minY) { minY = frostY[i]; sinkIdx = i; }
        if (frostY[i] > maxY) maxY = frostY[i];
      });
      minY = Math.min(0, minY) - 0.6;
      maxY = Math.max(0.5, maxY) + 0.8;
      const oxSpan = Math.max(1, maxOx - minOx);
      const ySpan = Math.max(1, maxY - minY);

      const W = 460, H = 310, pL = 46, pR = 24, pT = 22, pB = 34, pw = W - pL - pR, ph = H - pT - pB;
      const padOx = oxSpan * 0.05;
      const toX = function(ox) { return pL + ((ox - (minOx - padOx)) / (oxSpan + 2 * padOx)) * pw; };
      const toY = function(yv) { return pT + ph - ((yv - minY) / ySpan) * ph; };
      const fg = ptState.darkMode ? "#cbd5e1" : "#334155";
      const gridCol = ptState.darkMode ? "rgba(148,163,184,0.18)" : "rgba(100,116,139,0.2)";

      const svgParts = [];
      for (let g = 0; g <= 4; g++) {
        const yv = minY + (ySpan / 4) * g, yy = toY(yv);
        svgParts.push('<line x1="' + pL + '" y1="' + yy.toFixed(1) + '" x2="' + (pL + pw) + '" y2="' + yy.toFixed(1) + '" stroke="' + gridCol + '"/>');
        svgParts.push('<text x="' + (pL - 6) + '" y="' + (yy + 3).toFixed(1) + '" text-anchor="end" font-size="9" fill="' + fg + '">' + yv.toFixed(1) + "</text>");
      }
      if (minY < 0 && maxY > 0) {
        svgParts.push('<line x1="' + pL + '" y1="' + toY(0).toFixed(1) + '" x2="' + (pL + pw) + '" y2="' + toY(0).toFixed(1) + '" stroke="' + fg + '" stroke-opacity="0.45" stroke-dasharray="3,2"/>');
      }

      if (lowerHull.length >= 2) {
        const hullPoly = lowerHull.map(function(p) { return toX(p.ox).toFixed(1) + "," + toY(p.y).toFixed(1); }).join(" ");
        svgParts.push('<polyline fill="none" stroke="#16a34a" stroke-width="1.8" stroke-dasharray="5,3" points="' + hullPoly + '"/>');
      }

      const poly = latSteps.map(function(st, i) { return toX(st.ox).toFixed(1) + "," + toY(frostY[i]).toFixed(1); }).join(" ");
      svgParts.push('<polyline fill="none" stroke="#2563eb" stroke-width="2.4" points="' + poly + '"/>');

      latSteps.forEach(function(st, i) {
        const cx = toX(st.ox), cy = toY(frostY[i]);
        const col = dispFlags[i] ? "#d97706" : (i === sinkIdx ? "#16a34a" : "#2563eb");
        svgParts.push('<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="4.6" fill="' + col + '" stroke="' + (ptState.darkMode ? "#0b1120" : "#fff") + '" stroke-width="1.4"/>');
        // Place labels above peaks/outer edges and below valleys to avoid overlapping curve lines
        const placeAbove = dispFlags[i] || i === 0 || (i !== sinkIdx && cy < pT + ph * 0.45);
        const lblY = placeAbove ? (cy - 9) : (cy + 15);
        svgParts.push('<text x="' + cx.toFixed(1) + '" y="' + Math.max(12, Math.min(pT + ph - 4, lblY)).toFixed(1) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="' + fg + '">' + escapeHtml(latStepText(st)) + "</text>");
        svgParts.push('<text x="' + cx.toFixed(1) + '" y="' + (pT + ph + 14) + '" text-anchor="middle" font-size="8.5" fill="' + fg + '">' + st.ox + "</text>");
      });

      svgParts.push('<text x="' + (pL + pw / 2) + '" y="' + (H - 4) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="' + fg + '">Oxidation State (N)</text>');
      svgParts.push('<text x="12" y="' + (pT + ph / 2) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="' + fg + '" transform="rotate(-90 12 ' + (pT + ph / 2) + ')">nE° (V)</text>');
      svgParts.push('<text x="' + (pL + 4) + '" y="12" font-size="9" font-weight="700" fill="#16a34a">--- Lower Hull • Sink: ' + escapeHtml(latStepText(latSteps[sinkIdx])) + "</text>");

      frostEl.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" style="width:100%;height:100%;max-width:none;max-height:380px;">' + svgParts.join("") + "</svg>";
    }

    // Pourbaix (Eh-pH) Thermodynamic Models (298.15 K; Phi = Eref - z*E - 0.05916*h*pH + (solid ? 0 : 0.05916*logA))
    const POURBAIX_SYSTEMS = {
      fe: {
        name: "Fe – H₂O",
        eMin: -1.4, eMax: 2.0,
        species: [
          { label: "Fe",       z: 0,     h: 0,     Eref: 0.000,  isSolid: true,  role: "Immune (Metal)" },
          { label: "Fe²⁺",     z: 2,     h: 0,     Eref: -0.880, isSolid: false, role: "Corrosion (Soluble)" },
          { label: "Fe³⁺",     z: 3,     h: 0,     Eref: -0.109, isSolid: false, role: "Corrosion (Soluble)" },
          { label: "Fe₃O₄",    z: 8 / 3, h: 8 / 3, Eref: -0.227, isSolid: true,  role: "Passivation (Oxide)" },
          { label: "Fe₂O₃",    z: 3,     h: 3,     Eref: -0.152, isSolid: true,  role: "Passivation (Oxide)" },
          { label: "FeO₄²⁻",   z: 6,     h: 8,     Eref: 6.491,  isSolid: false, role: "Corrosion (Soluble)" }
        ]
      },
      cu: {
        name: "Cu – H₂O",
        eMin: -1.0, eMax: 1.6,
        species: [
          { label: "Cu",       z: 0, h: 0, Eref: 0.000, isSolid: true,  role: "Immune (Metal)" },
          { label: "Cu²⁺",     z: 2, h: 0, Eref: 0.674, isSolid: false, role: "Corrosion (Soluble)" },
          { label: "Cu₂O",     z: 1, h: 1, Eref: 0.471, isSolid: true,  role: "Passivation (Oxide)" },
          { label: "CuO",      z: 2, h: 2, Eref: 1.127, isSolid: true,  role: "Passivation (Oxide)" },
          { label: "CuO₂²⁻",   z: 2, h: 4, Eref: 3.008, isSolid: false, role: "Corrosion (Soluble)" }
        ]
      },
      mn: {
        name: "Mn – H₂O",
        eMin: -1.8, eMax: 2.2,
        species: [
          { label: "Mn",       z: 0,     h: 0,     Eref: 0.000,  isSolid: true,  role: "Immune (Metal)" },
          { label: "Mn²⁺",     z: 2,     h: 0,     Eref: -2.360, isSolid: false, role: "Corrosion (Soluble)" },
          { label: "Mn(OH)₂",  z: 2,     h: 2,     Eref: -1.461, isSolid: true,  role: "Passivation (Hydroxide)" },
          { label: "Mn₃O₄",    z: 8 / 3, h: 8 / 3, Eref: -1.144, isSolid: true,  role: "Passivation (Oxide)" },
          { label: "Mn₂O₃",    z: 3,     h: 3,     Eref: -0.917, isSolid: true,  role: "Passivation (Oxide)" },
          { label: "MnO₂",     z: 4,     h: 4,     Eref: 0.098,  isSolid: true,  role: "Passivation (Oxide)" },
          { label: "MnO₄⁻",    z: 7,     h: 8,     Eref: 5.175,  isSolid: false, role: "Corrosion (Soluble)" }
        ]
      },
      cr: {
        name: "Cr – H₂O",
        eMin: -1.6, eMax: 2.0,
        species: [
          { label: "Cr",       z: 0, h: 0, Eref: 0.000,  isSolid: true,  role: "Immune (Metal)" },
          { label: "Cr²⁺",     z: 2, h: 0, Eref: -1.820, isSolid: false, role: "Corrosion (Soluble)" },
          { label: "Cr³⁺",     z: 3, h: 0, Eref: -2.230, isSolid: false, role: "Corrosion (Soluble)" },
          { label: "Cr(OH)₃",  z: 3, h: 3, Eref: -1.698, isSolid: true,  role: "Passivation (Hydroxide)" },
          { label: "CrO₂⁻",    z: 3, h: 4, Eref: -0.633, isSolid: false, role: "Corrosion (Soluble)" },
          { label: "HCrO₄⁻",   z: 6, h: 7, Eref: 1.820,  isSolid: false, role: "Corrosion (Soluble)" },
          { label: "CrO₄²⁻",   z: 6, h: 8, Eref: 2.205,  isSolid: false, role: "Corrosion (Soluble)" }
        ]
      },
      al: {
        name: "Al – H₂O",
        eMin: -2.2, eMax: 1.4,
        species: [
          { label: "Al",       z: 0, h: 0, Eref: 0.000,  isSolid: true,  role: "Immune (Metal)" },
          { label: "Al³⁺",     z: 3, h: 0, Eref: -4.986, isSolid: false, role: "Corrosion (Soluble)" },
          { label: "Al(OH)₃",  z: 3, h: 3, Eref: -4.483, isSolid: true,  role: "Passivation (Hydroxide)" },
          { label: "AlO₂⁻",    z: 3, h: 4, Eref: -3.619, isSolid: false, role: "Corrosion (Soluble)" }
        ]
      }
    };

    function getPourbaixWinner(sys, ph, eh, logAct) {
      let bestIdx = 0, bestPhi = Infinity;
      sys.species.forEach(function(sp, idx) {
        const phi = sp.Eref - sp.z * eh - 0.05916 * sp.h * ph + (sp.isSolid ? 0 : 0.05916 * logAct);
        if (phi < bestPhi) { bestPhi = phi; bestIdx = idx; }
      });
      return bestIdx;
    }

    function runPourbaix(logIt) {
      const sysKey = document.getElementById("pbxSysSel")?.value || "fe";
      const logAct = parseFloat(document.getElementById("pbxActSel")?.value) || -6;
      const qPh = Math.max(0, Math.min(14, parseFloat(document.getElementById("pbxPhIn")?.value) || 7.0));
      const sys = POURBAIX_SYSTEMS[sysKey] || POURBAIX_SYSTEMS.fe;
      const qEh = Math.max(sys.eMin, Math.min(sys.eMax, parseFloat(document.getElementById("pbxEhIn")?.value) || 0.2));
      const out = document.getElementById("pbxResultBox");
      const canvas = document.getElementById("pbxCanvas");
      if (!out || !canvas) return;

      const winIdx = getPourbaixWinner(sys, qPh, qEh, logAct);
      const winSp = sys.species[winIdx];
      const eO2 = 1.229 - 0.05916 * qPh;
      const eH2 = -0.05916 * qPh;
      const waterNote = qEh > eO2 ? "Above O₂ line (oxidizes H₂O → O₂↑)" : (qEh < eH2 ? "Below H₂ line (reduces H⁺ → H₂↑)" : "Inside H₂O stability window");

      out.classList.remove("error");
      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Predominant Species</div><div class="res-metric-val">' + escapeHtml(winSp.label) + '</div><div class="res-metric-sub">' + winSp.role + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Conditions</div><div class="res-metric-val" style="font-size:0.84rem;">pH ' + qPh.toFixed(1) + " • " + qEh.toFixed(2) + ' V</div><div class="res-metric-sub">' + waterNote + "</div></div>" +
        "</div>";

      if (logIt) logCalculation("Pourbaix (" + sys.name + ")", "pH " + qPh.toFixed(1) + ", Eₕ " + qEh.toFixed(2) + " V → " + winSp.label + " (" + winSp.role + ")");

      // Render Pourbaix predominance map on Canvas
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const boxH = canvas.parentElement ? canvas.parentElement.clientHeight - 16 : 300;
      const cssW = canvas.clientWidth || 400, cssH = Math.max(295, boxH);
      canvas.style.height = cssH + "px";
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const pL = 44, pR = 14, pT = 16, pB = 30, pw = cssW - pL - pR, ph = cssH - pT - pB;
      const eSpan = sys.eMax - sys.eMin;
      const toX = function(p) { return pL + (p / 14) * pw; };
      const toY = function(e) { return pT + ph - ((e - sys.eMin) / eSpan) * ph; };

      const roleColors = ptState.darkMode
        ? { "Immune (Metal)": "rgba(100,116,139,0.28)", "Corrosion (Soluble)": "rgba(220,38,38,0.24)", "Passivation (Oxide)": "rgba(22,163,74,0.24)", "Passivation (Hydroxide)": "rgba(22,163,74,0.24)" }
        : { "Immune (Metal)": "rgba(100,116,139,0.18)", "Corrosion (Soluble)": "rgba(220,38,38,0.15)", "Passivation (Oxide)": "rgba(22,163,74,0.17)", "Passivation (Hydroxide)": "rgba(22,163,74,0.17)" };

      // Sutherland-Hodgman 2D Half-Plane Intersection for crisp Pourbaix predominance polygons
      function clipPolygonHalfPlane(poly, A, B, C) {
        if (!poly.length) return [];
        if (Math.abs(A) < 1e-12 && Math.abs(B) < 1e-12) return C <= 1e-9 ? poly : [];
        const out = [];
        for (let i = 0; i < poly.length; i++) {
          const p1 = poly[i];
          const p2 = poly[(i + 1) % poly.length];
          const d1 = A * p1.ph + B * p1.e + C;
          const d2 = A * p2.ph + B * p2.e + C;
          const in1 = d1 <= 1e-9;
          const in2 = d2 <= 1e-9;
          if (in1 && in2) {
            out.push(p2);
          } else if (in1 && !in2) {
            const t = d1 / (d1 - d2);
            out.push({ ph: p1.ph + t * (p2.ph - p1.ph), e: p1.e + t * (p2.e - p1.e) });
          } else if (!in1 && in2) {
            const t = d1 / (d1 - d2);
            out.push({ ph: p1.ph + t * (p2.ph - p1.ph), e: p1.e + t * (p2.e - p1.e) });
            out.push(p2);
          }
        }
        return out;
      }

      const centroids = sys.species.map(function() { return { ph: 0, e: 0, area: 0 }; });
      const boundaryStroke = ptState.darkMode ? "#cbd5e1" : "#334155";

      sys.species.forEach(function(spI, i) {
        let poly = [
          { ph: 0, e: sys.eMin },
          { ph: 14, e: sys.eMin },
          { ph: 14, e: sys.eMax },
          { ph: 0, e: sys.eMax }
        ];
        const aI = -0.05916 * spI.h;
        const bI = -spI.z;
        const cI = spI.Eref + (spI.isSolid ? 0 : 0.05916 * logAct);

        for (let j = 0; j < sys.species.length && poly.length >= 3; j++) {
          if (i === j) continue;
          const spJ = sys.species[j];
          const aJ = -0.05916 * spJ.h;
          const bJ = -spJ.z;
          const cJ = spJ.Eref + (spJ.isSolid ? 0 : 0.05916 * logAct);
          poly = clipPolygonHalfPlane(poly, aI - aJ, bI - bJ, cI - cJ);
        }

        if (poly.length < 3) return;

        let area2 = 0, cPh = 0, cE = 0;
        for (let k = 0; k < poly.length; k++) {
          const v1 = poly[k], v2 = poly[(k + 1) % poly.length];
          const cr = v1.ph * v2.e - v2.ph * v1.e;
          area2 += cr;
          cPh += (v1.ph + v2.ph) * cr;
          cE += (v1.e + v2.e) * cr;
        }
        const area = Math.abs(area2) / 2;
        if (area < 1e-4) return;
        centroids[i] = { ph: cPh / (3 * area2), e: cE / (3 * area2), area: area };

        ctx.beginPath();
        poly.forEach(function(pt, idx) {
          const x = toX(pt.ph), y = toY(pt.e);
          if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fillStyle = roleColors[spI.role] || "rgba(148,163,184,0.15)";
        ctx.fill();
        ctx.strokeStyle = boundaryStroke;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      });
      
      // Dotted H2O stability window (O2/H2O and H+/H2)
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(toX(0), toY(1.229)); ctx.lineTo(toX(14), toY(1.229 - 0.05916 * 14)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(toX(0), toY(0)); ctx.lineTo(toX(14), toY(-0.05916 * 14)); ctx.stroke();
      ctx.restore();

      const textCol = ptState.darkMode ? "#f8fafc" : "#0f172a";
      const gridCol = ptState.darkMode ? "rgba(148,163,184,0.22)" : "rgba(100,116,139,0.25)";
      ctx.strokeStyle = gridCol; ctx.lineWidth = 1.2; ctx.strokeRect(pL, pT, pw, ph);

      ctx.fillStyle = textCol; ctx.font = "600 9px Inter, sans-serif"; ctx.textAlign = "right";
      for (let e = Math.ceil(sys.eMin * 2) / 2; e <= sys.eMax; e += 0.5) {
        const y = toY(e);
        if (y >= pT && y <= pT + ph) ctx.fillText(e.toFixed(1), pL - 5, y + 3);
      }
      ctx.textAlign = "center";
      for (let p = 0; p <= 14; p += 2) ctx.fillText(String(p), toX(p), pT + ph + 13);
      ctx.font = "700 9.5px Inter, sans-serif";
      ctx.fillText("pH", pL + pw / 2, cssH - 4);
      ctx.save(); ctx.translate(11, pT + ph / 2); ctx.rotate(-Math.PI / 2); ctx.fillText("Eₕ (V vs SHE)", 0, 0); ctx.restore();

      // Species labels at exact polygon centroids
      ctx.font = "800 9.5px Inter, sans-serif";
      sys.species.forEach(function(sp, idx) {
        const c = centroids[idx];
        if (c.area < 0.35) return;
        ctx.fillStyle = textCol;
        ctx.fillText(sp.label, toX(c.ph), toY(c.e) + 3);
      });
      
      // Query point crosshair
      const qx = toX(qPh), qy = toY(qEh);
      ctx.fillStyle = "#d97706"; ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(qx, qy, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = "600 8.5px Inter, sans-serif";
      ctx.fillStyle = "#2563eb";
      ctx.fillText("--- H₂O window", pL + 5, 11);
      ctx.fillStyle = ptState.darkMode ? "#94a3b8" : "#475569"; ctx.fillText("■ Immune", pL + 84, 11);
      ctx.fillStyle = ptState.darkMode ? "#fca5a5" : "#dc2626"; ctx.fillText("■ Corrode", pL + 136, 11);
      ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#15803d"; ctx.fillText("■ Passivate", pL + 190, 11);
    }

    function setupRedoxDiagrams() {
      onEl("inorgRdTabLatimer", "click", function() {
        document.getElementById("inorgRdTabLatimer").classList.add("active");
        document.getElementById("inorgRdTabPourbaix").classList.remove("active");
        document.getElementById("inorgLatimerBox").style.display = "block";
        document.getElementById("inorgPourbaixBox").style.display = "none";
      });
      onEl("inorgRdTabPourbaix", "click", function() {
        document.getElementById("inorgRdTabPourbaix").classList.add("active");
        document.getElementById("inorgRdTabLatimer").classList.remove("active");
        document.getElementById("inorgPourbaixBox").style.display = "block";
        document.getElementById("inorgLatimerBox").style.display = "none";
        requestAnimationFrame(function() { runPourbaix(false); });
      });

      onEl("latPresetSel", "change", function(e) {
        if (LATIMER_PRESETS[e.target.value]) {
          latSteps = JSON.parse(JSON.stringify(LATIMER_PRESETS[e.target.value]));
          renderLatCustomTable();
          syncLatSkipSelects(false);
        } else {
          const det = document.getElementById("latCustomDetails");
          if (det) det.open = true;
        }
        runLatimerFrost(false);
      });
      onEl("latStartSel", "change", function() { runLatimerFrost(false); });
      onEl("latEndSel", "change", function() { runLatimerFrost(false); });
      onEl("latAddStepBtn", "click", function() {
        const last = latSteps[latSteps.length - 1];
        if (last) last.eNext = 0.00;
        latSteps.push({ sp: "X", ox: (last ? last.ox - 1 : 0), eNext: null });
        document.getElementById("latPresetSel").value = "custom";
        renderLatCustomTable();
        syncLatSkipSelects(true);
        runLatimerFrost(false);
      });
      onEl("latRemStepBtn", "click", function() {
        if (latSteps.length <= 2) return;
        latSteps.pop();
        latSteps[latSteps.length - 1].eNext = null;
        document.getElementById("latPresetSel").value = "custom";
        renderLatCustomTable();
        syncLatSkipSelects(true);
        runLatimerFrost(false);
      });
      onEl("calcLatimerBtn", "click", function() { runLatimerFrost(true); });

      ["pbxSysSel", "pbxActSel"].forEach(function(id) { onEl(id, "change", function() { runPourbaix(false); }); });
      ["pbxPhIn", "pbxEhIn"].forEach(function(id) { onEl(id, "input", function() { runPourbaix(false); }); });
      onEl("calcPourbaixBtn", "click", function() { runPourbaix(true); });

      const pbxCanvas = document.getElementById("pbxCanvas");
      if (pbxCanvas) {
        pbxCanvas.addEventListener("click", function(e) {
          const rect = pbxCanvas.getBoundingClientRect();
          const cssW = rect.width || 400, cssH = rect.height || 300;
          const pL = 44, pR = 14, pT = 16, pB = 30, pw = cssW - pL - pR, ph = cssH - pT - pB;
          const mx = e.clientX - rect.left, my = e.clientY - rect.top;
          if (mx < pL || mx > pL + pw || my < pT || my > pT + ph) return;
          const sysKey = document.getElementById("pbxSysSel")?.value || "fe";
          const sys = POURBAIX_SYSTEMS[sysKey] || POURBAIX_SYSTEMS.fe;
          const clickPh = Math.max(0, Math.min(14, ((mx - pL) / pw) * 14));
          const clickEh = Math.max(sys.eMin, Math.min(sys.eMax, sys.eMax - ((my - pT) / ph) * (sys.eMax - sys.eMin)));
          document.getElementById("pbxPhIn").value = clickPh.toFixed(1);
          document.getElementById("pbxEhIn").value = clickEh.toFixed(2);
          runPourbaix(false);
        });
      }

      renderLatCustomTable();
      syncLatSkipSelects(false);
      runLatimerFrost(false);
      runPourbaix(false);
    }

    setupRedoxDiagrams();

    function setupFocusPillGrid(pillsId, gridId, dataAttr, onShowCard) {
      const pills = document.getElementById(pillsId);
      const grid = document.getElementById(gridId);
      if (!pills || !grid) return function() {};
      const cards = Array.from(grid.children).filter(function(el) { return el.classList.contains("form-card"); });

      // Strip redundant "1. ", "2. " numbering prefixes from card headers
      cards.forEach(function(card) {
        const h4 = card.querySelector("h4");
        if (h4) h4.innerHTML = h4.innerHTML.replace(/^\s*\d+\.\s+/, "");
      });

      function activateCard(target) {
        const showAll = target === "all";
        grid.classList.toggle("focus-mode", !showAll);
        cards.forEach(function(card, idx) {
          card.style.display = (showAll || String(idx) === String(target)) ? "" : "none";
        });
        pills.querySelectorAll(".chip-btn").forEach(function(b) {
          b.classList.toggle("active", b.dataset[dataAttr] === String(target));
        });
        if (onShowCard) onShowCard(target);
        if (typeof window.refreshAllScrollCues === "function") requestAnimationFrame(window.refreshAllScrollCues);
      }

      pills.addEventListener("click", function(e) {
        const btn = e.target.closest(".chip-btn");
        if (btn && btn.dataset[dataAttr] !== undefined) activateCard(btn.dataset[dataAttr]);
      });

      activateCard("all");
      return activateCard;
    }

    const activatePchemCard = setupFocusPillGrid("pchemToolPills", "pchemCardsGrid", "pchemCard");
    const activateInorgCard = setupFocusPillGrid("inorgToolPills", "inorgCardsGrid", "inorgCard", function(target) {
      if ((target === "7" || target === "all") && document.getElementById("inorgPourbaixBox")?.style.display !== "none") {
        requestAnimationFrame(function() { runPourbaix(false); });
      }
    });
    window._activatePchemCard = activatePchemCard;
    window._activateInorgCard = activateInorgCard;

    function turnChipsIntoPresetSelect(container, labelPrefix) {
      if (!container || container.dataset.presetConverted) return;
      const chips = Array.from(container.querySelectorAll(".chip-btn"));
      if (chips.length < 4) return;
      container.dataset.presetConverted = "1";
      container.style.alignItems = "center";

      const lbl = document.createElement("span");
      lbl.style.cssText = "font-size:0.72rem;font-weight:700;color:var(--text-secondary);margin-right:2px;";
      lbl.textContent = labelPrefix + ":";

      const sel = document.createElement("select");
      sel.className = "input-box";
      sel.style.cssText = "width:auto;min-width:0;max-width:100%;padding:4px 8px;font-size:0.75rem;font-weight:700;";
      sel.setAttribute("aria-label", labelPrefix);

      const defOpt = document.createElement("option");
      defOpt.value = "";
      defOpt.textContent = "Select example...";
      sel.appendChild(defOpt);

      chips.forEach(function(ch, idx) {
        ch.style.display = "none";
        const opt = document.createElement("option");
        opt.value = String(idx);
        opt.textContent = ch.textContent.trim();
        sel.appendChild(opt);
      });

      sel.addEventListener("change", function() {
        const idx = parseInt(sel.value, 10);
        if (!isNaN(idx) && chips[idx]) chips[idx].click();
      });

      const card = container.closest(".form-card");
      if (card) {
        card.addEventListener("input", function(e) { if (e.target !== sel) sel.selectedIndex = 0; });
      }
      container.appendChild(lbl);
      container.appendChild(sel);
    }

    turnChipsIntoPresetSelect(document.getElementById("pchemGasPresetsWrap"), "Gas");
    turnChipsIntoPresetSelect(document.querySelector(".pchem-kohl-preset")?.parentElement, "Electrolyte");
    turnChipsIntoPresetSelect(document.querySelector(".pchem-diat-preset")?.parentElement, "Diatomic");
    turnChipsIntoPresetSelect(document.getElementById("inorgSsPresetsWrap"), "Crystal");
    turnChipsIntoPresetSelect(document.querySelector(".inorg-bh-preset")?.parentElement, "Salt");
    turnChipsIntoPresetSelect(document.getElementById("inorgPgPresetChips"), "Molecule");
    turnChipsIntoPresetSelect(document.querySelector(".slater-preset")?.parentElement, "Example");
    turnChipsIntoPresetSelect(document.querySelector(".nuc-series-preset")?.parentElement, "Decay");
    turnChipsIntoPresetSelect(document.querySelector(".nuc-gen-preset")?.parentElement, "Equation");

    function upgradeLiveSaveButtons() {
      const SAVE_TARGET_MAP = {
        calcBufferBtn: "bufferResult",
        calcMechBtn: "mechResultBox",
        calcCipBtn: "cipResultBox",
        calcFischerBtn: "fischResultBox",
        calcVhfBtn: "vhfResult",
        calcPchemQmBtn: "pchemQmResult"
      };

      const LIVE_SAVE_BTN_IDS = [
        "calcYieldBtn", "calcDilutionBtn", "calcSolidSolBtn", "calcBufferBtn",
        "convertUnitsBtn", "calcSfBtn", "calcMechBtn", "calcCipBtn", "calcFischerBtn",
        "calcMoistureAshBtn", "calcKjeldahlBtn", "calcFatBtn", "calcCrudeFiberBtn", "calcNfeBtn",
        "calcAcidNumberBtn", "calcPeroxideBtn", "calcSapNumberBtn", "calcSpecificGravityBtn", "calcIodineValueBtn",
        "calcSoilMoistBtn", "calcSoilBdBtn", "calcWalkleyBlackBtn", "calcExchAcidityBtn", "calcCecBtn", "calcExtNutrientBtn",
        "calcWinklerDoBtn", "calcBod5Btn", "calcCodBtn", "calcAlkalinityBtn", "calcHardnessBtn", "calcWaterSolidsBtn", "calcLsiBtn",
        "solveIceBtn", "calcKpConvBtn", "calcGreenBtn",
        "calcColligativeBtn", "calcVhfBtn",
        "calcRateLawBtn", "calcOrderFitBtn", "calcArrheniusBtn",
        "calcKspBtn", "calcQspBtn",
        "calcPolBtn", "calcEeBtn",
        "calcPchemGasBtn", "calcPchemThermoBtn", "calcPchemPhaseBtn", "calcPchemEcBtn", "calcPchemQmBtn",
        "calcInorgSsBtn", "calcInorgCoordBtn", "calcInorgIonicBtn", "calcInorgEnBtn",
        "calcSlaterBtn", "calcNuclearBtn", "calcLatimerBtn", "calcPourbaixBtn"
      ];

      LIVE_SAVE_BTN_IDS.forEach(function(id) {
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.className = "live-save-btn";
        btn.innerHTML = UI_ICONS.pin + " <span>Save</span>";
        btn.title = "Save current calculation to History";

        // Place the Save button below the corresponding Results box on the left side
        let targetRes = SAVE_TARGET_MAP[id] ? document.getElementById(SAVE_TARGET_MAP[id]) : null;
        if (!targetRes && btn.nextElementSibling && btn.nextElementSibling.classList.contains("result-banner")) {
          targetRes = btn.nextElementSibling;
        }
        if (!targetRes) {
          const card = btn.closest(".form-card");
          const banners = card ? card.querySelectorAll(".result-banner") : [];
          if (banners.length === 1) targetRes = banners[0];
        }

        if (targetRes && targetRes.parentNode) {
          const wrap = document.createElement("div");
          wrap.className = "live-save-wrap";
          targetRes.parentNode.insertBefore(wrap, targetRes.nextSibling);
          wrap.appendChild(btn);
        }

        btn.addEventListener("click", function() {
          const prevTop = calcHistory[0] ? (calcHistory[0].tool + "|" + calcHistory[0].text) : "";
          setTimeout(function() {
            const newTop = calcHistory[0] ? (calcHistory[0].tool + "|" + calcHistory[0].text) : "";
            if (newTop && newTop !== prevTop) showPhotonToast("Saved to History");
            else if (newTop) showPhotonToast("Already at top of History");
          }, 0);
        });
      });
    }

    upgradeLiveSaveButtons();
  
    // --- 9A. OrgChem Toolkit — Reaction Predictor ---
    function formatChemFragmentHtml(raw) {
      let s = escapeHtml(String(raw || "").trim());
      s = s.replace(/^\^?([23])H\b/, "<sup>$1</sup>H");
      return s.replace(/([A-Za-z)\]])(\d+)/g, "$1<sub>$2</sub>");
    }

    function formatChemFragmentSvg(raw) {
      let s = String(raw || "").trim().replace(/^\^?([23])H\b/, function(_, d) {
        return toSuperscriptStr(d) + "H";
      });
      return formatChemFormula(s);
    }

    // --- 9A. OrgChem Toolkit — Reaction Predictor ---
    const MECH_PRESETS = {
      aliphatic: [
        { label: "<span>S<sub>N</sub>2 Primary</span>", set: { mechSub: "1", mechLg: "good", mechNuc: "strong_weakbase", mechSolv: "aprotic", mechHeat: "0" } },
        { label: "E2 Hofmann", set: { mechSub: "2", mechLg: "good", mechNuc: "bulky_base", mechSolv: "protic", mechHeat: "1" } },
        { label: "<span>S<sub>N</sub>1 / E1</span>", set: { mechSub: "3", mechLg: "good", mechNuc: "weak", mechSolv: "protic", mechHeat: "0" } },
        { label: "<span>E1<sub>cb</sub> (Aldol)</span>", set: { mechSub: "ewg_beta", mechLg: "poor", mechNuc: "strong_base", mechSolv: "protic", mechHeat: "1" } }
      ],
      alcohol_redox: [
        { label: "1° ROH + PCC", set: { redoxSub: "alc1", redoxReag: "pcc" } },
        { label: "1° ROH + Jones", set: { redoxSub: "alc1", redoxReag: "jones" } },
        { label: "2° ROH + PBr₃", set: { redoxSub: "alc2", redoxReag: "pbr3" } },
        { label: "Ester + DIBAL", set: { redoxSub: "ester", redoxReag: "dibal" } }
      ],
      alkene: [
        { label: "Hydroboration", set: { alkSub: "alkene_unsym", alkReag: "hydrobor" } },
        { label: "Anti-Markov. HBr", set: { alkSub: "alkene_unsym", alkReag: "hbr_roor" } },
        { label: "Alkyne → cis", set: { alkSub: "alkyne_int", alkReag: "lindlar" } },
        { label: "Alkyne Alkylation", set: { alkSub: "alkyne_term", alkReag: "nanh2_rx" } }
      ],
      aromatic: [
        { label: "EAS Nitration", set: { aromSub: "act_mod", aromReag: "eas_no2" } },
        { label: "<span>S<sub>N</sub>Ar (o/p EWG)</span>", set: { aromSub: "deact_strong", aromReag: "snar_nuc", aromLg: "f", aromPos: "op" } },
        { label: "Benzylic Oxid.", set: { aromSub: "act_weak", aromReag: "side_kmno4" } }
      ],
      carbonyl: [
        { label: "Enone 1,4-Cuprate", set: { carbSub: "enone", carbReag: "cuprate", carbCond: "neutral" } },
        { label: "Enone 1,2-Grignard", set: { carbSub: "enone", carbReag: "rmgbr", carbCond: "neutral" } },
        { label: "Acid → RCOCl", set: { carbSub: "acid", carbReag: "socl2", carbCond: "neutral" } }
      ],
      pericyclic: [
        { label: "4π Thermal (Δ)", set: { periType: "electro", periPi: "4n", periCond: "thermal" } },
        { label: "Diels–Alder", set: { periType: "diels", periCond: "thermal" } },
        { label: "[2+2] Photo (hν)", set: { periType: "cyclo22", periCond: "photo" } }
      ]
    };

    function renderMechPresets() {
      const box = document.getElementById("mechDynamicPresets");
      const fam = document.getElementById("mechFamily").value;
      if (!box) return;
      const list = MECH_PRESETS[fam] || [];
      box.innerHTML = list.map(function(p, idx) {
        return '<button type="button" class="chip-btn mech-dyn-preset" data-idx="' + idx + '">' + p.label + "</button>";
      }).join("");
      box.querySelectorAll(".mech-dyn-preset").forEach(function(btn) {
        btn.addEventListener("click", function() {
          const item = list[parseInt(btn.dataset.idx, 10)];
          if (!item) return;
          Object.keys(item.set).forEach(function(id) {
            const el = document.getElementById(id);
            if (el) el.value = item.set[id];
          });
          syncMechUi();
          runMechanismPredictor(true);
        });
      });
    }

    function syncMechUi() {
      const fam = document.getElementById("mechFamily").value;
      document.getElementById("mechAliphBox").style.display = fam === "aliphatic" ? "block" : "none";
      document.getElementById("mechRedoxBox").style.display = fam === "alcohol_redox" ? "block" : "none";
      document.getElementById("mechAlkBox").style.display = fam === "alkene" ? "block" : "none";
      document.getElementById("mechAromBox").style.display = fam === "aromatic" ? "block" : "none";
      document.getElementById("mechCarbBox").style.display = fam === "carbonyl" ? "block" : "none";
      document.getElementById("mechPeriBox").style.display = fam === "pericyclic" ? "block" : "none";
      const aromReag = document.getElementById("aromReag").value;
      const snarRow = document.getElementById("aromSnarRow");
      if (snarRow) snarRow.style.display = aromReag.indexOf("snar_") === 0 ? "grid" : "none";
      const periType = document.getElementById("periType").value;
      const periPiGrp = document.getElementById("periPiGroup");
      if (periPiGrp) periPiGrp.style.display = periType === "electro" ? "flex" : "none";
    }

    function buildEnergyProfileSvg(steps, label) {
      if (!steps) return "";
      const strokeCol = ptState.darkMode ? "#e2e8f0" : "#1e293b";
      const textCol = ptState.darkMode ? "#cbd5e1" : "#475569";
      const pathD = steps === 1
        ? "M 18 68 Q 42 68 62 42 Q 90 8 118 44 Q 138 74 176 74"
        : "M 18 68 Q 38 68 54 34 Q 72 10 88 32 Q 100 46 112 32 Q 126 16 140 42 Q 154 74 178 74";
      const intBadge = steps === 2
        ? '<circle cx="100" cy="39" r="3" fill="#d97706"/><text x="100" y="54" text-anchor="middle" font-size="8" font-weight="700" fill="#d97706">Int.</text>'
        : '<circle cx="90" cy="24" r="3" fill="#dc2626"/><text x="90" y="13" text-anchor="middle" font-size="8" font-weight="700" fill="#dc2626">‡ TS</text>';
      return '<div style="margin-top:8px;background:var(--bg-secondary);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:6px 10px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">' +
        '<svg width="196" height="86" viewBox="0 0 196 86">' +
          '<line x1="12" y1="8" x2="12" y2="78" stroke="' + textCol + '" stroke-width="1.2"/>' +
          '<line x1="12" y1="78" x2="188" y2="78" stroke="' + textCol + '" stroke-width="1.2"/>' +
          '<path d="' + pathD + '" fill="none" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
          intBadge +
          '<text x="20" y="61" font-size="8" fill="' + textCol + '">R</text>' +
          '<text x="172" y="67" font-size="8" fill="' + textCol + '">P</text>' +
        "</svg>" +
        '<div style="flex:1;min-width:130px;font-size:0.74rem;color:var(--text-secondary);"><strong style="color:var(--text-primary);">Energy Profile:</strong><br>' + label + "</div>" +
      "</div>";
    }

    function predictAliphaticMech() {
      const sub = document.getElementById("mechSub").value;
      const lg = document.getElementById("mechLg").value;
      const nuc = document.getElementById("mechNuc").value;
      const solv = document.getElementById("mechSolv").value;
      const heat = document.getElementById("mechHeat").value === "1";

      let pathway = "No Reaction", rateLaw = "—", stereo = "—", regio = "—", scheme = "R–X → No Reaction", steps = 0, stepDesc = "", note = "", logPath = "No Reaction";

      if (sub === "aryl") {
        pathway = "No Aliphatic S<sub>N</sub>1/S<sub>N</sub>2/E1/E2"; logPath = "No Aliphatic SN1/SN2/E1/E2"; scheme = "Ar–X / Vinyl–X → Blocked";
        note = "sp² C–X bonds block backside S<sub>N</sub>2 and stable carbocations. Switch Reaction Family to Aromatic (EAS &amp; S<sub>N</sub>Ar).";
      } else if (sub === "ewg_beta") {
        if (nuc === "strong_base" || nuc === "bulky_base") {
          pathway = "E1<sub>cb</sub> (Conjugate Base)"; logPath = "E1cb"; rateLaw = "Rate = k[Sub][Base]"; stereo = "(E)-Alkene favored"; regio = "α,β-Unsaturated EWG";
          scheme = "EWG–CH₂–CH(LG)R + Base → EWG–CH=CHR"; steps = 2; stepDesc = "2-step via stabilized α-carbanion/enolate intermediate.";
          note = lg === "poor" ? "Base deprotonates acidic α-H to form an enolate, expelling even −OH (e.g., aldol dehydration)." : "Stabilized α-carbanion forms rapidly before β-elimination.";
        } else {
          pathway = "Needs Base for E1<sub>cb</sub>"; logPath = "Needs Base for E1cb"; scheme = "No E1<sub>cb</sub> without Base";
          note = "E1<sub>cb</sub> requires a base to deprotonate the α-H adjacent to C=O, NO₂, or CN.";
        }
      } else if (lg === "poor") {
        pathway = "Activate Leaving Group First"; logPath = pathway; scheme = "R–OH / R–OR → No Direct Substitution";
        note = "Poor leaving groups (−OH, −OR, −NH₂) must be protonated or converted (−OTs, SOCl₂, PBr₃). Switch to 'Alcohols &amp; Redox'.";
      } else if (sub === "methyl") {
        if (nuc === "weak") {
          pathway = "Negligible Reaction"; logPath = pathway; scheme = "CH₃–X + Weak Nuc → Very Slow";
          note = "Methyl carbocations are unstable and weak nucleophiles react negligibly.";
        } else {
          pathway = "S<sub>N</sub>2"; logPath = "SN2"; rateLaw = "Rate = k[CH₃X][Nuc]"; stereo = "Backside attack (no β-H)"; regio = "Methyl product";
          scheme = "CH₃–X + Nuc⁻ → CH₃–Nuc + X⁻"; steps = 1; stepDesc = "1-step concerted backside attack (no intermediate).";
          note = solv === "aprotic" ? "Polar aprotic solvent accelerates S<sub>N</sub>2." : "S<sub>N</sub>2 proceeds cleanly.";
        }
      } else if (sub === "1") {
        if (nuc === "bulky_base") {
          pathway = "E2 (Hofmann)"; logPath = pathway; rateLaw = "Rate = k[R–X][Base]"; stereo = "Anti-periplanar"; regio = "Terminal alkene";
          scheme = "R–CH₂CH₂–X + Bulky Base → R–CH=CH₂"; steps = 1; stepDesc = "1-step concerted β-elimination.";
        } else if (nuc === "weak") {
          pathway = "Very Slow / Negligible"; logPath = pathway; scheme = "1° R–X + Weak Nuc → Too Unstable";
          note = "Primary carbocations are too high in energy for S<sub>N</sub>1/E1 solvolysis.";
        } else {
          pathway = (nuc === "strong_base" && heat) ? "S<sub>N</sub>2 (Major) + E2 (Minor)" : "S<sub>N</sub>2";
          logPath = (nuc === "strong_base" && heat) ? "SN2 (Major) + E2 (Minor)" : "SN2";
          rateLaw = "Rate = k[R–X][Nuc]"; stereo = "100% Walden Inversion"; regio = "Primary carbon";
          scheme = "1° R–X + Nuc⁻ → R–Nuc (inverted)"; steps = 1; stepDesc = "1-step concerted inversion; heat raises minor E2 competition.";
        }
      } else if (sub === "1_beta") {
        if (nuc === "bulky_base" || nuc === "strong_base") {
          pathway = "E2"; logPath = pathway; rateLaw = "Rate = k[R–X][Base]"; stereo = "Anti-periplanar"; regio = "Alkene (if β-H exists)";
          scheme = "Neopentyl-type X + Base → Elimination (if β-H)"; steps = 1; stepDesc = "1-step concerted E2.";
          note = "β-branching blocks backside S<sub>N</sub>2; note true neopentyl (Me₃C–CH₂X) has no β-H and is inert to E2 too.";
        } else {
          pathway = "Very Slow S<sub>N</sub>2"; logPath = "Very Slow SN2"; scheme = "β-Branched 1° R–X → Sterically Blocked";
          note = "β-branching crowds the backside S<sub>N</sub>2 trajectory by &gt;10⁴×.";
        }
      } else if (sub === "2") {
        if (nuc === "strong_weakbase") {
          pathway = "S<sub>N</sub>2"; logPath = "SN2"; rateLaw = "Rate = k[R–X][Nuc]"; stereo = "100% Walden Inversion"; regio = "Secondary carbon";
          scheme = "2° R–X + Strong Nuc → R–Nuc (inverted)"; steps = 1; stepDesc = "1-step concerted backside attack.";
        } else if (nuc === "bulky_base") {
          pathway = "E2 (Hofmann)"; logPath = pathway; rateLaw = "Rate = k[R–X][Base]"; stereo = "Anti-periplanar"; regio = "Less-substituted alkene";
          scheme = "2° R–X + Bulky Base → Hofmann Alkene"; steps = 1; stepDesc = "1-step concerted E2.";
        } else if (nuc === "strong_base") {
          pathway = heat ? "E2 (Major)" : (solv === "aprotic" ? "S<sub>N</sub>2 / E2 Competing" : "E2 (Major) + S<sub>N</sub>2");
          logPath = heat ? "E2 (Major)" : (solv === "aprotic" ? "SN2 / E2 Competing" : "E2 (Major) + SN2");
          rateLaw = "Rate = k[R–X][Base]"; stereo = "E2: Anti-periplanar | S<sub>N</sub>2: Inversion"; regio = "Zaitsev (more-substituted)";
          scheme = "2° R–X + HO⁻/RO⁻ → Zaitsev Alkene" + (!heat && solv === "aprotic" ? " + S<sub>N</sub>2" : "");
          steps = 1; stepDesc = "1-step concerted pathway(s); heat shifts ΔS‡ toward E2.";
        } else {
          pathway = solv === "protic" ? (heat ? "E1 (Major) + S<sub>N</sub>1" : "S<sub>N</sub>1 + E1 (Slow)") : "Very Slow";
          logPath = solv === "protic" ? (heat ? "E1 (Major) + SN1" : "SN1 + E1 (Slow)") : "Very Slow";
          rateLaw = "Rate = k[R–X]"; stereo = "Racemization"; regio = "Zaitsev (E1)";
          scheme = "2° R–X + ROH/H₂O → R–OR/OH + Alkene"; steps = solv === "protic" ? 2 : 0; stepDesc = "2-step via planar 2° carbocation intermediate.";
          note = "Watch for 1,2-hydride or methyl shifts if an adjacent carbon is 3° or benzylic.";
        }
      } else if (sub === "3") {
        if (nuc === "strong_base" || nuc === "bulky_base") {
          pathway = "E2"; logPath = pathway; rateLaw = "Rate = k[R–X][Base]"; stereo = "Anti-periplanar";
          regio = nuc === "bulky_base" ? "Hofmann (less-substituted)" : "Zaitsev (more-substituted)";
          scheme = "3° R–X + Base → " + (nuc === "bulky_base" ? "Hofmann" : "Zaitsev") + " Alkene";
          steps = 1; stepDesc = "1-step concerted E2 (3° blocks S<sub>N</sub>2 completely).";
        } else {
          pathway = heat ? "E1 (Major) + S<sub>N</sub>1" : "S<sub>N</sub>1 + E1";
          logPath = heat ? "E1 (Major) + SN1" : "SN1 + E1";
          rateLaw = "Rate = k[R–X]"; stereo = "Racemization (planar 3° C⁺)"; regio = "Zaitsev";
          scheme = "3° R–X + H₂O/ROH → 3° R–OH/OR" + (heat ? " (E1 favored)" : "");
          steps = 2; stepDesc = "2-step via rate-determining 3° carbocation.";
          note = nuc === "strong_weakbase" ? "3° substrate blocks S<sub>N</sub>2; solvolysis/S<sub>N</sub>1 dominates in protic solvent." : "Leaving group rate order: R–I &gt; R–Br &gt; R–Cl ≫ R–F.";
        }
      } else if (sub === "benz") {
        if (nuc === "strong_weakbase" || (nuc === "strong_base" && solv === "aprotic")) {
          pathway = "S<sub>N</sub>2 (Rapid)"; logPath = "SN2 (Rapid)"; rateLaw = "Rate = k[R–X][Nuc]"; stereo = "100% Walden Inversion"; regio = "Benzylic / Allylic C";
          scheme = "ArCH₂–X + Nuc⁻ → ArCH₂–Nuc (fast S<sub>N</sub>2)"; steps = 1; stepDesc = "1-step concerted S<sub>N</sub>2 (π-system stabilizes TS).";
        } else if (nuc === "bulky_base" || (nuc === "strong_base" && heat)) {
          pathway = "E2"; logPath = pathway; rateLaw = "Rate = k[R–X][Base]"; stereo = "Anti-periplanar"; regio = "Conjugated alkene";
          scheme = "ArCH₂CH₂–X + Base → Conjugated Alkene"; steps = 1; stepDesc = "1-step concerted E2.";
        } else {
          pathway = "S<sub>N</sub>1 (Resonance-Stabilized)"; logPath = "SN1 (Resonance-Stabilized)"; rateLaw = "Rate = k[R–X]"; stereo = "Racemization"; regio = "Resonance-delocalized C⁺";
          scheme = "ArCH(R)–X + Solv → ArCH(R)–Solv"; steps = 2; stepDesc = "2-step via resonance-stabilized allylic/benzylic C⁺.";
        }
      }
      return { pathway: pathway, m2Label: "Rate Law", m2Val: rateLaw, m3Label: "Stereochemistry", m3Val: stereo, m4Label: "Regioselectivity", m4Val: regio, scheme: scheme, steps: steps, stepDesc: stepDesc, note: note, log: sub + " → " + logPath };
    }

    function predictRedoxMech() {
      const sub = document.getElementById("redoxSub").value;
      const reag = document.getElementById("redoxReag").value;
      let pathway = "No Reaction", product = "Unreactive", stereo = "—", scheme = "", note = "";

      if (reag === "pcc") {
        if (sub === "alc1") { pathway = "Mild Oxidation"; product = "Aldehyde (R–CHO)"; scheme = "R–CH₂OH + PCC/DMP → R–CHO"; note = "Anhydrous CH₂Cl₂ prevents hydrate formation, stopping cleanly at the aldehyde."; }
        else if (sub === "alc2") { pathway = "Oxidation"; product = "Ketone (R₂C=O)"; scheme = "R₂CH–OH + PCC/DMP → R₂C=O"; }
        else if (sub === "alc3") { pathway = "No Reaction"; product = "Unreactive (No α-H)"; scheme = "3° R₃C–OH + PCC → No Reaction"; note = "3° alcohols lack an α-C–H proton for chromate/periodinane elimination."; }
        else { pathway = "No Reaction"; product = "Already Oxidized / Unreactive"; scheme = "No Oxidation"; }
      } else if (reag === "jones") {
        if (sub === "alc1" || sub === "ald") { pathway = "Strong Aqueous Oxidation"; product = "Carboxylic Acid (R–COOH)"; scheme = sub === "alc1" ? "R–CH₂OH + CrO₃/H₃O⁺ → R–COOH" : "R–CHO + CrO₃/H₃O⁺ → R–COOH"; }
        else if (sub === "alc2") { pathway = "Oxidation"; product = "Ketone (R₂C=O)"; scheme = "R₂CH–OH + CrO₃/H₃O⁺ → R₂C=O"; }
        else { pathway = "No Reaction"; product = "Unreactive"; scheme = "No Oxidation"; }
      } else if (reag === "nabh4") {
        if (sub === "ald") { pathway = "Mild Hydride Reduction"; product = "1° Alcohol (R–CH₂OH)"; stereo = "—"; scheme = "R–CHO + NaBH₄ → R–CH₂OH"; }
        else if (sub === "ket") { pathway = "Mild Hydride Reduction"; product = "2° Alcohol (R₂CH–OH)"; stereo = "Racemic (both faces)"; scheme = "R₂C=O + NaBH₄ → R₂CH–OH"; }
        else { pathway = "No Reaction"; product = "Unreactive"; scheme = "Ester / Acid + NaBH₄ → No Reaction"; note = "NaBH₄ is too mild for esters or carboxylic acids; use LiAlH₄."; }
      } else if (reag === "lialh4") {
        if (sub === "ald" || sub === "acid" || sub === "ester") {
          pathway = "Strong Hydride Reduction"; product = sub === "ester" ? "1° Alcohol + R'OH" : "1° Alcohol (R–CH₂OH)";
          scheme = (sub === "acid" ? "R–COOH" : (sub === "ester" ? "R–COOR'" : "R–CHO")) + " + LiAlH₄ → R–CH₂OH";
        } else if (sub === "ket") { pathway = "Strong Hydride Reduction"; product = "2° Alcohol (R₂CH–OH)"; stereo = "Racemic"; scheme = "R₂C=O + LiAlH₄ → R₂CH–OH"; }
        else { pathway = "Deprotonation Only"; product = "Alkoxide (R–O⁻) → R–OH on workup"; scheme = "R–OH + LiAlH₄ → H₂↑ + R–O⁻"; }
      } else if (reag === "dibal") {
        if (sub === "ester") { pathway = "Controlled Reduction (−78 °C)"; product = "Aldehyde (R–CHO) + R'OH"; scheme = "R–COOR' + DIBAL-H (−78 °C) → R–CHO"; note = "Low temperature stabilizes the tetrahedral intermediate until H₂O workup."; }
        else if (sub === "ald" || sub === "ket") { pathway = "Hydride Reduction"; product = sub === "ald" ? "1° Alcohol" : "2° Alcohol"; scheme = "Carbonyl + DIBAL-H → Alcohol"; }
        else { pathway = "Partial / Slow"; product = "Use LiAlH₄ for acids"; scheme = "Check substrate"; }
      } else if (reag === "socl2_py") {
        if (sub === "alc1" || sub === "alc2") { pathway = "Chlorosulfite + S<sub>N</sub>2"; product = "Alkyl Chloride (R–Cl)"; stereo = "Inversion (with Pyridine)"; scheme = "R–OH + SOCl₂/Py → R–Cl + SO₂↑"; }
        else if (sub === "acid") { pathway = "Acyl Chlorination"; product = "Acyl Chloride (R–COCl)"; scheme = "R–COOH + SOCl₂ → R–COCl + SO₂↑"; }
        else { pathway = "Variable / E1"; product = sub === "alc3" ? "3° R–Cl / Alkene" : "No Reaction"; scheme = "Best for 1°/2° R–OH and R–COOH"; }
      } else if (reag === "pbr3") {
        if (sub === "alc1" || sub === "alc2") { pathway = "S<sub>N</sub>2 (Phosphite LG)"; product = "Alkyl Bromide (R–Br)"; stereo = "100% Inversion (No Rearrangement)"; scheme = "3 R–OH + PBr₃ → 3 R–Br + H₃PO₃"; }
        else { pathway = "Not Suitable"; product = "No Clean S<sub>N</sub>2"; scheme = "3° R–OH blocks S<sub>N</sub>2 with PBr₃ (use HBr)"; }
      } else if (reag === "hx") {
        if (sub === "alc1") { pathway = "S<sub>N</sub>2 (Protonated –OH₂⁺)"; product = "1° Alkyl Halide (R–X)"; stereo = "Inversion"; scheme = "R–CH₂OH + HBr → R–CH₂Br + H₂O"; note = "HCl requires ZnCl₂ (Lucas reagent) + heat for 1° alcohols."; }
        else if (sub === "alc2") { pathway = "S<sub>N</sub>1 (with Rearrangement Risk)"; product = "2° (or Rearranged) R–X"; stereo = "Racemic"; scheme = "2° R–OH + HX → R–X (Watch for C⁺ shifts)"; }
        else if (sub === "alc3") { pathway = "S<sub>N</sub>1 (Rapid)"; product = "3° Alkyl Halide (R₃C–X)"; stereo = "Racemic"; scheme = "3° R–OH + HX → R₃C–X + H₂O"; }
        else { pathway = "Protonation Only"; product = "No Substitution"; scheme = "No reaction"; }
      } else if (reag === "h2so4_heat") {
        if (sub === "alc1" || sub === "alc2" || sub === "alc3") {
          pathway = sub === "alc1" ? "E2 (after protonation)" : "E1 (Carbocation)";
          product = "Zaitsev Alkene + H₂O"; stereo = "More-substituted (E) alkene";
          scheme = "Alcohol + H₂SO₄, Δ → Alkene + H₂O";
          note = sub === "alc1" ? "At 140 °C with excess 1° alcohol, bimolecular etherification (R–O–R) competes." : "E1 carbocation rearrangements can occur on 2° alcohols.";
        } else { pathway = "No Dehydration"; product = "—"; scheme = "Requires alcohol"; }
      }
      return { pathway: pathway, m2Label: "Major Product", m2Val: product, m3Label: "Stereochemistry", m3Val: stereo, m4Label: "Chemoselectivity", m4Val: sub.toUpperCase(), scheme: scheme, steps: 0, stepDesc: "", note: note, log: sub + " + " + reag + " → " + product };
    }

    function predictAlkeneMech() {
      const sub = document.getElementById("alkSub").value;
      const reag = document.getElementById("alkReag").value;
      const isAlkyne = sub.indexOf("alkyne_") === 0;
      const isTerm = sub === "alkyne_term";
      const isUnsym = sub === "alkene_unsym" || isTerm;

      let pathway = "Addition", stereo = "Mixed (Syn + Anti)", regio = "N/A (Symmetrical)", product = "—", scheme = "", note = "";

      if (reag === "hx") {
        pathway = isAlkyne ? "Electrophilic Addition (Alkyne)" : "Electrophilic Addition";
        regio = isUnsym ? "Markovnikov (X on more-sub C)" : "Regioisomers if unsym.";
        stereo = isAlkyne ? "Anti (1 eq) / Gem-dihalide (2 eq)" : "Racemic (planar C⁺)";
        product = isAlkyne ? "Vinyl Halide (1 eq) → Gem-Dihalide (2 eq)" : "Alkyl Halide";
        scheme = (isAlkyne ? "C≡C" : "C=C") + " + HX → " + product;
        note = !isAlkyne ? "Carbocation rearrangement possible if adjacent C is more branched." : "Follows Markovnikov rule twice with excess HX.";
      } else if (reag === "hbr_roor") {
        pathway = "Free-Radical Chain Addition"; regio = isUnsym ? "Anti-Markovnikov (Br on less-sub C)" : "Identical positions";
        stereo = "Non-stereospecific"; product = isAlkyne ? "Vinyl Bromide (E/Z mix)" : "Less-substituted Alkyl Bromide";
        scheme = "R–CH=CH₂ + HBr / ROOR → R–CH₂CH₂Br"; note = "Peroxide effect works specifically with HBr (not HCl or HI).";
      } else if (reag === "h2o_h") {
        pathway = isAlkyne ? "Hg²⁺/H⁺ Alkyne Hydration" : "Acid-Catalyzed Hydration";
        regio = isUnsym ? "Markovnikov" : "Single alcohol / ketone";
        stereo = isAlkyne ? "Enol tautomerizes → Ketone" : "Racemic (via C⁺)";
        product = isAlkyne ? (isTerm ? "Methyl Ketone (R–COCH₃)" : "Ketone(s)") : "Markovnikov Alcohol";
        scheme = isAlkyne ? "R–C≡CH + H₂O/HgSO₄/H₂SO₄ → R–COCH₃" : "Alkene + H₂O/H⁺ → Markovnikov Alcohol";
        note = !isAlkyne ? "Carbocation rearrangements can occur." : "Hg²⁺ catalyzes terminal alkyne hydration cleanly to methyl ketones.";
      } else if (reag === "oxymerc") {
        pathway = isAlkyne ? "Oxymercuration" : "Oxymercuration–Demercuration";
        regio = isUnsym ? "Markovnikov (OH on more-sub C)" : "Single alcohol";
        stereo = isAlkyne ? "Tautomerizes → Ketone" : "Non-stereospecific overall";
        product = isAlkyne ? "Ketone" : "Markovnikov Alcohol";
        scheme = "Alkene + 1) Hg(OAc)₂, H₂O  2) NaBH₄ → Markovnikov Alcohol"; note = "No carbocation rearrangement occurs.";
      } else if (reag === "hydrobor") {
        pathway = "Hydroboration–Oxidation";
        regio = isUnsym ? "Anti-Markovnikov (OH on less-sub C)" : "Single product";
        stereo = isAlkyne ? "Syn → Enol tautomerizes" : "100% Syn-addition (H &amp; OH same face)";
        product = isAlkyne ? (isTerm ? "Aldehyde (R–CH₂CHO)" : "Ketone") : "Anti-Markovnikov Alcohol";
        scheme = isTerm ? "R–C≡CH + BH₃ / H₂O₂,OH⁻ → R–CH₂CHO" : "Alkene + BH₃ / H₂O₂,OH⁻ → Anti-Markovnikov Alcohol";
        note = "Concerted syn-addition; no rearrangement. Use bulky 9-BBN/Sia₂BH for terminal alkynes.";
      } else if (reag === "x2") {
        pathway = "Halogenation (Halonium Ion)"; regio = "Vicinal"; stereo = "100% Anti-addition";
        product = isAlkyne ? "trans-Dihaloalkene (1 eq) → Tetrahalide (2 eq)" : "trans-Vicinal Dihalide";
        scheme = "π-Bond + X₂ (CH₂Cl₂) → " + product;
        note = !isAlkyne ? "cis-Alkene gives racemic enantiomers; trans-alkene gives meso (when symmetrical)." : "";
      } else if (reag === "x2_h2o") {
        pathway = "Halohydrin Formation"; regio = isUnsym ? "Markovnikov (OH on more-sub C, X on less)" : "Vicinal halohydrin";
        stereo = "100% Anti-addition"; product = isAlkyne ? "α-Haloketone" : "trans-Halohydrin";
        scheme = "Alkene + Br₂ / H₂O → trans-Bromohydrin"; note = "H₂O attacks the more-substituted carbon of the cyclic halonium ion (greater δ⁺).";
      } else if (reag === "mcpba") {
        pathway = isAlkyne ? "Unstable Oxirene" : "Concerted Epoxidation";
        regio = "Across C=C"; stereo = isAlkyne ? "—" : "100% Syn (cis/trans geometry retained)";
        product = isAlkyne ? "Complex mixture" : "Epoxide (Oxirane)"; scheme = "Alkene + mCPBA → Epoxide (Retains cis/trans)";
      } else if (reag === "simmons") {
        pathway = isAlkyne ? "Slow / Unreactive" : "Simmons–Smith Cyclopropanation";
        regio = "Across C=C"; stereo = isAlkyne ? "—" : "100% Syn (Stereospecific)";
        product = isAlkyne ? "No clean cyclopropene" : "Cyclopropane (retains alkene cis/trans)"; scheme = "Alkene + CH₂I₂ / Zn(Cu) → Cyclopropane";
      } else if (reag === "oso4") {
        pathway = isAlkyne ? "Oxidation to α-Diketone" : "Syn-Dihydroxylation";
        regio = "Across π-bond"; stereo = isAlkyne ? "—" : "100% Syn-addition (cis-diol)";
        product = isAlkyne ? "1,2-Diketone / Acids" : "Vicinal cis-Diol"; scheme = "Alkene + OsO₄ / NMO → cis-1,2-Diol";
      } else if (reag === "kmno4_hot") {
        pathway = "Hot Oxidative Cleavage"; regio = "Cleaves C=C / C≡C completely"; stereo = "Destroys alkene geometry";
        product = isAlkyne ? (isTerm ? "R–COOH + CO₂" : "Two Carboxylic Acids") : "Ketones, Carboxylic Acids &amp;/or CO₂";
        scheme = "C=C or C≡C + KMnO₄, H⁺, Δ → Carboxylic Acids / Ketones / CO₂";
        note = "Any =CH₂ or ≡CH carbon oxidizes all the way to CO₂; =CHR oxidizes to R–COOH.";
      } else if (reag === "o3") {
        pathway = "Reductive Ozonolysis"; regio = "Cleaves π and σ bonds"; stereo = "Destroys alkene geometry";
        product = isAlkyne ? (isTerm ? "Carboxylic Acid + CO₂" : "Two Carboxylic Acids") : "Aldehydes and/or Ketones";
        scheme = "Alkene + 1) O₃  2) DMS → Aldehydes / Ketones";
      } else if (reag === "h2_pd") {
        pathway = "Catalytic Hydrogenation"; regio = "Saturates all C=C / C≡C"; stereo = "100% Syn-addition"; product = "Alkane";
        scheme = "π-Bond + H₂ / Pd-C → Alkane";
      } else if (reag === "lindlar") {
        pathway = isAlkyne ? "Poisoned Partial Hydrogenation" : "Slow / Over-reduces";
        regio = isAlkyne ? "Stops at alkene" : "—"; stereo = isAlkyne ? "100% Syn → cis-(Z)-Alkene" : "—";
        product = isAlkyne ? (isTerm ? "Terminal Alkene" : "cis-(Z)-Alkene") : "Alkane";
        scheme = "Internal Alkyne + H₂ / Lindlar → cis-(Z)-Alkene";
      } else if (reag === "na_nh3") {
        pathway = isAlkyne ? "Dissolving-Metal Reduction" : "No Reaction";
        regio = isAlkyne ? "Stops at alkene" : "—"; stereo = isAlkyne ? "Anti → trans-(E)-Alkene" : "—";
        product = isAlkyne ? (isTerm ? "Terminal Alkene" : "trans-(E)-Alkene") : "Unreacted Alkene";
        scheme = "Internal Alkyne + Na / NH₃(l) → trans-(E)-Alkene";
      } else if (reag === "nanh2_rx") {
        if (isTerm) {
          pathway = "Acetylide S<sub>N</sub>2 Alkylation"; regio = "Terminal alkyne sp C–H"; stereo = "S<sub>N</sub>2 on 1° R–X";
          product = "Internal Alkyne (R–C≡C–R')"; scheme = "R–C≡CH + 1) NaNH₂  2) 1° R'–X → R–C≡C–R'";
          note = "Requires unhindered 1° or methyl R'–X (2°/3° halides undergo E2 elimination instead).";
        } else {
          pathway = "No Reaction (No Acidic ≡C–H)"; regio = "—"; stereo = "—"; product = "Requires terminal alkyne";
          scheme = "Requires R–C≡CH (pKₐ ≈ 25)";
        }
      }
      return { pathway: pathway, m2Label: "Major Product", m2Val: product, m3Label: "Stereochemistry", m3Val: stereo, m4Label: "Regioselectivity", m4Val: regio, scheme: scheme, steps: 0, stepDesc: "", note: note, log: sub + " + " + reag + " → " + product };
    }

    function predictAromaticMech() {
      const sub = document.getElementById("aromSub").value;
      const reag = document.getElementById("aromReag").value;
      let pathway = "—", rate = "—", regio = "—", product = "—", scheme = "", note = "", logPath = "—";

      if (reag === "side_kmno4") {
        if (sub === "act_weak") {
          pathway = "Benzylic Oxidation"; logPath = pathway; rate = "Needs ≥1 benzylic C–H"; regio = "Side-chain cleaved at benzylic C"; product = "Ar–COOH (Benzoic Acid)";
          scheme = "Ar–CH₂R + KMnO₄, Δ → Ar–COOH"; note = "t-Butyl groups (Ar–C(CH₃)₃) have no benzylic H and do NOT oxidize.";
        } else {
          pathway = "No Benzylic Side-Chain"; logPath = pathway; rate = "—"; product = "Requires alkyl substituent"; scheme = "Select Weak Activator (−CH₂R)";
        }
        return { pathway: pathway, m2Label: "Product", m2Val: product, m3Label: "Requirement", m3Val: rate, m4Label: "Regio", m4Val: regio, scheme: scheme, steps: 0, stepDesc: "", note: note, log: "Benzylic KMnO₄ → " + product };
      }
      if (reag === "side_red_no2") {
        pathway = "Nitro Reduction"; rate = "Converts meta-EWG → o/p-EDG"; regio = "Ipso (at –NO₂)"; product = "Ar–NH₂ (Aniline)";
        scheme = "Ar–NO₂ + Sn/HCl (then OH⁻) → Ar–NH₂";
        note = "Classic synthesis trick: nitrate first, then reduce –NO₂ → –NH₂ (or protect as –NHAc).";
        return { pathway: pathway, m2Label: "Product", m2Val: product, m3Label: "Directing Flip", m3Val: rate, m4Label: "Regio", m4Val: regio, scheme: scheme, steps: 0, stepDesc: "", note: note, log: "Ar-NO₂ → Ar-NH₂" };
      }
      if (reag === "side_clemm") {
        pathway = "Aryl Ketone Deoxygenation"; rate = "Converts meta-EWG → o/p-EDG"; regio = "C=O → CH₂"; product = "Ar–CH₂R (Alkylbenzene)";
        scheme = "Ar–COR + Zn(Hg)/HCl (or NH₂NH₂/OH⁻) → Ar–CH₂R";
        note = "Paired with Friedel–Crafts Acylation to synthesize unrearranged primary alkylbenzenes.";
        return { pathway: pathway, m2Label: "Product", m2Val: product, m3Label: "Directing Flip", m3Val: rate, m4Label: "Regio", m4Val: regio, scheme: scheme, steps: 0, stepDesc: "", note: note, log: "Clemmensen/WK → " + product };
      }

      if (reag.indexOf("eas_") === 0) {
        const isFc = reag === "eas_fca" || reag === "eas_fcac";
        if (isFc && (sub === "deact_mod" || sub === "deact_strong")) {
          pathway = "No Reaction (FC Fails)"; rate = "Strongly Deactivated"; product = "No Reaction"; scheme = "Deactivated Ring + AlCl₃ → Blocked";
          note = "Moderate/strong EWGs (−NO₂, −C=O, −CN, −CF₃, −SO₃H) prevent Friedel–Crafts attack.";
          return { pathway: pathway, m2Label: "Rate vs Benzene", m2Val: rate, m3Label: "Directing", m3Val: "—", m4Label: "Product", m4Val: product, scheme: scheme, steps: 0, stepDesc: "", note: note, log: "EAS FC Fails" };
        }
        if (isFc && sub === "act_strong") {
          pathway = "No Clean FC (Lewis Acid Complex)"; rate = "Catalyst Poisoned"; product = "Blocked"; scheme = "Ar–NH₂ / Ar–OH + AlCl₃ → Complexed";
          note = "Basic −NH₂/−NR₂ reacts with AlCl₃ to form a deactivating ammonium salt; protect amine as an amide (−NHAc) first.";
          return { pathway: pathway, m2Label: "Rate vs Benzene", m2Val: rate, m3Label: "Directing", m3Val: "—", m4Label: "Product", m4Val: product, scheme: scheme, steps: 0, stepDesc: "", note: note, log: "EAS FC Blocked" };
        }
        pathway = "EAS (Arenium Ion)"; logPath = pathway;
        const rateMap = {
          none: "Reference (1×)", act_strong: "Strongly Activated (Fast)", act_mod: "Moderately Activated",
          act_weak: "Weakly Activated", halo: "Weakly Deactivated", deact_mod: "Moderately Deactivated", deact_strong: "Strongly Deactivated"
        };
        rate = rateMap[sub];
        regio = sub === "none" ? "Monosubstituted" : ((sub === "deact_mod" || sub === "deact_strong") ? "meta-Director" : "ortho / para (para major)");
        const eMap = { eas_br: "Ar–Br", eas_cl: "Ar–Cl", eas_no2: "Ar–NO₂", eas_so3h: "Ar–SO₃H", eas_fca: "Ar–R (Alkyl)", eas_fcac: "Ar–COR (Aryl Ketone)" };
        product = eMap[reag];
        scheme = "Arene + EAS Reagent → " + product + (sub !== "none" ? " (" + regio + ")" : "");
        if (reag === "eas_fca") note = "Warning: 1° R–Cl undergoes carbocation rearrangement + polyalkylation; use FC Acylation + Clemmensen/Wolff–Kishner instead.";
        else if (reag === "eas_so3h") note = "Sulfonation is reversible with dilute H₂SO₄ / H₂O, Δ (useful as a temporary para-blocking group).";
        else if (sub === "act_strong" && (reag === "eas_br" || reag === "eas_cl")) note = "Aniline/Phenol react rapidly to give 2,4,6-trisubstituted product unless moderated.";
        else if (sub === "halo") note = "Halogens are inductive deactivators yet resonance ortho/para-directors.";
      } else {
        const lg = document.getElementById("aromLg").value;
        const pos = document.getElementById("aromPos").value;
        if (lg === "none") {
          pathway = "No Leaving Group"; logPath = pathway; scheme = "Need Aryl Halide (Ar–X)"; note = "Aryl C–H or C–O does not leave in S<sub>N</sub>Ar/Benzyne; an aryl halide is required.";
        } else if (pos === "op") {
          pathway = "S<sub>N</sub>Ar (Addition–Elimination)"; logPath = "SNAr (Addition–Elimination)"; rate = lg === "f" ? "Fastest (F⁻ &gt; Cl⁻ &gt; Br⁻ &gt; I⁻)" : "Via Meisenheimer Complex";
          regio = "Ipso (at LG carbon)"; product = "Ar–Nuc"; scheme = "o/p-EWG–Ar–X + Nuc⁻ → Ar–Nuc";
          note = "o/p-EWG stabilizes the anionic Meisenheimer intermediate; F⁻ is fastest because C–F polarization speeds addition.";
        } else if (reag === "snar_harsh") {
          pathway = "Benzyne (Elimination–Addition)"; logPath = pathway; rate = "Harsh Base / Heat"; regio = "Ipso + cine (meta) mix";
          product = "Regioisomeric Ar–NH₂ / Ar–OH"; scheme = "Ar–X + NaNH₂ / NH₃ → Benzyne → Ar–NH₂";
          note = "Requires an ortho-H next to the leaving group to form the strained benzyne triple bond.";
        } else {
          pathway = "No Reaction"; logPath = pathway; rate = "Unactivated Ring"; scheme = "Requires o/p Strong EWG";
          note = "Mild nucleophiles cannot perform S<sub>N</sub>Ar without an ortho or para strong EWG (meta EWG fails).";
        }
      }
      return { pathway: pathway, m2Label: "Rate / Reactivity", m2Val: rate, m3Label: "Regioselectivity", m3Val: regio, m4Label: "Product", m4Val: product, scheme: scheme, steps: 0, stepDesc: "", note: note, log: logPath + " → " + product };
    }

    const CARB_SUB_LABELS = {
      acyl_cl: "RCOCl",
      anhydride: "(RCO)₂O",
      ester: "RCOOR'",
      acid: "RCOOH",
      amide: "RCONR₂",
      ald_ket: "RCHO / R₂C=O",
      enone: "Enone"
    };
    const CARB_REAG_LABELS = {
      h2o: "H₂O",
      roh: "ROH / RO⁻",
      amine1: "RNH₂",
      amine2: "R₂NH",
      nabh4: "NaBH₄",
      lialh4: "LiAlH₄",
      dibal: "DIBAL-H",
      socl2: "SOCl₂ / Py",
      rmgbr: "RMgBr / RLi",
      cuprate: "R₂CuLi",
      wittig: "Ph₃P=CHR",
      enolate: "Enolate"
    };

    function predictCarbonylMech() {
      const sub = document.getElementById("carbSub").value;
      const reag = document.getElementById("carbReag").value;
      const cond = document.getElementById("carbCond").value;
      const subDisp = CARB_SUB_LABELS[sub] || sub;
      const reagDisp = CARB_REAG_LABELS[reag] || reag;
      let pathway = "—", product = "—", stoich = "1 eq", scheme = "", note = "";

      if (reag === "dibal") {
        if (sub === "ester" || sub === "acyl_cl") {
          pathway = "Controlled Reduction (−78 °C)"; product = "Aldehyde (R–CHO)"; scheme = subDisp + " + DIBAL-H (−78 °C) → R–CHO";
          note = "Stops cleanly at the aldehyde at −78 °C before aqueous workup.";
        } else if (sub === "ald_ket") {
          pathway = "Hydride Reduction"; product = "1° or 2° Alcohol"; scheme = subDisp + " + DIBAL-H → Alcohol";
        } else {
          pathway = "Slow / Needs LiAlH₄"; product = "Check substrate"; scheme = "Use LiAlH₄ for acids/amides";
        }
        return { pathway: pathway, m2Label: "Product", m2Val: product, m3Label: "Stoichiometry", m3Val: stoich, m4Label: "Conditions", m4Val: "−78 °C", scheme: scheme, steps: 0, stepDesc: "", note: note, log: subDisp + " + DIBAL-H → " + product };
      }
      if (reag === "socl2") {
        if (sub === "acid") {
          pathway = "Acyl Chlorination"; product = "Acyl Chloride (R–COCl)"; scheme = "R–COOH + SOCl₂ → R–COCl + SO₂↑ + HCl";
          note = "Activates carboxylic acids into the most reactive acyl derivative.";
        } else {
          pathway = "No Acyl Chlorination"; product = "Requires R–COOH"; scheme = "SOCl₂ converts R–COOH → R–COCl";
        }
        return { pathway: pathway, m2Label: "Product", m2Val: product, m3Label: "Stoichiometry", m3Val: stoich, m4Label: "Conditions", m4Val: cond, scheme: scheme, steps: 0, stepDesc: "", note: note, log: subDisp + " + SOCl₂ → " + product };
      }

      if (sub === "enone") {
        if (reag === "rmgbr" || reag === "lialh4" || reag === "wittig") {
          pathway = "1,2-Direct Addition (Hard Nuc)";
          product = reag === "wittig" ? "Conjugated Diene (C=C–C=CHR)" : "Allylic Alcohol";
          scheme = "Enone + " + reagDisp + " → " + product;
          note = reag === "wittig" ? "Wittig ylides react 1,2 at the carbonyl carbon to yield conjugated dienes." : "Hard nucleophiles attack the carbonyl carbon directly.";
        } else if (reag === "cuprate" || reag === "enolate" || reag === "amine1" || reag === "amine2" || reag === "roh") {
          pathway = "1,4-Conjugate (Michael) Addition"; product = "β-Substituted Ketone / Aldehyde";
          scheme = "Enone + Soft Nuc (" + reagDisp + ") → β-Adduct (C=O intact)";
          note = "Soft nucleophiles add at the β-carbon, preserving the stronger C=O bond.";
        } else if (reag === "nabh4") {
          pathway = "Mixed 1,2 + 1,4 Reduction"; product = "Allylic + Saturated Alcohols"; scheme = "Enone + NaBH₄ → 1,2/1,4 Mix";
          note = "Add CeCl₃·7H₂O (Luche conditions) to enforce selective 1,2-reduction.";
        } else {
          pathway = "Slow / Check Conditions"; scheme = "Enone + " + reagDisp;
        }
        return { pathway: pathway, m2Label: "Product", m2Val: product, m3Label: "Selectivity", m3Val: pathway.indexOf("1,2") !== -1 ? "Carbonyl C (Kinetic)" : "β-Carbon (Conjugate)", m4Label: "Equiv.", m4Val: stoich, scheme: scheme, steps: 0, stepDesc: "", note: note, log: "Enone → " + pathway };
      }

      if (sub === "ald_ket") {
        pathway = "Nucleophilic Addition (A<sub>N</sub>)";
        if (reag === "nabh4" || reag === "lialh4") product = "1° (RCHO) or 2° Alcohol (R₂CO)";
        else if (reag === "rmgbr") product = "2° or 3° Alcohol";
        else if (reag === "cuprate") { pathway = "No Reaction"; product = "Unreactive"; note = "Gilman cuprates do not add to simple aldehydes or ketones (use RMgBr/RLi)."; }
        else if (reag === "roh") {
          product = cond === "acid" ? "Acetal / Ketal (+ H₂O)" : "Hemiacetal (Reversible)";
          note = cond === "acid" ? "Acid catalysis drives full acetal formation (remove H₂O)." : "Requires H⁺ catalysis to reach the acetal.";
        } else if (reag === "amine1") { product = "Imine (C=NR) + H₂O"; note = "Optimal around mild acid (pH 4–5)."; }
        else if (reag === "amine2") product = "Enamine (C=C–NR₂) + H₂O";
        else if (reag === "wittig") { product = "Alkene (C=CHR) + Ph₃P=O"; note = "Unstabilized ylides favor (Z)-alkene; stabilized ylides favor (E)-alkene."; }
        else if (reag === "enolate") { product = "β-Hydroxy Carbonyl (Aldol)"; note = "With heat + base/acid, dehydrates via E1<sub>cb</sub> to α,β-unsaturated carbonyl."; }
        else product = "Hydrate (Gem-Diol, Reversible)";
        scheme = subDisp + " + " + reagDisp + " → " + product;
        return { pathway: pathway, m2Label: "Product", m2Val: product, m3Label: "Intermediate", m3Val: "Tetrahedral (No LG)", m4Label: "Conditions", m4Val: cond, scheme: scheme, steps: 0, stepDesc: "", note: note, log: subDisp + " → " + product };
      }

      const rank = { acyl_cl: 5, anhydride: 4, ester: 3, acid: 2, amide: 1 };
      if (reag === "nabh4") {
        if (sub === "acyl_cl") { pathway = "Reduction (Nuc<sub>AS</sub> + A<sub>N</sub>)"; product = "1° Alcohol"; stoich = "Excess"; }
        else { pathway = "No Reaction"; product = "Unreactive"; note = "NaBH₄ is too mild for esters, acids, anhydrides, or amides (use LiAlH₄)."; }
      } else if (reag === "lialh4") {
        pathway = "Complete Hydride Reduction"; stoich = "2+ eq"; product = sub === "amide" ? "Amine (RCH₂NR₂)" : "1° Alcohol (RCH₂OH)";
      } else if (reag === "rmgbr") {
        if (sub === "acid") { pathway = "Acid–Base Trap"; product = "RCOO⁻ + R–H (Alkane)"; note = "Grignard deprotonates RCOOH instead of adding to C=O."; }
        else if (sub === "amide") { pathway = "Very Slow / Unreactive"; product = "Minimal reaction"; }
        else { pathway = "Double Addition (Nuc<sub>AS</sub> + A<sub>N</sub>)"; stoich = "2 eq"; product = "3° Alcohol"; }
      } else if (reag === "cuprate") {
        if (sub === "acyl_cl") { pathway = "Nuc<sub>AS</sub> (Stops at Ketone)"; product = "Ketone (RCOR')"; }
        else { pathway = "No Reaction"; product = "Unreactive"; note = "Gilman cuprates only react cleanly with acyl chlorides."; }
      } else if (sub === "acid") {
        if (reag === "roh" && cond === "acid") { pathway = "Fischer Esterification (Nuc<sub>AS</sub>)"; product = "Ester (RCOOR') + H₂O"; }
        else if (cond === "base" || reag === "amine1" || reag === "amine2") {
          pathway = "Deprotonation (No Nuc<sub>AS</sub>)"; product = "Carboxylate Salt (RCOO⁻)";
          note = "Convert RCOOH to RCOCl (SOCl₂) first, or use DCC peptide coupling.";
        } else { pathway = "Unfavorable"; product = "Requires H⁺ or SOCl₂"; }
      } else if (sub === "amide") {
        if (reag === "h2o" && cond !== "neutral") {
          pathway = cond === "acid" ? "Acidic Amide Hydrolysis" : "Basic Amide Hydrolysis";
          product = cond === "acid" ? "RCOOH + NH₄⁺" : "RCOO⁻ + NH₃/RNH₂";
          note = "Amides are the least reactive acyl derivative; requires strong acid/base and prolonged heat.";
        } else {
          pathway = "Blocked / Uphill"; product = "No Reaction";
          note = "NH₂⁻/NR₂⁻ is a poor leaving group; hydrolysis requires H⁺ or OH⁻ + Δ.";
        }
      } else {
        const prodMap = { h2o: "Carboxylic Acid (or RCOO⁻ in base)", roh: "Ester", amine1: "1°/2° Amide", amine2: "3° Amide" };
        if (prodMap[reag]) {
          if (sub === "ester" && reag === "h2o" && cond === "neutral") { pathway = "Very Slow"; product = "Needs H⁺ or OH⁻ (Saponification)"; }
          else if (sub === "ester" && reag === "h2o" && cond === "base") { pathway = "Saponification (Irreversible)"; product = "Carboxylate (RCOO⁻) + ROH"; }
          else {
            pathway = "Nuc<sub>AS</sub> (Addition–Elimination)"; product = prodMap[reag];
            note = rank[sub] >= 4 ? "Proceeds rapidly (excellent leaving group)." : "Proceeds cleanly" + (cond !== "neutral" ? " under catalysis." : " (faster with heat).");
          }
        } else { pathway = "Check Reagent"; product = "—"; }
      }
      scheme = subDisp + " + " + reagDisp + " → " + product;
      return { pathway: pathway, m2Label: "Product", m2Val: product, m3Label: "Stoichiometry", m3Val: stoich, m4Label: "Conditions", m4Val: cond, scheme: scheme, steps: 0, stepDesc: "", note: note, log: subDisp + " + " + reagDisp + " → " + product };
    }

    function predictPericyclicMech() {
      const type = document.getElementById("periType").value;
      const pi = document.getElementById("periPi").value;
      const cond = document.getElementById("periCond").value;
      const isTh = cond === "thermal";
      let pathway = "Allowed", sym = "—", stereo = "—", scheme = "", note = "";

      if (type === "electro") {
        const is4n = pi === "4n";
        pathway = "Symmetry-Allowed (Concerted)";
        sym = is4n ? (isTh ? "Conrotatory" : "Disrotatory") : (isTh ? "Disrotatory" : "Conrotatory");
        stereo = sym + " ring closure/opening";
        scheme = (is4n ? "4n π" : "4n+2 π") + " (" + (isTh ? "Δ" : "hν") + ") → " + sym;
        note = "Woodward–Hoffmann rule: " + (is4n ? "4n π" : "4n+2 π") + " under " + (isTh ? "Δ" : "hν") + " → " + sym + ".";
      } else if (type === "diels") {
        pathway = isTh ? "Allowed [4<sub>s</sub> + 2<sub>s</sub>] Cycloaddition" : "Symmetry-Forbidden";
        sym = isTh ? "Suprafacial–Suprafacial" : "Antarafacial required";
        stereo = isTh ? "Syn-addition; Endo favored; s-cis diene" : "—";
        scheme = isTh ? "Diene (4π) + Dienophile (2π) → Cyclohexene (Endo)" : "Forbidden under hν";
        note = isTh ? "EDG on diene + EWG on dienophile accelerates reaction; gives ortho/para regioselectivity." : "Standard Diels–Alder is thermally allowed.";
      } else if (type === "cyclo22") {
        pathway = isTh ? "Symmetry-Forbidden (Concerted)" : "Allowed [2<sub>s</sub> + 2<sub>s</sub>] Cycloaddition";
        sym = isTh ? "Suprafacial–Suprafacial forbidden (4π)" : "Suprafacial–Suprafacial";
        stereo = isTh ? "—" : "Cyclobutane ring formed";
        scheme = isTh ? "Alkene + Alkene (Δ) → Forbidden" : "Alkene + Alkene (hν) → Cyclobutane";
      } else if (type === "sig33") {
        pathway = isTh ? "Allowed [3,3]-Sigmatropic" : "Symmetry-Forbidden";
        sym = isTh ? "Suprafacial–Suprafacial (6 e⁻)" : "—";
        stereo = isTh ? "Chair-like 6-membered TS (E-alkene favored)" : "—";
        scheme = isTh ? "1,5-Diene / Allyl Vinyl Ether (Δ) → Cope / Claisen" : "Thermally allowed";
      } else if (type === "sig15") {
        pathway = isTh ? "Allowed [1,5]-H Shift" : "Geometrically Disfavored";
        sym = isTh ? "Suprafacial (6 e⁻)" : "Antarafacial"; stereo = isTh ? "Retention across π-system" : "Blocked in small rings";
        scheme = isTh ? "Conjugated Diene (Δ) → [1,5]-H Shift" : "Antarafacial";
      } else if (type === "sig13") {
        pathway = isTh ? "Thermally Forbidden (Antarafacial)" : "Allowed [1,3]-H Shift";
        sym = isTh ? "Antarafacial (4 e⁻)" : "Suprafacial (4 e⁻)"; stereo = isTh ? "Cannot span small rings" : "Proceeds under hν";
        scheme = isTh ? "Alkene (Δ) → Forbidden" : "Alkene (hν) → [1,3]-H Shift";
      }
      return { pathway: pathway, m2Label: "Orbital Symmetry", m2Val: sym, m3Label: "Stereochemistry", m3Val: stereo, m4Label: "Activation", m4Val: isTh ? "Thermal (Δ)" : "Photo (hν)", scheme: scheme, steps: (type === "diels" && isTh) || type === "electro" ? 1 : 0, stepDesc: "1-step pericyclic concerted transition state.", note: note, log: type + " (" + cond + ") → " + pathway.replace(/<[^>]+>/g, "") };
    }

    function buildGuidedMechanismHtml(fam, res) {
      const p = String(res.pathway || "");
      if (!p || /no reaction|blocked|negligible|very slow|fails|requires|unreactive|activate leaving|check|not suitable|uphill/i.test(p)) {
        return "";
      }
      const fg = ptState.darkMode ? "#e2e8f0" : "#1e293b";
      const muted = ptState.darkMode ? "#94a3b8" : "#64748b";
      const red = "#dc2626";
      const blue = "#2563eb";
      const green = ptState.darkMode ? "#4ade80" : "#15803d";

      function curvedArrow(x1, y1, x2, y2, lift, col) {
        const c = col || red;
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const cx = (x1 + x2) / 2 + nx * lift, cy = (y1 + y2) / 2 + ny * lift;
        const tx = x2 - cx, ty = y2 - cy, tLen = Math.hypot(tx, ty) || 1;
        const ux = tx / tLen, uy = ty / tLen, pnx = -uy, pny = ux;
        const p1 = (x2 - ux * 6 + pnx * 3.5).toFixed(1) + "," + (y2 - uy * 6 + pny * 3.5).toFixed(1);
        const p2 = (x2 - ux * 6 - pnx * 3.5).toFixed(1) + "," + (y2 - uy * 6 - pny * 3.5).toFixed(1);
        return '<path d="M' + x1 + "," + y1 + " Q" + cx.toFixed(1) + "," + cy.toFixed(1) + " " + x2 + "," + y2 + '" fill="none" stroke="' + c + '" stroke-width="1.8" stroke-linecap="round"/>' +
          '<polygon points="' + x2 + "," + y2 + " " + p1 + " " + p2 + '" fill="' + c + '"/>';
      }

      let key = "";
      if (/e1cb|e1<sub>cb<\/sub>/i.test(p)) key = "e1cb";
      else if (/sn2|s<sub>n<\/sub>2|acetylide|chlorosulfite|pbr/i.test(p)) key = "sn2";
      else if (/sn1|s<sub>n<\/sub>1/i.test(p)) key = "sn1";
      else if (/e2/i.test(p)) key = "e2";
      else if (/e1/i.test(p)) key = "e1";
      else if (/eas/i.test(p)) key = "eas";
      else if (/sₙar|snar|s<sub>n<\/sub>ar/i.test(p)) key = "snar";
      else if (/benzyne/i.test(p)) key = "benzyne";
      else if (/nucas|nuc<sub>as<\/sub>|saponification|fischer|acyl chlorination/i.test(p)) key = "nuc_as";
      else if (/1,4-conjugate/i.test(p)) key = "carb_14";
      else if (/1,2-direct|nucleophilic addition|hydride reduction|controlled reduction/i.test(p)) key = "carb_add";
      else if (/hydroboration|epoxidation|dihydroxylation|hydrogenation|simmons|dissolving-metal/i.test(p)) key = "add_syn";
      else if (/electrophilic addition|hydration|oxymercuration|halogenation|halohydrin|free-radical/i.test(p)) key = "add_markov";
      else if (/oxidation/i.test(p)) key = "redox_alc";
      else if (/pericyclic|cycloaddition|sigmatropic|h-shift|symmetry-allowed/i.test(p)) key = "pericyclic";
      if (!key) return "";

      const MECH_CARDS = {
        sn2: {
          title: "Concerted Backside Displacement (S<sub>N</sub>2)",
          svg: '<text x="34" y="58" font-size="13" font-weight="800" fill="' + blue + '">Nuc:⁻</text><text x="122" y="58" font-size="13" font-weight="800" fill="' + fg + '">C(δ⁺)—LG(δ⁻)</text>' + curvedArrow(64, 44, 120, 44, -22, red) + curvedArrow(147, 50, 174, 44, -18, red) + '<text x="235" y="58" font-size="13" font-weight="800" fill="' + green + '">→ Nuc—C + :LG⁻</text>',
          steps: ["Nucleophile attacks the electrophilic α-carbon 180° opposite the leaving group.", "C–Nuc forms simultaneously as C–LG breaks in one concerted step.", "Walden inversion occurs at stereocenters."]
        },
        sn1: {
          title: "Two-Step Carbocation Substitution (S<sub>N</sub>1)",
          svg: '<text x="18" y="42" font-size="12" font-weight="800" fill="' + fg + '">R₃C—LG</text>' + curvedArrow(46, 35, 70, 28, -14, red) + '<text x="106" y="42" font-size="11" font-weight="700" fill="' + muted + '">slow</text><text x="108" y="56" font-size="13" font-weight="700" fill="' + muted + '">→</text><text x="142" y="42" font-size="12" font-weight="800" fill="#d97706">R₃C⁺</text><text x="140" y="76" font-size="12" font-weight="800" fill="' + blue + '">:Nuc</text>' + curvedArrow(155, 63, 155, 46, -12, red) + '<text x="206" y="56" font-size="12" font-weight="800" fill="' + green + '">→ (±) R₃C—Nuc</text>',
          steps: ["Slow, rate-determining C–LG ionization yields a planar sp² carbocation (check for 1,2-shifts).", "Nucleophile attacks top or bottom lobe equally (racemization)."]
        },
        e2: {
          title: "Concerted Anti-Periplanar Elimination (E2)",
          svg: '<text x="18" y="34" font-size="12" font-weight="800" fill="' + blue + '">B:⁻</text><text x="64" y="34" font-size="12" font-weight="800" fill="' + fg + '">H</text><line x1="69" y1="38" x2="69" y2="56" stroke="' + fg + '" stroke-width="2"/><text x="64" y="70" font-size="12" font-weight="800" fill="' + fg + '">C—C</text><line x1="88" y1="74" x2="88" y2="90" stroke="' + fg + '" stroke-width="2"/><text x="82" y="101" font-size="12" font-weight="800" fill="' + fg + '">LG</text>' + curvedArrow(38, 28, 61, 28, -12, red) + curvedArrow(71, 47, 79, 60, 10, red) + curvedArrow(90, 80, 96, 94, 10, red) + '<text x="155" y="64" font-size="13" font-weight="800" fill="' + green + '">→ C=C + BH + :LG⁻</text>',
          steps: ["Base abstracts an anti-periplanar β-proton (180° to LG).", "C–H electrons collapse into a C=C π-bond as LG departs in one concerted step."]
        },
        e1: {
          title: "Two-Step Unimolecular Elimination (E1)",
          svg: '<text x="16" y="42" font-size="12" font-weight="800" fill="' + fg + '">H—C—C—LG</text>' + curvedArrow(78, 36, 96, 28, -14, red) + '<text x="112" y="42" font-size="12" font-weight="800" fill="#d97706">→ H—C—C⁺</text><text x="122" y="76" font-size="11" font-weight="800" fill="' + blue + '">:B</text>' + curvedArrow(134, 65, 134, 46, -10, red) + curvedArrow(142, 42, 154, 46, -10, red) + '<text x="206" y="54" font-size="12" font-weight="800" fill="' + green + '">→ C=C (Zaitsev)</text>',
          steps: ["Slow C–LG cleavage generates a carbocation intermediate.", "Weak base removes a β-H to give the more-substituted (Zaitsev) alkene."]
        },
        e1cb: {
          title: "Conjugate Base Elimination (E1<sub>cb</sub>)",
          svg: '<text x="14" y="38" font-size="12" font-weight="800" fill="' + blue + '">B:⁻</text><text x="52" y="38" font-size="12" font-weight="800" fill="' + fg + '">H—CH(EWG)—C—LG</text>' + curvedArrow(34, 32, 50, 32, -12, red) + curvedArrow(63, 38, 76, 46, 12, red) + '<text x="104" y="76" font-size="12" font-weight="800" fill="#d97706">→ [EWG–CH⁻–C–LG]</text>' + curvedArrow(162, 62, 184, 62, -14, red) + curvedArrow(196, 68, 214, 60, -12, red) + '<text x="240" y="76" font-size="12" font-weight="800" fill="' + green + '">→ C=C(EWG)</text>',
          steps: ["Base deprotonates acidic α-H adjacent to the EWG, forming a stabilized carbanion/enolate.", "Lone pair collapses into C=C and expels even poor β-leaving groups like −OH."]
        },
        add_markov: {
          title: "Electrophilic π-Addition",
          svg: '<text x="22" y="52" font-size="13" font-weight="800" fill="' + fg + '">C=C</text><text x="86" y="36" font-size="12" font-weight="800" fill="' + blue + '">E⁺</text>' + curvedArrow(35, 44, 84, 34, -18, red) + '<text x="122" y="52" font-size="12" font-weight="800" fill="#d97706">→ C⁺(more-sub)—C—E</text><text x="148" y="84" font-size="12" font-weight="800" fill="' + blue + '">:Nuc⁻</text>' + curvedArrow(158, 72, 152, 56, -10, red) + '<text x="236" y="72" font-size="12" font-weight="800" fill="' + green + '">→ Markovnikov</text>',
          steps: ["Nucleophilic π-bond attacks the electrophile, placing δ⁺/C⁺ on the more-substituted carbon.", "Nucleophile captures the carbocation (or opens a bridged halonium ion anti)."]
        },
        add_syn: {
          title: "Concerted Syn Addition (No Carbocation)",
          svg: '<text x="32" y="64" font-size="13" font-weight="800" fill="' + fg + '">C = C</text><text x="30" y="30" font-size="12" font-weight="800" fill="' + blue + '">X — Y</text>' + curvedArrow(38, 52, 34, 34, -10, red) + curvedArrow(58, 34, 62, 52, -10, red) + '<text x="128" y="50" font-size="12" font-weight="800" fill="' + green + '">→ Syn (Same-Face) Product</text>',
          steps: ["Both new σ-bonds form in a single concerted transition state on the same face.", "No carbocation intermediate forms, preventing 1,2-rearrangements."]
        },
        eas: {
          title: "Electrophilic Aromatic Substitution (Arenium Ion)",
          svg: '<polygon points="40,26 58,36 58,58 40,68 22,58 22,36" fill="none" stroke="' + fg + '" stroke-width="2"/><circle cx="40" cy="47" r="10" fill="none" stroke="' + fg + '" stroke-width="1.4" stroke-dasharray="3,2"/><text x="86" y="34" font-size="12" font-weight="800" fill="' + blue + '">E⁺</text>' + curvedArrow(54, 42, 84, 32, -14, red) + '<text x="118" y="50" font-size="12" font-weight="800" fill="#d97706">→ [Arenium⁺ (H,E)]</text><text x="164" y="82" font-size="11" font-weight="800" fill="' + blue + '">:B</text>' + curvedArrow(176, 72, 184, 54, -10, red) + '<text x="242" y="52" font-size="12" font-weight="800" fill="' + green + '">→ Ar—E + HB⁺</text>',
          steps: ["Ring π-electrons attack E⁺ to form a resonance-stabilized arenium ion (slow step).", "Weak base abstracts H⁺ to rapidly restore aromaticity."]
        },
        snar: {
          title: "Nucleophilic Aromatic Substitution (S<sub>N</sub>Ar / Meisenheimer)",
          svg: '<text x="16" y="48" font-size="12" font-weight="800" fill="' + blue + '">Nuc:⁻</text><text x="68" y="48" font-size="12" font-weight="800" fill="' + fg + '">Ar(EWG)—X</text>' + curvedArrow(46, 38, 74, 38, -16, red) + '<text x="148" y="48" font-size="11.5" font-weight="800" fill="#d97706">→ [Meisenheimer⁻]</text>' + curvedArrow(224, 54, 244, 48, 12, red) + '<text x="262" y="48" font-size="12" font-weight="800" fill="' + green + '">→ Ar—Nuc + X⁻</text>',
          steps: ["Nucleophile adds to the ipso C–X carbon, pushing negative charge onto ortho/para EWGs.", "Rearomatization expels X⁻ (F⁻ leaves fastest because C–F polarization accelerates Step 1)."]
        },
        benzyne: {
          title: "Elimination–Addition via Benzyne Intermediate",
          svg: '<text x="14" y="48" font-size="12" font-weight="800" fill="' + blue + '">NH₂⁻</text><text x="64" y="48" font-size="12" font-weight="800" fill="' + fg + '">H—Ar—X</text>' + curvedArrow(42, 38, 66, 38, -14, red) + curvedArrow(102, 46, 118, 38, -12, red) + '<text x="136" y="48" font-size="12" font-weight="800" fill="#d97706">→ [Benzyne ≡]</text><text x="228" y="48" font-size="12" font-weight="800" fill="' + green + '">→ Ipso + Cine</text>',
          steps: ["Strong base removes an ortho-H, eliminating X⁻ to form a strained benzyne triple bond.", "Nucleophile adds to either end of the benzyne bond, giving an ipso/cine isomer mixture."]
        },
        nuc_as: {
          title: "Nucleophilic Acyl Substitution (Nuc<sub>AS</sub> • Tetrahedral Int.)",
          svg: '<text x="16" y="54" font-size="12" font-weight="800" fill="' + blue + '">Nuc:</text><text x="62" y="54" font-size="12" font-weight="800" fill="' + fg + '">R—C(=O)—LG</text>' + curvedArrow(40, 44, 80, 44, -18, red) + curvedArrow(84, 38, 92, 24, -10, red) + '<text x="146" y="54" font-size="11.5" font-weight="800" fill="#d97706">→ [R–C(O⁻)(Nuc)LG]</text>' + curvedArrow(192, 36, 184, 48, 10, red) + curvedArrow(228, 52, 246, 44, -12, red) + '<text x="266" y="54" font-size="12" font-weight="800" fill="' + green + '">→ RCONuc</text>',
          steps: ["Nucleophile attacks the carbonyl C, forming a tetrahedral alkoxide intermediate.", "C=O reforms by expelling the best leaving group (RCOCl &gt; (RCO)₂O &gt; RCOOR' ≈ RCOOH &gt; RCONR₂)."]
        },
        carb_add: {
          title: "Nucleophilic Carbonyl Addition (1,2)",
          svg: '<text x="18" y="54" font-size="12" font-weight="800" fill="' + blue + '">Nuc⁻ / H⁻</text><text x="96" y="54" font-size="12" font-weight="800" fill="' + fg + '">R₂C=O</text>' + curvedArrow(68, 44, 108, 44, -18, red) + curvedArrow(120, 42, 130, 28, -10, red) + '<text x="162" y="54" font-size="12" font-weight="800" fill="#d97706">→ R₂C(Nuc)O⁻</text><text x="256" y="54" font-size="12" font-weight="800" fill="' + green + '">→ Alcohol</text>',
          steps: ["Nucleophile attacks the δ⁺ carbonyl carbon while π-electrons move onto oxygen.", "Aqueous workup protonates oxygen to yield the alcohol."]
        },
        carb_14: {
          title: "Conjugate 1,4-Michael Addition (Soft Nucleophile)",
          svg: '<text x="14" y="54" font-size="12" font-weight="800" fill="' + blue + '">Soft Nuc</text><text x="76" y="54" font-size="12" font-weight="800" fill="' + fg + '">C=C—C=O</text>' + curvedArrow(56, 44, 78, 44, -16, red) + curvedArrow(88, 44, 104, 44, -14, red) + curvedArrow(116, 42, 128, 30, -10, red) + '<text x="156" y="54" font-size="12" font-weight="800" fill="#d97706">→ [Enolate]</text><text x="226" y="54" font-size="12" font-weight="800" fill="' + green + '">→ β-Adduct</text>',
          steps: ["Soft nucleophile attacks the electrophilic β-carbon, forming a stabilized enolate.", "Tautomerization / workup restores the stronger C=O bond."]
        },
        redox_alc: {
          title: "Alcohol Activation &amp; α-Elimination (Oxidation)",
          svg: '<text x="18" y="48" font-size="12" font-weight="800" fill="' + fg + '">R–CH(H)–O–Cr/I</text><text x="130" y="78" font-size="11" font-weight="800" fill="' + blue + '">:Base</text>' + curvedArrow(134, 66, 70, 54, 18, red) + curvedArrow(66, 40, 88, 38, -12, red) + curvedArrow(100, 42, 118, 36, -12, red) + '<text x="176" y="48" font-size="12" font-weight="800" fill="' + green + '">→ R–C=O</text>',
          steps: ["Alcohol oxygen coordinates to Cr(VI) or Dess–Martin I(V), turning –OH into a good leaving group.", "Base removes the α-C–H proton to form C=O (PCC stops at RCHO; Jones oxidizes further to RCOOH)."]
        },
        pericyclic: {
          title: "Concerted Cyclic Redistribution (Woodward–Hoffmann)",
          svg: '<circle cx="72" cy="50" r="24" fill="none" stroke="' + muted + '" stroke-width="1.2" stroke-dasharray="3,3"/>' + curvedArrow(54, 34, 90, 34, -10, red) + curvedArrow(94, 52, 74, 74, -10, red) + curvedArrow(66, 72, 48, 48, -10, red) + '<text x="128" y="54" font-size="12" font-weight="800" fill="' + green + '">→ Concerted Cyclic TS (Orbital Symmetry)</text>',
          steps: ["Bonds break and form simultaneously in a single cyclic transition state.", "Stereochemistry (conrotatory vs. disrotatory; endo) follows HOMO/LUMO symmetry under Δ or hν."]
        }
      };

      const card = MECH_CARDS[key];
      if (!card) return "";
      return '<details class="res-note" style="cursor:pointer;">' +
        '<summary style="font-weight:700;color:var(--cmp-heading, #8A1538);user-select:none;">Guided Mechanism &amp; Arrow Pushing</summary>' +
        '<div style="margin-top:8px;background:var(--bg-primary);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:10px;">' +
          '<div style="font-size:0.74rem;font-weight:800;margin-bottom:6px;color:var(--text-primary);">' + card.title + "</div>" +
          '<div style="overflow-x:auto;"><svg width="340" height="106" viewBox="0 0 340 106" style="display:block;">' + card.svg + "</svg></div>" +
          '<ol class="protocol-steps" style="margin-top:6px;">' + card.steps.map(function(s) { return "<li>" + s + "</li>"; }).join("") + "</ol>" +
        "</div>" +
      "</details>";
    }

    function runMechanismPredictor(logIt) {
      const fam = document.getElementById("mechFamily").value;
      const out = document.getElementById("mechResultBox");
      if (!out) return;

      let res;
      if (fam === "aliphatic") res = predictAliphaticMech();
      else if (fam === "alcohol_redox") res = predictRedoxMech();
      else if (fam === "alkene") res = predictAlkeneMech();
      else if (fam === "aromatic") res = predictAromaticMech();
      else if (fam === "carbonyl") res = predictCarbonylMech();
      else res = predictPericyclicMech();

      const schemeBanner = res.scheme
        ? '<div class="mono" style="font-size:0.82rem;font-weight:700;padding:7px 10px;margin-bottom:9px;border-radius:var(--radius-sm);background:var(--bg-primary);border:1px solid var(--border-color);color:var(--text-primary);">' + res.scheme + "</div>"
        : "";
      const energyHtml = res.steps ? buildEnergyProfileSvg(res.steps, res.stepDesc) : "";

      out.innerHTML =
        schemeBanner +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Dominant Pathway</div><div class="res-metric-val">' + res.pathway + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">' + res.m2Label + '</div><div class="res-metric-val" style="font-size:0.84rem;">' + res.m2Val + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">' + res.m3Label + '</div><div class="res-metric-val" style="font-size:0.8rem;">' + res.m3Val + "</div></div>" +
          (res.m4Val !== "—" ? '<div class="res-metric"><div class="res-metric-label">' + res.m4Label + '</div><div class="res-metric-val" style="font-size:0.8rem;">' + res.m4Val + "</div></div>" : "") +
        "</div>" +
        energyHtml +
        buildGuidedMechanismHtml(fam, res) +
        (res.note ? '<div class="res-note">' + res.note + "</div>" : "");

      if (logIt) logCalculation("Reaction Predictor", res.log);
    }

    onEl("mechFamily", "change", function() { syncMechUi(); renderMechPresets(); runMechanismPredictor(false); });
    onEl("aromReag", "change", function() { syncMechUi(); runMechanismPredictor(false); });
    onEl("periType", "change", function() { syncMechUi(); runMechanismPredictor(false); });
    ["mechSub", "mechLg", "mechNuc", "mechSolv", "mechHeat", "redoxSub", "redoxReag", "alkSub", "alkReag", "aromSub", "aromLg", "aromPos", "carbSub", "carbReag", "carbCond", "periPi", "periCond"].forEach(function(id) {
      onEl(id, "change", function() { runMechanismPredictor(false); });
    });
    onEl("calcMechBtn", "click", function() { runMechanismPredictor(true); });

    syncMechUi();
    renderMechPresets();
    runMechanismPredictor(false);

    // --- 9B. Step-by-Step CIP Priority Ranker (R/S & E/Z) ---
    const CIP_Z = { H: 1, B: 5, C: 6, N: 7, O: 8, F: 9, Si: 14, P: 15, S: 16, Cl: 17, Br: 35, I: 53 };
    const CIP_DEFAULT_MASS = { H: 1.008, B: 10.81, C: 12.01, N: 14.01, O: 16.00, F: 19.00, Si: 28.09, P: 30.97, S: 32.06, Cl: 35.45, Br: 79.90, I: 126.90 };
    const CIP_VALENCE = { H: 1, B: 3, C: 4, N: 3, O: 2, F: 1, Si: 4, P: 3, S: 2, Cl: 1, Br: 1, I: 1 };

    function normalizeCipFragment(raw) {
      let s = String(raw || "").trim().replace(/^[-–—]\s*/, "").replace(/≡/g, "#").replace(/\s+/g, "");
      if (!s) return "";
      if (/^(D|2H|\^2H)$/i.test(s)) return "[2H]";
      if (/^(T|3H|\^3H)$/i.test(s)) return "[3H]";
      if (/^(H|1H)$/i.test(s)) return "H";

      const exactMap = {
        Ph: "c1ccccc1", C6H5: "c1ccccc1", Cy: "C1CCCCC1", C6H11: "C1CCCCC1",
        Me: "C", Et: "CC", Pr: "CCC", nPr: "CCC", iPr: "C(C)C", tBu: "C(C)(C)C",
        Ac: "C(=O)C", CHO: "C(=O)H", COOH: "C(=O)O", CO2H: "C(=O)O",
        COCH3: "C(=O)C", COMe: "C(=O)C", COOCH3: "C(=O)OC", CO2Me: "C(=O)OC",
        CONH2: "C(=O)N", CN: "C#N", NO2: "N(=O)O", SO3H: "S(=O)(=O)O",
        CF3: "C(F)(F)F", CCl3: "C(Cl)(Cl)Cl", OCH3: "OC", OMe: "OC", OEt: "OCC",
        CH2OH: "CO", CH2Cl: "CCl", CH2Br: "CBr", CH2NH2: "CN", CH2Ph: "Cc1ccccc1",
        NH2: "N", NHCH3: "NC", NHMe: "NC", NMe2: "N(C)C"
      };
      if (exactMap[s]) return exactMap[s];

      s = s
        .replace(/COOH/g, "C(=O)O")
        .replace(/CO2H/g, "C(=O)O")
        .replace(/CHO/g, "C(=O)H")
        .replace(/COCH3/g, "C(=O)C")
        .replace(/CONH2/g, "C(=O)N")
        .replace(/NO2/g, "N(=O)O")
        .replace(/SO3H/g, "S(=O)(=O)O")
        .replace(/Ph/g, "c1ccccc1")
        .replace(/C6H5/g, "c1ccccc1")
        .replace(/CH3/g, "C")
        .replace(/CH2/g, "C")
        .replace(/CH/g, "C");

      s = s.replace(/\(([^()]+)\)(\d+)/g, function(_, grp, cnt) {
        return ("(" + grp + ")").repeat(Math.min(4, parseInt(cnt, 10)));
      });
      s = s.replace(/^((?:\([^()]+\))+)([A-Z][a-z]?)/, "$2$1");
      return s;
    }

    function buildCipTreeFromFragment(rawStr) {
      const smi = normalizeCipFragment(rawStr);
      if (!smi) return null;

      const nodes = [];
      const edges = [];
      const ringMap = {};
      const branchStack = [];
      let prevId = null;
      let nextOrder = 1;
      let i = 0;

      function addEdge(u, v, ord) {
        if (u == null || v == null || u === v) return;
        const exists = edges.some(function(e) { return (e.a === u && e.b === v) || (e.a === v && e.b === u); });
        if (!exists) edges.push({ a: u, b: v, order: ord });
      }

      while (i < smi.length) {
        const ch = smi[i];
        if (ch === "=") { nextOrder = 2; i++; continue; }
        if (ch === "#") { nextOrder = 3; i++; continue; }
        if (ch === "-") { nextOrder = 1; i++; continue; }
        if (ch === "(") { branchStack.push(prevId); nextOrder = 1; i++; continue; }
        if (ch === ")") { if (branchStack.length) prevId = branchStack.pop(); nextOrder = 1; i++; continue; }
        if (/\d/.test(ch)) {
          if (prevId !== null) {
            if (ringMap[ch]) {
              addEdge(ringMap[ch].id, prevId, nextOrder !== 1 ? nextOrder : ringMap[ch].order);
              delete ringMap[ch];
            } else {
              ringMap[ch] = { id: prevId, order: nextOrder };
            }
          }
          nextOrder = 1; i++; continue;
        }
        if (ch === "[") {
          const endIdx = smi.indexOf("]", i);
          if (endIdx === -1) return null;
          const inner = smi.slice(i + 1, endIdx);
          i = endIdx + 1;
          const m = inner.match(/^(\d+)?([A-Za-z][a-z]?)/);
          if (!m) return null;
          const elem = m[2][0].toUpperCase() + (m[2][1] ? m[2][1].toLowerCase() : "");
          const z = CIP_Z[elem];
          if (!z) return null;
          const mass = m[1] ? parseFloat(m[1]) : CIP_DEFAULT_MASS[elem];
          const id = nodes.length;
          nodes.push({ id: id, elem: elem, z: z, mass: mass, arom: false });
          addEdge(prevId, id, nextOrder);
          prevId = id; nextOrder = 1; continue;
        }
        if (/[A-Za-z]/.test(ch)) {
          let elem = ch, arom = false;
          if (ch >= "a" && ch <= "z") {
            arom = true; elem = ch.toUpperCase(); i++;
          } else if (i + 1 < smi.length && /[a-z]/.test(smi[i + 1]) && CIP_Z[ch + smi[i + 1]]) {
            elem = ch + smi[i + 1]; i += 2;
          } else {
            i++;
          }
          const z = CIP_Z[elem];
          if (!z) return null;
          const id = nodes.length;
          nodes.push({ id: id, elem: elem, z: z, mass: CIP_DEFAULT_MASS[elem], arom: arom });
          addEdge(prevId, id, nextOrder);
          prevId = id; nextOrder = 1; continue;
        }
        i++;
      }

      if (!nodes.length) return null;

      const aromUsed = new Set();
      edges.forEach(function(e) {
        if (e.order === 1 && nodes[e.a].arom && nodes[e.b].arom && !aromUsed.has(e.a) && !aromUsed.has(e.b)) {
          e.order = 2; aromUsed.add(e.a); aromUsed.add(e.b);
        }
      });

      const adj = nodes.map(function() { return []; });
      edges.forEach(function(e) {
        adj[e.a].push({ to: e.b, order: e.order });
        adj[e.b].push({ to: e.a, order: e.order });
      });

      function expandNode(nodeId, parentId, depth, pathSet) {
        const nd = nodes[nodeId];
        const treeNode = { elem: nd.elem, z: nd.z, mass: nd.mass, isPhantom: false, label: nd.elem, children: [] };
        if (depth >= 5) return treeNode;

        let usedValence = parentId !== null ? (adj[nodeId].find(function(e) { return e.to === parentId; }) || { order: 1 }).order : 1;
        if (parentId !== null) {
          const parentEdge = adj[nodeId].find(function(e) { return e.to === parentId; });
          const pOrder = parentEdge ? parentEdge.order : 1;
          for (let dup = 1; dup < pOrder; dup++) {
            const pnd = nodes[parentId];
            treeNode.children.push({ elem: pnd.elem, z: pnd.z, mass: pnd.mass, isPhantom: true, label: "(" + pnd.elem + ")", children: [] });
          }
        }

        adj[nodeId].forEach(function(e) {
          if (e.to === parentId) return;
          usedValence += e.order;
          const childNd = nodes[e.to];
          if (pathSet.has(e.to)) {
            for (let k = 0; k < e.order; k++) {
              treeNode.children.push({ elem: childNd.elem, z: childNd.z, mass: childNd.mass, isPhantom: true, label: "(" + childNd.elem + ")", children: [] });
            }
          } else {
            const nextPath = new Set(pathSet);
            nextPath.add(e.to);
            treeNode.children.push(expandNode(e.to, nodeId, depth + 1, nextPath));
            for (let dup = 1; dup < e.order; dup++) {
              treeNode.children.push({ elem: childNd.elem, z: childNd.z, mass: childNd.mass, isPhantom: true, label: "(" + childNd.elem + ")", children: [] });
            }
          }
        });

        if (nd.elem !== "H") {
          const impH = Math.max(0, (CIP_VALENCE[nd.elem] || 4) - usedValence);
          for (let h = 0; h < impH; h++) {
            treeNode.children.push({ elem: "H", z: 1, mass: 1.008, isPhantom: false, label: "H", children: [] });
          }
        }

        treeNode.children.sort(function(a, b) { return compareCipTrees(b, a).cmp; });
        return treeNode;
      }

      return expandNode(0, null, 0, new Set([0]));
    }

    function compareCipTrees(a, b) {
      if (a.z !== b.z) {
        return { cmp: a.z > b.z ? 1 : -1, sphere: 1, reason: a.label + " (Z=" + a.z + ") vs " + b.label + " (Z=" + b.z + ")" };
      }
      if (Math.abs(a.mass - b.mass) > 0.2) {
        return { cmp: a.mass > b.mass ? 1 : -1, sphere: 1, reason: "Isotope mass " + a.label + " (" + a.mass.toFixed(1) + ") vs " + b.label + " (" + b.mass.toFixed(1) + ")" };
      }

      let levelA = [a], levelB = [b];
      for (let sp = 2; sp <= 6; sp++) {
        const nextA = [], nextB = [];
        const maxLen = Math.max(levelA.length, levelB.length);
        for (let idx = 0; idx < maxLen; idx++) {
          const chA = levelA[idx] ? levelA[idx].children : [];
          const chB = levelB[idx] ? levelB[idx].children : [];
          const cLen = Math.max(chA.length, chB.length);
          for (let j = 0; j < cLen; j++) {
            const nA = chA[j] || { z: 0, mass: 0, label: "∅", children: [] };
            const nB = chB[j] || { z: 0, mass: 0, label: "∅", children: [] };
            if (nA.z !== nB.z) {
              const listA = chA.map(function(x) { return x.label; }).join(",") || "∅";
              const listB = chB.map(function(x) { return x.label; }).join(",") || "∅";
              return { cmp: nA.z > nB.z ? 1 : -1, sphere: sp, reason: "(" + listA + ") vs (" + listB + "): " + nA.label + " (Z=" + nA.z + ") vs " + nB.label + " (Z=" + nB.z + ")" };
            }
            if (Math.abs(nA.mass - nB.mass) > 0.2) {
              return { cmp: nA.mass > nB.mass ? 1 : -1, sphere: sp, reason: "Isotope " + nA.label + " (" + nA.mass.toFixed(1) + ") vs " + nB.label + " (" + nB.mass.toFixed(1) + ")" };
            }
            if (chA[j]) nextA.push(chA[j]);
            if (chB[j]) nextB.push(chB[j]);
          }
        }
        if (!nextA.length && !nextB.length) break;
        levelA = nextA; levelB = nextB;
      }
      return { cmp: 0, sphere: 0, reason: "Identical substituents" };
    }

    function runCipRanker(logIt) {
      const mode = document.getElementById("cipMode").value;
      const out = document.getElementById("cipResultBox");
      const svgWrap = document.getElementById("cipSvgWrap");
      if (!out || !svgWrap) return;

      const strokeCol = ptState.darkMode ? "#e2e8f0" : "#1e293b";
      const textCol = ptState.darkMode ? "#f8fafc" : "#0f172a";

      if (mode === "rs") {
        const items = [
          { slot: "Top", pos: [0.0, 1.0, 0.0], raw: document.getElementById("cipTop").value.trim() },
          { slot: "Left", pos: [-0.942809, -0.333333, 0.0], raw: document.getElementById("cipLeft").value.trim() },
          { slot: "Wedge", pos: [0.471405, -0.333333, 0.816497], raw: document.getElementById("cipWedge").value.trim() },
          { slot: "Dash", pos: [0.471405, -0.333333, -0.816497], raw: document.getElementById("cipDash").value.trim() }
        ];

        for (let i = 0; i < 4; i++) {
          items[i].tree = buildCipTreeFromFragment(items[i].raw);
          if (!items[i].tree) {
            out.classList.add("error");
            out.textContent = "Could not parse group '" + (items[i].raw || "(empty)") + "' at " + items[i].slot + ".";
            return;
          }
        }

        const sorted = items.slice().sort(function(a, b) { return compareCipTrees(b.tree, a.tree).cmp; });
        let hasTie = false;
        const stepLines = [];
        for (let k = 0; k < 3; k++) {
          const cmpRes = compareCipTrees(sorted[k].tree, sorted[k + 1].tree);
          if (cmpRes.cmp === 0) hasTie = true;
          stepLines.push("<li><strong>#" + (k + 1) + " " + formatChemFragmentHtml(sorted[k].raw) + " &gt; #" + (k + 2) + " " + formatChemFragmentHtml(sorted[k + 1].raw) + "</strong> (Sphere " + cmpRes.sphere + "): " + escapeHtml(cmpRes.reason) + "</li>");
        }
        sorted.forEach(function(item, idx) { item.prio = idx + 1; });

        function badgeFor(slotName) {
          const it = items.find(function(x) { return x.slot === slotName; });
          return { text: formatChemFragmentSvg(it.raw), prio: it.prio };
        }
        const bTop = badgeFor("Top"), bLeft = badgeFor("Left"), bWedge = badgeFor("Wedge"), bDash = badgeFor("Dash");
        svgWrap.innerHTML =
          '<svg width="260" height="160" viewBox="0 0 260 160">' +
            '<line x1="130" y1="82" x2="130" y2="30" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
            '<line x1="130" y1="82" x2="62" y2="118" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
            '<polygon points="130,82 186,125 193,113" fill="' + strokeCol + '"/>' +
            '<line x1="130" y1="82" x2="188" y2="52" stroke="' + strokeCol + '" stroke-width="2.2" stroke-dasharray="4,3"/>' +
            '<text x="130" y="20" text-anchor="middle" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(bTop.text) + ' <tspan fill="#dc2626">[#' + bTop.prio + "]</tspan></text>" +
            '<text x="42" y="135" text-anchor="middle" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(bLeft.text) + ' <tspan fill="#dc2626">[#' + bLeft.prio + "]</tspan></text>" +
            '<text x="208" y="135" text-anchor="middle" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(bWedge.text) + ' <tspan fill="#dc2626">[#' + bWedge.prio + "]</tspan></text>" +
            '<text x="208" y="48" text-anchor="middle" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(bDash.text) + ' <tspan fill="#dc2626">[#' + bDash.prio + "]</tspan></text>" +
          "</svg>";

        out.classList.remove("error");
        if (hasTie) {
          out.innerHTML =
            '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Stereocenter</div><div class="res-metric-val">Achiral (Tie)</div><div class="res-metric-sub">Two identical groups attached</div></div></div>' +
            '<ul class="protocol-steps">' + stepLines.join("") + "</ul>";
          return;
        }

        const p1 = sorted[0].pos, p2 = sorted[1].pos, p3 = sorted[2].pos, p4 = sorted[3].pos;
        const v1 = [p1[0] - p4[0], p1[1] - p4[1], p1[2] - p4[2]];
        const v2 = [p2[0] - p4[0], p2[1] - p4[1], p2[2] - p4[2]];
        const v3 = [p3[0] - p4[0], p3[1] - p4[1], p3[2] - p4[2]];
        const det =
          v1[0] * (v2[1] * v3[2] - v2[2] * v3[1]) -
          v1[1] * (v2[0] * v3[2] - v2[2] * v3[0]) +
          v1[2] * (v2[0] * v3[1] - v2[1] * v3[0]);
        const config = det < 0 ? "(R)" : "(S)";
        const p4Slot = sorted[3].slot;
        const p4Hint = p4Slot === "Dash"
          ? "Priority #4 on Dash → read 1→2→3 directly."
          : (p4Slot === "Wedge" ? "Priority #4 on Wedge → reverse 1→2→3." : "Priority #4 In-Plane (" + p4Slot + ") → solved via 3D parity.");

        out.innerHTML =
          '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Configuration</div><div class="res-metric-val">' + config + '</div><div class="res-metric-sub">' + p4Hint + "</div></div></div>" +
          '<ol class="protocol-steps" style="margin-top:8px;">' + stepLines.join("") + "</ol>";

        if (logIt) logCalculation("CIP R/S", config + " | " + sorted.map(function(s, i) { return "#" + (i + 1) + " " + formatChemFragmentSvg(s.raw); }).join(" > "));
      } else {
        const c1T = { raw: document.getElementById("cipC1Top").value.trim(), tree: null };
        const c1B = { raw: document.getElementById("cipC1Bot").value.trim(), tree: null };
        const c2T = { raw: document.getElementById("cipC2Top").value.trim(), tree: null };
        const c2B = { raw: document.getElementById("cipC2Bot").value.trim(), tree: null };

        [c1T, c1B, c2T, c2B].forEach(function(g) { g.tree = buildCipTreeFromFragment(g.raw); });
        if (!c1T.tree || !c1B.tree || !c2T.tree || !c2B.tree) {
          out.classList.add("error");
          out.textContent = "Enter 4 valid substituent fragments on the alkene.";
          return;
        }

        const cmp1 = compareCipTrees(c1T.tree, c1B.tree);
        const cmp2 = compareCipTrees(c2T.tree, c2B.tree);
        const p1Top = cmp1.cmp >= 0 ? 1 : 2;
        const p2Top = cmp2.cmp >= 0 ? 1 : 2;

        svgWrap.innerHTML =
          '<svg width="260" height="140" viewBox="0 0 260 140">' +
            '<line x1="100" y1="67" x2="160" y2="67" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
            '<line x1="100" y1="73" x2="160" y2="73" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
            '<line x1="100" y1="70" x2="64" y2="35" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
            '<line x1="100" y1="70" x2="64" y2="105" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
            '<line x1="160" y1="70" x2="196" y2="35" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
            '<line x1="160" y1="70" x2="196" y2="105" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
            '<text x="52" y="28" text-anchor="middle" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(formatChemFragmentSvg(c1T.raw)) + ' <tspan fill="#dc2626">[#' + p1Top + "]</tspan></text>" +
            '<text x="52" y="122" text-anchor="middle" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(formatChemFragmentSvg(c1B.raw)) + ' <tspan fill="#dc2626">[#' + (3 - p1Top) + "]</tspan></text>" +
            '<text x="208" y="28" text-anchor="middle" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(formatChemFragmentSvg(c2T.raw)) + ' <tspan fill="#dc2626">[#' + p2Top + "]</tspan></text>" +
            '<text x="208" y="122" text-anchor="middle" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(formatChemFragmentSvg(c2B.raw)) + ' <tspan fill="#dc2626">[#' + (3 - p2Top) + "]</tspan></text>" +
          "</svg>";

        out.classList.remove("error");
        if (cmp1.cmp === 0 || cmp2.cmp === 0) {
          out.innerHTML = '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Alkene Stereochemistry</div><div class="res-metric-val">No E/Z Isomerism</div><div class="res-metric-sub">Identical groups on at least one sp² carbon</div></div></div>';
          return;
        }

        const isZ = (cmp1.cmp > 0 && cmp2.cmp > 0) || (cmp1.cmp < 0 && cmp2.cmp < 0);
        const ezCfg = isZ ? "(Z)" : "(E)";
        out.innerHTML =
          '<div class="res-grid"><div class="res-metric"><div class="res-metric-label">Configuration</div><div class="res-metric-val">' + ezCfg + '</div><div class="res-metric-sub">' + (isZ ? "Same side (Zusammen)" : "Opposite sides (Entgegen)") + "</div></div></div>" +
          '<ul class="protocol-steps" style="margin-top:8px;">' +
            "<li><strong>C1:</strong> " + (cmp1.cmp > 0 ? formatChemFragmentHtml(c1T.raw) + " &gt; " + formatChemFragmentHtml(c1B.raw) : formatChemFragmentHtml(c1B.raw) + " &gt; " + formatChemFragmentHtml(c1T.raw)) + " (Sphere " + cmp1.sphere + ": " + escapeHtml(cmp1.reason) + ")</li>" +
            "<li><strong>C2:</strong> " + (cmp2.cmp > 0 ? formatChemFragmentHtml(c2T.raw) + " &gt; " + formatChemFragmentHtml(c2B.raw) : formatChemFragmentHtml(c2B.raw) + " &gt; " + formatChemFragmentHtml(c2T.raw)) + " (Sphere " + cmp2.sphere + ": " + escapeHtml(cmp2.reason) + ")</li>" +
          "</ul>";
        if (logIt) logCalculation("CIP E/Z", ezCfg + " | C1: " + formatChemFragmentSvg(c1T.raw) + "/" + formatChemFragmentSvg(c1B.raw) + ", C2: " + formatChemFragmentSvg(c2T.raw) + "/" + formatChemFragmentSvg(c2B.raw));
      }
    }

    onEl("cipMode", "change", function() {
      const isRs = document.getElementById("cipMode").value === "rs";
      document.getElementById("cipRsInputs").style.display = isRs ? "block" : "none";
      document.getElementById("cipEzInputs").style.display = isRs ? "none" : "block";
      document.getElementById("cipRsPresets").style.display = isRs ? "flex" : "none";
      document.getElementById("cipEzPresets").style.display = isRs ? "none" : "flex";
      runCipRanker(false);
    });
    onEl("calcCipBtn", "click", function() { runCipRanker(true); });
    ["cipTop", "cipLeft", "cipWedge", "cipDash", "cipC1Top", "cipC1Bot", "cipC2Top", "cipC2Bot"].forEach(function(id) {
      onEl(id, "input", function() { runCipRanker(false); });
    });
    document.querySelectorAll(".cip-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        const m = btn.dataset.mode;
        const g = btn.dataset.g.split(",");
        document.getElementById("cipMode").value = m;
        document.getElementById("cipRsInputs").style.display = m === "rs" ? "block" : "none";
        document.getElementById("cipEzInputs").style.display = m === "rs" ? "none" : "block";
        document.getElementById("cipRsPresets").style.display = m === "rs" ? "flex" : "none";
        document.getElementById("cipEzPresets").style.display = m === "rs" ? "none" : "flex";
        if (m === "rs") {
          document.getElementById("cipTop").value = g[0];
          document.getElementById("cipLeft").value = g[1];
          document.getElementById("cipWedge").value = g[2];
          document.getElementById("cipDash").value = g[3];
        } else {
          document.getElementById("cipC1Top").value = g[0];
          document.getElementById("cipC1Bot").value = g[1];
          document.getElementById("cipC2Top").value = g[2];
          document.getElementById("cipC2Bot").value = g[3];
        }
        runCipRanker(true);
      });
    });
    runCipRanker(false);

    // --- 9C. Fischer & Haworth Projection Converter ---
    let fischRows = [
      { L: "H", R: "OH" },
      { L: "OH", R: "H" },
      { L: "H", R: "OH" },
      { L: "H", R: "OH" }
    ];

    function renderFischerInputs() {
      const wrap = document.getElementById("fischRowsWrap");
      if (!wrap) return;
      wrap.innerHTML = fischRows.map(function(row, idx) {
        return '<div style="display:grid;grid-template-columns:34px minmax(0,1fr) auto minmax(0,1fr);gap:6px;align-items:center;">' +
          '<span class="mono" style="font-size:0.74rem;font-weight:700;color:var(--text-muted);">C' + (idx + 2) + "</span>" +
          '<input type="text" class="input-box mono fisch-in-l" data-idx="' + idx + '" value="' + escapeHtml(row.L) + '" placeholder="Left">' +
          '<button type="button" class="btn-small fisch-swap-row" data-idx="' + idx + '" title="Swap Left/Right">' + UI_ICONS.swap + "</button>" +
          '<input type="text" class="input-box mono fisch-in-r" data-idx="' + idx + '" value="' + escapeHtml(row.R) + '" placeholder="Right">' +
        "</div>";
      }).join("");

      wrap.querySelectorAll(".fisch-in-l").forEach(function(inp) {
        inp.addEventListener("input", function() { fischRows[parseInt(inp.dataset.idx, 10)].L = inp.value; runFischerConverter(false); });
      });
      wrap.querySelectorAll(".fisch-in-r").forEach(function(inp) {
        inp.addEventListener("input", function() { fischRows[parseInt(inp.dataset.idx, 10)].R = inp.value; runFischerConverter(false); });
      });
      wrap.querySelectorAll(".fisch-swap-row").forEach(function(btn) {
        btn.addEventListener("click", function() {
          const i = parseInt(btn.dataset.idx, 10);
          const tmp = fischRows[i].L;
          fischRows[i].L = fischRows[i].R;
          fischRows[i].R = tmp;
          renderFischerInputs();
          runFischerConverter(false);
        });
      });
    }

    function buildFischerBackboneStr(isTopDir, fromIdx, topCap, botCap) {
      let segs = [];
      if (isTopDir) {
        segs.push(normalizeCipFragment(topCap) || "C");
        for (let k = 0; k < fromIdx; k++) {
          const lSmi = normalizeCipFragment(fischRows[k].L) || "H";
          const rSmi = normalizeCipFragment(fischRows[k].R) || "H";
          const br = [];
          if (lSmi !== "H") br.push("(" + lSmi + ")");
          if (rSmi !== "H") br.push("(" + rSmi + ")");
          segs.push("C" + br.join(""));
        }
        return segs.reverse().join("");
      }
      for (let k = fromIdx + 1; k < fischRows.length; k++) {
        const lSmi = normalizeCipFragment(fischRows[k].L) || "H";
        const rSmi = normalizeCipFragment(fischRows[k].R) || "H";
        const br = [];
        if (lSmi !== "H") br.push("(" + lSmi + ")");
        if (rSmi !== "H") br.push("(" + rSmi + ")");
        segs.push("C" + br.join(""));
      }
      segs.push(normalizeCipFragment(botCap) || "C");
      return segs.join("");
    }

    function computeFischerCenterRS(idx, topCap, botCap) {
      const fPos = [
        { pos: [0, 0.8, -0.6], raw: buildFischerBackboneStr(true, idx, topCap, botCap) },
        { pos: [0, -0.8, -0.6], raw: buildFischerBackboneStr(false, idx, topCap, botCap) },
        { pos: [-0.8, 0, 0.6], raw: fischRows[idx].L.trim() },
        { pos: [0.8, 0, 0.6], raw: fischRows[idx].R.trim() }
      ];
      for (let i = 0; i < 4; i++) {
        fPos[i].tree = buildCipTreeFromFragment(fPos[i].raw);
        if (!fPos[i].tree) return "?";
      }
      const sorted = fPos.slice().sort(function(a, b) { return compareCipTrees(b.tree, a.tree).cmp; });
      for (let k = 0; k < 3; k++) {
        if (compareCipTrees(sorted[k].tree, sorted[k + 1].tree).cmp === 0) return "Achiral";
      }
      const p1 = sorted[0].pos, p2 = sorted[1].pos, p3 = sorted[2].pos, p4 = sorted[3].pos;
      const v1 = [p1[0] - p4[0], p1[1] - p4[1], p1[2] - p4[2]];
      const v2 = [p2[0] - p4[0], p2[1] - p4[1], p2[2] - p4[2]];
      const v3 = [p3[0] - p4[0], p3[1] - p4[1], p3[2] - p4[2]];
      const det =
        v1[0] * (v2[1] * v3[2] - v2[2] * v3[1]) -
        v1[1] * (v2[0] * v3[2] - v2[2] * v3[0]) +
        v1[2] * (v2[0] * v3[1] - v2[1] * v3[0]);
      return det < 0 ? "R" : "S";
    }

    let lastHaworthPyranoseSpec = null;

    function runFischerConverter(logIt) {
      const topCap = document.getElementById("fischTop").value.trim() || "CHO";
      const botCap = document.getElementById("fischBot").value.trim() || "CH2OH";
      const viewMode = document.getElementById("fischOutView").value;
      const svgWrap = document.getElementById("fischSvgWrap");
      const out = document.getElementById("fischResultBox");
      const toChairBtn = document.getElementById("fischToChairBtn");
      if (!svgWrap || !out) return;

      const strokeCol = ptState.darkMode ? "#e2e8f0" : "#1e293b";
      const textCol = ptState.darkMode ? "#f8fafc" : "#0f172a";
      const rsList = fischRows.map(function(_, idx) { return computeFischerCenterRS(idx, topCap, botCap); });

      const botRow = fischRows[fischRows.length - 1];
      let dlLabel = "—";
      if (botRow) {
        const isL = /^(OH|NH2|Cl|Br|F|OCH3)$/i.test(botRow.L.trim()) && !/^(OH|NH2|Cl|Br|F|OCH3)$/i.test(botRow.R.trim());
        const isD = /^(OH|NH2|Cl|Br|F|OCH3)$/i.test(botRow.R.trim()) && !/^(OH|NH2|Cl|Br|F|OCH3)$/i.test(botRow.L.trim());
        if (isD) dlLabel = "D-Configuration";
        else if (isL) dlLabel = "L-Configuration";
      }

      let isMeso = false;
      if (topCap.toUpperCase() === botCap.toUpperCase() && fischRows.length >= 2) {
        let sym = true;
        for (let k = 0; k < Math.floor(fischRows.length / 2); k++) {
          const rA = fischRows[k], rB = fischRows[fischRows.length - 1 - k];
          if (rA.L.trim() !== rB.L.trim() || rA.R.trim() !== rB.R.trim()) { sym = false; break; }
        }
        if (sym && rsList.some(function(x) { return x === "R" || x === "S"; })) isMeso = true;
      }

      const nR = fischRows.length;
      const fH = 70 + nR * 44;
      const topY = 26, botY = fH - 18;
      const topDisp = formatChemFragmentSvg(topCap);
      const botDisp = formatChemFragmentSvg(botCap);
      const fLines = [
        '<line x1="110" y1="' + topY + '" x2="110" y2="' + (botY - 10) + '" stroke="' + strokeCol + '" stroke-width="2.2"/>',
        '<text x="110" y="18" text-anchor="middle" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(topDisp) + "</text>",
        '<text x="110" y="' + (botY + 5) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(botDisp) + "</text>"
      ];
      fischRows.forEach(function(rw, idx) {
        const y = 52 + idx * 44;
        fLines.push('<line x1="72" y1="' + y + '" x2="148" y2="' + y + '" stroke="' + strokeCol + '" stroke-width="2.2"/>');
        fLines.push('<text x="64" y="' + (y + 4) + '" text-anchor="end" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(formatChemFragmentSvg(rw.L)) + "</text>");
        fLines.push('<text x="156" y="' + (y + 4) + '" text-anchor="start" font-size="12" font-weight="700" fill="' + textCol + '">' + escapeHtml(formatChemFragmentSvg(rw.R)) + "</text>");
        fLines.push('<text x="195" y="' + (y + 4) + '" text-anchor="start" font-size="10" font-weight="700" fill="#dc2626">(' + rsList[idx] + ")</text>");
      });
      const fischerSvg =
        '<div style="background:var(--bg-secondary);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px;text-align:center;">' +
          '<div class="prop-label" style="margin-bottom:4px;">Fischer Projection</div>' +
          '<svg width="225" height="' + fH + '" viewBox="0 0 225 ' + fH + '">' + fLines.join("") + "</svg>" +
        "</div>";

      let rightSvg = "";
      lastHaworthPyranoseSpec = null;

      if (viewMode === "zigzag") {
        if (toChairBtn) toChairBtn.style.display = "none";
        const stepX = 38, baseX = 36, midY = 82;
        const pts = [{ x: baseX, y: midY + 18, label: topDisp }];
        for (let k = 0; k < nR; k++) {
          pts.push({ x: baseX + (k + 1) * stepX, y: k % 2 === 0 ? (midY - 14) : (midY + 18), row: fischRows[k], up: k % 2 === 0 });
        }
        pts.push({ x: baseX + (nR + 1) * stepX, y: nR % 2 === 0 ? (midY - 14) : (midY + 18), label: botDisp });

        const zW = Math.max(230, baseX * 2 + (nR + 1) * stepX);
        const zElems = [];
        for (let i = 0; i < pts.length - 1; i++) {
          zElems.push('<line x1="' + pts[i].x + '" y1="' + pts[i].y + '" x2="' + pts[i + 1].x + '" y2="' + pts[i + 1].y + '" stroke="' + strokeCol + '" stroke-width="2.2"/>');
        }
        zElems.push('<text x="' + (pts[0].x - 4) + '" y="' + (pts[0].y + 14) + '" text-anchor="middle" font-size="11" font-weight="700" fill="' + textCol + '">' + escapeHtml(topDisp) + "</text>");
        const lastPt = pts[pts.length - 1];
        zElems.push('<text x="' + (lastPt.x + 4) + '" y="' + (lastPt.y + (lastPt.y < midY ? -8 : 14)) + '" text-anchor="middle" font-size="11" font-weight="700" fill="' + textCol + '">' + escapeHtml(botDisp) + "</text>");

        for (let k = 0; k < nR; k++) {
          const p = pts[k + 1];
          const wedgeLbl = formatChemFragmentSvg(p.up ? p.row.L : p.row.R);
          const dashLbl = formatChemFragmentSvg(p.up ? p.row.R : p.row.L);
          const dirY = p.up ? -1 : 1;
          const wx = p.x - 14, wy = p.y + dirY * 32;
          const dx = p.x + 14, dy = p.y + dirY * 32;
          zElems.push('<polygon points="' + p.x + "," + p.y + " " + (wx - 4) + "," + wy + " " + (wx + 4) + "," + wy + '" fill="' + strokeCol + '"/>');
          zElems.push('<line x1="' + p.x + '" y1="' + p.y + '" x2="' + dx + '" y2="' + dy + '" stroke="' + strokeCol + '" stroke-width="2" stroke-dasharray="3,2"/>');
          zElems.push('<text x="' + (wx - 2) + '" y="' + (wy + dirY * 11) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + textCol + '">' + escapeHtml(wedgeLbl) + "</text>");
          zElems.push('<text x="' + (dx + 2) + '" y="' + (dy + dirY * 11) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + textCol + '">' + escapeHtml(dashLbl) + "</text>");
        }
        rightSvg =
          '<div style="background:var(--bg-secondary);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px;text-align:center;overflow-x:auto;">' +
            '<div class="prop-label" style="margin-bottom:4px;">Wedge–Dash Zigzag</div>' +
            '<svg width="' + zW + '" height="164" viewBox="0 0 ' + zW + ' 164">' + zElems.join("") + "</svg>" +
          "</div>";
      } else {
        const isBeta = viewMode === "haworth_beta";
        if (nR !== 4 && nR !== 3) {
          if (toChairBtn) toChairBtn.style.display = "none";
          rightSvg = '<div style="background:var(--bg-secondary);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:12px;display:flex;align-items:center;justify-content:center;font-size:0.78rem;color:var(--text-secondary);">Haworth cyclization requires 3 chiral centers (pentofuranose) or 4 chiral centers (hexopyranose).</div>';
        } else {
          const isD = dlLabel !== "L-Configuration";
          const ch2ohUp = isD;
          const c1OhUp = isBeta ? ch2ohUp : !ch2ohUp;

          if (nR === 4) {
            const c2Up = fischRows[0].L.trim() === "OH";
            const c3Up = fischRows[1].L.trim() === "OH";
            const c4Up = fischRows[2].L.trim() === "OH";
            lastHaworthPyranoseSpec = [
              { c: 1, dir: c1OhUp ? "u" : "d", g: "OH" },
              { c: 2, dir: c2Up ? "u" : "d", g: "OH" },
              { c: 3, dir: c3Up ? "u" : "d", g: "OH" },
              { c: 4, dir: c4Up ? "u" : "d", g: "OH" },
              { c: 5, dir: ch2ohUp ? "u" : "d", g: "CH2OH" }
            ];
            if (toChairBtn) toChairBtn.style.display = "inline-flex";

            function hBond(x, y, up, lbl) {
              const ty = up ? (y - 24) : (y + 24);
              const ly = up ? (ty - 6) : (ty + 11);
              return '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + ty + '" stroke="' + strokeCol + '" stroke-width="2"/>' +
                '<text x="' + x + '" y="' + ly + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + (lbl === "OH" || lbl === "CH₂OH" ? "#dc2626" : textCol) + '">' + lbl + "</text>";
            }

            rightSvg =
              '<div style="background:var(--bg-secondary);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px;text-align:center;">' +
                '<div class="prop-label" style="margin-bottom:4px;">Haworth (' + (isBeta ? "β" : "α") + "-" + (isD ? "D" : "L") + "-Pyranose)</div>" +
                '<svg width="240" height="170" viewBox="0 0 240 170">' +
                  '<polygon points="150,55 190,85 162,115 78,115 50,85 90,55" fill="none" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
                  '<line x1="78" y1="115" x2="162" y2="115" stroke="' + strokeCol + '" stroke-width="4.2"/>' +
                  '<rect x="138" y="45" width="22" height="18" fill="var(--bg-secondary)"/>' +
                  '<text x="149" y="59" text-anchor="middle" font-size="13" font-weight="800" fill="#dc2626">O</text>' +
                  hBond(190, 85, c1OhUp, "OH") + hBond(162, 115, c2Up, "OH") + hBond(78, 115, c3Up, "OH") + hBond(50, 85, c4Up, "OH") + hBond(90, 55, ch2ohUp, "CH₂OH") +
                "</svg>" +
              "</div>";
          } else {
            if (toChairBtn) toChairBtn.style.display = "none";
            const c2Up = fischRows[0].L.trim() === "OH";
            const c3Up = fischRows[1].L.trim() === "OH";
            function fBond(x, y, up, lbl) {
              const ty = up ? (y - 24) : (y + 24);
              const ly = up ? (ty - 6) : (ty + 11);
              return '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + ty + '" stroke="' + strokeCol + '" stroke-width="2"/>' +
                '<text x="' + x + '" y="' + ly + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + (lbl === "OH" || lbl === "CH₂OH" ? "#dc2626" : textCol) + '">' + lbl + "</text>";
            }
            rightSvg =
              '<div style="background:var(--bg-secondary);border:1px solid var(--border-color);border-radius:var(--radius-sm);padding:8px;text-align:center;">' +
                '<div class="prop-label" style="margin-bottom:4px;">Haworth (' + (isBeta ? "β" : "α") + "-" + (isD ? "D" : "L") + "-Furanose)</div>" +
                '<svg width="240" height="170" viewBox="0 0 240 170">' +
                  '<polygon points="120,44 176,78 152,116 88,116 64,78" fill="none" stroke="' + strokeCol + '" stroke-width="2.2"/>' +
                  '<line x1="88" y1="116" x2="152" y2="116" stroke="' + strokeCol + '" stroke-width="4.2"/>' +
                  '<rect x="109" y="34" width="22" height="18" fill="var(--bg-secondary)"/>' +
                  '<text x="120" y="48" text-anchor="middle" font-size="13" font-weight="800" fill="#dc2626">O</text>' +
                  fBond(176, 78, c1OhUp, "OH") + fBond(152, 116, c2Up, "OH") + fBond(88, 116, c3Up, "OH") + fBond(64, 78, ch2ohUp, "CH₂OH") +
                "</svg>" +
              "</div>";
          }
        }
      }

      svgWrap.innerHTML = fischerSvg + rightSvg;
      out.classList.remove("error");
      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Descriptors (C2–C' + (nR + 1) + ')</div><div class="res-metric-val" style="font-size:0.86rem;">' + rsList.map(function(r, i) { return (i + 2) + r; }).join(", ") + '</div><div class="res-metric-sub">' + dlLabel + (isMeso ? " • Meso (Achiral)" : "") + "</div></div>" +
        "</div>";
      if (logIt) logCalculation("Fischer / Haworth", topDisp + "… → " + rsList.map(function(r, i) { return (i + 2) + r; }).join(",") + " (" + dlLabel + ")");
    }

    onEl("fischAddRowBtn", "click", function() { if (fischRows.length < 4) { fischRows.push({ L: "H", R: "OH" }); renderFischerInputs(); runFischerConverter(false); } });
    onEl("fischRemRowBtn", "click", function() { if (fischRows.length > 1) { fischRows.pop(); renderFischerInputs(); runFischerConverter(false); } });
    onEl("fischRot180Btn", "click", function() {
      const tmp = document.getElementById("fischTop").value;
      document.getElementById("fischTop").value = document.getElementById("fischBot").value;
      document.getElementById("fischBot").value = tmp;
      fischRows = fischRows.slice().reverse().map(function(r) { return { L: r.R, R: r.L }; });
      renderFischerInputs(); runFischerConverter(false);
    });
    onEl("fischMirrorBtn", "click", function() {
      fischRows = fischRows.map(function(r) { return { L: r.R, R: r.L }; });
      renderFischerInputs(); runFischerConverter(false);
    });
    onEl("fischOutView", "change", function() { runFischerConverter(false); });
    onEl("calcFischerBtn", "click", function() { runFischerConverter(true); });
    onEl("fischTop", "input", function() { runFischerConverter(false); });
    onEl("fischBot", "input", function() { runFischerConverter(false); });
    document.querySelectorAll(".fisch-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("fischTop").value = btn.dataset.top;
        document.getElementById("fischBot").value = btn.dataset.bot;
        fischRows = btn.dataset.rows.split(",").map(function(pair) { const lr = pair.split("|"); return { L: lr[0], R: lr[1] }; });
        renderFischerInputs(); runFischerConverter(true);
      });
    });

    onEl("fischToChairBtn", "click", function() {
      if (!lastHaworthPyranoseSpec) return;
      chairState = [{ u: "H", d: "H" }, { u: "H", d: "H" }, { u: "H", d: "H" }, { u: "H", d: "H" }, { u: "H", d: "H" }, { u: "H", d: "H" }];
      lastHaworthPyranoseSpec.forEach(function(item) { chairState[item.c - 1][item.dir] = item.g; });
      renderChairInputs();
      runChairCalculator(false);
      activateOrgChemDomain("chair");
    });

    renderFischerInputs();
    runFischerConverter(false);

        // --- 9D. Chair Conformation & Newman Projection ---
    const CHAIR_A_VALUES = { H: 0.0, F: 0.6, CN: 0.7, Cl: 2.0, Br: 2.0, OCH3: 3.1, OH: 3.7, CH2OH: 7.3, COOH: 5.9, CH3: 7.3, Et: 7.5, iPr: 9.2, Ph: 12.1, tBu: 20.5 };
    const CHAIR_GROUP_OPTIONS = ["H", "CH3", "Et", "iPr", "tBu", "Ph", "OH", "OCH3", "CH2OH", "Cl", "Br", "F", "CN", "COOH"];

    let chairState = [
      { u: "CH3", d: "H" }, { u: "H", d: "CH3" }, { u: "H", d: "H" },
      { u: "H", d: "H" }, { u: "H", d: "H" }, { u: "H", d: "H" }
    ];

    function renderChairInputs() {
      const tb = document.getElementById("chairInputsTbody");
      if (!tb) return;
      tb.innerHTML = chairState.map(function(row, idx) {
        const optsU = CHAIR_GROUP_OPTIONS.map(function(g) { return '<option value="' + g + '"' + (row.u === g ? " selected" : "") + ">" + formatChemFragmentSvg(g) + "</option>"; }).join("");
        const optsD = CHAIR_GROUP_OPTIONS.map(function(g) { return '<option value="' + g + '"' + (row.d === g ? " selected" : "") + ">" + formatChemFragmentSvg(g) + "</option>"; }).join("");
        return "<tr><td class='mono'><strong>C" + (idx + 1) + "</strong></td><td><select class='chair-sel-u' data-idx='" + idx + "'>" + optsU + "</select></td><td><select class='chair-sel-d' data-idx='" + idx + "'>" + optsD + "</select></td></tr>";
      }).join("");

      tb.querySelectorAll(".chair-sel-u").forEach(function(sel) {
        sel.addEventListener("change", function() { chairState[parseInt(sel.dataset.idx, 10)].u = sel.value; runChairCalculator(false); });
      });
      tb.querySelectorAll(".chair-sel-d").forEach(function(sel) {
        sel.addEventListener("change", function() { chairState[parseInt(sel.dataset.idx, 10)].d = sel.value; runChairCalculator(false); });
      });
    }

    function runChairCalculator(logIt) {
      const svgWrap = document.getElementById("chairSvgWrap");
      const out = document.getElementById("chairResultBox");
      if (!svgWrap || !out) return;

      let e1 = 0, e2 = 0;
      const axialList1 = [], axialList2 = [];
      for (let i = 0; i < 6; i++) {
        const odd = i % 2 === 0;
        const axGrp1 = odd ? chairState[i].u : chairState[i].d;
        const axGrp2 = odd ? chairState[i].d : chairState[i].u;
        e1 += CHAIR_A_VALUES[axGrp1] || 0;
        e2 += CHAIR_A_VALUES[axGrp2] || 0;
        if (axGrp1 !== "H") axialList1.push({ up: odd });
        if (axGrp2 !== "H") axialList2.push({ up: !odd });
      }
      function diaxialPenalty(list) {
        let pen = 0;
        for (let a = 0; a < list.length; a++) {
          for (let b = a + 1; b < list.length; b++) { if (list[a].up === list[b].up) pen += 8.0; }
        }
        return pen;
      }
      e1 += diaxialPenalty(axialList1);
      e2 += diaxialPenalty(axialList2);

      const dG = e2 - e1;
      const keq = Math.exp(-dG / (8.31446 * 298.15 / 1000));
      const pct1 = (1 / (1 + keq)) * 100;
      const pct2 = 100 - pct1;
      const strokeCol = ptState.darkMode ? "#e2e8f0" : "#1e293b";
      const textCol = ptState.darkMode ? "#f8fafc" : "#0f172a";

      function drawChairSvg(ox, isFlipped, title) {
        const v1 = isFlipped
          ? [ [ox + 150, 82], [ox + 112, 102], [ox + 58, 92], [ox + 26, 56], [ox + 64, 38], [ox + 118, 48] ]
          : [ [ox + 150, 56], [ox + 118, 92], [ox + 64, 102], [ox + 26, 82], [ox + 58, 48], [ox + 112, 38] ];
        const eqDir = [ [18, 6], [14, -10], [-14, 10], [-18, -6], [-14, 10], [14, -10] ];
        const parts = [
          '<text x="' + (ox + 88) + '" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="' + textCol + '">' + title + "</text>",
          '<polygon points="' + v1.map(function(p) { return p[0] + "," + p[1]; }).join(" ") + '" fill="none" stroke="' + strokeCol + '" stroke-width="2.1"/>'
        ];
        for (let i = 0; i < 6; i++) {
          const odd = i % 2 === 0;
          const upIsAx = isFlipped ? !odd : odd;
          const axG = upIsAx ? chairState[i].u : chairState[i].d;
          const eqG = upIsAx ? chairState[i].d : chairState[i].u;
          const pt = v1[i];
          const ay = upIsAx ? (pt[1] - 22) : (pt[1] + 22);
          const ex = pt[0] + eqDir[i][0], ey = pt[1] + eqDir[i][1];
          if (axG !== "H") {
            parts.push('<line x1="' + pt[0] + '" y1="' + pt[1] + '" x2="' + pt[0] + '" y2="' + ay + '" stroke="#dc2626" stroke-width="2"/>');
            parts.push('<text x="' + pt[0] + '" y="' + (upIsAx ? ay - 4 : ay + 10) + '" text-anchor="middle" font-size="9.5" font-weight="800" fill="#dc2626">' + escapeHtml(formatChemFragmentSvg(axG)) + "</text>");
          }
          if (eqG !== "H") {
            parts.push('<line x1="' + pt[0] + '" y1="' + pt[1] + '" x2="' + ex + '" y2="' + ey + '" stroke="#16a34a" stroke-width="2"/>');
            parts.push('<text x="' + (ex + (eqDir[i][0] > 0 ? 10 : -10)) + '" y="' + (ey + 3) + '" text-anchor="middle" font-size="9.5" font-weight="800" fill="#16a34a">' + escapeHtml(formatChemFragmentSvg(eqG)) + "</text>");
          }
        }
        return parts.join("");
      }

      svgWrap.innerHTML =
        '<svg width="390" height="136" viewBox="0 0 390 136">' +
          drawChairSvg(0, false, "Chair 1 (" + pct1.toFixed(0) + "%)") +
          '<text x="195" y="74" text-anchor="middle" font-size="16" font-weight="700" fill="' + strokeCol + '">⇌</text>' +
          drawChairSvg(214, true, "Chair 2 (" + pct2.toFixed(0) + "%)") +
        "</svg>";

      const favLbl = Math.abs(pct1 - pct2) < 1 ? "Equal Energy (50:50)" : (pct1 > pct2 ? "Chair 1 Favored (" + pct1.toFixed(1) + "%)" : "Chair 2 Favored (" + pct2.toFixed(1) + "%)");
      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Favored Conformer</div><div class="res-metric-val" style="font-size:0.86rem;">' + favLbl + '</div><div class="res-metric-sub">Axial=Red, Eq=Green</div></div>' +
          '<div class="res-metric"><div class="res-metric-label">Strain E₁ / E₂</div><div class="res-metric-val" style="font-size:0.84rem;">' + e1.toFixed(1) + " / " + e2.toFixed(1) + ' kJ/mol</div><div class="res-metric-sub">ΔG = ' + dG.toFixed(2) + " kJ/mol</div></div>" +
        "</div>";
      if (logIt) logCalculation("Chair Flip", favLbl + " (E₁=" + e1.toFixed(1) + ", E₂=" + e2.toFixed(1) + " kJ/mol)");
    }

    document.querySelectorAll(".chair-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        chairState = [{ u: "H", d: "H" }, { u: "H", d: "H" }, { u: "H", d: "H" }, { u: "H", d: "H" }, { u: "H", d: "H" }, { u: "H", d: "H" }];
        btn.dataset.spec.split(",").forEach(function(part) {
          const seg = part.split(":");
          chairState[parseInt(seg[0], 10) - 1][seg[1]] = seg[2];
        });
        renderChairInputs(); runChairCalculator(true);
      });
    });
    renderChairInputs();
    runChairCalculator(false);

    const NEWM_GROUPS = ["H", "CH3", "Et", "iPr", "tBu", "Cl", "Br", "OH", "Ph"];
    (function populateNewmanSelects() {
      const ids = ["newmF1", "newmF2", "newmF3", "newmB1", "newmB2", "newmB3"];
      const defs = ["CH3", "H", "H", "CH3", "H", "H"];
      ids.forEach(function(id, i) {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerHTML = NEWM_GROUPS.map(function(g) { return '<option value="' + g + '"' + (g === defs[i] ? " selected" : "") + ">" + formatChemFragmentSvg(g) + "</option>"; }).join("");
        el.addEventListener("change", runNewman);
      });
    })();

    function newmanPairStrain(g1, g2, absDeltaDeg) {
      const w1 = CHAIR_A_VALUES[g1] || 0, w2 = CHAIR_A_VALUES[g2] || 0;
      const isBothH = g1 === "H" && g2 === "H";
      const isOneH = (g1 === "H") !== (g2 === "H");
      const eclipPeak = isBothH ? 4.0 : (isOneH ? (4.0 + 0.25 * (w1 + w2)) : (4.5 + 0.55 * (w1 + w2)));
      const gauchePeak = (!isBothH && !isOneH) ? (0.26 * (w1 + w2)) : 0;
      const rad = (absDeltaDeg * Math.PI) / 180;
      return eclipPeak * Math.pow(Math.cos(1.5 * rad), 2) * (absDeltaDeg < 60 ? 1 : 0.2) + gauchePeak * Math.exp(-Math.pow((absDeltaDeg - 60) / 28, 2));
    }

    function computeNewmanTotalStrain(fArr, bArr, thetaDeg) {
      const fAng = [0, 120, 240];
      let total = 0;
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          let diff = Math.abs(fAng[i] - ((fAng[j] + thetaDeg) % 360)) % 360;
          if (diff > 180) diff = 360 - diff;
          if (diff < 95) total += newmanPairStrain(fArr[i], bArr[j], diff);
        }
      }
      return total;
    }

    function runNewman() {
      const fArr = [document.getElementById("newmF1").value, document.getElementById("newmF2").value, document.getElementById("newmF3").value];
      const bArr = [document.getElementById("newmB1").value, document.getElementById("newmB2").value, document.getElementById("newmB3").value];
      const theta = ((parseFloat(document.getElementById("newmAngleNum").value) || 0) % 360 + 360) % 360;
      const svgWrap = document.getElementById("newmSvgWrap");
      const eWrap = document.getElementById("newmEnergySvgWrap");
      const out = document.getElementById("newmResultBox");
      if (!svgWrap || !eWrap || !out) return;

      const strokeCol = ptState.darkMode ? "#e2e8f0" : "#1e293b";
      const textCol = ptState.darkMode ? "#f8fafc" : "#0f172a";
      const cx = 75, cy = 75, R = 28, fDegs = [0, 120, 240];
      const parts = ['<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke="' + strokeCol + '" stroke-width="2"/>'];

      fDegs.forEach(function(baseD, idx) {
        const rad = ((baseD + theta - 90) * Math.PI) / 180;
        const x1 = cx + R * Math.cos(rad), y1 = cy + R * Math.sin(rad);
        const x2 = cx + 52 * Math.cos(rad), y2 = cy + 52 * Math.sin(rad);
        const lx = cx + 63 * Math.cos(rad), ly = cy + 63 * Math.sin(rad) + 3.5;
        parts.push('<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="#2563eb" stroke-width="2.1"/>');
        parts.push('<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#2563eb">' + escapeHtml(formatChemFragmentSvg(bArr[idx])) + "</text>");
      });
      fDegs.forEach(function(d, idx) {
        const rad = ((d - 90) * Math.PI) / 180;
        const x2 = cx + 44 * Math.cos(rad), y2 = cy + 44 * Math.sin(rad);
        const lx = cx + 57 * Math.cos(rad), ly = cy + 57 * Math.sin(rad) + 3.5;
        parts.push('<line x1="' + cx + '" y1="' + cy + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + strokeCol + '" stroke-width="2.4"/>');
        parts.push('<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="800" fill="' + textCol + '">' + escapeHtml(formatChemFragmentSvg(fArr[idx])) + "</text>");
      });
      parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="3.5" fill="' + strokeCol + '"/>');
      svgWrap.innerHTML = '<svg width="150" height="150" viewBox="0 0 150 150">' + parts.join("") + "</svg>";

      const ePts = [];
      let maxE = 1;
      for (let a = 0; a <= 360; a += 10) {
        const ev = computeNewmanTotalStrain(fArr, bArr, a);
        ePts.push({ a: a, e: ev });
        if (ev > maxE) maxE = ev;
      }
      const curE = computeNewmanTotalStrain(fArr, bArr, theta);
      const pw = 160, ph = 110, padL = 12, padT = 16;
      const poly = ePts.map(function(p) {
        return (padL + (p.a / 360) * (pw - 24)).toFixed(1) + "," + (padT + (ph - 28) - (p.e / maxE) * (ph - 36)).toFixed(1);
      }).join(" ");
      const curX = padL + (theta / 360) * (pw - 24);
      const curY = padT + (ph - 28) - (curE / maxE) * (ph - 36);

      eWrap.innerHTML =
        '<svg width="100%" height="132" viewBox="0 0 160 120">' +
          '<text x="80" y="12" text-anchor="middle" font-size="9" font-weight="700" fill="' + textCol + '">Strain Energy (0°–360°)</text>' +
          '<polyline fill="none" stroke="#dc2626" stroke-width="2" points="' + poly + '"/>' +
          '<circle cx="' + curX.toFixed(1) + '" cy="' + curY.toFixed(1) + '" r="4.5" fill="#16a34a"/>' +
          '<text x="12" y="114" font-size="8.5" fill="' + textCol + '">0°</text>' +
          '<text x="72" y="114" font-size="8.5" fill="' + textCol + '">180°</text>' +
          '<text x="132" y="114" font-size="8.5" fill="' + textCol + '">360°</text>' +
        "</svg>";

      const rem = theta % 120;
      const nearEclipsed = rem < 18 || rem > 102;
      const confName = nearEclipsed
        ? (theta < 20 || theta > 340 ? "Syn-Periplanar (Eclipsed)" : "Eclipsed")
        : (Math.abs(theta - 180) <= 22 ? "Anti-Periplanar (Lowest)" : "Gauche (Staggered)");

      out.innerHTML =
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Conformation</div><div class="res-metric-val" style="font-size:0.84rem;">' + confName + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Total Strain</div><div class="res-metric-val">' + curE.toFixed(1) + " kJ/mol</div></div>" +
        "</div>";
    }

    bindRangeAndNumber("newmAngle", "newmAngleNum", runNewman);
    document.querySelectorAll(".newm-ang-btn").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.getElementById("newmAngle").value = btn.dataset.ang;
        document.getElementById("newmAngleNum").value = btn.dataset.ang;
        runNewman();
      });
    });
    onEl("newmStepPlusBtn", "click", function() {
      const next = ((parseFloat(document.getElementById("newmAngleNum").value) || 0) + 60) % 360;
      document.getElementById("newmAngle").value = next;
      document.getElementById("newmAngleNum").value = next;
      runNewman();
    });
    document.querySelectorAll(".newm-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        const f = btn.dataset.f.split(","), b = btn.dataset.b.split(",");
        document.getElementById("newmF1").value = f[0];
        document.getElementById("newmF2").value = f[1];
        document.getElementById("newmF3").value = f[2];
        document.getElementById("newmB1").value = b[0];
        document.getElementById("newmB2").value = b[1];
        document.getElementById("newmB3").value = b[2];
        document.getElementById("newmAngle").value = btn.dataset.ang;
        document.getElementById("newmAngleNum").value = btn.dataset.ang;
        runNewman();
      });
    });
    runNewman();
  
/* =====================================================================
       4B. RRL FINDER (OPENALEX + CROSSREF, BOOLEAN, FILTERS, PAGING, LOG)
    ===================================================================== */
    const RRL_STORAGE_KEY = "labassist_rrl_saved_v1";
    const rrlState = {
      results: [],
      rawResults: [],
      lastOpts: null,
      saved: [],
      style: "apa7",
      page: 1,
      perPage: 10
    };

    try {
      const parsedSaved = JSON.parse(localStorage.getItem(RRL_STORAGE_KEY) || "[]");
      if (Array.isArray(parsedSaved)) rrlState.saved = parsedSaved;
    } catch (e) {
      rrlState.saved = [];
    }

    function rrlEscape(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function normalizeRrlDoi(raw) {
      if (!raw) return "";
      return String(raw)
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\/(dx\.)?doi\.org\//, "")
        .trim();
    }

    function detectDoiQuery(raw) {
      const cleaned = normalizeRrlDoi(raw);
      return /^10\.\d{4,9}\/\S+$/i.test(cleaned) ? cleaned : "";
    }

    function buildBooleanExpression() {
      const andRaw = (document.getElementById("rrlBoolAnd")?.value || "").trim();
      const orRaw = (document.getElementById("rrlBoolOr")?.value || "").trim();
      const phraseRaw = (document.getElementById("rrlBoolPhrase")?.value || "").trim().replace(/^"+|"+$/g, "");
      const notRaw = (document.getElementById("rrlBoolNot")?.value || "").trim();

      const parts = [];
      if (andRaw) {
        const andTerms = andRaw.split(/\s+/).filter(Boolean);
        if (andTerms.length) parts.push(andTerms.join(" AND "));
      }
      if (orRaw) {
        const orTerms = orRaw.split(/[\s,]+/).filter(Boolean);
        if (orTerms.length > 1) parts.push("(" + orTerms.join(" OR ") + ")");
        else if (orTerms.length === 1) parts.push(orTerms[0]);
      }
      if (phraseRaw) {
        parts.push('"' + phraseRaw + '"');
      }
      let expr = parts.join(" AND ");
      if (notRaw) {
        const notTerms = notRaw.split(/[\s,]+/).filter(Boolean);
        if (notTerms.length) {
          expr = (expr ? expr + " " : "") + "NOT (" + notTerms.join(" OR ") + ")";
        }
      }
      return expr.trim();
    }

    // OpenAlex supports AND / OR / NOT natively; convert any "-term" shorthand to "NOT term"
    function compileQueryForOpenAlex(rawQuery) {
      return String(rawQuery || "")
        .replace(/(?:^|\s)-([^\s()"]+)/g, " NOT $1")
        .replace(/\s+/g, " ")
        .trim();
    }

    // Crossref treats AND/OR/NOT as plain words; extract clean positive keywords only
    function compileQueryForCrossref(rawQuery) {
      let q = String(rawQuery || "").trim();
      q = q.replace(/\bNOT\s*\([^)]*\)/gi, " ");
      q = q.replace(/\bNOT\s+(?:"[^"]+"|[^\s)]+)/gi, " ");
      q = q.replace(/(?:^|\s)-(?:"[^"]+"|[^\s)]+)/g, " ");
      q = q.replace(/\b(AND|OR)\b/g, " ");
      q = q.replace(/[()"]/g, " ");
      return q.replace(/\s+/g, " ").trim();
    }

    function hasExplicitBooleanSyntax(rawQuery) {
      return /\b(AND|OR|NOT)\b|"[^"]+"|[()]|(?:^|\s)-[^\s]+/.test(String(rawQuery || ""));
    }

    // Recursive-descent Boolean evaluator for Crossref results & NOT exclusions
    function evaluateBooleanOnText(haystackLower, rawQuery) {
      const tokens = [];
      const re = /"([^"]+)"|\(|\)|\bAND\b|\bOR\b|\bNOT\b|-[^\s()"]+|[^\s()"]+/gi;
      let m;
      while ((m = re.exec(rawQuery)) !== null) {
        if (m[1] !== undefined) {
          tokens.push({ type: "TERM", val: m[1].toLowerCase() });
        } else {
          const tok = m[0];
          const upper = tok.toUpperCase();
          if (tok === "(" || tok === ")") tokens.push({ type: tok });
          else if (upper === "AND" || upper === "OR" || upper === "NOT") tokens.push({ type: upper });
          else if (tok[0] === "-" && tok.length > 1) {
            tokens.push({ type: "NOT" });
            tokens.push({ type: "TERM", val: tok.slice(1).toLowerCase() });
          } else {
            tokens.push({ type: "TERM", val: tok.toLowerCase() });
          }
        }
      }
      if (!tokens.length) return true;

      let pos = 0;
      function peek() { return tokens[pos]; }
      function consume() { return tokens[pos++]; }

      function parseOr() {
        let left = parseAnd();
        while (peek() && peek().type === "OR") {
          consume();
          const right = parseAnd();
          left = left || right;
        }
        return left;
      }

      function parseAnd() {
        let left = parseNot();
        while (peek() && peek().type !== ")" && peek().type !== "OR") {
          if (peek().type === "AND") consume();
          if (!peek() || peek().type === ")" || peek().type === "OR") break;
          const right = parseNot();
          left = left && right;
        }
        return left;
      }

      function parseNot() {
        if (peek() && peek().type === "NOT") {
          consume();
          return !parseNot();
        }
        return parsePrimary();
      }

      function parsePrimary() {
        const t = peek();
        if (!t) return true;
        if (t.type === "(") {
          consume();
          const val = parseOr();
          if (peek() && peek().type === ")") consume();
          return val;
        }
        if (t.type === "TERM") {
          consume();
          return haystackLower.indexOf(t.val) !== -1;
        }
        consume();
        return true;
      }

      return parseOr();
    }

    function reconstructOpenAlexAbstract(invIdx) {
      if (!invIdx || typeof invIdx !== "object") return "";
      const words = [];
      Object.keys(invIdx).forEach(function(token) {
        const positions = invIdx[token];
        if (Array.isArray(positions)) {
          positions.forEach(function(pos) {
            words[pos] = token;
          });
        }
      });
      return words.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    }

    function cleanCrossrefAbstract(rawAbs) {
      if (!rawAbs) return "";
      return String(rawAbs)
        .replace(/<jats:title>.*?<\/jats:title>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    function parseAuthorName(fullOrObj) {
      if (fullOrObj && typeof fullOrObj === "object" && (fullOrObj.family || fullOrObj.given)) {
        const family = (fullOrObj.family || "").trim();
        const given = (fullOrObj.given || "").trim();
        const initials = given
          .split(/[\s.-]+/)
          .filter(function(p) { return p && /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(p[0]); })
          .map(function(part) { return part[0].toUpperCase() + "."; })
          .join(" ");
        return { family: family, given: given, initials: initials };
      }
      const raw = String(fullOrObj || "").trim();
      if (!raw) return { family: "", given: "", initials: "" };
      if (raw.indexOf(",") !== -1) {
        const parts = raw.split(",");
        const family = parts[0].trim();
        const given = (parts[1] || "").trim();
        const initials = given
          .split(/[\s.-]+/)
          .filter(function(p) { return p && /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(p[0]); })
          .map(function(part) { return part[0].toUpperCase() + "."; })
          .join(" ");
        return { family: family, given: given, initials: initials };
      }
      const tokens = raw.split(/\s+/).filter(Boolean);
      const family = tokens.pop() || "";
      const given = tokens.join(" ");
      const initials = tokens
        .filter(function(p) { return /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(p[0]); })
        .map(function(part) { return part[0].toUpperCase() + "."; })
        .join(" ");
      return { family: family, given: given, initials: initials };
    }

    function formatRrlCitation(item, style) {
      const authors = (item.authors || []).map(parseAuthorName).filter(function(a) { return a.family; });
      const year = item.year || "n.d.";
      const title = (item.title || "Untitled").replace(/\.+$/, "");
      const journal = item.journal || "Unknown Source";
      const vol = item.volume || "";
      const issue = item.issue || "";
      const pages = item.pages || "";
      const doi = normalizeRrlDoi(item.doi);
      const doiUrl = doi ? "https://doi.org/" + doi : "";

      if (style === "acs4") {
        const acsAuthors = authors.length
          ? authors.map(function(a) { return a.family + (a.initials ? ", " + a.initials : ""); }).join("; ")
          : "Anon.";
        let tail = " <strong>" + rrlEscape(year) + "</strong>";
        if (vol) tail += ", <em>" + rrlEscape(vol) + "</em>" + (issue ? " (" + rrlEscape(issue) + ")" : "");
        if (pages) tail += ", " + rrlEscape(pages);
        const doiPart = doi ? " DOI: " + rrlEscape(doi) : "";
        return rrlEscape(acsAuthors) + ". " + rrlEscape(title) + ". <em>" + rrlEscape(journal) + "</em>" + tail + "." + doiPart;
      }

      if (style === "cse9") {
        const cseAuthors = authors.length
          ? authors.map(function(a) {
              const noDots = a.initials.replace(/\./g, "").replace(/\s+/g, "");
              return a.family + (noDots ? " " + noDots : "");
            }).join(", ")
          : "Anon";
        let loc = "";
        if (vol) {
          loc = rrlEscape(vol) + (issue ? "(" + rrlEscape(issue) + ")" : "") + (pages ? ":" + rrlEscape(pages) : "");
        } else if (pages) {
          loc = rrlEscape(pages);
        }
        return rrlEscape(cseAuthors) + ". " + rrlEscape(year) + ". " + rrlEscape(title) + ". " + rrlEscape(journal) + (loc ? ". " + loc : "") + ".";
      }

      if (style === "nature") {
        let natAuthors = "Anon.";
        if (authors.length === 1) {
          natAuthors = authors[0].family + (authors[0].initials ? ", " + authors[0].initials : "");
        } else if (authors.length > 1) {
          const shown = authors.slice(0, Math.min(authors.length, 3)).map(function(a) {
            return a.family + (a.initials ? ", " + a.initials : "");
          });
          natAuthors = shown.join(", ") + (authors.length > 3 ? " et al." : "");
        }
        const volPage = [vol ? "<strong>" + rrlEscape(vol) + "</strong>" : "", pages ? rrlEscape(pages) : ""].filter(Boolean).join(", ");
        return rrlEscape(natAuthors) + " " + rrlEscape(title) + ". <em>" + rrlEscape(journal) + "</em>" + (volPage ? " " + volPage : "") + " (" + rrlEscape(year) + ")." + (doiUrl ? " " + rrlEscape(doiUrl) : "");
      }

      let apaAuthors = "Anon.";
      if (authors.length === 1) {
        apaAuthors = authors[0].family + (authors[0].initials ? ", " + authors[0].initials : "");
      } else if (authors.length > 1 && authors.length <= 20) {
        const head = authors.slice(0, -1).map(function(a) {
          return a.family + (a.initials ? ", " + a.initials : "");
        });
        const last = authors[authors.length - 1];
        apaAuthors = head.join(", ") + ", & " + last.family + (last.initials ? ", " + last.initials : "");
      } else if (authors.length > 20) {
        const first19 = authors.slice(0, 19).map(function(a) {
          return a.family + (a.initials ? ", " + a.initials : "");
        });
        const last = authors[authors.length - 1];
        apaAuthors = first19.join(", ") + ", ... " + last.family + (last.initials ? ", " + last.initials : "");
      }
      let issuePart = "";
      if (vol) {
        issuePart = ", <em>" + rrlEscape(vol) + "</em>" + (issue ? "(" + rrlEscape(issue) + ")" : "") + (pages ? ", " + rrlEscape(pages) : "");
      } else if (pages) {
        issuePart = ", " + rrlEscape(pages);
      }
      return rrlEscape(apaAuthors) + " (" + rrlEscape(year) + "). " + rrlEscape(title) + ". <em>" + rrlEscape(journal) + "</em>" + issuePart + "." + (doiUrl ? " " + rrlEscape(doiUrl) : "");
    }

    async function fetchOpenAlexWorks(opts) {
      const filters = [];
      if (opts.doi) {
        filters.push("doi:https://doi.org/" + opts.doi);
      } else {
        if (opts.yearFrom) filters.push("from_publication_date:" + opts.yearFrom + "-01-01");
        if (opts.yearTo) filters.push("to_publication_date:" + opts.yearTo + "-12-31");
        if (opts.oaOnly) filters.push("is_oa:true");
        if (opts.hasAbstract) filters.push("has_abstract:true");
        if (opts.country) {
          const cKey = opts.countryScope === "publisher"
            ? "primary_location.source.country_code"
            : "authorships.institutions.country_code";
          filters.push(cKey + ":" + opts.country);
        }
        if (opts.workType) filters.push("type:" + opts.workType);
      }

      const params = [];
      if (!opts.doi) {
        const oaQuery = compileQueryForOpenAlex(opts.rawQuery);
        if (oaQuery) params.push("search=" + encodeURIComponent(oaQuery));
      }
      if (filters.length) params.push("filter=" + encodeURIComponent(filters.join(",")));
      if (opts.sortBy === "newest") params.push("sort=publication_date:desc");
      else if (opts.sortBy === "oldest") params.push("sort=publication_date:asc");
      else if (opts.sortBy === "cited") params.push("sort=cited_by_count:desc");
      params.push("per-page=50");

      const url = "https://api.openalex.org/works?" + params.join("&");
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("OpenAlex request failed (" + resp.status + ")");
      const data = await resp.json();
      const list = Array.isArray(data.results) ? data.results : [];

      return list.map(function(w) {
        const doi = normalizeRrlDoi(w.doi);
        const biblio = w.biblio || {};
        const pageStr = biblio.first_page
          ? (biblio.last_page && biblio.last_page !== biblio.first_page ? biblio.first_page + "-" + biblio.last_page : biblio.first_page)
          : "";
        const instCountries = Array.from(new Set(
          (w.authorships || []).flatMap(function(au) {
            return (au.countries || []).concat(
              (au.institutions || []).map(function(inst) { return inst.country_code; }).filter(Boolean)
            );
          })
        ));
        const pubCountry = (w.primary_location && w.primary_location.source && w.primary_location.source.country_code) || "";
        const oaLocMatch = Array.isArray(w.locations)
          ? w.locations.find(function(loc) { return loc && loc.is_oa && loc.pdf_url; })
          : null;
        const pdfUrl =
          (w.best_oa_location && w.best_oa_location.pdf_url) ||
          (w.primary_location && w.primary_location.pdf_url) ||
          (oaLocMatch && oaLocMatch.pdf_url) ||
          (w.open_access && w.open_access.oa_url && /\.pdf(?:$|\?)/i.test(w.open_access.oa_url) ? w.open_access.oa_url : "") ||
          "";

        return {
          id: w.id || doi || w.title,
          doi: doi,
          title: w.title || "Untitled Work",
          authors: (w.authorships || []).map(function(au) {
            return au.author && au.author.display_name ? au.author.display_name : "";
          }).filter(Boolean),
          year: w.publication_year ? String(w.publication_year) : "",
          journal: (w.primary_location && w.primary_location.source && w.primary_location.source.display_name) || "",
          volume: biblio.volume || "",
          issue: biblio.issue || "",
          pages: pageStr,
          workType: w.type || "",
          countries: instCountries,
          pubCountry: pubCountry,
          pdfUrl: pdfUrl,
          citedBy: typeof w.cited_by_count === "number" ? w.cited_by_count : null,
          abstract: reconstructOpenAlexAbstract(w.abstract_inverted_index),
          isOa: Boolean(w.open_access && w.open_access.is_oa),
          url: doi ? "https://doi.org/" + doi : (w.id || ""),
          sources: ["OpenAlex"]
        };
      });
    }

    async function fetchCrossrefWorks(opts) {
      let url;
      if (opts.doi) {
        url = "https://api.crossref.org/works/" + encodeURIComponent(opts.doi);
        const resp = await fetch(url);
        if (!resp.ok) throw new Error("Crossref DOI lookup failed (" + resp.status + ")");
        const data = await resp.json();
        const it = data && data.message;
        return it ? [mapCrossrefItem(it)] : [];
      }

      const crQuery = compileQueryForCrossref(opts.rawQuery);
      if (!crQuery) return [];

      const filters = [];
      if (opts.yearFrom) filters.push("from-pub-date:" + opts.yearFrom);
      if (opts.yearTo) filters.push("until-pub-date:" + opts.yearTo);
      if (opts.hasAbstract) filters.push("has-abstract:true");
      if (opts.workType === "article" || opts.workType === "review") filters.push("type:journal-article");
      else if (opts.workType === "book-chapter") filters.push("type:book-chapter");
      else if (opts.workType === "preprint") filters.push("type:posted-content");

      const params = ["query=" + encodeURIComponent(crQuery), "rows=50"];
      if (filters.length) params.push("filter=" + encodeURIComponent(filters.join(",")));
      if (opts.sortBy === "newest") params.push("sort=published&order=desc");
      else if (opts.sortBy === "oldest") params.push("sort=published&order=asc");
      else if (opts.sortBy === "cited") params.push("sort=is-referenced-by-count&order=desc");

      url = "https://api.crossref.org/works?" + params.join("&");
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("Crossref request failed (" + resp.status + ")");
      const data = await resp.json();
      const items = (data.message && Array.isArray(data.message.items)) ? data.message.items : [];
      return items.map(mapCrossrefItem);
    }

    async function fetchEuropePmcWorks(opts) {
      let q = opts.doi ? ('DOI:"' + opts.doi + '"') : compileQueryForOpenAlex(opts.rawQuery);
      if (!q) return [];
      if (!opts.doi && (opts.yearFrom || opts.yearTo)) {
        const y1 = opts.yearFrom || 1800, y2 = opts.yearTo || new Date().getFullYear();
        q = "(" + q + ") AND PUB_YEAR:[" + y1 + " TO " + y2 + "]";
      }
      if (!opts.doi && opts.oaOnly) q = "(" + q + ") AND OPEN_ACCESS:y";
      let sortParam = "";
      if (opts.sortBy === "cited") sortParam = "&sort=" + encodeURIComponent("CITED desc");
      else if (opts.sortBy === "newest") sortParam = "&sort=" + encodeURIComponent("P_PDATE_D desc");

      const url = "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=" + encodeURIComponent(q) + "&resultType=core&format=json&pageSize=30" + sortParam;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("Europe PMC request failed (" + resp.status + ")");
      const data = await resp.json();
      const list = (data.resultList && Array.isArray(data.resultList.result)) ? data.resultList.result : [];

      return list.map(function(r) {
        const doi = normalizeRrlDoi(r.doi);
        const authors = (r.authorList && Array.isArray(r.authorList.author))
          ? r.authorList.author.map(function(a) { return { given: a.firstName || "", family: a.lastName || a.fullName || "" }; })
          : String(r.authorString || "").split(",").map(function(s) { return s.trim(); }).filter(Boolean);
        const ftList = (r.fullTextUrlList && Array.isArray(r.fullTextUrlList.fullTextUrl)) ? r.fullTextUrlList.fullTextUrl : [];
        const pdfObj = ftList.find(function(u) { return u && u.documentStyle === "pdf" && u.url; });
        const jInfo = r.journalInfo || {};
        return {
          id: r.id || doi || r.title, doi: doi,
          title: cleanCrossrefAbstract(r.title || "Untitled Work"),
          authors: authors, year: r.pubYear ? String(r.pubYear) : "",
          journal: (jInfo.journal && jInfo.journal.title) || r.journalTitle || "",
          volume: jInfo.volume || "", issue: jInfo.issue || "", pages: r.pageInfo || "",
          workType: r.pubType || "", countries: [], pubCountry: "",
          pdfUrl: pdfObj ? pdfObj.url : "",
          citedBy: typeof r.citedByCount === "number" ? r.citedByCount : null,
          abstract: cleanCrossrefAbstract(r.abstractText || ""),
          isOa: r.isOpenAccess === "Y",
          url: doi ? "https://doi.org/" + doi : (r.pmcid ? "https://europepmc.org/article/PMC/" + r.pmcid : ""),
          sources: ["Europe PMC"]
        };
      });
    }

    async function fetchDoajWorks(opts) {
      const q = opts.doi ? ("doi:" + opts.doi) : compileQueryForCrossref(opts.rawQuery);
      if (!q) return [];
      const url = "https://doaj.org/api/search/articles/" + encodeURIComponent(q) + "?pageSize=25";
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("DOAJ request failed (" + resp.status + ")");
      const data = await resp.json();
      const list = Array.isArray(data.results) ? data.results : [];

      return list.map(function(rec) {
        const bib = rec.bibjson || {};
        const doiObj = (bib.identifier || []).find(function(id) { return id && id.type === "doi"; });
        const doi = normalizeRrlDoi(doiObj ? doiObj.id : "");
        const links = Array.isArray(bib.link) ? bib.link : [];
        const fullObj = links.find(function(l) { return l && l.type === "fulltext" && l.url; }) || links[0];
        const j = bib.journal || {};
        const pg = (bib.start_page && bib.end_page) ? (bib.start_page + "-" + bib.end_page) : (bib.start_page || "");
        return {
          id: rec.id || doi || bib.title, doi: doi,
          title: bib.title || "Untitled Work",
          authors: (bib.author || []).map(function(a) { return a.name || ""; }).filter(Boolean),
          year: bib.year ? String(bib.year) : "",
          journal: j.title || "", volume: j.volume || "", issue: j.number || "", pages: pg,
          workType: "article", countries: j.country ? [j.country] : [], pubCountry: j.country || "",
          pdfUrl: (fullObj && /\.pdf(?:$|\?)/i.test(fullObj.url)) ? fullObj.url : "",
          citedBy: null, abstract: cleanCrossrefAbstract(bib.abstract || ""), isOa: true,
          url: doi ? "https://doi.org/" + doi : (fullObj ? fullObj.url : ""),
          sources: ["DOAJ"]
        };
      });
    }
  
    function mapCrossrefItem(it) {
      const doi = normalizeRrlDoi(it.DOI);
      const dateParts = (it.published && it.published["date-parts"] && it.published["date-parts"][0]) ||
        (it["published-print"] && it["published-print"]["date-parts"] && it["published-print"]["date-parts"][0]) ||
        [];
      const year = dateParts[0] ? String(dateParts[0]) : "";
      const containerTitle = Array.isArray(it["container-title"]) ? it["container-title"][0] : (it["container-title"] || "");
      const title = Array.isArray(it.title) ? it.title[0] : (it.title || "Untitled Work");
      const authors = (it.author || []).map(function(a) {
        return { given: a.given || "", family: a.family || "" };
      });
      const pdfLinkObj = Array.isArray(it.link)
        ? it.link.find(function(lk) {
            return lk && lk.URL && (
              (lk["content-type"] || "").toLowerCase() === "application/pdf" ||
              /\.pdf(?:$|\?)/i.test(lk.URL)
            );
          })
        : null;
      const pdfUrl = pdfLinkObj ? pdfLinkObj.URL : "";

      return {
        id: doi || it.URL || title,
        doi: doi,
        title: title,
        authors: authors,
        year: year,
        journal: containerTitle,
        volume: it.volume || "",
        issue: it.issue || "",
        pages: it.page || "",
        workType: it.type || "",
        countries: [],
        pubCountry: "",
        pdfUrl: pdfUrl,
        citedBy: typeof it["is-referenced-by-count"] === "number" ? it["is-referenced-by-count"] : null,
        abstract: cleanCrossrefAbstract(it.abstract),
        isOa: false,
        url: doi ? "https://doi.org/" + doi : (it.URL || ""),
        sources: ["Crossref"]
      };
    }

    function mergeDeduplicateRrl(records) {
      const map = new Map();
      records.forEach(function(rec) {
        const normTitle = String(rec.title || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
        const key = rec.doi ? "doi:" + rec.doi : "t:" + normTitle + ":" + (rec.year || "");
        if (!map.has(key)) {
          map.set(key, Object.assign({}, rec, { sources: rec.sources.slice() }));
        } else {
          const existing = map.get(key);
          rec.sources.forEach(function(s) {
            if (existing.sources.indexOf(s) === -1) existing.sources.push(s);
          });
          if (!existing.abstract && rec.abstract) existing.abstract = rec.abstract;
          if (!existing.volume && rec.volume) existing.volume = rec.volume;
          if (!existing.issue && rec.issue) existing.issue = rec.issue;
          if (!existing.pages && rec.pages) existing.pages = rec.pages;
          if (!existing.journal && rec.journal) existing.journal = rec.journal;
          if (!existing.pubCountry && rec.pubCountry) existing.pubCountry = rec.pubCountry;
          if (!existing.pdfUrl && rec.pdfUrl) existing.pdfUrl = rec.pdfUrl;
          if (existing.citedBy === null && rec.citedBy !== null) existing.citedBy = rec.citedBy;
          else if (rec.citedBy !== null && rec.citedBy > existing.citedBy) existing.citedBy = rec.citedBy;
          if ((!existing.countries || !existing.countries.length) && rec.countries && rec.countries.length) {
            existing.countries = rec.countries.slice();
          }
        }
      });
      return Array.from(map.values());
    }

    function applyPostFiltersAndSort(records, opts) {
      const isBoolQuery = !opts.doi && hasExplicitBooleanSyntax(opts.rawQuery);

      const filtered = records.filter(function(item) {
        const yr = parseInt(item.year, 10);
        if (opts.yearFrom && !isNaN(yr) && yr < opts.yearFrom) return false;
        if (opts.yearTo && !isNaN(yr) && yr > opts.yearTo) return false;
        if (opts.oaOnly && !item.isOa) return false;
        if (opts.hasAbstract && !item.abstract) return false;
        if (opts.minCitations && (item.citedBy === null || item.citedBy < opts.minCitations)) return false;
        if (opts.journalFilter) {
          if ((item.journal || "").toLowerCase().indexOf(opts.journalFilter.toLowerCase()) === -1) return false;
        }
        if (opts.country) {
          if (opts.countryScope === "publisher") {
            if (item.pubCountry !== opts.country) return false;
          } else {
            if (!item.countries || item.countries.indexOf(opts.country) === -1) return false;
          }
        }
        if (opts.workType) {
          const wt = (item.workType || "").toLowerCase();
          if (opts.workType === "article" && wt && wt !== "article" && wt !== "journal-article") return false;
          if (opts.workType !== "article" && wt && wt.indexOf(opts.workType) === -1) return false;
        }
        // Apply full Boolean evaluation on Crossref-only records (OpenAlex already applies Boolean on fulltext)
        if (isBoolQuery && item.sources.indexOf("OpenAlex") === -1) {
          const haystack = ((item.title || "") + " " + (item.abstract || "") + " " + (item.journal || "")).toLowerCase();
          if (!evaluateBooleanOnText(haystack, opts.rawQuery)) return false;
        }
        return true;
      });

      if (opts.sortBy === "newest") {
        filtered.sort(function(a, b) { return (parseInt(b.year, 10) || 0) - (parseInt(a.year, 10) || 0); });
      } else if (opts.sortBy === "oldest") {
        filtered.sort(function(a, b) { return (parseInt(a.year, 10) || 9999) - (parseInt(b.year, 10) || 9999); });
      } else if (opts.sortBy === "cited") {
        filtered.sort(function(a, b) { return (b.citedBy || 0) - (a.citedBy || 0); });
      }
      return filtered;
    }

    function countActiveRrlFilters() {
      let n = 0;
      if (document.getElementById("rrlCountry")?.value) n++;
      if (document.getElementById("rrlWorkType")?.value) n++;
      if ((document.getElementById("rrlJournalFilter")?.value || "").trim()) n++;
      if ((document.getElementById("rrlSortBy")?.value || "relevance") !== "relevance") n++;
      if (buildBooleanExpression()) n++;
      if (parseInt(document.getElementById("rrlMinCitations")?.value || "0", 10) > 0) n++;
      return n;
    }

    function updateAdvFilterBtnLabel() {
      const lbl = document.getElementById("rrlToggleAdvLabel");
      if (!lbl) return;
      const cnt = countActiveRrlFilters();
      lbl.textContent = cnt > 0 ? "Filters & Boolean (" + cnt + ")" : "Filters & Boolean";
    }

    function isRrlSaved(item) {
      const normDoi = normalizeRrlDoi(item.doi);
      return rrlState.saved.some(function(s) {
        if (normDoi && normalizeRrlDoi(s.doi) === normDoi) return true;
        return String(s.title || "").toLowerCase() === String(item.title || "").toLowerCase() && (s.year || "") === (item.year || "");
      });
    }

    function saveRrlSavedList() {
      try {
        localStorage.setItem(RRL_STORAGE_KEY, JSON.stringify(rrlState.saved));
      } catch (e) {}
    }

    function renderRrlSavedList() {
      const listEl = document.getElementById("rrlSavedList");
      const countEl = document.getElementById("rrlSavedCount");
      if (countEl) countEl.textContent = String(rrlState.saved.length);
      if (!listEl) return;

      if (!rrlState.saved.length) {
        listEl.innerHTML = '<div style="font-size:0.78rem;color:var(--text-muted);">No papers saved yet.</div>';
        return;
      }

      listEl.innerHTML = rrlState.saved.map(function(item, idx) {
        const citeHtml = formatRrlCitation(item, rrlState.style);
        return '<div class="history-item">' +
          '<div class="history-item-head"><span>' + rrlEscape(item.year || "n.d.") + " • " + rrlEscape(item.journal || "Literature") + '</span><button type="button" class="btn-small" data-rrl-remove="' + idx + '">Remove</button></div>' +
          '<div style="font-size:0.78rem;line-height:1.45;margin-top:4px;">' + citeHtml + "</div>" +
        "</div>";
      }).join("");
    }

    function renderRrlResults() {
      const listEl = document.getElementById("rrlResultsList");
      const pagerEl = document.getElementById("rrlPaginationBar");
      const infoEl = document.getElementById("rrlPageInfo");
      const prevBtn = document.getElementById("rrlPrevPageBtn");
      const nextBtn = document.getElementById("rrlNextPageBtn");
      if (!listEl) return;

      const total = rrlState.results.length;
      if (!total) {
        listEl.innerHTML = '<div class="res-note" style="margin-top:0;border-top:none;">No matching works found. Try broader keywords, wider years, or resetting filters.</div>';
        if (pagerEl) pagerEl.style.display = "none";
        return;
      }

      const perPage = rrlState.perPage || 10;
      const totalPages = Math.max(1, Math.ceil(total / perPage));
      if (rrlState.page > totalPages) rrlState.page = totalPages;
      if (rrlState.page < 1) rrlState.page = 1;

      const startIdx = (rrlState.page - 1) * perPage;
      const endIdx = Math.min(total, startIdx + perPage);
      const pageItems = rrlState.results.slice(startIdx, endIdx);

      listEl.innerHTML = pageItems.map(function(item, offsetIdx) {
        const globalIdx = startIdx + offsetIdx;
        const saved = isRrlSaved(item);
        const citeHtml = formatRrlCitation(item, rrlState.style);
        const badgeList = (item.sources || []).map(function(src) {
          return '<span class="fg-badge">' + rrlEscape(src) + "</span>";
        });
        if (item.citedBy !== null) {
          badgeList.push('<span class="fg-badge">Cited: ' + item.citedBy + "</span>");
        }
        if (item.pubCountry) {
          badgeList.push('<span class="fg-badge">Pub: ' + rrlEscape(item.pubCountry) + "</span>");
        } else if (item.countries && item.countries.length) {
          badgeList.push('<span class="fg-badge">' + rrlEscape(item.countries.slice(0, 2).join(", ")) + "</span>");
        }

        const safePdfUrl = item.pdfUrl && /^https?:\/\//i.test(item.pdfUrl) ? item.pdfUrl : "";
        const pdfBtnHtml = safePdfUrl
          ? '<a href="' + rrlEscape(safePdfUrl) + '" target="_blank" rel="noopener noreferrer" class="rrl-pdf-btn" title="Open or Download PDF">' +
              '<svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>' +
              "<span>PDF</span>" +
            "</a>"
          : "";

        return '<div class="rrl-result-card">' +
          '<div class="rrl-result-head">' +
            '<div class="rrl-result-title">' + rrlEscape(item.title) + "</div>" +
            '<div class="rrl-card-actions">' +
              pdfBtnHtml +
              '<button type="button" class="btn-small" data-rrl-copy="' + globalIdx + '">Copy Cite</button>' +
              '<button type="button" class="btn-small" data-rrl-save="' + globalIdx + '">' + (saved ? "Saved ✓" : "+ Save") + "</button>" +
            "</div>" +
          "</div>" +
          '<div class="rrl-badges-row">' + badgeList.join(" ") + "</div>" +
          (item.abstract ? '<div class="rrl-abstract">' + rrlEscape(item.abstract.slice(0, 320)) + (item.abstract.length > 320 ? "…" : "") + "</div>" : "") +
          '<div class="rrl-cite-box">' + citeHtml + "</div>" +
          (item.url ? '<div style="margin-top:6px;font-size:0.74rem;"><a href="' + rrlEscape(item.url) + '" target="_blank" rel="noopener noreferrer" class="news-link">View Source ' + UI_ICONS.arrowUpRight + "</a></div>" : "") +
        "</div>";
      }).join("");

      if (pagerEl) {
        pagerEl.style.display = total > perPage ? "flex" : "none";
        if (infoEl) infoEl.textContent = "Showing " + (startIdx + 1) + "–" + endIdx + " of " + total + " (Page " + rrlState.page + " of " + totalPages + ")";
        if (prevBtn) prevBtn.disabled = rrlState.page <= 1;
        if (nextBtn) nextBtn.disabled = rrlState.page >= totalPages;
      }
    }

    async function runRrlSearch() {
      const qEl = document.getElementById("rrlQueryInput");
      const statusEl = document.getElementById("rrlStatusBar");
      const useOa = document.getElementById("rrlSrcOpenAlex");
      const useCr = document.getElementById("rrlSrcCrossref");
      const useEpmc = document.getElementById("rrlSrcEuropePmc");
      const useDoaj = document.getElementById("rrlSrcDoaj");
      if (!qEl || !statusEl) return;
      const rawQuery = qEl.value.trim();
      if (!rawQuery) { statusEl.textContent = "Enter a search query, DOI, or Boolean expression first."; return; }

      const fetchOa = useOa ? useOa.checked : true;
      const fetchCr = useCr ? useCr.checked : true;
      const fetchEpmc = useEpmc ? useEpmc.checked : false;
      const fetchDoaj = useDoaj ? useDoaj.checked : false;
      if (!fetchOa && !fetchCr && !fetchEpmc && !fetchDoaj) { statusEl.textContent = "Select at least one literature source."; return; }

      const yearFromRaw = document.getElementById("rrlYearFrom")?.value;
      const yearToRaw = document.getElementById("rrlYearTo")?.value;
      const opts = {
        rawQuery: rawQuery, doi: detectDoiQuery(rawQuery),
        yearFrom: yearFromRaw ? parseInt(yearFromRaw, 10) : null,
        yearTo: yearToRaw ? parseInt(yearToRaw, 10) : null,
        oaOnly: Boolean(document.getElementById("rrlOaOnly")?.checked),
        hasAbstract: Boolean(document.getElementById("rrlHasAbstract")?.checked),
        country: document.getElementById("rrlCountry")?.value || "",
        countryScope: document.getElementById("rrlCountryScope")?.value || "institution",
        workType: document.getElementById("rrlWorkType")?.value || "",
        journalFilter: (document.getElementById("rrlJournalFilter")?.value || "").trim(),
        sortBy: document.getElementById("rrlSortBy")?.value || "relevance",
        minCitations: parseInt(document.getElementById("rrlMinCitations")?.value || "0", 10)
      };

      const skipCrossrefReason = !opts.doi && (opts.country || opts.oaOnly) ? (opts.country ? "Country" : "Open Access") : "";
      const rrlBtn = document.getElementById("rrlSearchBtn");
      if (rrlBtn) rrlBtn.disabled = true;
      statusEl.textContent = "Searching literature…";

      try {
        const tasks = [];
        if (fetchOa) tasks.push(fetchOpenAlexWorks(opts));
        if (fetchCr && !skipCrossrefReason) tasks.push(fetchCrossrefWorks(opts));
        if (fetchEpmc && !opts.country) tasks.push(fetchEuropePmcWorks(opts));
        if (fetchDoaj && !opts.country) tasks.push(fetchDoajWorks(opts));

        if (!tasks.length) {
          rrlState.results = [];
          renderRrlResults();
          statusEl.textContent = skipCrossrefReason + " filtering requires OpenAlex. Enable OpenAlex to run this filter.";
          return;
        }

        const settled = await Promise.allSettled(tasks);
        const combined = [], errors = [];
        settled.forEach(function(res) {
          if (res.status === "fulfilled") combined.push.apply(combined, res.value);
          else errors.push(res.reason && res.reason.message ? res.reason.message : "Source error");
        });

        rrlState.rawResults = mergeDeduplicateRrl(combined);
        rrlState.lastOpts = opts;
        rrlState.results = applyPostFiltersAndSort(rrlState.rawResults, opts);
        rrlState.page = 1;
        renderActiveRrlFilterChips();
        renderRrlResults();

        const yrSpan = (opts.yearFrom || opts.yearTo) ? (" [" + (opts.yearFrom || "any") + "–" + (opts.yearTo || "now") + "]") : "";
        const notes = [];
        if (skipCrossrefReason) notes.push("OpenAlex only for " + skipCrossrefReason + " filter");
        if (errors.length) notes.push(errors.join("; "));
        statusEl.textContent = "Found " + rrlState.results.length + ' unique record(s) for "' + rawQuery + '"' + (notes.length ? " (" + notes.join("; ") + ")." : ".");

        const snapshotOpts = Object.assign({}, opts, { fetchOa: fetchOa, fetchCr: fetchCr, fetchEpmc: fetchEpmc, fetchDoaj: fetchDoaj });
        logCalculation("RRL Finder", '"' + rawQuery + '"' + yrSpan + " → " + rrlState.results.length + " result(s)", {
          type: "rrl",
          snapshot: snapshotOpts
        });
      } finally {
        if (rrlBtn) rrlBtn.disabled = false;
      }
    }

    function exportRrlBibtex() {
      if (!rrlState.saved.length) return;
      const entries = rrlState.saved.map(function(item, idx) {
        const firstAuth = parseAuthorName((item.authors || [])[0]);
        const keyBase = ((firstAuth.family || "ref") + (item.year || "") + "_" + (idx + 1)).replace(/[^a-zA-Z0-9_]/g, "");
        const authorsBib = (item.authors || []).map(function(a) {
          const p = parseAuthorName(a);
          return p.family && p.given ? p.family + ", " + p.given : (p.family || String(a));
        }).join(" and ");
        const lines = [
          "@article{" + keyBase + ",",
          "  title = {" + (item.title || "").replace(/[{}]/g, "") + "},",
          "  author = {" + authorsBib.replace(/[{}]/g, "") + "},",
          "  journal = {" + (item.journal || "").replace(/[{}]/g, "") + "}"
        ];
        if (item.year) lines.push("  year = {" + item.year + "},");
        if (item.volume) lines.push("  volume = {" + item.volume + "},");
        if (item.issue) lines.push("  number = {" + item.issue + "},");
        if (item.pages) lines.push("  pages = {" + item.pages + "},");
        if (item.doi) lines.push("  doi = {" + normalizeRrlDoi(item.doi) + "},");
        lines.push("}");
        return lines.join("\n");
      }).join("\n\n");

      const blob = new Blob([entries], { type: "application/x-bibtex;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "labassist-rrl.bib";
      a.click();
      URL.revokeObjectURL(url);
    }

    function exportRrlMarkdownMatrix() {
      if (!rrlState.saved.length) return;
      const rows = rrlState.saved.map(function(item) {
        const plainCite = formatRrlCitation(item, rrlState.style).replace(/<[^>]+>/g, "");
        const linkStr = item.doi ? "https://doi.org/" + normalizeRrlDoi(item.doi) : (item.url || "");
        return "| " +
          (item.title || "").replace(/\|/g, "\\|") + " | " +
          (item.year || "") + " | " +
          (item.journal || "").replace(/\|/g, "\\|") + " | " +
          linkStr + " | " +
          plainCite.replace(/\|/g, "\\|") + " |";
      });
      const md = [
        "| Title | Year | Journal | DOI / Link | Formatted Citation (" + rrlState.style.toUpperCase() + ") |",
        "| --- | --- | --- | --- | --- |",
        rows.join("\n")
      ].join("\n");

      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "labassist-rrl-matrix.md";
      a.click();
      URL.revokeObjectURL(url);
    }

    function exportRrlRis() {
      if (!rrlState.saved.length) return;
      const ris = rrlState.saved.map(function(item) {
        const lines = ["TY  - JOUR", "TI  - " + (item.title || "Untitled")];
        (item.authors || []).forEach(function(a) {
          const p = parseAuthorName(a);
          lines.push("AU  - " + (p.family && p.given ? (p.family + ", " + p.given) : (p.family || String(a))));
        });
        if (item.journal) lines.push("JO  - " + item.journal);
        if (item.year) lines.push("PY  - " + item.year);
        if (item.volume) lines.push("VL  - " + item.volume);
        if (item.issue) lines.push("IS  - " + item.issue);
        if (item.pages) lines.push("SP  - " + item.pages);
        if (item.doi) lines.push("DO  - " + normalizeRrlDoi(item.doi));
        if (item.url) lines.push("UR  - " + item.url);
        lines.push("ER  - ");
        return lines.join("\n");
      }).join("\n\n");
      const blob = new Blob([ris], { type: "application/x-research-info-systems;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "labassist-rrl.ris"; a.click();
      URL.revokeObjectURL(url);
    }

    function renderActiveRrlFilterChips() {
      const bar = document.getElementById("rrlActiveFiltersBar");
      if (!bar) return;
      const chips = [];
      const add = function(id, lbl, clearFn) { chips.push({ id: id, lbl: lbl, clear: clearFn }); };
      if (document.getElementById("rrlOaOnly")?.checked) add("oa", "OA Only", function() { document.getElementById("rrlOaOnly").checked = false; });
      if (document.getElementById("rrlHasAbstract")?.checked) add("abs", "Has Abstract", function() { document.getElementById("rrlHasAbstract").checked = false; });
      const mc = parseInt(document.getElementById("rrlMinCitations")?.value || "0", 10);
      if (mc > 0) add("mc", "Cited ≥ " + mc, function() { document.getElementById("rrlMinCitations").value = "0"; });
      const ctry = document.getElementById("rrlCountry")?.value;
      if (ctry) add("ctry", "Country: " + ctry, function() { document.getElementById("rrlCountry").value = ""; });
      const j = (document.getElementById("rrlJournalFilter")?.value || "").trim();
      if (j) add("j", "Journal: " + j, function() { document.getElementById("rrlJournalFilter").value = ""; });
      bar.style.display = chips.length ? "flex" : "none";
      bar.innerHTML = chips.map(function(c, i) { return '<button type="button" class="chip-btn" data-clear-chip="' + i + '">' + rrlEscape(c.lbl) + " ✕</button>"; }).join("");
      bar.querySelectorAll("[data-clear-chip]").forEach(function(b) {
        b.addEventListener("click", function() {
          chips[parseInt(b.dataset.clearChip, 10)].clear();
          updateAdvFilterBtnLabel();
          refilterRrlLocally();
        });
      });
    }

    function refilterRrlLocally() {
      renderActiveRrlFilterChips();
      if (!rrlState.rawResults.length) return;
      const opts = Object.assign({}, rrlState.lastOpts || {}, {
        oaOnly: Boolean(document.getElementById("rrlOaOnly")?.checked),
        hasAbstract: Boolean(document.getElementById("rrlHasAbstract")?.checked),
        journalFilter: (document.getElementById("rrlJournalFilter")?.value || "").trim(),
        sortBy: document.getElementById("rrlSortBy")?.value || "relevance",
        minCitations: parseInt(document.getElementById("rrlMinCitations")?.value || "0", 10)
      });
      rrlState.results = applyPostFiltersAndSort(rrlState.rawResults, opts);
      rrlState.page = 1;
      renderRrlResults();
    }
  
    function setupRrlFinder() {
      const styleSel = document.getElementById("rrlCiteStyle");
      if (styleSel) {
        if (typeof photonSettings !== "undefined" && photonSettings.rrlStyle) {
          styleSel.value = photonSettings.rrlStyle;
        }
        rrlState.style = styleSel.value || "apa7";
        styleSel.addEventListener("change", function() {
          rrlState.style = styleSel.value;
          if (typeof photonSettings !== "undefined") {
            photonSettings.rrlStyle = styleSel.value;
            savePhotonSettings();
            const sSel = document.getElementById("setRrlStyle");
            if (sSel) sSel.value = styleSel.value;
          }
          renderRrlResults();
          renderRrlSavedList();
        });
      }

      const perPageSel = document.getElementById("rrlPerPage");
      if (perPageSel) {
        rrlState.perPage = parseInt(perPageSel.value, 10) || 10;
        perPageSel.addEventListener("change", function() {
          rrlState.perPage = parseInt(perPageSel.value, 10) || 10;
          rrlState.page = 1;
          renderRrlResults();
        });
      }

      const toggleAdvBtn = document.getElementById("rrlToggleAdvBtn");
      const advPanel = document.getElementById("rrlAdvPanel");
      if (toggleAdvBtn && advPanel) {
        toggleAdvBtn.addEventListener("click", function() {
          const isOpen = advPanel.style.display !== "none";
          advPanel.style.display = isOpen ? "none" : "block";
          toggleAdvBtn.setAttribute("aria-expanded", String(!isOpen));
        });
      }

      function refreshBoolPreview() {
        const prevEl = document.getElementById("rrlBoolPreview");
        if (!prevEl) return;
        const expr = buildBooleanExpression();
        prevEl.textContent = expr ? "Query: " + expr : "Fill fields above to build a Boolean query.";
        updateAdvFilterBtnLabel();
      }

      ["rrlBoolAnd", "rrlBoolOr", "rrlBoolPhrase", "rrlBoolNot"].forEach(function(id) {
        const el = document.getElementById(id);
        if (el) el.addEventListener("input", refreshBoolPreview);
      });
      ["rrlCountry", "rrlCountryScope", "rrlWorkType", "rrlSortBy"].forEach(function(id) {
        onEl(id, "change", updateAdvFilterBtnLabel);
      });
      onEl("rrlJournalFilter", "input", updateAdvFilterBtnLabel);
      refreshBoolPreview();

      onEl("rrlResetFiltersBtn", "click", function() {
        ["rrlCountry", "rrlWorkType", "rrlJournalFilter", "rrlBoolAnd", "rrlBoolOr", "rrlBoolPhrase", "rrlBoolNot"].forEach(function(id) {
          const el = document.getElementById(id);
          if (el) el.value = "";
        });
        const scopeEl = document.getElementById("rrlCountryScope");
        const sortEl = document.getElementById("rrlSortBy");
        if (scopeEl) scopeEl.value = "institution";
        if (sortEl) sortEl.value = "relevance";
        refreshBoolPreview();
      });

      onEl("rrlApplyBoolBtn", "click", function() {
        const expr = buildBooleanExpression();
        const qInput = document.getElementById("rrlQueryInput");
        if (expr && qInput) {
          qInput.value = expr;
          runRrlSearch();
        }
      });

      onEl("rrlPrevPageBtn", "click", function() {
        if (rrlState.page > 1) {
          rrlState.page -= 1;
          renderRrlResults();
        }
      });

      onEl("rrlNextPageBtn", "click", function() {
        const totalPages = Math.max(1, Math.ceil(rrlState.results.length / (rrlState.perPage || 10)));
        if (rrlState.page < totalPages) {
          rrlState.page += 1;
          renderRrlResults();
        }
      });

      onEl("rrlSearchBtn", "click", runRrlSearch);
      const qInput = document.getElementById("rrlQueryInput");
      if (qInput) {
        qInput.addEventListener("keydown", function(e) {
          if (e.key === "Enter") {
            e.preventDefault();
            runRrlSearch();
          }
        });
      }

      onEl("rrlResultsList", "click", function(e) {
        const absEl = e.target.closest(".rrl-abstract");
        if (absEl) { absEl.classList.toggle("expanded"); return; }
        const copyBtn = e.target.closest("[data-rrl-copy]");
        if (copyBtn) {
          const item = rrlState.results[parseInt(copyBtn.dataset.rrlCopy, 10)];
          if (!item) return;
          const plain = formatRrlCitation(item, rrlState.style).replace(/<[^>]+>/g, "");
          copyTextModern(plain, function() {
            copyBtn.textContent = "Copied";
            setTimeout(function() { copyBtn.textContent = "Copy Cite"; }, 1100);
          });
          return;
        }
        const btn = e.target.closest("[data-rrl-save]");
        if (!btn) return;
        const item = rrlState.results[parseInt(btn.dataset.rrlSave, 10)];
        if (!item || isRrlSaved(item)) return;
        rrlState.saved.push(item);
        saveRrlSavedList();
        renderRrlResults();
        renderRrlSavedList();
      });

      onEl("rrlSavedList", "click", function(e) {
        const btn = e.target.closest("[data-rrl-remove]");
        if (!btn) return;
        const idx = parseInt(btn.dataset.rrlRemove, 10);
        if (idx >= 0 && idx < rrlState.saved.length) {
          rrlState.saved.splice(idx, 1);
          saveRrlSavedList();
          renderRrlResults();
          renderRrlSavedList();
        }
      });

      onEl("rrlExportBtn", "click", function() {
        const fmt = document.getElementById("rrlExportFormatSelect")?.value || "bib";
        if (fmt === "bib") exportRrlBibtex();
        else if (fmt === "md") exportRrlMarkdownMatrix();
        else if (fmt === "ris") exportRrlRis();
      });
      ["rrlOaOnly", "rrlHasAbstract", "rrlSortBy", "rrlMinCitations"].forEach(function(id) {
        onEl(id, "change", refilterRrlLocally);
      });
      onEl("rrlJournalFilter", "input", refilterRrlLocally);
      bindTwoTapConfirm("rrlClearSavedBtn", function() {
        rrlState.saved = [];
        saveRrlSavedList();
        renderRrlResults();
        renderRrlSavedList();
        showPhotonToast("Saved reading list cleared");
      }, "Confirm?");
      function updateRrlReadyStatus() {
        const statusEl = document.getElementById("rrlStatusBar");
        if (!statusEl) return;
        const selected = [
          ["rrlSrcOpenAlex", "OpenAlex"],
          ["rrlSrcCrossref", "Crossref"],
          ["rrlSrcEuropePmc", "Europe PMC"],
          ["rrlSrcDoaj", "DOAJ"]
        ]
          .filter(function(pair) { return Boolean(document.getElementById(pair[0])?.checked); })
          .map(function(pair) { return pair[1]; });

        if (!selected.length) {
          statusEl.textContent = "Select at least one literature source.";
        } else if (selected.length === 1) {
          statusEl.textContent = "Ready to search " + selected[0] + ".";
        } else {
          const last = selected.pop();
          statusEl.textContent = "Ready to search " + selected.join(", ") + ", and " + last + ".";
        }
      }

      ["rrlSrcOpenAlex", "rrlSrcCrossref", "rrlSrcEuropePmc", "rrlSrcDoaj"].forEach(function(id) {
        onEl(id, "change", updateRrlReadyStatus);
      });
      updateRrlReadyStatus();

      restoreRrlFromSnapshot = function(snap) {
        document.getElementById("rrlQueryInput").value = snap.rawQuery || "";
        document.getElementById("rrlYearFrom").value = snap.yearFrom || "";
        document.getElementById("rrlYearTo").value = snap.yearTo || "";
        document.getElementById("rrlOaOnly").checked = Boolean(snap.oaOnly);
        document.getElementById("rrlHasAbstract").checked = Boolean(snap.hasAbstract);
        document.getElementById("rrlCountry").value = snap.country || "";
        document.getElementById("rrlCountryScope").value = snap.countryScope || "institution";
        document.getElementById("rrlWorkType").value = snap.workType || "";
        document.getElementById("rrlJournalFilter").value = snap.journalFilter || "";
        document.getElementById("rrlSortBy").value = snap.sortBy || "relevance";
        document.getElementById("rrlMinCitations").value = String(snap.minCitations || 0);
        document.getElementById("rrlSrcOpenAlex").checked = Boolean(snap.fetchOa);
        document.getElementById("rrlSrcCrossref").checked = Boolean(snap.fetchCr);
        const epmcEl = document.getElementById("rrlSrcEuropePmc");
        const doajEl = document.getElementById("rrlSrcDoaj");
        if (epmcEl) epmcEl.checked = Boolean(snap.fetchEpmc);
        if (doajEl) doajEl.checked = Boolean(snap.fetchDoaj);
        updateAdvFilterBtnLabel();
        runRrlSearch();
      };
      
      reloadRrlFromStorage = function() {
        try {
          const parsed = JSON.parse(localStorage.getItem(RRL_STORAGE_KEY) || "[]");
          rrlState.saved = Array.isArray(parsed) ? parsed : [];
        } catch (e) {
          rrlState.saved = [];
        }
        renderRrlResults();
        renderRrlSavedList();
      };
      window._openRrlSearch = function(queryStr) {
        const qEl = document.getElementById("rrlQueryInput");
        if (qEl) qEl.value = queryStr;
        switchView("labassist");
        activateLabSubtab("rrl");
        runRrlSearch();
      };

      setupFinderAutocomplete("rrlQueryInput", {
        minLen: 3,
        fetchSuggestions: async function(q, signal) {
          const works = await fetchOpenAlexAutocomplete(q, signal);
          const groups = [];
          if (works.length) {
            groups.push({
              label: "OpenAlex Works",
              items: works.map(function(w) {
                const subParts = [];
                if (w.hint) subParts.push(w.hint);
                if (w.cited !== null) subParts.push("Cited: " + w.cited);
                return {
                  title: w.title,
                  sub: subParts.join(" • "),
                  tag: w.doi ? "DOI" : "Paper",
                  onPick: function() {
                    document.getElementById("rrlQueryInput").value = w.doi || w.title;
                    runRrlSearch();
                  }
                };
              })
            });
          }
          return { groups: groups, dym: [] };
        }
      });
      renderCalcHistory();
      renderRrlSavedList();
    }
    
  setupRrlFinder();
  }
