"use strict";

function setupLabInorganic() {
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
}
