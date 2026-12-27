"use strict';

function setupLabOrgChem() {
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
}
