"use strict";

function setupLabPhysChem() {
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
}
