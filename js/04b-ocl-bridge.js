"use strict";

/* =====================================================================
   OPENCHEMLIB (v9.x) LAZY-LOADED CHEMINFORMATICS BRIDGE
   Phase 1-2: SMILES, Clean 2D, Isomeric SMILES, TPSA/cLogP/H-bonds
   Phase 3:   Local 3D Conformers + MMFF94s+ Energy Minimization
   Phase 4:   Diastereotopic NMR Symmetry + (R)/(S) & (E)/(Z) CIP Labels
===================================================================== */
(function() {
  const OCL_VERSION = "9.26.0";
  const OCL_CDN_URL = "https://cdn.jsdelivr.net/npm/openchemlib@" + OCL_VERSION + "/+esm";
  const OCL_RESOURCE_URLS = [
    "https://cdn.jsdelivr.net/npm/openchemlib@" + OCL_VERSION + "/dist/resources.json",
    "https://cdn.jsdelivr.net/npm/openchemlib@" + OCL_VERSION + "/lib/resources.json",
    "https://unpkg.com/openchemlib@" + OCL_VERSION + "/dist/resources.json"
  ];

  let oclPromise = null;
  let oclResourcesPromise = null;
  let oclResourcesReady = false;
  window.OCL = window.OCL || null;

  const oclCache = {
    lastMolfile: "",
    lastResult: null,
    propsByMolfile: new Map()
  };

  function setBoundedOclCache(key, val) {
    if (oclCache.propsByMolfile.size >= 60) {
      const oldest = oclCache.propsByMolfile.keys().next().value;
      oclCache.propsByMolfile.delete(oldest);
    }
    oclCache.propsByMolfile.set(key, val);
  }

  function ensureOcl() {
    if (window.OCL) return Promise.resolve(window.OCL);
    if (!oclPromise) {
      oclPromise = import(OCL_CDN_URL)
        .then(function(mod) {
          window.OCL = mod.default || mod;
          return window.OCL;
        })
        .catch(function(err) {
          oclPromise = null;
          throw err;
        });
    }
    return oclPromise;
  }

  // Only needed by Phase 3 (ConformerGenerator / ForceFieldMMFF94)
  function ensureOclResources() {
    if (oclResourcesReady && window.OCL) return Promise.resolve(window.OCL);
    if (!oclResourcesPromise) {
      oclResourcesPromise = ensureOcl().then(async function(OCL) {
        if (!OCL.Resources || typeof OCL.Resources.registerFromUrl !== "function") {
          oclResourcesReady = true;
          return OCL;
        }
        let lastErr = null;
        for (let i = 0; i < OCL_RESOURCE_URLS.length; i++) {
          try {
            await OCL.Resources.registerFromUrl(OCL_RESOURCE_URLS[i]);
            oclResourcesReady = true;
            return OCL;
          } catch (e) {
            lastErr = e;
          }
        }
        oclResourcesPromise = null;
        throw lastErr || new Error("OpenChemLib resources.json unavailable");
      }).catch(function(err) {
        oclResourcesPromise = null;
        throw err;
      });
    }
    return oclResourcesPromise;
  }

  function isOclReady() {
    return Boolean(window.OCL);
  }

  async function oclSmilesToMolfile(smiles) {
    const clean = String(smiles || "").trim();
    if (!clean) return "";
    const OCL = await ensureOcl();
    const mol = OCL.Molecule.fromSmiles(clean);
    if (!mol || mol.getAllAtoms() === 0) throw new Error("Empty or invalid SMILES");
    mol.inventCoordinates();
    return mol.toMolfile();
  }

  function oclSmilesToMolfileSync(smiles) {
    if (!window.OCL) return null;
    const clean = String(smiles || "").trim();
    if (!clean) return null;
    try {
      const mol = window.OCL.Molecule.fromSmiles(clean);
      if (!mol || mol.getAllAtoms() === 0) return null;
      mol.inventCoordinates();
      return mol.toMolfile();
    } catch (e) {
      return null;
    }
  }

  function parseV2000Coords(molfile) {
    const lines = String(molfile || "").replace(/\r\n/g, "\n").split("\n");
    let cIdx = lines.findIndex(function(l) { return /V2000/i.test(l); });
    if (cIdx === -1) cIdx = 3;
    const nAtoms = parseInt((lines[cIdx] || "").slice(0, 3).trim(), 10);
    if (!(nAtoms > 0)) return [];
    const coords = [];
    for (let i = 1; i <= nAtoms && cIdx + i < lines.length; i++) {
      const ln = lines[cIdx + i];
      const x = parseFloat(ln.slice(0, 10));
      const y = parseFloat(ln.slice(10, 20));
      if (!Number.isFinite(x) || !Number.isFinite(y)) return [];
      coords.push({ x: x, y: -y });
    }
    return coords;
  }

  async function oclClean2dCurrentCanvas() {
    if (!molState.atoms || molState.atoms.length < 2) return false;
    const snapshot = buildMolV2000Text();
    if (!snapshot) return false;

    const OCL = await ensureOcl();
    if (buildMolV2000Text() !== snapshot) return false;

    const mol = OCL.Molecule.fromMolfile(snapshot);
    if (!mol || mol.getAllAtoms() === 0) return false;
    mol.inventCoordinates();
    const cleanedCoords = parseV2000Coords(mol.toMolfile());

    if (cleanedCoords.length === molState.atoms.length) {
      let avgLen = 0, cnt = 0;
      const idxMap = {};
      molState.atoms.forEach(function(a, i) { idxMap[a.id] = i; });
      molState.bonds.forEach(function(b) {
        const i1 = idxMap[b.a], i2 = idxMap[b.b];
        if (i1 !== undefined && i2 !== undefined) {
          avgLen += Math.hypot(cleanedCoords[i2].x - cleanedCoords[i1].x, cleanedCoords[i2].y - cleanedCoords[i1].y);
          cnt++;
        }
      });
      const meanLen = cnt ? (avgLen / cnt) : 1.5;
      const scale = (meanLen > 0 && meanLen < 12) ? (50 / meanLen) : 33;

      let cxOld = 0, cyOld = 0, cxNew = 0, cyNew = 0;
      molState.atoms.forEach(function(a, i) {
        cxOld += a.x; cyOld += a.y;
        cxNew += cleanedCoords[i].x * scale;
        cyNew += cleanedCoords[i].y * scale;
      });
      cxOld /= molState.atoms.length; cyOld /= molState.atoms.length;
      cxNew /= molState.atoms.length; cyNew /= molState.atoms.length;

      pushMolHistory();
      molState.atoms.forEach(function(a, i) {
        a.x = cleanedCoords[i].x * scale + (cxOld - cxNew);
        a.y = cleanedCoords[i].y * scale + (cyOld - cyNew);
      });
      drawMolecule();
      return true;
    }

    const savedAnnos = molState.annotations.slice();
    const ok = importMolText(mol.toMolfile());
    if (ok && savedAnnos.length) {
      molState.annotations = savedAnnos;
      drawMolecule();
    }
    return ok;
  }

  function extractCipLabels(OCL, mol, atomsSnapshot) {
    const atomLabels = {}; // canvasAtomId -> "R" | "S" | "r" | "s"
    const bondLabels = {}; // "idA_idB" (sorted) -> "E" | "Z"
    const M = OCL.Molecule;
    mol.ensureHelperArrays(M.cHelperCIP);

    const nAtoms = mol.getAllAtoms();
    if (nAtoms === atomsSnapshot.length) {
      for (let i = 0; i < nAtoms; i++) {
        const p = mol.getAtomCIPParity(i);
        let lbl = "";
        if (p === M.cAtomCIPParityRorM) lbl = "R";
        else if (p === M.cAtomCIPParitySorP) lbl = "S";
        if (lbl) {
          const isPseudo = typeof mol.isAtomParityPseudo === "function"
            ? mol.isAtomParityPseudo(i)
            : Boolean(mol.getAtomParity && M.cAtomParityIsPseudo && (mol.getAtomParity(i) & M.cAtomParityIsPseudo));
          atomLabels[atomsSnapshot[i].id] = isPseudo ? lbl.toLowerCase() : lbl;
        }
      }

      const nBonds = mol.getAllBonds();
      for (let b = 0; b < nBonds; b++) {
        if (mol.getBondOrder(b) !== 2) continue; // E/Z on double bonds only
        const bp = mol.getBondCIPParity(b);
        let blbl = "";
        if (bp === M.cBondCIPParityEorP) blbl = "E";
        else if (bp === M.cBondCIPParityZorM) blbl = "Z";
        if (blbl) {
          const u = mol.getBondAtom(0, b), v = mol.getBondAtom(1, b);
          if (atomsSnapshot[u] && atomsSnapshot[v]) {
            const idA = atomsSnapshot[u].id, idB = atomsSnapshot[v].id;
            const key = idA < idB ? (idA + "_" + idB) : (idB + "_" + idA);
            bondLabels[key] = blbl;
          }
        }
      }
    }
    return { atoms: atomLabels, bonds: bondLabels };
  }

  function extractDiaIdMap(mol, atomsSnapshot) {
    const map = {};
    if (typeof mol.getDiastereotopicAtomIDs !== "function") return null;
    const diaIds = mol.getDiastereotopicAtomIDs();
    if (!Array.isArray(diaIds) || diaIds.length !== atomsSnapshot.length) return null;
    for (let i = 0; i < diaIds.length; i++) {
      map[atomsSnapshot[i].id] = diaIds[i];
    }
    return map;
  }

  // Phase 2 + Phase 4 analysis (excludes optional LogS / RotBonds / StereoCenters UI fields)
  async function oclAnalyzeMolfile(molfile, atomsSnapshot) {
    if (!molfile) return null;
    if (oclCache.propsByMolfile.has(molfile)) {
      const hit = oclCache.propsByMolfile.get(molfile);
      oclCache.lastMolfile = molfile;
      oclCache.lastResult = hit;
      return hit;
    }

    const OCL = await ensureOcl();
    const mol = OCL.Molecule.fromMolfile(molfile);
    if (!mol || mol.getAllAtoms() === 0) return null;
    mol.ensureHelperArrays(OCL.Molecule.cHelperCIP);
    const props = new OCL.MoleculeProperties(mol);
    const snap = Array.isArray(atomsSnapshot) ? atomsSnapshot : molState.atoms;
    const result = {
      molfile: molfile,
      isomericSmiles: mol.toIsomericSmiles(),
      logP: props.logP,
      tpsa: props.polarSurfaceArea,
      donors: props.donorCount,
      acceptors: props.acceptorCount,
      diastereotopicById: extractDiaIdMap(mol, snap),
      cipLabels: extractCipLabels(OCL, mol, snap)
    };
    setBoundedOclCache(molfile, result);
    oclCache.lastMolfile = molfile;
    oclCache.lastResult = result;
    return result;
  }

  function oclGetCachedAnalysisForCurrentCanvas() {
    if (!molState.atoms.length) return null;
    const cur = buildMolV2000Text();
    if (cur && cur === oclCache.lastMolfile && oclCache.lastResult) return oclCache.lastResult;
    if (cur && oclCache.propsByMolfile.has(cur)) return oclCache.propsByMolfile.get(cur);
    return null;
  }

  function oclGetCachedSmilesForCurrentCanvas() {
    const cached = oclGetCachedAnalysisForCurrentCanvas();
    if (cached && cached.isomericSmiles) return cached.isomericSmiles;
    if (window.OCL && molState.atoms.length) {
      try {
        const cur = buildMolV2000Text();
        const mol = window.OCL.Molecule.fromMolfile(cur);
        if (mol && mol.getAllAtoms() > 0) {
          mol.ensureHelperArrays(window.OCL.Molecule.cHelperCIP);
          return mol.toIsomericSmiles();
        }
      } catch (e) {}
    }
    return "";
  }

  // Phase 3: Local stereo-preserving 3D conformer + MMFF94s+ energy minimization
  async function oclGenerate3dSdf(molfile) {
    if (!molfile) return null;
    const OCL = await ensureOclResources();
    const mol = OCL.Molecule.fromMolfile(molfile);
    if (!mol || mol.getAllAtoms() === 0 || mol.getAllAtoms() > 80) return null;

    if (typeof mol.addImplicitHydrogens === "function") mol.addImplicitHydrogens();
    let conf = null;
    if (OCL.ConformerGenerator) {
      const gen = new OCL.ConformerGenerator(1);
      if (typeof gen.getOneConformerAsMolecule === "function") {
        conf = gen.getOneConformerAsMolecule(mol);
      } else if (typeof gen.initializeConformers === "function" && typeof gen.getNextConformerAsMolecule === "function") {
        gen.initializeConformers(mol);
        conf = gen.getNextConformerAsMolecule(null);
      }
    }
    if (!conf) conf = mol;

    let energy = null;
    if (OCL.ForceFieldMMFF94) {
      const ff = new OCL.ForceFieldMMFF94(conf, OCL.ForceFieldMMFF94.MMFF94SPLUS);
      ff.minimise();
      const e = ff.getTotalEnergy();
      if (Number.isFinite(e)) energy = +e.toFixed(2);
    }

    return {
      sdf: conf.toMolfile(),
      energy: energy
    };
  }

  window.ensureOcl = ensureOcl;
  window.ensureOclResources = ensureOclResources;
  window.isOclReady = isOclReady;
  window.oclSmilesToMolfile = oclSmilesToMolfile;
  window.oclSmilesToMolfileSync = oclSmilesToMolfileSync;
  window.oclClean2dCurrentCanvas = oclClean2dCurrentCanvas;
  window.oclAnalyzeMolfile = oclAnalyzeMolfile;
  window.oclGetCachedAnalysisForCurrentCanvas = oclGetCachedAnalysisForCurrentCanvas;
  window.oclGetCachedSmilesForCurrentCanvas = oclGetCachedSmilesForCurrentCanvas;
  window.oclGenerate3dSdf = oclGenerate3dSdf;
})();
