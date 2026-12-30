"use strict";

  const BASICS_STORAGE_KEY = "photon_basics_progress_v2";
  const BASICS_LEGACY_KEYS = ["photon_basics_progress_v1"];

  const BASICS_MODULES = [
    { key: "equip",  label: "Glassware & Equipment",     title: "Glassware & Equipment",       live: true, clearTarget: 7 },
    { key: "safety", label: "Lab Safety & Waste",        title: "Lab Safety & Waste Handling", live: true, clearTarget: 7 },
    { key: "docs",   label: "Documentation & Reporting", title: "Documentation & Reporting",   live: true, clearTarget: 7 }
  ];

  const BASICS_TRANSFER_PIP_VOLS = [5, 10, 20, 25];
  const GLASSWARE_SPECS = [
    {
      kind: "burette",
      title: "Class A Burette (50 mL)",
      readsDown: true,
      min: 0,
      max: 50,
      minorStep: 0.1,
      majorStep: 1.0,
      halfStep: 0.5,
      viewHalfSpan: 1.5,
      decimals: 2,
      tolExact: 0.03,
      tolClose: 0.06,
      unit: "mL",
      hint: "Burettes read downward (0 at the top). Read the bottom of the meniscus and estimate one digit past the 0.1 mL tick (2 decimal places).",
      why: "A 50 mL Class A burette has 0.1 mL graduations, so you always interpolate to ±0.01 mL (2 decimals, including trailing zeros)."
    },
    {
      kind: "cylinder",
      title: "Graduated Cylinder (10 mL)",
      readsDown: false,
      min: 0,
      max: 10,
      minorStep: 0.1,
      majorStep: 1.0,
      halfStep: 0.5,
      viewHalfSpan: 1.4,
      decimals: 2,
      tolExact: 0.03,
      tolClose: 0.06,
      unit: "mL",
      hint: "This 10 mL cylinder reads upward with 0.1 mL ticks. Read the bottom of the meniscus to 2 decimal places.",
      why: "A 10 mL graduated cylinder with 0.1 mL ticks requires estimating the hundredths digit (e.g., 6.40 mL, not 6.4 mL)."
    },
    {
      kind: "cylinder",
      title: "Graduated Cylinder (50 mL)",
      readsDown: false,
      min: 0,
      max: 50,
      minorStep: 1.0,
      majorStep: 10.0,
      halfStep: 5.0,
      viewHalfSpan: 11,
      decimals: 1,
      tolExact: 0.3,
      tolClose: 0.6,
      unit: "mL",
      hint: "This 50 mL cylinder reads upward with 1 mL ticks. Estimate the tenths digit (1 decimal place).",
      why: "With 1 mL graduations, always report to the nearest 0.1 mL (e.g., 28.0 mL, not 28 mL)."
    },
    {
      kind: "cylinder",
      title: "Graduated Cylinder (100 mL)",
      readsDown: false,
      min: 0,
      max: 100,
      minorStep: 1.0,
      majorStep: 10.0,
      halfStep: 5.0,
      viewHalfSpan: 11,
      decimals: 1,
      tolExact: 0.3,
      tolClose: 0.6,
      unit: "mL",
      hint: "This 100 mL cylinder reads upward with 1 mL ticks. Align at eye level and report 1 decimal place.",
      why: "Read the bottom of the concave meniscus at eye level and interpolate one uncertain digit (tenths) beyond the 1 mL scale."
    },
    {
      kind: "mohr_pipette",
      title: "Class A Mohr Pipette (10 mL, TD)",
      readsDown: true,
      min: 0,
      max: 10,
      minorStep: 0.1,
      majorStep: 1.0,
      halfStep: 0.5,
      viewHalfSpan: 1.5,
      decimals: 2,
      tolExact: 0.03,
      tolClose: 0.06,
      unit: "mL",
      hint: "Like a burette, Mohr pipettes read downward (0 mL at top). Read the bottom of the meniscus to 2 decimal places.",
      why: "A 10 mL Mohr (graduated) pipette is calibrated To Deliver (TD) with 0.1 mL ticks reading downward, so report to ±0.01 mL."
    }
  ];

  /* ================= PHASE 2A: SAFETY & WASTE DATA ================= */
  const BASICS_HAZARDS = [
    { id: "solvent_flame", name: "Open volatile near flame", why: "Keep flammable solvents like acetone and hexane far away from open Bunsen flames." },
    { id: "unlabeled",     name: "Unlabeled beaker",          why: "Every vessel containing a reagent must be clearly labeled with chemical name and hazard." },
    { id: "cracked_flask", name: "Cracked Erlenmeyer flask",  why: "Never heat or use chipped/cracked glassware—thermal or mechanical stress can shatter it." },
    { id: "food_drink",    name: "Coffee cup on bench",       why: "No food or beverages in the lab due to accidental ingestion and cross-contamination risk." },
    { id: "hood_sash",     name: "Fume hood sash too high",   why: "Lower the sash to or below the safe arrow/MAX line to maintain protective face velocity." },
    { id: "unsecured_cyl", name: "Unsecured gas cylinder",    why: "Always strap or chain compressed gas cylinders upright so valves cannot shear off." },
    { id: "open_acid",     name: "Uncapped fuming acid",      why: "Cap corrosive bottles immediately after dispensing and clean small drips right away." }
  ];

  const BASICS_WASTE_BINS = [
    { id: "hal_org",    label: "Halogenated Org.",  color: "#7c3aed" },
    { id: "nonhal_org", label: "Non-Halogenated",   color: "#d97706" },
    { id: "heavy_met",  label: "Aq. Heavy Metals",  color: "#0284c7" },
    { id: "acid",       label: "Corrosive Acid",    color: "#dc2626" },
    { id: "base",       label: "Corrosive Base",    color: "#2563eb" },
    { id: "glass",      label: "Broken Glass",      color: "#475569" }
  ];

  const BASICS_WASTE_ITEMS = [
    { id: "w_dcm",    label: "CH₂Cl₂ extract",          bin: "hal_org",    why: "Dichloromethane contains chlorine—it must go in Halogenated Organic waste." },
    { id: "w_chcl3",  label: "CDCl₃ NMR waste",         bin: "hal_org",    why: "Deuterated chloroform is chlorinated and requires Halogenated Organic disposal." },
    { id: "w_ccl4",   label: "CCl₄ oil rinse",          bin: "hal_org",    why: "Carbon tetrachloride is heavily chlorinated—segregate in Halogenated Organic." },
    { id: "w_acet",   label: "Acetone flask rinse",     bin: "nonhal_org", why: "Acetone is flammable and halogen-free—place in Non-Halogenated Organic." },
    { id: "w_hex",    label: "Hexane / EtOAc TLC",      bin: "nonhal_org", why: "Hexane and ethyl acetate contain no halogens—use Non-Halogenated Organic." },
    { id: "w_tol",    label: "Toluene washings",        bin: "nonhal_org", why: "Toluene is a non-halogenated aromatic solvent." },
    { id: "w_pb",     label: "Pb(NO₃)₂ filtrate",       bin: "heavy_met",  why: "Lead ions are toxic bioaccumulators—collect in Aqueous Heavy Metals." },
    { id: "w_cr",     label: "Cr(VI) COD residue",      bin: "heavy_met",  why: "Chromium-bearing COD waste must go into Aqueous Heavy Metals (never the sink)." },
    { id: "w_cu",     label: "CuSO₄ / AgNO₃ mix",       bin: "heavy_met",  why: "Copper and silver salts are aquatic toxins—segregate as Aqueous Heavy Metals." },
    { id: "w_h2so4",  label: "Spent 6 M H₂SO₄",         bin: "acid",       why: "Strong mineral acids go into the vented Corrosive Acid carboy." },
    { id: "w_hno3",   label: "Dilute HNO₃ rinse",       bin: "acid",       why: "Nitric acid rinses must be collected separately from organics in Corrosive Acid." },
    { id: "w_naoh",   label: "Excess 1 M NaOH",         bin: "base",       why: "Strong alkaline titrants belong in Corrosive Base waste." },
    { id: "w_koh",    label: "KOH saponification aq.",  bin: "base",       why: "Caustic potassium hydroxide waste goes in Corrosive Base." },
    { id: "w_pip",    label: "Chipped Pasteur pipette", bin: "glass",      why: "Discard chipped/broken glass in the rigid Broken Glass box, never regular trash." },
    { id: "w_watch",  label: "Cracked watch glass",     bin: "glass",      why: "Sharp cracked glassware belongs in the Broken Glass / Sharps container." }
  ];

  const BASICS_SAFETY_SEQS = [
    {
      id: "dilute_h2so4",
      title: "Safely Prepare 1 M H₂SO₄ from Conc. Acid",
      prompt: "Tap the steps in the <strong>exact safe order</strong> to dilute concentrated sulfuric acid.",
      why: "Always add acid to water (\"A&W\") so the large water mass absorbs the exothermic heat of hydration without boiling or splashing.",
      splashTrap: { badId: "add_acid", beforeId: "add_water", msg: "Thermal Splash! Never add acid to an empty flask then pour water on top — add water first, then acid slowly!" },
      steps: [
        { id: "ppe",       text: "Put on goggles, lab coat, gloves & work inside fume hood" },
        { id: "add_water", text: "Pour ~70% of target deionized water into flask first" },
        { id: "add_acid",  text: "Slowly pour conc. H₂SO₄ down the wall while swirling" },
        { id: "top_up",    text: "Let cool to ~20 °C, then dilute to mark & label" }
      ]
    },
    {
      id: "acid_spill",
      title: "Respond to a 30 mL Bench Acid Spill",
      prompt: "Tap the steps in order to handle a small concentrated acid spill safely.",
      why: "Warn others and don PPE first, neutralize gently from the outside in, then collect and dispose of the residue properly.",
      steps: [
        { id: "alert",     text: "Alert nearby labmates & ensure goggles/gloves are on" },
        { id: "contain",   text: "Dike the spill perimeter with absorbent/neutralizer" },
        { id: "neutral",   text: "Slowly add NaHCO₃ until fizzing stops" },
        { id: "dispose",   text: "Scoop residue into labeled waste bag & wipe bench" }
      ]
    }
  ];

  /* ================= PHASE 2B: GHS PICTOGRAMS & SDS DATA ================= */
  const GHS_PICTOGRAMS = {
    flame: {
      label: "Flame",
      icon: '<path d="M50 18 C54 32 68 38 66 56 C65 66 58 74 50 74 C40 74 34 65 34 55 C34 45 41 40 43 32 C45 40 50 41 50 41 C48 31 50 18 50 18 Z" fill="#111827"/>'
    },
    corrosion: {
      label: "Corrosion",
      icon: '<rect x="26" y="60" width="20" height="8" fill="#111827"/><rect x="54" y="60" width="20" height="8" fill="#111827"/><path d="M32 31 L42 37 L38 42 L28 36 Z M68 31 L58 37 L62 42 L72 36 Z" fill="#111827"/><circle cx="35" cy="48" r="2.6" fill="#111827"/><circle cx="37" cy="54" r="2.2" fill="#111827"/><circle cx="65" cy="48" r="2.6" fill="#111827"/><circle cx="63" cy="54" r="2.2" fill="#111827"/>'
    },
    exclamation: {
      label: "Exclamation",
      icon: '<path d="M45 27 H55 L53 56 H47 Z" fill="#111827"/><circle cx="50" cy="66" r="5" fill="#111827"/>'
    },
    health: {
      label: "Health Hazard",
      icon: '<circle cx="50" cy="30" r="7" fill="#111827"/><path d="M33 72 L36 47 C37 42 42 39 50 39 C58 39 63 42 64 47 L67 72 Z" fill="#111827"/><polygon points="50,43 52,50 59,48 54,53 59,58 52,57 50,64 48,57 41,58 46,53 41,48 48,50" fill="#ffffff"/>'
    },
    oxidizer: {
      label: "Oxidizer",
      icon: '<circle cx="50" cy="58" r="10" fill="none" stroke="#111827" stroke-width="4.2"/><path d="M50 22 C54 32 62 36 60 46 C55 44 52 46 50 48 C48 46 45 44 40 46 C38 36 46 32 50 22 Z" fill="#111827"/><line x1="36" y1="70" x2="64" y2="70" stroke="#111827" stroke-width="3"/>'
    },
    environment: {
      label: "Environment",
      icon: '<path d="M34 59 V41 M34 45 L28 38 M34 48 L41 42 M26 60 H74" stroke="#111827" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="60" cy="65" rx="10" ry="4.5" fill="#111827"/><polygon points="69,65 76,60 76,70" fill="#111827"/>'
    }
  };

  const BASICS_SDS_RECORDS = [
    {
      id: "acetic",
      name: "Glacial Acetic Acid",
      cas: "64-19-7",
      formula: "CH₃COOH",
      pictograms: ["flame", "corrosion"],
      sections: [
        { num: "1",  title: "Identification",            body: "Product: Glacial Acetic Acid (≥99.7%) • CAS: 64-19-7 • Recommended use: Analytical reagent, pH adjustment, buffer preparation." },
        { num: "2",  title: "Hazard Identification",     body: "Signal word: DANGER. H226 Flammable liquid (Cat. 3). H314 Causes severe skin burns & eye damage (Cat. 1A). Pictograms: Flame, Corrosion." },
        { num: "4",  title: "First-Aid Measures",        body: "Eyes/Skin: Flush immediately with copious running water for at least 15 minutes while removing contaminated clothing. Seek urgent medical attention." },
        { num: "6",  title: "Accidental Release",        body: "Eliminate ignition sources, ventilate area. Contain with inert dry sand or vermiculite; carefully neutralize diluted residue with sodium bicarbonate (NaHCO₃)." },
        { num: "7",  title: "Handling & Storage",        body: "Use in a chemical fume hood. Store tightly closed in corrosive-resistant secondary containment away from strong oxidizers, bases, and heat." },
        { num: "8",  title: "Exposure Controls & PPE",   body: "PEL: 10 ppm (TWA). Wear chemical splash goggles, acid-resistant lab coat, and butyl rubber or heavy nitrile gloves." },
        { num: "9",  title: "Physical & Chemical Props", body: "Colorless liquid, sharp vinegar odor. BP: 118 °C • MP: 16.6 °C • Flash point: 39 °C (closed cup) • Density: 1.05 g/mL." },
        { num: "13", title: "Disposal Considerations",   body: "Do NOT pour neat acid down the drain. Collect as Corrosive Acid / Flammable waste per institutional hazardous waste protocol." }
      ]
    },
    {
      id: "acetone",
      name: "Acetone",
      cas: "67-64-1",
      formula: "C₃H₆O",
      pictograms: ["flame", "exclamation"],
      sections: [
        { num: "1",  title: "Identification",            body: "Product: Acetone (ACS grade) • CAS: 67-64-1 • Recommended use: Glassware rinsing, organic solvent, extraction." },
        { num: "2",  title: "Hazard Identification",     body: "Signal word: DANGER. H225 Highly flammable liquid & vapor (Cat. 2). H319 Serious eye irritation (Cat. 2A). H336 Drowsiness/dizziness. Pictograms: Flame, Exclamation." },
        { num: "4",  title: "First-Aid Measures",        body: "Eyes: Rinse cautiously with water for 15 minutes; remove contact lenses if present. Inhalation: Move person to fresh air." },
        { num: "6",  title: "Accidental Release",        body: "Shut off all ignition sources immediately. Absorb with inert material using non-sparking tools; transfer to sealed flammable waste container." },
        { num: "7",  title: "Handling & Storage",        body: "Store in an approved flammable storage cabinet below 30 °C. Keep away from oxidizers, chloroform + base mixtures, and sparks." },
        { num: "8",  title: "Exposure Controls & PPE",   body: "TWA: 250 ppm (ACGIH). Wear safety goggles, lab coat, and butyl rubber gloves (standard thin nitrile breaks through rapidly)." },
        { num: "9",  title: "Physical & Chemical Props", body: "Volatile colorless liquid, sweet ketone odor. BP: 56 °C • Flash point: −20 °C (closed cup) • Vapor density: 2.0 (air = 1)." },
        { num: "13", title: "Disposal Considerations",   body: "Collect spent solvent in the Non-Halogenated Organic waste carboy. Keep away from drains and chlorinated waste." }
      ]
    },
    {
      id: "dcm",
      name: "Dichloromethane (DCM)",
      cas: "75-09-2",
      formula: "CH₂Cl₂",
      pictograms: ["health", "exclamation"],
      sections: [
        { num: "1",  title: "Identification",            body: "Product: Dichloromethane (Methylene chloride) • CAS: 75-09-2 • Recommended use: Liquid–liquid extraction, chromatography." },
        { num: "2",  title: "Hazard Identification",     body: "Signal word: WARNING. H351 Suspected of causing cancer (Carc. 2). H315/H319 Skin & eye irritation. H336 Narcotic effects. Pictograms: Health Hazard, Exclamation." },
        { num: "4",  title: "First-Aid Measures",        body: "Inhalation: Move to fresh air; metabolizes to CO in body! Skin/Eyes: Wash thoroughly with soap and water for 15 minutes." },
        { num: "6",  title: "Accidental Release",        body: "Evacuate unventilated areas. Absorb with dry earth/vermiculite; avoid entry into sewers (denser than water—sinks!)." },
        { num: "7",  title: "Handling & Storage",        body: "Handle STRICTLY inside a certified fume hood. Store cool, dark, and away from reactive metals (Na, K, Al powder)." },
        { num: "8",  title: "Exposure Controls & PPE",   body: "PEL: 25 ppm (TWA). Use PVA or laminate-film (Silver Shield) gloves—standard nitrile offers only seconds of protection." },
        { num: "9",  title: "Physical & Chemical Props", body: "Heavy colorless liquid. BP: 40 °C • Flash point: None (non-flammable under standard test) • Density: 1.33 g/mL." },
        { num: "13", title: "Disposal Considerations",   body: "Segregate strictly in the Halogenated Organic waste carboy due to high chlorine content." }
      ]
    },
    {
      id: "pbno3",
      name: "Lead(II) Nitrate",
      cas: "10099-74-8",
      formula: "Pb(NO₃)₂",
      pictograms: ["oxidizer", "health", "environment"],
      sections: [
        { num: "1",  title: "Identification",            body: "Product: Lead(II) nitrate • CAS: 10099-74-8 • Recommended use: Analytical standard, precipitation assays." },
        { num: "2",  title: "Hazard Identification",     body: "Signal word: DANGER. H272 May intensify fire (Oxidizer). H302/H332 Harmful if swallowed/inhaled. H360 May damage fertility/unborn child. H410 Very toxic to aquatic life. Pictograms: Oxidizer, Health Hazard, Environment." },
        { num: "4",  title: "First-Aid Measures",        body: "Ingestion: Do NOT induce vomiting; rinse mouth and obtain immediate medical care. Skin: Wash hands thoroughly before eating." },
        { num: "6",  title: "Accidental Release",        body: "Avoid generating dust; wet-wipe or HEPA-vacuum solids. Prevent runoff from entering storm drains or waterways." },
        { num: "7",  title: "Handling & Storage",        body: "Store locked in a dry oxidizers cabinet separate from organics, combustibles, and reducing agents." },
        { num: "8",  title: "Exposure Controls & PPE",   body: "Wear nitrile gloves, safety goggles, lab coat, and N95/P100 particulate protection if weighing dry dust outside a balance enclosure." },
        { num: "9",  title: "Physical & Chemical Props", body: "White crystalline solid, odorless. MP: 470 °C (decomposes) • Water solubility: 565 g/L at 20 °C • Density: 4.53 g/mL." },
        { num: "13", title: "Disposal Considerations",   body: "NEVER flush down sink! Collect aqueous filtrates in Aqueous Heavy Metals waste; solids as toxic lead hazardous waste." }
      ]
    },
    {
      id: "h2so4",
      name: "Sulfuric Acid (Conc., 95–98%)",
      cas: "7664-93-9",
      formula: "H₂SO₄",
      pictograms: ["corrosion"],
      sections: [
        { num: "1",  title: "Identification",            body: "Product: Sulfuric Acid (ACS, 95–98%) • CAS: 7664-93-9 • Recommended use: Digestion, acidification, standard preparation." },
        { num: "2",  title: "Hazard Identification",     body: "Signal word: DANGER. H290 May be corrosive to metals. H314 Causes severe skin burns & eye damage (Cat. 1A). Pictogram: Corrosion." },
        { num: "4",  title: "First-Aid Measures",        body: "Skin/Eyes: Rinse immediately with copious running water for at least 15–30 minutes. Call emergency medical care immediately." },
        { num: "6",  title: "Accidental Release",        body: "Evacuate immediate area if fuming. Dike and absorb with inert dry material; neutralize cautiously with soda ash / NaHCO₃ (exothermic)." },
        { num: "7",  title: "Handling & Storage",        body: "Handle inside a fume hood. ALWAYS add acid slowly to water (never water to acid). Store upright in secondary acid-cabinet containment." },
        { num: "8",  title: "Exposure Controls & PPE",   body: "PEL: 1 mg/m³ (TWA). Wear chemical splash goggles, face shield when pouring, acid apron, and thick nitrile/butyl gloves." },
        { num: "9",  title: "Physical & Chemical Props", body: "Dense oily colorless liquid. BP: 337 °C (decomp.) • MP: 10 °C • Density: 1.84 g/mL at 20 °C • Miscible with water (highly exothermic)." },
        { num: "13", title: "Disposal Considerations",   body: "Do NOT pour conc. acid down drains or into organic carboys. Collect in vented Corrosive Acid waste." }
      ]
    },
    {
      id: "naoh",
      name: "Sodium Hydroxide (Pellets)",
      cas: "1310-73-2",
      formula: "NaOH",
      pictograms: ["corrosion"],
      sections: [
        { num: "1",  title: "Identification",            body: "Product: Sodium Hydroxide (≥98% pellets) • CAS: 1310-73-2 • Recommended use: Primary titrant base, neutralization, saponification." },
        { num: "2",  title: "Hazard Identification",     body: "Signal word: DANGER. H290 May be corrosive to metals. H314 Causes severe skin burns & eye damage (Cat. 1A). Pictogram: Corrosion." },
        { num: "4",  title: "First-Aid Measures",        body: "Eyes/Skin: Flush immediately with water for at least 15–30 minutes (alkalis penetrate tissue deeply). Seek urgent medical attention." },
        { num: "6",  title: "Accidental Release",        body: "Sweep dry pellets into a sealed container—avoid water mist (slippery & exothermic). Neutralize dilute residues with weak acid (e.g., citric)." },
        { num: "7",  title: "Handling & Storage",        body: "Hygroscopic—keep tightly capped. Dissolve slowly in cold water with stirring (exothermic). Store separate from strong acids and aluminum." },
        { num: "8",  title: "Exposure Controls & PPE",   body: "PEL: 2 mg/m³ (Ceiling). Wear chemical splash goggles, lab coat, and nitrile gloves; avoid breathing dust during weighing." },
        { num: "9",  title: "Physical & Chemical Props", body: "White deliquescent pellets, odorless. MP: 318 °C • BP: 1388 °C • Water solubility: 1090 g/L at 20 °C • pH (1 M): 14.0." },
        { num: "13", title: "Disposal Considerations",   body: "Segregate aqueous waste into the Corrosive Base carboy; never mix directly with concentrated mineral acids or halogenated organics." }
      ]
    }
  ];

  const BASICS_SDS_TASKS = [
    {
      chemId: "acetic",
      prompt: "You need to look up the <strong>flash point</strong> (°C) of Glacial Acetic Acid and verify its GHS pictograms before heating nearby.",
      askPictograms: true,
      targetPictograms: ["flame", "corrosion"],
      askSection: "9",
      askValueLabel: "Flash point (°C)",
      targetValue: 39,
      tol: 1,
      unit: "°C",
      hint: "Peek into Section 2 for the hazard pictograms and Section 9 for Physical & Chemical Properties (flash point).",
      why: "Section 2 lists Flame + Corrosion (flammable & severely corrosive), and Section 9 gives a flash point of 39 °C."
    },
    {
      chemId: "acetone",
      prompt: "A flask of Acetone breaks on the bench. Find its <strong>GHS pictograms</strong>, which SDS section covers <strong>Accidental Release</strong>, and its <strong>flash point (°C)</strong>.",
      askPictograms: true,
      targetPictograms: ["flame", "exclamation"],
      askSection: "6",
      askValueLabel: "Flash point (°C)",
      targetValue: -20,
      tol: 1,
      unit: "°C",
      hint: "Check Section 2 for pictograms, find the Accidental Release heading, and inspect Section 9 for the negative flash point.",
      why: "Acetone has a flash point of −20 °C (Cat. 2 flammable!), and Section 6 governs spill containment & non-sparking cleanup."
    },
    {
      chemId: "dcm",
      prompt: "Before a liquid–liquid extraction with DCM, verify its <strong>GHS pictograms</strong>, which section lists <strong>Disposal / waste carboy</strong>, and its <strong>boiling point (°C)</strong>.",
      askPictograms: true,
      targetPictograms: ["health", "exclamation"],
      askSection: "13",
      askValueLabel: "Boiling point (°C)",
      targetValue: 40,
      tol: 1,
      unit: "°C",
      hint: "Notice Section 2 warns of carcinogenicity (Health Hazard) — NOT Flame! Disposal is near the bottom (Section 13) and BP is in Section 9.",
      why: "DCM is non-flammable yet a suspected carcinogen (Health Hazard + Exclamation); it boils at 40 °C and goes to Halogenated Organic waste (Section 13)."
    },
    {
      chemId: "pbno3",
      prompt: "You finished a precipitation assay with Pb(NO₃)₂. Identify its <strong>GHS pictograms</strong>, the SDS section for <strong>First-Aid</strong>, and its <strong>water solubility (g/L)</strong>.",
      askPictograms: true,
      targetPictograms: ["oxidizer", "health", "environment"],
      askSection: "4",
      askValueLabel: "Solubility at 20 °C (g/L)",
      targetValue: 565,
      tol: 5,
      unit: "g/L",
      hint: "Pb(NO₃)₂ carries three GHS diamonds in Section 2 (Oxidizer, Health Hazard, Environment); solubility is in Section 9.",
      why: "Lead(II) nitrate is an oxidizer, reproductive toxin, and severe aquatic hazard (Section 2), dissolving at 565 g/L (Section 9) — never pour down drains."
    },
    {
      chemId: "h2so4",
      prompt: "Before preparing 1 M H₂SO₄, verify its <strong>GHS pictogram</strong>, which SDS section specifies <strong>add acid to water</strong> handling, and its <strong>density (g/mL)</strong>.",
      askPictograms: true,
      targetPictograms: ["corrosion"],
      askSection: "7",
      askValueLabel: "Density at 20 °C (g/mL)",
      targetValue: 1.84,
      tol: 0.03,
      unit: "g/mL",
      hint: "Concentrated H₂SO₄ carries only ONE GHS diamond (Corrosion). Look in Section 7 for Handling & Storage and Section 9 for density.",
      why: "H₂SO₄ is severely corrosive (Corrosion only in Sec. 2), requires adding acid to water (Sec. 7), and has a density of 1.84 g/mL (Sec. 9)."
    },
    {
      chemId: "naoh",
      prompt: "You are weighing dry NaOH pellets for a standard base. Identify its <strong>GHS pictogram</strong>, which section lists <strong>PPE &amp; PEL</strong>, and its <strong>water solubility (g/L)</strong>.",
      askPictograms: true,
      targetPictograms: ["corrosion"],
      askSection: "8",
      askValueLabel: "Solubility at 20 °C (g/L)",
      targetValue: 1090,
      tol: 25,
      unit: "g/L",
      hint: "Strong bases use the Corrosion diamond (Sec. 2). PPE/PEL is in Section 8 and solubility is in Section 9.",
      why: "NaOH causes severe alkaline burns (Corrosion, Sec. 2), requires goggles/gloves and PEL ≤ 2 mg/m³ (Sec. 8), and dissolves at 1090 g/L at 20 °C (Sec. 9)."
    }
  ];

/* ================= EQUIPMENT (BALANCE, PIPETTE, pH / CUVETTE) ================= */
  const BASICS_PIPETTES = {
    p20:   { id: "p20",   name: "P20",   min: 2,   max: 20,   step: 0.1, tipCol: "#e2e8f0", tipName: "White"  },
    p200:  { id: "p200",  name: "P200",  min: 20,  max: 200,  step: 1,   tipCol: "#facc15", tipName: "Yellow" },
    p1000: { id: "p1000", name: "P1000", min: 100, max: 1000, step: 5,   tipCol: "#3b82f6", tipName: "Blue"   }
  };

  const BASICS_PIPETTE_TARGETS = [
    { vol: 14.5, best: "p20"   },
    { vol: 18.0, best: "p20"   },
    { vol: 65,   best: "p200"  },
    { vol: 175,  best: "p200"  },
    { vol: 450,  best: "p1000" },
    { vol: 820,  best: "p1000" }
  ];

  const BASICS_PIPETTE_SEQ = [
    { id: "stop1_pre", text: "Press plunger to the 1st stop in air" },
    { id: "aspirate",  text: "Immerse tip just below surface & release slowly" },
    { id: "dispense1", text: "Touch tip to vessel wall & press to 1st stop" },
    { id: "blowout",   text: "Press to 2nd stop (blow-out) to expel last drop" },
    { id: "withdraw",  text: "Withdraw tip while holding down, then eject tip" }
  ];

  const BASICS_PH_CAL_STEPS = [
    { id: "rinse1", text: "Rinse glass electrode with deionized water" },
    { id: "blot1",  text: "Gently blot (never wipe!) bulb with lint-free tissue" },
    { id: "buf7",   text: "Immerse in pH 7.00 neutral buffer & calibrate offset" },
    { id: "rinse2", text: "Rinse & gently blot electrode with DI water" },
    { id: "buf4",   text: "Immerse in pH 4.00 / 10.00 buffer & calibrate slope" }
  ];

  const BASICS_BUNSEN_STEPS = [
    { id: "clear",  text: "Clear flammable solvents & tie back loose hair/sleeves" },
    { id: "collar", text: "Inspect hose, connect to gas tap & close air collar" },
    { id: "ignite", text: "Hold spark lighter beside rim, then open gas valve" },
    { id: "adjust", text: "Open air collar slowly for a crisp inner blue cone" }
  ];

/* ================= STATS & QC + LAB NOTEBOOK DATA ================= */
  const DIXON_Q_CRIT_95 = { 3: 0.970, 4: 0.829, 5: 0.710, 6: 0.625, 7: 0.568, 8: 0.526 };
  const GRUBBS_G_CRIT_95 = { 4: 1.481, 5: 1.715, 6: 1.887, 7: 2.020, 8: 2.126 };
  const CHAUVENET_CRIT = { 4: 1.54, 5: 1.65, 6: 1.73, 7: 1.80, 8: 1.86 };

  const BASICS_ERROR_SCENARIOS = [
    {
      text: "An analytical balance has an unzeroed tare offset of +0.0142 g, making every single weighing read 0.0142 g too high.",
      kind: "systematic",
      pattern: "high_bias",
      why: "A constant offset shifts all replicates in the same direction—that is a systematic (determinate) error affecting accuracy."
    },
    {
      text: "A student reads a burette consistently from above eye level during every replicate titration.",
      kind: "systematic",
      pattern: "high_bias",
      why: "Consistent parallax shifts every reading monotonically high on a downward-reading burette (systematic error)."
    },
    {
      text: "Four replicate pipettings scatter unpredictably as 24.98, 25.03, 24.97, and 25.02 mL around the 25.00 mL mark due to tiny temperature & meniscus fluctuations.",
      kind: "random",
      pattern: "scattered",
      why: "Unpredictable symmetric scatter around the true mean is random (indeterminate) error affecting precision."
    },
    {
      text: "Air drafts wobble the last digit of a 4-decimal balance symmetrically ±0.0008 g across five repeated weighings.",
      kind: "random",
      pattern: "scattered",
      why: "Symmetrical, unrepeatable fluctuations indicate random error; close the draft shield to minimize it."
    },
    {
      text: "In five titrations (24.12, 24.15, 24.10, 24.14, 28.90 mL), the analyst accidentally forgot to rinse a dirty funnel and overshot one endpoint badly.",
      kind: "gross",
      pattern: "outlier",
      why: "A severe, isolated blunder from faulty execution (spilling/overshooting/dirty glassware) is a gross error."
    },
    {
      text: "A sample droplet splashes out of the volumetric flask during swirling, yielding one absorbance reading 40% below all other replicates.",
      kind: "gross",
      pattern: "outlier",
      why: "Loss of sample during transfer is a classic gross error—document it and investigate before discarding."
    }
  ];

  const BASICS_NOTEBOOK_TEMPLATES = [
    {
      title: "Standardization of 0.10 M NaOH vs. KHP",
      prompt: "Tap the <strong>4 documentation errors</strong> directly on the notebook sheet, then type the properly rounded reported molarity.",
      reportLabel: "Reported [NaOH] (M, round to uncertainty)",
      targetReport: "0.0984 ± 0.0003",
      why: "Lab notebooks require permanent ink, date & initials, single-line strike-throughs (no white-out), units on every entry, and properly rounded uncertainty (0.0984 ± 0.0003 M).",
      lines: [
        { id: "l1", text: "Experiment: Standardization of NaOH (Trial Set A)", bad: false },
        { id: "l2", text: "Date / Analyst: [blank]   (temp: 23.0 °C)", bad: true, reason: "Missing date and analyst initials." },
        { id: "l3", text: "Written in erasable pencil so mistakes can be fixed cleanly.", bad: true, reason: "Use permanent waterproof ink—never erasable pencil." },
        { id: "l4", text: "Mass of KHP (dried 110 °C, 2 h): 0.5021 g", bad: false },
        { id: "l5", text: "Endpoint volume: 24.98   (covered previous value with white-out)", bad: true, reason: "No white-out & missing unit (mL)! Use a single-line strike-through + initials + date." },
        { id: "l6", text: "Mean [NaOH] (n = 4): 0.09841273 M, s = 0.00062 M, U(k=2) = 0.00031 M", bad: true, reason: "Excess calculator digits! Round uncertainty to 1 sig fig and match decimals: 0.0984 ± 0.0003 M." },
        { id: "l7", text: "Indicator: Phenolphthalein (2 drops), faint pink held 30 s.", bad: false }
      ]
    },
    {
      title: "Gravimetric Moisture in Rice Flour",
      prompt: "Tap the <strong>4 documentation errors</strong> on the notebook sheet, then type the properly rounded % moisture.",
      reportLabel: "Reported % Moisture (round to uncertainty)",
      targetReport: "11.2 ± 0.2",
      why: "Record real units, cross out mistakes with one neat line + initials/date, log blank/drying conditions, and report uncertainty matching the final decimal place (11.2 ± 0.2%).",
      lines: [
        { id: "n1", text: "2026-11-18  •  Analyst: J. Reyes  •  Oven: 105 °C", bad: false },
        { id: "n2", text: "Crucible tare mass: 21.4520", bad: true, reason: "Missing mass unit (g)!" },
        { id: "n3", text: "Sample mass: 2.0014 g (scribbled completely black over old number)", bad: true, reason: "Never scribble out data! Use a single-line strike-through so the original stays legible." },
        { id: "n4", text: "Cooling: 30 min in desiccator with fresh blue silica gel.", bad: false },
        { id: "n5", text: "Recorded data later on a sticky note before copying here.", bad: true, reason: "Always record raw data directly and contemporaneously in the bound notebook." },
        { id: "n6", text: "Final % moisture: 11.23841%, U(k=2) = 0.18% (n = 3)", bad: true, reason: "Round U to 0.2% and match mean to tenths: 11.2 ± 0.2%." },
        { id: "n7", text: "Constant weight verified (Δm ≤ 0.0005 g between weighings).", bad: false }
      ]
    },
    {
      title: "UV-Vis Phosphate Calibration Curve (880 nm)",
      prompt: "Tap the <strong>4 documentation errors</strong> on the notebook sheet, then type the properly rounded sample concentration.",
      reportLabel: "Reported [PO₄³⁻] (mg/L, round to uncertainty)",
      targetReport: "0.482 ± 0.008",
      why: "Always record instrument settings & blanking, use permanent ink with single-line strike-throughs, include units on standards/results, and match reported decimals to the 1-sig-fig uncertainty (0.482 ± 0.008 mg/L).",
      lines: [
        { id: "u1", text: "2026-12-04  •  Analyst: M. Cruz  •  λ = 880 nm, b = 1.00 cm", bad: false },
        { id: "u2", text: "Standards prepared: 0.00, 0.20, 0.40, 0.60, 0.80, 1.00 (no units logged)", bad: true, reason: "Missing concentration unit (mg/L or µM)!" },
        { id: "u3", text: "Cuvette blank skipped — used tap water in frosted face direction.", bad: true, reason: "Always blank with reagent/DI matrix using the clear optical walls." },
        { id: "u4", text: "Regression: A = 0.914·C + 0.003, R² = 0.9994 (n = 6 standards)", bad: false },
        { id: "u5", text: "Unknown A = 0.443 (erased previous reading after re-running sample)", bad: true, reason: "Never erase raw entries — single-line strike-through + initials + reason." },
        { id: "u6", text: "Sample [PO₄³⁻]: 0.48173 mg/L, U(k=2) = 0.0079 mg/L", bad: true, reason: "Round U to 0.008 mg/L and match mean to thousandths: 0.482 ± 0.008 mg/L." },
        { id: "u7", text: "Check standard (0.50 mg/L) recovered 99.2% (within ±5% QC limit).", bad: false }
      ]
    }
  ];
