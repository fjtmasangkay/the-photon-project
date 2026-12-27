"use strict";

function setupLabStoichBuffer() {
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
}
