"use strict";

/* =====================================================================
   OPENCHEMLIB (v9.x) LAZY-LOADED CHEMINFORMATICS BRIDGE
   Loaded on demand when entering Structure Builder or running an OCL op.
===================================================================== */
(function() {
  const OCL_CDN_URL = "https://cdn.jsdelivr.net/npm/openchemlib@9.26.0/+esm";
  let oclPromise = null;
  window.OCL = window.OCL || null;

  // Track last OCL analysis keyed by exact V2000 molfile snapshot to prevent stale reads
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
          oclPromise = null; // allow retry on reconnect
          throw err;
        });
    }
    return oclPromise;
  }

  function isOclReady() {
    return Boolean(window.OCL);
  }

  // Convert a SMILES string to a V2000 molfile with invented 2D coordinates
  async function oclSmilesToMolfile(smiles) {
    const clean = String(smiles || "").trim();
    if (!clean) return "";
    const OCL = await ensureOcl();
    const mol = OCL.Molecule.fromSmiles(clean);
    if (!mol || mol.getAllAtoms() === 0) throw new Error("Empty or invalid SMILES");
    mol.inventCoordinates();
    return mol.toMolfile();
  }

  // Synchronously build clean 2D coordinates when OCL is already loaded (no flicker)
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

  // Parse V2000 coordinates returned by mol.toMolfile()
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
      coords.push({ x: x, y: -y }); // flip Y to match canvas coordinates
    }
    return coords;
  }

  // Clean 2D layout in-place (preserves arrows, text labels, lone pairs, atom IDs, selection)
  async function oclClean2dCurrentCanvas() {
    if (!molState.atoms || molState.atoms.length < 2) return false;
    const snapshot = buildMolV2000Text();
    if (!snapshot) return false;

    const OCL = await ensureOcl();
    // Bail if canvas changed while OCL was downloading
    if (buildMolV2000Text() !== snapshot) return false;

    const mol = OCL.Molecule.fromMolfile(snapshot);
    if (!mol || mol.getAllAtoms() === 0) return false;
    mol.inventCoordinates();
    const cleanedCoords = parseV2000Coords(mol.toMolfile());

    // Fast path: update existing atoms in-place so annotations & lone pairs stay intact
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

    // Fallback if atom count changed unexpectedly
    const savedAnnos = molState.annotations.slice();
    const ok = importMolText(mol.toMolfile());
    if (ok && savedAnnos.length) {
      molState.annotations = savedAnnos;
      drawMolecule();
    }
    return ok;
  }

  // Compute canonical isomeric SMILES + core descriptors (no optional LogS/RotBonds/Stereo fields)
  async function oclAnalyzeMolfile(molfile) {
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
    const result = {
      isomericSmiles: mol.toIsomericSmiles(),
      logP: props.logP,
      tpsa: props.polarSurfaceArea,
      donors: props.donorCount,
      acceptors: props.acceptorCount
    };
    setBoundedOclCache(molfile, result);
    oclCache.lastMolfile = molfile;
    oclCache.lastResult = result;
    return result;
  }

  // Return cached canonical isomeric SMILES if it matches the exact current canvas
  function oclGetCachedSmilesForCurrentCanvas() {
    if (!molState.atoms.length) return "";
    const cur = buildMolV2000Text();
    if (cur && cur === oclCache.lastMolfile && oclCache.lastResult && oclCache.lastResult.isomericSmiles) {
      return oclCache.lastResult.isomericSmiles;
    }
    if (window.OCL && cur) {
      try {
        const mol = window.OCL.Molecule.fromMolfile(cur);
        if (mol && mol.getAllAtoms() > 0) {
          mol.ensureHelperArrays(window.OCL.Molecule.cHelperCIP);
          return mol.toIsomericSmiles();
        }
      } catch (e) {}
    }
    return "";
  }

  // Expose minimal global API for 01-core-and-home.js & 04-organic.js
  window.ensureOcl = ensureOcl;
  window.isOclReady = isOclReady;
  window.oclSmilesToMolfile = oclSmilesToMolfile;
  window.oclSmilesToMolfileSync = oclSmilesToMolfileSync;
  window.oclClean2dCurrentCanvas = oclClean2dCurrentCanvas;
  window.oclAnalyzeMolfile = oclAnalyzeMolfile;
  window.oclGetCachedSmilesForCurrentCanvas = oclGetCachedSmilesForCurrentCanvas;
})();
