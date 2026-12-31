"use strict";

function setupLabTechnical() {
    // 7. Technical Analysis — Shared state & interpretation helper
    const techFoodsSync = { moist: 11.00, ash: 4.70, prot: 24.34, fat: 17.00, fiber: 8.50 };
    const techWaterSync = { tds: 340.0, cah: 103.1, alk: 146.0 };

    function renderInterp(text) {
      return (
        '<details class="res-note interp-details">' +
          '<summary class="interp-summary">' +
            '<span class="interp-chev-closed">' + UI_ICONS.chevronRight + "</span>" +
            '<span class="interp-chev-open">' + UI_ICONS.chevronUp + "</span>" +
            "<span>Interpretation</span>" +
          "</summary>" +
          '<div style="margin-top:4px;line-height:1.45;">' + text + "</div>" +
        "</details>"
      );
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
}
