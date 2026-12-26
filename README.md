# Benzene
<div align="center">
  <img src="./assets/benzene-logo.png" alt="Benzene Logo" width="110" />
  <h1>Benzene</h1>
  <p><strong>Interactive Chemistry Workbench</strong><br/>
  <em>A Photon Project Workbench</em></p>

  <p>
    <a href="https://the-photon-project.vercel.app/">Live Demo</a> ·
    <a href="https://github.com/fjtmasangkay/the-photon-project/issues">Report a Bug / Feedback</a> ·
    <a href="https://www.gnu.org/licenses/gpl-3.0.html">License: GPL-3.0</a>
  </p>
</div>

---

## Overview

**Benzene** is a free, open-source, browser-based chemistry workbench designed for students, educators, and lab researchers. It runs completely client-side with zero sign-in required for core tools, featuring light/dark themes, keyboard shortcuts, responsive mobile support, local calculation history, and offline JSON backup/restore.

---

## Features

### 1. Home & Universal Search
- **Unified global search** across workbench tools, all 118 elements, **PubChem** compounds, and **OpenAlex** literature with seamless handoff to Compound Finder and RRL Finder.
- **Per-finder live autocomplete** with debounced, cached API suggestions.
- **Fuzzy typo recovery** via Damerau–Levenshtein distance (*"Did you mean…?"* suggestions without silently altering formulas, element symbols, CAS numbers, or DOIs).
- Rotating quick-access suggestions, recent tools bar, and a monthly curated chemistry highlights feed.

### 2. Periodic Table
- All **118 IUPAC elements** with detailed inspector (atomic weight, category, group/period/block, state at 25 °C, Pauling electronegativity, melting/boiling points, density, covalent radius, 1st ionization energy, reference half-life, electron configuration, oxidation states, isotopes, and notes).
- Quick filters (`All`, `Macronutrients`, `Micronutrients`, `Heavy Metals`), multi-property sorting, and heatmap/categorical color modes.
- Integrated **Molar Mass Calculator** with Click-to-Add builder (supports nested parentheses and hydrates such as `CuSO4·5H2O`).
- Customizable layouts (**18-Col**, **32-Col Wide**, **Compact**, **Cards**), zoom scale, custom palettes, individual tile brush painter, and high-DPI **PNG / Print-to-PDF** export with preview.

### 3. LabAssist Toolkit
Live-updating calculators with explicit **Save** bookmarking to **Calculation History** and `.txt` / `.json` export:
- **Compound Finder:** Lookup by name, formula, CAS number, or SMILES with toggleable 2D skeletal / PubChem rendering, physical constants, GHS hazards, precautions, ecotoxicity, external links (PubChem, NIST WebBook, EPA CompTox), and datasheet export.
- **Units & Constants:** Concentration, Mass, Volume (incl. `mm³`), Density, Length, Energy (`J`, `kJ`, `cal`, `kcal`, `eV`, Hartree, Rydberg), and Temperature (`°C`, `°F`, `K`); **Significant Figures** PEMDAS calculator (`exact(n)` + step log); fundamental CODATA constants and **post-1982 IUPAC STP** (`1 bar`, `273.15 K`).
- **Stoichiometry & Yield:** **Molecular** and **Redox (Ion-Electron / Half-Reaction)** balancer for acidic and basic media (with step-by-step half-reactions and matrix fallback for complex systems), limiting reagent table, and linked/manual Yield & Purity calculator.
- **Dilution & Prep:** Stock dilutions and solid-reagent solution preparation protocols.
- **Buffer Prep:** Acetate, Citrate, Phosphate, Tris-HCl, Borate, Ammonium, Carbonate, and Custom buffers across four routes (Solids, Stock Solutions, Solid + Liquid, Partial Neutralization) with collapsible preparation notes, precautions, and alternative schemes.
- **OrgChem Toolkit:** Reaction Predictor (Aliphatic $S_N1/S_N2/E1/E2/E1_{cb}$, Alcohols & Redox, Alkenes & Alkynes, Aromatic EAS/$S_NAr$, Carbonyls, Pericyclic with arrow-pushing guides and energy profiles), CIP Priority Ranker (`R/S` & `E/Z`), Fischer & Haworth converter, and Chair & Newman conformational analyzer.
- **Technical Analysis:** Wet-chemistry and gravimetric calculators for **Foods & Feeds** (Proximate), **Fats & Oils**, **Soil & Fertilizer**, and **Water Quality** (incl. Winkler DO, BOD₅, COD, P/T Alkalinity, Hardness, TS/TDS/TSS, and LSI).
- **Other Calculators:**
  - ICE Table & Equilibrium ($K_c \leftrightarrow K_p$), $K_{sp}$ & Solubility ($Q$ vs $K_{sp}$), Rate Law & Arrhenius, Colligative Properties & van 't Hoff, Polarimetry, and Green Chemistry metrics.
  - **Physical Chemistry:** Gases & Cubic EOS (vdW, RK, PR), KMT, Thermodynamics (1st Law, Carnot, Gibbs/Helmholtz, van 't Hoff), Phase & Solution Equilibria (Clapeyron, Raoult, Henry, Lever Rule), Electrochemistry (Debye–Hückel, Kohlrausch, Faraday), and Quantum/Spectroscopy/Statistical Thermo.
  - **Inorganic Chemistry:** Solid State & XRD (Density, Bragg's Law, Cell Counter, Defects), CFSE & Magnetism, Radius Ratio & Kapustinskii, Born–Haber & Drago–Wayland, Point Group Identifier (Schoenflies & Hermann–Mauguin), **Slater's Rules** ($Z_{\text{eff}}$), **Nuclear Reactions Balancing** (decay series & general equation solver), and **Latimer, Frost (Lower Convex Hull), and Pourbaix ($E_h$–pH half-plane polygon) Diagrams**.
- **RRL Finder:** Simultaneous literature search across **OpenAlex**, **Crossref**, **Europe PMC**, and **DOAJ** with Boolean builder, filters, pagination, citations (**APA 7th**, **ACS 4th**, **CSE 9th**, **Nature**), local reading list, and **BibTeX / RIS / Markdown** export.

### 4. Structure Builder
- Interactive 2D skeletal `<canvas>` editor with atoms, single/double/triple/wedge/dash bonds, ring templates, functional groups, formal charges, lone pairs, reaction/equilibrium/resonance/retrosynthesis/curved arrows, brackets, sub/superscript annotations, lasso move, auto-align, flip/rotate, undo/redo, and touchscreen lock.
- Import & export: **SMILES**, **InChI** (via PubChem), **MOL (V2000)**, **SDF**, **XYZ**, **JSON**, **PNG**, and **SVG**.
- Live **IUPAC Name** resolution (rule-based + PubChem / NCI CACTUS), canonical SMILES, formula, molar mass, IHD, H-bond donors/acceptors, est. TPSA, and cLogP.
- **Spectral Data:** Simulated **IR**, **¹H NMR**, **¹³C NMR (DEPT)**, and **EI-MS** spectra plus an experimental peak identifier.
- **3D Inspector:** Interactive **3Dmol.js** viewer (PubChem 3D conformers with local VSEPR fallback), styles, spin, atom labels, H-bond detection, distance/angle measurements, and `.sdf` import/export.

### 5. Virtual Labs
Interactive plot and particle-visualization simulations with zoom/pan, baseline curve pinning, governing equation popovers, lab challenges, and PNG/CSV export:
- **Analytical:** Acid–Base Titration (with burette & meniscus magnifier), UV-Vis Calibration (with cuvette), TLC & Column Chromatography (**Isocratic & Gradient Elution**), pH Speciation & Extraction (with separatory funnel).
- **Physical & Inorganic:** Reaction Kinetics, P–T Phase Diagram, Electrochemistry (Nernst Cell), Crystal Field Theory (CFT).
- **Biomolecules:** Carbohydrates (DNS & Mutarotation), Lipids (Bilayer $T_m$), Proteins & Enzymes (Michaelis–Menten / Lineweaver–Burk), Nucleic Acids (DNA UV $T_m$).
- **Environmental & Soils:** Soil Fertility & Liming, Watershed & Remediation (DO Sag, Heavy Metal Precipitation & GAC, Acid Rain), Ocean CO₂ & Acidification, Soil Leaching & Phytoremediation, Photochemical Smog & O₃.
- **Emerging:** Computational Chemistry (Optimization / MD), Materials & Nanochemistry (Quantum Dots & LSPR), Chemical Biology (CuAAC/SPAAC Click & PROTAC), Green Chemistry (Continuous Flow & Photocatalysis).

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `/` | Focus search bar (Home / Periodic Table / LabAssist) |
| `?` | Open / close keyboard shortcuts dialog |
| `← ↑ ↓ →` | Periodic Table: navigate elements |
| `M` | Periodic Table: toggle Molar Mass calculator |
| `1` / `2` / `3` | Structure Builder: single / double / triple bond |
| `C N O S P F` | Structure Builder: select atom tool |
| `L` / `E` / `Del` | Structure Builder: lasso / erase / delete selection |
| `Ctrl+Z` / `Ctrl+Y` | Structure Builder: undo / redo |
| `1`–`9` | Virtual Labs: switch lab |
| `Space` | Virtual Labs: play / pause animation |
| `Esc` | Close dialogs / clear selection |

---

## Getting Started (Local Use)

No build step or package manager is required:

```bash
git clone https://github.com/fjtmasangkay/the-photon-project.git
cd the-photon-project
```

Open `index.html` directly in any modern browser (or serve it with a simple local HTTP server such as VS Code Live Server or `python -m http.server`).

> **Note:** Features that fetch live data (PubChem, NCI CACTUS, OpenAlex, Crossref, Europe PMC, DOAJ) and CDN scripts (SmilesDrawer, 3Dmol.js, Google Fonts) require an internet connection.

---

## Privacy & Data Storage

- User preferences, theme, Periodic Table customizations, calculation history, recent tools, and saved RRL reading lists are stored **locally in your browser (`localStorage`)**.
- Use **Settings → Backup / Restore** to export or import all local data as a `.json` file.
- External API queries are sent directly from your browser to the respective public services listed below.

---

## Attributions & Third-Party Credits

### Open-Source Libraries & Fonts
- **[SmilesDrawer](https://github.com/reymond-group/smilesDrawer)** (v2.1.7, MIT License) — Client-side 2D chemical structure rendering from SMILES in Compound Finder.
- **[3Dmol.js](https://3dmol.csb.pitt.edu/)** (v2.5.5, BSD-3-Clause License) — WebGL interactive 3D molecular viewer.
- **[Inter](https://rsms.me/inter/)** & **[JetBrains Mono](https://www.jetbrains.com/lp/mono/)** via Google Fonts (SIL Open Font License 1.1).

### Public APIs & Scientific Databases
- **[PubChem](https://pubchem.ncbi.nlm.nih.gov/)** (NCBI / U.S. National Library of Medicine) — PUG REST, PUG View, Autocomplete, 2D/3D conformers, IUPAC names, GHS classifications, and ecotoxicity records.
- **[NCI CACTUS Chemical Identifier Resolver](https://cactus.nci.nih.gov/chemical/structure)** — Fallback IUPAC name resolution.
- **[OpenAlex](https://openalex.org/)** (CC0) — Scholarly works search and live typeahead autocomplete.
- **[Crossref](https://www.crossref.org/)** — Literature metadata and DOI resolution.
- **[Europe PMC](https://europepmc.org/)** — Scientific literature search and open-access PDF links.
- **[DOAJ (Directory of Open Access Journals)](https://doaj.org/)** — Open-access article search.
- Reference values compiled from **IUPAC**, **NIST**, **NUBASE**, **CODATA**, Shannon ionic radii, and standard electrochemical reduction potential tables.

---

## Disclaimer

Benzene is intended for **educational, instructional, and preliminary laboratory reference purposes only**. Outputs—including predicted spectra, IUPAC names, reaction predictions, thermodynamic values, and chemical safety/GHS summaries—may be simplified or incomplete. Always verify critical calculations, physical constants, and hazard/handling procedures against authoritative primary sources (e.g., official SDS, NIST WebBook, PubChem, AOAC/APHA standard methods).

**AI Use Disclaimer:** Significant portions of this project's code were generated and iterated with the assistance of generative AI (Google Gemini). Because AI-assisted codes can still contain subtle edge-case errors or simplified approximations, all calculations, spectra, chemical identifiers, and safety summaries should be independently verified against authoritative primary sources before laboratory or production use. Corrections and peer-reviewed pull requests are warmly welcome.

---

## Contributing & Feedback

Bug reports, calculation corrections, and feature suggestions are welcome via **[GitHub Issues](https://github.com/fjtmasangkay/the-photon-project/issues)** (or the built-in **Feedback** button inside the app, which pre-fills an issue for you). Pull requests are welcome!

---

## Author & License

Created by **Franklin James T. Masangkay** under **The Photon Project**.  
Licensed under the **[GNU General Public License v3.0 (GPL-3.0)](https://www.gnu.org/licenses/gpl-3.0.html)** — free and open educational software.
