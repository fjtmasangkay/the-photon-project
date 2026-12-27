"use strict";

  /* =====================================================================
     2. PERIODIC TABLE DATA (ALL 118 IUPAC ELEMENTS) & RENDER ENGINE
  ===================================================================== */
  const ptState = {
    selectedZ: null,
    activeFilter: "all",
    searchQuery: "",
    sortBy: "z",
    sortAsc: true,
    colorMode: "category",
    compactCards: false,
    builderMode: false,
    darkMode: false
  };

  const CATEGORIES = {
    "alkali": { label: "Alkali Metal", cls: "cat-alkali" },
    "alkaline": { label: "Alkaline Earth Metal", cls: "cat-alkaline" },
    "transition": { label: "Transition Metal", cls: "cat-transition" },
    "post-transition": { label: "Post-Transition Metal", cls: "cat-post-transition" },
    "metalloid": { label: "Metalloid", cls: "cat-metalloid" },
    "nonmetal": { label: "Reactive Nonmetal", cls: "cat-nonmetal" },
    "halogen": { label: "Halogen", cls: "cat-halogen" },
    "noble": { label: "Noble Gas", cls: "cat-noble" },
    "lanthanide": { label: "Lanthanide", cls: "cat-lanthanide" },
    "actinide": { label: "Actinide", cls: "cat-actinide" }
  };

  const PT_PREFS_KEY = "photon_pt_prefs_v1";
  const DEFAULT_PT_PREFS = {
    zoom: 1.0,
    viewMode: "standard",
    showZ: true,
    showName: true,
    showMass: true,
    showBlock: false,
    bottomField: "auto",
    palette: "default",
    customCatColors: {},
    customElementColors: {},
    paintMode: false,
    paintColor: "#fde047",
    paintEraser: false,
    exportTheme: "light",
    exportIncludeLegend: true
  };
  let ptPrefs = JSON.parse(JSON.stringify(DEFAULT_PT_PREFS));

  const PT_DEFAULT_CAT_COLORS = {
    light: {
      "alkali": ["#fee2e2", "#fca5a5"], "alkaline": ["#ffedd5", "#fdba74"],
      "transition": ["#fef9c3", "#fde047"], "post-transition": ["#e0f2fe", "#7dd3fc"],
      "metalloid": ["#ccfbf1", "#5eead4"], "nonmetal": ["#dcfce7", "#86efac"],
      "halogen": ["#e0e7ff", "#a5b4fc"], "noble": ["#f3e8ff", "#d8b4fe"],
      "lanthanide": ["#fce7f3", "#f9a8d4"], "actinide": ["#fae8ff", "#f0abfc"]
    },
    dark: {
      "alkali": ["#7f1d1d", "#b91c1c"], "alkaline": ["#7c2d12", "#c2410c"],
      "transition": ["#713f12", "#a16207"], "post-transition": ["#0c4a6e", "#0369a1"],
      "metalloid": ["#134e4a", "#0f766e"], "nonmetal": ["#14532d", "#15803d"],
      "halogen": ["#312e81", "#4338ca"], "noble": ["#4c1d95", "#6d28d9"],
      "lanthanide": ["#831843", "#be185d"], "actinide": ["#701a75", "#a21caf"]
    }
  };

  const PT_COLOR_PALETTES = {
    vibrant: {
      "alkali": "#f87171", "alkaline": "#fb923c", "transition": "#facc15",
      "post-transition": "#38bdf8", "metalloid": "#2dd4bf", "nonmetal": "#4ade80",
      "halogen": "#818cf8", "noble": "#c084fc", "lanthanide": "#f472b6", "actinide": "#e879f9"
    },
    highcontrast: {
      "alkali": "#fca5a5", "alkaline": "#fdba74", "transition": "#fde047",
      "post-transition": "#93c5fd", "metalloid": "#5eead4", "nonmetal": "#86efac",
      "halogen": "#a5b4fc", "noble": "#d8b4fe", "lanthanide": "#f9a8d4", "actinide": "#f0abfc"
    },
    monochrome: {
      "alkali": "#e2e8f0", "alkaline": "#cbd5e1", "transition": "#f1f5f9",
      "post-transition": "#cbd5e1", "metalloid": "#94a3b8", "nonmetal": "#e2e8f0",
      "halogen": "#cbd5e1", "noble": "#f8fafc", "lanthanide": "#e2e8f0", "actinide": "#cbd5e1"
    }
  };

  function loadPtPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(PT_PREFS_KEY) || "null");
      if (saved && typeof saved === "object") {
        ptPrefs = Object.assign(JSON.parse(JSON.stringify(DEFAULT_PT_PREFS)), saved);
        ptPrefs.paintMode = false;
      }
    } catch (e) {}
  }

  function savePtPrefs() {
    try {
      const copy = Object.assign({}, ptPrefs, { paintMode: false });
      localStorage.setItem(PT_PREFS_KEY, JSON.stringify(copy));
    } catch (e) {}
  }

  function adjustHexColor(hex, factor) {
    const clean = String(hex || "#cbd5e1").replace("#", "");
    if (clean.length !== 6) return "#94a3b8";
    const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
    const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
    const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
    return "#" + [r, g, b].map(function(v) { return v.toString(16).padStart(2, "0"); }).join("");
  }

  function contrastTextForHex(hex) {
    const clean = String(hex || "#ffffff").replace("#", "");
    if (clean.length !== 6) return "#0f172a";
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.56 ? "#0f172a" : "#f8fafc";
  }

  function getCategoryColorPair(catKey, isDark) {
    const customHex = ptPrefs.customCatColors && ptPrefs.customCatColors[catKey];
    const palHex = ptPrefs.palette !== "default" && PT_COLOR_PALETTES[ptPrefs.palette]
      ? PT_COLOR_PALETTES[ptPrefs.palette][catKey]
      : null;
    const chosen = customHex || palHex;
    if (chosen) {
      return {
        bg: chosen,
        border: adjustHexColor(chosen, isDark ? 1.25 : 0.78),
        text: contrastTextForHex(chosen),
        isCustom: true
      };
    }
    const def = PT_DEFAULT_CAT_COLORS[isDark ? "dark" : "light"][catKey] || ["#e2e8f0", "#cbd5e1"];
    return {
      bg: def[0],
      border: def[1],
      text: isDark ? "#f8fafc" : "#0f172a",
      isCustom: false
    };
  }

  function applyPtPrefsToDom() {
    const grid = document.getElementById("periodicGrid");
    if (!grid) return;
    grid.style.setProperty("--pt-zoom", String(ptPrefs.zoom || 1));
    grid.classList.toggle("pt-view-wide32", ptPrefs.viewMode === "wide32");
    grid.classList.toggle("pt-view-compact", ptPrefs.viewMode === "compact");
    grid.classList.toggle("pt-hide-z", !ptPrefs.showZ);
    grid.classList.toggle("pt-hide-name", !ptPrefs.showName);
    grid.classList.toggle("pt-hide-mass", !ptPrefs.showMass);
    grid.classList.toggle("pt-paint-active", Boolean(ptPrefs.paintMode));

    const pill = document.getElementById("ptPaintPill");
    if (pill) pill.classList.toggle("open", Boolean(ptPrefs.paintMode));
    document.body.classList.toggle("pt-paint-open", Boolean(ptPrefs.paintMode));
  }

  const RAW_ELEMENTS = [
    [1,"H","Hydrogen",1.008,"nonmetal",1,1,"s","1s¹",2.20,"Gas","-259.16","-252.87","-1, +1",["macro"],"Primary constituent of water and organic biomolecules; pH (activity of H⁺) governs soil nutrient availability.",0.00008988,31,13.598,null,"¹H (99.985%), ²H (0.015%), ³H (12.32 y)"],
    [2,"He","Helium",4.0026,"noble",18,1,"s","1s²",null,"Gas","-272.20","-268.93","0",[],"Inert carrier gas in Gas Chromatography (GC-FID, GC-MS) and coolant for superconducting NMR magnets.",0.0001785,28,24.587,null,"⁴He (99.99986%), ³He (0.00014%)"],
    [3,"Li","Lithium",6.94,"alkali",1,2,"s","[He] 2s¹",0.98,"Solid","180.50","1342","+1",[],"Used as an ionization buffer in Flame Photometry/AAS and high-energy rechargeable battery cathodes.",0.534,128,5.392,null,"⁷Li (92.41%), ⁶Li (7.59%)"],
    [4,"Be","Beryllium",9.0122,"alkaline",2,2,"s","[He] 2s²",1.57,"Solid","1287","2469","+2",["heavy"],"Toxic alkaline earth metal; analyzed via Graphite Furnace AAS (GFAAS) or ICP-OES.",1.85,96,9.323,null,"⁹Be (100%), ¹⁰Be (1.39 Myr)"],
    [5,"B","Boron",10.81,"metalloid",13,2,"p","[He] 2s² 2p¹",2.04,"Solid","2076","3927","+3",["micro"],"Essential plant micronutrient for cell wall pectin cross-linking and pollen germination.",2.34,84,8.298,null,"¹¹B (80.1%), ¹⁰B (19.9%)"],
    [6,"C","Carbon",12.011,"nonmetal",14,2,"p","[He] 2s² 2p²",2.55,"Solid","3550","4027","-4, +2, +4",["macro"],"Backbone of organic chemistry; Soil Organic Carbon is quantified via Walkley-Black titration or dry combustion.",2.267,76,11.260,null,"¹²C (98.93%), ¹³C (1.07%), ¹⁴C (5730 y)"],
    [7,"N","Nitrogen",14.007,"nonmetal",15,2,"p","[He] 2s² 2p³",3.04,"Gas","-210.00","-195.79","-3, +1, +2, +3, +4, +5",["macro"],"Component of amino acids, proteins, and chlorophyll; quantified via Kjeldahl digestion or Dumas combustion.",0.0012506,71,14.534,null,"¹⁴N (99.636%), ¹⁵N (0.364%)"],
    [8,"O","Oxygen",15.999,"nonmetal",16,2,"p","[He] 2s² 2p⁴",3.44,"Gas","-218.79","-182.96","-2, -1",["macro"],"Essential for aerobic respiration; Dissolved Oxygen is measured via Winkler titration or optical sensors.",0.001429,66,13.618,null,"¹⁶O (99.757%), ¹⁸O (0.205%), ¹⁷O (0.038%)"],
    [9,"F","Fluorine",18.998,"halogen",17,2,"p","[He] 2s² 2p⁵",3.98,"Gas","-219.67","-188.11","-1",[],"Most electronegative element; fluoride in water is determined using Ion-Selective Electrodes (ISE).",0.001696,57,17.423,null,"¹⁹F (100%), ¹⁸F (109.77 min)"],
    [10,"Ne","Neon",20.180,"noble",18,2,"p","[He] 2s² 2p⁶",null,"Gas","-248.59","-246.05","0",[],"Inert noble gas used in discharge lamps and cryogenic refrigeration.",0.0008999,58,21.565,null,"²⁰Ne (90.48%), ²²Ne (9.25%), ²¹Ne (0.27%)"],
    [11,"Na","Sodium",22.990,"alkali",1,3,"s","[Ne] 3s¹",0.93,"Solid","97.79","882.9","+1",[],"Excessive Na⁺ causes soil sodicity and clay dispersion; routinely measured by Flame Photometry or AAS.",0.971,166,5.139,null,"²³Na (100%), ²²Na (2.60 y)"],
    [12,"Mg","Magnesium",24.305,"alkaline",2,3,"s","[Ne] 3s²",1.31,"Solid","650","1091","+2",["macro"],"Central atom of chlorophyll and enzyme cofactor; analyzed via EDTA titration or Flame AAS.",1.738,141,7.646,null,"²⁴Mg (78.99%), ²⁶Mg (11.01%), ²⁵Mg (10.00%)"],
    [13,"Al","Aluminum",26.982,"post-transition",13,3,"p","[Ne] 3s² 3p¹",1.61,"Solid","660.32","2470","+3",[],"Exchangeable Al³⁺ causes phytotoxicity in acidic tropical soils; extracted with 1 M KCl.",2.698,121,5.986,null,"²⁷Al (100%), ²⁶Al (0.717 Myr)"],
    [14,"Si","Silicon",28.085,"metalloid",14,3,"p","[Ne] 3s² 3p²",1.90,"Solid","1414","3265","-4, +4",[],"Strengthens rice cell walls against lodging and forms the stationary phase in silica chromatography.",2.3296,111,8.152,null,"²⁸Si (92.22%), ²⁹Si (4.69%), ³⁰Si (3.09%)"],
    [15,"P","Phosphorus",30.974,"nonmetal",15,3,"p","[Ne] 3s² 3p³",2.19,"Solid","44.15","280.5","-3, +3, +5",["macro"],"Essential for ATP and nucleic acids; available soil P is quantified via Molybdenum Blue colorimetry.",1.82,107,10.487,null,"³¹P (100%), ³²P (14.26 d)"],
    [16,"S","Sulfur",32.06,"nonmetal",16,3,"p","[Ne] 3s² 3p⁴",2.58,"Solid","115.21","444.6","-2, +2, +4, +6",["macro"],"Required for cysteine and methionine; sulfate is measured by BaCl₂ turbidimetry or Ion Chromatography.",2.067,105,10.360,null,"³²S (94.99%), ³⁴S (4.25%), ³³S (0.75%)"],
    [17,"Cl","Chlorine",35.45,"halogen",17,3,"p","[Ne] 3s² 3p⁵",3.16,"Gas","-101.5","-34.04","-1, +1, +3, +5, +7",["micro"],"Essential micronutrient in Photosystem II water splitting; quantified via Mohr/Volhard argentometry.",0.003214,102,12.968,null,"³⁵Cl (75.76%), ³⁷Cl (24.24%)"],
    [18,"Ar","Argon",39.95,"noble",18,3,"p","[Ne] 3s² 3p⁶",null,"Gas","-189.34","-185.85","0",[],"Primary plasma gas for ICP-OES and ICP-MS elemental analysis.",0.0017837,106,15.760,null,"⁴⁰Ar (99.604%), ³⁶Ar (0.334%), ³⁸Ar (0.063%)"],
    [19,"K","Potassium",39.098,"alkali",1,4,"s","[Ar] 4s¹",0.82,"Solid","63.5","759","+1",["macro"],"Primary plant macronutrient regulating stomatal aperture; extracted with 1 M NH₄OAc.",0.862,203,4.341,null,"³⁹K (93.258%), ⁴¹K (6.730%), ⁴⁰K (1.248 Gyr)"],
    [20,"Ca","Calcium",40.078,"alkaline",2,4,"s","[Ar] 4s²",1.00,"Solid","842","1484","+2",["macro"],"Maintains cell wall integrity; agricultural lime (CaCO₃) neutralizes soil acidity.",1.54,176,6.113,null,"⁴⁰Ca (96.94%), ⁴⁴Ca (2.09%), ⁴²Ca (0.647%)"],
    [21,"Sc","Scandium",44.956,"transition",3,4,"d","[Ar] 3d¹ 4s²",1.36,"Solid","1541","2836","+3",[],"Internal standard in ICP-OES and ICP-MS multi-element digests.",2.989,170,6.561,null,"⁴⁵Sc (100%), ⁴⁶Sc (83.79 d)"],
    [22,"Ti","Titanium",47.867,"transition",4,4,"d","[Ar] 3d² 4s²",1.54,"Solid","1668","3287","+2, +3, +4",[],"Kjeldahl catalyst alternative to mercury/copper and lithogenic index marker in soils.",4.54,160,6.828,null,"⁴⁸Ti (73.72%), ⁴⁶Ti (8.25%), ⁴⁷Ti (7.44%)"],
    [23,"V","Vanadium",50.942,"transition",5,4,"d","[Ar] 3d³ 4s²",1.63,"Solid","1910","3407","+2, +3, +4, +5",[],"Cofactor in vanadium nitrogenases of select diazotrophic bacteria.",6.11,153,6.746,null,"⁵¹V (99.75%), ⁵⁰V (0.25%)"],
    [24,"Cr","Chromium",51.996,"transition",6,4,"d","[Ar] 3d⁵ 4s¹",1.66,"Solid","1907","2671","+2, +3, +6",["heavy"],"Cr(VI) is a carcinogenic pollutant analyzed via 1,5-diphenylcarbazide spectrophotometry.",7.15,139,6.767,null,"⁵²Cr (83.79%), ⁵³Cr (9.50%), ⁵⁰Cr (4.35%)"],
    [25,"Mn","Manganese",54.938,"transition",7,4,"d","[Ar] 3d⁵ 4s²",1.55,"Solid","1246","2061","+2, +3, +4, +6, +7",["micro"],"Essential for the oxygen-evolving complex in photosynthesis; KMnO₄ is a primary redox titrant.",7.44,139,7.434,null,"⁵⁵Mn (100%), ⁵⁴Mn (312.2 d)"],
    [26,"Fe","Iron",55.845,"transition",8,4,"d","[Ar] 3d⁶ 4s²",1.83,"Solid","1538","2861","+2, +3",["micro"],"Required for chlorophyll synthesis and cytochromes; DTPA-extractable Fe is read via Flame AAS.",7.874,132,7.902,null,"⁵⁶Fe (91.75%), ⁵⁴Fe (5.85%), ⁵⁷Fe (2.12%)"],
    [27,"Co","Cobalt",58.933,"transition",9,4,"d","[Ar] 3d⁷ 4s²",1.88,"Solid","1495","2927","+2, +3",[],"Cofactor in Vitamin B12 required by Rhizobium bacteria for legume nitrogen fixation.",8.86,126,7.881,null,"⁵⁹Co (100%), ⁶⁰Co (5.271 y)"],
    [28,"Ni","Nickel",58.693,"transition",10,4,"d","[Ar] 3d⁸ 4s²",1.91,"Solid","1455","2913","+2, +3",["micro","heavy"],"Active-site metal in urease enzyme; elevated levels occur in ultramafic soils.",8.912,124,7.640,null,"⁵⁸Ni (68.08%), ⁶⁰Ni (26.22%), ⁶²Ni (3.63%)"],
    [29,"Cu","Copper",63.546,"transition",11,4,"d","[Ar] 3d¹⁰ 4s¹",1.90,"Solid","1084.6","2562","+1, +2",["micro","heavy"],"Micronutrient in plastocyanin; active component in Bordeaux mixture fungicide.",8.96,132,7.726,null,"⁶³Cu (69.15%), ⁶⁵Cu (30.85%)"],
    [30,"Zn","Zinc",65.38,"transition",12,4,"d","[Ar] 3d¹⁰ 4s²",1.65,"Solid","419.5","907","+2",["micro","heavy"],"Critical for auxin synthesis and carbonic anhydrase; deficiency is common in flooded rice soils.",7.134,122,9.394,null,"⁶⁴Zn (49.17%), ⁶⁶Zn (27.73%), ⁶⁸Zn (18.45%)"],
    [31,"Ga","Gallium",69.723,"post-transition",13,4,"p","[Ar] 3d¹⁰ 4s² 4p¹",1.81,"Solid","29.76","2204","+3",[],"Used in compound semiconductors (GaAs) and as an ICP-MS internal standard.",5.907,122,5.999,null,"⁶⁹Ga (60.11%), ⁷¹Ga (39.89%)"],
    [32,"Ge","Germanium",72.630,"metalloid",14,4,"p","[Ar] 3d¹⁰ 4s² 4p²",2.01,"Solid","938.25","2833","+2, +4",[],"Used in infrared ATR crystals for FTIR spectroscopy of soils and organic compounds.",5.323,120,7.900,null,"⁷⁴Ge (36.50%), ⁷²Ge (27.45%), ⁷⁰Ge (20.57%)"],
    [33,"As","Arsenic",74.922,"metalloid",15,4,"p","[Ar] 3d¹⁰ 4s² 4p³",2.18,"Solid","817","614","-3, +3, +5",["heavy"],"Priority toxic metalloid in groundwater and paddy rice; quantified via Hydride Generation AAS.",5.776,119,9.789,null,"⁷⁵As (100%), ⁷³As (80.3 d)"],
    [34,"Se","Selenium",78.971,"nonmetal",16,4,"p","[Ar] 3d¹⁰ 4s² 4p⁴",2.55,"Solid","221","685","-2, +4, +6",[],"Trace antioxidant cofactor in glutathione peroxidase.",4.809,120,9.752,null,"⁸⁰Se (49.61%), ⁷⁸Se (23.77%), ⁷⁶Se (9.37%)"],
    [35,"Br","Bromine",79.904,"halogen",17,4,"p","[Ar] 3d¹⁰ 4s² 4p⁵",2.96,"Liquid","-7.2","58.8","-1, +1, +3, +5",[],"Liquid halogen at 25°C; used in unsaturation tests (bromine water).",3.122,120,11.814,null,"⁷⁹Br (50.69%), ⁸¹Br (49.31%)"],
    [36,"Kr","Krypton",83.798,"noble",18,4,"p","[Ar] 3d¹⁰ 4s² 4p⁶",3.00,"Gas","-157.37","-153.41","0, +2",[],"Noble gas used in spectroscopic lamps and BET surface area analysis.",0.003733,116,14.000,null,"⁸⁴Kr (56.99%), ⁸⁶Kr (17.28%), ⁸²Kr (11.59%)"],
    [37,"Rb","Rubidium",85.468,"alkali",1,5,"s","[Kr] 5s¹",0.82,"Solid","39.30","688","+1",[],"Chemically mimics potassium (K⁺) in plant root uptake tracer studies.",1.532,220,4.177,null,"⁸⁵Rb (72.17%), ⁸⁷Rb (27.83%, 49.2 Gyr)"],
    [38,"Sr","Strontium",87.62,"alkaline",2,5,"s","[Kr] 5s²",0.95,"Solid","777","1382","+2",[],"⁸⁷Sr/⁸⁶Sr isotope ratios trace food provenance and soil mineral weathering.",2.64,195,5.695,null,"⁸⁸Sr (82.58%), ⁸⁶Sr (9.86%), ⁸⁷Sr (7.00%)"],
    [39,"Y","Yttrium",88.906,"transition",3,5,"d","[Kr] 4d¹ 5s²",1.22,"Solid","1526","3336","+3",[],"Internal standard in simultaneous ICP-OES analysis of plant and soil digests.",4.469,190,6.217,null,"⁸⁹Y (100%), ⁹⁰Y (64.0 h)"],
    [40,"Zr","Zirconium",91.222,"transition",4,5,"d","[Kr] 4d² 5s²",1.33,"Solid","1855","4409","+4",[],"Resistant zircon minerals serve as immobile index markers in pedology.",6.506,175,6.634,null,"⁹⁰Zr (51.45%), ⁹⁴Zr (17.38%), ⁹²Zr (17.15%)"],
    [41,"Nb","Niobium",92.906,"transition",5,5,"d","[Kr] 4d⁴ 5s¹",1.60,"Solid","2477","4744","+3, +5",[],"Refractory transition metal used in superconducting magnets and catalysts.",8.57,164,6.759,null,"⁹³Nb (100%), ⁹⁴Nb (20,300 y)"],
    [42,"Mo","Molybdenum",95.95,"transition",6,5,"d","[Kr] 4d⁵ 5s¹",2.16,"Solid","2623","4639","+2, +3, +4, +5, +6",["micro"],"Essential cofactor for nitrogenase and nitrate reductase; availability rises with soil pH.",10.22,154,7.092,null,"⁹⁸Mo (24.13%), ⁹⁶Mo (16.68%), ⁹²Mo (14.84%)"],
    [43,"Tc","Technetium",98,"transition",7,5,"d","[Kr] 4d⁵ 5s²",1.90,"Solid","2157","4265","+4, +6, +7",[],"Lightest exclusively radioactive element; ⁹⁹ᵐTc is used in diagnostic imaging.",11.5,147,7.280,1.32e14,"⁹⁸Tc (4.2 Myr), ⁹⁹Tc (211,100 y), ⁹⁹ᵐTc (6.01 h)"],
    [44,"Ru","Ruthenium",101.07,"transition",8,5,"d","[Kr] 4d⁷ 5s¹",2.20,"Solid","2334","4150","+2, +3, +4, +8",[],"Platinum-group metal used in Grubbs olefin metathesis catalysts.",12.37,146,7.361,null,"¹⁰²Ru (31.55%), ¹⁰⁴Ru (18.62%), ¹⁰¹Ru (17.06%)"],
    [45,"Rh","Rhodium",102.91,"transition",9,5,"d","[Kr] 4d⁸ 5s¹",2.28,"Solid","1964","3695","+1, +3",[],"Core metal in Wilkinson's hydrogenation catalyst.",12.41,142,7.459,null,"¹⁰³Rh (100%), ¹⁰¹Rh (3.3 y)"],
    [46,"Pd","Palladium",106.42,"transition",10,5,"d","[Kr] 4d¹⁰",2.20,"Solid","1554.9","2963","0, +2, +4",[],"Indispensable catalyst in Suzuki, Heck, and Sonogashira cross-coupling reactions.",12.02,139,8.337,null,"¹⁰⁶Pd (27.33%), ¹⁰⁸Pd (26.46%), ¹⁰⁵Pd (22.33%)"],
    [47,"Ag","Silver",107.87,"transition",11,5,"d","[Kr] 4d¹⁰ 5s¹",1.93,"Solid","961.78","2162","+1",["heavy"],"AgNO₃ is the primary titrant in Mohr and Volhard argentometric halide determinations.",10.501,145,7.576,null,"¹⁰⁷Ag (51.839%), ¹⁰⁹Ag (48.161%)"],
    [48,"Cd","Cadmium",112.41,"transition",12,5,"d","[Kr] 4d¹⁰ 5s²",1.69,"Solid","321.07","767","+2",["heavy"],"Toxic heavy metal contaminant in rock phosphate fertilizers; strictly regulated in crops.",8.69,144,8.994,null,"¹¹⁴Cd (28.73%), ¹¹²Cd (24.13%), ¹¹¹Cd (12.80%)"],
    [49,"In","Indium",114.82,"post-transition",13,5,"p","[Kr] 4d¹⁰ 5s² 5p¹",1.78,"Solid","156.60","2072","+3",[],"Standard internal reference element in ICP-MS trace analysis.",7.31,142,5.786,null,"¹¹⁵In (95.71%), ¹¹³In (4.29%)"],
    [50,"Sn","Tin",118.71,"post-transition",14,5,"p","[Kr] 4d¹⁰ 5s² 5p²",1.96,"Solid","231.93","2602","+2, +4",["heavy"],"Monitored in canned foods and organotin pesticide residues via AAS or GC-MS.",7.287,139,7.344,null,"¹²⁰Sn (32.58%), ¹¹⁸Sn (24.22%), ¹¹⁶Sn (14.54%)"],
    [51,"Sb","Antimony",121.76,"metalloid",15,5,"p","[Kr] 4d¹⁰ 5s² 5p³",2.05,"Solid","630.63","1587","-3, +3, +5",["heavy"],"Toxic metalloid monitored in bottled water and mining-impacted sediments.",6.685,139,8.608,null,"¹²¹Sb (57.21%), ¹²³Sb (42.79%)"],
    [52,"Te","Tellurium",127.60,"metalloid",16,5,"p","[Kr] 4d¹⁰ 5s² 5p⁴",2.10,"Solid","449.51","988","-2, +4, +6",[],"Chalcogen metalloid used in thermoelectric alloys and CdTe solar cells.",6.232,138,9.010,null,"¹³⁰Te (34.08%), ¹²⁸Te (31.74%), ¹²⁶Te (18.84%)"],
    [53,"I","Iodine",126.90,"halogen",17,5,"p","[Kr] 4d¹⁰ 5s² 5p⁵",2.66,"Solid","113.7","184.3","-1, +1, +3, +5, +7",[],"Essential micronutrient for thyroid hormones; central to iodometric redox titrations.",4.93,139,10.451,null,"¹²⁷I (100%), ¹³¹I (8.02 d)"],
    [54,"Xe","Xenon",131.29,"noble",18,5,"p","[Kr] 4d¹⁰ 5s² 5p⁶",2.60,"Gas","-111.75","-108.1","0, +2, +4, +6, +8",[],"Xenon arc lamps provide broadband UV-Vis illumination in spectrophotometers.",0.005887,140,12.130,null,"¹³²Xe (26.91%), ¹²⁹Xe (26.40%), ¹³¹Xe (21.23%)"],
    [55,"Cs","Cesium",132.91,"alkali",1,6,"s","[Xe] 6s¹",0.79,"Solid","28.5","671","+1",[],"Lowest Pauling electronegativity (0.79); CsCl acts as an ionization suppressant in Flame AAS.",1.873,244,3.894,null,"¹³³Cs (100%), ¹³⁷Cs (30.17 y)"],
    [56,"Ba","Barium",137.33,"alkaline",2,6,"s","[Xe] 6s²",0.89,"Solid","727","1845","+2",[],"BaCl₂ precipitates BaSO₄ in gravimetric and turbidimetric sulfate assays.",3.594,215,5.212,null,"¹³⁸Ba (71.70%), ¹³⁷Ba (11.23%), ¹³⁶Ba (7.85%)"],
    [57,"La","Lanthanum",138.91,"lanthanide",3,6,"f","[Xe] 5d¹ 6s²",1.10,"Solid","920","3464","+3",[],"LaCl₃ is added as a releasing agent in Flame AAS to prevent phosphate interference on Ca and Mg.",6.145,207,5.577,null,"¹³⁹La (99.91%), ¹³⁸La (0.09%, 102 Gyr)"],
    [58,"Ce","Cerium",140.12,"lanthanide",3,6,"f","[Xe] 4f¹ 5d¹ 6s²",1.12,"Solid","795","3443","+3, +4",[],"Ce(IV) salts serve as strong, stable oxidizing titrants in cerimetric redox analyses.",6.77,204,5.539,null,"¹⁴⁰Ce (88.45%), ¹⁴²Ce (11.11%)"],
    [59,"Pr","Praseodymium",140.91,"lanthanide",3,6,"f","[Xe] 4f³ 6s²",1.13,"Solid","935","3520","+3",[],"Used in didymium glass filters to calibrate UV-Vis spectrophotometer wavelength accuracy.",6.773,203,5.473,null,"¹⁴¹Pr (100%)"],
    [60,"Nd","Neodymium",144.24,"lanthanide",3,6,"f","[Xe] 4f⁴ 6s²",1.14,"Solid","1024","3074","+3",[],"Core element in NdFeB permanent magnets (benchtop NMR) and Nd:YAG lasers.",7.007,201,5.525,null,"¹⁴²Nd (27.15%), ¹⁴⁴Nd (23.80%), ¹⁴⁶Nd (17.19%)"],
    [61,"Pm","Promethium",145,"lanthanide",3,6,"f","[Xe] 4f⁵ 6s²",1.13,"Solid","1042","3000","+3",[],"Radioactive lanthanide with no stable isotopes.",7.26,199,5.582,5.59e8,"¹⁴⁵Pm (17.7 y), ¹⁴⁷Pm (2.62 y)"],
    [62,"Sm","Samarium",150.36,"lanthanide",3,6,"f","[Xe] 4f⁶ 6s²",1.17,"Solid","1072","1794","+2, +3",[],"SmI₂ (Kagan's reagent) is a versatile single-electron reducing agent in organic synthesis.",7.52,198,5.644,null,"¹⁵²Sm (26.75%), ¹⁵⁴Sm (22.75%), ¹⁴⁷Sm (14.99%)"],
    [63,"Eu","Europium",151.96,"lanthanide",3,6,"f","[Xe] 4f⁷ 6s²",1.20,"Solid","826","1529","+2, +3",[],"Exhibits sharp red luminescence used in time-resolved fluorescence immunoassays.",5.243,198,5.670,null,"¹⁵³Eu (52.19%), ¹⁵¹Eu (47.81%)"],
    [64,"Gd","Gadolinium",157.249,"lanthanide",3,6,"f","[Xe] 4f⁷ 5d¹ 6s²",1.20,"Solid","1312","3273","+3",[],"Paramagnetic Gd(III) chelates are standard MRI contrast agents.",7.895,196,6.150,null,"¹⁵⁸Gd (24.84%), ¹⁶⁰Gd (21.86%), ¹⁵⁶Gd (20.47%)"],
    [65,"Tb","Terbium",158.93,"lanthanide",3,6,"f","[Xe] 4f⁹ 6s²",1.20,"Solid","1356","3230","+3, +4",[],"Green-emitting phosphor dopant and luminescent probe in biochemical assays.",8.229,194,5.864,null,"¹⁵⁹Tb (100%)"],
    [66,"Dy","Dysprosium",162.50,"lanthanide",3,6,"f","[Xe] 4f¹⁰ 6s²",1.22,"Solid","1407","2567","+3",[],"High magnetic susceptibility lanthanide added to NdFeB magnets.",8.55,192,5.939,null,"¹⁶⁴Dy (28.26%), ¹⁶²Dy (25.48%), ¹⁶³Dy (24.90%)"],
    [67,"Ho","Holmium",164.93,"lanthanide",3,6,"f","[Xe] 4f¹¹ 6s²",1.23,"Solid","1461","2720","+3",[],"Holmium oxide solution/glass is the primary wavelength standard for UV-Vis spectrophotometers.",8.795,192,6.022,null,"¹⁶⁵Ho (100%)"],
    [68,"Er","Erbium",167.26,"lanthanide",3,6,"f","[Xe] 4f¹² 6s²",1.24,"Solid","1529","2868","+3",[],"Used in optical fiber amplifiers and medical/dental lasers.",9.066,189,6.108,null,"¹⁶⁶Er (33.50%), ¹⁶⁸Er (26.98%), ¹⁶⁷Er (22.87%)"],
    [69,"Tm","Thulium",168.93,"lanthanide",3,6,"f","[Xe] 4f¹³ 6s²",1.25,"Solid","1545","1950","+2, +3",[],"Rare lanthanide used in portable X-ray sources and solid-state lasers.",9.321,190,6.184,null,"¹⁶⁹Tm (100%)"],
    [70,"Yb","Ytterbium",173.05,"lanthanide",3,6,"f","[Xe] 4f¹⁴ 6s²",1.10,"Solid","824","1196","+2, +3",[],"Yb(OTf)₃ serves as a water-tolerant Lewis acid catalyst in green organic synthesis.",6.965,187,6.254,null,"¹⁷⁴Yb (31.83%), ¹⁷²Yb (21.83%), ¹⁷³Yb (16.13%)"],
    [71,"Lu","Lutetium",174.967,"lanthanide",3,6,"f","[Xe] 4f¹⁴ 5d¹ 6s²",1.27,"Solid","1652","3402","+3",[],"¹⁷⁷Lu is used in targeted radionuclide therapy.",9.84,187,5.426,null,"¹⁷⁵Lu (97.40%), ¹⁷⁶Lu (2.60%, 37.6 Gyr)"],
    [72,"Hf","Hafnium",178.49,"transition",4,6,"d","[Xe] 4f¹⁴ 5d² 6s²",1.30,"Solid","2233","4603","+4",[],"Chemically analogous to zirconium; used in nuclear control rods and high-k dielectrics.",13.31,175,6.825,null,"¹⁸⁰Hf (35.08%), ¹⁷⁸Hf (27.28%), ¹⁷⁷Hf (18.60%)"],
    [73,"Ta","Tantalum",180.95,"transition",5,6,"d","[Xe] 4f¹⁴ 5d³ 6s²",1.50,"Solid","3017","5458","+5",[],"Corrosion-resistant refractory metal used in chemical reaction vessels.",16.654,170,7.550,null,"¹⁸¹Ta (99.988%), ¹⁸⁰ᵐTa (0.012%)"],
    [74,"W","Tungsten",183.84,"transition",6,6,"d","[Xe] 4f¹⁴ 5d⁴ 6s²",2.36,"Solid","3422","5555","+2, +4, +5, +6",[],"Highest melting point of all pure metals; phosphotungstate reagents are used in colorimetry.",19.25,162,7.864,null,"¹⁸⁴W (30.64%), ¹⁸⁶W (28.43%), ¹⁸²W (26.50%)"],
    [75,"Re","Rhenium",186.21,"transition",7,6,"d","[Xe] 4f¹⁴ 5d⁵ 6s²",1.90,"Solid","3186","5596","+4, +6, +7",[],"Used in petroleum reforming catalysts and high-temperature superalloys.",21.02,151,7.834,null,"¹⁸⁷Re (62.60%, 41.2 Gyr), ¹⁸⁵Re (37.40%)"],
    [76,"Os","Osmium",190.23,"transition",8,6,"d","[Xe] 4f¹⁴ 5d⁶ 6s²",2.20,"Solid","3033","5012","+3, +4, +8",[],"Densest naturally occurring element; OsO₄ is a syn-dihydroxylation reagent.",22.59,144,8.438,null,"¹⁹²Os (40.78%), ¹⁹⁰Os (26.26%), ¹⁸⁹Os (16.15%)"],
    [77,"Ir","Iridium",192.22,"transition",9,6,"d","[Xe] 4f¹⁴ 5d⁷ 6s²",2.20,"Solid","2446","4428","+1, +3, +4",[],"Corrosion-resistant platinum-group metal used in OLEDs and hydrogenation catalysts.",22.56,141,8.967,null,"¹⁹³Ir (62.7%), ¹⁹¹Ir (37.3%)"],
    [78,"Pt","Platinum",195.08,"transition",10,6,"d","[Xe] 4f¹⁴ 5d⁹ 6s¹",2.28,"Solid","1768.3","3825","+2, +4",[],"Inert electrode material for electrochemistry and crucibles for ash fusion.",21.46,136,8.959,null,"¹⁹⁵Pt (33.83%), ¹⁹⁴Pt (32.97%), ¹⁹⁶Pt (25.24%)"],
    [79,"Au","Gold",196.97,"transition",11,6,"d","[Xe] 4f¹⁴ 5d¹⁰ 6s¹",2.54,"Solid","1064.18","2856","+1, +3",[],"Gold nanoparticles (AuNPs) are used in colorimetric biosensors for pesticide residues.",19.282,136,9.226,null,"¹⁹⁷Au (100%), ¹⁹⁸Au (2.69 d)"],
    [80,"Hg","Mercury",200.59,"transition",12,6,"d","[Xe] 4f¹⁴ 5d¹⁰ 6s²",2.00,"Liquid","-38.83","356.73","+1, +2",["heavy"],"Liquid metal at 25°C; bioaccumulates as methylmercury; quantified via Cold Vapor AAS.",13.5336,132,10.438,null,"²⁰²Hg (29.86%), ²⁰⁰Hg (23.10%), ¹⁹⁹Hg (16.87%)"],
    [81,"Tl","Thallium",204.38,"post-transition",13,6,"p","[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p¹",1.62,"Solid","304","1473","+1, +3",["heavy"],"Highly toxic heavy metal that mimics K⁺ in biological transport.",11.85,145,6.108,null,"²⁰⁵Tl (70.48%), ²⁰³Tl (29.52%)"],
    [82,"Pb","Lead",207.2,"post-transition",14,6,"p","[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²",2.33,"Solid","327.46","1749","+2, +4",["heavy"],"Priority neurotoxic heavy metal monitored in soils, drinking water, and crops via AAS.",11.342,146,7.417,null,"²⁰⁸Pb (52.4%), ²⁰⁶Pb (24.1%), ²⁰⁷Pb (22.1%)"],
    [83,"Bi","Bismuth",208.98,"post-transition",15,6,"p","[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p³",2.02,"Solid","271.5","1564","+3, +5",[],"Used in bismuth-film electrodes as a green alternative to mercury in stripping voltammetry.",9.807,148,7.286,6.3e26,"²⁰⁹Bi (100%, 1.9×10¹⁹ y)"],
    [84,"Po","Polonium",209,"post-transition",16,6,"p","[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁴",2.00,"Solid","254","962","+2, +4",[],"Rare radioactive chalcogen discovered by Marie and Pierre Curie.",9.32,140,8.417,3.94e9,"²⁰⁹Po (125 y), ²¹⁰Po (138.4 d)"],
    [85,"At","Astatine",210,"halogen",17,6,"p","[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁵",2.20,"Solid","302","337","-1, +1, +3, +5",[],"Rarest naturally occurring halogen; ²¹¹At is researched for targeted alpha therapy.",7.0,150,9.318,29160,"²¹⁰At (8.1 h), ²¹¹At (7.21 h)"],
    [86,"Rn","Radon",222,"noble",18,6,"p","[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁶",2.20,"Gas","-71","-61.7","0, +2",[],"Radioactive noble gas produced by uranium decay in soils and rocks.",0.00973,150,10.749,330350,"²²²Rn (3.823 d), ²²⁰Rn (55.6 s)"],
    [87,"Fr","Francium",223,"alkali",1,7,"s","[Rn] 7s¹",0.70,"Solid","27","677","+1",[],"Extremely radioactive alkali metal with a maximum half-life of 22 minutes (²²³Fr).",1.87,260,4.073,1320,"²²³Fr (22.00 min), ²²¹Fr (4.8 min)"],
    [88,"Ra","Radium",226,"alkaline",2,7,"s","[Rn] 7s²",0.90,"Solid","700","1737","+2",[],"Radioactive alkaline earth metal present in trace amounts in uranium-bearing phosphate rock.",5.5,221,5.278,5.05e10,"²²⁶Ra (1600 y), ²²⁸Ra (5.75 y)"],
    [89,"Ac","Actinium",227,"actinide",3,7,"f","[Rn] 6d¹ 7s²",1.10,"Solid","1050","3200","+3",[],"Prototype of the actinide series; ²²⁵Ac is utilized in targeted alpha-radiotherapy.",10.07,215,5.17,6.87e8,"²²⁷Ac (21.77 y), ²²⁵Ac (10.0 d)"],
    [90,"Th","Thorium",232.04,"actinide",3,7,"f","[Rn] 6d² 7s²",1.30,"Solid","1750","4788","+4",[],"Primordial radioactive actinide found in monazite sands.",11.72,206,6.307,4.43e17,"²³²Th (100%, 14.05 Gyr)"],
    [91,"Pa","Protactinium",231.04,"actinide",3,7,"f","[Rn] 5f² 6d¹ 7s²",1.50,"Solid","1568","4027","+4, +5",[],"Rare radioactive actinide intermediate in the uranium-235 decay chain.",15.37,200,5.89,1.03e12,"²³¹Pa (32,760 y)"],
    [92,"U","Uranium",238.03,"actinide",3,7,"f","[Rn] 5f³ 6d¹ 7s²",1.38,"Solid","1132.2","4131","+3, +4, +5, +6",["heavy"],"Naturally occurring actinide found in trace quantities in phosphate rock.",18.95,196,6.194,1.41e17,"²³⁸U (99.274%, 4.468 Gyr), ²³⁵U (0.720%)"],
    [93,"Np","Neptunium",237,"actinide",3,7,"f","[Rn] 5f⁴ 6d¹ 7s²",1.36,"Solid","644","3902","+3, +4, +5, +6",[],"First synthetic transuranium element discovered in 1940.",20.45,190,6.266,6.77e13,"²³⁷Np (2.144 Myr)"],
    [94,"Pu","Plutonium",244,"actinide",3,7,"f","[Rn] 5f⁶ 7s²",1.28,"Solid","639.4","3228","+3, +4, +5, +6",[],"Actinide metal used in nuclear reactors and radioisotope thermoelectric generators.",19.84,187,6.026,2.52e15,"²⁴⁴Pu (80.0 Myr), ²³⁹Pu (24,110 y)"],
    [95,"Am","Americium",243,"actinide",3,7,"f","[Rn] 5f⁷ 7s²",1.30,"Solid","1176","2607","+3, +4, +5, +6",[],"²⁴¹Am is used in neutron moisture gauges in soil physics.",13.69,180,5.974,2.32e11,"²⁴³Am (7,370 y), ²⁴¹Am (432.2 y)"],
    [96,"Cm","Curium",247,"actinide",3,7,"f","[Rn] 5f⁷ 6d¹ 7s²",1.30,"Solid","1340","3110","+3",[],"Synthetic actinide used in alpha-particle X-ray spectrometers.",13.51,169,5.992,4.92e14,"²⁴⁷Cm (15.6 Myr), ²⁴⁴Cm (18.1 y)"],
    [97,"Bk","Berkelium",247,"actinide",3,7,"f","[Rn] 5f⁹ 7s²",1.30,"Solid","986","2627","+3, +4",[],"Synthetic transplutonium actinide named after Berkeley, California.",14.79,168,6.198,4.35e10,"²⁴⁷Bk (1,380 y), ²⁴⁹Bk (330 d)"],
    [98,"Cf","Californium",251,"actinide",3,7,"f","[Rn] 5f¹⁰ 7s²",1.30,"Solid","900","1470","+3",[],"²⁵²Cf is a neutron emitter used in neutron activation analysis (NAA).",15.1,168,6.282,2.83e10,"²⁵¹Cf (898 y), ²⁵²Cf (2.645 y)"],
    [99,"Es","Einsteinium",252,"actinide",3,7,"f","[Rn] 5f¹¹ 7s²",1.30,"Solid","860","996","+3",[],"Synthetic actinide named in honor of Albert Einstein.",8.84,165,6.42,4.08e7,"²⁵²Es (471.7 d), ²⁵⁴Es (275.7 d)"],
    [100,"Fm","Fermium",257,"actinide",3,7,"f","[Rn] 5f¹² 7s²",1.30,"Solid","1527",null,"+3",[],"Heaviest element formed by neutron bombardment of lighter elements.",9.7,167,6.50,8.68e6,"²⁵⁷Fm (100.5 d)"],
    [101,"Md","Mendelevium",258,"actinide",3,7,"f","[Rn] 5f¹³ 7s²",1.30,"Solid","827",null,"+2, +3",[],"Named after Dmitri Mendeleev, father of the periodic table.",10.3,173,6.58,4.45e6,"²⁵⁸Md (51.5 d)"],
    [102,"No","Nobelium",259,"actinide",3,7,"f","[Rn] 5f¹⁴ 7s²",1.30,"Solid","827",null,"+2, +3",[],"Synthetic actinide exhibiting a stable +2 oxidation state in aqueous solution.",9.9,176,6.65,3480,"²⁵⁹No (58 min)"],
    [103,"Lr","Lawrencium",266,"actinide",3,7,"f","[Rn] 5f¹⁴ 7s² 7p¹",1.30,"Solid","1627",null,"+3",[],"Final member of the actinide series.",15.6,161,4.90,39600,"²⁶⁶Lr (11 h)"],
    [104,"Rf","Rutherfordium",267,"transition",4,7,"d","[Rn] 5f¹⁴ 6d² 7s²",null,"Solid",null,null,"+4",[],"First transactinide element; exhibits Group 4 chemistry similar to Hf.",23.2,157,6.0,4680,"²⁶⁷Rf (1.3 h)"],
    [105,"Db","Dubnium",268,"transition",5,7,"d","[Rn] 5f¹⁴ 6d³ 7s²",null,"Solid",null,null,"+5",[],"Superheavy Group 5 transition metal.",29.3,149,6.8,100800,"²⁶⁸Db (28 h)"],
    [106,"Sg","Seaborgium",269,"transition",6,7,"d","[Rn] 5f¹⁴ 6d⁴ 7s²",null,"Solid",null,null,"+6",[],"Named after Glenn T. Seaborg; forms volatile oxyhalides.",35.0,143,7.8,840,"²⁶⁹Sg (14 min)"],
    [107,"Bh","Bohrium",270,"transition",7,7,"d","[Rn] 5f¹⁴ 6d⁵ 7s²",null,"Solid",null,null,"+7",[],"Superheavy Group 7 element named after Niels Bohr.",37.1,141,7.7,61,"²⁷⁰Bh (61 s)"],
    [108,"Hs","Hassium",277,"transition",8,7,"d","[Rn] 5f¹⁴ 6d⁶ 7s²",null,"Solid",null,null,"+8",[],"Forms volatile tetroxide (HsO₄) analogous to osmium tetroxide.",40.7,134,7.6,16.5,"²⁷⁷Hs (16.5 s)"],
    [109,"Mt","Meitnerium",278,"transition",9,7,"d","[Rn] 5f¹⁴ 6d⁷ 7s²",null,"Solid",null,null,"+3, +6",[],"Named in honor of physicist Lise Meitner.",37.4,129,8.3,4.5,"²⁷⁸Mt (4.5 s)"],
    [110,"Ds","Darmstadtium",281,"transition",10,7,"d","[Rn] 5f¹⁴ 6d⁸ 7s²",null,"Solid",null,null,"0, +2, +4",[],"Synthetic superheavy Group 10 element.",34.8,128,9.6,12.7,"²⁸¹Ds (12.7 s)"],
    [111,"Rg","Roentgenium",282,"transition",11,7,"d","[Rn] 5f¹⁴ 6d⁹ 7s²",null,"Solid",null,null,"+3",[],"Named after Wilhelm Röntgen, discoverer of X-rays.",28.7,121,10.6,100,"²⁸²Rg (100 s)"],
    [112,"Cn","Copernicium",285,"transition",12,7,"d","[Rn] 5f¹⁴ 6d¹⁰ 7s²",null,"Gas",null,null,"0, +2",[],"Relativistic effects make copernicium volatile for a Group 12 element.",14.0,122,11.97,28,"²⁸⁵Cn (28 s)"],
    [113,"Nh","Nihonium",286,"post-transition",13,7,"p","[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p¹",null,"Solid",null,null,"+1",[],"First element discovered in Asia (RIKEN, Japan).",16.0,136,7.31,9.5,"²⁸⁶Nh (9.5 s)"],
    [114,"Fl","Flerovium",289,"post-transition",14,7,"p","[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p²",null,"Solid",null,null,"0, +2",[],"Superheavy Group 14 element near the predicted island of stability.",11.4,143,8.54,1.9,"²⁸⁹Fl (1.9 s)"],
    [115,"Mc","Moscovium",290,"post-transition",15,7,"p","[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p³",null,"Solid",null,null,"+1, +3",[],"Synthetic superheavy pnictogen.",13.5,162,5.58,0.65,"²⁹⁰Mc (0.65 s)"],
    [116,"Lv","Livermorium",293,"post-transition",16,7,"p","[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁴",null,"Solid",null,null,"+2, +4",[],"Synthetic superheavy chalcogen.",12.9,175,6.87,0.053,"²⁹³Lv (53 ms)"],
    [117,"Ts","Tennessine",294,"halogen",17,7,"p","[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁵",null,"Solid",null,null,"-1, +1, +3",[],"Second-heaviest known element, synthesized in 2010.",7.1,165,7.7,0.051,"²⁹⁴Ts (51 ms)"],
    [118,"Og","Oganesson",294,"noble",18,7,"p","[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁶",null,"Solid",null,null,"0, +2, +4",[],"Heaviest element on the periodic table (Z = 118), completing Period 7.",7.2,157,8.84,0.00069,"²⁹⁴Og (0.69 ms)"]
  ];

  const ELEMENTS = RAW_ELEMENTS.map(function(e) {
    return {
      z: e[0],
      symbol: e[1],
      name: e[2],
      mass: e[3],
      category: e[4],
      group: e[5],
      period: e[6],
      block: e[7],
      config: e[8],
      en: e[9],
      state: e[10],
      mp: e[11],
      bp: e[12],
      ox: e[13],
      tags: e[14],
      note: e[15],
      density: e[16],
      radius: e[17],
      ionization: e[18],
      halfLife: e[19],
      isotopes: e[20]
    };
  });

  const ELEMENT_BY_Z = {};
  const ELEMENT_BY_SYMBOL = {};
  ELEMENTS.forEach(function(el) {
    ELEMENT_BY_Z[el.z] = el;
    ELEMENT_BY_SYMBOL[el.symbol] = el;
  });

  function formatDensity(el) {
    if (el.density === null || el.density === undefined) return "Unknown";
    if (el.state === "Gas" && el.density < 0.05) {
      return (el.density * 1000).toFixed(3) + " g/L";
    }
    return el.density + " g/cm³";
  }

  function formatHalfLife(sec) {
    if (sec === null || sec === undefined) return "Stable";
    if (sec < 1) return (sec * 1000).toFixed(2) + " ms";
    if (sec < 60) return sec.toFixed(1) + " s";
    if (sec < 3600) return (sec / 60).toFixed(1) + " min";
    if (sec < 86400) return (sec / 3600).toFixed(1) + " h";
    const days = sec / 86400;
    if (days < 365.25) return days.toFixed(1) + " d";
    const yrs = days / 365.25;
    if (yrs < 1e6) return yrs.toLocaleString(undefined, { maximumFractionDigits: 1 }) + " y";
    if (yrs < 1e9) return (yrs / 1e6).toFixed(2) + " Myr";
    const gyrs = yrs / 1e9;
    if (gyrs < 1000) return gyrs.toFixed(2) + " Gyr";
    const expParts = gyrs.toExponential(2).split("e");
    return expParts[0] + " × 10" + toSuperscriptStr(String(parseInt(expParts[1], 10))) + " Gyr";
  }

  function getSortValue(el, key) {
    if (key === "z") return el.z;
    if (key === "mass") return el.mass;
    if (key === "en") return el.en;
    if (key === "radius") return el.radius;
    if (key === "ionization") return el.ionization;
    if (key === "halflife") return el.halfLife === null ? 1e35 : el.halfLife;
    return el.z;
  }

  function formatSortMetric(el, key) {
    if (key === "mass") return typeof el.mass === "number" ? el.mass.toFixed(2) : "[" + el.mass + "]";
    if (key === "en") return el.en !== null ? "EN " + el.en.toFixed(2) : "—";
    if (key === "radius") return el.radius !== null ? el.radius + " pm" : "—";
    if (key === "ionization") return el.ionization !== null ? el.ionization.toFixed(2) + " eV" : "—";
    if (key === "halflife") return formatHalfLife(el.halfLife);
    return "Z=" + el.z;
  }

  function getGridCoords(el) {
    if (ptPrefs.viewMode === "wide32") {
      if (el.z >= 57 && el.z <= 71) return { row: 6, col: 3 + (el.z - 57) };
      if (el.z >= 89 && el.z <= 103) return { row: 7, col: 3 + (el.z - 89) };
      if (el.group === 3 && el.period <= 5) return { row: el.period, col: 17 };
      if (el.group >= 4) return { row: el.period, col: el.group + 14 };
      return { row: el.period, col: el.group };
    }
    if (el.z >= 57 && el.z <= 71) return { row: 9, col: (el.z - 57) + 4 };
    if (el.z >= 89 && el.z <= 103) return { row: 10, col: (el.z - 89) + 4 };
    return { row: el.period, col: el.group };
  }

  function heatmapStyle(norm) {
    const clamped = Math.max(0, Math.min(1, norm));
    const hue = Math.round(145 - clamped * 145);
    const sat = ptState.darkMode ? "65%" : "82%";
    const light = ptState.darkMode ? (26 + clamped * 16).toFixed(0) + "%" : (90 - clamped * 28).toFixed(0) + "%";
    const bdLight = ptState.darkMode ? (42 + clamped * 16).toFixed(0) + "%" : (70 - clamped * 25).toFixed(0) + "%";
    return {
      cls: "",
      inlineBg: "hsl(" + hue + "," + sat + "," + light + ")",
      inlineBorder: "hsl(" + hue + "," + sat + "," + bdLight + ")",
      inlineText: ""
    };
  }

  function getTileStyle(el) {
    if (ptPrefs.customElementColors && ptPrefs.customElementColors[el.z]) {
      const hex = ptPrefs.customElementColors[el.z];
      return {
        cls: "",
        inlineBg: hex,
        inlineBorder: adjustHexColor(hex, ptState.darkMode ? 1.25 : 0.78),
        inlineText: contrastTextForHex(hex)
      };
    }
    if (ptState.colorMode === "category") {
      const pair = getCategoryColorPair(el.category, ptState.darkMode);
      if (pair.isCustom) {
        return { cls: "", inlineBg: pair.bg, inlineBorder: pair.border, inlineText: pair.text };
      }
      return { cls: CATEGORIES[el.category].cls, inlineBg: "", inlineBorder: "", inlineText: "" };
    }
    if (ptState.colorMode === "block") {
      const blockColors = ptState.darkMode
        ? { s: ["#7f1d1d", "#b91c1c"], p: ["#1e3a8a", "#2563eb"], d: ["#713f12", "#ca8a04"], f: ["#14532d", "#16a34a"] }
        : { s: ["#fee2e2", "#fca5a5"], p: ["#dbeafe", "#93c5fd"], d: ["#fef9c3", "#fde047"], f: ["#dcfce7", "#86efac"] };
      const c = blockColors[el.block];
      return { cls: "", inlineBg: c[0], inlineBorder: c[1], inlineText: "" };
    }
    if (ptState.colorMode === "state") {
      const stColors = ptState.darkMode
        ? { Solid: ["#1e293b", "#475569"], Liquid: ["#0c4a6e", "#0284c7"], Gas: ["#4c1d95", "#7c3aed"] }
        : { Solid: ["#e2e8f0", "#94a3b8"], Liquid: ["#bae6fd", "#38bdf8"], Gas: ["#ede9fe", "#a78bfa"] };
      const c = stColors[el.state] || stColors.Solid;
      return { cls: "", inlineBg: c[0], inlineBorder: c[1], inlineText: "" };
    }
    if (ptState.colorMode === "mass") {
      return heatmapStyle((el.mass - 1) / 293);
    }
    if (ptState.colorMode === "electronegativity") {
      if (el.en === null) {
        return { cls: "", inlineBg: ptState.darkMode ? "#1e293b" : "#e2e8f0", inlineBorder: ptState.darkMode ? "#334155" : "#cbd5e1", inlineText: "" };
      }
      return heatmapStyle((el.en - 0.7) / (3.98 - 0.7));
    }
    if (ptState.colorMode === "radius") {
      if (el.radius === null) {
        return { cls: "", inlineBg: ptState.darkMode ? "#1e293b" : "#e2e8f0", inlineBorder: ptState.darkMode ? "#334155" : "#cbd5e1", inlineText: "" };
      }
      return heatmapStyle((el.radius - 28) / (260 - 28));
    }
    if (ptState.colorMode === "ionization") {
      if (el.ionization === null) {
        return { cls: "", inlineBg: ptState.darkMode ? "#1e293b" : "#e2e8f0", inlineBorder: ptState.darkMode ? "#334155" : "#cbd5e1", inlineText: "" };
      }
      return heatmapStyle((el.ionization - 3.89) / (24.59 - 3.89));
    }
    if (ptState.colorMode === "halflife") {
      if (el.halfLife === null) {
        return { cls: "", inlineBg: ptState.darkMode ? "#14532d" : "#dcfce7", inlineBorder: ptState.darkMode ? "#16a34a" : "#86efac", inlineText: "" };
      }
      const logNorm = Math.max(0, Math.min(1, (Math.log10(Math.max(1e-4, el.halfLife)) + 4) / 22));
      return heatmapStyle(1 - logNorm);
    }
    return { cls: CATEGORIES[el.category].cls, inlineBg: "", inlineBorder: "", inlineText: "" };
  }

  function renderLegend() {
    const legendEl = document.getElementById("legendContainer");
    if (!legendEl) return;
    if (ptState.colorMode === "category") {
      legendEl.innerHTML = Object.keys(CATEGORIES).map(function(key) {
        const info = CATEGORIES[key];
        const pair = getCategoryColorPair(key, ptState.darkMode);
        const isAct = ptState.activeFilter === "cat:" + key ? " active" : "";
        const swStyle = pair.isCustom ? ' style="background:' + pair.bg + ";border-color:" + pair.border + ';"' : "";
        const swCls = pair.isCustom ? "legend-swatch" : ("legend-swatch " + info.cls);
        return '<div class="legend-item' + isAct + '" data-legend-cat="' + key + '"><span class="' + swCls + '"' + swStyle + "></span><span>" + info.label + "</span></div>";
      }).join("");
      legendEl.querySelectorAll("[data-legend-cat]").forEach(function(item) {
        item.addEventListener("click", function() {
          const cat = item.dataset.legendCat;
          ptState.activeFilter = ptState.activeFilter === "cat:" + cat ? "all" : "cat:" + cat;
          updatePillUI();
          renderGrid();
        });
      });
    } else if (ptState.colorMode === "block") {
      const items = [
        ["s-block", ptState.darkMode ? "#7f1d1d" : "#fee2e2"],
        ["p-block", ptState.darkMode ? "#1e3a8a" : "#dbeafe"],
        ["d-block", ptState.darkMode ? "#713f12" : "#fef9c3"],
        ["f-block", ptState.darkMode ? "#14532d" : "#dcfce7"]
      ];
      legendEl.innerHTML = items.map(function(it) {
        return '<div class="legend-item"><span class="legend-swatch" style="background:' + it[1] + '"></span><span>' + it[0] + "</span></div>";
      }).join("");
    } else if (ptState.colorMode === "state") {
      const items = [
        ["Solid at 25°C", ptState.darkMode ? "#1e293b" : "#e2e8f0"],
        ["Liquid at 25°C", ptState.darkMode ? "#0c4a6e" : "#bae6fd"],
        ["Gas at 25°C", ptState.darkMode ? "#4c1d95" : "#ede9fe"]
      ];
      legendEl.innerHTML = items.map(function(it) {
        return '<div class="legend-item"><span class="legend-swatch" style="background:' + it[1] + '"></span><span>' + it[0] + "</span></div>";
      }).join("");
    } else if (ptState.colorMode === "halflife") {
      legendEl.innerHTML =
        '<div class="legend-item"><span class="legend-swatch" style="background:' + (ptState.darkMode ? "#14532d" : "#dcfce7") + '"></span><span>Stable Isotope</span></div>' +
        '<div class="legend-item"><span class="legend-swatch" style="background:hsl(72,75%,' + (ptState.darkMode ? "34%" : "75%") + ')"></span><span>Long-Lived Radioactive</span></div>' +
        '<div class="legend-item"><span class="legend-swatch" style="background:hsl(0,75%,' + (ptState.darkMode ? "40%" : "62%") + ')"></span><span>Short-Lived (&lt; 1 min)</span></div>';
    } else {
      legendEl.innerHTML =
        '<div class="legend-item"><span class="legend-swatch" style="background:hsl(145,75%,' + (ptState.darkMode ? "28%" : "88%") + ')"></span><span>Low</span></div>' +
        '<div class="legend-item"><span class="legend-swatch" style="background:hsl(72,75%,' + (ptState.darkMode ? "34%" : "75%") + ')"></span><span>Medium</span></div>' +
        '<div class="legend-item"><span class="legend-swatch" style="background:hsl(0,75%,' + (ptState.darkMode ? "40%" : "62%") + ')"></span><span>High</span></div>';
    }
  }

  function matchesFilter(el) {
    const q = ptState.searchQuery.trim().toLowerCase();
    if (q) {
      const matchZ = String(el.z) === q;
      const matchSym = el.symbol.toLowerCase().indexOf(q) !== -1;
      const matchName = el.name.toLowerCase().indexOf(q) !== -1;
      if (!matchZ && !matchSym && !matchName) return false;
    }
    if (ptState.activeFilter === "all") return true;
    if (ptState.activeFilter.indexOf("cat:") === 0) return el.category === ptState.activeFilter.split(":")[1];
    return el.tags.indexOf(ptState.activeFilter) !== -1;
  }

  function getSortedElements() {
    const list = ELEMENTS.slice();
    if (ptState.sortBy === "z" && ptState.sortAsc) return list;
    const dir = ptState.sortAsc ? 1 : -1;
    list.sort(function(a, b) {
      const va = getSortValue(a, ptState.sortBy);
      const vb = getSortValue(b, ptState.sortBy);
      const aNull = va === null || va === undefined || Number.isNaN(va);
      const bNull = vb === null || vb === undefined || Number.isNaN(vb);
      if (aNull && bNull) return (a.z - b.z) * dir;
      if (aNull) return 1;
      if (bNull) return -1;
      if (va === vb) return (a.z - b.z) * dir;
      return (va - vb) * dir;
    });
    return list;
  }

  function getTileBottomMetric(el) {
    const mode = ptPrefs.bottomField === "auto" ? ptState.colorMode : ptPrefs.bottomField;
    if (mode === "electronegativity" || mode === "en") return el.en !== null ? el.en.toFixed(2) : "—";
    if (mode === "radius") return el.radius !== null ? el.radius + " pm" : "—";
    if (mode === "ionization") return el.ionization !== null ? el.ionization.toFixed(1) + " eV" : "—";
    if (mode === "halflife") return formatHalfLife(el.halfLife);
    if (mode === "state") return el.state;
    if (mode === "block") return el.block + "-block";
    if (mode === "ox") return el.ox ? el.ox.split(",")[0].trim() : "—";
    return typeof el.mass === "number" ? el.mass : "(" + el.mass + ")";
  }

  function renderGrid() {
    const gridEl = document.getElementById("periodicGrid");
    if (!gridEl) return;
    const isCardView = ptPrefs.viewMode === "cards";
    const isStandard = !isCardView && ptState.sortBy === "z" && ptState.sortAsc;
    const isWide32 = ptPrefs.viewMode === "wide32" && isStandard;
    gridEl.classList.toggle("sorted-grid", !isStandard);

    const hintEl = document.querySelector(".pt-mobile-hint");
    if (hintEl) hintEl.style.display = isStandard ? "" : "none";
  
    const htmlParts = [];
    if (isStandard && !isWide32) {
      htmlParts.push('<div class="series-placeholder" style="grid-row:6;grid-column:3;"><span>57–71</span><span>La–Lu</span></div>');
      htmlParts.push('<div class="series-placeholder" style="grid-row:7;grid-column:3;"><span>89–103</span><span>Ac–Lr</span></div>');
      htmlParts.push('<div class="f-block-spacer" style="grid-row:8;"></div>');
      htmlParts.push('<div class="f-block-label" style="grid-row:9;">Lanthanides</div>');
      htmlParts.push('<div class="f-block-label" style="grid-row:10;">Actinides</div>');
    }

    const ordered = getSortedElements();
    for (let i = 0; i < ordered.length; i++) {
      const el = ordered[i];
      const styleInfo = getTileStyle(el);
      const active = matchesFilter(el);

      let posStyle = "";
      if (isStandard) {
        const coords = getGridCoords(el);
        posStyle = "grid-row:" + coords.row + ";grid-column:" + coords.col + ";";
      }
      if (styleInfo.inlineBg) {
        posStyle += "background-color:" + styleInfo.inlineBg + ";border-color:" + styleInfo.inlineBorder + ";";
      }
      if (styleInfo.inlineText) {
        posStyle += "color:" + styleInfo.inlineText + ";";
      }

      const subMetric = getTileBottomMetric(el);
      const sortedBadgeHtml = !isStandard && (ptState.sortBy !== "z" || !ptState.sortAsc)
        ? '<div class="el-metric-badge">' + formatSortMetric(el, ptState.sortBy) + "</div>"
        : "";
      const blockHtml = ptPrefs.showBlock ? "<span>" + el.block + "</span>" : "";

      const clsList = ["el-tile"];
      if (styleInfo.cls) clsList.push(styleInfo.cls);
      if (el.z === ptState.selectedZ) clsList.push("selected");
      if (!active) clsList.push("dimmed");

      htmlParts.push(
        '<div class="' + clsList.join(" ") + '" data-z="' + el.z + '" style="' + posStyle + '" role="gridcell" tabindex="0">' +
          '<div class="el-top"><span class="el-top-z">' + el.z + "</span>" + blockHtml + "</div>" +
          '<div class="el-symbol">' + el.symbol + "</div>" +
          '<div class="el-name">' + el.name + "</div>" +
          '<div class="el-mass">' + subMetric + "</div>" +
          sortedBadgeHtml +
        "</div>"
      );
    }
    gridEl.innerHTML = htmlParts.join("");
    const dymEl = document.getElementById("ptDymBanner");
    if (dymEl) {
      const q = ptState.searchQuery.trim();
      const anyVisible = q ? ordered.some(matchesFilter) : true;
      if (q && !anyVisible) {
        const suggestions = getFuzzyWordMatches(q, ELEMENTS.map(function(e) { return { text: e.name, el: e }; }), 3);
        if (suggestions.length) {
          dymEl.innerHTML = "<span>No elements matched. Did you mean:</span>" +
            suggestions.map(function(s) {
              return '<button type="button" class="search-dym-chip" data-pt-dym="' + s.item.el.symbol + '">' + escapeHtml(s.item.el.name + " (" + s.item.el.symbol + ")") + "</button>";
            }).join("");
          dymEl.classList.add("visible");
          dymEl.querySelectorAll("[data-pt-dym]").forEach(function(btn) {
            btn.addEventListener("click", function() {
              const ptIn = document.getElementById("searchInput");
              const clr = document.getElementById("ptSearchClearBtn");
              ptState.searchQuery = btn.dataset.ptDym;
              if (ptIn) ptIn.value = btn.dataset.ptDym;
              if (clr) clr.style.display = "inline-block";
              renderGrid();
            });
          });
        } else {
          dymEl.classList.remove("visible");
        }
      } else {
        dymEl.classList.remove("visible");
      }
    }
  }

  function updateInspector(el) {
    if (!el) return;
    function setText(id, val) {
      const node = document.getElementById(id);
      if (node) node.textContent = val;
    }
    const box = document.getElementById("inspBox");
    if (box) box.className = "inspector-symbol-box " + CATEGORIES[el.category].cls;
    setText("inspZ", el.z);
    setText("inspSym", el.symbol);
    setText("inspName", el.name);
    setText("inspCat", CATEGORIES[el.category].label);
    setText("inspMass", typeof el.mass === "number" ? el.mass + " g/mol" : "[" + el.mass + "] g/mol");
    setText("inspLoc", "G" + el.group + " • P" + el.period + " • " + el.block + "-block");
    setText("inspState", el.state);
    setText("inspEN", el.en !== null ? el.en + " (Pauling)" : "N/A");
    setText("inspMP", el.mp !== null ? el.mp + " °C" : "Unknown");
    setText("inspBP", el.bp !== null ? el.bp + " °C" : "Unknown");
    setText("inspDensity", formatDensity(el));
    setText("inspRadius", el.radius !== null ? el.radius + " pm" : "Unknown");
    setText("inspIE", el.ionization !== null ? el.ionization + " eV" : "Unknown");
    setText("inspHalfLife", formatHalfLife(el.halfLife));
    setText("inspConfig", el.config);
    setText("inspOx", el.ox);
    setText("inspIsotopes", el.isotopes);
    setText("inspNote", el.note);

    const tagsEl = document.getElementById("inspTags");
    if (!tagsEl) return;
    tagsEl.innerHTML = "";
    const tagLabels = {
      macro: ["Plant Macronutrient", false],
      micro: ["Plant Micronutrient", false],
      heavy: ["Heavy Metal / Pollutant", true]
    };
    el.tags.forEach(function(t) {
      if (tagLabels[t]) {
        const span = document.createElement("span");
        span.className = "agri-tag" + (tagLabels[t][1] ? " hazard" : "");
        span.textContent = tagLabels[t][0];
        tagsEl.appendChild(span);
      }
    });
  }

  function updatePillUI() {
    document.querySelectorAll("#filterPills .pill-btn").forEach(function(btn) {
      btn.classList.toggle("active", btn.dataset.filter === ptState.activeFilter);
    });
    document.querySelectorAll("#legendContainer [data-legend-cat]").forEach(function(item) {
      item.classList.toggle("active", ptState.activeFilter === "cat:" + item.dataset.legendCat);
    });
  }

  function parseFormulaCounts(rawFormula) {
    const cleaned = rawFormula.replace(/\s+/g, "");
    if (!cleaned) return null;
    // Treat '.' as hydrate separator only before H2O/D2O/NH3 or after ')'/']', preserving decimal subscripts like Fe0.95O
    const normalizedHydrate = cleaned
      .replace(/\.(?=\d*(?:H2O|D2O|NH3)\b)/gi, "·")
      .replace(/([)\]])\./g, "$1·");
    const parts = normalizedHydrate.split(/[·•*]/);
    const totalCounts = {};
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part) return null;
      const multMatch = part.match(/^(\d+(?:\.\d+)?)(.*)$/);
      let multiplier = 1;
      let subFormula = part;
      if (multMatch && multMatch[2].length > 0) {
        multiplier = parseFloat(multMatch[1]);
        subFormula = multMatch[2];
      }
      const subCounts = parseSubCounts(subFormula);
      if (!subCounts) return null;
      Object.keys(subCounts).forEach(function(sym) {
        totalCounts[sym] = (totalCounts[sym] || 0) + subCounts[sym] * multiplier;
      });
    }
    return totalCounts;
  }

  function parseSubCounts(str) {
    const norm = str.replace(/\[/g, "(").replace(/\]/g, ")");
    const stack = [{}];
    let i = 0;
    while (i < norm.length) {
      const ch = norm[i];
      if (ch === "(") {
        stack.push({});
        i++;
      } else if (ch === ")") {
        if (stack.length < 2) return null;
        i++;
        let numStr = "";
        while (i < norm.length && /[\d.]/.test(norm[i])) numStr += norm[i++];
        const mult = numStr ? parseFloat(numStr) : 1;
        const popped = stack.pop();
        const top = stack[stack.length - 1];
        Object.keys(popped).forEach(function(sym) {
          top[sym] = (top[sym] || 0) + popped[sym] * mult;
        });
      } else if (/[A-Z]/.test(ch)) {
        let sym = ch;
        i++;
        while (i < norm.length && /[a-z]/.test(norm[i])) sym += norm[i++];
        if (!ELEMENT_BY_SYMBOL[sym]) return null;
        let numStr = "";
        while (i < norm.length && /[\d.]/.test(norm[i])) numStr += norm[i++];
        const count = numStr ? parseFloat(numStr) : 1;
        const top = stack[stack.length - 1];
        top[sym] = (top[sym] || 0) + count;
      } else {
        return null;
      }
    }
    return stack.length === 1 ? stack[0] : null;
  }

  function calculateMolarMass(rawFormula) {
    const counts = parseFormulaCounts(rawFormula);
    if (!counts) return { ok: false, msg: "Invalid formula" };
    let mass = 0;
    Object.keys(counts).forEach(function(sym) {
      mass += ELEMENT_BY_SYMBOL[sym].mass * counts[sym];
    });
    return { ok: true, mass: mass };
  }

  function updateMolarCalculator() {
    const formulaInput = document.getElementById("formulaInput");
    const molarOutput = document.getElementById("molarOutput");
    if (!formulaInput || !molarOutput) return;
    if (!formulaInput.value.trim()) {
      molarOutput.classList.remove("error");
      molarOutput.textContent = "— g/mol";
      return;
    }
    const res = calculateMolarMass(formulaInput.value);
    if (res.ok) {
      molarOutput.classList.remove("error");
      molarOutput.textContent = res.mass.toFixed(3) + " g/mol";
    } else {
      molarOutput.classList.add("error");
      molarOutput.textContent = res.msg;
    }
  }

  function setupPeriodicTableEvents() {
    const gridEl = document.getElementById("periodicGrid");
    const inspectorPanel = document.getElementById("inspectorPanel");
    const formulaInput = document.getElementById("formulaInput");
    if (inspectorPanel && typeof MutationObserver !== "undefined") {
      new MutationObserver(function() {
        document.body.classList.toggle("pt-inspector-open", inspectorPanel.classList.contains("open"));
      }).observe(inspectorPanel, { attributes: true, attributeFilter: ["class"] });
    }

    const ptBackdrop = document.getElementById("ptInspectorBackdrop");
    if (inspectorPanel && ptBackdrop && typeof MutationObserver !== "undefined") {
      new MutationObserver(function() {
        ptBackdrop.classList.toggle("open", inspectorPanel.classList.contains("open"));
      }).observe(inspectorPanel, { attributes: true, attributeFilter: ["class"] });
    }

    function selectPeriodicElement(el, shouldOpen, focusTile) {
      if (!el) return;
      ptState.selectedZ = el.z;
      updateInspector(el);
      renderGrid();
      if (shouldOpen && inspectorPanel) inspectorPanel.classList.add("open");
      const tile = gridEl.querySelector('.el-tile[data-z="' + el.z + '"]');
      if (tile) {
        if (focusTile) tile.focus({ preventScroll: true });
        tile.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    }

    function stepPeriodic2D(dirKey) {
      const allTiles = Array.from(gridEl.querySelectorAll(".el-tile"));
      const activeTiles = allTiles.filter(function(t) { return !t.classList.contains("dimmed"); });
      const pool = activeTiles.length ? activeTiles : allTiles;
      if (!pool.length) return;

      const curTile = ptState.selectedZ
        ? gridEl.querySelector('.el-tile[data-z="' + ptState.selectedZ + '"]')
        : null;

      if (!curTile) {
        const firstZ = parseInt(pool[0].dataset.z, 10);
        selectPeriodicElement(ELEMENT_BY_Z[firstZ], window.innerWidth > 1080, true);
        return;
      }

      const curRect = curTile.getBoundingClientRect();
      const cx = curRect.left + curRect.width / 2;
      const cy = curRect.top + curRect.height / 2;
      const rowTol = Math.max(16, curRect.height * 0.6);

      const coords = pool.map(function(t) {
        const r = t.getBoundingClientRect();
        return { z: parseInt(t.dataset.z, 10), x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });

      let target = null;
      if (dirKey === "ArrowRight") {
        const sameRow = coords.filter(function(c) { return c.x > cx + 8 && Math.abs(c.y - cy) < rowTol; })
          .sort(function(a, b) { return a.x - b.x; });
        if (sameRow.length) target = sameRow[0];
        else {
          const nextRows = coords.filter(function(c) { return c.y > cy + rowTol; })
            .sort(function(a, b) { return Math.abs(a.y - b.y) < rowTol ? a.x - b.x : a.y - b.y; });
          target = nextRows[0] || coords[0];
        }
      } else if (dirKey === "ArrowLeft") {
        const sameRow = coords.filter(function(c) { return c.x < cx - 8 && Math.abs(c.y - cy) < rowTol; })
          .sort(function(a, b) { return b.x - a.x; });
        if (sameRow.length) target = sameRow[0];
        else {
          const prevRows = coords.filter(function(c) { return c.y < cy - rowTol; })
            .sort(function(a, b) { return Math.abs(a.y - b.y) < rowTol ? b.x - a.x : b.y - a.y; });
          target = prevRows[0] || coords[coords.length - 1];
        }
      } else if (dirKey === "ArrowDown") {
        const below = coords.filter(function(c) { return c.y > cy + 8; });
        if (below.length) {
          const minY = Math.min.apply(null, below.map(function(c) { return c.y; }));
          const nextRow = below.filter(function(c) { return Math.abs(c.y - minY) < rowTol; });
          nextRow.sort(function(a, b) { return Math.abs(a.x - cx) - Math.abs(b.x - cx); });
          target = nextRow[0];
        }
      } else if (dirKey === "ArrowUp") {
        const above = coords.filter(function(c) { return c.y < cy - 8; });
        if (above.length) {
          const maxY = Math.max.apply(null, above.map(function(c) { return c.y; }));
          const prevRow = above.filter(function(c) { return Math.abs(c.y - maxY) < rowTol; });
          prevRow.sort(function(a, b) { return Math.abs(a.x - cx) - Math.abs(b.x - cx); });
          target = prevRow[0];
        }
      }

      if (target) {
        const keepOpen = window.innerWidth > 1080 || (inspectorPanel && inspectorPanel.classList.contains("open"));
        selectPeriodicElement(ELEMENT_BY_Z[target.z], keepOpen, true);
      }
    }
    ptState._step2D = stepPeriodic2D;

    gridEl.addEventListener("click", function(e) {
      const tile = e.target.closest(".el-tile");
      if (!tile) return;
      const el = ELEMENT_BY_Z[parseInt(tile.dataset.z, 10)];
      if (!el) return;
      if (ptPrefs.paintMode) {
        if (ptPrefs.paintEraser) {
          delete ptPrefs.customElementColors[el.z];
        } else {
          ptPrefs.customElementColors[el.z] = ptPrefs.paintColor || "#fde047";
        }
        savePtPrefs();
        renderGrid();
        return;
      }
      ptState.selectedZ = el.z;
      updateInspector(el);
      renderGrid();
      if (inspectorPanel) inspectorPanel.classList.add("open");
      if (ptState.builderMode && formulaInput) {
        const cur = formulaInput.value.trim();
        const sameEnd = new RegExp("(" + el.symbol + ")(\\d*)$");
        const m = cur.match(sameEnd);
        if (m) {
          const cnt = m[2] ? parseInt(m[2], 10) + 1 : 2;
          formulaInput.value = cur.replace(sameEnd, el.symbol + cnt);
        } else {
          formulaInput.value = cur + el.symbol;
        }
        updateMolarCalculator();
      }
    });
    gridEl.addEventListener("keydown", function(e) {
      if (e.key === "Enter" || e.key === " ") {
        const tile = e.target.closest(".el-tile");
        if (tile) {
          e.preventDefault();
          tile.click();
        }
      }
    });

    document.getElementById("filterPills").addEventListener("click", function(e) {
      const btn = e.target.closest(".pill-btn");
      if (!btn) return;
      ptState.activeFilter = btn.dataset.filter;
      updatePillUI();
      renderGrid();
    });

    const ptSearchInput = document.getElementById("searchInput");
    const ptSearchClearBtn = document.getElementById("ptSearchClearBtn");
    ptSearchInput.addEventListener("input", function(e) {
      ptState.searchQuery = e.target.value;
      if (ptSearchClearBtn) ptSearchClearBtn.style.display = e.target.value ? "inline-block" : "none";
      renderGrid();
    });

    ptSearchInput.addEventListener("keydown", function(e) {
      if (e.key === "Escape" && e.target.value) {
        e.target.value = "";
        ptState.searchQuery = "";
        if (ptSearchClearBtn) ptSearchClearBtn.style.display = "none";
        renderGrid();
      }
    });

    if (ptSearchClearBtn) {
      ptSearchClearBtn.addEventListener("click", function() {
        ptSearchInput.value = "";
        ptState.searchQuery = "";
        ptSearchClearBtn.style.display = "none";
        renderGrid();
        ptSearchInput.focus();
      });
    }

    document.getElementById("searchInput").addEventListener("input", function(e) {
      ptState.searchQuery = e.target.value;
      renderGrid();
    });
    
    document.addEventListener("keydown", function(e) {
      if (e.key === "Escape" && inspectorPanel.classList.contains("open")) {
        inspectorPanel.classList.remove("open");
        ptState.selectedZ = null;
        renderGrid();
      }
    });

    document.getElementById("sortBySelect").addEventListener("change", function(e) {
      ptState.sortBy = e.target.value;
      renderGrid();
    });

    const sortDirBtn = document.getElementById("sortDirBtn");
    sortDirBtn.addEventListener("click", function() {
      ptState.sortAsc = !ptState.sortAsc;
      sortDirBtn.innerHTML = ptState.sortAsc ? UI_ICONS.arrowUp : UI_ICONS.arrowDown;
      renderGrid();
    });

    document.getElementById("colorModeSelect").addEventListener("change", function(e) {
      ptState.colorMode = e.target.value;
      renderLegend();
      renderGrid();
    });

    const toggleCalcDrawerBtn = document.getElementById("toggleCalcDrawerBtn");
    const molarBar = document.getElementById("molarBar");
    toggleCalcDrawerBtn.addEventListener("click", function() {
      const collapsed = molarBar.classList.toggle("collapsed");
      toggleCalcDrawerBtn.classList.toggle("open", !collapsed);
      toggleCalcDrawerBtn.setAttribute("aria-expanded", String(!collapsed));
    });

    formulaInput.addEventListener("input", updateMolarCalculator);

    const builderToggle = document.getElementById("builderToggle");
    builderToggle.addEventListener("click", function() {
      ptState.builderMode = !ptState.builderMode;
      builderToggle.classList.toggle("active", ptState.builderMode);
      document.getElementById("builderStatus").textContent = ptState.builderMode ? "ON" : "OFF";
    });

    document.getElementById("clearFormulaBtn").addEventListener("click", function() {
      formulaInput.value = "";
      updateMolarCalculator();
      formulaInput.focus();
    });

    document.getElementById("copyMassBtn").addEventListener("click", function() {
      const text = document.getElementById("molarOutput").textContent;
      const btn = document.getElementById("copyMassBtn");
      copyTextModern(text, function() {
        btn.textContent = "Copied!";
        setTimeout(function() { btn.textContent = "Copy"; }, 1200);
      });
    });

    onEl("inspPrevBtn", "click", function() {
      const curZ = ptState.selectedZ || 1;
      const prevZ = curZ > 1 ? curZ - 1 : 118;
      selectPeriodicElement(ELEMENT_BY_Z[prevZ], true, false);
    });

    onEl("inspNextBtn", "click", function() {
      const curZ = ptState.selectedZ || 1;
      const nextZ = curZ < 118 ? curZ + 1 : 1;
      selectPeriodicElement(ELEMENT_BY_Z[nextZ], true, false);
    });

    if (ptBackdrop) {
      ptBackdrop.addEventListener("click", function() {
        inspectorPanel.classList.remove("open");
        ptState.selectedZ = null;
        renderGrid();
      });
    }

    document.getElementById("closeInspectorBtn").addEventListener("click", function() {
      inspectorPanel.classList.remove("open");
      ptState.selectedZ = null;
      renderGrid();
    });
    const ptGridWrap = document.querySelector(".pt-grid-wrapper");
    if (ptGridWrap) {
      ptGridWrap.addEventListener("click", function(e) {
        if (window.innerWidth <= 1080 && inspectorPanel.classList.contains("open") && !e.target.closest(".el-tile")) {
          inspectorPanel.classList.remove("open");
          ptState.selectedZ = null;
          renderGrid();
        }
      });
    }
    onEl("ptLayoutToggleBtn", "click", function() {
      const toCards = ptPrefs.viewMode !== "cards";
      ptPrefs.viewMode = toCards ? "cards" : "standard";
      const btn = document.getElementById("ptLayoutToggleBtn");
      const lbl = document.getElementById("ptLayoutLabel");
      if (btn) {
        btn.classList.toggle("open", toCards);
        const ic = btn.querySelector("span:first-child");
        if (ic) ic.innerHTML = toCards ? UI_ICONS.cards : UI_ICONS.table;
      }
      if (lbl) lbl.textContent = toCards ? "Cards" : "Table";
      document.querySelectorAll("#ptViewPills [data-pt-view]").forEach(function(b) {
        b.classList.toggle("active", b.dataset.ptView === ptPrefs.viewMode);
      });
      savePtPrefs();
      applyPtPrefsToDom();
      renderGrid();
    });
  }
  
  function setupPtCustomizer() {
    const fab = document.getElementById("ptCustomizeFab");
    const drawer = document.getElementById("ptCustomizeDrawer");
    const closeBtn = document.getElementById("ptCustomizeCloseBtn");
    const zoomSlider = document.getElementById("ptZoomSlider");
    const zoomValLbl = document.getElementById("ptZoomValLabel");
    const zoomResetBtn = document.getElementById("ptZoomResetBtn");
    const catGrid = document.getElementById("ptCatColorGrid");
    const paintModeBtn = document.getElementById("ptPaintModeBtn");
    const paintColorIn = document.getElementById("ptPaintColorInput");
    const paintEraserBtn = document.getElementById("ptPaintEraserBtn");

    function syncCustomizerUi() {
      document.querySelectorAll("#ptViewPills [data-pt-view]").forEach(function(b) {
        b.classList.toggle("active", b.dataset.ptView === ptPrefs.viewMode);
      });
      document.querySelectorAll("#ptPalettePills [data-pt-palette]").forEach(function(b) {
        b.classList.toggle("active", b.dataset.ptPalette === ptPrefs.palette);
      });
      const zoomPct = Math.round((ptPrefs.zoom || 1) * 100);
      if (zoomSlider) zoomSlider.value = String(zoomPct);
      if (zoomValLbl) zoomValLbl.textContent = zoomPct + "%";
      if (zoomResetBtn) zoomResetBtn.disabled = zoomPct === 100;

      const tz = document.getElementById("ptToggleZ"); if (tz) tz.checked = ptPrefs.showZ;
      const tn = document.getElementById("ptToggleName"); if (tn) tn.checked = ptPrefs.showName;
      const tm = document.getElementById("ptToggleMass"); if (tm) tm.checked = ptPrefs.showMass;
      const tb = document.getElementById("ptToggleBlock"); if (tb) tb.checked = ptPrefs.showBlock;
      const bf = document.getElementById("ptBottomFieldSelect"); if (bf) bf.value = ptPrefs.bottomField || "auto";
      if (paintColorIn) paintColorIn.value = ptPrefs.paintColor || "#fde047";

      const colorHint = document.getElementById("ptColorModeHint");
      if (colorHint) colorHint.classList.toggle("visible", ptState.colorMode !== "category");

      const layBtn = document.getElementById("ptLayoutToggleBtn");
      const layLbl = document.getElementById("ptLayoutLabel");
      if (layBtn) layBtn.classList.toggle("open", ptPrefs.viewMode === "cards");
      if (layLbl) layLbl.textContent = ptPrefs.viewMode === "cards" ? "Cards" : "Table";
      if (paintModeBtn) {
        paintModeBtn.innerHTML = UI_ICONS.brush + " " + (ptPrefs.paintMode ? "Painting Active (Click to Stop)" : "Paint Individual Tiles");
        paintModeBtn.style.background = ptPrefs.paintMode ? "var(--brand-green)" : "";
        paintModeBtn.style.borderColor = ptPrefs.paintMode ? "var(--brand-green)" : "";
        paintModeBtn.style.color = ptPrefs.paintMode ? "#ffffff" : "";
      }
      if (paintEraserBtn) {
        paintEraserBtn.style.background = ptPrefs.paintEraser ? "var(--brand-maroon)" : "";
        paintEraserBtn.style.borderColor = ptPrefs.paintEraser ? "var(--brand-maroon)" : "";
        paintEraserBtn.style.color = ptPrefs.paintEraser ? "#ffffff" : "";
      }
    }

    function renderCategoryPickers() {
      if (!catGrid) return;
      catGrid.innerHTML = Object.keys(CATEGORIES).map(function(key) {
        const pair = getCategoryColorPair(key, ptState.darkMode);
        return '<label class="pt-cat-item">' +
          '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + CATEGORIES[key].label.replace(" Metal", "") + "</span>" +
          '<input type="color" class="pt-color-picker" data-cat-pick="' + key + '" value="' + pair.bg + '">' +
        "</label>";
      }).join("");
      catGrid.querySelectorAll("[data-cat-pick]").forEach(function(inp) {
        inp.addEventListener("input", function() {
          ptPrefs.customCatColors[inp.dataset.catPick] = inp.value;
          savePtPrefs();
          renderLegend();
          renderGrid();
        });
      });
    }

    onEl("ptCustTabs", "click", function(e) {
      const btn = e.target.closest("[data-cust-tab]");
      if (!btn) return;
      const tab = btn.dataset.custTab;
      document.querySelectorAll("#ptCustTabs .pt-cust-tab-btn").forEach(function(b) {
        const act = b.dataset.custTab === tab;
        b.classList.toggle("active", act);
        b.setAttribute("aria-selected", String(act));
      });
      document.querySelectorAll("#ptCustomizeDrawer .pt-cust-panel").forEach(function(p) {
        p.classList.toggle("active", p.id === "ptCustPanel-" + tab);
      });
    });

    onEl("ptCatToggleBtn", "click", function() {
      const box = document.getElementById("ptCatCollapse");
      const btn = document.getElementById("ptCatToggleBtn");
      const arr = document.getElementById("ptCatToggleArrow");
      if (!box) return;
      const isOpen = box.classList.toggle("open");
      if (btn) btn.setAttribute("aria-expanded", String(isOpen));
      if (arr) arr.textContent = isOpen ? "▾" : "▸";
    });

    onEl("ptSwitchToCatBtn", "click", function() {
      const sel = document.getElementById("colorModeSelect");
      if (sel) sel.value = "category";
      ptState.colorMode = "category";
      renderLegend();
      renderGrid();
      syncCustomizerUi();
    });
    onEl("colorModeSelect", "change", syncCustomizerUi);

    if (fab && drawer) {
      fab.addEventListener("click", function() {
        const isOpen = drawer.classList.toggle("open");
        fab.setAttribute("aria-expanded", String(isOpen));
        if (isOpen) {
          syncCustomizerUi();
          renderCategoryPickers();
        }
      });
    }
    if (closeBtn && drawer && fab) {
      closeBtn.addEventListener("click", function() {
        drawer.classList.remove("open");
        fab.setAttribute("aria-expanded", "false");
      });
    }

    onEl("ptViewPills", "click", function(e) {
      const btn = e.target.closest("[data-pt-view]");
      if (!btn) return;
      ptPrefs.viewMode = btn.dataset.ptView;
      if (ptPrefs.viewMode !== "cards" && (ptState.sortBy !== "z" || !ptState.sortAsc)) {
        ptState.sortBy = "z";
        ptState.sortAsc = true;
        const sSel = document.getElementById("sortBySelect");
        const sDir = document.getElementById("sortDirBtn");
        if (sSel) sSel.value = "z";
        if (sDir) sDir.innerHTML = UI_ICONS.arrowUp;
      }
      savePtPrefs();
      applyPtPrefsToDom();
      syncCustomizerUi();
      renderGrid();
    });

    function setPtZoom(pct) {
      const clamped = Math.max(70, Math.min(150, pct));
      ptPrefs.zoom = +(clamped / 100).toFixed(2);
      savePtPrefs();
      applyPtPrefsToDom();
      syncCustomizerUi();
    }
    if (zoomSlider) zoomSlider.addEventListener("input", function() { setPtZoom(parseInt(zoomSlider.value, 10)); });
    onEl("ptZoomOutBtn", "click", function() { setPtZoom(Math.round((ptPrefs.zoom || 1) * 100) - 10); });
    onEl("ptZoomInBtn", "click", function() { setPtZoom(Math.round((ptPrefs.zoom || 1) * 100) + 10); });
    onEl("ptZoomResetBtn", "click", function() { setPtZoom(100); });

    [
      ["ptToggleZ", "showZ"],
      ["ptToggleName", "showName"],
      ["ptToggleMass", "showMass"],
      ["ptToggleBlock", "showBlock"]
    ].forEach(function(pair) {
      onEl(pair[0], "change", function(e) {
        ptPrefs[pair[1]] = Boolean(e.target.checked);
        savePtPrefs();
        applyPtPrefsToDom();
        if (pair[1] === "showBlock") renderGrid();
      });
    });

    onEl("ptBottomFieldSelect", "change", function(e) {
      ptPrefs.bottomField = e.target.value;
      savePtPrefs();
      renderGrid();
    });

    onEl("ptPalettePills", "click", function(e) {
      const btn = e.target.closest("[data-pt-palette]");
      if (!btn) return;
      ptPrefs.palette = btn.dataset.ptPalette;
      ptPrefs.customCatColors = {};
      savePtPrefs();
      syncCustomizerUi();
      renderCategoryPickers();
      renderLegend();
      renderGrid();
    });

    onEl("ptResetCatColorsBtn", "click", function() {
      ptPrefs.palette = "default";
      ptPrefs.customCatColors = {};
      savePtPrefs();
      syncCustomizerUi();
      renderCategoryPickers();
      renderLegend();
      renderGrid();
    });

    if (paintModeBtn) {
      paintModeBtn.addEventListener("click", function() {
        ptPrefs.paintMode = !ptPrefs.paintMode;
        if (ptPrefs.paintMode) {
          ptPrefs.paintEraser = false;
          if (drawer) drawer.classList.remove("open");
          if (fab) fab.setAttribute("aria-expanded", "false");
        }
        applyPtPrefsToDom();
        syncCustomizerUi();
      });
    }
    onEl("ptPaintDoneBtn", "click", function() {
      ptPrefs.paintMode = false;
      ptPrefs.paintEraser = false;
      applyPtPrefsToDom();
      syncCustomizerUi();
    });
    if (paintColorIn) {
      paintColorIn.addEventListener("input", function() {
        ptPrefs.paintColor = paintColorIn.value;
        ptPrefs.paintEraser = false;
        if (!ptPrefs.paintMode) { ptPrefs.paintMode = true; applyPtPrefsToDom(); }
        syncCustomizerUi();
      });
    }
    if (paintEraserBtn) {
      paintEraserBtn.addEventListener("click", function() {
        ptPrefs.paintEraser = !ptPrefs.paintEraser;
        if (ptPrefs.paintEraser && !ptPrefs.paintMode) ptPrefs.paintMode = true;
        applyPtPrefsToDom();
        syncCustomizerUi();
      });
    }
    onEl("ptClearPaintedBtn", "click", function() {
      ptPrefs.customElementColors = {};
      savePtPrefs();
      renderGrid();
    });

    onEl("ptResetAllBtn", "click", function() {
      ptPrefs = JSON.parse(JSON.stringify(DEFAULT_PT_PREFS));
      savePtPrefs();
      applyPtPrefsToDom();
      syncCustomizerUi();
      renderCategoryPickers();
      renderLegend();
      renderGrid();
    });
    
    // --- High-DPI Canvas Renderer & Export Preview Modal ---
    let activeExportMode = "png";
    const previewOverlay = document.getElementById("ptExportPreviewOverlay");
    const previewCanvas = document.getElementById("ptExportPreviewCanvas");
    const previewThemeSel = document.getElementById("ptPreviewThemeSel");
    const previewLegendChk = document.getElementById("ptPreviewLegendChk");
    const previewInfo = document.getElementById("ptPreviewInfo");
    const previewTitle = document.getElementById("ptPreviewTitle");
    const previewConfirmBtn = document.getElementById("ptPreviewConfirmBtn");

    function drawRoundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    function renderPeriodicTableCanvas(targetCanvas, themeMode, includeLegend) {
      const prevDark = ptState.darkMode;
      const isDark = themeMode === "dark";
      ptState.darkMode = isDark;
      try {
        const bgMain = isDark ? "#0b1120" : "#f8fafc";
        const textMain = isDark ? "#f8fafc" : "#0f172a";
        const textMuted = isDark ? "#94a3b8" : "#64748b";
        const borderSubtle = isDark ? "#334155" : "#cbd5e1";

        const isCardView = ptPrefs.viewMode === "cards";
        const isStandard = ptState.sortBy === "z" && ptState.sortAsc && !isCardView;
        const isWide32 = ptPrefs.viewMode === "wide32" && isStandard;
        const ordered = getSortedElements();

        const cols = isWide32 ? 32 : (isStandard ? 18 : 12);
        const rows = isWide32 ? 7 : (isStandard ? 10 : Math.ceil(ordered.length / cols));
        const tileW = isWide32 ? 52 : (isStandard ? 76 : 96);
        const tileH = ptPrefs.viewMode === "compact" ? Math.round(tileW * 0.94) : Math.round(tileW * 1.12);
        const gap = isWide32 ? 4 : 6;
        const pad = 34;
        const headerH = includeLegend ? 88 : 0;

        const W = pad * 2 + cols * tileW + (cols - 1) * gap;
        const fSpacerReduce = (isStandard && !isWide32) ? (tileH * 0.65) : 0;
        const H = pad * 2 + headerH + rows * tileH + (rows - 1) * gap - fSpacerReduce;
        const scale = 2;

        targetCanvas.width = Math.round(W * scale);
        targetCanvas.height = Math.round(H * scale);
        const ctx = targetCanvas.getContext("2d");
        ctx.setTransform(scale, 0, 0, scale, 0, 0);

        ctx.fillStyle = bgMain;
        ctx.fillRect(0, 0, W, H);

        if (includeLegend) {
          ctx.fillStyle = textMain;
          ctx.font = "800 22px Inter, sans-serif";
          ctx.textAlign = "left";
          ctx.textBaseline = "top";
          ctx.fillText("Periodic Table of the Elements", pad, pad);

          if (ptState.colorMode === "category") {
            let lx = pad;
            const ly = pad + 38;
            ctx.font = "600 11px Inter, sans-serif";
            Object.keys(CATEGORIES).forEach(function(key) {
              const pair = getCategoryColorPair(key, isDark);
              ctx.fillStyle = pair.bg;
              ctx.strokeStyle = pair.border;
              ctx.lineWidth = 1.2;
              drawRoundRect(ctx, lx, ly, 12, 12, 3);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = textMuted;
              const lbl = CATEGORIES[key].label;
              ctx.fillText(lbl, lx + 17, ly + 1);
              lx += 28 + ctx.measureText(lbl).width;
            });
          }
        }

        const originY = pad + headerH;
        function cellXY(r1, c1) {
          let y = originY + (r1 - 1) * (tileH + gap);
          if (isStandard && !isWide32 && r1 >= 9) y -= fSpacerReduce;
          const x = pad + (c1 - 1) * (tileW + gap);
          return { x: x, y: y };
        }

        if (isStandard && !isWide32) {
          [
            [6, 3, "57–71", "La–Lu"],
            [7, 3, "89–103", "Ac–Lr"]
          ].forEach(function(ph) {
            const p = cellXY(ph[0], ph[1]);
            ctx.fillStyle = isDark ? "#1e293b" : "#ffffff";
            ctx.strokeStyle = borderSubtle;
            ctx.setLineDash([4, 3]);
            drawRoundRect(ctx, p.x, p.y, tileW, tileH, 6);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = textMuted;
            ctx.font = "700 11px Inter, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(ph[2], p.x + tileW / 2, p.y + tileH / 2 - 8);
            ctx.fillText(ph[3], p.x + tileW / 2, p.y + tileH / 2 + 8);
          });
        }

        ordered.forEach(function(el, idx) {
          const pos = isStandard ? getGridCoords(el) : { row: Math.floor(idx / cols) + 1, col: (idx % cols) + 1 };
          const xy = cellXY(pos.row, pos.col);
          const styleInfo = getTileStyle(el);
          const pair = getCategoryColorPair(el.category, isDark);
          const bg = styleInfo.inlineBg || pair.bg;
          const bd = styleInfo.inlineBorder || pair.border;
          const fg = styleInfo.inlineText || textMain;
          const active = matchesFilter(el);

          ctx.save();
          if (!active) ctx.globalAlpha = 0.22;

          ctx.fillStyle = bg;
          ctx.strokeStyle = bd;
          ctx.lineWidth = 1.4;
          drawRoundRect(ctx, xy.x, xy.y, tileW, tileH, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = fg;
          if (ptPrefs.showZ) {
            ctx.font = "700 " + (isWide32 ? 9 : 11) + "px Inter, sans-serif";
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.fillText(String(el.z), xy.x + 5, xy.y + 4);
          }
          if (ptPrefs.showBlock) {
            ctx.font = "700 " + (isWide32 ? 8 : 10) + "px Inter, sans-serif";
            ctx.textAlign = "right";
            ctx.textBaseline = "top";
            ctx.fillText(el.block, xy.x + tileW - 5, xy.y + 4);
          }

          ctx.font = "800 " + (isWide32 ? 15 : 21) + "px Inter, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(el.symbol, xy.x + tileW / 2, xy.y + tileH * 0.44);

          if (ptPrefs.showName) {
            ctx.font = "600 " + (isWide32 ? 8 : 10) + "px Inter, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "alphabetic";
            let nm = el.name;
            while (nm.length > 3 && ctx.measureText(nm).width > tileW - 8) nm = nm.slice(0, -1);
            if (nm !== el.name) nm += "…";
            ctx.fillText(nm, xy.x + tileW / 2, xy.y + tileH * 0.74);
          }

          if (ptPrefs.showMass) {
            ctx.font = "600 " + (isWide32 ? 7.5 : 9.5) + "px JetBrains Mono, monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "alphabetic";
            ctx.fillText(String(getTileBottomMetric(el)), xy.x + tileW / 2, xy.y + tileH - 5);
          }

          ctx.restore();
        });

        return { width: targetCanvas.width, height: targetCanvas.height };
      } finally {
        ptState.darkMode = prevDark;
      }
    }

    function refreshExportPreview() {
      if (!previewCanvas || !previewThemeSel || !previewLegendChk) return;
      const dims = renderPeriodicTableCanvas(previewCanvas, previewThemeSel.value, previewLegendChk.checked);
      if (previewInfo) {
        previewInfo.textContent = activeExportMode === "png"
          ? (dims.width + " × " + dims.height + " px PNG (2× HiDPI)")
          : ("Landscape PDF (" + previewThemeSel.value + " theme)");
      }
    }

    function openExportPreview(mode) {
      if (!previewOverlay) return;
      activeExportMode = mode;
      const resolvedTheme = ptPrefs.exportTheme === "match"
        ? (ptState.darkMode ? "dark" : "light")
        : (ptPrefs.exportTheme || "light");
      if (previewThemeSel) previewThemeSel.value = resolvedTheme;
      if (previewLegendChk) previewLegendChk.checked = Boolean(ptPrefs.exportIncludeLegend);
      if (previewTitle) previewTitle.textContent = mode === "png" ? "Preview & Export PNG" : "Preview & Print / Save as PDF";
      if (previewConfirmBtn) previewConfirmBtn.textContent = mode === "png" ? "Confirm & Download PNG" : "Confirm & Print / PDF";
      refreshExportPreview();
      previewOverlay.classList.add("open");
    }

    onEl("ptPreviewPngBtn", "click", function() { openExportPreview("png"); });
    onEl("ptPreviewPdfBtn", "click", function() { openExportPreview("pdf"); });
    if (previewThemeSel) previewThemeSel.addEventListener("change", function() {
      ptPrefs.exportTheme = previewThemeSel.value;
      savePtPrefs();
      refreshExportPreview();
    });
    if (previewLegendChk) previewLegendChk.addEventListener("change", function() {
      ptPrefs.exportIncludeLegend = Boolean(previewLegendChk.checked);
      savePtPrefs();
      refreshExportPreview();
    });
    
    function closeExportPreview() {
      if (previewOverlay) previewOverlay.classList.remove("open");
    }
    onEl("ptPreviewCloseBtn", "click", closeExportPreview);
    onEl("ptPreviewCancelBtn", "click", closeExportPreview);
    if (previewOverlay) {
      previewOverlay.addEventListener("click", function(e) {
        if (e.target === previewOverlay) closeExportPreview();
      });
    }

    document.addEventListener("click", function(e) {
      if (drawer && drawer.classList.contains("open") && !drawer.contains(e.target) && (!fab || !fab.contains(e.target))) {
        drawer.classList.remove("open");
        if (fab) fab.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", function(e) {
      if (e.key !== "Escape") return;
      if (previewOverlay && previewOverlay.classList.contains("open")) {
        closeExportPreview();
      } else if (drawer && drawer.classList.contains("open")) {
        drawer.classList.remove("open");
        if (fab) fab.setAttribute("aria-expanded", "false");
      }
    });

    if (previewConfirmBtn) {
      previewConfirmBtn.addEventListener("click", function() {
        const chosenTheme = previewThemeSel ? previewThemeSel.value : "light";
        const incLegend = previewLegendChk ? previewLegendChk.checked : true;

        if (activeExportMode === "png") {
          const outCanvas = document.createElement("canvas");
          renderPeriodicTableCanvas(outCanvas, chosenTheme, incLegend);
          const link = document.createElement("a");
          link.download = "photon-periodic-table-" + chosenTheme + ".png";
          link.href = outCanvas.toDataURL("image/png");
          link.click();
          closeExportPreview();
          return;
        }

        // Native Print-to-PDF with temporary Light/Dark theme override
        closeExportPreview();
        if (drawer) drawer.classList.remove("open");
        const prevDark = ptState.darkMode;
        const prevAttr = document.documentElement.getAttribute("data-theme");
        const viewPeriodic = document.getElementById("view-periodic");

        ptState.darkMode = chosenTheme === "dark";
        document.documentElement.setAttribute("data-theme", chosenTheme);
        if (viewPeriodic) viewPeriodic.classList.toggle("pt-print-hide-legend", !incLegend);
        renderLegend();
        renderGrid();
        document.body.classList.add("pt-printing");

        let restored = false;
        function restoreAfterPrint() {
          if (restored) return;
          restored = true;
          document.body.classList.remove("pt-printing");
          if (viewPeriodic) viewPeriodic.classList.remove("pt-print-hide-legend");
          ptState.darkMode = prevDark;
          if (prevAttr) document.documentElement.setAttribute("data-theme", prevAttr);
          else document.documentElement.removeAttribute("data-theme");
          renderLegend();
          renderGrid();
          window.removeEventListener("afterprint", restoreAfterPrint);
        }

        window.addEventListener("afterprint", restoreAfterPrint);
        setTimeout(function() {
          window.print();
          setTimeout(restoreAfterPrint, 1200);
        }, 60);
      });
    }
  }
