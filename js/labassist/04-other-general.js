"use strict";

function setupLabOtherGeneral() {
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
}
