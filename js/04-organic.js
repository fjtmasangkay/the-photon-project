"use strict";

  /* =====================================================================
     5. ORGANIC STRUCTURE BUILDER
  ===================================================================== */
  const VALENCES = { C: 4, N: 3, O: 2, S: 2, P: 3, F: 1, Cl: 1, Br: 1, I: 1, B: 3, Si: 4, Se: 2, Li: 1, Na: 1, K: 1, Mg: 2, Fe: 3, Cu: 2, Zn: 2, Pd: 2 };
  const ATOM_COLORS = {
    C: "#1e293b", N: "#2563eb", O: "#dc2626", S: "#d97706",
    P: "#ea580c", F: "#16a34a", Cl: "#15803d", Br: "#991b1b", I: "#6b21a8",
    B: "#be185d", Si: "#0284c7", Se: "#b45309", Fe: "#9a3412", Cu: "#0f766e"
  };
  const ATOM_COLORS_DARK = {
    C: "#e2e8f0", N: "#60a5fa", O: "#f87171", S: "#fbbf24",
    P: "#fb923c", F: "#4ade80", Cl: "#4ade80", Br: "#f87171", I: "#c084fc",
    B: "#f472b6", Si: "#38bdf8", Se: "#fbbf24", Fe: "#fdba74", Cu: "#2dd4bf"
  };

  const MOL_STAGE_W = 1600;
  const MOL_STAGE_H = 900;

  const molState = {
    atoms: [],
    bonds: [],
    annotations: [],
    tool: "atom:C",
    zoom: 1.0,
    dragStartAtomId: null,
    dragAnnoStart: null,
    lassoPoints: null,
    selectedAtomIds: [],
    lassoDragLast: null,
    panDragStart: null,
    pointerPos: null,
    textScriptMode: null,
    undoStack: [],
    redoStack: [],
    sideTab: "props",   // "props" | "spec"
    specMode: "sim",    // "sim" | "id"
    specType: "ir",     // "ir" | "hnmr" | "cnmr" | "ms"
    specHighlightVal: null,
    nmrFreqMHz: 400,         // 300 | 400 | 500 | 600
    nmrSolvent: "none",       // "none" | "cdcl3" | "dmso" | "d2o" | "cd3od"
    hnmrShowIntegral: true,   // overlay cumulative integration staircase
    cnmrDept135: false,        // phase CH3/CH up, CH2 down, hide Cq
    msUseExp: true,           // prefer MoNA experimental MS when available
    showCipLabels: false,    // Phase 4: toggle (R)/(S) & (E)/(Z) overlay on canvas
    cipLabels: { atoms: {}, bonds: {} }
  };

  const iupacLookupCache = {};
  let iupacLookupDebounce = null;
  let iupacLookupSeq = 0;
  let oclAnalyzeSeq = 0;

  function pushMolHistory() {
    molState.undoStack.push(JSON.stringify({
      atoms: molState.atoms,
      bonds: molState.bonds,
      annotations: molState.annotations
    }));
    if (molState.undoStack.length > 30) molState.undoStack.shift();
    molState.redoStack = [];
    updateUndoRedoButtons();
  }

  function updateUndoRedoButtons() {
    const u = document.getElementById("molUndoBtn");
    const r = document.getElementById("molRedoBtn");
    if (u) u.disabled = molState.undoStack.length === 0;
    if (r) r.disabled = molState.redoStack.length === 0;
  }

  function resizeMolCanvas() {
    const canvas = document.getElementById("molCanvas");
    const stage = document.getElementById("molCanvasStage");
    if (!canvas) return;
    const scaledW = Math.round(MOL_STAGE_W * molState.zoom);
    const scaledH = Math.round(MOL_STAGE_H * molState.zoom);
    if (stage) {
      stage.style.width = scaledW + "px";
      stage.style.height = scaledH + "px";
    }
    canvas.width = scaledW;
    canvas.height = scaledH;
    canvas.style.width = scaledW + "px";
    canvas.style.height = scaledH + "px";
  }

  function centerMolViewport() {
    const scroller = document.getElementById("molCanvasScroller");
    if (!scroller) return;
    let targetX = (MOL_STAGE_W / 2) * molState.zoom;
    let targetY = (MOL_STAGE_H / 2) * molState.zoom;
    if (molState.atoms.length > 0) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      molState.atoms.forEach(function(a) {
        if (a.x < minX) minX = a.x;
        if (a.x > maxX) maxX = a.x;
        if (a.y < minY) minY = a.y;
        if (a.y > maxY) maxY = a.y;
      });
      targetX = ((minX + maxX) / 2) * molState.zoom;
      targetY = ((minY + maxY) / 2) * molState.zoom;
    }
    scroller.scrollLeft = Math.max(0, targetX - scroller.clientWidth / 2);
    scroller.scrollTop = Math.max(0, targetY - scroller.clientHeight / 2);
  }

  function autoAlignStructure() {
    if (molState.atoms.length < 2) return;
    if (typeof window.oclClean2dCurrentCanvas === "function") {
      window.oclClean2dCurrentCanvas()
        .then(function(ok) {
          if (ok) {
            showPhotonToast("2D layout cleaned (OpenChemLib)");
          } else {
            autoAlignStructureLegacy();
          }
        })
        .catch(function() {
          autoAlignStructureLegacy();
        });
      return;
    }
    autoAlignStructureLegacy();
  }

  function autoAlignStructureLegacy() {
    if (molState.atoms.length < 2) return;
    pushMolHistory();
    const BOND_LEN = 50;
    const atomMap = {};
    const adj = {};
    molState.atoms.forEach(function(a) {
      atomMap[a.id] = a;
      adj[a.id] = [];
    });
    molState.bonds.forEach(function(b) {
      if (adj[b.a] && adj[b.b]) {
        adj[b.a].push(b.b);
        adj[b.b].push(b.a);
      }
    });

    const visited = new Set();
    molState.atoms.forEach(function(root) {
      if (visited.has(root.id)) return;
      visited.add(root.id);
      const queue = [{ id: root.id, parentId: null, incomingAngle: null }];

      while (queue.length > 0) {
        const curr = queue.shift();
        const currAtom = atomMap[curr.id];
        const neighbors = (adj[curr.id] || []).filter(function(nid) { return !visited.has(nid); });
        if (neighbors.length === 0) continue;

        neighbors.sort(function(idA, idB) {
          const angA = Math.atan2(atomMap[idA].y - currAtom.y, atomMap[idA].x - currAtom.x);
          const angB = Math.atan2(atomMap[idB].y - currAtom.y, atomMap[idB].x - currAtom.x);
          return angA - angB;
        });

        neighbors.forEach(function(nid, idx) {
          visited.add(nid);
          const nbAtom = atomMap[nid];
          const rawAng = Math.atan2(nbAtom.y - currAtom.y, nbAtom.x - currAtom.x);
          let snappedAng = Math.round(rawAng / (Math.PI / 6)) * (Math.PI / 6);

          if (curr.incomingAngle !== null) {
            const backAng = curr.incomingAngle + Math.PI;
            const diff = Math.atan2(Math.sin(snappedAng - backAng), Math.cos(snappedAng - backAng));
            if (Math.abs(diff) < 0.2) {
              snappedAng += (idx % 2 === 0 ? 1 : -1) * (Math.PI / 3);
            }
          }

          nbAtom.x = currAtom.x + BOND_LEN * Math.cos(snappedAng);
          nbAtom.y = currAtom.y + BOND_LEN * Math.sin(snappedAng);
          queue.push({ id: nid, parentId: curr.id, incomingAngle: snappedAng });
        });
      }
    });

    drawMolecule();
  }

  function stampRing(cx, cy, mode, anchorAtom) {
    const baseId = molState.atoms.reduce(function(m, a) { return Math.max(m, a.id); }, 0) + 1;
    let centerX = cx, centerY = cy;
    const isNaph = mode === "naphthalene";
    const sideMap = { cyclopropane: 3, cyclobutane: 4, cyclopentane: 5, cycloheptane: 7 };
    const sides = isNaph ? 10 : (sideMap[mode] || 6);
    const r = isNaph ? 42 : (sides <= 4 ? 38 : (sides === 5 ? 42 : (sides === 7 ? 50 : 46)));

    if (anchorAtom) {
      let avgDx = 0, avgDy = 0;
      molState.bonds.forEach(function(b) {
        const otherId = b.a === anchorAtom.id ? b.b : (b.b === anchorAtom.id ? b.a : null);
        if (otherId) {
          const other = molState.atoms.find(function(a) { return a.id === otherId; });
          if (other) { avgDx += (anchorAtom.x - other.x); avgDy += (anchorAtom.y - other.y); }
        }
      });
      const ang = (avgDx === 0 && avgDy === 0) ? -Math.PI / 6 : Math.atan2(avgDy, avgDx);
      centerX = anchorAtom.x + (46 + r * (isNaph ? 1.5 : 1)) * Math.cos(ang);
      centerY = anchorAtom.y + (46 + r * (isNaph ? 1.5 : 1)) * Math.sin(ang);
    }

    if (isNaph) {
      const d = r * Math.sqrt(3) / 2;
      const coords = [
        [-d, -r], [0, -r / 2], [0, r / 2], [-d, r], [-2 * d, r / 2], [-2 * d, -r / 2],
        [d, -r], [2 * d, -r / 2], [2 * d, r / 2], [d, r]
      ];
      coords.forEach(function(pt, i) {
        molState.atoms.push({ id: baseId + i, element: "C", x: centerX + pt[0], y: centerY + pt[1], charge: 0, lonePairs: 0 });
      });
      [
        [1, 2, 2], [0, 1, 1], [2, 3, 1], [3, 4, 2], [4, 5, 1], [5, 0, 2],
        [1, 6, 1], [6, 7, 2], [7, 8, 1], [8, 9, 2], [9, 2, 1]
      ].forEach(function(nb) {
        molState.bonds.push({ a: baseId + nb[0], b: baseId + nb[1], order: nb[2] });
      });
    } else {
      for (let i = 0; i < sides; i++) {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / sides;
        const elem = (mode === "pyridine" && i === 3) ? "N" : "C";
        molState.atoms.push({
          id: baseId + i, element: elem,
          x: centerX + r * Math.cos(angle), y: centerY + r * Math.sin(angle),
          charge: 0, lonePairs: elem === "N" ? 1 : 0
        });
      }
      for (let i = 0; i < sides; i++) {
        let order = 1;
        if ((mode === "benzene" || mode === "pyridine") && i % 2 === 0) order = 2;
        if (mode === "cyclohexene" && i === 0) order = 2;
        molState.bonds.push({ a: baseId + i, b: baseId + ((i + 1) % sides), order: order });
      }
    }

    if (anchorAtom) {
      let closestId = baseId, minD = Infinity;
      for (let i = 0; i < sides; i++) {
        if (isNaph && (i === 1 || i === 2)) continue;
        const ra = molState.atoms[molState.atoms.length - sides + i];
        const d = Math.hypot(ra.x - anchorAtom.x, ra.y - anchorAtom.y);
        if (d < minD) { minD = d; closestId = ra.id; }
      }
      molState.bonds.push({ a: anchorAtom.id, b: closestId, order: 1 });
    }
  }

  function transformMolAtoms(mode) {
    if (!molState.atoms.length) return;
    const targets = molState.selectedAtomIds.length
      ? molState.atoms.filter(function(a) { return molState.selectedAtomIds.indexOf(a.id) !== -1; })
      : molState.atoms;
    if (!targets.length) return;
    pushMolHistory();
    let cx = 0, cy = 0;
    targets.forEach(function(a) { cx += a.x; cy += a.y; });
    cx /= targets.length; cy /= targets.length;
    if (mode === "flipH") {
      targets.forEach(function(a) { a.x = 2 * cx - a.x; });
    } else if (mode === "flipV") {
      targets.forEach(function(a) { a.y = 2 * cy - a.y; });
    } else if (mode === "rot30") {
      const rad = Math.PI / 6, cosA = Math.cos(rad), sinA = Math.sin(rad);
      targets.forEach(function(a) {
        const dx = a.x - cx, dy = a.y - cy;
        a.x = cx + dx * cosA - dy * sinA;
        a.y = cy + dx * sinA + dy * cosA;
      });
    }
    drawMolecule();
  }

  function buildMolV2000Text() {
    if (!molState.atoms.length) return "";
    const idToIdx = {};
    let cx = 0, cy = 0;
    molState.atoms.forEach(function(a, i) { idToIdx[a.id] = i + 1; cx += a.x; cy += a.y; });
    cx /= molState.atoms.length; cy /= molState.atoms.length;
    function padL(v, w) { const s = String(v); return s.length >= w ? s.slice(0, w) : " ".repeat(w - s.length) + s; }
    function padR(v, w) { const s = String(v); return s.length >= w ? s.slice(0, w) : s + " ".repeat(w - s.length); }
    const lines = [
      (document.getElementById("iupacNameOut").textContent || "PhotonStructure").slice(0, 60),
      "  Photon2D          2D", "",
      padL(molState.atoms.length, 3) + padL(molState.bonds.length, 3) + "  0  0  0  0  0  0  0  0999 V2000"
    ];
    const charges = [];
    molState.atoms.forEach(function(a, i) {
      const x = ((a.x - cx) / 33).toFixed(4), y = (-(a.y - cy) / 33).toFixed(4);
      const chgCode = a.charge ? (4 - Math.max(-3, Math.min(3, a.charge))) : 0;
      if (a.charge) charges.push([i + 1, a.charge]);
      lines.push(padL(x, 10) + padL(y, 10) + "    0.0000 " + padR(a.element, 3) + " 0" + padL(chgCode, 3) + "  0  0  0  0  0  0  0  0  0  0");
    });
    molState.bonds.forEach(function(b) {
      const ord = typeof b.order === "number" ? b.order : 1;
      const stereo = b.order === "wedge" ? 1 : (b.order === "dash" ? 6 : 0);
      lines.push(padL(idToIdx[b.a], 3) + padL(idToIdx[b.b], 3) + padL(ord, 3) + padL(stereo, 3) + "  0  0  0");
    });
    if (charges.length) {
      lines.push("M  CHG" + padL(Math.min(8, charges.length), 3) + charges.slice(0, 8).map(function(c) { return padL(c[0], 4) + padL(c[1], 4); }).join(""));
    }
    lines.push("M  END");
    return lines.join("\n");
  }

  function downloadTextBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }

  function getMolExportSlug() {
    return (document.getElementById("iupacNameOut").textContent || "structure")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "structure";
  }

  function exportStructureMol() {
    const txt = buildMolV2000Text();
    if (txt) downloadTextBlob(txt, "photon-" + getMolExportSlug() + ".mol", "chemical/x-mdl-molfile;charset=utf-8");
  }

  function exportStructureSdf() {
    const mol = buildMolV2000Text();
    if (!mol) return;
    const sdf = [
      mol,
      "> <IUPAC_NAME>\n" + (document.getElementById("iupacNameOut").textContent || "—"),
      "> <SMILES>\n" + (buildFullCanvasSmiles() || "—"),
      "> <FORMULA>\n" + (document.getElementById("molFormulaOut").textContent || "—"),
      "> <MOLECULAR_WEIGHT>\n" + (document.getElementById("molMassOut").textContent || "—"),
      "> <IHD>\n" + (document.getElementById("molIhdOut").textContent || "0"),
      "$$$$"
    ].join("\n\n");
    downloadTextBlob(sdf, "photon-" + getMolExportSlug() + ".sdf", "chemical/x-mdl-sdfile;charset=utf-8");
  }

  function exportStructureXyz() {
    const sdf3d = buildFallback3dSdfFromGraph();
    if (!sdf3d) return;
    const lines = sdf3d.split(/\r?\n/);
    const nAtoms = parseInt((lines[3] || "").slice(0, 3).trim(), 10);
    if (!(nAtoms > 0)) return;
    const xyzLines = [String(nAtoms), (document.getElementById("iupacNameOut").textContent || "Photon3D") + " — VSEPR 3D Coordinates (Angstroms)"];
    for (let i = 4; i < 4 + nAtoms && i < lines.length; i++) {
      const x = lines[i].slice(0, 10).trim(), y = lines[i].slice(10, 20).trim(), z = lines[i].slice(20, 30).trim(), el = lines[i].slice(31, 34).trim();
      xyzLines.push(el.padEnd(3, " ") + " " + x.padStart(11, " ") + " " + y.padStart(11, " ") + " " + z.padStart(11, " "));
    }
    downloadTextBlob(xyzLines.join("\n"), "photon-" + getMolExportSlug() + ".xyz", "chemical/x-xyz;charset=utf-8");
  }

  function exportStructureSmi() {
    const smi = buildFullCanvasSmiles();
    if (!smi) return;
    const title = (document.getElementById("iupacNameOut").textContent || "structure").replace(/\s+/g, "_");
    downloadTextBlob(smi + "\t" + title + "\n", "photon-" + getMolExportSlug() + ".smi", "chemical/x-daylight-smiles;charset=utf-8");
  }

  function exportStructureJson() {
    if (!molState.atoms.length && !molState.annotations.length) return;
    const payload = JSON.stringify({
      format: "photon-scheme-v1",
      atoms: molState.atoms,
      bonds: molState.bonds,
      annotations: molState.annotations
    }, null, 2);
    downloadTextBlob(payload, "photon-" + getMolExportSlug() + ".json", "application/json;charset=utf-8");
  }

  function exportStructureSvg(isTransparent) {
    if (!molState.atoms.length && !molState.annotations.length) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    molState.atoms.forEach(function(a) {
      if (a.x < minX) minX = a.x; if (a.x > maxX) maxX = a.x;
      if (a.y < minY) minY = a.y; if (a.y > maxY) maxY = a.y;
    });
    molState.annotations.forEach(function(an) {
      [an.x1, an.x2 !== undefined ? an.x2 : an.x1].forEach(function(vx) { if (vx < minX) minX = vx; if (vx > maxX) maxX = vx; });
      [an.y1, an.y2 !== undefined ? an.y2 : an.y1].forEach(function(vy) { if (vy < minY) minY = vy; if (vy > maxY) maxY = vy; });
    });
    const pad = 40;
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(MOL_STAGE_W, maxX + pad); maxY = Math.min(MOL_STAGE_H, maxY + pad);
    const w = Math.max(160, Math.round(maxX - minX)), h = Math.max(120, Math.round(maxY - minY));
    const atomMap = {}, bondOrderSum = {};
    molState.atoms.forEach(function(a) { atomMap[a.id] = a; bondOrderSum[a.id] = 0; });
    molState.bonds.forEach(function(b) {
      const ord = typeof b.order === "number" ? b.order : 1;
      bondOrderSum[b.a] = (bondOrderSum[b.a] || 0) + ord;
      bondOrderSum[b.b] = (bondOrderSum[b.b] || 0) + ord;
    });
    const adj = {};
    let molCx = 0, molCy = 0;
    molState.atoms.forEach(function(a) { adj[a.id] = []; molCx += a.x; molCy += a.y; });
    if (molState.atoms.length) { molCx /= molState.atoms.length; molCy /= molState.atoms.length; }
    molState.bonds.forEach(function(b) {
      if (adj[b.a] && adj[b.b]) {
        const ord = typeof b.order === "number" ? b.order : 1;
        adj[b.a].push({ to: b.b, order: ord });
        adj[b.b].push({ to: b.a, order: ord });
      }
    });
    const parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="' + minX.toFixed(1) + " " + minY.toFixed(1) + " " + w + " " + h + '">'];
    if (!isTransparent) parts.push('<rect x="' + minX.toFixed(1) + '" y="' + minY.toFixed(1) + '" width="' + w + '" height="' + h + '" fill="#ffffff"/>');
    molState.bonds.forEach(function(b) {
      const a1 = atomMap[b.a], a2 = atomMap[b.b];
      if (!a1 || !a2) return;
      const dx = a2.x - a1.x, dy = a2.y - a1.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      if (b.order === 1) parts.push('<line x1="' + a1.x.toFixed(1) + '" y1="' + a1.y.toFixed(1) + '" x2="' + a2.x.toFixed(1) + '" y2="' + a2.y.toFixed(1) + '" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round"/>');
      else if (b.order === 2) {
        const o = 3.5;
        parts.push('<line x1="' + (a1.x + nx * o).toFixed(1) + '" y1="' + (a1.y + ny * o).toFixed(1) + '" x2="' + (a2.x + nx * o).toFixed(1) + '" y2="' + (a2.y + ny * o).toFixed(1) + '" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>');
        parts.push('<line x1="' + (a1.x - nx * o).toFixed(1) + '" y1="' + (a1.y - ny * o).toFixed(1) + '" x2="' + (a2.x - nx * o).toFixed(1) + '" y2="' + (a2.y - ny * o).toFixed(1) + '" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>');
      } else if (b.order === 3) {
        const o = 4.5;
        parts.push('<line x1="' + a1.x.toFixed(1) + '" y1="' + a1.y.toFixed(1) + '" x2="' + a2.x.toFixed(1) + '" y2="' + a2.y.toFixed(1) + '" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>');
        parts.push('<line x1="' + (a1.x + nx * o).toFixed(1) + '" y1="' + (a1.y + ny * o).toFixed(1) + '" x2="' + (a2.x + nx * o).toFixed(1) + '" y2="' + (a2.y + ny * o).toFixed(1) + '" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>');
        parts.push('<line x1="' + (a1.x - nx * o).toFixed(1) + '" y1="' + (a1.y - ny * o).toFixed(1) + '" x2="' + (a2.x - nx * o).toFixed(1) + '" y2="' + (a2.y - ny * o).toFixed(1) + '" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>');
      } else if (b.order === "wedge") {
        parts.push('<polygon points="' + a1.x.toFixed(1) + "," + a1.y.toFixed(1) + " " + (a2.x + nx * 5.5).toFixed(1) + "," + (a2.y + ny * 5.5).toFixed(1) + " " + (a2.x - nx * 5.5).toFixed(1) + "," + (a2.y - ny * 5.5).toFixed(1) + '" fill="#0f172a"/>');
      } else if (b.order === "dash") {
        for (let s = 1; s <= 6; s++) {
          const t = s / 7, hw = 5.5 * t, px = a1.x + dx * t, py = a1.y + dy * t;
          parts.push('<line x1="' + (px + nx * hw).toFixed(1) + '" y1="' + (py + ny * hw).toFixed(1) + '" x2="' + (px - nx * hw).toFixed(1) + '" y2="' + (py - ny * hw).toFixed(1) + '" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>');
        }
      }
    });
    molState.annotations.forEach(function(an) {
      if (an.type === "text") {
        parts.push('<text x="' + an.x1.toFixed(1) + '" y="' + an.y1.toFixed(1) + '" font-family="Inter,sans-serif" font-size="14" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="#0f172a">' + String(an.text).replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</text>");
      } else if (an.type === "bracket") {
        const x0 = Math.min(an.x1, an.x2), x1 = Math.max(an.x1, an.x2), y0 = Math.min(an.y1, an.y2), y1 = Math.max(an.y1, an.y2);
        parts.push('<path d="M' + (x0 + 10) + "," + y0 + " L" + x0 + "," + y0 + " L" + x0 + "," + y1 + " L" + (x0 + 10) + "," + y1 + " M" + (x1 - 10) + "," + y0 + " L" + x1 + "," + y0 + " L" + x1 + "," + y1 + " L" + (x1 - 10) + "," + y1 + '" fill="none" stroke="#0f172a" stroke-width="2.2"/>');
      } else if (an.type === "arrow" && an.style === "curved") {
        const dx = an.x2 - an.x1, dy = an.y2 - an.y1, len = Math.hypot(dx, dy) || 1;
        const cx = (an.x1 + an.x2) / 2 + (-dy / len) * (len * 0.36), cy = (an.y1 + an.y2) / 2 + (dx / len) * (len * 0.36);
        const tLen = Math.hypot(an.x2 - cx, an.y2 - cy) || 1, ux = (an.x2 - cx) / tLen, uy = (an.y2 - cy) / tLen, nx = -uy, ny = ux;
        parts.push('<path d="M' + an.x1.toFixed(1) + "," + an.y1.toFixed(1) + " Q" + cx.toFixed(1) + "," + cy.toFixed(1) + " " + an.x2.toFixed(1) + "," + an.y2.toFixed(1) + '" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>');
        parts.push('<polyline points="' + (an.x2 - ux * 10 + nx * 6).toFixed(1) + "," + (an.y2 - uy * 10 + ny * 6).toFixed(1) + " " + an.x2.toFixed(1) + "," + an.y2.toFixed(1) + " " + (an.x2 - ux * 10 - nx * 6).toFixed(1) + "," + (an.y2 - uy * 10 - ny * 6).toFixed(1) + '" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>');
      } else if (an.type === "arrow") {
        const dx = an.x2 - an.x1, dy = an.y2 - an.y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
        parts.push('<line x1="' + an.x1.toFixed(1) + '" y1="' + an.y1.toFixed(1) + '" x2="' + an.x2.toFixed(1) + '" y2="' + an.y2.toFixed(1) + '" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>');
        parts.push('<polyline points="' + (an.x2 - ux * 10 + nx * 6).toFixed(1) + "," + (an.y2 - uy * 10 + ny * 6).toFixed(1) + " " + an.x2.toFixed(1) + "," + an.y2.toFixed(1) + " " + (an.x2 - ux * 10 - nx * 6).toFixed(1) + "," + (an.y2 - uy * 10 - ny * 6).toFixed(1) + '" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>');
      }
    });
    molState.atoms.forEach(function(a) {
      const used = bondOrderSum[a.id] || 0, charge = a.charge || 0;
        let labelSpec = null;
      if (a.element !== "C" || used <= 1 || molState.atoms.length === 1 || charge !== 0) {
        labelSpec = getAtomLabelParts(a, bondOrderSum, adj, atomMap);
        const elemHalf = (labelSpec.elem.length * 4.8);
        const approxW = Math.max(11, labelSpec.text.length * 8.4);
        const drawX = labelSpec.reverse ? (a.x + elemHalf) : (a.x - elemHalf);
        const boxLeft = labelSpec.reverse ? (drawX - approxW) : drawX;
        const anchor = labelSpec.reverse ? "end" : "start";
        if (!isTransparent) {
          parts.push('<rect x="' + (boxLeft - 2.5).toFixed(1) + '" y="' + (a.y - 7.5).toFixed(1) + '" width="' + (approxW + 5).toFixed(1) + '" height="15" rx="4" fill="#ffffff"/>');
        }
        const col = a.element === "C" ? "#0f172a" : (ATOM_COLORS[a.element] || "#dc2626");
        parts.push('<text x="' + drawX.toFixed(1) + '" y="' + a.y.toFixed(1) + '" font-family="Inter,sans-serif" font-size="14" font-weight="700" text-anchor="' + anchor + '" dominant-baseline="central" fill="' + col + '">' + labelSpec.text + "</text>");
      }
      if ((a.lonePairs || 0) > 0) {
        computeLonePairCoords(a, a.lonePairs, adj, atomMap, labelSpec, molCx, molCy).forEach(function(pt) {
          parts.push('<circle cx="' + pt[0].toFixed(1) + '" cy="' + pt[1].toFixed(1) + '" r="1.65" fill="#b45309"/>');
          parts.push('<circle cx="' + pt[2].toFixed(1) + '" cy="' + pt[3].toFixed(1) + '" r="1.65" fill="#b45309"/>');
        });
      }
    });
    parts.push("</svg>");
    downloadTextBlob(parts.join(""), "photon-" + getMolExportSlug() + (isTransparent ? "-transparent" : "") + ".svg", "image/svg+xml;charset=utf-8");
  }
          
  function attachFunctionalGroup(anchorAtom, fgKey) {
    const L = 46;
    let nextId = molState.atoms.reduce(function(m, a) { return Math.max(m, a.id); }, 0) + 1;
    let avgDx = 0, avgDy = 0;
    molState.bonds.forEach(function(b) {
      const otherId = b.a === anchorAtom.id ? b.b : (b.b === anchorAtom.id ? b.a : null);
      if (otherId) {
        const other = molState.atoms.find(function(a) { return a.id === otherId; });
        if (other) { avgDx += (anchorAtom.x - other.x); avgDy += (anchorAtom.y - other.y); }
      }
    });
    const baseAng = (avgDx === 0 && avgDy === 0) ? -Math.PI / 6 : Math.atan2(avgDy, avgDx);
    const ux = Math.cos(baseAng), uy = Math.sin(baseAng);
    const px = -uy, py = ux;

    function addAt(el, x, y, charge, lp) {
      const id = nextId++;
      molState.atoms.push({ id: id, element: el, x: x, y: y, charge: charge || 0, lonePairs: lp || 0 });
      return id;
    }

    if (fgKey === "OH") {
      const oId = addAt("O", anchorAtom.x + ux * L, anchorAtom.y + uy * L, 0, 2);
      molState.bonds.push({ a: anchorAtom.id, b: oId, order: 1 });
    } else if (fgKey === "NH2") {
      const nId = addAt("N", anchorAtom.x + ux * L, anchorAtom.y + uy * L, 0, 1);
      molState.bonds.push({ a: anchorAtom.id, b: nId, order: 1 });
    } else if (fgKey === "CN") {
      const cId = addAt("C", anchorAtom.x + ux * L, anchorAtom.y + uy * L);
      const nId = addAt("N", anchorAtom.x + ux * 2 * L, anchorAtom.y + uy * 2 * L, 0, 1);
      molState.bonds.push({ a: anchorAtom.id, b: cId, order: 1 }, { a: cId, b: nId, order: 3 });
    } else if (fgKey === "CHO") {
      const cId = addAt("C", anchorAtom.x + ux * L, anchorAtom.y + uy * L);
      const oId = addAt("O", anchorAtom.x + ux * 1.6 * L + px * 0.7 * L, anchorAtom.y + uy * 1.6 * L + py * 0.7 * L, 0, 2);
      molState.bonds.push({ a: anchorAtom.id, b: cId, order: 1 }, { a: cId, b: oId, order: 2 });
    } else if (fgKey === "COOH") {
      const cId = addAt("C", anchorAtom.x + ux * L, anchorAtom.y + uy * L);
      const o1 = addAt("O", anchorAtom.x + ux * 1.5 * L + px * 0.8 * L, anchorAtom.y + uy * 1.5 * L + py * 0.8 * L, 0, 2);
      const o2 = addAt("O", anchorAtom.x + ux * 1.5 * L - px * 0.8 * L, anchorAtom.y + uy * 1.5 * L - py * 0.8 * L, 0, 2);
      molState.bonds.push({ a: anchorAtom.id, b: cId, order: 1 }, { a: cId, b: o1, order: 2 }, { a: cId, b: o2, order: 1 });
    } else if (fgKey === "COCH3") {
      const c1 = addAt("C", anchorAtom.x + ux * L, anchorAtom.y + uy * L);
      const o1 = addAt("O", anchorAtom.x + ux * 1.5 * L + px * 0.8 * L, anchorAtom.y + uy * 1.5 * L + py * 0.8 * L, 0, 2);
      const c2 = addAt("C", anchorAtom.x + ux * 1.5 * L - px * 0.8 * L, anchorAtom.y + uy * 1.5 * L - py * 0.8 * L);
      molState.bonds.push({ a: anchorAtom.id, b: c1, order: 1 }, { a: c1, b: o1, order: 2 }, { a: c1, b: c2, order: 1 });
    } else if (fgKey === "OCH3") {
      const o1 = addAt("O", anchorAtom.x + ux * L, anchorAtom.y + uy * L, 0, 2);
      const c1 = addAt("C", anchorAtom.x + ux * 1.8 * L + px * 0.5 * L, anchorAtom.y + uy * 1.8 * L + py * 0.5 * L);
      molState.bonds.push({ a: anchorAtom.id, b: o1, order: 1 }, { a: o1, b: c1, order: 1 });
    } else if (fgKey === "NO2") {
      const nId = addAt("N", anchorAtom.x + ux * L, anchorAtom.y + uy * L, 1, 0);
      const o1 = addAt("O", anchorAtom.x + ux * 1.5 * L + px * 0.8 * L, anchorAtom.y + uy * 1.5 * L + py * 0.8 * L, 0, 2);
      const o2 = addAt("O", anchorAtom.x + ux * 1.5 * L - px * 0.8 * L, anchorAtom.y + uy * 1.5 * L - py * 0.8 * L, -1, 3);
      molState.bonds.push({ a: anchorAtom.id, b: nId, order: 1 }, { a: nId, b: o1, order: 2 }, { a: nId, b: o2, order: 1 });
    } else if (fgKey === "SO3H") {
      const sId = addAt("S", anchorAtom.x + ux * L, anchorAtom.y + uy * L);
      const o1 = addAt("O", anchorAtom.x + ux * 1.2 * L + px * 0.9 * L, anchorAtom.y + uy * 1.2 * L + py * 0.9 * L);
      const o2 = addAt("O", anchorAtom.x + ux * 1.2 * L - px * 0.9 * L, anchorAtom.y + uy * 1.2 * L - py * 0.9 * L);
      const o3 = addAt("O", anchorAtom.x + ux * 2.0 * L, anchorAtom.y + uy * 2.0 * L);
      molState.bonds.push({ a: anchorAtom.id, b: sId, order: 1 }, { a: sId, b: o1, order: 2 }, { a: sId, b: o2, order: 2 }, { a: sId, b: o3, order: 1 });
    } else if (fgKey === "SH") {
      const sId = addAt("S", anchorAtom.x + ux * L, anchorAtom.y + uy * L, 0, 2);
      molState.bonds.push({ a: anchorAtom.id, b: sId, order: 1 });
    } else if (fgKey === "CF3") {
      const cId = addAt("C", anchorAtom.x + ux * L, anchorAtom.y + uy * L);
      const f1 = addAt("F", anchorAtom.x + ux * 1.55 * L + px * 0.78 * L, anchorAtom.y + uy * 1.55 * L + py * 0.78 * L, 0, 3);
      const f2 = addAt("F", anchorAtom.x + ux * 1.55 * L - px * 0.78 * L, anchorAtom.y + uy * 1.55 * L - py * 0.78 * L, 0, 3);
      const f3 = addAt("F", anchorAtom.x + ux * 1.95 * L, anchorAtom.y + uy * 1.95 * L, 0, 3);
      molState.bonds.push({ a: anchorAtom.id, b: cId, order: 1 }, { a: cId, b: f1, order: 1 }, { a: cId, b: f2, order: 1 }, { a: cId, b: f3, order: 1 });
    } else if (fgKey === "Ph") {
      const ringCenter = { x: anchorAtom.x + ux * (L + 46), y: anchorAtom.y + uy * (L + 46) };
      const startRingId = nextId;
      stampRing(ringCenter.x, ringCenter.y, "benzene");
      let closestId = startRingId, minD = Infinity;
      for (let k = startRingId; k < startRingId + 6; k++) {
        const ra = molState.atoms.find(function(a) { return a.id === k; });
        const d = Math.hypot(ra.x - anchorAtom.x, ra.y - anchorAtom.y);
        if (d < minD) { minD = d; closestId = k; }
      }
      molState.bonds.push({ a: anchorAtom.id, b: closestId, order: 1 });
    }
  }

  function loadMolPreset(name) {
    pushMolHistory();
    const cx = MOL_STAGE_W / 2, cy = MOL_STAGE_H / 2, L = 50;
    molState.atoms = [];
    molState.bonds = [];
    molState.annotations = [];
    molState.selectedAtomIds = [];

    if (name === "ethanol") {
      molState.atoms = [
        { id: 1, element: "C", x: cx - L, y: cy + 12, charge: 0, lonePairs: 0 },
        { id: 2, element: "C", x: cx, y: cy - 16, charge: 0, lonePairs: 0 },
        { id: 3, element: "O", x: cx + L, y: cy + 12, charge: 0, lonePairs: 2 }
      ];
      molState.bonds = [{ a: 1, b: 2, order: 1 }, { a: 2, b: 3, order: 1 }];
    } else if (name === "acetic") {
      molState.atoms = [
        { id: 1, element: "C", x: cx - L, y: cy + 15, charge: 0, lonePairs: 0 },
        { id: 2, element: "C", x: cx, y: cy - 12, charge: 0, lonePairs: 0 },
        { id: 3, element: "O", x: cx, y: cy - 12 - L, charge: 0, lonePairs: 2 },
        { id: 4, element: "O", x: cx + L, y: cy + 15, charge: 0, lonePairs: 2 }
      ];
      molState.bonds = [{ a: 1, b: 2, order: 1 }, { a: 2, b: 3, order: 2 }, { a: 2, b: 4, order: 1 }];
    } else if (name === "butanone") {
      molState.atoms = [
        { id: 1, element: "C", x: cx - 1.5 * L, y: cy + 15, charge: 0, lonePairs: 0 },
        { id: 2, element: "C", x: cx - 0.5 * L, y: cy - 12, charge: 0, lonePairs: 0 },
        { id: 3, element: "O", x: cx - 0.5 * L, y: cy - 12 - L, charge: 0, lonePairs: 2 },
        { id: 4, element: "C", x: cx + 0.5 * L, y: cy + 15, charge: 0, lonePairs: 0 },
        { id: 5, element: "C", x: cx + 1.5 * L, y: cy - 12, charge: 0, lonePairs: 0 }
      ];
      molState.bonds = [{ a: 1, b: 2, order: 1 }, { a: 2, b: 3, order: 2 }, { a: 2, b: 4, order: 1 }, { a: 4, b: 5, order: 1 }];
    } else if (name === "chlorobutane") {
      molState.atoms = [
        { id: 1, element: "C", x: cx - 1.5 * L, y: cy + 15, charge: 0, lonePairs: 0 },
        { id: 2, element: "C", x: cx - 0.5 * L, y: cy - 12, charge: 0, lonePairs: 0 },
        { id: 3, element: "Cl", x: cx - 0.5 * L, y: cy - 12 - L, charge: 0, lonePairs: 3 },
        { id: 4, element: "C", x: cx + 0.5 * L, y: cy + 15, charge: 0, lonePairs: 0 },
        { id: 5, element: "C", x: cx + 1.5 * L, y: cy - 12, charge: 0, lonePairs: 0 }
      ];
      molState.bonds = [{ a: 1, b: 2, order: 1 }, { a: 2, b: 3, order: "wedge" }, { a: 2, b: 4, order: 1 }, { a: 4, b: 5, order: 1 }];
    } else if (name === "benzene" || name === "phenol") {
      stampRing(cx, cy, "benzene");
      if (name === "phenol") {
        const topAtom = molState.atoms[0];
        const newId = molState.atoms.length + 1;
        molState.atoms.push({ id: newId, element: "O", x: topAtom.x, y: topAtom.y - L, charge: 0, lonePairs: 2 });
        molState.bonds.push({ a: topAtom.id, b: newId, order: 1 });
      }
    } else if (name === "aspirin") {
      stampRing(cx - 35, cy, "benzene");
      molState.atoms.push(
        { id: 7, element: "C", x: cx - 35, y: cy - 92, charge: 0, lonePairs: 0 },
        { id: 8, element: "O", x: cx - 75, y: cy - 115, charge: 0, lonePairs: 2 },
        { id: 9, element: "O", x: cx + 5, y: cy - 115, charge: 0, lonePairs: 2 },
        { id: 10, element: "O", x: cx + 45, y: cy - 23, charge: 0, lonePairs: 2 },
        { id: 11, element: "C", x: cx + 85, y: cy, charge: 0, lonePairs: 0 },
        { id: 12, element: "O", x: cx + 85, y: cy + 46, charge: 0, lonePairs: 2 },
        { id: 13, element: "C", x: cx + 125, y: cy - 23, charge: 0, lonePairs: 0 }
      );
      molState.bonds.push(
        { a: 1, b: 7, order: 1 }, { a: 7, b: 8, order: 2 }, { a: 7, b: 9, order: 1 },
        { a: 2, b: 10, order: 1 }, { a: 10, b: 11, order: 1 }, { a: 11, b: 12, order: 2 }, { a: 11, b: 13, order: 1 }
      );
    } else if (name === "caffeine") {
      const ox = cx - 240, oy = cy - 190;
      molState.atoms = [
        { id: 1, element: "N", x: ox + 180, y: oy + 170, charge: 0, lonePairs: 1 },  // N1 (CH3)
        { id: 2, element: "C", x: ox + 220, y: oy + 147, charge: 0, lonePairs: 0 },  // C6 (=O)
        { id: 3, element: "C", x: ox + 260, y: oy + 170, charge: 0, lonePairs: 0 },  // C5 (fused)
        { id: 4, element: "C", x: ox + 260, y: oy + 216, charge: 0, lonePairs: 0 },  // C4 (fused)
        { id: 5, element: "N", x: ox + 220, y: oy + 239, charge: 0, lonePairs: 1 },  // N3 (CH3)
        { id: 6, element: "C", x: ox + 180, y: oy + 216, charge: 0, lonePairs: 0 },  // C2 (=O)
        { id: 7, element: "O", x: ox + 220, y: oy + 102, charge: 0, lonePairs: 2 },  // =O on C6
        { id: 8, element: "O", x: ox + 140, y: oy + 239, charge: 0, lonePairs: 2 },  // =O on C2
        { id: 9, element: "N", x: ox + 304, y: oy + 156, charge: 0, lonePairs: 1 },  // N7 (CH3)
        { id: 10, element: "C", x: ox + 330, y: oy + 193, charge: 0, lonePairs: 0 }, // C8 (H)
        { id: 11, element: "N", x: ox + 304, y: oy + 230, charge: 0, lonePairs: 1 }, // N9
        { id: 12, element: "C", x: ox + 140, y: oy + 147, charge: 0, lonePairs: 0 }, // CH3 on N1
        { id: 13, element: "C", x: ox + 220, y: oy + 285, charge: 0, lonePairs: 0 }, // CH3 on N3
        { id: 14, element: "C", x: ox + 318, y: oy + 112, charge: 0, lonePairs: 0 }  // CH3 on N7
      ];
      molState.bonds = [
        { a: 1, b: 2, order: 1 }, { a: 2, b: 3, order: 1 }, { a: 3, b: 4, order: 2 },
        { a: 4, b: 5, order: 1 }, { a: 5, b: 6, order: 1 }, { a: 6, b: 1, order: 1 },
        { a: 2, b: 7, order: 2 }, { a: 6, b: 8, order: 2 }, { a: 3, b: 9, order: 1 },
        { a: 9, b: 10, order: 1 }, { a: 10, b: 11, order: 2 }, { a: 11, b: 4, order: 1 },
        { a: 1, b: 12, order: 1 }, { a: 5, b: 13, order: 1 }, { a: 9, b: 14, order: 1 }
      ];
    }
    centerMolViewport();
    drawMolecule();
    analyzeMolecule();
  }

  function importMolText(molText) {
    const lines = String(molText || "").replace(/\r\n/g, "\n").split("\n");
    let cIdx = lines.findIndex(function(l) { return /V2000/i.test(l); });
    if (cIdx === -1) cIdx = 3;
    const cLine = lines[cIdx] || "";
    let nAtoms = parseInt(cLine.slice(0, 3).trim(), 10), nBonds = parseInt(cLine.slice(3, 6).trim(), 10);
    if (isNaN(nAtoms) || isNaN(nBonds)) {
      const toks = cLine.trim().split(/\s+/);
      nAtoms = parseInt(toks[0], 10); nBonds = parseInt(toks[1], 10);
    }
    if (!(nAtoms > 0)) return false;

    const rawAtoms = [], idxMap = {};
    let nextId = 1;
    for (let i = 1; i <= nAtoms && cIdx + i < lines.length; i++) {
      const ln = lines[cIdx + i];
      let x, y, elem, chgCode = 0;
      if (ln.length >= 34) {
        x = parseFloat(ln.slice(0, 10)); y = parseFloat(ln.slice(10, 20));
        elem = ln.slice(31, 34).trim(); chgCode = parseInt(ln.slice(36, 39).trim(), 10) || 0;
      } else {
        const p = ln.trim().split(/\s+/);
        x = parseFloat(p[0]); y = parseFloat(p[1]); elem = p[3] || "C";
      }
      if (!Number.isFinite(x) || !Number.isFinite(y) || !elem) continue;
      if (elem === "H") { idxMap[i] = null; continue; }
      const normEl = elem[0].toUpperCase() + (elem[1] ? elem[1].toLowerCase() : "");
      const charge = (chgCode >= 1 && chgCode <= 7 && chgCode !== 4) ? (4 - chgCode) : 0;
      const id = nextId++; idxMap[i] = id;
      rawAtoms.push({ id: id, element: ELEMENT_BY_SYMBOL[normEl] ? normEl : "C", x: x, y: -y, charge: charge, lonePairs: 0 });
    }
    if (!rawAtoms.length) return false;

    const rawBonds = [];
    for (let b = 1; b <= nBonds && cIdx + nAtoms + b < lines.length; b++) {
      const ln = lines[cIdx + nAtoms + b];
      let a1 = parseInt(ln.slice(0, 3).trim(), 10), a2 = parseInt(ln.slice(3, 6).trim(), 10);
      let ord = parseInt(ln.slice(6, 9).trim(), 10) || 1, stereo = parseInt(ln.slice(9, 12).trim(), 10) || 0;
      if (isNaN(a1) || isNaN(a2)) {
        const p = ln.trim().split(/\s+/);
        a1 = parseInt(p[0], 10); a2 = parseInt(p[1], 10); ord = parseInt(p[2], 10) || 1; stereo = parseInt(p[3], 10) || 0;
      }
      if (idxMap[a1] && idxMap[a2] && idxMap[a1] !== idxMap[a2]) {
        const finalOrd = stereo === 1 ? "wedge" : ((stereo === 6 || stereo === 4) ? "dash" : Math.max(1, Math.min(3, ord)));
        rawBonds.push({ a: idxMap[a1], b: idxMap[a2], order: finalOrd });
      }
    }

    lines.slice(cIdx + nAtoms + nBonds + 1).forEach(function(ln) {
      if (ln.indexOf("M  CHG") === 0) {
        const toks = ln.slice(6).trim().split(/\s+/).map(Number), cnt = toks[0] || 0;
        for (let k = 0; k < cnt; k++) {
          const idTarget = idxMap[toks[1 + k * 2]], val = toks[2 + k * 2];
          const at = rawAtoms.find(function(a) { return a.id === idTarget; });
          if (at && Number.isFinite(val)) at.charge = val;
        }
      }
    });

    let avgBond = 0, bondCnt = 0;
    const atomLookup = {};
    rawAtoms.forEach(function(a) { atomLookup[a.id] = a; });
    rawBonds.forEach(function(b) {
      const a1 = atomLookup[b.a], a2 = atomLookup[b.b];
      if (a1 && a2) { avgBond += Math.hypot(a2.x - a1.x, a2.y - a1.y); bondCnt++; }
    });
    const meanLen = bondCnt ? (avgBond / bondCnt) : 1.5;
    const scale = meanLen > 0 && meanLen < 12 ? (50 / meanLen) : 1.0;

    let sx = 0, sy = 0;
    rawAtoms.forEach(function(a) { a.x *= scale; a.y *= scale; sx += a.x; sy += a.y; });
    const dx = MOL_STAGE_W / 2 - sx / rawAtoms.length, dy = MOL_STAGE_H / 2 - sy / rawAtoms.length;
    rawAtoms.forEach(function(a) { a.x += dx; a.y += dy; });

    pushMolHistory();
    molState.atoms = rawAtoms; molState.bonds = rawBonds; molState.annotations = []; molState.selectedAtomIds = [];
    centerMolViewport(); drawMolecule(); analyzeMolecule();
    return true;
  }

  function importXyzText(xyzText) {
    const lines = String(xyzText || "").replace(/\r\n/g, "\n").trim().split("\n");
    const n = parseInt((lines[0] || "").trim(), 10);
    if (!(n > 0) || lines.length < 3) return false;
    const atoms = [];
    let nextId = 1;
    for (let i = 2; i < Math.min(lines.length, 2 + n); i++) {
      const p = lines[i].trim().split(/\s+/);
      if (p.length < 4) continue;
      const elem = p[0][0].toUpperCase() + (p[0][1] ? p[0][1].toLowerCase() : "");
      if (elem === "H") continue;
      const x = parseFloat(p[1]), y = parseFloat(p[2]), z = parseFloat(p[3]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      atoms.push({ id: nextId++, element: ELEMENT_BY_SYMBOL[elem] ? elem : "C", x3: x, y3: y, z3: z || 0, x: x * 33, y: -y * 33, charge: 0, lonePairs: 0 });
    }
    if (!atoms.length) return false;
    const bonds = [];
    for (let i = 0; i < atoms.length; i++) {
      for (let j = i + 1; j < atoms.length; j++) {
        const d3 = Math.hypot(atoms[i].x3 - atoms[j].x3, atoms[i].y3 - atoms[j].y3, atoms[i].z3 - atoms[j].z3);
        const maxD = 1.25 * ((COV_RADII_3D[atoms[i].element] || 0.77) + (COV_RADII_3D[atoms[j].element] || 0.77));
        if (d3 > 0.4 && d3 <= maxD) bonds.push({ a: atoms[i].id, b: atoms[j].id, order: 1 });
      }
    }
    let sx = 0, sy = 0;
    atoms.forEach(function(a) { delete a.x3; delete a.y3; delete a.z3; sx += a.x; sy += a.y; });
    const dx = MOL_STAGE_W / 2 - sx / atoms.length, dy = MOL_STAGE_H / 2 - sy / atoms.length;
    atoms.forEach(function(a) { a.x += dx; a.y += dy; });

    pushMolHistory();
    molState.atoms = atoms; molState.bonds = bonds; molState.annotations = []; molState.selectedAtomIds = [];
    centerMolViewport(); drawMolecule(); analyzeMolecule();
    return true;
  }

  async function importStructureFileText(rawText, fileName) {
    const text = String(rawText || "").trim();
    if (!text) return;
    const ext = (fileName || "").toLowerCase().split(".").pop();
    if (ext === "json" || text.startsWith("{")) {
      try {
        const obj = JSON.parse(text);
        if (Array.isArray(obj.atoms) && Array.isArray(obj.bonds)) {
          pushMolHistory();
          molState.atoms = obj.atoms; molState.bonds = obj.bonds;
          molState.annotations = Array.isArray(obj.annotations) ? obj.annotations : [];
          molState.selectedAtomIds = [];
          centerMolViewport(); drawMolecule(); analyzeMolecule();
          return;
        }
      } catch (e) {}
    }
    if (ext === "mol" || ext === "sdf" || /V2000/i.test(text)) { if (importMolText(text)) return; }
    if (ext === "xyz" || (/^\d+\s*\n/.test(text) && !/V2000/i.test(text))) { if (importXyzText(text)) return; }
    if (text.indexOf("InChI=") === 0) {
      try {
        const resp = await fetch("https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/inchi/property/IsomericSMILES,CanonicalSMILES/JSON", {
          method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: "inchi=" + encodeURIComponent(text)
        });
        if (resp.ok) {
          const data = await resp.json();
          const p = data?.PropertyTable?.Properties?.[0];
          const smi = p && (p.IsomericSMILES || p.CanonicalSMILES || p.ConnectivitySMILES);
          if (smi) { importSmilesOrFormula(smi); return; }
        }
      } catch (e) {}
    }
    const firstLine = text.split(/\r?\n/).map(function(l) { return l.trim(); }).filter(Boolean)[0] || text;
    importSmilesOrFormula(firstLine.split(/\s+/)[0]);
  }
  
  function importSmilesOrFormula(raw) {
    const text = raw.trim();
    if (!text) return;
    if (text.indexOf("InChI=") === 0 || text.startsWith("{") || /V2000/i.test(text)) {
      importStructureFileText(text, "");
      return;
    }
    pushMolHistory();
    molState.atoms = [];
    molState.bonds = [];
    molState.annotations = [];
    molState.selectedAtomIds = [];

    if (/^c1ccccc1O$/i.test(text)) { loadMolPreset("phenol"); return; }
    if (/^c1ccccc1$/i.test(text)) { loadMolPreset("benzene"); return; }

    const cx = MOL_STAGE_W / 2, cy = MOL_STAGE_H / 2, L = 48;

    // 1. Detect pure molecular formula (e.g., C4H10, C2H6O) vs SMILES
    const elemTokens = text.match(/[A-Z][a-z]?/g) || [];
    const hasUniqueElems = elemTokens.length > 0 && new Set(elemTokens).size === elemTokens.length;
    const isPlainFormula =
      /^[A-Z][a-z]?\d*(?:[A-Z][a-z]?\d*)*$/.test(text) &&
      /[A-Z][a-z]?\d+/.test(text) &&
      (text.indexOf("H") !== -1 || (hasUniqueElems && !/1.*1/.test(text)));

    if (isPlainFormula && parseSubCounts(text)) {
      const counts = parseSubCounts(text);
      let x = cx - 90, prevId = null, nextId = 1;
      Object.keys(counts).forEach(function(sym) {
        if (sym === "H") return;
        const n = Math.min(16, Math.round(counts[sym]));
        for (let k = 0; k < n; k++) {
          const id = nextId++;
          const yOff = id % 2 === 0 ? -14 : 14;
          molState.atoms.push({ id: id, element: sym, x: x, y: cy + yOff, charge: 0, lonePairs: 0 });
          if (prevId !== null) molState.bonds.push({ a: prevId, b: id, order: 1 });
          prevId = id;
          x += L;
        }
      });
      centerMolViewport();
      drawMolecule();
      analyzeMolecule();
      return;
    }

    // 1b. Prefer OpenChemLib for SMILES parsing & 2D coordinate invention (stereo/rings/fused)
    if (typeof window.oclSmilesToMolfileSync === "function" && window.isOclReady && window.isOclReady()) {
      const syncMolfile = window.oclSmilesToMolfileSync(text);
      if (syncMolfile && importMolText(syncMolfile)) return;
    } else if (typeof window.oclSmilesToMolfile === "function") {
      window.oclSmilesToMolfile(text)
        .then(function(molfile) {
          if (molfile && importMolText(molfile)) return;
          importSmilesOrFormulaFallback(text);
        })
        .catch(function() {
          importSmilesOrFormulaFallback(text);
        });
      return;
    }
    importSmilesOrFormulaFallback(text);
  }

  function importSmilesOrFormulaFallback(text) {
    const cx = MOL_STAGE_W / 2, cy = MOL_STAGE_H / 2, L = 48;
    molState.atoms = [];
    molState.bonds = [];
    molState.annotations = [];
    molState.selectedAtomIds = [];

    // 2. Full SMILES Parser (rings, branches, aromatic atoms, brackets, disconnected fragments)
    const parsedAtoms = [];
    const parsedBonds = [];
    const ringMap = {};
    const branchStack = [];
    let prevId = null;
    let nextOrder = 1;
    let nextId = 1;
    let i = 0;

    function addBondIfNew(aId, bId, order) {
      if (!aId || !bId || aId === bId) return;
      const exists = parsedBonds.some(function(b) {
        return (b.a === aId && b.b === bId) || (b.a === bId && b.b === aId);
      });
      if (!exists) parsedBonds.push({ a: aId, b: bId, order: order });
    }

    while (i < text.length) {
      const ch = text[i];

      if (ch === "=") { nextOrder = 2; i++; continue; }
      if (ch === "#") { nextOrder = 3; i++; continue; }
      if (ch === "-" || ch === ":" || ch === "/" || ch === "\\") { nextOrder = 1; i++; continue; }
      if (ch === ".") { prevId = null; nextOrder = 1; i++; continue; }
      if (ch === "(") { branchStack.push({ id: prevId, order: nextOrder }); nextOrder = 1; i++; continue; }
      if (ch === ")") {
        const st = branchStack.pop();
        if (st) { prevId = st.id; nextOrder = 1; }
        i++;
        continue;
      }

      // Ring closure digits: 1-9 or %10-%99
      if (/\d/.test(ch) || (ch === "%" && i + 2 < text.length && /\d\d/.test(text.slice(i + 1, i + 3)))) {
        let ringKey;
        if (ch === "%") {
          ringKey = text.slice(i + 1, i + 3);
          i += 3;
        } else {
          ringKey = ch;
          i++;
        }
        if (prevId !== null) {
          if (ringMap[ringKey]) {
            const open = ringMap[ringKey];
            const bondOrd = nextOrder !== 1 ? nextOrder : open.order;
            addBondIfNew(open.atomId, prevId, bondOrd);
            delete ringMap[ringKey];
          } else {
            ringMap[ringKey] = { atomId: prevId, order: nextOrder };
          }
        }
        nextOrder = 1;
        continue;
      }

      // Bracket atom: e.g. [NH4+], [O-], [Fe+2], [nH], [13C]
      if (ch === "[") {
        const endIdx = text.indexOf("]", i);
        if (endIdx === -1) { i++; continue; }
        const inner = text.slice(i + 1, endIdx);
        i = endIdx + 1;

        const m = inner.match(/^\d*([A-Za-z][a-z]?)(?:H\d*)?([+-]\d*|\+\+|\-\-)?/);
        if (!m) continue;
        const rawSym = m[1];
        const isArom = rawSym === rawSym.toLowerCase();
        const elem = rawSym[0].toUpperCase() + (rawSym[1] ? rawSym[1].toLowerCase() : "");
        if (!ELEMENT_BY_SYMBOL[elem]) continue;

        let charge = 0;
        if (m[2]) {
          if (m[2] === "++") charge = 2;
          else if (m[2] === "--") charge = -2;
          else {
            const sign = m[2][0] === "-" ? -1 : 1;
            const mag = m[2].length > 1 ? parseInt(m[2].slice(1), 10) : 1;
            charge = sign * (isNaN(mag) ? 1 : mag);
          }
        }

        const id = nextId++;
        parsedAtoms.push({ id: id, element: elem, x: 0, y: 0, charge: charge, lonePairs: 0, isAromatic: isArom });
        if (prevId !== null) addBondIfNew(prevId, id, nextOrder);
        prevId = id;
        nextOrder = 1;
        continue;
      }

      // Standard organic subset or aromatic lowercase atom
      if (/[A-Za-z]/.test(ch)) {
        let elem = "";
        let isArom = false;

        if (ch >= "a" && ch <= "z") {
          // Aromatic single-letter atoms: b, c, n, o, p, s
          isArom = true;
          elem = ch.toUpperCase();
          i++;
        } else {
          elem = ch;
          if (i + 1 < text.length && /[a-z]/.test(text[i + 1])) {
            const two = ch + text[i + 1];
            // Only treat as 2-letter symbol if it's a valid element (e.g., Cl, Br, Si, Na)
            if (ELEMENT_BY_SYMBOL[two]) {
              elem = two;
              i += 2;
            } else {
              i++;
            }
          } else {
            i++;
          }
        }

        if (elem === "H") continue;
        if (!ELEMENT_BY_SYMBOL[elem]) elem = "C";

        const id = nextId++;
        parsedAtoms.push({ id: id, element: elem, x: 0, y: 0, charge: 0, lonePairs: 0, isAromatic: isArom });
        if (prevId !== null) addBondIfNew(prevId, id, nextOrder);
        prevId = id;
        nextOrder = 1;
        continue;
      }

      i++;
    }

    if (parsedAtoms.length === 0) return;

    // 3. Kekulize aromatic bonds (assign alternating double bonds in aromatic rings)
    const aromUsed = new Set();
    parsedBonds.forEach(function(b) {
      if (b.order === 2) { aromUsed.add(b.a); aromUsed.add(b.b); }
    });
    const atomById = {};
    parsedAtoms.forEach(function(a) { atomById[a.id] = a; });

    parsedBonds.forEach(function(b) {
      const a1 = atomById[b.a], a2 = atomById[b.b];
      if (b.order === 1 && a1 && a2 && a1.isAromatic && a2.isAromatic && !aromUsed.has(b.a) && !aromUsed.has(b.b)) {
        b.order = 2;
        aromUsed.add(b.a);
        aromUsed.add(b.b);
      }
    });

    // 4. Deterministic 2D tree seed + spring relaxation so rings & branches form cleanly
    const adj = {};
    parsedAtoms.forEach(function(a) { adj[a.id] = []; });
    parsedBonds.forEach(function(b) {
      adj[b.a].push(b.b);
      adj[b.b].push(b.a);
    });

    const placed = new Set();
    let compOffsetX = 0;
    parsedAtoms.forEach(function(root) {
      if (placed.has(root.id)) return;
      root.x = cx + compOffsetX;
      root.y = cy;
      placed.add(root.id);
      const q = [{ id: root.id, angle: -Math.PI / 6 }];
      while (q.length > 0) {
        const cur = q.shift();
        const curAtom = atomById[cur.id];
        const kids = adj[cur.id].filter(function(nid) { return !placed.has(nid); });
        kids.forEach(function(kidId, kIdx) {
          placed.add(kidId);
          const ang = cur.angle + (kIdx === 0 ? (cur.id % 2 === 0 ? Math.PI / 3 : -Math.PI / 3) : (kIdx * (2 * Math.PI / Math.max(3, kids.length + 1))));
          atomById[kidId].x = curAtom.x + L * Math.cos(ang);
          atomById[kidId].y = curAtom.y + L * Math.sin(ang);
          q.push({ id: kidId, angle: ang });
        });
      }
      compOffsetX += 180;
    });

    // Build 2-hop pairs for natural ~120° bond angles
    const twoHopPairs = [];
    const bondedSet = new Set();
    parsedBonds.forEach(function(b) {
      bondedSet.add(Math.min(b.a, b.b) + "_" + Math.max(b.a, b.b));
    });
    parsedAtoms.forEach(function(mid) {
      const nbs = adj[mid.id];
      for (let p = 0; p < nbs.length; p++) {
        for (let q = p + 1; q < nbs.length; q++) {
          const u = Math.min(nbs[p], nbs[q]), v = Math.max(nbs[p], nbs[q]);
          if (!bondedSet.has(u + "_" + v)) twoHopPairs.push([u, v]);
        }
      }
    });

    const disp = {};
    for (let iter = 0; iter < 160; iter++) {
      parsedAtoms.forEach(function(a) { disp[a.id] = { x: 0, y: 0 }; });

      // Repulsion between non-bonded atoms
      for (let u = 0; u < parsedAtoms.length; u++) {
        for (let v = u + 1; v < parsedAtoms.length; v++) {
          const a1 = parsedAtoms[u], a2 = parsedAtoms[v];
          const dx = a1.x - a2.x, dy = a1.y - a2.y;
          const d = Math.hypot(dx, dy) || 0.1;
          if (d < 95) {
            const f = 900 / (d * d);
            const fx = (dx / d) * f, fy = (dy / d) * f;
            disp[a1.id].x += fx; disp[a1.id].y += fy;
            disp[a2.id].x -= fx; disp[a2.id].y -= fy;
          }
        }
      }

      // 1-2 bond springs -> target length L
      parsedBonds.forEach(function(b) {
        const a1 = atomById[b.a], a2 = atomById[b.b];
        const dx = a2.x - a1.x, dy = a2.y - a1.y;
        const d = Math.hypot(dx, dy) || 0.1;
        const f = 0.25 * (d - L);
        const fx = (dx / d) * f, fy = (dy / d) * f;
        disp[a1.id].x += fx; disp[a1.id].y += fy;
        disp[a2.id].x -= fx; disp[a2.id].y -= fy;
      });

      // 1-3 angle springs -> target distance ~L*1.7
      twoHopPairs.forEach(function(pair) {
        const a1 = atomById[pair[0]], a2 = atomById[pair[1]];
        const dx = a2.x - a1.x, dy = a2.y - a1.y;
        const d = Math.hypot(dx, dy) || 0.1;
        const target13 = L * 1.68;
        const f = 0.14 * (d - target13);
        const fx = (dx / d) * f, fy = (dy / d) * f;
        disp[a1.id].x += fx; disp[a1.id].y += fy;
        disp[a2.id].x -= fx; disp[a2.id].y -= fy;
      });

      const damp = 0.65 * (1 - iter / 200);
      parsedAtoms.forEach(function(a) {
        const dx = disp[a.id].x, dy = disp[a.id].y;
        const mag = Math.hypot(dx, dy) || 1;
        const stepCap = Math.min(mag, 12) * damp;
        a.x += (dx / mag) * stepCap;
        a.y += (dy / mag) * stepCap;
      });
    }

    // Recenter molecule on stage
    let sumX = 0, sumY = 0;
    parsedAtoms.forEach(function(a) { sumX += a.x; sumY += a.y; });
    const shiftX = cx - sumX / parsedAtoms.length;
    const shiftY = cy - sumY / parsedAtoms.length;
    parsedAtoms.forEach(function(a) {
      a.x += shiftX;
      a.y += shiftY;
      delete a.isAromatic;
    });

    molState.atoms = parsedAtoms;
    molState.bonds = parsedBonds;

    centerMolViewport();
    drawMolecule();
    analyzeMolecule();
  }

  function findAtomNear(x, y, radius) {
    for (let i = molState.atoms.length - 1; i >= 0; i--) {
      const a = molState.atoms[i];
      if (Math.hypot(a.x - x, a.y - y) <= radius) return a;
    }
    return null;
  }

  function findBondNear(x, y, thresh) {
    const atomMap = {};
    molState.atoms.forEach(function(a) { atomMap[a.id] = a; });
    for (let i = 0; i < molState.bonds.length; i++) {
      const b = molState.bonds[i];
      const a1 = atomMap[b.a], a2 = atomMap[b.b];
      if (!a1 || !a2) continue;
      const dx = a2.x - a1.x, dy = a2.y - a1.y;
      const len2 = dx * dx + dy * dy;
      if (len2 === 0) continue;
      const t = Math.max(0.15, Math.min(0.85, ((x - a1.x) * dx + (y - a1.y) * dy) / len2));
      const px = a1.x + t * dx, py = a1.y + t * dy;
      if (Math.hypot(px - x, py - y) <= thresh) return b;
    }
    return null;
  }

  function findAnnotationNear(x, y, thresh) {
    for (let i = molState.annotations.length - 1; i >= 0; i--) {
      const an = molState.annotations[i];
      const mx = (an.x1 + (an.x2 || an.x1)) / 2;
      const my = (an.y1 + (an.y2 || an.y1)) / 2;
      if (Math.hypot(mx - x, my - y) <= thresh) return an;
    }
    return null;
  }

  function addOrUpdateBond(idA, idB, order) {
    if (idA === idB) return;
    const existing = molState.bonds.find(function(b) {
      return (b.a === idA && b.b === idB) || (b.a === idB && b.b === idA);
    });
    if (existing) existing.order = order;
    else molState.bonds.push({ a: idA, b: idB, order: order });
  }

  function pointInPolygon(pt, vs) {
    let inside = false;
    for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
      const xi = vs[i].x, yi = vs[i].y;
      const xj = vs[j].x, yj = vs[j].y;
      const intersect = ((yi > pt.y) !== (yj > pt.y)) && (pt.x < (xj - xi) * (pt.y - yi) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function getAtomLabelParts(a, bondOrderSum, adj, atomMap) {
    const used = bondOrderSum[a.id] || 0;
    const charge = a.charge || 0;
    const impH = calcImplicitH(a.element, used, charge);
    const hStr = impH > 0 ? ("H" + (impH > 1 ? toSubscriptStr(String(impH)) : "")) : "";
    let chargeStr = "";
    if (charge > 0) chargeStr = (charge > 1 ? toSuperscriptStr(String(charge)) : "") + "⁺";
    if (charge < 0) chargeStr = (Math.abs(charge) > 1 ? toSuperscriptStr(String(Math.abs(charge))) : "") + "⁻";

    const nbs = adj[a.id] || [];
    let reverse = false;
    if (nbs.length === 1 && (hStr || chargeStr)) {
      const nb = atomMap[nbs[0].to];
      if (nb) {
        const dx = nb.x - a.x, dy = nb.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        // Bond enters from the right -> flip label so the heavy atom touches the bond
        if (dx / len > 0.25) reverse = true;
      }
    }
    return {
      text: reverse ? (chargeStr + hStr + a.element) : (a.element + hStr + chargeStr),
      elem: a.element,
      hStr: hStr,
      reverse: reverse
    };
  }

  function normAngle(ang) {
    let v = ang % (Math.PI * 2);
    if (v < 0) v += Math.PI * 2;
    return v;
  }

  function angDist(a, b) {
    const d = Math.abs(normAngle(a) - normAngle(b));
    return Math.min(d, Math.PI * 2 - d);
  }

  function computeLonePairCoords(a, lpCount, adj, atomMap, labelInfo, molCx, molCy) {
    const lp = Math.min(4, lpCount || 0);
    if (lp <= 0) return [];
    const nbs = adj[a.id] || [];
    const blocked = [];
    nbs.forEach(function(e) {
      const nb = atomMap[e.to];
      if (nb) blocked.push(normAngle(Math.atan2(nb.y - a.y, nb.x - a.x)));
    });
    // Also discourage placing lone pairs directly on top of implicit H text (e.g. OH / HO)
    if (labelInfo && labelInfo.hStr && nbs.length <= 1) {
      blocked.push(labelInfo.reverse ? Math.PI : 0);
    }

    let angles = [];
    const bondOnly = nbs.map(function(e) {
      const nb = atomMap[e.to];
      return nb ? normAngle(Math.atan2(nb.y - a.y, nb.x - a.x)) : 0;
    }).sort(function(x, y) { return x - y; });

    if (bondOnly.length === 0) {
      angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI].slice(0, lp);
    } else if (bondOnly.length === 1 && !(labelInfo && labelInfo.hStr)) {
      const opp = normAngle(bondOnly[0] + Math.PI);
      if (lp === 1) angles = [opp];
      else if (lp === 2) angles = [opp - Math.PI * 55 / 180, opp + Math.PI * 55 / 180];
      else if (lp === 3) angles = [opp - Math.PI / 2, opp, opp + Math.PI / 2];
      else angles = [opp - Math.PI * 3 / 4, opp - Math.PI / 4, opp + Math.PI / 4, opp + Math.PI * 3 / 4];
    } else {
      const refAngles = (blocked.length ? blocked : bondOnly).slice().sort(function(x, y) { return x - y; });
      const gaps = [];
      for (let i = 0; i < refAngles.length; i++) {
        const start = refAngles[i];
        const end = (i === refAngles.length - 1) ? (refAngles[0] + Math.PI * 2) : refAngles[i + 1];
        gaps.push({ start: start, span: end - start, mid: normAngle(start + (end - start) / 2) });
      }
      const outAng = (molCx !== undefined && molCy !== undefined)
        ? normAngle(Math.atan2(a.y - molCy, a.x - molCx))
        : null;
      gaps.sort(function(g1, g2) {
        if (Math.abs(g2.span - g1.span) > 0.14) return g2.span - g1.span;
        if (outAng !== null) return angDist(g1.mid, outAng) - angDist(g2.mid, outAng);
        return 0;
      });
      const best = gaps[0];
      if (lp === 1) {
        angles = [best.mid];
      } else if (lp === 2 && best.span >= Math.PI * 0.72) {
        angles = [best.start + best.span / 3, best.start + (2 * best.span) / 3];
      } else {
        const occupied = blocked.slice();
        for (let k = 0; k < lp; k++) {
          let bestA = 0, bestScore = -1;
          for (let s = 0; s < 72; s++) {
            const cand = (s * Math.PI * 2) / 72;
            let minD = Infinity;
            occupied.forEach(function(oa) { minD = Math.min(minD, angDist(cand, oa)); });
            const tieBias = outAng !== null ? (0.04 * (Math.PI - angDist(cand, outAng))) : 0;
            if (minD + tieBias > bestScore) { bestScore = minD + tieBias; bestA = cand; }
          }
          angles.push(bestA);
          occupied.push(bestA);
        }
      }
    }

    const dist = 10.5;
    const halfSep = 2.55;
    return angles.map(function(ang) {
      const cx = a.x + Math.cos(ang) * dist;
      const cy = a.y + Math.sin(ang) * dist;
      const tx = -Math.sin(ang) * halfSep;
      const ty = Math.cos(ang) * halfSep;
      return [cx + tx, cy + ty, cx - tx, cy - ty];
    });
  }

  function drawMolecule() {
    const canvas = document.getElementById("molCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.scale(molState.zoom, molState.zoom);

    ctx.fillStyle = ptState.darkMode ? "rgba(148,163,184,0.14)" : "rgba(100,116,139,0.16)";
    for (let gx = 24; gx < MOL_STAGE_W; gx += 28) {
      for (let gy = 24; gy < MOL_STAGE_H; gy += 28) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const atomMap = {};
    const bondOrderSum = {};
    molState.atoms.forEach(function(a) {
      atomMap[a.id] = a;
      bondOrderSum[a.id] = 0;
    });
    molState.bonds.forEach(function(b) {
      const numOrder = typeof b.order === "number" ? b.order : 1;
      bondOrderSum[b.a] = (bondOrderSum[b.a] || 0) + numOrder;
      bondOrderSum[b.b] = (bondOrderSum[b.b] || 0) + numOrder;
    });
    const adj = {};
    let molCx = 0, molCy = 0;
    molState.atoms.forEach(function(a) { adj[a.id] = []; molCx += a.x; molCy += a.y; });
    if (molState.atoms.length) { molCx /= molState.atoms.length; molCy /= molState.atoms.length; }
    molState.bonds.forEach(function(b) {
      if (adj[b.a] && adj[b.b]) {
        const ord = typeof b.order === "number" ? b.order : 1;
        adj[b.a].push({ to: b.b, order: ord });
        adj[b.b].push({ to: b.a, order: ord });
      }
    });

    const strokeCol = ptState.darkMode ? "#e2e8f0" : "#1e293b";
    ctx.strokeStyle = strokeCol;
    ctx.fillStyle = strokeCol;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";

    molState.bonds.forEach(function(b) {
      const a1 = atomMap[b.a], a2 = atomMap[b.b];
      if (!a1 || !a2) return;
      const dx = a2.x - a1.x, dy = a2.y - a1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;

      if (b.order === 1) {
        ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke();
      } else if (b.order === 2) {
        const off = 3.5;
        ctx.beginPath();
        ctx.moveTo(a1.x + nx * off, a1.y + ny * off); ctx.lineTo(a2.x + nx * off, a2.y + ny * off);
        ctx.moveTo(a1.x - nx * off, a1.y - ny * off); ctx.lineTo(a2.x - nx * off, a2.y - ny * off);
        ctx.stroke();
      } else if (b.order === 3) {
        const off = 4.5;
        ctx.beginPath();
        ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y);
        ctx.moveTo(a1.x + nx * off, a1.y + ny * off); ctx.lineTo(a2.x + nx * off, a2.y + ny * off);
        ctx.moveTo(a1.x - nx * off, a1.y - ny * off); ctx.lineTo(a2.x - nx * off, a2.y - ny * off);
        ctx.stroke();
      } else if (b.order === "wedge") {
        ctx.beginPath();
        ctx.moveTo(a1.x, a1.y);
        ctx.lineTo(a2.x + nx * 5.5, a2.y + ny * 5.5);
        ctx.lineTo(a2.x - nx * 5.5, a2.y - ny * 5.5);
        ctx.closePath();
        ctx.fill();
      } else if (b.order === "dash") {
        const steps = 6;
        for (let s = 1; s <= steps; s++) {
          const t = s / (steps + 1);
          const halfW = 5.5 * t;
          const px = a1.x + dx * t, py = a1.y + dy * t;
          ctx.beginPath();
          ctx.moveTo(px + nx * halfW, py + ny * halfW);
          ctx.lineTo(px - nx * halfW, py - ny * halfW);
          ctx.stroke();
        }
      }
    });

    molState.annotations.forEach(function(an) {
      if (an.type === "text") {
        ctx.font = "700 14px 'IBM Plex Sans', sans-serif";
        ctx.fillStyle = ptState.darkMode ? "#f8fafc" : "#0f172a";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(an.text, an.x1, an.y1);
      } else if (an.type === "bracket") {
        const minX = Math.min(an.x1, an.x2), maxX = Math.max(an.x1, an.x2);
        const minY = Math.min(an.y1, an.y2), maxY = Math.max(an.y1, an.y2);
        const arm = 10;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(minX + arm, minY); ctx.lineTo(minX, minY); ctx.lineTo(minX, maxY); ctx.lineTo(minX + arm, maxY);
        ctx.moveTo(maxX - arm, minY); ctx.lineTo(maxX, minY); ctx.lineTo(maxX, maxY); ctx.lineTo(maxX - arm, maxY);
        ctx.stroke();
      } else if (an.type === "arrow") {
        const dx = an.x2 - an.x1, dy = an.y2 - an.y1;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len, uy = dy / len;
        const nx = -uy, ny = ux;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.2;
        if (an.style === "equilibrium") {
          ctx.beginPath();
          ctx.moveTo(an.x1 + nx * 3, an.y1 + ny * 3); ctx.lineTo(an.x2 + nx * 3, an.y2 + ny * 3);
          ctx.lineTo(an.x2 - ux * 9 + nx * 8, an.y2 - uy * 9 + ny * 8);
          ctx.moveTo(an.x2 - nx * 3, an.y2 - ny * 3); ctx.lineTo(an.x1 - nx * 3, an.y1 - ny * 3);
          ctx.lineTo(an.x1 + ux * 9 - nx * 8, an.y1 + uy * 9 - ny * 8);
          ctx.stroke();
        } else if (an.style === "retro") {
          ctx.beginPath();
          ctx.moveTo(an.x1 + nx * 3, an.y1 + ny * 3); ctx.lineTo(an.x2 - ux * 8 + nx * 3, an.y2 - uy * 8 + ny * 3);
          ctx.moveTo(an.x1 - nx * 3, an.y1 - ny * 3); ctx.lineTo(an.x2 - ux * 8 - nx * 3, an.y2 - uy * 8 - ny * 3);
          ctx.moveTo(an.x2 - ux * 11 + nx * 8, an.y2 - uy * 11 + ny * 8);
          ctx.lineTo(an.x2, an.y2);
          ctx.lineTo(an.x2 - ux * 11 - nx * 8, an.y2 - uy * 11 - ny * 8);
          ctx.stroke();
        } else if (an.style === "curved") {
          const cx = (an.x1 + an.x2) / 2 + nx * (len * 0.36);
          const cy = (an.y1 + an.y2) / 2 + ny * (len * 0.36);
          const tLen = Math.hypot(an.x2 - cx, an.y2 - cy) || 1;
          const tux = (an.x2 - cx) / tLen, tuy = (an.y2 - cy) / tLen, tnx = -tuy, tny = tux;
          ctx.beginPath();
          ctx.moveTo(an.x1, an.y1);
          ctx.quadraticCurveTo(cx, cy, an.x2, an.y2);
          ctx.moveTo(an.x2 - tux * 10 + tnx * 6, an.y2 - tuy * 10 + tny * 6);
          ctx.lineTo(an.x2, an.y2);
          ctx.lineTo(an.x2 - tux * 10 - tnx * 6, an.y2 - tuy * 10 - tny * 6);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(an.x1, an.y1); ctx.lineTo(an.x2, an.y2);
          ctx.lineTo(an.x2 - ux * 10 + nx * 6, an.y2 - uy * 10 + ny * 6);
          ctx.moveTo(an.x2, an.y2);
          ctx.lineTo(an.x2 - ux * 10 - nx * 6, an.y2 - uy * 10 - ny * 6);
          if (an.style === "resonance") {
            ctx.moveTo(an.x1, an.y1); ctx.lineTo(an.x1 + ux * 10 + nx * 6, an.y1 + uy * 10 + ny * 6);
            ctx.moveTo(an.x1, an.y1); ctx.lineTo(an.x1 + ux * 10 - nx * 6, an.y1 + uy * 10 - ny * 6);
          }
          ctx.stroke();
        }
      }
    });

    if (molState.dragStartAtomId && molState.pointerPos) {
      const startAtom = atomMap[molState.dragStartAtomId];
      if (startAtom) {
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = "#d97706";
        ctx.beginPath();
        ctx.moveTo(startAtom.x, startAtom.y);
        ctx.lineTo(molState.pointerPos.x, molState.pointerPos.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (molState.dragAnnoStart && molState.pointerPos) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "#2563eb";
      if (molState.dragAnnoStart.type === "bracket") {
        const w = molState.pointerPos.x - molState.dragAnnoStart.x;
        const h = molState.pointerPos.y - molState.dragAnnoStart.y;
        ctx.strokeRect(molState.dragAnnoStart.x, molState.dragAnnoStart.y, w, h);
      } else {
        ctx.beginPath();
        ctx.moveTo(molState.dragAnnoStart.x, molState.dragAnnoStart.y);
        ctx.lineTo(molState.pointerPos.x, molState.pointerPos.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (molState.lassoPoints && molState.lassoPoints.length > 1) {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#16a34a";
      ctx.fillStyle = "rgba(22, 163, 74, 0.1)";
      ctx.beginPath();
      ctx.moveTo(molState.lassoPoints[0].x, molState.lassoPoints[0].y);
      for (let i = 1; i < molState.lassoPoints.length; i++) {
        ctx.lineTo(molState.lassoPoints[i].x, molState.lassoPoints[i].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.font = "700 14px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    molState.atoms.forEach(function(a) {
      const used = bondOrderSum[a.id] || 0;
      const charge = a.charge || 0;
      const impH = calcImplicitH(a.element, used, charge);
      const isTerminalCarbon = a.element === "C" && used <= 1;
      const isSelected = molState.selectedAtomIds.indexOf(a.id) !== -1;

      if (isSelected) {
        ctx.fillStyle = "rgba(22, 163, 74, 0.22)";
        ctx.beginPath();
        ctx.arc(a.x, a.y, 17, 0, Math.PI * 2);
        ctx.fill();
      }

      let labelSpec = null;
      if (a.element !== "C" || isTerminalCarbon || molState.atoms.length === 1 || charge !== 0) {
        labelSpec = getAtomLabelParts(a, bondOrderSum, adj, atomMap);
        const fullW = ctx.measureText(labelSpec.text).width;
        const elemW = ctx.measureText(labelSpec.elem).width;
        const drawX = labelSpec.reverse ? (a.x + elemW / 2) : (a.x - elemW / 2);
        const boxLeft = labelSpec.reverse ? (drawX - fullW) : drawX;

        ctx.fillStyle = ptState.darkMode ? "#0b1120" : "#f8fafc";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(boxLeft - 2.5, a.y - 7.5, fullW + 5, 15, 4);
        else ctx.rect(boxLeft - 2.5, a.y - 7.5, fullW + 5, 15);
        ctx.fill();

        ctx.textAlign = labelSpec.reverse ? "right" : "left";
        ctx.fillStyle = a.element === "C" ? (ptState.darkMode ? "#38bdf8" : "#0f172a") : (ATOM_COLORS[a.element] || "#dc2626");
        ctx.fillText(labelSpec.text, drawX, a.y);
        ctx.textAlign = "center";
      } else {
        ctx.fillStyle = ptState.darkMode ? "rgba(56, 189, 248, 0.22)" : "rgba(123, 17, 19, 0.14)";
        ctx.beginPath();
        ctx.arc(a.x, a.y, 7.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = ptState.darkMode ? "#38bdf8" : "#7b1113";
        ctx.beginPath();
        ctx.arc(a.x, a.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      const lp = a.lonePairs || 0;
      if (lp > 0) {
        ctx.fillStyle = ptState.darkMode ? "#fbbf24" : "#b45309";
        const pairs = computeLonePairCoords(a, lp, adj, atomMap, labelSpec, molCx, molCy);
        pairs.forEach(function(pt) {
          ctx.beginPath(); ctx.arc(pt[0], pt[1], 1.65, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(pt[2], pt[3], 1.65, 0, Math.PI * 2); ctx.fill();
        });
      }
    });
    
    // Live (R)/(S) & (E)/(Z) CIP stereolabels (reads cached molState.cipLabels only — zero drag lag)
    if (molState.showCipLabels && molState.cipLabels) {
      ctx.font = "italic 700 10.5px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const pillBg = ptState.darkMode ? "rgba(123, 17, 19, 0.92)" : "rgba(123, 17, 19, 0.12)";
      const pillFg = ptState.darkMode ? "#fca5a5" : "#7b1113";

      Object.keys(molState.cipLabels.atoms || {}).forEach(function(idStr) {
        const a = atomMap[idStr];
        const lbl = "(" + molState.cipLabels.atoms[idStr] + ")";
        if (!a) return;
        const lx = a.x + 15, ly = a.y - 14;
        const tw = ctx.measureText(lbl).width;
        ctx.fillStyle = pillBg;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(lx - tw / 2 - 3, ly - 6.5, tw + 6, 13, 4);
        else ctx.rect(lx - tw / 2 - 3, ly - 6.5, tw + 6, 13);
        ctx.fill();
        ctx.fillStyle = pillFg;
        ctx.fillText(lbl, lx, ly + 0.5);
      });

      Object.keys(molState.cipLabels.bonds || {}).forEach(function(bKey) {
        const parts = bKey.split("_");
        const a1 = atomMap[parts[0]], a2 = atomMap[parts[1]];
        if (!a1 || !a2) return;
        const lbl = "(" + molState.cipLabels.bonds[bKey] + ")";
        const mx = (a1.x + a2.x) / 2, my = (a1.y + a2.y) / 2;
        const dx = a2.x - a1.x, dy = a2.y - a1.y, len = Math.hypot(dx, dy) || 1;
        const lx = mx + (-dy / len) * 14, ly = my + (dx / len) * 14;
        const tw = ctx.measureText(lbl).width;
        ctx.fillStyle = pillBg;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(lx - tw / 2 - 3, ly - 6.5, tw + 6, 13, 4);
        else ctx.rect(lx - tw / 2 - 3, ly - 6.5, tw + 6, 13);
        ctx.fill();
        ctx.fillStyle = pillFg;
        ctx.fillText(lbl, lx, ly + 0.5);
      });
    }

    ctx.restore();
    const selEl = document.getElementById("molSelCount");
    if (selEl) selEl.textContent = molState.selectedAtomIds.length ? (molState.selectedAtomIds.length + " selected") : "";
  }

function exportStructurePng(transparentArg) {
    if (!molState.atoms.length && !molState.annotations.length) return;

    const bgSelect = document.getElementById("molExportBgSelect");
    const isTransparent = typeof transparentArg === "boolean"
      ? transparentArg
      : (molState.exportFormat === "png-transparent" || (bgSelect && bgSelect.value === "transparent"));  
  
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    molState.atoms.forEach(function(a) {
      if (a.x < minX) minX = a.x;
      if (a.x > maxX) maxX = a.x;
      if (a.y < minY) minY = a.y;
      if (a.y > maxY) maxY = a.y;
    });
    molState.annotations.forEach(function(an) {
      const xs = [an.x1, an.x2 !== undefined ? an.x2 : an.x1];
      const ys = [an.y1, an.y2 !== undefined ? an.y2 : an.y1];
      xs.forEach(function(vx) { if (vx < minX) minX = vx; if (vx > maxX) maxX = vx; });
      ys.forEach(function(vy) { if (vy < minY) minY = vy; if (vy > maxY) maxY = vy; });
    });

    const pad = 44;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(MOL_STAGE_W, maxX + pad);
    maxY = Math.min(MOL_STAGE_H, maxY + pad);

    const cropW = Math.max(180, Math.round(maxX - minX));
    const cropH = Math.max(140, Math.round(maxY - minY));
    const scale = 2;

    const outCanvas = document.createElement("canvas");
    outCanvas.width = cropW * scale;
    outCanvas.height = cropH * scale;
    const ctx = outCanvas.getContext("2d");

    if (!isTransparent) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    }

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-minX, -minY);

    const atomMap = {};
    const bondOrderSum = {};
    molState.atoms.forEach(function(a) {
      atomMap[a.id] = a;
      bondOrderSum[a.id] = 0;
    });
    molState.bonds.forEach(function(b) {
      const numOrder = typeof b.order === "number" ? b.order : 1;
      bondOrderSum[b.a] = (bondOrderSum[b.a] || 0) + numOrder;
      bondOrderSum[b.b] = (bondOrderSum[b.b] || 0) + numOrder;
    });
    const adj = {};
    let molCx = 0, molCy = 0;
    molState.atoms.forEach(function(a) { adj[a.id] = []; molCx += a.x; molCy += a.y; });
    if (molState.atoms.length) { molCx /= molState.atoms.length; molCy /= molState.atoms.length; }
    molState.bonds.forEach(function(b) {
      if (adj[b.a] && adj[b.b]) {
        const ord = typeof b.order === "number" ? b.order : 1;
        adj[b.a].push({ to: b.b, order: ord });
        adj[b.b].push({ to: b.a, order: ord });
      }
    });

    ctx.strokeStyle = "#0f172a";
    ctx.fillStyle = "#0f172a";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";

    molState.bonds.forEach(function(b) {
      const a1 = atomMap[b.a], a2 = atomMap[b.b];
      if (!a1 || !a2) return;
      const dx = a2.x - a1.x, dy = a2.y - a1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;

      if (b.order === 1) {
        ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke();
      } else if (b.order === 2) {
        const off = 3.5;
        ctx.beginPath();
        ctx.moveTo(a1.x + nx * off, a1.y + ny * off); ctx.lineTo(a2.x + nx * off, a2.y + ny * off);
        ctx.moveTo(a1.x - nx * off, a1.y - ny * off); ctx.lineTo(a2.x - nx * off, a2.y - ny * off);
        ctx.stroke();
      } else if (b.order === 3) {
        const off = 4.5;
        ctx.beginPath();
        ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y);
        ctx.moveTo(a1.x + nx * off, a1.y + ny * off); ctx.lineTo(a2.x + nx * off, a2.y + ny * off);
        ctx.moveTo(a1.x - nx * off, a1.y - ny * off); ctx.lineTo(a2.x - nx * off, a2.y - ny * off);
        ctx.stroke();
      } else if (b.order === "wedge") {
        ctx.beginPath();
        ctx.moveTo(a1.x, a1.y);
        ctx.lineTo(a2.x + nx * 5.5, a2.y + ny * 5.5);
        ctx.lineTo(a2.x - nx * 5.5, a2.y - ny * 5.5);
        ctx.closePath();
        ctx.fill();
      } else if (b.order === "dash") {
        const steps = 6;
        for (let s = 1; s <= steps; s++) {
          const t = s / (steps + 1);
          const halfW = 5.5 * t;
          const px = a1.x + dx * t, py = a1.y + dy * t;
          ctx.beginPath();
          ctx.moveTo(px + nx * halfW, py + ny * halfW);
          ctx.lineTo(px - nx * halfW, py - ny * halfW);
          ctx.stroke();
        }
      }
    });

    molState.annotations.forEach(function(an) {
      if (an.type === "text") {
        ctx.font = "700 14px 'IBM Plex Sans', sans-serif";
        ctx.fillStyle = "#0f172a";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(an.text, an.x1, an.y1);
      } else if (an.type === "bracket") {
        const bMinX = Math.min(an.x1, an.x2), bMaxX = Math.max(an.x1, an.x2);
        const bMinY = Math.min(an.y1, an.y2), bMaxY = Math.max(an.y1, an.y2);
        const arm = 10;
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bMinX + arm, bMinY); ctx.lineTo(bMinX, bMinY); ctx.lineTo(bMinX, bMaxY); ctx.lineTo(bMinX + arm, bMaxY);
        ctx.moveTo(bMaxX - arm, bMinY); ctx.lineTo(bMaxX, bMinY); ctx.lineTo(bMaxX, bMaxY); ctx.lineTo(bMaxX - arm, bMaxY);
        ctx.stroke();
      } else if (an.type === "arrow") {
        const dx = an.x2 - an.x1, dy = an.y2 - an.y1;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len, uy = dy / len;
        const nx = -uy, ny = ux;
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.2;
        if (an.style === "equilibrium") {
          ctx.beginPath();
          ctx.moveTo(an.x1 + nx * 3, an.y1 + ny * 3); ctx.lineTo(an.x2 + nx * 3, an.y2 + ny * 3);
          ctx.lineTo(an.x2 - ux * 9 + nx * 8, an.y2 - uy * 9 + ny * 8);
          ctx.moveTo(an.x2 - nx * 3, an.y2 - ny * 3); ctx.lineTo(an.x1 - nx * 3, an.y1 - ny * 3);
          ctx.lineTo(an.x1 + ux * 9 - nx * 8, an.y1 + uy * 9 - ny * 8);
          ctx.stroke();
        } else if (an.style === "retro") {
          ctx.beginPath();
          ctx.moveTo(an.x1 + nx * 3, an.y1 + ny * 3); ctx.lineTo(an.x2 - ux * 8 + nx * 3, an.y2 - uy * 8 + ny * 3);
          ctx.moveTo(an.x1 - nx * 3, an.y1 - ny * 3); ctx.lineTo(an.x2 - ux * 8 - nx * 3, an.y2 - uy * 8 - ny * 3);
          ctx.moveTo(an.x2 - ux * 11 + nx * 8, an.y2 - uy * 11 + ny * 8);
          ctx.lineTo(an.x2, an.y2);
          ctx.lineTo(an.x2 - ux * 11 - nx * 8, an.y2 - uy * 11 - ny * 8);
          ctx.stroke();
        } else if (an.style === "curved") {
          const cx = (an.x1 + an.x2) / 2 + nx * (len * 0.36);
          const cy = (an.y1 + an.y2) / 2 + ny * (len * 0.36);
          const tLen = Math.hypot(an.x2 - cx, an.y2 - cy) || 1;
          const tux = (an.x2 - cx) / tLen, tuy = (an.y2 - cy) / tLen, tnx = -tuy, tny = tux;
          ctx.beginPath();
          ctx.moveTo(an.x1, an.y1);
          ctx.quadraticCurveTo(cx, cy, an.x2, an.y2);
          ctx.moveTo(an.x2 - tux * 10 + tnx * 6, an.y2 - tuy * 10 + tny * 6);
          ctx.lineTo(an.x2, an.y2);
          ctx.lineTo(an.x2 - tux * 10 - tnx * 6, an.y2 - tuy * 10 - tny * 6);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(an.x1, an.y1); ctx.lineTo(an.x2, an.y2);
          ctx.lineTo(an.x2 - ux * 10 + nx * 6, an.y2 - uy * 10 + ny * 6);
          ctx.moveTo(an.x2, an.y2);
          ctx.lineTo(an.x2 - ux * 10 - nx * 6, an.y2 - uy * 10 - ny * 6);
          if (an.style === "resonance") {
            ctx.moveTo(an.x1, an.y1); ctx.lineTo(an.x1 + ux * 10 + nx * 6, an.y1 + uy * 10 + ny * 6);
            ctx.moveTo(an.x1, an.y1); ctx.lineTo(an.x1 + ux * 10 - nx * 6, an.y1 + uy * 10 - ny * 6);
          }
          ctx.stroke();
        }
      }
    });

    ctx.font = "700 14px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    molState.atoms.forEach(function(a) {
      const used = bondOrderSum[a.id] || 0;
      const charge = a.charge || 0;
      const impH = calcImplicitH(a.element, used, charge);
      const isTerminalCarbon = a.element === "C" && used <= 1;

      let labelSpec = null;
      if (a.element !== "C" || isTerminalCarbon || molState.atoms.length === 1 || charge !== 0) {
        labelSpec = getAtomLabelParts(a, bondOrderSum, adj, atomMap);
        const fullW = ctx.measureText(labelSpec.text).width;
        const elemW = ctx.measureText(labelSpec.elem).width;
        const drawX = labelSpec.reverse ? (a.x + elemW / 2) : (a.x - elemW / 2);
        const boxLeft = labelSpec.reverse ? (drawX - fullW) : drawX;

        if (isTransparent) {
          ctx.save();
          ctx.globalCompositeOperation = "destination-out";
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(boxLeft - 2.5, a.y - 7.5, fullW + 5, 15, 4);
          else ctx.rect(boxLeft - 2.5, a.y - 7.5, fullW + 5, 15);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(boxLeft - 2.5, a.y - 7.5, fullW + 5, 15, 4);
          else ctx.rect(boxLeft - 2.5, a.y - 7.5, fullW + 5, 15);
          ctx.fill();
        }

        ctx.textAlign = labelSpec.reverse ? "right" : "left";
        ctx.fillStyle = a.element === "C" ? "#0f172a" : (ATOM_COLORS[a.element] || "#dc2626");
        ctx.fillText(labelSpec.text, drawX, a.y);
        ctx.textAlign = "center";
      }

      const lp = a.lonePairs || 0;
      if (lp > 0) {
        ctx.fillStyle = "#b45309";
        const pairs = computeLonePairCoords(a, lp, adj, atomMap, labelSpec, molCx, molCy);
        pairs.forEach(function(pt) {
          ctx.beginPath(); ctx.arc(pt[0], pt[1], 1.65, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(pt[2], pt[3], 1.65, 0, Math.PI * 2); ctx.fill();
        });
      }
    });

    ctx.restore();

    const rawTitle = (document.getElementById("iupacNameOut").textContent || "structure")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "structure";
    const link = document.createElement("a");
    link.download = "photon-" + rawTitle + (isTransparent ? "-transparent" : "") + ".png";
    link.href = outCanvas.toDataURL("image/png");
    link.click();
  }

  function buildCanonicalSmiles(atoms, bonds, adj) {
    if (!atoms || atoms.length === 0) return "";
    const atomMap = {};
    atoms.forEach(function(a) { atomMap[a.id] = a; });

    const visited = new Set();
    const backEdges = [];
    const ringDigitsByAtom = {};
    let nextRingDigit = 1;

    function findCycles(currId, parentId) {
      visited.add(currId);
      (adj[currId] || []).forEach(function(edge) {
        if (edge.to === parentId) return;
        if (visited.has(edge.to)) {
          const exists = backEdges.some(function(be) {
            return (be.a === currId && be.b === edge.to) || (be.a === edge.to && be.b === currId);
          });
          if (!exists && nextRingDigit <= 9) {
            const d = nextRingDigit++;
            backEdges.push({ a: currId, b: edge.to, digit: d, order: edge.order });
            ringDigitsByAtom[currId] = ringDigitsByAtom[currId] || [];
            ringDigitsByAtom[currId].push({ digit: d, order: edge.order, isOpening: true });
            ringDigitsByAtom[edge.to] = ringDigitsByAtom[edge.to] || [];
            ringDigitsByAtom[edge.to].push({ digit: d, order: edge.order, isOpening: false });
          }
        } else {
          findCycles(edge.to, currId);
        }
      });
    }

    findCycles(atoms[0].id, null);
    if (visited.size !== atoms.length) return "";

    const dfsVisited = new Set();
    function serializeAtom(currId, parentId, incomingOrder) {
      dfsVisited.add(currId);
      const atom = atomMap[currId];
      let prefix = "";
      if (incomingOrder === 2) prefix = "=";
      else if (incomingOrder === 3) prefix = "#";

      let sym = atom.element;
      if (atom.charge) {
        const chg = atom.charge > 0 ? ("+" + (atom.charge > 1 ? atom.charge : "")) : ("-" + (Math.abs(atom.charge) > 1 ? Math.abs(atom.charge) : ""));
        sym = "[" + sym + chg + "]";
      } else if (["B", "C", "N", "O", "P", "S", "F", "Cl", "Br", "I"].indexOf(sym) === -1) {
        sym = "[" + sym + "]";
      }

      let closures = "";
      (ringDigitsByAtom[currId] || []).forEach(function(rc) {
        const bSym = rc.isOpening ? (rc.order === 2 ? "=" : (rc.order === 3 ? "#" : "")) : "";
        closures += bSym + rc.digit;
      });

      const treeChildren = (adj[currId] || []).filter(function(edge) {
        if (edge.to === parentId || dfsVisited.has(edge.to)) return false;
        const isBack = backEdges.some(function(be) {
          return (be.a === currId && be.b === edge.to) || (be.a === edge.to && be.b === currId);
        });
        return !isBack;
      });

      let childStr = "";
      for (let i = 0; i < treeChildren.length; i++) {
        const child = treeChildren[i];
        if (dfsVisited.has(child.to)) continue;
        const sub = serializeAtom(child.to, currId, child.order);
        if (i < treeChildren.length - 1) childStr += "(" + sub + ")";
        else childStr += sub;
      }

      return prefix + sym + closures + childStr;
    }

    return serializeAtom(atoms[0].id, null, 1);
  }

  function buildFullCanvasSmiles() {
    if (!molState.atoms.length) return "";
    if (typeof window.oclGetCachedSmilesForCurrentCanvas === "function") {
      const oclSmi = window.oclGetCachedSmilesForCurrentCanvas();
      if (oclSmi) return oclSmi;
    }
    const adj = {}, atomMap = {};
    molState.atoms.forEach(function(a) { atomMap[a.id] = a; adj[a.id] = []; });
    molState.bonds.forEach(function(b) {
      if (adj[b.a] && adj[b.b]) {
        const ord = typeof b.order === "number" ? b.order : 1;
        adj[b.a].push({ to: b.b, order: ord });
        adj[b.b].push({ to: b.a, order: ord });
      }
    });
    const seen = new Set(), parts = [];
    molState.atoms.forEach(function(root) {
      if (seen.has(root.id)) return;
      const compAtoms = [], queue = [root.id];
      seen.add(root.id);
      while (queue.length) {
        const cid = queue.shift();
        compAtoms.push(atomMap[cid]);
        adj[cid].forEach(function(e) { if (!seen.has(e.to)) { seen.add(e.to); queue.push(e.to); } });
      }
      const compIds = new Set(compAtoms.map(function(a) { return a.id; }));
      const compBonds = molState.bonds.filter(function(b) { return compIds.has(b.a) && compIds.has(b.b); });
      const smi = buildCanonicalSmiles(compAtoms, compBonds, adj);
      if (smi) parts.push(smi);
    });
    return parts.join(".");
  }

  async function resolveAuthoritativeIupacName(smiles, localFallbackName, seqId) {
    const iupacOut = document.getElementById("iupacNameOut");
    const badgeOut = document.getElementById("iupacSourceBadge");
    if (!iupacOut) return;

    if (!smiles) {
      if (localFallbackName) {
        iupacOut.classList.remove("unidentified");
        iupacOut.textContent = localFallbackName;
        if (badgeOut) badgeOut.textContent = "IUPAC Rules";
      } else {
        iupacOut.classList.add("unidentified");
        iupacOut.textContent = "Cannot be identified in database";
        if (badgeOut) badgeOut.textContent = "Unindexed";
      }
      return;
    }

    if (iupacLookupCache[smiles]) {
      const cached = iupacLookupCache[smiles];
      iupacOut.classList.toggle("unidentified", !cached.found);
      iupacOut.textContent = cached.name;
      if (badgeOut) badgeOut.textContent = cached.source;
      return;
    }

    if (localFallbackName) {
      iupacOut.classList.remove("unidentified");
      iupacOut.textContent = localFallbackName;
      if (badgeOut) badgeOut.textContent = "Checking PubChem…";
    } else {
      iupacOut.classList.remove("unidentified");
      iupacOut.textContent = "Querying PubChem / IUPAC…";
      if (badgeOut) badgeOut.textContent = "Searching";
    }

    try {
      const pubchemUrl = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/smiles/" + encodeURIComponent(smiles) + "/property/IUPACName,Title/JSON";
      const resp = await fetch(pubchemUrl);
      if (seqId !== iupacLookupSeq) return;
      if (resp.ok) {
        const data = await resp.json();
        const props = data && data.PropertyTable && data.PropertyTable.Properties && data.PropertyTable.Properties[0];
        const rawIupac = props && (props.IUPACName || props.Title);
        if (rawIupac) {
          const formatted = rawIupac[0].toUpperCase() + rawIupac.slice(1);
          iupacLookupCache[smiles] = { found: true, name: formatted, source: "PubChem / IUPAC" };
          iupacOut.classList.remove("unidentified");
          iupacOut.textContent = formatted;
          if (badgeOut) badgeOut.textContent = "PubChem / IUPAC";
          return;
        }
      }
    } catch (e) {}

    try {
      const cactusUrl = "https://cactus.nci.nih.gov/chemical/structure/" + encodeURIComponent(smiles) + "/iupac_name";
      const resp2 = await fetch(cactusUrl);
      if (seqId !== iupacLookupSeq) return;
      if (resp2.ok) {
        const txt = (await resp2.text()).trim();
        if (txt && txt.indexOf("<") === -1 && txt.length < 180) {
          const formatted = txt[0].toUpperCase() + txt.slice(1);
          iupacLookupCache[smiles] = { found: true, name: formatted, source: "NCI / IUPAC" };
          iupacOut.classList.remove("unidentified");
          iupacOut.textContent = formatted;
          if (badgeOut) badgeOut.textContent = "NCI / IUPAC";
          return;
        }
      }
    } catch (e) {}

    if (seqId !== iupacLookupSeq) return;

    if (localFallbackName) {
      iupacLookupCache[smiles] = { found: true, name: localFallbackName, source: "IUPAC Rules" };
      iupacOut.classList.remove("unidentified");
      iupacOut.textContent = localFallbackName;
      if (badgeOut) badgeOut.textContent = "IUPAC Rules";
    } else {
      iupacLookupCache[smiles] = { found: false, name: "Cannot be identified in database", source: "Not Found" };
      iupacOut.classList.add("unidentified");
      iupacOut.textContent = "Cannot be identified in database";
      if (badgeOut) badgeOut.textContent = "Not Found";
    }
  }

  /* ---- Option B: IR, 1H NMR, and 13C NMR Spectrum Predictor + Peak Identifier ---- */
  function activateOrgSideTab(tabName) {
    molState.sideTab = tabName;
    const propsBtn = document.getElementById("orgTabPropsBtn");
    const specBtn = document.getElementById("orgTabSpecBtn");
    const tab3dBtn = document.getElementById("orgTab3dBtn");
    const propsPanel = document.getElementById("orgPanelProps");
    const specPanel = document.getElementById("orgPanelSpec");
    const panel3d = document.getElementById("orgPanel3d");

    if (propsBtn) {
      propsBtn.classList.toggle("active", tabName === "props");
      propsBtn.setAttribute("aria-selected", String(tabName === "props"));
    }
    if (specBtn) {
      specBtn.classList.toggle("active", tabName === "spec");
      specBtn.setAttribute("aria-selected", String(tabName === "spec"));
    }
    if (tab3dBtn) {
      tab3dBtn.classList.toggle("active", tabName === "3d");
      tab3dBtn.setAttribute("aria-selected", String(tabName === "3d"));
    }
    if (propsPanel) propsPanel.style.display = tabName === "props" ? "flex" : "none";
    if (specPanel) specPanel.style.display = tabName === "spec" ? "flex" : "none";
    if (panel3d) panel3d.style.display = tabName === "3d" ? "flex" : "none";

    if (tabName === "spec") {
      setTimeout(renderSpectroscopyPanel, 15);
    } else if (tabName === "3d") {
      if (mol3dState.debounceTimer) clearTimeout(mol3dState.debounceTimer);
      setTimeout(function() {
        initOrResize3dViewer();
        refresh3dFromCanvas();
      }, 25);
    }
  }

  function calcImplicitH(element, usedOrder, charge) {
    const baseVal = VALENCES[element] || 4;
    const chg = charge || 0;
    // C+/Si+/B+ lose valence electrons; B- (e.g. BH4-) gains a bonding site
    if ((element === "C" || element === "Si" || element === "B") && chg > 0) {
      return Math.max(0, baseVal - usedOrder - chg);
    }
    if (element === "B" && chg < 0) {
      return Math.max(0, baseVal - usedOrder - chg);
    }
    return Math.max(0, baseVal - usedOrder + chg);
  }

    let lastSimulatedSpec = { ir: [], hnmr: [], cnmr: [], ms: { nominalM: 0, exactM: 0, peaks: [] } };

  function predictSpectraFromGraph() {
    const atoms = molState.atoms;
    const bonds = molState.bonds;
    if (!atoms || atoms.length === 0) return { ir: [], hnmr: [], cnmr: [] };

    const atomMap = {}, adj = {}, bondOrderSum = {}, bondOrderByKey = {};
    function edgeKey(u, v) { return u < v ? (u + "_" + v) : (v + "_" + u); }
    atoms.forEach(function(a) { atomMap[a.id] = a; adj[a.id] = []; bondOrderSum[a.id] = 0; });
    bonds.forEach(function(b) {
      const ord = typeof b.order === "number" ? b.order : 1;
      if (adj[b.a] && adj[b.b]) {
        adj[b.a].push({ to: b.b, order: ord });
        adj[b.b].push({ to: b.a, order: ord });
        bondOrderSum[b.a] += ord;
        bondOrderSum[b.b] += ord;
        bondOrderByKey[edgeKey(b.a, b.b)] = ord;
      }
    });

    // Shared implicit-H fix (carbocations C+/Si+ and B- do not gain extra H)
    const impHMap = {};
    atoms.forEach(function(a) {
      impHMap[a.id] = calcImplicitH(a.element, bondOrderSum[a.id], a.charge || 0);
    });

    // 0. True 5- and 6-membered cycle aromaticity detector
    function findSmallCycles(maxLen) {
      const cycles = [], seen = new Set();
      atoms.forEach(function(startAtom) {
        const sId = startAtom.id;
        function dfs(currId, path, visited) {
          if (path.length >= maxLen) return;
          const edges = adj[currId];
          for (let i = 0; i < edges.length; i++) {
            const nxt = edges[i].to;
            if (nxt === sId && path.length >= 3) {
              const key = path.slice().sort(function(x, y) { return x - y; }).join(",");
              if (!seen.has(key)) { seen.add(key); cycles.push(path.slice()); }
            } else if (!visited.has(nxt) && nxt > sId) {
              visited.add(nxt);
              path.push(nxt);
              dfs(nxt, path, visited);
              path.pop();
              visited.delete(nxt);
            }
          }
        }
        dfs(sId, [sId], new Set([sId]));
      });
      return cycles;
    }

    const smallCycles = findSmallCycles(6);
    const aromaticIds = new Set();
    const aromaticBonds = new Set();
    const benzeneRings = []; // 6-membered aromatic rings for o/m/p substituent tables
    const ringSizeByAtom = {};

    smallCycles.forEach(function(cyc) {
      const len = cyc.length;
      cyc.forEach(function(id) {
        if (!ringSizeByAtom[id] || len < ringSizeByAtom[id]) ringSizeByAtom[id] = len;
      });
      if (len !== 5 && len !== 6) return;
      let ringDoubles = 0, allAromElems = true, hasHeteroLP = false;
      for (let i = 0; i < len; i++) {
        const u = cyc[i], v = cyc[(i + 1) % len];
        const el = atomMap[u].element;
        if (len === 6 && el !== "C" && el !== "N") allAromElems = false;
        if (len === 5 && el !== "C" && el !== "N" && el !== "O" && el !== "S") allAromElems = false;
        if ((bondOrderByKey[edgeKey(u, v)] || 1) === 2) ringDoubles++;
        if (len === 5 && (el === "N" || el === "O" || el === "S")) {
          const hasRingDouble = adj[u].some(function(e) { return e.order === 2 && cyc.indexOf(e.to) !== -1; });
          if (!hasRingDouble) hasHeteroLP = true;
        }
      }
      const isArom6 = len === 6 && allAromElems && ringDoubles === 3;
      const isArom5 = len === 5 && allAromElems && ringDoubles === 2 && hasHeteroLP;
      if (isArom6 || isArom5) {
        for (let i = 0; i < len; i++) {
          const u = cyc[i], v = cyc[(i + 1) % len];
          aromaticIds.add(u);
          aromaticBonds.add(edgeKey(u, v));
        }
        if (isArom6) benzeneRings.push(cyc);
      }
    });

    function isConjugated(cId) {
      return adj[cId].some(function(e) {
        const nb = atomMap[e.to];
        return nb.element === "C" && (aromaticIds.has(nb.id) || adj[nb.id].some(function(e2) {
          return e2.to !== cId && e2.order >= 2 && atomMap[e2.to].element === "C";
        }));
      });
    }

    function classifyRingSubstituent(ringId, subId) {
      const sub = atomMap[subId];
      const subEdges = adj[subId].filter(function(e) { return e.to !== ringId; });
      if (sub.element === "O") {
        if (subEdges.length === 0) return "OH";
        const isEsterO = subEdges.some(function(e) {
          return atomMap[e.to].element === "C" && adj[e.to].some(function(e2) {
            return atomMap[e2.to].element === "O" && e2.order === 2;
          });
        });
        return isEsterO ? "OCOR" : "OR";
      }
      if (sub.element === "N") {
        if (subEdges.filter(function(e) { return atomMap[e.to].element === "O"; }).length >= 2) return "NO2";
        const isAmideN = subEdges.some(function(e) {
          return atomMap[e.to].element === "C" && adj[e.to].some(function(e2) {
            return atomMap[e2.to].element === "O" && e2.order === 2;
          });
        });
        return isAmideN ? "NHCOR" : "NR2";
      }
      if (sub.element === "F" || sub.element === "Cl" || sub.element === "Br" || sub.element === "I") return sub.element;
      if (sub.element === "S") {
        return subEdges.filter(function(e) { return atomMap[e.to].element === "O"; }).length >= 2 ? "SO3H" : "SH";
      }
      if (sub.element === "C") {
        const hasDoubleO = subEdges.some(function(e) { return atomMap[e.to].element === "O" && e.order === 2; });
        const hasSingleO = subEdges.some(function(e) { return atomMap[e.to].element === "O" && e.order === 1; });
        const hasTripleN = subEdges.some(function(e) { return atomMap[e.to].element === "N" && e.order === 3; });
        const fCnt = subEdges.filter(function(e) { return atomMap[e.to].element === "F"; }).length;
        if (hasDoubleO && hasSingleO) return "COOR";
        if (hasDoubleO) return subEdges.some(function(e) { return atomMap[e.to].element === "C"; }) ? "COR" : "CHO";
        if (hasTripleN) return "CN";
        if (fCnt >= 3) return "CF3";
        return "R";
      }
      return null;
    }

    // Precompute ring-substituent positions on each 6-membered aromatic ring
    const aromSubInfoByAtom = {}; // atomId -> [{ type, dist: 0|1|2|3 }]
    const aromSubstPatterns = []; // substitution pattern per benzene ring for IR oop bends
    benzeneRings.forEach(function(ring) {
      const ringSet = new Set(ring);
      const subIdxs = [];
      ring.forEach(function(rId, rIdx) {
        adj[rId].forEach(function(e) {
          if (ringSet.has(e.to)) return;
          const subType = classifyRingSubstituent(rId, e.to);
          if (!subType) return;
          subIdxs.push(rIdx);
          for (let j = 0; j < 6; j++) {
            const targetId = ring[j];
            const dist = Math.min((j - rIdx + 6) % 6, (rIdx - j + 6) % 6);
            aromSubInfoByAtom[targetId] = aromSubInfoByAtom[targetId] || [];
            aromSubInfoByAtom[targetId].push({ type: subType, dist: dist });
          }
        });
      });
      const uniqPos = Array.from(new Set(subIdxs));
      if (uniqPos.length === 1) aromSubstPatterns.push("mono");
      else if (uniqPos.length === 2) {
        const d = Math.min((uniqPos[1] - uniqPos[0] + 6) % 6, (uniqPos[0] - uniqPos[1] + 6) % 6);
        aromSubstPatterns.push(d === 1 ? "ortho" : (d === 2 ? "meta" : "para"));
      }
    });

    // 1. IR Band Prediction
    const irMap = {};
    function addIrBand(wn, intensity, width, label) {
      const key = Math.round(wn / 10) * 10 + "_" + label;
      if (!irMap[key]) irMap[key] = { wn: wn, intensity: intensity, width: width, label: label };
    }

    atoms.forEach(function(a) {
      const edges = adj[a.id], hCount = impHMap[a.id];
      if (a.element === "C") {
        const doubleO = edges.some(function(e) { return atomMap[e.to].element === "O" && e.order === 2; });
        const singleO = edges.filter(function(e) { return atomMap[e.to].element === "O" && e.order === 1; });
        const singleN = edges.some(function(e) { return atomMap[e.to].element === "N" && e.order === 1; });
        const tripleN = edges.some(function(e) { return atomMap[e.to].element === "N" && e.order === 3; });
        const halCl = edges.some(function(e) { return atomMap[e.to].element === "Cl"; });
        const fCount = edges.filter(function(e) { return atomMap[e.to].element === "F"; }).length;
        const cNeighbors = edges.filter(function(e) { return atomMap[e.to].element === "C"; }).length;
        const maxOrder = edges.reduce(function(m, e) { return Math.max(m, e.order); }, 1);
        const conjShift = isConjugated(a.id) ? 22 : 0;
        const rSz = ringSizeByAtom[a.id];
        const strainShift = rSz === 4 ? 65 : (rSz === 5 ? 30 : 0);

        if (doubleO && singleO.length > 0) {
          const isCarboxylate = singleO.some(function(e) {
            return adj[e.to].length === 1 && (atomMap[e.to].charge || 0) < 0;
          });
          const isAcid = singleO.some(function(e) {
            return adj[e.to].length === 1 && (atomMap[e.to].charge || 0) === 0;
          });
          const isAnhydride = singleO.some(function(e) {
            return adj[e.to].some(function(e2) {
              return e2.to !== a.id && atomMap[e2.to].element === "C" &&
                adj[e2.to].some(function(e3) { return atomMap[e3.to].element === "O" && e3.order === 2; });
            });
          });
          if (isCarboxylate) {
            addIrBand(1570, 0.88, 26, "COO⁻ asym. stretch (carboxylate)");
            addIrBand(1400, 0.68, 26, "COO⁻ sym. stretch (carboxylate)");
          } else if (isAnhydride) {
            addIrBand(1820 - conjShift, 0.88, 20, "C=O asym. stretch (anhydride)");
            addIrBand(1760 - conjShift, 0.82, 20, "C=O sym. stretch (anhydride)");
          } else if (isAcid) {
            addIrBand(3000, 0.72, 220, "O–H stretch (broad, carboxylic acid)");
            addIrBand(1710 - conjShift, 0.92, 22, "C=O stretch (carboxylic acid)");
            addIrBand(1260, 0.65, 30, "C–O stretch (acid)");
          } else {
            addIrBand(1740 - conjShift + strainShift, 0.92, 20, "C=O stretch (ester/lactone)");
            addIrBand(1200, 0.72, 28, "C–O–C asymmetric stretch");
          }
        } else if (doubleO && halCl) {
          addIrBand(1800 - conjShift, 0.92, 20, "C=O stretch (acid chloride)");
        } else if (doubleO && singleN) {
          addIrBand(1665 + strainShift, 0.90, 22, "C=O stretch (Amide I)");
          if (edges.some(function(e) { return atomMap[e.to].element === "N" && impHMap[e.to] > 0; })) {
            addIrBand(1550, 0.50, 22, "N–H bend / C–N (Amide II)");
          }
        } else if (doubleO) {
          if (cNeighbors <= 1) {
            addIrBand(1725 - conjShift, 0.90, 20, "C=O stretch (aldehyde)");
            addIrBand(2820, 0.42, 20, "C–H aldehydic Fermi doublet");
            addIrBand(2740, 0.44, 20, "C–H aldehydic Fermi doublet");
          } else {
            addIrBand(1715 - conjShift + strainShift, 0.90, 20, "C=O stretch (ketone)");
          }
        }

        if (tripleN) addIrBand(2245, 0.68, 16, "C≡N stretch (nitrile, sharp)");
        if (fCount >= 2) {
          addIrBand(1220, 0.85, 28, "C–F asym. stretch (CF₂/CF₃)");
          addIrBand(1135, 0.78, 25, "C–F sym. stretch");
        } else if (fCount === 1) {
          addIrBand(1090, 0.70, 26, "C–F stretch");
        }

        if (hCount > 0) {
          if (maxOrder === 3) addIrBand(3300, 0.75, 18, "≡C–H stretch (sp alkyne, sharp)");
          else if ((maxOrder === 2 && !doubleO) || aromaticIds.has(a.id)) addIrBand(3050, 0.48, 22, "=C–H stretch (sp²)");
          else if (!doubleO) {
            addIrBand(2940, 0.78, 38, "C–H stretch (sp³ alkane)");
            addIrBand(1455, 0.45, 22, "CH₂ / CH₃ bend");
            if (hCount === 3) addIrBand(1375, 0.42, 18, "CH₃ umbrella bend");
          }
        }
      } else if (a.element === "O" && hCount > 0) {
        const parent = edges[0] ? atomMap[edges[0].to] : null;
        const parentIsAcid = parent && parent.element === "C" &&
          adj[parent.id].some(function(e) { return atomMap[e.to].element === "O" && e.order === 2; });
        const parentIsSulfonic = parent && parent.element === "S" &&
          adj[parent.id].filter(function(e) { return atomMap[e.to].element === "O"; }).length >= 2;
        if (parentIsSulfonic) {
          addIrBand(3000, 0.75, 220, "O–H stretch (broad, sulfonic acid)");
        } else if (!parentIsAcid) {
          const isPhenol = parent && aromaticIds.has(parent.id);
          const pCCnt = parent ? adj[parent.id].filter(function(e) { return atomMap[e.to].element === "C"; }).length : 0;
          const coWn = isPhenol ? 1230 : (pCCnt >= 3 ? 1150 : (pCCnt === 2 ? 1100 : 1050));
          addIrBand(3360, 0.82, 120, isPhenol ? "O–H stretch (broad, phenol)" : "O–H stretch (broad, alcohol)");
          addIrBand(coWn, 0.65, 28, isPhenol ? "C–O stretch (phenol)" : "C–O stretch (alcohol)");
        }
      } else if (a.element === "O" && edges.length === 2) {
        addIrBand(1120, 0.68, 28, "C–O–C stretch (ether)");
      } else if (a.element === "N") {
        const oCnt = edges.filter(function(e) { return atomMap[e.to].element === "O"; }).length;
        if (oCnt >= 2) {
          addIrBand(1530, 0.85, 22, "N–O asym. stretch (nitro)");
          addIrBand(1350, 0.78, 22, "N–O sym. stretch (nitro)");
        } else if (hCount === 2) {
          addIrBand(3420, 0.58, 24, "N–H asym. stretch (1° −NH₂)");
          addIrBand(3340, 0.55, 24, "N–H sym. stretch (1° −NH₂)");
          addIrBand(1615, 0.45, 22, "NH₂ scissoring bend");
        } else if (hCount === 1) {
          addIrBand(3350, 0.58, 32, "N–H stretch (2° −NH−)");
        }
      } else if (a.element === "S") {
        const oCnt = edges.filter(function(e) { return atomMap[e.to].element === "O"; }).length;
        if (oCnt >= 2) {
          addIrBand(1350, 0.80, 24, "S=O asym. stretch (sulfonyl)");
          addIrBand(1160, 0.82, 24, "S=O sym. stretch (sulfonyl)");
        } else if (hCount > 0) {
          addIrBand(2570, 0.40, 22, "S–H stretch (thiol)");
        }
      } else if (a.element === "Cl") addIrBand(730, 0.65, 24, "C–Cl stretch");
      else if (a.element === "Br") addIrBand(610, 0.65, 24, "C–Br stretch");
      else if (a.element === "I") addIrBand(530, 0.60, 24, "C–I stretch");
    });

    if (aromaticIds.size >= 5) {
      addIrBand(1600, 0.58, 18, "C=C aromatic ring stretch");
      addIrBand(1495, 0.55, 18, "C=C aromatic skeletal band");
      if (aromSubstPatterns.indexOf("mono") !== -1) {
        addIrBand(750, 0.65, 20, "Ar–H oop bend (mono-subst.)");
        addIrBand(690, 0.62, 20, "Ar–H oop bend (mono-subst.)");
      } else if (aromSubstPatterns.indexOf("para") !== -1) {
        addIrBand(820, 0.68, 22, "Ar–H oop bend (para-disubst.)");
      } else if (aromSubstPatterns.indexOf("ortho") !== -1) {
        addIrBand(750, 0.66, 22, "Ar–H oop bend (ortho-disubst.)");
      } else if (aromSubstPatterns.indexOf("meta") !== -1) {
        addIrBand(780, 0.62, 20, "Ar–H oop bend (meta-disubst.)");
        addIrBand(690, 0.58, 20, "Ar–H oop bend (meta-disubst.)");
      } else {
        addIrBand(750, 0.60, 22, "Ar–H out-of-plane bend");
      }
    }
    if (bonds.some(function(b) {
      return b.order === 2 && atomMap[b.a].element === "C" && atomMap[b.b].element === "C" && !aromaticBonds.has(edgeKey(b.a, b.b));
    })) {
      addIrBand(1645, 0.52, 18, "C=C stretch (alkene)");
    }
    if (bonds.some(function(b) { return b.order === 3 && atomMap[b.a].element === "C" && atomMap[b.b].element === "C"; })) {
      addIrBand(2125, 0.45, 16, "C≡C stretch (alkyne)");
    }
    const irPeaks = Object.values(irMap).sort(function(a, b) { return b.wn - a.wn; });

    // 2. Bond-order-invariant 1-WL iterative symmetry coloring (fixes Kekule & long chains)
    const wl = {};
    atoms.forEach(function(a) {
      wl[a.id] = a.element + "_H" + impHMap[a.id] + "_ar" + (aromaticIds.has(a.id) ? 1 : 0) + "_q" + (a.charge || 0) + "_d" + adj[a.id].length;
    });
    // Include smallest ring size so e.g. cyclopentane vs cyclohexane stay distinguishable
    atoms.forEach(function(a) {
      wl[a.id] += "_r" + (ringSizeByAtom[a.id] || 0);
    });
    let prevClassCount = new Set(Object.values(wl)).size;
    for (let iter = 0; iter < 12; iter++) {
      const nextWl = {};
      atoms.forEach(function(a) {
        const nbDesc = adj[a.id].map(function(e) {
          const effOrd = aromaticBonds.has(edgeKey(a.id, e.to)) ? 1.5 : e.order;
          return effOrd + ":" + wl[e.to];
        }).sort().join("|");
        nextWl[a.id] = wl[a.id] + "(" + nbDesc + ")";
      });
      const uniq = Array.from(new Set(Object.values(nextWl))).sort();
      const idOf = {};
      uniq.forEach(function(s, idx) { idOf[s] = String(idx); });
      atoms.forEach(function(a) { wl[a.id] = idOf[nextWl[a.id]]; });
      if (uniq.length === prevClassCount) break; // converged exact 1-WL partition
      prevClassCount = uniq.length;
    }
    // Prefer exact OCL diastereotopic atom IDs when cached for this exact canvas
    let sigMap = wl;
    if (typeof window.oclGetCachedAnalysisForCurrentCanvas === "function") {
      const oclCur = window.oclGetCachedAnalysisForCurrentCanvas();
      if (oclCur && oclCur.diastereotopicById) {
        const allPresent = atoms.every(function(a) { return Boolean(oclCur.diastereotopicById[a.id]); });
        if (allPresent) sigMap = oclCur.diastereotopicById;
      }
    }

    // 2b. Canonical HOSE-Code Generator (spheres 1-3, aromatic-bond invariant)
    function cmpHose(a, b) {
      const ba = a.split("[")[0], bb = b.split("[")[0];
      if (ba !== bb) return ba < bb ? -1 : 1;
      return a < b ? -1 : (a > b ? 1 : 0);
    }
    function hoseBondSym(u, v, ord) {
      if (aromaticBonds.has(edgeKey(u, v))) return "*";
      return ord === 3 ? "#" : (ord === 2 ? "=" : "");
    }
    function hoseNodeLabel(id) {
      const h = impHMap[id];
      return atomMap[id].element + (h > 0 ? String(h) : "");
    }
    function expandHoseSub(nodeId, parentId, depthLeft, visited) {
      const base = hoseNodeLabel(nodeId);
      if (depthLeft <= 0) return base;
      const kids = [];
      adj[nodeId].forEach(function(e) {
        if (e.to === parentId || visited.has(e.to)) return;
        const nextVis = new Set(visited);
        nextVis.add(e.to);
        kids.push(hoseBondSym(nodeId, e.to, e.order) + expandHoseSub(e.to, nodeId, depthLeft - 1, nextVis));
      });
      if (!kids.length) return base;
      kids.sort(cmpHose);
      return base + "[" + kids.join(",") + "]";
    }
    function buildHoseSig(atomId, maxDepth) {
      const vis = new Set([atomId]);
      const s1 = adj[atomId].map(function(e) {
        const nextVis = new Set(vis);
        nextVis.add(e.to);
        return hoseBondSym(atomId, e.to, e.order) + expandHoseSub(e.to, atomId, maxDepth - 1, nextVis);
      }).sort(cmpHose);
      return hoseNodeLabel(atomId) + "(" + s1.join(",") + ")";
    }

    // Verified experimental reference shifts (CDCl3, ppm) keyed by exact HOSE-2 / HOSE-3 codes
    const HOSE_HNMR_DB = {
      // Aliphatic solvents, presets & small molecules
      "C3(C2[O1])":                 { shift: 1.24, assign: "−CH₃ (ethanol)" },
      "C2(C3,O1)":                  { shift: 3.72, assign: "−CH₂OH (ethanol)" },
      "O1(C2[C3])":                 { shift: 1.85, assign: "−OH (ethanol)", broad: true },
      "C3(C[=O,O1])":               { shift: 2.10, assign: "−CH₃ (acetic acid)" },
      "C3(C[=O,C3])":               { shift: 2.17, assign: "−CH₃ (acetone)" },
      "C3(C[=O,C2])":               { shift: 2.14, assign: "−CH₃ (methyl ketone)" },
      "C2(C[=O,C3],C3)":            { shift: 2.45, assign: "−CH₂− (butanone)" },
      "C3(C[=O,O])":                { shift: 2.05, assign: "−CH₃ (acetate ester)" },
      "C2(C3,O[C])":                { shift: 4.12, assign: "−OCH₂CH₃ (ethyl ester)" },
      "C2(C3,O[C2])":               { shift: 3.48, assign: "−OCH₂CH₃ (ethyl ether)" },
      "C3(C[#N])":                  { shift: 2.00, assign: "−CH₃ (acetonitrile)" },
      "C3(N[=O,O])":                { shift: 4.33, assign: "−CH₃ (nitromethane)" },
      "C3(S[=O,C3])":               { shift: 2.62, assign: "−CH₃ (DMSO)" },
      "C3(N[C1,C3])":               { shift: 2.88, assign: "−NCH₃ (DMF)" },
      "C1(=O,N[C3,C3])":            { shift: 8.02, assign: "−CHO (DMF)" },
      // Polyhalogenated methanes
      "C1(Cl,Cl,Cl)":               { shift: 7.26, assign: "CHCl₃ (chloroform)" },
      "C2(Cl,Cl)":                  { shift: 5.30, assign: "CH₂Cl₂ (DCM)" },
      "C1(Br,Br,Br)":               { shift: 6.82, assign: "CHBr₃ (bromoform)" },
      "C2(Br,Br)":                  { shift: 4.94, assign: "CH₂Br₂" },
      "C1(F,F,F)":                  { shift: 6.18, assign: "CHF₃" },
      // Aromatics & heteroaromatics
      "C3(C[*C1,*C1])":             { shift: 2.36, assign: "Ar−CH₃ (benzylic)" },
      "C1(*C[*C1,O1],*C1[*C1])":    { shift: 6.84, assign: "Ar−H (ortho-phenol)" },
      "C1(*C1[*C1],*N[*C1])":       { shift: 8.62, assign: "Ar−H (α-pyridine)" },
      "C1(*C1[*C1],*C1[*N])":       { shift: 7.29, assign: "Ar−H (β-pyridine)" },
      "C1(*C1[*C1],*O[*C1])":       { shift: 7.42, assign: "Ar−H (α-furan)" },
      "C1(*C1[*C1],*C1[*O])":       { shift: 6.38, assign: "Ar−H (β-furan)" },
      "C1(*C1[*C1],*N1[*C1])":      { shift: 6.68, assign: "Ar−H (α-pyrrole)" },
      "C1(*C1[*C1],*C1[*N1])":      { shift: 6.22, assign: "Ar−H (β-pyrrole)" },
      "C1(*C1[*C1],*S[*C1])":       { shift: 7.32, assign: "Ar−H (α-thiophene)" },
      "C1(*C1[*C1],*C1[*S])":       { shift: 7.10, assign: "Ar−H (β-thiophene)" },
      // Caffeine (exact CDCl3 assignments)
      "C1(*N[*C,C3],*N[*C])":       { shift: 7.51, assign: "C8−H (caffeine/imidazole)" },
      "C3(N[*C,*C1])":              { shift: 3.99, assign: "N7−CH₃ (caffeine)" },
      "C3(N[C[=O,C],C[=O,N]])":     { shift: 3.40, assign: "N1−CH₃ (caffeine)" },
      "C3(N[C[*C,*N],C[=O,N]])":    { shift: 3.58, assign: "N3−CH₃ (caffeine)" }
    };

    const HOSE_CNMR_DB = {
      // Aliphatic solvents, presets & small molecules
      "C3(C2[O1])":                      { shift: 18.4,  assign: "CH₃ (ethanol)" },
      "C2(C3,O1)":                       { shift: 58.2,  assign: "CH₂OH (ethanol)" },
      "C3(C[=O,O1])":                    { shift: 20.8,  assign: "CH₃ (acetic acid)" },
      "C(=O,C3,O1)":                     { shift: 177.2, assign: "C=O (acetic acid)" },
      "C3(C[=O,C3])":                    { shift: 30.9,  assign: "CH₃ (acetone)" },
      "C(=O,C3,C3)":                     { shift: 207.1, assign: "C=O (acetone)" },
      "C3(C[=O,C2])":                    { shift: 29.8,  assign: "CH₃ (methyl ketone)" },
      "C2(C[=O,C3],C3)":                 { shift: 36.8,  assign: "CH₂ (butanone)" },
      "C3(C[=O,O])":                     { shift: 21.0,  assign: "CH₃ (acetate ester)" },
      "C(=O,C3,O)":                      { shift: 171.2, assign: "C=O (acetate ester)" },
      "C2(C3,O[C])":                     { shift: 60.4,  assign: "−OCH₂CH₃ (ethyl ester)" },
      "C2(C3,O[C2])":                    { shift: 65.9,  assign: "−OCH₂CH₃ (ethyl ether)" },
      "C3(C[#N])":                       { shift: 1.9,   assign: "CH₃ (acetonitrile)" },
      "C(#N,C3)":                        { shift: 116.4, assign: "−C≡N (acetonitrile)" },
      "C3(N[=O,O])":                     { shift: 62.5,  assign: "CH₃ (nitromethane)" },
      "C3(S[=O,C3])":                    { shift: 40.9,  assign: "CH₃ (DMSO)" },
      "C3(N[C1,C3])":                    { shift: 34.0,  assign: "−NCH₃ (DMF)" },
      "C1(=O,N[C3,C3])":                 { shift: 162.5, assign: "C=O (DMF)" },
      // Polyhalogenated methanes
      "C1(Cl,Cl,Cl)":                    { shift: 77.2,  assign: "CHCl₃ (chloroform)" },
      "C2(Cl,Cl)":                       { shift: 53.5,  assign: "CH₂Cl₂ (DCM)" },
      "C1(Br,Br,Br)":                    { shift: 12.1,  assign: "CHBr₃ (bromoform)" },
      "C2(Br,Br)":                       { shift: 21.4,  assign: "CH₂Br₂" },
      "C1(F,F,F)":                       { shift: 116.7, assign: "CHF₃" },
      // Aromatics & heteroaromatics
      "C3(C[*C1,*C1])":                  { shift: 21.4,  assign: "Ar−CH₃ (toluene)" },
      "C(*C1[*C1],*C1[*C1],O1)":         { shift: 155.6, assign: "Ar C−OH (phenol)" },
      "C1(*C[*C1,O1],*C1[*C1])":         { shift: 115.3, assign: "Ar CH (ortho-phenol)" },
      "C1(*C1[*C1],*N[*C1])":            { shift: 149.9, assign: "Ar CH (α-pyridine)" },
      "C1(*C1[*C1],*C1[*N])":            { shift: 123.8, assign: "Ar CH (β-pyridine)" },
      "C1(*C1[*C1],*O[*C1])":            { shift: 142.6, assign: "Ar CH (α-furan)" },
      "C1(*C1[*C1],*C1[*O])":            { shift: 109.6, assign: "Ar CH (β-furan)" },
      "C1(*C1[*C1],*N1[*C1])":           { shift: 117.3, assign: "Ar CH (α-pyrrole)" },
      "C1(*C1[*C1],*C1[*N1])":           { shift: 107.2, assign: "Ar CH (β-pyrrole)" },
      "C1(*C1[*C1],*S[*C1])":            { shift: 125.1, assign: "Ar CH (α-thiophene)" },
      "C1(*C1[*C1],*C1[*S])":            { shift: 126.9, assign: "Ar CH (β-thiophene)" },
      // Caffeine (all 8 carbons, exact CDCl3 values)
      "C1(*N[*C,C3],*N[*C])":            { shift: 141.5, assign: "C8 (caffeine)" },
      "C3(N[*C,*C1])":                   { shift: 33.6,  assign: "N7−CH₃ (caffeine)" },
      "C3(N[C[=O,C],C[=O,N]])":          { shift: 28.0,  assign: "N1−CH₃ (caffeine)" },
      "C3(N[C[*C,*N],C[=O,N]])":         { shift: 29.8,  assign: "N3−CH₃ (caffeine)" },
      "C(=O,N[C,C3],N[C,C3])":           { shift: 151.7, assign: "C2=O (caffeine)" },
      "C(=O,C[*C,*N],N[C,C3])":          { shift: 155.5, assign: "C6=O (caffeine)" },
      "C(*C[*N,N],*N[*C1,C3],C[=O,N])":  { shift: 107.6, assign: "C5 (caffeine)" },
      "C(*C[*N,C],*N[*C1],N[C,C3])":     { shift: 148.8, assign: "C4 (caffeine)" }
    };

    function lookupHose(atomId, db) {
      const h3 = buildHoseSig(atomId, 3);
      if (db[h3]) return db[h3];
      const h2 = buildHoseSig(atomId, 2);
      if (db[h2]) return db[h2];
      return null;
    }

    // Pretsch/Silverstein additive ring substituent tables (benzene base H: 7.26, C: 128.5)
    const H_AROM_INC = {
      OH:   { o: -0.56, m: -0.12, p: -0.45 }, OR:    { o: -0.48, m: -0.09, p: -0.44 },
      OCOR: { o: -0.25, m:  0.03, p: -0.13 }, NR2:   { o: -0.75, m: -0.25, p: -0.65 },
      NHCOR:{ o:  0.25, m: -0.03, p: -0.25 }, R:     { o: -0.20, m: -0.12, p: -0.22 },
      F:    { o: -0.29, m: -0.02, p: -0.23 }, Cl:    { o:  0.03, m: -0.02, p: -0.09 },
      Br:   { o:  0.18, m: -0.08, p: -0.04 }, I:     { o:  0.39, m: -0.21, p:  0.00 },
      NO2:  { o:  0.95, m:  0.26, p:  0.38 }, CN:    { o:  0.36, m:  0.18, p:  0.28 },
      CHO:  { o:  0.56, m:  0.22, p:  0.29 }, COR:   { o:  0.62, m:  0.14, p:  0.21 },
      COOR: { o:  0.71, m:  0.11, p:  0.21 }, CF3:   { o:  0.32, m:  0.14, p:  0.20 },
      SO3H: { o:  0.44, m:  0.18, p:  0.22 }, SH:    { o: -0.08, m: -0.16, p: -0.22 }
    };
    const C_AROM_INC = {
      OH:   { i:  26.9, o: -12.7, m: 1.4, p: -7.3 }, OR:    { i:  31.4, o: -14.4, m: 1.0, p: -7.7 },
      OCOR: { i:  22.4, o:  -7.1, m: 0.4, p: -3.2 }, NR2:   { i:  18.0, o: -13.3, m: 0.9, p: -9.8 },
      NHCOR:{ i:  11.1, o:  -9.9, m: 0.2, p: -5.6 }, R:     { i:   9.2, o:   0.7, m:-0.1, p: -3.0 },
      F:    { i:  34.8, o: -12.9, m: 1.4, p: -4.5 }, Cl:    { i:   6.2, o:   0.4, m: 1.3, p: -1.9 },
      Br:   { i:  -5.5, o:   3.4, m: 1.7, p: -1.6 }, I:     { i: -32.2, o:   9.9, m: 2.6, p: -0.4 },
      NO2:  { i:  20.0, o:  -4.8, m: 0.9, p:  5.8 }, CN:    { i: -15.4, o:   3.6, m: 0.6, p:  3.9 },
      CHO:  { i:   8.6, o:   1.3, m: 0.6, p:  5.5 }, COR:   { i:   9.1, o:   0.1, m: 0.0, p:  4.2 },
      COOR: { i:   2.1, o:   1.5, m: 0.0, p:  5.1 }, CF3:   { i:   2.6, o:  -3.3, m: 0.4, p:  3.2 },
      SO3H: { i:  15.0, o:  -2.2, m: 1.3, p:  3.8 }, SH:    { i:   2.3, o:   1.1, m: 1.1, p: -3.1 }
    };

    // 3. 1H NMR Shift & Equivalence-Aware Multiplicity
    const hGroups = {};
    atoms.forEach(function(a) {
      const hCnt = impHMap[a.id];
      if (hCnt <= 0) return;
      let shift = 1.1, assign = a.element + "H", vicinalH = 0, isBroad = false, jHz = 7.0;

      if (a.element === "O") {
        isBroad = true;
        const parent = adj[a.id][0] ? atomMap[adj[a.id][0].to] : null;
        const isAcid = parent && parent.element === "C" &&
          adj[parent.id].some(function(e) { return atomMap[e.to].element === "O" && e.order === 2; });
        const isPhenol = parent && aromaticIds.has(parent.id);
        if (isAcid) { shift = 11.4; assign = "−COOH"; }
        else if (isPhenol) { shift = 5.5; assign = "Ar−OH"; }
        else { shift = 2.6; assign = "R−OH"; }
      } else if (a.element === "N") {
        isBroad = true;
        const isAmide = adj[a.id].some(function(e) {
          return atomMap[e.to].element === "C" && adj[e.to].some(function(e2) {
            return atomMap[e2.to].element === "O" && e2.order === 2;
          });
        });
        const isArAmine = adj[a.id].some(function(e) { return aromaticIds.has(e.to); });
        shift = isAmide ? 7.8 : (isArAmine ? 3.8 : 1.8);
        assign = isAmide ? "−CONH (amide)" : (isArAmine ? "Ar−NH" + (hCnt > 1 ? "₂" : "") : "−NH" + (hCnt > 1 ? "₂" : "") + " (amine)");
      } else if (a.element === "S") {
        shift = 1.6; assign = "−SH (thiol)";
      } else if (a.element === "C") {
        const edges = adj[a.id];
        const maxOrder = edges.reduce(function(m, e) { return Math.max(m, e.order); }, 1);
        const doubleO = edges.some(function(e) { return atomMap[e.to].element === "O" && e.order === 2; });
        const singleO = edges.some(function(e) { return atomMap[e.to].element === "O" && e.order === 1; });
        const singleN = edges.some(function(e) { return atomMap[e.to].element === "N" && e.order === 1; });

        if (doubleO && singleO) {
          shift = 8.05; assign = "H−C(=O)O (formic/formate)"; jHz = 2.0;
        } else if (doubleO && singleN) {
          shift = 8.10; assign = "H−C(=O)N (formamide)"; jHz = 2.0;
        } else if (doubleO) {
          shift = 9.75; assign = "−CHO (aldehyde)"; jHz = 2.8;
        } else if (aromaticIds.has(a.id)) {
          shift = 7.26;
          const subs = aromSubInfoByAtom[a.id] || [];
          subs.forEach(function(s) {
            const tab = H_AROM_INC[s.type];
            if (!tab) return;
            if (s.dist === 1) shift += tab.o;
            else if (s.dist === 2) shift += tab.m;
            else if (s.dist === 3) shift += tab.p;
          });
          assign = "Ar−H";
        } else if (maxOrder === 3) {
          shift = 2.45; assign = "≡C−H"; jHz = 2.5;
        } else if (maxOrder === 2) {
          const isConjCO = edges.some(function(e) {
            const nb = atomMap[e.to];
            return e.order === 1 && nb.element === "C" &&
              adj[nb.id].some(function(e2) { return atomMap[e2.to].element === "O" && e2.order === 2; });
          });
          const isBetaCO = edges.some(function(e) {
            return e.order === 2 && atomMap[e.to].element === "C" &&
              adj[e.to].some(function(e2) {
                return e2.to !== a.id && atomMap[e2.to].element === "C" &&
                  adj[e2.to].some(function(e3) { return atomMap[e3.to].element === "O" && e3.order === 2; });
              });
          });
          shift = isBetaCO ? 6.85 : (isConjCO ? 5.95 : (hCnt >= 2 ? 4.95 : 5.40));
          assign = hCnt >= 2 ? "=CH₂" : "=C−H";
        } else {
          shift = hCnt === 3 ? 0.90 : (hCnt === 2 ? 1.25 : 1.55);
          assign = hCnt === 3 ? "−CH₃" : (hCnt === 2 ? "−CH₂−" : ">CH−");
          let hetCount = 0, shoolerySum = 0, fAlphaCount = 0;

          edges.forEach(function(e) {
            const nb = atomMap[e.to];
            if (nb.element === "O") {
              const isEsterO = adj[nb.id].some(function(e2) {
                return e2.to !== a.id && atomMap[e2.to].element === "C" &&
                  adj[e2.to].some(function(e3) { return atomMap[e3.to].element === "O" && e3.order === 2; });
              });
              shift += isEsterO ? 2.95 : 2.45;
              shoolerySum += isEsterO ? 2.95 : 2.36;
              hetCount++;
              assign += isEsterO ? " (ester O)" : " (α-O)";
            } else if (nb.element === "N") {
              const nbO = adj[nb.id].filter(function(e2) { return atomMap[e2.to].element === "O"; }).length;
              const isAmideN = adj[nb.id].some(function(e2) {
                return e2.to !== a.id && atomMap[e2.to].element === "C" &&
                  adj[e2.to].some(function(e3) { return atomMap[e3.to].element === "O" && e3.order === 2; });
              });
              if (nbO >= 2) {
                shift += 3.43; shoolerySum += 3.43; assign += " (α-NO₂)";
              } else if (isAmideN) {
                shift += 2.05; shoolerySum += 2.05; assign += " (amide N)";
              } else {
                shift += 1.65; shoolerySum += 1.57; assign += " (α-N)";
              }
              hetCount++;
            } else if (nb.element === "F") {
              shift += 3.50; shoolerySum += 3.00; hetCount++; fAlphaCount++; assign += " (α-F)";
            } else if (nb.element === "Cl") {
              shift += 2.55; shoolerySum += 2.53; hetCount++; assign += " (α-Cl)";
            } else if (nb.element === "Br") {
              shift += 2.35; shoolerySum += 2.33; hetCount++; assign += " (α-Br)";
            } else if (nb.element === "I") {
              shift += 2.05; shoolerySum += 2.19; hetCount++; assign += " (α-I)";
            } else if (nb.element === "S") {
              const sO = adj[nb.id].filter(function(e2) { return atomMap[e2.to].element === "O"; }).length;
              const inc = sO >= 2 ? 2.15 : 1.60;
              shift += inc; shoolerySum += inc; hetCount++; assign += sO >= 2 ? " (α-SO₂)" : " (α-S)";
            } else if (nb.element === "C") {
              const hasTripleN = adj[nb.id].some(function(e2) { return atomMap[e2.to].element === "N" && e2.order === 3; });
              const fOnNb = adj[nb.id].filter(function(e2) { return atomMap[e2.to].element === "F"; }).length;
              if (aromaticIds.has(nb.id)) {
                shift += 1.35; shoolerySum += 1.85; assign += " (benzylic)";
              } else if (hasTripleN) {
                shift += 1.15; shoolerySum += 1.70; assign += " (α-CN)";
              } else if (adj[nb.id].some(function(e2) { return atomMap[e2.to].element === "O" && e2.order === 2; })) {
                shift += 1.20; shoolerySum += 1.55; assign += " (α-C=O)";
              } else if (fOnNb >= 2) {
                shift += 1.15; shoolerySum += 1.15; assign += " (β-CF₂/₃)";
              } else if (adj[nb.id].some(function(e2) { return e2.order >= 2 && e2.to !== a.id; })) {
                shift += 0.85; shoolerySum += 1.32; assign += " (allylic)";
              } else {
                // Small beta inductive shifts (e.g. ethanol CH3 ~1.15, butanone C4 ~1.05)
                if (adj[nb.id].some(function(e2) { return e2.to !== a.id && (atomMap[e2.to].element === "O" || atomMap[e2.to].element === "Cl" || atomMap[e2.to].element === "Br"); })) {
                  shift += 0.25;
                } else if (adj[nb.id].some(function(e2) {
                  return e2.to !== a.id && atomMap[e2.to].element === "C" &&
                    adj[e2.to].some(function(e3) { return atomMap[e3.to].element === "O" && e3.order === 2; });
                })) {
                  shift += 0.15;
                }
              }
            }
          });

          // Damped Shoolery rule for geminal di-/tri-substituted carbons (fixes CH2Cl2, CHCl3, CHF3)
          if (hetCount >= 2) {
            const damp = fAlphaCount >= 3 ? 0.66 : (fAlphaCount >= 2 ? 0.90 : (hetCount >= 3 ? 0.92 : 1.0));
            shift = 0.23 + shoolerySum * damp;
          }
        }

        // Vicinal 3-bond H-H coupling (suppress standard 7 Hz splitting on alkynes)
        edges.forEach(function(e) {
          const nb = atomMap[e.to];
          if (nb.element === "C" && sigMap[nb.id] !== sigMap[a.id]) vicinalH += impHMap[nb.id];
        });
      }

    const sig = sigMap[a.id];
      if (!hGroups[sig]) {
        const hoseHit = lookupHose(a.id, HOSE_HNMR_DB);
        if (hoseHit) {
          shift = hoseHit.shift;
          assign = hoseHit.assign;
          if (hoseHit.broad) isBroad = true;
        }
        const multNames = ["s", "d", "t", "q", "quint", "sext", "sept", "m"];
        const mult = (isBroad || vicinalH === 0) ? "s" : (multNames[Math.min(7, vicinalH)] || "m");
        hGroups[sig] = {
          shift: +shift.toFixed(2),
          integration: hCnt,
          mult: mult,
          nSplit: isBroad ? 0 : vicinalH,
          broad: isBroad,
          jHz: jHz,
          assign: assign,
          source: hoseHit ? "HOSE" : "Rule"
        };
      } else {
        hGroups[sig].integration += hCnt;
      }
    });
    const hnmrPeaks = Object.values(hGroups).sort(function(a, b) { return b.shift - a.shift; });

    // 4. 13C NMR Shift + DEPT Multiplicity
    const cGroups = {};
    atoms.forEach(function(a) {
      if (a.element !== "C") return;
      const edges = adj[a.id], hCnt = impHMap[a.id];
      const doubleO = edges.some(function(e) { return atomMap[e.to].element === "O" && e.order === 2; });
      const singleO = edges.some(function(e) { return atomMap[e.to].element === "O" && e.order === 1; });
      const singleN = edges.some(function(e) { return atomMap[e.to].element === "N" && e.order === 1; });
      const tripleN = edges.some(function(e) { return atomMap[e.to].element === "N" && e.order === 3; });
      const maxOrder = edges.reduce(function(m, e) { return Math.max(m, e.order); }, 1);
      const cNeighbors = edges.filter(function(e) { return atomMap[e.to].element === "C"; }).length;
      const dept = hCnt === 3 ? "CH₃" : (hCnt === 2 ? "CH₂" : (hCnt === 1 ? "CH" : "Cq"));
      const conj = isConjugated(a.id);

      let shift = 20.0, assign = "sp³ Carbon";
      if (doubleO && singleO) {
        const isAcid = edges.some(function(e) {
          return atomMap[e.to].element === "O" && e.order === 1 && adj[e.to].length === 1;
        });
        shift = (isAcid ? 177.0 : 171.5) - (conj ? 5.5 : 0);
        assign = isAcid ? "C=O (Carboxylic Acid)" : "C=O (Ester)";
      } else if (doubleO && singleN) {
        shift = 170.0 - (conj ? 3.5 : 0); assign = "C=O (Amide)";
      } else if (doubleO) {
        shift = (cNeighbors <= 1 ? 201.0 : 207.0) - (conj ? 10 : 0);
        assign = cNeighbors <= 1 ? "C=O (Aldehyde)" : "C=O (Ketone)";
      } else if (tripleN) {
        shift = 118.5; assign = "−C≡N (Nitrile)";
      } else if (aromaticIds.has(a.id)) {
        shift = 128.5;
        assign = hCnt > 0 ? "Aromatic CH" : "Aromatic Cq";
        const subs = aromSubInfoByAtom[a.id] || [];
        subs.forEach(function(s) {
          const tab = C_AROM_INC[s.type];
          if (!tab) return;
          if (s.dist === 0) { shift += tab.i; assign = "Ar C−" + s.type; }
          else if (s.dist === 1) shift += tab.o;
          else if (s.dist === 2) shift += tab.m;
          else if (s.dist === 3) shift += tab.p;
        });
      } else if (maxOrder === 3) {
        shift = hCnt >= 1 ? 68.5 : 80.0; assign = hCnt >= 1 ? "sp ≡CH" : "sp −C≡";
      } else if (maxOrder === 2) {
        shift = hCnt >= 2 ? 113.0 : (hCnt === 1 ? 128.5 : 138.0);
        assign = "sp² C=C";
      } else {
        shift = 8.0 + cNeighbors * 9.5;
        assign = dept + " (sp³)";
        let hetShift = 0, hetCnt = 0;
        edges.forEach(function(e) {
          const nb = atomMap[e.to];
          if (nb.element === "O") { hetShift += 42.0; hetCnt++; assign += " [C−O]"; }
          else if (nb.element === "N") {
            const isNo2 = adj[nb.id].filter(function(e2) { return atomMap[e2.to].element === "O"; }).length >= 2;
            hetShift += isNo2 ? 62.0 : 28.0; hetCnt++; assign += isNo2 ? " [C−NO₂]" : " [C−N]";
          } else if (nb.element === "F") { hetShift += 42.0; hetCnt++; assign += " [C−F]"; }
          else if (nb.element === "Cl") { hetShift += 29.0; hetCnt++; assign += " [C−Cl]"; }
          else if (nb.element === "Br") { hetShift += 12.0; hetCnt++; assign += " [C−Br]"; }
          else if (nb.element === "I") { hetShift -= 6.0; hetCnt++; assign += " [C−I]"; }
          else if (nb.element === "S") { hetShift += 18.0; hetCnt++; assign += " [C−S]"; }
          else if (nb.element === "C") {
            if (aromaticIds.has(nb.id)) { shift += 9.5; assign += " [benzylic]"; }
            else if (adj[nb.id].some(function(e2) { return atomMap[e2.to].element === "N" && e2.order === 3; })) {
              shift += 3.0; assign += " [α-CN]";
            } else if (adj[nb.id].some(function(e2) { return atomMap[e2.to].element === "O" && e2.order === 2; })) {
              shift += 14.0; assign += " [α-C=O]";
            } else if (adj[nb.id].some(function(e2) { return e2.order >= 2 && e2.to !== a.id; })) {
              shift += 5.5; assign += " [allylic]";
            }
          }
        });
        shift += hetCnt >= 2 ? hetShift * 0.85 : hetShift;
      }

      const sig = sigMap[a.id];
      if (!cGroups[sig]) {
        const hoseHit = lookupHose(a.id, HOSE_CNMR_DB);
        if (hoseHit) {
          shift = hoseHit.shift;
          assign = hoseHit.assign;
        }
        cGroups[sig] = { shift: +shift.toFixed(1), count: 1, dept: dept, assign: assign, source: hoseHit ? "HOSE" : "Rule" };
      } else {
        cGroups[sig].count += 1;
      }
    });
    const cnmrPeaks = Object.values(cGroups).sort(function(a, b) { return b.shift - a.shift; });
    return { ir: irPeaks, hnmr: hnmrPeaks, cnmr: cnmrPeaks };
  }

  const MONOISOTOPIC_MASS = {
    H: 1.007825, B: 11.009305, C: 12.0, N: 14.003074, O: 15.994915,
    F: 18.998403, Si: 27.976927, P: 30.973762, S: 31.972071,
    Cl: 34.968853, Fe: 55.934939, Cu: 62.929599, Zn: 63.929145,
    Br: 78.918338, Se: 79.916521, Pd: 105.903478, I: 126.904473,
    Li: 7.016004, Na: 22.989769, Mg: 23.985042, K: 38.963707
  };
  const NOMINAL_MASS = {
    H: 1, B: 11, C: 12, N: 14, O: 16, F: 19, Si: 28, P: 31, S: 32,
    Cl: 35, Fe: 56, Cu: 63, Zn: 64, Br: 79, Se: 80, Pd: 106, I: 127,
    Li: 7, Na: 23, Mg: 24, K: 39
  };

  function predictMsPeaksFromGraph() {
    const atoms = molState.atoms, bonds = molState.bonds;
    if (!atoms || !atoms.length) return { nominalM: 0, exactM: 0, peaks: [] };

    const adj = {}, bondOrderSum = {}, atomMap = {};
    atoms.forEach(function(a) { atomMap[a.id] = a; adj[a.id] = []; bondOrderSum[a.id] = 0; });
    bonds.forEach(function(b) {
      const ord = typeof b.order === "number" ? b.order : 1;
      if (adj[b.a] && adj[b.b]) {
        adj[b.a].push({ to: b.b, order: ord });
        adj[b.b].push({ to: b.a, order: ord });
        bondOrderSum[b.a] += ord; bondOrderSum[b.b] += ord;
      }
    });

    const impHMap = {}, counts = {};
    let totalH = 0, exactM = 0, nominalM = 0;
    atoms.forEach(function(a) {
      counts[a.element] = (counts[a.element] || 0) + 1;
      const impH = calcImplicitH(a.element, bondOrderSum[a.id], a.charge || 0);
      impHMap[a.id] = impH; totalH += impH;
    });
    if (totalH > 0) counts.H = totalH;
    Object.keys(counts).forEach(function(el) {
      if (MONOISOTOPIC_MASS[el]) exactM += counts[el] * MONOISOTOPIC_MASS[el];
      if (NOMINAL_MASS[el]) nominalM += counts[el] * NOMINAL_MASS[el];
    });
    const M = Math.round(nominalM);

    const peaks = [];
    function addPeak(mz, intensity, ion, assignment, kind) {
      const cleanMz = Math.max(1, Math.round(Number(mz)));
      const cleanInt = Math.max(2, Math.min(100, Math.round(Number(intensity))));
      const pkKind = kind || "fragment";
      const existing = peaks.find(function(p) { return p.mz === cleanMz; });
      if (existing) {
        if (cleanInt > existing.intensity) {
          existing.intensity = cleanInt; existing.ion = ion; existing.assignment = assignment; existing.kind = pkKind;
        } else if (existing.assignment.indexOf(assignment) === -1) {
          existing.assignment += " / " + assignment;
        }
        return;
      }
      peaks.push({ mz: cleanMz, intensity: cleanInt, ion: ion, assignment: assignment, kind: pkKind });
    }

    function convolveIsotopes(dist, offsetsProbs) {
      const next = {};
      Object.keys(dist).forEach(function(k) {
        const base = parseInt(k, 10);
        offsetsProbs.forEach(function(op) {
          const off = base + op[0];
          next[off] = (next[off] || 0) + dist[k] * op[1];
        });
      });
      return next;
    }

    function addIsotopeCluster(baseMz, baseInt, cObj, labelPrefix) {
      const nCl = cObj.Cl || 0, nBr = cObj.Br || 0, nS = cObj.S || 0, nSi = cObj.Si || 0;
      if (!(nCl || nBr || nS || nSi)) return;
      let dist = { 0: 1.0 };
      for (let i = 0; i < nCl; i++) dist = convolveIsotopes(dist, [[0, 0.7576], [2, 0.2424]]);
      for (let i = 0; i < nBr; i++) dist = convolveIsotopes(dist, [[0, 0.5069], [2, 0.4931]]);
      for (let i = 0; i < nS; i++) dist = convolveIsotopes(dist, [[0, 0.9499], [1, 0.0075], [2, 0.0425]]);
      for (let i = 0; i < nSi; i++) dist = convolveIsotopes(dist, [[0, 0.9222], [1, 0.0469], [2, 0.0309]]);
      const p0 = dist[0] || 1;
      Object.keys(dist).forEach(function(offStr) {
        const off = parseInt(offStr, 10);
        if (off > 0) {
          const relInt = Math.round(baseInt * (dist[off] / p0));
          if (relInt >= 2) addPeak(baseMz + off, relInt, labelPrefix + off + "]⁺", "Isotope peak", "isotope");
        }
      });
    }

    function hasCarbonyl(id) {
      return atomMap[id].element === "C" && adj[id].some(function(e) { return atomMap[e.to].element === "O" && e.order === 2; });
    }
    function isRingAtom(id) {
      // Detect if atom participates in any cycle (excluding bridges)
      const nbs = adj[id];
      for (let i = 0; i < nbs.length; i++) {
        for (let j = i + 1; j < nbs.length; j++) {
          const q = [nbs[i].to], seen = new Set([id, nbs[i].to]);
          while (q.length) {
            const c = q.shift();
            if (c === nbs[j].to) return true;
            adj[c].forEach(function(e) {
              if (!seen.has(e.to)) { seen.add(e.to); q.push(e.to); }
            });
          }
        }
      }
      return false;
    }
    const msAromIds = new Set();
    (function detectMsAromaticAtoms() {
      const seenCyc = new Set();
      function eKey(u, v) { return u < v ? (u + "_" + v) : (v + "_" + u); }
      const bOrd = {};
      bonds.forEach(function(b) { bOrd[eKey(b.a, b.b)] = typeof b.order === "number" ? b.order : 1; });
      atoms.forEach(function(start) {
        const sId = start.id;
        function dfs(currId, path, visited) {
          if (path.length >= 6) return;
          adj[currId].forEach(function(e) {
            const nxt = e.to;
            if (nxt === sId && (path.length === 5 || path.length === 6)) {
              const key = path.slice().sort(function(x, y) { return x - y; }).join(",");
              if (seenCyc.has(key)) return;
              seenCyc.add(key);
              const len = path.length;
              let doubles = 0, okElems = true, hasLP = false;
              for (let i = 0; i < len; i++) {
                const u = path[i], v = path[(i + 1) % len], el = atomMap[u].element;
                if (len === 6 && el !== "C" && el !== "N") okElems = false;
                if (len === 5 && el !== "C" && el !== "N" && el !== "O" && el !== "S") okElems = false;
                if ((bOrd[eKey(u, v)] || 1) === 2) doubles++;
                if (len === 5 && (el === "N" || el === "O" || el === "S")) {
                  if (!adj[u].some(function(e2) { return e2.order === 2 && path.indexOf(e2.to) !== -1; })) hasLP = true;
                }
              }
              if ((len === 6 && okElems && doubles === 3) || (len === 5 && okElems && doubles === 2 && hasLP)) {
                path.forEach(function(id) { msAromIds.add(id); });
              }
            } else if (!visited.has(nxt) && nxt > sId) {
              visited.add(nxt); path.push(nxt); dfs(nxt, path, visited); path.pop(); visited.delete(nxt);
            }
          });
        }
        dfs(sId, [sId], new Set([sId]));
      });
    })();
    function isAromaticCarbon(id) {
      return atomMap[id].element === "C" && msAromIds.has(id);
    }

    const hasAromatic = atoms.some(function(a) { return isAromaticCarbon(a.id); });
    const hasAliphAlcohol = atoms.some(function(a) {
      return a.element === "O" && impHMap[a.id] > 0 && adj[a.id].length === 1 &&
        !isAromaticCarbon(adj[a.id][0].to) && !hasCarbonyl(adj[a.id][0].to);
    });
    const hasPhenol = atoms.some(function(a) {
      return a.element === "O" && impHMap[a.id] > 0 && adj[a.id].length === 1 && isAromaticCarbon(adj[a.id][0].to);
    });
    const hasAldehyde = atoms.some(function(a) {
      return hasCarbonyl(a.id) && impHMap[a.id] > 0;
    });
    const hasCooh = atoms.some(function(a) {
      return hasCarbonyl(a.id) && adj[a.id].some(function(e) {
        return atomMap[e.to].element === "O" && e.order === 1 && impHMap[e.to] > 0;
      });
    });

    // 1. Class-aware molecular ion + M+1 / M+2 / M+4 clusters
    const mBaseInt = hasAromatic ? 95 : (hasAliphAlcohol ? 20 : 48);
    addPeak(M, mBaseInt, "[M]⁺•", "Molecular ion" + ((counts.N || 0) % 2 === 1 ? " (odd N)" : ""), "molecular");
    if ((counts.C || 0) >= 2) {
      const m1 = Math.max(2, Math.round(mBaseInt * counts.C * 0.011));
      addPeak(M + 1, m1, "[M+1]⁺•", "¹³C isotope peak", "isotope");
    }
    addIsotopeCluster(M, mBaseInt, counts, "[M+");

    // 2. Real 1-Bond Graph Cleavages (normalize wedge/dash -> 1!)
    function collectSide(startId, blockedA, blockedB) {
      const vis = new Set([startId]), q = [startId];
      while (q.length) {
        const c = q.shift();
        adj[c].forEach(function(e) {
          if ((c === blockedA && e.to === blockedB) || (c === blockedB && e.to === blockedA)) return;
          if (!vis.has(e.to)) { vis.add(e.to); q.push(e.to); }
        });
      }
      return Array.from(vis);
    }

    function formatFragInfo(fAtoms) {
      const fC = {};
      let fH = 0;
      fAtoms.forEach(function(id) {
        const el = atomMap[id].element;
        fC[el] = (fC[el] || 0) + 1;
        fH += impHMap[id];
      });
      if (fH > 0) fC.H = fH;
      let str = "";
      ["C", "H"].concat(Object.keys(fC).filter(function(k) { return k !== "C" && k !== "H"; }).sort()).forEach(function(sym) {
        if (fC[sym]) str += sym + (fC[sym] > 1 ? toSubscriptStr(String(fC[sym])) : "");
      });
      let mass = 0;
      Object.keys(fC).forEach(function(sym) { if (NOMINAL_MASS[sym]) mass += fC[sym] * NOMINAL_MASS[sym]; });
      return { formula: str, mass: Math.round(mass), counts: fC };
    }

    // Stevenson's rule cation stability weighting on the cleavage site atom
    function cationStability(siteId, otherId) {
      const at = atomMap[siteId];
      const otherNbs = adj[siteId].filter(function(e) { return e.to !== otherId; });
      if (at.element === "O" || at.element === "F" || at.element === "Cl" || at.element === "Br" || at.element === "I") return 0.08;
      if (hasCarbonyl(siteId)) return 1.0; // acylium R-C≡O+
      if (at.element === "C" && otherNbs.some(function(e) { return atomMap[e.to].element === "N" || atomMap[e.to].element === "O" || atomMap[e.to].element === "S"; })) {
        return 1.0; // iminium / oxonium / sulfonium resonance stabilized
      }
      if (at.element === "C" && otherNbs.some(function(e) { return isAromaticCarbon(e.to); })) return 0.98; // benzylic / tropylium
      if (at.element === "C" && otherNbs.some(function(e) {
        return atomMap[e.to].element === "C" && adj[e.to].some(function(e2) { return e2.order >= 2 && atomMap[e2.to].element === "C"; });
      })) return 0.85; // allylic
      if (at.element === "C") {
        const cDeg = otherNbs.filter(function(e) { return atomMap[e.to].element === "C"; }).length;
        if (cDeg >= 3) return 0.72; // 3°
        if (cDeg === 2) return 0.52; // 2°
        if (cDeg === 1) return 0.30; // 1°
        return 0.12; // methyl
      }
      return 0.25;
    }

    bonds.forEach(function(b) {
      const ord = typeof b.order === "number" ? b.order : 1;
      if (ord !== 1) return;
      const sideA = collectSide(b.a, b.a, b.b);
      if (sideA.indexOf(b.b) !== -1) return; // inside a ring
      const sideB = collectSide(b.b, b.a, b.b);
      const fragA = formatFragInfo(sideA), fragB = formatFragInfo(sideB);

      const aIsHeteroBonded = atomMap[b.a].element === "C" && adj[b.a].some(function(e) {
        return e.to !== b.b && (atomMap[e.to].element === "O" || atomMap[e.to].element === "N" || atomMap[e.to].element === "S");
      });
      const bIsHeteroBonded = atomMap[b.b].element === "C" && adj[b.b].some(function(e) {
        return e.to !== b.a && (atomMap[e.to].element === "O" || atomMap[e.to].element === "N" || atomMap[e.to].element === "S");
      });
      const aIsAlpha = hasCarbonyl(b.a) || hasCarbonyl(b.b) || aIsHeteroBonded || bIsHeteroBonded;
      const aIsBenz = atomMap[b.a].element === "C" && adj[b.a].some(function(e) {
        return e.to !== b.b && (isAromaticCarbon(e.to) || (atomMap[e.to].element === "C" && adj[e.to].some(function(e2) { return e2.order >= 2 && atomMap[e2.to].element === "C"; })));
      });
      const bIsBenz = atomMap[b.b].element === "C" && adj[b.b].some(function(e) {
        return e.to !== b.a && (isAromaticCarbon(e.to) || (atomMap[e.to].element === "C" && adj[e.to].some(function(e2) { return e2.order >= 2 && atomMap[e2.to].element === "C"; })));
      });

      let baseScore = 38, desc = "σ-Bond cleavage";
      if (aIsBenz || bIsBenz) { baseScore = 96; desc = "Benzylic / allylic cleavage"; }
      else if (aIsAlpha) { baseScore = 92; desc = "α-Cleavage"; }
      else if (atomMap[b.a].element === "Cl" || atomMap[b.a].element === "Br" || atomMap[b.a].element === "I" ||
               atomMap[b.b].element === "Cl" || atomMap[b.b].element === "Br" || atomMap[b.b].element === "I") {
        baseScore = 76; desc = "C–X cleavage";
      }

      const stabA = cationStability(b.a, b.b);
      const stabB = cationStability(b.b, b.a);
      // Slight preference for losing larger alkyl radical on equal-stability acylium/oxonium cleavages
      const sizeBonusA = stabA >= 0.9 ? Math.min(0.15, fragB.mass / 250) : 0;
      const sizeBonusB = stabB >= 0.9 ? Math.min(0.15, fragA.mass / 250) : 0;

      if (fragA.mass >= 15 && fragA.mass < M) {
        const iA = Math.round(baseScore * Math.min(1.0, stabA + sizeBonusA));
        if (iA >= 4) {
          addPeak(fragA.mass, iA, "[" + fragA.formula + "]⁺", desc + " (−" + fragB.formula + ")", "fragment");
          addIsotopeCluster(fragA.mass, iA, fragA.counts, "[" + fragA.formula + "+");
        }
      }
      if (fragB.mass >= 15 && fragB.mass < M) {
        const iB = Math.round(baseScore * Math.min(1.0, stabB + sizeBonusB));
        if (iB >= 4) {
          addPeak(fragB.mass, iB, "[" + fragB.formula + "]⁺", desc + " (−" + fragA.formula + ")", "fragment");
          addIsotopeCluster(fragB.mass, iB, fragB.counts, "[" + fragB.formula + "+");
        }
      }
    });

    // 3. Common rearrangements & neutral losses
    if (hasAliphAlcohol && M - 18 > 14) addPeak(M - 18, 28, "[M − H₂O]⁺•", "Dehydration (−18 Da)", "loss");
    if (hasPhenol && M - 28 > 14) addPeak(M - 28, 42, "[M − CO]⁺•", "Loss of CO (−28 Da)", "loss");
    if (hasAldehyde && M - 1 > 14) addPeak(M - 1, 68, "[M − H]⁺", "Aldehydic H-loss (−1 Da)", "loss");
    if (hasCooh && M - 44 > 14) addPeak(M - 44, 48, "[M − CO₂]⁺•", "Decarboxylation (−44 Da)", "loss");
    if ((counts.Cl || 0) > 0 && M - 36 > 14) addPeak(M - 36, 44, "[M − HCl]⁺•", "Dehydrohalogenation (−36 Da)", "loss");
    if ((counts.Br || 0) > 0 && M - 80 > 14) addPeak(M - 80, 44, "[M − HBr]⁺•", "Dehydrohalogenation (−80 Da)", "loss");
    if ((counts.I || 0) > 0 && M - 128 > 14) addPeak(M - 128, 40, "[M − HI]⁺•", "Dehydrohalogenation (−128 Da)", "loss");
    const hasNitro = atoms.some(function(a) {
      return a.element === "N" && adj[a.id].filter(function(e) { return atomMap[e.to].element === "O"; }).length >= 2;
    });
    if (hasNitro && M - 46 > 14) addPeak(M - 46, 56, "[M − NO₂]⁺", "Loss of NO₂• (−46 Da)", "loss");
    if (hasNitro && M - 30 > 14) addPeak(M - 30, 32, "[M − NO]⁺", "Nitro rearrangement (−30 Da)", "loss");
    if (peaks.some(function(p) { return p.mz === 91; })) addPeak(65, 24, "[C₅H₅]⁺", "Tropylium − C₂H₂ (−26 Da)", "fragment");

    // McLafferty rearrangement (C=O with Cα-Cβ-Cγ chain where Cγ has >= 1 H)
    atoms.forEach(function(co) {
      if (!hasCarbonyl(co.id)) return;
      adj[co.id].forEach(function(eAlpha) {
        const ca = eAlpha.to;
        if (atomMap[ca].element !== "C") return;
        adj[ca].forEach(function(eBeta) {
          const cb = eBeta.to;
          if (cb === co.id || atomMap[cb].element !== "C") return;
          adj[cb].forEach(function(eGamma) {
            const cg = eGamma.to;
            if (cg === ca || atomMap[cg].element !== "C" || impHMap[cg] < 1) return;
            const coSide = collectSide(co.id, ca, cb);
            const info = formatFragInfo(coSide);
            const mclMz = info.mass + 1;
            if (mclMz > 15 && mclMz < M) {
              addPeak(mclMz, 78, "[M − alkene]⁺•", "McLafferty rearrangement (γ-H transfer)", "loss");
            }
          });
        });
      });
    });

    const maxInt = peaks.reduce(function(m, p) { return Math.max(m, p.intensity); }, 1);
    peaks.forEach(function(p) { p.intensity = Math.round((p.intensity / maxInt) * 100); });
    peaks.sort(function(a, b) { return a.mz - b.mz; });
    return { nominalM: M, exactM: +exactM.toFixed(4), peaks: peaks };
  }

  /* ---- Experimental Reference Data (PubChem + MoNA EI-MS + NIST WebBook) ---- */
  const expSpecCache = {}; // smiles -> { status, cid, inchi, inchiKey, pubchemUrl, nistUrl, monaUrl, monaId, monaLabel, expMsPeaks }
  let expSpecDebounce = null;
  let expSpecActiveSmiles = "";

  function parseMonaSpectrum(rawStr) {
    if (!rawStr || typeof rawStr !== "string") return [];
    const bins = {};
    rawStr.trim().split(/\s+/).forEach(function(tok) {
      const parts = tok.split(":");
      if (parts.length !== 2) return;
      const mz = Math.round(parseFloat(parts[0]));
      const inten = parseFloat(parts[1]);
      if (!Number.isFinite(mz) || !Number.isFinite(inten) || mz < 1 || inten <= 0) return;
      if (!bins[mz] || inten > bins[mz]) bins[mz] = inten;
    });
    const arr = Object.keys(bins).map(function(k) {
      return { mz: parseInt(k, 10), raw: bins[k] };
    });
    if (!arr.length) return [];
    const maxRaw = arr.reduce(function(m, p) { return Math.max(m, p.raw); }, 1);
    return arr
      .map(function(p) {
        return {
          mz: p.mz,
          intensity: Math.round((p.raw / maxRaw) * 100),
          ion: "Exp.",
          assignment: "Experimental peak",
          kind: "fragment"
        };
      })
      .filter(function(p) { return p.intensity >= 2; })
      .sort(function(a, b) { return b.intensity - a.intensity; })
      .slice(0, 32)
      .sort(function(a, b) { return a.mz - b.mz; });
  }

  function getMonaMeta(rec, targetName) {
    const meta = Array.isArray(rec && rec.metaData) ? rec.metaData : [];
    const lc = targetName.toLowerCase();
    const hit = meta.find(function(m) { return m && String(m.name || "").toLowerCase() === lc; });
    return hit ? String(hit.value || "") : "";
  }

  async function fetchWithTimeout(url, msTimeout) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function() { ctrl.abort(); }, msTimeout || 7000) : null;
    try {
      return await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function scheduleExpSpecLookup(smiles) {
    if (!smiles) return;
    expSpecActiveSmiles = smiles;
    const cached = expSpecCache[smiles];
    if (cached && cached.status !== "idle") return;
    expSpecCache[smiles] = { status: "loading" };
    if (expSpecDebounce) clearTimeout(expSpecDebounce);
    expSpecDebounce = setTimeout(function() {
      fetchExperimentalSpecRef(smiles);
    }, 350);
  }

  async function fetchExperimentalSpecRef(smiles) {
    const entry = {
      status: "none",
      cid: null,
      inchi: "",
      inchiKey: "",
      pubchemUrl: "",
      nistUrl: "",
      monaUrl: "",
      monaId: "",
      monaLabel: "",
      expMsPeaks: []
    };

    try {
      // 1. Resolve CID, InChI, and InChIKey from PubChem PUG-REST
      const pcUrl = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/smiles/" +
        encodeURIComponent(smiles) + "/property/InChI,InChIKey,Title/JSON";
      const pcResp = await fetchWithTimeout(pcUrl, 6500);
      if (pcResp.ok) {
        const pcData = await pcResp.json();
        const prop = pcData && pcData.PropertyTable && pcData.PropertyTable.Properties && pcData.PropertyTable.Properties[0];
        if (prop) {
          entry.cid = prop.CID || null;
          entry.inchi = prop.InChI || "";
          entry.inchiKey = prop.InChIKey || "";
          if (entry.cid) {
            entry.pubchemUrl = "https://pubchem.ncbi.nlm.nih.gov/compound/" + entry.cid + "#section=Spectral-Information";
          }
          if (entry.inchi) {
            entry.nistUrl = "https://webbook.nist.gov/cgi/cbook.cgi?InChI=" + encodeURIComponent(entry.inchi) + "&Units=SI";
          }
          entry.status = "found";
        }
      }

      // 2. Query MoNA (MassBank of North America) by InChIKey for open experimental MS
      if (entry.inchiKey) {
        const q = "exists(compound.metaData.name:'InChIKey' and compound.metaData.value:'" + entry.inchiKey + "')";
        const monaApi = "https://mona.fiehnlab.ucdavis.edu/rest/spectra/search?query=" +
          encodeURIComponent(q) + "&size=12&page=0";
        const mResp = await fetchWithTimeout(monaApi, 7500);
        if (mResp.ok) {
          const mList = await mResp.json();
          if (Array.isArray(mList) && mList.length > 0) {
            // Rank candidates: strongly prefer EI / GC-MS / MS1 over ESI / MS2
            const ranked = mList.map(function(rec) {
              const ionType = (getMonaMeta(rec, "ionization") || getMonaMeta(rec, "ionization mode")).toUpperCase();
              const inst = getMonaMeta(rec, "instrument type") || getMonaMeta(rec, "instrument");
              const msLvl = (getMonaMeta(rec, "ms level") || "").toUpperCase();
              const peaks = parseMonaSpectrum(rec.spectrum);
              let score = peaks.length ? 10 : -100;
              if (/\bEI\b|ELECTRON/i.test(ionType + " " + inst)) score += 60;
              if (/GC/i.test(inst)) score += 25;
              if (msLvl === "MS" || msLvl === "MS1") score += 15;
              if (peaks.length >= 4 && peaks.length <= 28) score += 8;
              return { rec: rec, score: score, peaks: peaks, ionType: ionType, inst: inst, msLvl: msLvl };
            }).filter(function(x) { return x.peaks.length > 0; }).sort(function(a, b) { return b.score - a.score; });

            if (ranked.length > 0) {
              const best = ranked[0];
              entry.expMsPeaks = best.peaks;
              entry.monaId = String(best.rec.id || "").replace(/[^A-Za-z0-9._-]/g, "");
              if (entry.monaId) {
                entry.monaUrl = "https://mona.fiehnlab.ucdavis.edu/spectra/display/" + encodeURIComponent(entry.monaId);
              }
              const tagBits = [];
              if (/\bEI\b|ELECTRON/i.test(best.ionType + " " + best.inst)) tagBits.push("EI-MS");
              else if (best.ionType) tagBits.push(best.ionType.replace(/[^A-Za-z0-9+/-]/g, ""));
              if (best.msLvl && tagBits.join(" ").indexOf(best.msLvl) === -1) tagBits.push(best.msLvl);
              entry.monaLabel = tagBits.length ? tagBits.join(" ") : "MS";
              entry.status = "found";
            }
          }
        }
      }
    } catch (e) {
      if (!entry.pubchemUrl && !entry.nistUrl) entry.status = "error";
    }

    expSpecCache[smiles] = entry;
    if (molState.sideTab === "spec" && molState.specMode === "sim" && expSpecActiveSmiles === smiles) {
      renderSpectroscopyPanel();
    }
  }

  function renderSpectroscopyPanel() {
    if (molState.sideTab !== "spec" || molState.specMode !== "sim") return;
    const canvas = document.getElementById("specCanvas");
    const thead = document.getElementById("specTableHead");
    const tbody = document.getElementById("specTableBody");
    if (!canvas || !thead || !tbody) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    const W = rect.width > 0 ? rect.width : (canvas.clientWidth || 330);
    const H = rect.height > 0 ? rect.height : (canvas.clientHeight || 165);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const textColor = ptState.darkMode ? "#cbd5e1" : "#334155";
    const gridColor = ptState.darkMode ? "rgba(148,163,184,0.16)" : "rgba(100,116,139,0.18)";
    const spec = predictSpectraFromGraph();
    const ms = predictMsPeaksFromGraph();
    lastSimulatedSpec = { ir: spec.ir, hnmr: spec.hnmr, cnmr: spec.cnmr, ms: ms };

    // Trigger background PubChem/MoNA experimental lookup for the current canvas molecule
    const curSmiles = molState.atoms.length ? buildFullCanvasSmiles() : "";
    if (curSmiles && curSmiles.indexOf(".") === -1) {
      scheduleExpSpecLookup(curSmiles);
    }
    const expRef = (curSmiles && expSpecCache[curSmiles]) ? expSpecCache[curSmiles] : null;
    const hasExpMs = Boolean(expRef && expRef.expMsPeaks && expRef.expMsPeaks.length > 0);
    const usingExpMs = Boolean(molState.specType === "ms" && hasExpMs && molState.msUseExp);
    const displayMs = usingExpMs
      ? { nominalM: ms.nominalM, exactM: ms.exactM, peaks: expRef.expMsPeaks, isExp: true, label: expRef.monaLabel }
      : { nominalM: ms.nominalM, exactM: ms.exactM, peaks: ms.peaks, isExp: false, label: "" };
    lastSimulatedSpec.ms = displayMs;

    // Sync Source, References & Controls inside the #specGearMenu popover
    const specGearBtnEl = document.getElementById("specGearBtn");
    if (specGearBtnEl) specGearBtnEl.classList.toggle("has-exp", usingExpMs);

    const srcBadge = document.getElementById("specSourceBadge");
    if (srcBadge) {
      if (usingExpMs) {
        srcBadge.className = "spec-source-pill exp";
        srcBadge.textContent = "Experimental • MoNA (" + expRef.monaLabel + ")";
      } else if (molState.specType === "hnmr" || molState.specType === "cnmr") {
        const hasHose = (molState.specType === "hnmr" ? spec.hnmr : spec.cnmr).some(function(p) { return p.source === "HOSE"; });
        srcBadge.className = "spec-source-pill pred";
        srcBadge.textContent = hasHose ? "Predicted • HOSE + Rules" : "Predicted • Rule-Based";
      } else {
        srcBadge.className = "spec-source-pill pred";
        srcBadge.textContent = "Predicted • Rule-Based";
      }
    }

    const refLinks = document.getElementById("specRefLinks");
    if (refLinks) {
      const links = [];
      if (expRef && expRef.status === "loading") {
        links.push('<span style="font-size:0.68rem;color:var(--text-muted);">Checking refs…</span>');
      } else if (expRef) {
        if (expRef.pubchemUrl) links.push('<a class="news-link spec-ref-link" href="' + expRef.pubchemUrl + '" target="_blank" rel="noopener noreferrer">PubChem ' + UI_ICONS.arrowUpRight + "</a>");
        if (expRef.nistUrl) links.push('<a class="news-link spec-ref-link" href="' + expRef.nistUrl + '" target="_blank" rel="noopener noreferrer">NIST ' + UI_ICONS.arrowUpRight + "</a>");
        if (molState.specType === "ms" && expRef.monaUrl) links.push('<a class="news-link spec-ref-link" href="' + expRef.monaUrl + '" target="_blank" rel="noopener noreferrer">MoNA ' + UI_ICONS.arrowUpRight + "</a>");
      }
      refLinks.innerHTML = links.join("");
    }

    const msOptSec = document.getElementById("specMsOptSec");
    if (msOptSec) msOptSec.style.display = (molState.specType === "ms" && hasExpMs) ? "flex" : "none";
    const msUseExpChk = document.getElementById("msUseExpChk");
    if (msUseExpChk) msUseExpChk.checked = Boolean(molState.msUseExp);

    const nmrOptSec = document.getElementById("specNmrOptSec");
    const isNmrView = molState.specType === "hnmr" || molState.specType === "cnmr";
    if (nmrOptSec) nmrOptSec.style.display = isNmrView ? "flex" : "none";
    const nmrFreqWrap = document.getElementById("nmrFreqWrap");
    const nmrIntWrap = document.getElementById("nmrIntWrap");
    const nmrDeptWrap = document.getElementById("nmrDeptWrap");
    if (nmrFreqWrap) nmrFreqWrap.style.display = molState.specType === "hnmr" ? "flex" : "none";
    if (nmrIntWrap) nmrIntWrap.style.display = molState.specType === "hnmr" ? "flex" : "none";
    if (nmrDeptWrap) nmrDeptWrap.style.display = molState.specType === "cnmr" ? "flex" : "none";
    const freqSelEl = document.getElementById("nmrFreqSel");
    const solvSelEl = document.getElementById("nmrSolvSel");
    const intChkEl = document.getElementById("nmrIntChk");
    const deptChkEl = document.getElementById("nmrDeptChk");
    if (freqSelEl) freqSelEl.value = String(molState.nmrFreqMHz || 400);
    if (solvSelEl) solvSelEl.value = molState.nmrSolvent || "none";
    if (intChkEl) intChkEl.checked = Boolean(molState.hnmrShowIntegral);
    if (deptChkEl) deptChkEl.checked = Boolean(molState.cnmrDept135);

    const padL = 28, padR = 12, padT = 14, padB = 24;
    const plotW = W - padL - padR, plotH = H - padT - padB;

    function drawHighlightMarker(xPx, labelText) {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(xPx, padT); ctx.lineTo(xPx, padT + plotH); ctx.stroke();
      ctx.fillStyle = "#f59e0b";
      ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
      ctx.fillText(labelText, Math.min(padL + plotW - 42, Math.max(padL + 2, xPx + 4)), padT + 10);
      ctx.restore();
    }

    if (molState.specType === "ir") {
      thead.innerHTML = "<tr><th>cm⁻¹</th><th>Band</th><th>Assignment</th></tr>";
      if (!spec.ir.length) tbody.innerHTML = '<tr><td colspan="3" style="color:var(--text-muted);">Draw a molecule to simulate IR bands.</td></tr>';
      else tbody.innerHTML = spec.ir.map(function(p) {
        const intLabel = p.intensity >= 0.8 ? "Strong" : (p.intensity >= 0.55 ? "Medium" : "Weak");
        const act = molState.specHighlightVal === p.wn ? ' style="background:rgba(245,158,11,0.16);"' : "";
        return '<tr data-spec-val="' + p.wn + '" style="cursor:pointer;"' + act + "><td class='mono'><strong>" + p.wn + "</strong></td><td>" + intLabel + "</td><td>" + p.label + "</td></tr>";
      }).join("");

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
      [4000, 3000, 2000, 1500, 1000, 500].forEach(function(wn) {
        const x = padL + ((4000 - wn) / 3600) * plotW;
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(String(wn), x - 11, padT + plotH + 14);
      });
      ctx.fillText("%T", 6, padT + 8);
      ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113"; ctx.lineWidth = 1.9; ctx.beginPath();
      for (let px = 0; px <= plotW; px++) {
        const wn = 4000 - (px / plotW) * 3600;
        let absSum = 0;
        spec.ir.forEach(function(b) { const d = (wn - b.wn) / b.width; absSum += b.intensity / (1 + d * d); });
        const y = padT + (1 - Math.max(0.06, Math.exp(-1.45 * absSum))) * plotH;
        if (px === 0) ctx.moveTo(padL + px, y); else ctx.lineTo(padL + px, y);
      }
      ctx.stroke();
      if (molState.specHighlightVal !== null && spec.ir.some(function(p) { return p.wn === molState.specHighlightVal; })) {
        drawHighlightMarker(padL + ((4000 - molState.specHighlightVal) / 3600) * plotW, molState.specHighlightVal + " cm⁻¹");
      }
    } else if (molState.specType === "hnmr") {
      thead.innerHTML = "<tr><th>δ (ppm)</th><th>Int. / Mult.</th><th>Environment</th></tr>";
      if (!spec.hnmr.length) tbody.innerHTML = '<tr><td colspan="3" style="color:var(--text-muted);">No protons detected.</td></tr>';
      else tbody.innerHTML = spec.hnmr.map(function(p) {
        const act = molState.specHighlightVal === p.shift ? ' style="background:rgba(245,158,11,0.16);"' : "";
        const srcTag = p.source === "HOSE" ? ' <span class="fg-badge" style="font-size:0.58rem;padding:0 4px;">HOSE</span>' : "";
        return '<tr data-spec-val="' + p.shift + '" style="cursor:pointer;"' + act + "><td class='mono'><strong>" + p.shift.toFixed(2) + "</strong></td><td class='mono'>" + p.integration + "H (" + p.mult + ")</td><td>" + p.assign + srcTag + "</td></tr>";
      }).join("");

      const freqMHz = molState.nmrFreqMHz || 400;
      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
      for (let ppm = 12; ppm >= 0; ppm -= 2) {
        const x = padL + ((13 - ppm) / 13) * plotW;
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(String(ppm), x - 5, padT + plotH + 14);
      }
      ctx.fillText("¹H (" + freqMHz + ")", 4, padT + 8);

      // Optional solvent residual & TMS reference markers
      const SOLV_H = {
        cdcl3: [{ ppm: 7.26, lbl: "CDCl₃" }, { ppm: 0.0, lbl: "TMS" }],
        dmso:  [{ ppm: 3.33, lbl: "H₂O" }, { ppm: 2.50, lbl: "DMSO" }, { ppm: 0.0, lbl: "TMS" }],
        d2o:   [{ ppm: 4.79, lbl: "HOD" }],
        cd3od: [{ ppm: 4.87, lbl: "H₂O" }, { ppm: 3.31, lbl: "CD₃OD" }, { ppm: 0.0, lbl: "TMS" }]
      };
      (SOLV_H[molState.nmrSolvent] || []).forEach(function(ref) {
        const rx = padL + ((13 - ref.ppm) / 13) * plotW;
        ctx.save();
        ctx.setLineDash([2, 2]);
        ctx.strokeStyle = ptState.darkMode ? "rgba(148,163,184,0.55)" : "rgba(71,85,105,0.55)";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(rx, padT + plotH); ctx.lineTo(rx, padT + 14); ctx.stroke();
        ctx.fillStyle = ptState.darkMode ? "#94a3b8" : "#64748b";
        ctx.font = "600 8px 'IBM Plex Sans', sans-serif";
        ctx.fillText(ref.lbl, Math.min(padL + plotW - 24, Math.max(padL, rx - 10)), padT + 11);
        ctx.restore();
      });

      const subLines = [];
      function pascalRow(n) { const r = [1]; for (let k = 1; k <= n; k++) r.push(r[k - 1] * (n - k + 1) / k); return r; }
      const sharpW = 0.0085 * (400 / freqMHz);
      spec.hnmr.forEach(function(p) {
        const n = Math.min(7, p.nSplit || 0), coeffs = pascalRow(n), sumC = coeffs.reduce(function(s, v) { return s + v; }, 0);
        const jPpm = (p.jHz || 7.0) / freqMHz;
        coeffs.forEach(function(c, idx) {
          const w = p.broad ? 0.055 : sharpW;
          subLines.push({ ppm: p.shift + (idx - n / 2) * jPpm, amp: (p.integration * (c / sumC)) / (Math.PI * w), w: w });
        });
      });

      const rawVals = [];
      let maxVal = 0.1;
      for (let px = 0; px <= plotW; px++) {
        const ppm = 13 - (px / plotW) * 13;
        let yVal = 0;
        subLines.forEach(function(sl) { const d = (ppm - sl.ppm) / sl.w; yVal += sl.amp / (1 + d * d); });
        rawVals.push(yVal);
        if (yVal > maxVal) maxVal = yVal;
      }

      // Optional cumulative integration staircase (left -> right: 13 ppm -> 0 ppm)
      if (molState.hnmrShowIntegral && rawVals.length > 0 && spec.hnmr.length > 0) {
        const cum = [];
        let acc = 0;
        for (let px = 0; px < rawVals.length; px++) { acc += rawVals[px]; cum.push(acc); }
        const totalArea = acc || 1;
        ctx.save();
        ctx.strokeStyle = ptState.darkMode ? "rgba(52,211,153,0.7)" : "rgba(22,163,74,0.65)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        cum.forEach(function(v, px) {
          const y = padT + plotH - (v / totalArea) * (plotH * 0.72) - 4;
          if (px === 0) ctx.moveTo(padL + px, y); else ctx.lineTo(padL + px, y);
        });
        ctx.stroke();
        const labelHalo = ptState.darkMode ? "#0b1120" : "#f8fafc";
        ctx.fillStyle = ptState.darkMode ? "#6ee7b7" : "#15803d";
        ctx.strokeStyle = labelHalo;
        ctx.lineWidth = 3;
        ctx.lineJoin = "round";
        ctx.font = "700 8px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";

        const placedBoxes = [];
        const offsets = [13, 0, -13, 22, -22, 32, -32];
        spec.hnmr.forEach(function(p) {
          const lbl = p.integration + "H";
          const lblW = ctx.measureText(lbl).width;
          const halfW = lblW / 2;
          const pxIdx = Math.max(0, Math.min(cum.length - 1, Math.round(((13 - p.shift) / 13) * plotW)));
          const refIdx = Math.min(cum.length - 1, pxIdx + 4);
          const baseIy = Math.max(padT + 11, Math.min(padT + plotH - 6, padT + plotH - (cum[refIdx] / totalArea) * (plotH * 0.72) - 6));

          let bestX = null, bestY = baseIy;
          for (let oi = 0; oi < offsets.length; oi++) {
            const cx = Math.max(padL + halfW + 2, Math.min(padL + plotW - halfW - 2, padL + pxIdx + offsets[oi]));
            const x0 = Math.max(0, Math.floor(cx - padL - halfW - 2));
            const x1 = Math.min(rawVals.length - 1, Math.ceil(cx - padL + halfW + 2));
            let localMax = 0;
            for (let k = x0; k <= x1; k++) {
              if (rawVals[k] > localMax) localMax = rawVals[k];
            }
            const peakTopY = padT + plotH - (localMax / maxVal) * (plotH * 0.88);
            const hitsPeak = peakTopY <= baseIy + 2;
            const hitsLbl = placedBoxes.some(function(b) {
              return !(cx + halfW + 2 < b.x0 || cx - halfW - 2 > b.x1 || baseIy + 1 < b.y0 || baseIy - 9 > b.y1);
            });
            if (!hitsPeak && !hitsLbl) { bestX = cx; break; }
          }

          if (bestX === null) {
            bestX = Math.max(padL + halfW + 2, Math.min(padL + plotW - halfW - 2, padL + pxIdx + 13));
            while (bestY > padT + 11 && placedBoxes.some(function(b) {
              return !(bestX + halfW + 2 < b.x0 || bestX - halfW - 2 > b.x1 || bestY + 1 < b.y0 || bestY - 9 > b.y1);
            })) {
              bestY -= 9;
            }
          }

          placedBoxes.push({ x0: bestX - halfW - 2, x1: bestX + halfW + 2, y0: bestY - 9, y1: bestY + 1 });
          ctx.strokeText(lbl, bestX, bestY);
          ctx.fillText(lbl, bestX, bestY);
        });
        ctx.restore();
      }

      ctx.strokeStyle = ptState.darkMode ? "#38bdf8" : "#1d4ed8"; ctx.lineWidth = 1.8; ctx.beginPath();
      rawVals.forEach(function(v, px) {
        const y = padT + plotH - (v / maxVal) * (plotH * 0.88);
        if (px === 0) ctx.moveTo(padL + px, y); else ctx.lineTo(padL + px, y);
      });
      ctx.stroke();
      if (molState.specHighlightVal !== null && spec.hnmr.some(function(p) { return p.shift === molState.specHighlightVal; })) {
        drawHighlightMarker(padL + ((13 - molState.specHighlightVal) / 13) * plotW, molState.specHighlightVal.toFixed(2) + " ppm");
      }
    } else if (molState.specType === "cnmr") {
      thead.innerHTML = "<tr><th>δ (ppm)</th><th>DEPT</th><th>Assignment</th></tr>";
      if (!spec.cnmr.length) tbody.innerHTML = '<tr><td colspan="3" style="color:var(--text-muted);">No carbons detected.</td></tr>';
      else tbody.innerHTML = spec.cnmr.map(function(p) {
        const isSuppressed = molState.cnmrDept135 && p.dept === "Cq";
        const act = molState.specHighlightVal === p.shift
          ? ' style="background:rgba(245,158,11,0.16);' + (isSuppressed ? "opacity:0.45;" : "") + '"'
          : (isSuppressed ? ' style="opacity:0.45;"' : "");
        const deptHtml = p.dept === "Cq" ? "C<sub>q</sub>" : p.dept;
        const srcTag = p.source === "HOSE" ? ' <span class="fg-badge" style="font-size:0.58rem;padding:0 4px;">HOSE</span>' : "";
        return '<tr data-spec-val="' + p.shift + '" style="cursor:pointer;"' + act + "><td class='mono'><strong>" + p.shift.toFixed(1) + "</strong></td><td class='mono'>" + deptHtml + " (" + p.count + "C)</td><td>" + p.assign + srcTag + "</td></tr>";
      }).join("");

      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
      [200, 160, 120, 80, 40, 0].forEach(function(ppm) {
        const x = padL + ((220 - ppm) / 220) * plotW;
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(String(ppm), x - 8, padT + plotH + 14);
      });
      ctx.fillText(molState.cnmrDept135 ? "D135" : "¹³C", 3, padT + 8);

      // Optional 13C solvent multiplet markers (ignored in DEPT-135 since deuterated = no H)
      const SOLV_C = {
        cdcl3: { ppm: 77.16, lbl: "CDCl₃ (t)", n: 3 },
        dmso:  { ppm: 39.52, lbl: "DMSO (sept)", n: 7 },
        cd3od: { ppm: 49.00, lbl: "CD₃OD (sept)", n: 7 }
      };
      const baseLineY = molState.cnmrDept135 ? (padT + plotH * 0.52) : (padT + plotH);
      const maxBarH = molState.cnmrDept135 ? (plotH * 0.42) : (plotH * 0.85);

      if (!molState.cnmrDept135 && SOLV_C[molState.nmrSolvent]) {
        const sv = SOLV_C[molState.nmrSolvent];
        ctx.save();
        ctx.strokeStyle = ptState.darkMode ? "rgba(148,163,184,0.55)" : "rgba(100,116,139,0.55)";
        ctx.lineWidth = 1.4;
        for (let k = 0; k < sv.n; k++) {
          const sx = padL + ((220 - (sv.ppm + (k - (sv.n - 1) / 2) * 0.35)) / 220) * plotW;
          ctx.beginPath(); ctx.moveTo(sx, baseLineY); ctx.lineTo(sx, baseLineY - maxBarH * 0.25); ctx.stroke();
        }
        const cxS = padL + ((220 - sv.ppm) / 220) * plotW;
        ctx.fillStyle = ptState.darkMode ? "#94a3b8" : "#64748b";
        ctx.font = "600 8px 'IBM Plex Sans', sans-serif";
        ctx.fillText(sv.lbl, Math.max(padL, cxS - 18), baseLineY - maxBarH * 0.28 - 2);
        ctx.restore();
      }

      const maxCnt = Math.max(1, Math.max.apply(null, spec.cnmr.map(function(p) { return p.count; })));
      ctx.strokeStyle = ptState.darkMode ? "#4ade80" : "#1b5e20"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(padL, baseLineY); ctx.lineTo(padL + plotW, baseLineY); ctx.stroke();

      spec.cnmr.forEach(function(p) {
        if (molState.cnmrDept135 && p.dept === "Cq") return;
        const relaxFactor = (!molState.cnmrDept135 && p.dept === "Cq") ? 0.45 : 1.0;
        const dir = (molState.cnmrDept135 && p.dept === "CH2") ? 1 : -1; // UP for CH3/CH, DOWN for CH2
        const x = padL + ((220 - p.shift) / 220) * plotW;
        const barH = (p.count / maxCnt) * relaxFactor * maxBarH;
        ctx.strokeStyle = (molState.cnmrDept135 && p.dept === "CH2")
          ? (ptState.darkMode ? "#f87171" : "#b91c1c")
          : (ptState.darkMode ? "#4ade80" : "#1b5e20");
        ctx.beginPath(); ctx.moveTo(x, baseLineY); ctx.lineTo(x, baseLineY + dir * barH); ctx.stroke();
      });
      if (molState.specHighlightVal !== null && spec.cnmr.some(function(p) { return p.shift === molState.specHighlightVal; })) {
        drawHighlightMarker(padL + ((220 - molState.specHighlightVal) / 220) * plotW, molState.specHighlightVal.toFixed(1) + " ppm");
      }
    } else if (molState.specType === "ms") {
      thead.innerHTML =
        (ms.nominalM > 0 ? '<tr><th colspan="3" style="font-size:0.68rem;color:var(--text-secondary);">Nominal M = ' + ms.nominalM + " Da &nbsp;•&nbsp; Exact M = " + ms.exactM.toFixed(4) + " Da</th></tr>" : "") +
        "<tr><th>m/z</th><th>Rel. %</th><th>Ion &amp; Assignment</th></tr>";
      if (!displayMs.peaks.length) tbody.innerHTML = '<tr><td colspan="3" style="color:var(--text-muted);">Draw a molecule to simulate EI-MS.</td></tr>';
      else tbody.innerHTML = displayMs.peaks.map(function(p) {
        const act = molState.specHighlightVal === p.mz ? ' style="background:rgba(245,158,11,0.16);"' : "";
        return '<tr data-spec-val="' + p.mz + '" style="cursor:pointer;"' + act + "><td class='mono'><strong>" + p.mz + "</strong></td><td class='mono'>" + p.intensity + "%</td><td><span class='mono'>" + p.ion + "</span> — " + p.assignment + "</td></tr>";
      }).join("");

      const maxPeakMz = displayMs.peaks.reduce(function(m, p) { return Math.max(m, p.mz); }, 0);
      const maxMz = Math.max(120, (displayMs.nominalM || 100) + 15, maxPeakMz + 15);
      ctx.strokeStyle = gridColor; ctx.fillStyle = textColor; ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
      const step = maxMz > 240 ? 50 : 25;
      for (let mz = 0; mz <= maxMz; mz += step) {
        const x = padL + (mz / maxMz) * plotW;
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
        ctx.fillText(String(mz), x - 8, padT + plotH + 14);
      }
      ctx.fillText("%I", 6, padT + 8);
      ctx.beginPath(); ctx.moveTo(padL, padT + plotH); ctx.lineTo(padL + plotW, padT + plotH); ctx.stroke();
      ctx.strokeStyle = displayMs.isExp
        ? (ptState.darkMode ? "#34d399" : "#15803d")
        : (ptState.darkMode ? "#f59e0b" : "#b45309");
      ctx.lineWidth = 2.0;
      displayMs.peaks.forEach(function(p) {
        const x = padL + (p.mz / maxMz) * plotW, barH = (p.intensity / 100) * (plotH * 0.86);
        ctx.beginPath(); ctx.moveTo(x, padT + plotH); ctx.lineTo(x, padT + plotH - barH); ctx.stroke();
      });
      if (molState.specHighlightVal !== null && displayMs.peaks.some(function(p) { return p.mz === molState.specHighlightVal; })) {
        drawHighlightMarker(padL + (molState.specHighlightVal / maxMz) * plotW, "m/z " + molState.specHighlightVal);
      }
    }
  }

  function runExperimentalPeakIdentifier() {
    const typeEl = document.getElementById("specIdType");
    const valEl = document.getElementById("specIdVal");
    const traitEl = document.getElementById("specIdTrait");
    const outEl = document.getElementById("specIdMatches");
    if (!typeEl || !valEl || !traitEl || !outEl) return;

    const method = typeEl.value, trait = traitEl.value;
    const nums = String(valEl.value || "").split(/[\s,;]+/).map(parseFloat).filter(Number.isFinite);
    if (!nums.length) {
      outEl.innerHTML = '<div style="font-size:0.78rem;color:var(--text-muted);">Enter one or more peak values (comma-separated).</div>';
      return;
    }

    const IR_DB = [
      { min: 3200, max: 3650, shape: "broad", title: "O–H Stretch (Alcohol / Phenol)", detail: "3200–3600 cm⁻¹, broad H-bonded." },
      { min: 2500, max: 3300, shape: "broad", title: "O–H Stretch (Carboxylic Acid)", detail: "2500–3300 cm⁻¹, very broad; pair with ~1710 cm⁻¹ C=O." },
      { min: 3300, max: 3500, shape: "sharp", title: "N–H Stretch (Amine / Amide)", detail: "3300–3500 cm⁻¹; 1° −NH₂ shows two spikes." },
      { min: 3260, max: 3330, shape: "sharp", title: "≡C–H Stretch (Terminal Alkyne)", detail: "3260–3330 cm⁻¹, strong & sharp." },
      { min: 3000, max: 3100, shape: "sharp", title: "=C–H Stretch (Alkene / Aromatic)", detail: "3000–3100 cm⁻¹, sp² C–H." },
      { min: 2850, max: 2990, shape: "sharp", title: "C–H Stretch (Alkane sp³)", detail: "2850–2990 cm⁻¹." },
      { min: 2700, max: 2840, shape: "sharp", title: "C–H Fermi Doublet (Aldehyde)", detail: "2720 & 2820 cm⁻¹; pair with ~1725 cm⁻¹ C=O." },
      { min: 2540, max: 2600, shape: "sharp", title: "S–H Stretch (Thiol)", detail: "2550–2600 cm⁻¹, weak." },
      { min: 2210, max: 2260, shape: "sharp", title: "C≡N Stretch (Nitrile)", detail: "2210–2260 cm⁻¹, sharp." },
      { min: 2100, max: 2260, shape: "sharp", title: "C≡C Stretch (Alkyne)", detail: "2100–2260 cm⁻¹." },
      { min: 1765, max: 1835, shape: "sharp", title: "C=O Stretch (Acid Chloride / Anhydride / Strained Ring)", detail: "Anhydride: 1820 & 1760; Acid Cl: ~1800; Cyclobutanone: ~1780 cm⁻¹." },
      { min: 1735, max: 1755, shape: "sharp", title: "C=O Stretch (Ester / Cyclopentanone)", detail: "1735–1750 cm⁻¹ + strong C–O (1050–1300)." },
      { min: 1718, max: 1740, shape: "sharp", title: "C=O Stretch (Aldehyde)", detail: "1720–1740 cm⁻¹ + 2720/2820 cm⁻¹ C–H." },
      { min: 1700, max: 1725, shape: "sharp", title: "C=O Stretch (Ketone / Acid)", detail: "1705–1725 cm⁻¹." },
      { min: 1630, max: 1690, shape: "sharp", title: "Amide C=O / Conj. C=O / Alkene C=C", detail: "Amide: 1630–1680; Alkene: 1620–1680 cm⁻¹." },
      { min: 1450, max: 1610, shape: "sharp", title: "Aromatic C=C / Nitro N=O / COO⁻", detail: "Aromatic ~1600 & 1495; Nitro ~1530; Carboxylate ~1570 cm⁻¹." },
      { min: 1000, max: 1360, shape: "sharp", title: "C–O / C–F / S=O / NO₂ Stretch", detail: "C–O 1050–1300; C–F 1000–1350; S=O ~1350 & 1160 cm⁻¹." },
      { min: 500, max: 850, shape: "sharp", title: "C–X Haloalkane / Ar–H oop", detail: "Mono: 690/750; Para: ~820; C–Cl: 600–800; C–Br: 500–650 cm⁻¹." }
    ];

    const HNMR_DB = [
      { min: 10.5, max: 13.0, mults: ["s"], title: "Carboxylic Acid (R–COOH)", detail: "10.5–13.0 ppm, broad 1H." },
      { min: 9.3, max: 10.2, mults: ["s", "d", "t", "q"], title: "Aldehyde (R–CHO)", detail: "9.4–10.0 ppm, small J (~2.8 Hz)." },
      { min: 6.5, max: 8.5, mults: ["s", "d", "t", "m"], title: "Aromatic (Ar–H) / Amide NH / Formate", detail: "6.5–8.5 ppm." },
      { min: 4.5, max: 7.0, mults: ["s"], title: "Phenol (Ar–OH) / Exchangeable NH", detail: "Variable broad singlet (D₂O-exchangeable)." },
      { min: 4.5, max: 6.5, mults: ["d", "t", "q", "m"], title: "Vinylic (C=C–H) / α-F", detail: "4.5–6.5 ppm." },
      { min: 3.3, max: 4.6, mults: ["s", "d", "t", "q", "m"], title: "α-O / α-Halogen (–CH₂–O / –CH–X)", detail: "3.3–4.5 ppm." },
      { min: 2.0, max: 2.8, mults: ["s", "d", "t", "q", "m"], title: "α-C=O / Benzylic / α-S / ≡CH", detail: "2.0–2.8 ppm." },
      { min: 1.0, max: 5.0, mults: ["s"], title: "Alcohol (R–OH) / Amine (R–NH₂)", detail: "1.0–5.0 ppm, concentration-dependent broad singlet." },
      { min: 1.2, max: 1.9, mults: ["d", "t", "q", "m"], title: "Aliphatic –CH₂– / >CH–", detail: "1.2–1.9 ppm." },
      { min: 0.7, max: 1.2, mults: ["s", "d", "t"], title: "Aliphatic –CH₃", detail: "0.7–1.2 ppm." }
    ];

    const CNMR_DB = [
      { min: 190, max: 220, title: "Ketone / Aldehyde C=O", detail: "190–220 ppm." },
      { min: 160, max: 185, title: "Acid / Ester / Amide C=O", detail: "160–185 ppm." },
      { min: 115, max: 160, title: "Aromatic / Alkene sp² / C≡N", detail: "115–160 ppm." },
      { min: 92, max: 115, title: "Acetal / Ketal / Terminal =CH₂ / Enol C", detail: "92–115 ppm." },
      { min: 65, max: 90, title: "Alkyne sp C≡C", detail: "65–90 ppm." },
      { min: 50, max: 80, title: "sp³ C–O / C–N", detail: "50–80 ppm." },
      { min: 5, max: 48, title: "Aliphatic sp³ Carbons", detail: "5–48 ppm." }
    ];

    const MS_DB = [
      { mz: 15, kind: "fragment", title: "m/z 15 — [CH₃]⁺", detail: "Methyl cation." },
      { mz: 18, kind: "fragment", title: "m/z 18 — [H₂O]⁺• / [NH₄]⁺", detail: "Water or ammonium ion." },
      { mz: 28, kind: "fragment", title: "m/z 28 — [CO]⁺• / [C₂H₄]⁺• / [N₂]⁺•", detail: "Carbonyl/alkene loss or background N₂." },
      { mz: 29, kind: "fragment", title: "m/z 29 — [C₂H₅]⁺ / [CHO]⁺", detail: "Ethyl or formyl cation." },
      { mz: 30, kind: "fragment", title: "m/z 30 — [CH₂=NH₂]⁺", detail: "1° amine α-cleavage base peak." },
      { mz: 31, kind: "fragment", title: "m/z 31 — [CH₂=OH]⁺", detail: "1° alcohol α-cleavage oxonium." },
      { mz: 39, kind: "fragment", title: "m/z 39 — [C₃H₃]⁺", detail: "Propargyl / aromatic ring fragment." },
      { mz: 41, kind: "fragment", title: "m/z 41 — [C₃H₅]⁺", detail: "Allyl cation." },
      { mz: 43, kind: "fragment", title: "m/z 43 — [CH₃CO]⁺ / [C₃H₇]⁺", detail: "Acylium or propyl cation." },
      { mz: 44, kind: "fragment", title: "m/z 44 — [CO₂]⁺• / [CH₂=CHOH]⁺•", detail: "CO₂ or aldehyde McLafferty ion." },
      { mz: 45, kind: "fragment", title: "m/z 45 — [CH₃CH=OH]⁺ / [COOH]⁺", detail: "2° alcohol / ethoxy / carboxyl." },
      { mz: 51, kind: "fragment", title: "m/z 51 — [C₄H₃]⁺", detail: "Phenyl confirmation (−C₂H₂ from 77)." },
      { mz: 55, kind: "fragment", title: "m/z 55 — [C₄H₇]⁺", detail: "Butenyl / cyclohexyl fragment." },
      { mz: 57, kind: "fragment", title: "m/z 57 — [C₄H₉]⁺ / [C₂H₅CO]⁺", detail: "Butyl or propionyl cation." },
      { mz: 58, kind: "fragment", title: "m/z 58 — [CH₂=C(OH)CH₃]⁺•", detail: "Methyl ketone McLafferty ion." },
      { mz: 60, kind: "fragment", title: "m/z 60 — [CH₂=C(OH)₂]⁺•", detail: "Carboxylic acid McLafferty ion." },
      { mz: 65, kind: "fragment", title: "m/z 65 — [C₅H₅]⁺", detail: "Cyclopentadienyl (−C₂H₂ from tropylium 91)." },
      { mz: 69, kind: "fragment", title: "m/z 69 — [CF₃]⁺ / [C₅H₉]⁺", detail: "Trifluoromethyl or pentenyl cation." },
      { mz: 71, kind: "fragment", title: "m/z 71 — [C₅H₁₁]⁺ / [C₃H₇CO]⁺", detail: "Pentyl or butyryl cation." },
      { mz: 77, kind: "fragment", title: "m/z 77 — [C₆H₅]⁺", detail: "Phenyl cation." },
      { mz: 79, kind: "fragment", title: "m/z 79 — [⁷⁹Br]⁺", detail: "Bromine atom ion (pair with m/z 81)." },
      { mz: 81, kind: "isotope",  title: "m/z 81 — [⁸¹Br]⁺", detail: "Bromine isotope ion (1:1 with m/z 79)." },
      { mz: 91, kind: "fragment", title: "m/z 91 — [C₇H₇]⁺", detail: "Tropylium / benzyl cation." },
      { mz: 105, kind: "fragment", title: "m/z 105 — [C₆H₅CO]⁺", detail: "Benzoyl cation." },
      { mz: 127, kind: "fragment", title: "m/z 127 — [I]⁺", detail: "Iodine atom ion." },
      { mz: 128, kind: "fragment", title: "m/z 128 — [HI]⁺• / [C₁₀H₈]⁺•", detail: "HI or naphthalene molecular ion." },
      { mz: 149, kind: "fragment", title: "m/z 149 — [C₈H₅O₃]⁺", detail: "Common phthalate plasticizer contaminant." }
    ];

    const curMs = predictMsPeaksFromGraph();
    const curSpec = predictSpectraFromGraph();
    const blocks = [];
    let canvasHits = 0;

    nums.forEach(function(val) {
      let matches = [], canvasMatch = false;
      if (method === "ir") {
        matches = IR_DB.filter(function(item) { return val >= item.min - 25 && val <= item.max + 25 && (trait === "any" || item.shape === trait); });
        canvasMatch = curSpec.ir.some(function(p) { return Math.abs(p.wn - val) <= 35; });
      } else if (method === "hnmr") {
        matches = HNMR_DB.filter(function(item) { return val >= item.min - 0.35 && val <= item.max + 0.35 && (trait === "any" || item.mults.indexOf(trait) !== -1); });
        canvasMatch = curSpec.hnmr.some(function(p) { return Math.abs(p.shift - val) <= 0.4; });
      } else if (method === "cnmr") {
        matches = CNMR_DB.filter(function(item) { return val >= item.min - 5 && val <= item.max + 5; });
        canvasMatch = curSpec.cnmr.some(function(p) { return Math.abs(p.shift - val) <= 6; });
      } else if (method === "ms") {
        const dyn = (curMs.peaks || []).map(function(p) {
          return { mz: p.mz, kind: p.kind || "fragment", title: "m/z " + p.mz + " — " + p.ion, detail: p.assignment + " (on canvas)" };
        });
        matches = dyn.concat(MS_DB).filter(function(item) {
          return Math.abs(item.mz - val) <= 0.6 && (trait === "any" || item.kind === trait);
        });
        canvasMatch = curMs.peaks.some(function(p) { return Math.abs(p.mz - val) <= 0.6; });
      }
      if (canvasMatch) canvasHits++;

      const tag = canvasMatch ? '<span class="fg-badge" style="margin-left:6px;display:inline-flex;align-items:center;gap:4px;">Match ' + UI_ICONS.check + "</span>" : "";
      if (!matches.length) {
        blocks.push('<div class="history-item"><div class="history-item-head">Peak ' + val + tag + '</div><div style="font-size:0.74rem;">No direct match — widen trait or check neighboring regions.</div></div>');
      } else {
        matches.forEach(function(m) {
          blocks.push('<div class="history-item" style="border-left:3px solid var(--brand-green);"><div class="history-item-head" style="color:var(--text-primary);"><span>' + m.title + "</span>" + tag + '</div><div style="font-size:0.74rem;color:var(--text-secondary);">' + m.detail + "</div></div>");
        });
      }
    });

    const summary = nums.length > 1
      ? '<div style="font-size:0.74rem;font-weight:700;color:var(--text-secondary);margin-bottom:4px;">Analyzed ' + nums.length + " peaks • " + canvasHits + "/" + nums.length + " match drawn structure</div>"
      : "";
    outEl.innerHTML = summary + blocks.join("");
  }

  /* ---- 3D Molecular Viewer (PubChem 3D SDF + VSEPR Force-Field Fallback) ---- */
  const JMOL_DEFAULT_HEX = {
    H: "#ffffff", C: "#909090", N: "#3050f8", O: "#ff0d0d", F: "#90e050",
    Cl: "#1ff01f", Br: "#a62929", I: "#940094", S: "#ffff30", P: "#ff8000",
    B: "#ffb5b5", Si: "#f0c8a0", Fe: "#e06633", Cu: "#c88033", Zn: "#7d80b0"
  };

  const mol3dState = {
    viewer: null,
    style: "ballstick", // "ballstick" | "stick" | "vdw"
    spinning: false,
    showLabels: false,
    showHBonds: false,
    elementColors: {},
    lastSdfText: "",
    selectedAtoms: [],
    sdfCache: {},
    seqId: 0,
    debounceTimer: null,
    lastSignature: "",
    lastEnergyKcal: null
  };

  const COV_RADII_3D = {
    H: 0.31, B: 0.84, C: 0.76, N: 0.71, O: 0.66, F: 0.57,
    Si: 1.11, P: 1.07, S: 1.05, Cl: 1.02, Br: 1.20, I: 1.39,
    Se: 1.20, Li: 1.28, Na: 1.66, K: 2.03, Mg: 1.41, Fe: 1.32, Cu: 1.32, Zn: 1.22, Pd: 1.39
  };

  function idealBondLength3d(el1, el2, order) {
    const base = (COV_RADII_3D[el1] || 0.77) + (COV_RADII_3D[el2] || 0.77);
    if (order === 2) return base * 0.87;
    if (order === 3) return base * 0.78;
    return base;
  }

  function buildFallback3dSdfFromGraph() {
    const atoms = molState.atoms;
    const bonds = molState.bonds;
    if (!atoms || !atoms.length) return "";

    const nodes = [];
    const idToIdx = {};
    const adj = {};
    const bondOrderSum = {};
    const edges = [];

    atoms.forEach(function(a, idx) {
      idToIdx[a.id] = idx;
      adj[idx] = [];
      bondOrderSum[idx] = 0;
      nodes.push({
        el: a.element,
        charge: a.charge || 0,
        x: a.x / 33.0,
        y: -a.y / 33.0,
        z: 0
      });
    });

    bonds.forEach(function(b) {
      const u = idToIdx[b.a];
      const v = idToIdx[b.b];
      if (u === undefined || v === undefined) return;
      const ord = typeof b.order === "number" ? b.order : 1;
      adj[u].push({ to: v, order: ord });
      adj[v].push({ to: u, order: ord });
      bondOrderSum[u] += ord;
      bondOrderSum[v] += ord;
      edges.push({ u: u, v: v, order: ord });

      if (b.order === "wedge") nodes[v].z += 0.85;
      else if (b.order === "dash") nodes[v].z -= 0.85;
    });

    // Give sp3 heavy atoms slight non-planar seed so 3D tetrahedra never get stuck flat
    nodes.forEach(function(n, idx) {
      const hasMult = adj[idx].some(function(e) { return e.order >= 2; });
      if (!hasMult && n.z === 0) {
        n.z = idx % 2 === 0 ? 0.25 : -0.25;
      }
    });

    // Add explicit hydrogens with VSEPR initial directions
    for (let idx = 0; idx < atoms.length; idx++) {
      const n = nodes[idx];
      const impH = calcImplicitH(n.el, bondOrderSum[idx], n.charge);
      const bl = idealBondLength3d(n.el, "H", 1);
      for (let k = 0; k < impH; k++) {
        const ang = (2 * Math.PI * k) / Math.max(1, impH) + idx * 0.7;
        const zOff = k % 2 === 0 ? 0.7 : -0.7;
        const hIdx = nodes.length;
        nodes.push({
          el: "H",
          charge: 0,
          x: n.x + bl * Math.cos(ang) * 0.8,
          y: n.y + bl * Math.sin(ang) * 0.8,
          z: n.z + bl * zOff * 0.6
        });
        adj[hIdx] = [{ to: idx, order: 1 }];
        adj[idx].push({ to: hIdx, order: 1 });
        edges.push({ u: idx, v: hIdx, order: 1 });
      }
    }

    // Build 1-3 VSEPR target distances via Law of Cosines
    const oneThree = [];
    const bondedOr13 = new Set();
    edges.forEach(function(e) {
      bondedOr13.add(Math.min(e.u, e.v) + "_" + Math.max(e.u, e.v));
    });

    for (let mid = 0; mid < nodes.length; mid++) {
      const nbs = adj[mid];
      if (!nbs || nbs.length < 2) continue;
      const el = nodes[mid].el;
      const maxOrd = nbs.reduce(function(m, e) { return Math.max(m, e.order); }, 1);
      const doubleCnt = nbs.filter(function(e) { return e.order === 2; }).length;

      let theta = (109.47 * Math.PI) / 180;
      if (maxOrd === 3 || doubleCnt >= 2) theta = Math.PI;
      else if (maxOrd === 2 || el === "B") theta = (120.0 * Math.PI) / 180;
      else if (el === "O" || el === "S") theta = (104.5 * Math.PI) / 180;
      else if (el === "N" || el === "P") theta = (107.0 * Math.PI) / 180;

      for (let p = 0; p < nbs.length; p++) {
        for (let q = p + 1; q < nbs.length; q++) {
          const u = nbs[p].to, ou = nbs[p].order;
          const v = nbs[q].to, ov = nbs[q].order;
          const key = Math.min(u, v) + "_" + Math.max(u, v);
          if (bondedOr13.has(key)) continue;
          bondedOr13.add(key);
          const r1 = idealBondLength3d(el, nodes[u].el, ou);
          const r2 = idealBondLength3d(el, nodes[v].el, ov);
          const d13 = Math.sqrt(Math.max(0.1, r1 * r1 + r2 * r2 - 2 * r1 * r2 * Math.cos(theta)));
          oneThree.push({ u: u, v: v, d13: d13 });
        }
      }
    }

    // 220-step 3D distance-geometry relaxation
    const disp = nodes.map(function() { return { x: 0, y: 0, z: 0 }; });
    for (let iter = 0; iter < 220; iter++) {
      for (let i = 0; i < nodes.length; i++) {
        disp[i].x = 0; disp[i].y = 0; disp[i].z = 0;
      }

      edges.forEach(function(e) {
        const r0 = idealBondLength3d(nodes[e.u].el, nodes[e.v].el, e.order);
        const dx = nodes[e.v].x - nodes[e.u].x;
        const dy = nodes[e.v].y - nodes[e.u].y;
        const dz = nodes[e.v].z - nodes[e.u].z;
        const d = Math.hypot(dx, dy, dz) || 1e-4;
        const f = (0.35 * (d - r0)) / d;
        disp[e.u].x += dx * f; disp[e.u].y += dy * f; disp[e.u].z += dz * f;
        disp[e.v].x -= dx * f; disp[e.v].y -= dy * f; disp[e.v].z -= dz * f;
      });

      oneThree.forEach(function(p) {
        const dx = nodes[p.v].x - nodes[p.u].x;
        const dy = nodes[p.v].y - nodes[p.u].y;
        const dz = nodes[p.v].z - nodes[p.u].z;
        const d = Math.hypot(dx, dy, dz) || 1e-4;
        const f = (0.25 * (d - p.d13)) / d;
        disp[p.u].x += dx * f; disp[p.u].y += dy * f; disp[p.u].z += dz * f;
        disp[p.v].x -= dx * f; disp[p.v].y -= dy * f; disp[p.v].z -= dz * f;
      });

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          if (bondedOr13.has(i + "_" + j)) continue;
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dz = nodes[i].z - nodes[j].z;
          const d = Math.hypot(dx, dy, dz) || 1e-4;
          if (d < 2.0) {
            const f = (0.12 * (2.0 - d)) / d;
            disp[i].x += dx * f; disp[i].y += dy * f; disp[i].z += dz * f;
            disp[j].x -= dx * f; disp[j].y -= dy * f; disp[j].z -= dz * f;
          }
        }
      }

      const damp = 0.7 * (1 - iter / 260);
      for (let i = 0; i < nodes.length; i++) {
        const mag = Math.hypot(disp[i].x, disp[i].y, disp[i].z) || 1;
        const cap = Math.min(mag, 0.35) * damp;
        nodes[i].x += (disp[i].x / mag) * cap;
        nodes[i].y += (disp[i].y / mag) * cap;
        nodes[i].z += (disp[i].z / mag) * cap;
      }
    }

    // Center at origin and format V2000 SDF
    let cx = 0, cy = 0, cz = 0;
    nodes.forEach(function(n) { cx += n.x; cy += n.y; cz += n.z; });
    cx /= nodes.length; cy /= nodes.length; cz /= nodes.length;

    function padL(v, w) {
      const s = String(v);
      return s.length >= w ? s.slice(0, w) : " ".repeat(w - s.length) + s;
    }
    function padR(v, w) {
      const s = String(v);
      return s.length >= w ? s.slice(0, w) : s + " ".repeat(w - s.length);
    }

    const lines = [
      "Photon3D-VSEPR",
      "  Photon3D          3D",
      "",
      padL(nodes.length, 3) + padL(edges.length, 3) + "  0  0  0  0  0  0  0  0999 V2000"
    ];

    nodes.forEach(function(n) {
      const x = (n.x - cx).toFixed(4);
      const y = (n.y - cy).toFixed(4);
      const z = (n.z - cz).toFixed(4);
      lines.push(padL(x, 10) + padL(y, 10) + padL(z, 10) + " " + padR(n.el, 3) + " 0  0  0  0  0  0  0  0  0  0  0  0");
    });

    edges.forEach(function(e) {
      lines.push(padL(e.u + 1, 3) + padL(e.v + 1, 3) + padL(e.order, 3) + "  0  0  0  0");
    });

    lines.push("M  END", "$$$$");
    return lines.join("\n");
  }

  function initOrResize3dViewer() {
    const vp = document.getElementById("mol3dViewport");
    if (!vp) return null;
    if (typeof $3Dmol === "undefined") {
      const badge = document.getElementById("mol3dSourceBadge");
      if (badge) badge.textContent = "3Dmol.js unavailable";
      return null;
    }

    const bgHex = ptState.darkMode ? 0x0b1120 : 0xf8fafc;
    if (!mol3dState.viewer) {
      mol3dState.viewer = $3Dmol.createViewer(vp, { backgroundColor: bgHex });
    } else {
      mol3dState.viewer.setBackgroundColor(bgHex, 1);
      mol3dState.viewer.resize();
    }
    return mol3dState.viewer;
  }

  function render3dElementColorPickers() {
    const grid = document.getElementById("mol3dElemColorGrid");
    const v = mol3dState.viewer;
    if (!grid) return;
    const elems = new Set();
    const m = v ? v.getModel() : null;
    if (m) {
      m.selectedAtoms({}).forEach(function(at) { if (at.elem) elems.add(at.elem); });
    } else {
      molState.atoms.forEach(function(a) { elems.add(a.element); });
    }
    const list = Array.from(elems);
    if (!list.length) {
      grid.innerHTML = '<span style="font-size:0.7rem;color:var(--text-muted);">No atoms</span>';
      return;
    }
    grid.innerHTML = list.map(function(el) {
      const hex = (mol3dState.elementColors && mol3dState.elementColors[el]) || JMOL_DEFAULT_HEX[el] || "#64748b";
      return '<label class="mol3d-elem-chip">' +
        '<span class="mono">' + el + "</span>" +
        '<input type="color" class="pt-color-picker mol3d-el-color" data-3d-elem="' + el + '" value="' + hex + '">' +
      "</label>";
    }).join("");
    grid.querySelectorAll(".mol3d-el-color").forEach(function(inp) {
      inp.addEventListener("input", function() {
        mol3dState.elementColors[inp.dataset["3dElem"]] = inp.value;
        apply3dStyle();
      });
    });
  }

  function apply3dStyle() {
    const v = mol3dState.viewer;
    if (!v) return;
    const baseStyle = mol3dState.style === "stick"
      ? { stick: { radius: 0.18, colorscheme: "Jmol" } }
      : (mol3dState.style === "vdw"
        ? { sphere: { scale: 1.0, colorscheme: "Jmol" } }
        : { stick: { radius: 0.14, colorscheme: "Jmol" }, sphere: { scale: 0.28, colorscheme: "Jmol" } });
    v.setStyle({}, baseStyle);

    Object.keys(mol3dState.elementColors || {}).forEach(function(el) {
      const hex = mol3dState.elementColors[el];
      if (!hex) return;
      const customStyle = mol3dState.style === "stick"
        ? { stick: { radius: 0.18, color: hex } }
        : (mol3dState.style === "vdw"
          ? { sphere: { scale: 1.0, color: hex } }
          : { stick: { radius: 0.14, color: hex }, sphere: { scale: 0.28, color: hex } });
      v.setStyle({ elem: el }, customStyle);
    });

    draw3dMeasurements();
    v.render();
  }
  
  function get3dAtomKey(atom) {
    return atom.index !== undefined ? atom.index : atom.serial;
  }

  function get3dAtomDisplayNum(atom, fallback) {
    return atom.index !== undefined ? atom.index + 1 : (atom.serial || fallback);
  }

  function draw3dMeasurements() {
    const v = mol3dState.viewer;
    const outEl = document.getElementById("mol3dMeasureReadout");
    if (!v) return;

    v.removeAllShapes();
    v.removeAllLabels();

    if (mol3dState.showHBonds) {
      const m = v.getModel();
      if (m) {
        const allAtoms = m.selectedAtoms({});
        const isHBondSite = { N: true, O: true, F: true };
        const isBonded = function(a, b) {
          const iA = a.index !== undefined ? a.index : a.serial;
          const iB = b.index !== undefined ? b.index : b.serial;
          return (Array.isArray(a.bonds) && a.bonds.indexOf(iB) !== -1) ||
                 (Array.isArray(b.bonds) && b.bonds.indexOf(iA) !== -1);
        };
        const tooCloseInGraph = function(a, b) {
          if (a === b || isBonded(a, b)) return true;
          const nbs = (a.bonds || []).map(function(idx) { return allAtoms[idx]; }).filter(Boolean);
          return nbs.some(function(nb) { return nb === b || isBonded(nb, b); });
        };

        allAtoms.forEach(function(hAtom) {
          if (hAtom.elem !== "H") return;
          const hNbs = (hAtom.bonds || []).map(function(idx) { return allAtoms[idx]; }).filter(Boolean);
          const donor = hNbs.find(function(nb) { return isHBondSite[nb.elem]; });
          if (!donor) return;

          allAtoms.forEach(function(acc) {
            if (!isHBondSite[acc.elem] || tooCloseInGraph(donor, acc)) return;
            const dHA = Math.hypot(acc.x - hAtom.x, acc.y - hAtom.y, acc.z - hAtom.z);
            const dDA = Math.hypot(acc.x - donor.x, acc.y - donor.y, acc.z - donor.z);
            if (dHA < 1.35 || dHA > 2.75 || dDA > 3.55) return;

            const dx = donor.x - hAtom.x, dy = donor.y - hAtom.y, dz = donor.z - hAtom.z;
            const mHD = Math.hypot(dx, dy, dz) || 1e-6;
            const cosAng = (dx * (acc.x - hAtom.x) + dy * (acc.y - hAtom.y) + dz * (acc.z - hAtom.z)) / (mHD * dHA);
            const angleDeg = (Math.acos(Math.max(-1, Math.min(1, cosAng))) * 180) / Math.PI;
            if (angleDeg < 115) return;

            v.addCylinder({
              start: { x: hAtom.x, y: hAtom.y, z: hAtom.z },
              end: { x: acc.x, y: acc.y, z: acc.z },
              radius: 0.045,
              color: "#0ea5e9",
              dashed: true,
              dashLength: 0.14,
              gapLength: 0.11,
              fromCap: 1,
              toCap: 1
            });
          });
        });
      }
    }
    
    const selKeys = new Set(mol3dState.selectedAtoms.map(get3dAtomKey));
    if (mol3dState.showLabels) {
      const m = v.getModel();
      if (m) {
        m.selectedAtoms({}).forEach(function(at) {
          if (at.elem !== "H" && !selKeys.has(get3dAtomKey(at))) {
            v.addLabel(at.elem + get3dAtomDisplayNum(at, 1), {
              position: { x: at.x, y: at.y, z: at.z },
              screenOffset: { x: 10, y: -12 },
              backgroundColor: "#0f172a",
              backgroundOpacity: 0.85,
              fontColor: "#f8fafc",
              fontSize: 10,
              bold: true,
              padding: 2,
              inFront: true
            });
          }
        });
      }
    }

    const sel = mol3dState.selectedAtoms;
    const haloScale = mol3dState.style === "vdw" ? 1.15 : 0.48;

    sel.forEach(function(atom, idx) {
      const r = mol3dState.style === "vdw" ? (atom.elem === "H" ? 1.25 : 1.75) : haloScale;
      const displayNum = get3dAtomDisplayNum(atom, idx + 1);
      v.addSphere({
        center: { x: atom.x, y: atom.y, z: atom.z },
        radius: r,
        color: idx === 1 && sel.length === 3 ? "#22c55e" : "#f59e0b",
        opacity: 0.45
      });
      v.addLabel(atom.elem + displayNum, {
        position: { x: atom.x, y: atom.y, z: atom.z },
        backgroundColor: idx === 1 && sel.length === 3 ? "#15803d" : "#1e293b",
        fontColor: "#ffffff",
        fontSize: 11,
        backgroundOpacity: 0.85,
        inFront: true
      });
    });

    if (!outEl) return;

    if (sel.length === 0) {
      const eHtml = mol3dState.lastEnergyKcal !== null
        ? '<div class="mono" style="margin-bottom:3px;color:var(--brand-green);font-weight:700;">MMFF94s+ Energy: ' + mol3dState.lastEnergyKcal.toFixed(2) + " kcal/mol</div>"
        : "";
      outEl.innerHTML = eHtml + 'Click atoms in 3D: <strong>2 atoms</strong> for distance (Å), <strong>3 atoms</strong> for bond angle (°). Drag to rotate; scroll/pinch to zoom.';
      return;    
    }

    if (sel.length === 1) {
      const a = sel[0];
      outEl.innerHTML = 'Selected: <strong class="mono">' + a.elem + " (#" + get3dAtomDisplayNum(a, 1) + ')</strong> — click a 2nd atom to measure distance.';
      return;
    }

    if (sel.length === 2) {
      const a = sel[0], b = sel[1];
      const n1 = get3dAtomDisplayNum(a, 1);
      const n2 = get3dAtomDisplayNum(b, 2);
      const dist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      v.addCylinder({
        start: { x: a.x, y: a.y, z: a.z },
        end: { x: b.x, y: b.y, z: b.z },
        radius: 0.05,
        color: "#f59e0b",
        dashed: true,
        dashLength: 0.16,
        gapLength: 0.12,
        fromCap: 1,
        toCap: 1
      });
      v.addLabel(dist.toFixed(3) + " Å", {
        position: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 },
        backgroundColor: "#7b1113",
        fontColor: "#ffffff",
        fontSize: 12,
        backgroundOpacity: 0.92,
        inFront: true
      });
      outEl.innerHTML =
        '<div><strong>Distance (' + a.elem + n1 + " – " + b.elem + n2 + '):</strong> <span class="mono" style="color:var(--brand-green);font-weight:700;">' + dist.toFixed(3) + " Å</span></div>" +
        '<div style="font-size:0.7rem;margin-top:2px;">Click a 3rd atom to measure bond angle (using ' + b.elem + n2 + " as vertex).</div>";
      return;
    }

    // 3 atoms selected: A - B (vertex) - C
    const A = sel[0], B = sel[1], C = sel[2];
    const nA = get3dAtomDisplayNum(A, 1);
    const nB = get3dAtomDisplayNum(B, 2);
    const nC = get3dAtomDisplayNum(C, 3);
    const pA = { x: A.x, y: A.y, z: A.z };
    const pB = { x: B.x, y: B.y, z: B.z };
    const pC = { x: C.x, y: C.y, z: C.z };
    const ba = { x: A.x - B.x, y: A.y - B.y, z: A.z - B.z };
    const bc = { x: C.x - B.x, y: C.y - B.y, z: C.z - B.z };
    const dAB = Math.hypot(ba.x, ba.y, ba.z) || 1e-6;
    const dBC = Math.hypot(bc.x, bc.y, bc.z) || 1e-6;
    const cosT = Math.max(-1, Math.min(1, (ba.x * bc.x + ba.y * bc.y + ba.z * bc.z) / (dAB * dBC)));
    const angleDeg = (Math.acos(cosT) * 180) / Math.PI;

    // Highlight legs and draw spherical arc at vertex B
    v.addCylinder({ start: pB, end: pA, radius: 0.05, color: "#22c55e", dashed: true, dashLength: 0.15, gapLength: 0.1 });
    v.addCylinder({ start: pB, end: pC, radius: 0.05, color: "#22c55e", dashed: true, dashLength: 0.15, gapLength: 0.1 });

    const uBA = { x: ba.x / dAB, y: ba.y / dAB, z: ba.z / dAB };
    const uBC = { x: bc.x / dBC, y: bc.y / dBC, z: bc.z / dBC };
    const rArc = Math.min(0.75, 0.45 * Math.min(dAB, dBC));
    const arcPts = [];
    for (let step = 0; step <= 10; step++) {
      const t = step / 10;
      const vx = (1 - t) * uBA.x + t * uBC.x;
      const vy = (1 - t) * uBA.y + t * uBC.y;
      const vz = (1 - t) * uBA.z + t * uBC.z;
      const vm = Math.hypot(vx, vy, vz) || 1e-6;
      arcPts.push({ x: B.x + (vx / vm) * rArc, y: B.y + (vy / vm) * rArc, z: B.z + (vz / vm) * rArc });
    }
    for (let k = 0; k < arcPts.length - 1; k++) {
      v.addCylinder({ start: arcPts[k], end: arcPts[k + 1], radius: 0.035, color: "#22c55e", fromCap: 1, toCap: 1 });
    }
    const midArc = arcPts[5];
    v.addLabel(angleDeg.toFixed(1) + "°", {
      position: midArc,
      backgroundColor: "#15803d",
      fontColor: "#ffffff",
      fontSize: 12,
      backgroundOpacity: 0.92,
      inFront: true
    });

    outEl.innerHTML =
      '<div><strong>Angle (∠ ' + A.elem + nA + "–" + B.elem + nB + "–" + C.elem + nC + '):</strong> <span class="mono" style="color:var(--brand-green);font-weight:700;">' + angleDeg.toFixed(1) + "°</span></div>" +
      '<div class="mono" style="font-size:0.7rem;margin-top:2px;">d(1–2) = ' + dAB.toFixed(3) + " Å &nbsp;•&nbsp; d(2–3) = " + dBC.toFixed(3) + " Å</div>";
  }

  function handle3dAtomClick(atom) {
    const sel = mol3dState.selectedAtoms;
    const atomKey = get3dAtomKey(atom);
    const existingIdx = sel.findIndex(function(a) { return get3dAtomKey(a) === atomKey; });
    if (sel.length >= 3) {
      mol3dState.selectedAtoms = [atom];
    } else if (existingIdx !== -1) {
      sel.splice(existingIdx, 1);
    } else {
      sel.push(atom);
    }
    draw3dMeasurements();
    if (mol3dState.viewer) mol3dState.viewer.render();
  }

  function render3dSdfModel(modelText, sourceLabel, fileFmt) {
    const v = initOrResize3dViewer();
    const badge = document.getElementById("mol3dSourceBadge");
    if (!v) return;
    const fmt = fileFmt || "sdf";
    mol3dState.lastSdfText = fmt === "sdf" ? (modelText || "") : "";

    v.clear();
    mol3dState.selectedAtoms = [];
    if (!modelText) {
      mol3dState.lastSignature = "";
      if (badge) badge.textContent = "Empty";
      render3dElementColorPickers();
      draw3dMeasurements();
      v.render();
      return;
    }

    v.addModel(modelText, fmt);
    apply3dStyle();
    render3dElementColorPickers();
    v.setClickable({}, true, function(atom) {
      if (atom) handle3dAtomClick(atom);
    });
    v.zoomTo();
    if (mol3dState.spinning) v.spin("y", 0.6);
    v.render();
    if (badge) badge.textContent = sourceLabel;
  }
  
  async function refresh3dFromCanvas() {
    if (molState.sideTab !== "3d") return;
    const badge = document.getElementById("mol3dSourceBadge");
    const v = initOrResize3dViewer();
    if (!v) return;

    if (!molState.atoms.length) {
      mol3dState.lastSignature = "";
      render3dSdfModel("", "Empty");
      return;
    }

    const adj = {};
    molState.atoms.forEach(function(a) { adj[a.id] = []; });
    molState.bonds.forEach(function(b) {
      if (adj[b.a] && adj[b.b]) {
        const ord = typeof b.order === "number" ? b.order : 1;
        adj[b.a].push({ to: b.b, order: ord });
        adj[b.b].push({ to: b.a, order: ord });
      }
    });

    const smiles = buildCanonicalSmiles(molState.atoms, molState.bonds, adj);
    const hasStereo = molState.bonds.some(function(b) { return b.order === "wedge" || b.order === "dash"; });
    const sig = smiles + "|" + molState.atoms.length + "|" + molState.bonds.length + "|" + (hasStereo ? "st" : "");

    if (sig === mol3dState.lastSignature) {
      v.resize();
      v.render();
      return;
    }

    const molSnap = buildMolV2000Text();
    mol3dState.lastEnergyKcal = null;

    // 1. Disconnected or wedge/dash stereocenter -> local MMFF94s+ (preserves stereo offline)
    if (!smiles || hasStereo) {
      mol3dState.lastSignature = sig;
      const myLocalSeq = ++mol3dState.seqId;
      render3dSdfModel(buildFallback3dSdfFromGraph(), "VSEPR 3D • Minimizing…");
      if (typeof window.oclGenerate3dSdf === "function" && molSnap) {
        try {
          const gen = await window.oclGenerate3dSdf(molSnap);
          if (myLocalSeq !== mol3dState.seqId || molState.sideTab !== "3d") return;
          if (gen && gen.sdf) {
            mol3dState.lastEnergyKcal = gen.energy;
            render3dSdfModel(gen.sdf, hasStereo ? "MMFF94s+ 3D (Stereo)" : "MMFF94s+ 3D");
            mol3dState.lastSignature = sig;
            return;
          }
        } catch (e) {}
      }
      if (myLocalSeq === mol3dState.seqId && badge) badge.textContent = hasStereo ? "VSEPR 3D (Stereo)" : "VSEPR 3D";
      return;
    }

    if (mol3dState.sdfCache[smiles]) {
      const cached = mol3dState.sdfCache[smiles];
      mol3dState.lastEnergyKcal = cached.energy !== undefined ? cached.energy : null;
      render3dSdfModel(cached.sdf, cached.source);
      mol3dState.lastSignature = sig;
      return;
    }

    // 2. Show immediate VSEPR preview while PubChem 3D loads; fall back to local MMFF94s+
    render3dSdfModel(buildFallback3dSdfFromGraph(), "VSEPR 3D • Fetching PubChem…");
    mol3dState.lastSignature = sig;

    const mySeq = ++mol3dState.seqId;
    try {
      const url = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/smiles/" + encodeURIComponent(smiles) + "/SDF?record_type=3d";
      const resp = await fetch(url);
      if (mySeq !== mol3dState.seqId || molState.sideTab !== "3d") return;
      if (resp.ok) {
        const sdf = await resp.text();
        if (sdf && (sdf.indexOf("V2000") !== -1 || sdf.indexOf("V3000") !== -1)) {
          mol3dState.lastEnergyKcal = null;
          mol3dState.sdfCache[smiles] = { sdf: sdf, source: "PubChem 3D", energy: null };
          render3dSdfModel(sdf, "PubChem 3D");
          mol3dState.lastSignature = sig;
          return;
        }
      }
    } catch (e) {}

    if (typeof window.oclGenerate3dSdf === "function" && molSnap) {
      try {
        const gen = await window.oclGenerate3dSdf(molSnap);
        if (mySeq !== mol3dState.seqId || molState.sideTab !== "3d") return;
        if (gen && gen.sdf) {
          mol3dState.lastEnergyKcal = gen.energy;
          mol3dState.sdfCache[smiles] = { sdf: gen.sdf, source: "MMFF94s+ 3D", energy: gen.energy };
          render3dSdfModel(gen.sdf, "MMFF94s+ 3D");
          mol3dState.lastSignature = sig;
          return;
        }
      } catch (e) {}
    }

    if (mySeq === mol3dState.seqId && badge) {
      badge.textContent = "VSEPR 3D (Offline/Local)";
    }
  }

  function analyzeMolecule() {
    const formulaOut = document.getElementById("molFormulaOut");
    const massOut = document.getElementById("molMassOut");
    const heavyOut = document.getElementById("molHeavyOut");
    const ihdOut = document.getElementById("molIhdOut");
    const hbondOut = document.getElementById("molHbondOut");
    const logpOut = document.getElementById("molLogpOut");
    const fgList = document.getElementById("fgDetectedList");
    const iupacOut = document.getElementById("iupacNameOut");
    const badgeOut = document.getElementById("iupacSourceBadge");
    const smiOut = document.getElementById("molSmilesOut");

    if (molState.atoms.length === 0) {
      formulaOut.textContent = "—";
      massOut.textContent = "0.000 g/mol";
      heavyOut.textContent = "0";
      ihdOut.textContent = "0";
      hbondOut.textContent = "0 / 0";
      logpOut.textContent = "0.0 Å² / 0.00";
      fgList.innerHTML = '<span style="font-size:0.75rem;color:var(--text-muted);">None</span>';
      iupacOut.classList.remove("unidentified");
      iupacOut.textContent = "Empty Canvas";
      if (badgeOut) badgeOut.textContent = "Ready";
      if (smiOut) smiOut.textContent = "—";
      molState.cipLabels = { atoms: {}, bonds: {} };
      renderSpectroscopyPanel();
      if (molState.sideTab === "3d") refresh3dFromCanvas();
      return;
    }

    const adj = {};
    const bondOrderSum = {};
    const atomMap = {};
    molState.atoms.forEach(function(a) {
      atomMap[a.id] = a;
      adj[a.id] = [];
      bondOrderSum[a.id] = 0;
    });
    molState.bonds.forEach(function(b) {
      if (!adj[b.a] || !adj[b.b]) return;
      const numOrder = typeof b.order === "number" ? b.order : 1;
      adj[b.a].push({ to: b.b, order: numOrder });
      adj[b.b].push({ to: b.a, order: numOrder });
      bondOrderSum[b.a] += numOrder;
      bondOrderSum[b.b] += numOrder;
    });

    const counts = {};
    let totalH = 0, hDonors = 0, hAcceptors = 0, tpsa = 0, clogp = 0;

    molState.atoms.forEach(function(a) {
      counts[a.element] = (counts[a.element] || 0) + 1;
      const charge = a.charge || 0;
      const impH = calcImplicitH(a.element, bondOrderSum[a.id], charge);
      totalH += impH;
      if (a.element === "O" || a.element === "N") {
        hAcceptors++;
        if (impH > 0) hDonors += impH;
        tpsa += a.element === "O" ? (impH > 0 ? 20.23 : 17.07) : (impH > 0 ? 26.02 : 12.03);
        clogp -= 0.65;
      } else if (a.element === "C") {
        clogp += 0.45;
      } else if (a.element === "Cl" || a.element === "Br" || a.element === "I") {
        clogp += 0.72;
      }
    });
    if (totalH > 0) counts["H"] = totalH;

    function fmtNum(n) { return n > 1 ? toSubscriptStr(String(n)) : ""; }
    let hillFormula = "", molarMass = 0;
    const orderedKeys = [];
    if (counts["C"]) orderedKeys.push("C");
    if (counts["H"]) orderedKeys.push("H");
    Object.keys(counts).sort().forEach(function(k) { if (k !== "C" && k !== "H") orderedKeys.push(k); });
    orderedKeys.forEach(function(sym) {
      hillFormula += sym + fmtNum(counts[sym]);
      if (ELEMENT_BY_SYMBOL[sym]) molarMass += ELEMENT_BY_SYMBOL[sym].mass * counts[sym];
    });

    const nC = counts["C"] || 0;
    const nN = (counts["N"] || 0) + (counts["P"] || 0);
    const nX = (counts["F"] || 0) + (counts["Cl"] || 0) + (counts["Br"] || 0) + (counts["I"] || 0);
    const ihd = Math.max(0, Math.round(nC + 1 - (totalH + nX - nN) / 2));

    const detectedFGs = new Set();
    molState.atoms.forEach(function(a) {
      const edges = adj[a.id];
      if (a.element === "C") {
        const hasDoubleO = edges.some(function(e) { return atomMap[e.to].element === "O" && e.order === 2; });
        const singleOEdges = edges.filter(function(e) { return atomMap[e.to].element === "O" && e.order === 1; });
        const hasTripleN = edges.some(function(e) { return atomMap[e.to].element === "N" && e.order === 3; });
        const cNeighbors = edges.filter(function(e) { return atomMap[e.to].element === "C"; }).length;
        const hasSingleN = edges.some(function(e) { return atomMap[e.to].element === "N" && e.order === 1; });

        if (hasDoubleO && singleOEdges.length > 0) {
          const isAcid = singleOEdges.some(function(e) { return adj[e.to].length === 1; });
          detectedFGs.add(isAcid ? "Carboxylic Acid (−COOH)" : "Ester (−COOR)");
        } else if (hasDoubleO && hasSingleN) {
          detectedFGs.add("Amide (−CONR₂)");
        } else if (hasDoubleO) {
          detectedFGs.add(cNeighbors <= 1 ? "Aldehyde (−CHO)" : "Ketone (C=O)");
        }
        if (hasTripleN) detectedFGs.add("Nitrile (−C≡N)");
      } else if (a.element === "O" && edges.length === 1 && edges[0].order === 1) {
        const parent = atomMap[edges[0].to];
        const parentHasCO = adj[parent.id].some(function(e) { return atomMap[e.to].element === "O" && e.order === 2; });
        if (!parentHasCO) detectedFGs.add("Hydroxyl / Alcohol (−OH)");
      } else if (a.element === "O" && edges.length === 2) {
        detectedFGs.add("Ether (C−O−C)");
      } else if (a.element === "N" && edges.every(function(e) { return e.order === 1; })) {
        const isAmideN = edges.some(function(e) {
          return atomMap[e.to].element === "C" && adj[e.to].some(function(e2) { return atomMap[e2.to].element === "O" && e2.order === 2; });
        });
        if (!isAmideN) detectedFGs.add("Amine (−NR₂)");
      } else if (a.element === "S") {
        detectedFGs.add("Organosulfur / Sulfonyl");
      } else if (a.element === "F" || a.element === "Cl" || a.element === "Br" || a.element === "I") {
        detectedFGs.add("Organohalide (−" + a.element + ")");
      }
    });
    if (molState.bonds.some(function(b) { return b.order === 2 && atomMap[b.a].element === "C" && atomMap[b.b].element === "C"; })) {
      detectedFGs.add("Alkene / Aromatic (C=C)");
    }
    if (molState.bonds.some(function(b) { return b.order === 3 && atomMap[b.a].element === "C" && atomMap[b.b].element === "C"; })) {
      detectedFGs.add("Alkyne (C≡C)");
    }

    formulaOut.textContent = hillFormula;
    massOut.textContent = molarMass.toFixed(3) + " g/mol";
    heavyOut.textContent = String(molState.atoms.length);
    ihdOut.textContent = String(ihd);
    hbondOut.textContent = hDonors + " / " + hAcceptors;
    logpOut.textContent = tpsa.toFixed(1) + " Å² / " + clogp.toFixed(2);
    fgList.innerHTML = detectedFGs.size > 0
      ? Array.from(detectedFGs).map(function(g) { return '<span class="fg-badge">' + g + "</span>"; }).join("")
      : '<span style="font-size:0.75rem;color:var(--text-muted);">Alkane / Saturated Hydrocarbon</span>';

    renderSpectroscopyPanel();

    if (molState.sideTab === "3d") {
      if (mol3dState.debounceTimer) clearTimeout(mol3dState.debounceTimer);
      mol3dState.debounceTimer = setTimeout(refresh3dFromCanvas, 320);
    }

    const localName = generateIupacName(molState.atoms, molState.bonds, adj);
    const smiles = buildCanonicalSmiles(molState.atoms, molState.bonds, adj);
    const seqId = ++iupacLookupSeq;
    if (smiOut) smiOut.textContent = buildFullCanvasSmiles() || "—";
    if (iupacLookupDebounce) clearTimeout(iupacLookupDebounce);
    iupacLookupDebounce = setTimeout(function() {
      resolveAuthoritativeIupacName(smiles, localName, seqId);
    }, 280);
    // Progressive OpenChemLib upgrade: exact isomeric SMILES, H-bond counts, TPSA & cLogP
    if (typeof window.oclAnalyzeMolfile === "function") {
      const molfileSnap = buildMolV2000Text();
      const myOclSeq = ++oclAnalyzeSeq;
      if (molfileSnap) {
        window.oclAnalyzeMolfile(molfileSnap)
          .then(function(res) {
            if (!res || myOclSeq !== oclAnalyzeSeq) return;
            if (hbondOut) hbondOut.textContent = res.donors + " / " + res.acceptors;
            if (logpOut) logpOut.textContent = res.tpsa.toFixed(1) + " Å² / " + res.logP.toFixed(2);
            if (smiOut && res.isomericSmiles) smiOut.textContent = res.isomericSmiles;
            if (res.cipLabels) {
              molState.cipLabels = res.cipLabels;
              if (molState.showCipLabels) drawMolecule();
            }
            if (molState.sideTab === "spec") {
              renderSpectroscopyPanel(); // applies diastereotopic symmetry & MoNA/PubChem lookup via isomeric SMILES
            }
            if (res.isomericSmiles && res.isomericSmiles !== smiles) {
              const upgradedSeq = ++iupacLookupSeq;
              if (iupacLookupDebounce) clearTimeout(iupacLookupDebounce);
              iupacLookupDebounce = setTimeout(function() {
                resolveAuthoritativeIupacName(res.isomericSmiles, localName, upgradedSeq);
              }, 120);
              if (molState.sideTab === "3d") refresh3dFromCanvas();
            }
          })
          .catch(function() {}); // silently keep fast pure-JS estimates offline
      }
    }
  }

  function generateIupacName(atoms, bonds, adj) {
    const atomMap = {};
    atoms.forEach(function(a) { atomMap[a.id] = a; });
    const carbons = atoms.filter(function(a) { return a.element === "C"; });
    if (carbons.length === 0) return null;
    const elemCounts = {};
    atoms.forEach(function(a) { elemCounts[a.element] = (elemCounts[a.element] || 0) + 1; });
    if (atoms.length === 13 && elemCounts.C === 9 && elemCounts.O === 4) {
      return "2-Acetoxybenzoic acid (Aspirin)";
    }
    if (atoms.length === 14 && elemCounts.C === 8 && elemCounts.N === 4 && elemCounts.O === 2) {
      return "1,3,7-Trimethylpurine-2,6-dione (Caffeine)";
    }

    const visitedAll = new Set();
    function visitComp(id) {
      visitedAll.add(id);
      (adj[id] || []).forEach(function(e) { if (!visitedAll.has(e.to)) visitComp(e.to); });
    }
    visitComp(atoms[0].id);
    if (visitedAll.size !== atoms.length) return null;

    const numBonds = bonds.map(function(b) { return { a: b.a, b: b.b, order: typeof b.order === "number" ? b.order : 1 }; });
    let doubleEquiv = 0;
    numBonds.forEach(function(b) { if (b.order === 2) doubleEquiv += 1; if (b.order === 3) doubleEquiv += 2; });
    const ihd = doubleEquiv + Math.max(0, numBonds.length - atoms.length + 1);

    if (carbons.length === 6 && ihd >= 4) {
      const ringCarbons = carbons.filter(function(c) {
        return adj[c.id].filter(function(nb) { return atomMap[nb.to].element === "C"; }).length === 2;
      });
      if (ringCarbons.length === 6) {
        const subs = [];
        ringCarbons.forEach(function(rc) {
          adj[rc.id].forEach(function(nb) {
            const other = atomMap[nb.to];
            if (other.element === "O" && nb.order === 1) subs.push("hydroxy");
            if (other.element === "N" && nb.order === 1) subs.push("amino");
            if (other.element === "Cl") subs.push("chloro");
            if (other.element === "Br") subs.push("bromo");
            if (other.element === "F") subs.push("fluoro");
            if (other.element === "I") subs.push("iodo");
          });
        });
        if (subs.length === 0) return "Benzene";
        if (subs.length === 1 && subs[0] === "hydroxy") return "Phenol";
        if (subs.length === 1 && subs[0] === "amino") return "Aniline";
        if (subs.length === 1) return subs[0][0].toUpperCase() + subs[0].slice(1) + "benzene";
        return null;
      }
    }

    const stems = ["", "meth", "eth", "prop", "but", "pent", "hex", "hept", "oct", "non", "dec", "undec", "dodec"];
    if (numBonds.length === atoms.length && carbons.length === atoms.length && carbons.length >= 3) {
      if (carbons.length > 12) return null;
      const hasDouble = numBonds.some(function(b) { return b.order === 2; });
      return "Cyclo" + stems[carbons.length] + (hasDouble ? "ene" : "ane");
    }

    const ringCount = numBonds.length - atoms.length + 1;
    if (ringCount > 0) return null;

    let longestPath = [];
    function dfsCarbon(currId, visited, path) {
      if (path.length > longestPath.length) longestPath = path.slice();
      adj[currId].forEach(function(edge) {
        const nb = atomMap[edge.to];
        if (nb && nb.element === "C" && !visited.has(nb.id)) {
          visited.add(nb.id);
          path.push(nb.id);
          dfsCarbon(nb.id, visited, path);
          path.pop();
          visited.delete(nb.id);
        }
      });
    }
    carbons.forEach(function(c) {
      const vis = new Set([c.id]);
      dfsCarbon(c.id, vis, [c.id]);
    });

    const chainLen = longestPath.length;
    if (chainLen === 0 || chainLen > 12) return null;
    const stem = stems[chainLen];

    function evaluateNumbering(chainIds) {
      const substituents = [];
      let principalGroup = null;
      let unsat = null;
      const priorities = { "oic acid": 5, "al": 4, "one": 3, "ol": 2, "amine": 1 };
      function setPrincipal(type, loc) {
        const p = priorities[type] || 0;
        if (!principalGroup || p > principalGroup.priority || (p === principalGroup.priority && loc < principalGroup.loc)) {
          principalGroup = { type: type, loc: loc, priority: p };
        }
      }
      const chainSet = new Set(chainIds);
      for (let i = 0; i < chainIds.length; i++) {
        const cId = chainIds[i];
        const loc = i + 1;
        const edges = adj[cId];
        if (i < chainIds.length - 1) {
          const nextId = chainIds[i + 1];
          const cEdge = edges.find(function(e) { return e.to === nextId; });
          if (cEdge && cEdge.order === 2 && !unsat) unsat = { type: "ene", loc: loc };
          if (cEdge && cEdge.order === 3 && !unsat) unsat = { type: "yne", loc: loc };
        }
        const doubleO = edges.some(function(e) { return atomMap[e.to].element === "O" && e.order === 2; });
        const singleO = edges.some(function(e) { return atomMap[e.to].element === "O" && e.order === 1; });
        if (doubleO && singleO && (loc === 1 || loc === chainLen)) setPrincipal("oic acid", loc);
        else if (doubleO && (loc === 1 || loc === chainLen)) setPrincipal("al", loc);
        else if (doubleO) setPrincipal("one", loc);
        else if (singleO) setPrincipal("ol", loc);

        edges.forEach(function(e) {
          const nb = atomMap[e.to];
          if (nb.element === "N" && e.order === 1) setPrincipal("amine", loc);
          if (nb.element === "Cl") substituents.push({ loc: loc, name: "chloro" });
          if (nb.element === "Br") substituents.push({ loc: loc, name: "bromo" });
          if (nb.element === "F") substituents.push({ loc: loc, name: "fluoro" });
          if (nb.element === "I") substituents.push({ loc: loc, name: "iodo" });
          if (nb.element === "C" && !chainSet.has(nb.id)) substituents.push({ loc: loc, name: "methyl" });
        });
      }
      const score = principalGroup ? principalGroup.loc : (unsat ? unsat.loc : (substituents.length ? substituents[0].loc : 99));
      return { substituents: substituents, principalGroup: principalGroup, unsat: unsat, score: score };
    }

    const fwd = evaluateNumbering(longestPath);
    const rev = evaluateNumbering(longestPath.slice().reverse());
    const chosen = rev.score < fwd.score ? rev : fwd;

    const groupedSubs = {};
    chosen.substituents.forEach(function(s) {
      groupedSubs[s.name] = groupedSubs[s.name] || [];
      groupedSubs[s.name].push(s.loc);
    });

    const multPrefixes = ["", "", "di", "tri", "tetra", "penta"];
    const subStrings = Object.keys(groupedSubs).sort().map(function(name) {
      const locs = groupedSubs[name].sort(function(a, b) { return a - b; });
      return locs.join(",") + "-" + (multPrefixes[locs.length] || "") + name;
    });

    let parentBase = stem + "an";
    if (chosen.unsat) {
      parentBase = chainLen > 3 ? (stem + "-" + chosen.unsat.loc + "-" + chosen.unsat.type.slice(0, 2)) : (stem + chosen.unsat.type.slice(0, 2));
    }

    let suffix = "e";
    if (chosen.principalGroup) {
      const pg = chosen.principalGroup;
      if (pg.type === "oic acid" || pg.type === "al") suffix = pg.type;
      else suffix = chainLen > 2 ? ("-" + pg.loc + "-" + pg.type) : pg.type;
    }

    const fullName = (subStrings.length ? subStrings.join("-") : "") + parentBase + suffix;
    return fullName[0].toUpperCase() + fullName.slice(1);
  }

  function setupOrganicBuilder() {
    const canvas = document.getElementById("molCanvas");
    const scroller = document.getElementById("molCanvasScroller");
    const card = canvas.closest(".canvas-card");

    // Option B Side-Panel Tab & Spectroscopy Controls
    onEl("orgTabPropsBtn", "click", function() { activateOrgSideTab("props"); });
    onEl("orgTabSpecBtn", "click", function() { activateOrgSideTab("spec"); });
    onEl("orgTab3dBtn", "click", function() { activateOrgSideTab("3d"); });

    document.querySelectorAll("[data-3d-style]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        mol3dState.style = btn.dataset["3dStyle"];
        document.querySelectorAll("[data-3d-style]").forEach(function(b) {
          b.classList.toggle("active", b === btn);
        });
        apply3dStyle();
      });
    });

    onEl("mol3dResetViewBtn", "click", function() {
      if (mol3dState.viewer) {
        mol3dState.viewer.zoomTo();
        mol3dState.viewer.render();
      }
    });

    const gearBtn = document.getElementById("mol3dGearBtn");
    const gearMenu = document.getElementById("mol3dGearMenu");
    if (gearBtn && gearMenu) {
      gearBtn.addEventListener("click", function(e) {
        e.stopPropagation();
        const isOpen = gearMenu.classList.toggle("open");
        gearBtn.classList.toggle("open", isOpen);
        gearBtn.setAttribute("aria-expanded", String(isOpen));
        if (isOpen) render3dElementColorPickers();
      });
      gearMenu.addEventListener("click", function(e) { e.stopPropagation(); });
      document.addEventListener("click", function(e) {
        if (!gearMenu.contains(e.target) && e.target !== gearBtn) {
          gearMenu.classList.remove("open");
          gearBtn.classList.remove("open");
          gearBtn.setAttribute("aria-expanded", "false");
        }
      });
    }

    onEl("mol3dSpinBtn", "click", function() {
      mol3dState.spinning = !mol3dState.spinning;
      const btn = document.getElementById("mol3dSpinBtn");
      if (btn) btn.classList.toggle("active", mol3dState.spinning);
      if (mol3dState.viewer) {
        mol3dState.viewer.spin(mol3dState.spinning ? "y" : false);
      }
    });

    onEl("mol3dLabelsBtn", "click", function() {
      mol3dState.showLabels = !mol3dState.showLabels;
      const btn = document.getElementById("mol3dLabelsBtn");
      if (btn) {
        btn.classList.toggle("active", mol3dState.showLabels);
        btn.textContent = mol3dState.showLabels ? "Label: ON" : "Label: OFF";
      }
      draw3dMeasurements();
      if (mol3dState.viewer) mol3dState.viewer.render();
    });

    onEl("mol3dHBondsBtn", "click", function() {
      mol3dState.showHBonds = !mol3dState.showHBonds;
      const btn = document.getElementById("mol3dHBondsBtn");
      if (btn) {
        btn.classList.toggle("active", mol3dState.showHBonds);
        btn.textContent = mol3dState.showHBonds ? "H-Bonds: ON" : "H-Bonds: OFF";
      }
      draw3dMeasurements();
      if (mol3dState.viewer) mol3dState.viewer.render();
    });

    const mol3dFileInput = document.getElementById("mol3dFileInput");
    onEl("mol3dImportBtn", "click", function() {
      if (mol3dFileInput) mol3dFileInput.click();
    });
    if (mol3dFileInput) {
      mol3dFileInput.addEventListener("change", function(e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const ext = file.name.toLowerCase().split(".").pop();
        const fmt = ext === "xyz" ? "xyz" : (ext === "pdb" ? "pdb" : "sdf");
        const reader = new FileReader();
        reader.onload = function() {
          mol3dState.lastSignature = "imported:" + file.name;
          render3dSdfModel(String(reader.result || ""), "Imported ." + ext, fmt);
        };
        reader.readAsText(file);
        mol3dFileInput.value = "";
      });
    }

    onEl("mol3dResetColorsBtn", "click", function() {
      mol3dState.elementColors = {};
      render3dElementColorPickers();
      apply3dStyle();
    });

    onEl("mol3dExportSdfBtn", "click", function() {
      if (!mol3dState.lastSdfText) return;
      downloadTextBlob(mol3dState.lastSdfText, "photon-3d-" + getMolExportSlug() + ".sdf", "chemical/x-mdl-sdfile;charset=utf-8");
    });
  
    onEl("mol3dClearSelBtn", "click", function() {
      mol3dState.selectedAtoms = [];
      draw3dMeasurements();
      if (mol3dState.viewer) mol3dState.viewer.render();
    });

    onEl("specModeSimBtn", "click", function() {
      molState.specMode = "sim";
      document.getElementById("specModeSimBtn").classList.add("active");
      document.getElementById("specModeIdBtn").classList.remove("active");
      document.getElementById("specSimView").style.display = "flex";
      document.getElementById("specIdView").style.display = "none";
      renderSpectroscopyPanel();
    });

    onEl("specModeIdBtn", "click", function() {
      molState.specMode = "id";
      document.getElementById("specModeIdBtn").classList.add("active");
      document.getElementById("specModeSimBtn").classList.remove("active");
      document.getElementById("specSimView").style.display = "none";
      document.getElementById("specIdView").style.display = "flex";
      runExperimentalPeakIdentifier();
    });

    document.querySelectorAll("[data-spec-type]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        molState.specType = btn.dataset.specType;
        molState.specHighlightVal = null;
        document.querySelectorAll("[data-spec-type]").forEach(function(b) {
          b.classList.toggle("active", b === btn);
        });
        renderSpectroscopyPanel();
      });
    });

    const specIdType = document.getElementById("specIdType");
    const specIdVal = document.getElementById("specIdVal");
    const specIdTrait = document.getElementById("specIdTrait");
    if (specIdType) {
      specIdType.addEventListener("change", function() {
        const m = specIdType.value;
        const valLbl = document.getElementById("specIdValLabel");
        const traitLbl = document.getElementById("specIdTraitLabel");
        if (m === "ir") {
          if (valLbl) valLbl.textContent = "Wavenumber (cm⁻¹)";
          if (traitLbl) traitLbl.textContent = "Band Shape";
          if (specIdVal) specIdVal.value = "1715";
          if (specIdTrait) {
            specIdTrait.innerHTML = '<option value="any" selected>Any / Unknown</option><option value="broad">Broad (H-bonded)</option><option value="sharp">Sharp / Strong</option>';
            specIdTrait.disabled = false;
          }
        } else if (m === "hnmr") {
          if (valLbl) valLbl.textContent = "Chemical Shift δ (ppm)";
          if (traitLbl) traitLbl.textContent = "Multiplicity";
          if (specIdVal) specIdVal.value = "7.26";
          if (specIdTrait) {
            specIdTrait.innerHTML = '<option value="any" selected>Any</option><option value="s">Singlet (s)</option><option value="d">Doublet (d)</option><option value="t">Triplet (t)</option><option value="q">Quartet (q)</option><option value="m">Multiplet (m)</option>';
            specIdTrait.disabled = false;
          }
        } else if (m === "cnmr") {
          if (valLbl) valLbl.textContent = "¹³C Shift δ (ppm)";
          if (traitLbl) traitLbl.textContent = "Decoupled";
          if (specIdVal) specIdVal.value = "174.0";
          if (specIdTrait) {
            specIdTrait.innerHTML = '<option value="any" selected>Broadband Decoupled</option>';
            specIdTrait.disabled = true;
          }
        } else if (m === "ms") {
          if (valLbl) valLbl.textContent = "Observed m/z";
          if (traitLbl) traitLbl.textContent = "Ion / Loss Type";
          if (specIdVal) specIdVal.value = "91";
          if (specIdTrait) {
            specIdTrait.innerHTML =
              '<option value="any" selected>Any</option>' +
              '<option value="molecular">Molecular Ion [M]⁺•</option>' +
              '<option value="isotope">Isotope [M+2]⁺•</option>' +
              '<option value="loss">Neutral Loss</option>' +
              '<option value="fragment">Fragment Ion</option>';
            specIdTrait.disabled = false;
          }
        }
        runExperimentalPeakIdentifier();
      });
    }
    if (specIdVal) specIdVal.addEventListener("input", runExperimentalPeakIdentifier);
    if (specIdTrait) specIdTrait.addEventListener("change", runExperimentalPeakIdentifier);
    runExperimentalPeakIdentifier();

    onEl("specTableBody", "click", function(e) {
      const tr = e.target.closest("tr[data-spec-val]");
      if (!tr) return;
      const v = parseFloat(tr.dataset.specVal);
      molState.specHighlightVal = molState.specHighlightVal === v ? null : v;
      renderSpectroscopyPanel();
    });
  
    const specCanvasEl = document.getElementById("specCanvas");
    const specCursorBadge = document.getElementById("specCursorBadge");
    if (specCanvasEl && specCursorBadge) {
      specCanvasEl.addEventListener("mousemove", function(e) {
        const rect = specCanvasEl.getBoundingClientRect();
        const plotW = Math.max(1, rect.width - 40);
        const rel = Math.max(0, Math.min(1, (e.clientX - rect.left - 28) / plotW));
        let txt = "";
        if (molState.specType === "ir") txt = Math.round(4000 - rel * 3600) + " cm⁻¹";
        else if (molState.specType === "hnmr") txt = (13 - rel * 13).toFixed(2) + " ppm";
        else if (molState.specType === "cnmr") txt = (220 - rel * 220).toFixed(1) + " ppm";
        else {
          const curMsRef = lastSimulatedSpec.ms || predictMsPeaksFromGraph();
          const maxPeakMz = (curMsRef.peaks || []).reduce(function(m, p) { return Math.max(m, p.mz); }, 0);
          const maxMz = Math.max(120, (curMsRef.nominalM || 100) + 15, maxPeakMz + 15);
          txt = "m/z " + Math.round(rel * maxMz);
        }
        specCursorBadge.textContent = txt;
        specCursorBadge.style.opacity = "1";
      });
      specCanvasEl.addEventListener("mouseleave", function() {
        specCursorBadge.style.opacity = "0";
      });
    }

    document.querySelectorAll(".spec-id-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        if (!specIdType) return;
        specIdType.value = btn.dataset.method;
        specIdType.dispatchEvent(new Event("change"));
        if (specIdVal) specIdVal.value = btn.dataset.val;
        if (specIdTrait && !specIdTrait.disabled) specIdTrait.value = btn.dataset.trait;
        runExperimentalPeakIdentifier();
      });
    });

    onEl("specCopyPeaksBtn", "click", function() {
      let txt = "";
      if (molState.specType === "ir" && lastSimulatedSpec.ir.length) {
        txt = "IR (cm⁻¹): " + lastSimulatedSpec.ir.map(function(p) { return p.wn + " (" + p.label + ")"; }).join(", ");
      } else if (molState.specType === "hnmr" && lastSimulatedSpec.hnmr.length) {
        txt = "¹H NMR: δ " + lastSimulatedSpec.hnmr.map(function(p) { return p.shift.toFixed(2) + " (" + p.mult + ", " + p.integration + "H)"; }).join(", ");
      } else if (molState.specType === "cnmr" && lastSimulatedSpec.cnmr.length) {
        txt = "¹³C NMR: δ " + lastSimulatedSpec.cnmr.map(function(p) { return p.shift.toFixed(1) + " (" + p.dept + ")"; }).join(", ");
      } else if (molState.specType === "ms" && lastSimulatedSpec.ms.peaks.length) {
        txt = "MS (m/z): " + lastSimulatedSpec.ms.peaks.map(function(p) { return p.mz + " (" + p.intensity + "%, " + p.ion + ")"; }).join(", ");
      }
      if (!txt) { showPhotonToast("Draw a molecule first", true); return; }
      const b = document.getElementById("specCopyPeaksBtn");
      copyTextModern(txt, function() {
        if (b) { b.textContent = "Copied"; setTimeout(function() { b.textContent = "Copy Peaks"; }, 1100); }
      });
    });
    
    onEl("specExportPngBtn", "click", function() {
      const c = document.getElementById("specCanvas");
      if (!c) return;
      const out = document.createElement("canvas");
      out.width = c.width; out.height = c.height;
      const octx = out.getContext("2d");
      octx.fillStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
      octx.fillRect(0, 0, out.width, out.height);
      octx.drawImage(c, 0, 0);
      const a = document.createElement("a");
      a.download = "photon-" + molState.specType + "-" + getMolExportSlug() + ".png";
      a.href = out.toDataURL("image/png");
      a.click();
    });

    // Spectral Data Gear Popover (mirrors 3D Inspector gear UX)
    const specGearBtn = document.getElementById("specGearBtn");
    const specGearMenu = document.getElementById("specGearMenu");
    if (specGearBtn && specGearMenu) {
      specGearBtn.addEventListener("click", function(e) {
        e.stopPropagation();
        const isOpen = specGearMenu.classList.toggle("open");
        specGearBtn.classList.toggle("open", isOpen);
        specGearBtn.setAttribute("aria-expanded", String(isOpen));
      });
      specGearMenu.addEventListener("click", function(e) { e.stopPropagation(); });
      document.addEventListener("click", function(e) {
        if (!specGearMenu.contains(e.target) && e.target !== specGearBtn) {
          specGearMenu.classList.remove("open");
          specGearBtn.classList.remove("open");
          specGearBtn.setAttribute("aria-expanded", "false");
        }
      });
      document.addEventListener("keydown", function(e) {
        if (e.key === "Escape" && specGearMenu.classList.contains("open")) {
          specGearMenu.classList.remove("open");
          specGearBtn.classList.remove("open");
          specGearBtn.setAttribute("aria-expanded", "false");
        }
      });
    }

    onEl("nmrFreqSel", "change", function(e) {
      molState.nmrFreqMHz = parseInt(e.target.value, 10) || 400;
      renderSpectroscopyPanel();
    });
    onEl("nmrSolvSel", "change", function(e) {
      molState.nmrSolvent = e.target.value;
      renderSpectroscopyPanel();
    });
    onEl("nmrIntChk", "change", function(e) {
      molState.hnmrShowIntegral = e.target.checked;
      renderSpectroscopyPanel();
    });
    onEl("nmrDeptChk", "change", function(e) {
      molState.cnmrDept135 = e.target.checked;
      renderSpectroscopyPanel();
    });
    onEl("msUseExpChk", "change", function(e) {
      molState.msUseExp = e.target.checked;
      molState.specHighlightVal = null;
      renderSpectroscopyPanel();
    });

    card.querySelectorAll("[data-drawer-target]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        const targetId = btn.dataset.drawerTarget;
        const targetEl = document.getElementById(targetId);
        if (!targetEl) return;
        const willOpen = !targetEl.classList.contains("open");
        card.querySelectorAll(".org-drawer-bar").forEach(function(d) { d.classList.remove("open"); });
        card.querySelectorAll("[data-drawer-target]").forEach(function(b) { b.classList.remove("open"); });
        if (willOpen) {
          targetEl.classList.add("open");
          btn.classList.add("open");
        }
      });
    });

    card.addEventListener("click", function(e) {
      const btn = e.target.closest("[data-mol-tool]");
      if (!btn) return;
      molState.tool = btn.dataset.molTool;
      card.querySelectorAll("[data-mol-tool]").forEach(function(b) { b.classList.toggle("active", b === btn); });
      molState.activeToolLabel = btn.getAttribute("title") || btn.textContent.trim() || molState.tool;
      refreshMolStatusText();
      canvas.style.cursor = molState.tool === "pan" ? "grab" : "crosshair";
      if (molState.tool !== "lasso") {
        molState.selectedAtomIds = [];
        drawMolecule();
      }
    });

    const molTextInput = document.getElementById("molTextInput");
    const subBtn = document.getElementById("molTextSubBtn");
    const supBtn = document.getElementById("molTextSupBtn");

    function updateScriptButtons() {
      if (subBtn) subBtn.classList.toggle("script-active", molState.textScriptMode === "sub");
      if (supBtn) supBtn.classList.toggle("script-active", molState.textScriptMode === "sup");
    }

    function handleScriptButtonClick(mode, converterFn) {
      if (!molTextInput) return;
      const start = molTextInput.selectionStart;
      const end = molTextInput.selectionEnd;
      const val = molTextInput.value;

      if (start !== end) {
        molTextInput.value = val.slice(0, start) + converterFn(val.slice(start, end)) + val.slice(end);
        molTextInput.setSelectionRange(start, end);
      } else {
        molState.textScriptMode = molState.textScriptMode === mode ? null : mode;
        updateScriptButtons();
      }
      molTextInput.focus();
    }

    if (subBtn) subBtn.addEventListener("click", function() { handleScriptButtonClick("sub", toSubscriptStr); });
    if (supBtn) supBtn.addEventListener("click", function() { handleScriptButtonClick("sup", toSuperscriptStr); });

    if (molTextInput) {
      molTextInput.addEventListener("input", function() {
        if (!molState.textScriptMode) return;
        const pos = molTextInput.selectionStart;
        if (pos > 0) {
          const val = molTextInput.value;
          const prevChar = val[pos - 1];
          const converted = molState.textScriptMode === "sub" ? toSubscriptStr(prevChar) : toSuperscriptStr(prevChar);
          if (converted !== prevChar) {
            molTextInput.value = val.slice(0, pos - 1) + converted + val.slice(pos);
            molTextInput.setSelectionRange(pos, pos);
          }
        }
      });
    }

    document.querySelectorAll(".mol-sym-btn").forEach(function(btn) {
      btn.addEventListener("click", function() {
        if (!molTextInput) return;
        molTextInput.value += btn.dataset.sym;
        molTextInput.focus();
      });
    });

    function updateZoomDisplay() {
      const zOut = document.getElementById("molZoomReadout");
      if (zOut) zOut.textContent = Math.round(molState.zoom * 100) + "%";
      resizeMolCanvas();
      drawMolecule();
    }

    onEl("molZoomInBtn", "click", function() {
      molState.zoom = Math.min(2.2, +(molState.zoom + 0.15).toFixed(2));
      updateZoomDisplay();
    });
    onEl("molZoomOutBtn", "click", function() {
      molState.zoom = Math.max(0.5, +(molState.zoom - 0.15).toFixed(2));
      updateZoomDisplay();
    });
    onEl("molAlignBtn", "click", function() {
      autoAlignStructure();
    });
    onEl("molFlipHBtn", "click", function() { transformMolAtoms("flipH"); });
    onEl("molFlipVBtn", "click", function() { transformMolAtoms("flipV"); });
    onEl("molRotateBtn", "click", function() { transformMolAtoms("rot30"); });

    onEl("copySmilesBtn", "click", function() {
      const txt = (document.getElementById("molSmilesOut").textContent || "").trim();
      if (!txt || txt === "—") { showPhotonToast("No structure to copy", true); return; }
      const btn = document.getElementById("copySmilesBtn");
      copyTextModern(txt, function() {
        if (btn) { btn.textContent = "Copied"; setTimeout(function() { btn.textContent = "Copy"; }, 1100); }
      });
    });

    onEl("sendToCmpBtn", "click", function() {
      const smi = (document.getElementById("molSmilesOut").textContent || "").trim();
      const iupac = (document.getElementById("iupacNameOut").textContent || "").trim();
      const query = (smi && smi !== "—") ? smi : iupac;
      if (!query || query === "Empty Canvas") return;
      const cmpIn = document.getElementById("cmpQueryInput");
      if (cmpIn) cmpIn.value = query;
      switchView("labassist");
      activateLabSubtab("compound");
      const searchBtn = document.getElementById("searchCompoundBtn");
      if (searchBtn) searchBtn.click();
    });

    const molExtBtn = document.getElementById("molExtBtn");
    const molExtMenu = document.getElementById("molExtMenu");
    const molExtWrap = document.getElementById("molExtWrap");
    if (molExtBtn && molExtMenu) {
      molExtBtn.addEventListener("click", function(e) {
        e.stopPropagation();
        const expMenu = document.getElementById("molExportMenu");
        const expMenuBtn = document.getElementById("molExportMenuBtn");
        if (expMenu) expMenu.classList.remove("open");
        if (expMenuBtn) expMenuBtn.setAttribute("aria-expanded", "false");
        molExtMenu.classList.toggle("open");
      });
      document.addEventListener("click", function(e) { if (molExtWrap && !molExtWrap.contains(e.target)) molExtMenu.classList.remove("open"); });
    }
    function openInExternalEditor(target) {
      if (molExtMenu) molExtMenu.classList.remove("open");
      const smi = buildFullCanvasSmiles();
      let url = target === "molview" ? "https://molview.org/" : "https://www.moldraw.com/";
      if (smi) url += "?smiles=" + encodeURIComponent(smi);
      window.open(url, "_blank", "noopener,noreferrer");
    }
    onEl("molOpenMolDrawBtn", "click", function() { openInExternalEditor("moldraw"); });
    onEl("molOpenMolViewBtn", "click", function() { openInExternalEditor("molview"); });
    onEl("molCenterBtn", "click", function() {
      molState.zoom = 1.0;
      updateZoomDisplay();
      centerMolViewport();
    });

    onEl("molUndoBtn", "click", function() {
      if (!molState.undoStack.length) return;
      molState.redoStack.push(JSON.stringify({ atoms: molState.atoms, bonds: molState.bonds, annotations: molState.annotations }));
      const prev = JSON.parse(molState.undoStack.pop());
      molState.atoms = prev.atoms || [];
      molState.bonds = prev.bonds || [];
      molState.annotations = prev.annotations || [];
      molState.selectedAtomIds = [];
      updateUndoRedoButtons();
      drawMolecule();
      analyzeMolecule();
    });

    onEl("molRedoBtn", "click", function() {
      if (!molState.redoStack.length) return;
      molState.undoStack.push(JSON.stringify({ atoms: molState.atoms, bonds: molState.bonds, annotations: molState.annotations }));
      const nxt = JSON.parse(molState.redoStack.pop());
      molState.atoms = nxt.atoms || [];
      molState.bonds = nxt.bonds || [];
      molState.annotations = nxt.annotations || [];
      molState.selectedAtomIds = [];
      updateUndoRedoButtons();
      drawMolecule();
      analyzeMolecule();
    });

    onEl("clearMolBtn", "click", function() {
      pushMolHistory();
      molState.atoms = [];
      molState.bonds = [];
      molState.annotations = [];
      molState.selectedAtomIds = [];
      drawMolecule();
      analyzeMolecule();
    });

    function runMolExport(fmt) {
      if (!molState.atoms.length && !molState.annotations.length) {
        showPhotonToast("Canvas is empty — draw a structure first", true);
        return;
      }
      if (fmt === "png-white") exportStructurePng(false);
      else if (fmt === "png-transparent") exportStructurePng(true);
      else if (fmt === "svg-white") exportStructureSvg(false);
      else if (fmt === "svg-transparent") exportStructureSvg(true);
      else if (fmt === "mol") exportStructureMol();
      else if (fmt === "sdf") exportStructureSdf();
      else if (fmt === "xyz") exportStructureXyz();
      else if (fmt === "smi") exportStructureSmi();
      else if (fmt === "json") exportStructureJson();
      showPhotonToast("Exported " + fmt.toUpperCase());
    }
  
    molState.exportFormat = "png-white";
    const molExportBtn = document.getElementById("molExportBtn");
    const molExportWrap = document.getElementById("molExportWrap");
    const molExportMenuBtn = document.getElementById("molExportMenuBtn");
    const molExportMenu = document.getElementById("molExportMenu");

    if (molExportBtn) {
      molExportBtn.addEventListener("click", function() {
        if (molExportMenu) molExportMenu.classList.remove("open");
        if (molExportMenuBtn) molExportMenuBtn.setAttribute("aria-expanded", "false");
        runMolExport(molState.exportFormat || "png-white");
      });
    }

    if (molExportMenuBtn && molExportMenu) {
      molExportMenuBtn.addEventListener("click", function(e) {
        e.stopPropagation();
        if (molExtMenu) molExtMenu.classList.remove("open");
        const isOpen = molExportMenu.classList.toggle("open");
        molExportMenuBtn.setAttribute("aria-expanded", String(isOpen));
      });

      molExportMenu.addEventListener("click", function(e) {
        const item = e.target.closest("[data-mol-export]");
        if (!item) return;
        const fmt = item.dataset.molExport;
        molState.exportFormat = fmt;
        molExportMenu.querySelectorAll("[data-mol-export]").forEach(function(b) {
          b.classList.toggle("active", b === item);
        });
        if (molExportBtn) molExportBtn.setAttribute("title", "Export (" + item.textContent.trim() + ")");
        molExportMenu.classList.remove("open");
        molExportMenuBtn.setAttribute("aria-expanded", "false");
        runMolExport(fmt);
      });

      document.addEventListener("click", function(e) {
        if (molExportWrap && !molExportWrap.contains(e.target)) {
          molExportMenu.classList.remove("open");
          molExportMenuBtn.setAttribute("aria-expanded", "false");
        }
      });
    }
    
    onEl("smilesImportInput", "keydown", function(e) {
      if (e.key === "Enter") {
        e.preventDefault();
        importSmilesOrFormula(e.target.value);
      }
    });

    onEl("smilesImportBtn", "click", function() {
      const inp = document.getElementById("smilesImportInput");
      const val = (inp ? inp.value : "").trim();
      if (!val) { showPhotonToast("Enter a SMILES, InChI, or formula first", true); return; }
      const prevLen = molState.atoms.length;
      importSmilesOrFormula(val);
      if (molState.atoms.length === 0 && prevLen === 0) showPhotonToast("Could not parse structure", true);
    });

    const molFileInput = document.getElementById("molFileInput");
    onEl("molImportFileBtn", "click", function() {
      if (molFileInput) molFileInput.click();
    });
    if (molFileInput) {
      molFileInput.addEventListener("change", function(e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function() { importStructureFileText(reader.result, file.name); };
        reader.readAsText(file);
        molFileInput.value = "";
      });
    }
    if (scroller) {
      scroller.addEventListener("dragover", function(e) { e.preventDefault(); scroller.style.borderColor = "var(--brand-maroon)"; });
      scroller.addEventListener("dragleave", function() { scroller.style.borderColor = ""; });
      scroller.addEventListener("drop", function(e) {
        e.preventDefault(); scroller.style.borderColor = "";
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function() { importStructureFileText(reader.result, file.name); };
        reader.readAsText(file);
      });
    }
      
    document.querySelectorAll(".mol-preset").forEach(function(btn) {
      btn.addEventListener("click", function() { loadMolPreset(btn.dataset.preset); });
    });

    function refreshMolStatusText() {
      const statusEl = document.getElementById("molToolStatusText");
      if (!statusEl) return;
      const label = molState.activeToolLabel || "Carbon (C)";
      if (molState.canvasLocked) {
        statusEl.innerHTML = "Active: <strong>" + label + "</strong> • Canvas scroll-locked (tap <strong>" + UI_ICONS.lock + " Locked</strong> to draw)";
        return;
      }
      const isNarrow = window.matchMedia("(max-width: 640px)").matches;
      statusEl.innerHTML = isNarrow
        ? "Active: <strong>" + label + "</strong> • Drag on canvas to bond or tap to place"
        : "Active: <strong>" + label + '</strong> • Keys: <code class="mono">1/2/3</code> bonds, <code class="mono">C/N/O/S/F</code>, <code class="mono">L</code> lasso, <code class="mono">E</code> erase, <code class="mono">Del</code>';
    }

    function updateCanvasLockUI() {
      const lockBtn = document.getElementById("molLockBtn");
      const locked = Boolean(molState.canvasLocked);
      if (lockBtn) {
        lockBtn.setAttribute("aria-pressed", String(locked));
        lockBtn.innerHTML = (locked ? UI_ICONS.lock : UI_ICONS.unlock) + " " + (locked ? "Locked" : "Unlock");
        lockBtn.classList.toggle("active", locked);
      }
      if (canvas) {
        canvas.style.cursor = (locked || molState.tool === "pan") ? "grab" : "crosshair";
      }
      refreshMolStatusText();
    }

    onEl("molLockBtn", "click", function() {
      molState.canvasLocked = !molState.canvasLocked;
      molState.dragStartAtomId = null;
      molState.dragAnnoStart = null;
      molState.lassoPoints = null;
      molState.lassoDragLast = null;
      molState.pointerPos = null;
      updateCanvasLockUI();
      drawMolecule();
    });

    onEl("molCipToggleBtn", "click", function() {
      molState.showCipLabels = !molState.showCipLabels;
      const btn = document.getElementById("molCipToggleBtn");
      if (btn) {
        btn.classList.toggle("active", molState.showCipLabels);
        btn.setAttribute("aria-pressed", String(molState.showCipLabels));
      }
      if (molState.showCipLabels) {
        if (typeof window.oclAnalyzeMolfile === "function" && molState.atoms.length) {
          const snap = buildMolV2000Text();
          const atomsSnap = molState.atoms.slice();
          window.oclAnalyzeMolfile(snap, atomsSnap).then(function(res) {
            if (res && res.cipLabels) {
              molState.cipLabels = res.cipLabels;
              drawMolecule();
            }
          }).catch(function() {
            showPhotonToast("Stereolabels need OpenChemLib online", true);
          });
        } else {
          drawMolecule();
        }
      } else {
        drawMolecule();
      }
    });

    function getClientPoint(e) {
      const touch = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
      const clientX = touch ? touch.clientX : e.clientX;
      const clientY = touch ? touch.clientY : e.clientY;
      return { clientX: clientX, clientY: clientY };
    }

    function getCanvasCoords(e) {
      const rect = canvas.getBoundingClientRect();
      const cp = getClientPoint(e);
      return {
        x: (cp.clientX - rect.left) / molState.zoom,
        y: (cp.clientY - rect.top) / molState.zoom
      };
    }

    function onPointerDown(e) {
      if (molState.canvasLocked || molState.tool === "pan" || e.button === 1) {
        const cp = getClientPoint(e);
        molState.panDragStart = {
          x: cp.clientX,
          y: cp.clientY,
          scrollLeft: scroller ? scroller.scrollLeft : 0,
          scrollTop: scroller ? scroller.scrollTop : 0
        };
        canvas.style.cursor = "grabbing";
        return;
      }

      const pt = getCanvasCoords(e);
      const hitAtom = findAtomNear(pt.x, pt.y, 18);
      const hitBond = findBondNear(pt.x, pt.y, 10);
      const hitAnno = findAnnotationNear(pt.x, pt.y, 20);

      if (molState.tool === "lasso") {
        if (hitAtom && molState.selectedAtomIds.indexOf(hitAtom.id) !== -1) {
          pushMolHistory();
          molState.lassoDragLast = pt;
        } else {
          molState.selectedAtomIds = [];
          molState.lassoPoints = [pt];
          drawMolecule();
        }
        return;
      }

      if (molState.tool === "erase") {
        if (hitAtom || hitBond || hitAnno) pushMolHistory();
        if (hitAtom) {
          molState.atoms = molState.atoms.filter(function(a) { return a.id !== hitAtom.id; });
          molState.bonds = molState.bonds.filter(function(b) { return b.a !== hitAtom.id && b.b !== hitAtom.id; });
        } else if (hitBond) {
          molState.bonds = molState.bonds.filter(function(b) { return b !== hitBond; });
        } else if (hitAnno) {
          molState.annotations = molState.annotations.filter(function(an) { return an !== hitAnno; });
        }
        drawMolecule();
        analyzeMolecule();
        return;
      }

      if (molState.tool === "anno:text") {
        const txt = (molTextInput ? molTextInput.value : "").trim();
        if (txt) {
          pushMolHistory();
          molState.annotations.push({ type: "text", text: txt, x1: pt.x, y1: pt.y });
          drawMolecule();
        }
        return;
      }

      if (molState.tool === "anno:bracket" || molState.tool.indexOf("arrow:") === 0) {
        molState.dragAnnoStart = {
          type: molState.tool === "anno:bracket" ? "bracket" : "arrow",
          style: molState.tool.indexOf("arrow:") === 0 ? molState.tool.split(":")[1] : "bracket",
          x: pt.x,
          y: pt.y
        };
        molState.pointerPos = pt;
        return;
      }

      if (molState.tool.indexOf("prop:") === 0) {
        if (!hitAtom) return;
        pushMolHistory();
        if (molState.tool === "prop:lonepair") {
          hitAtom.lonePairs = ((hitAtom.lonePairs || 0) + 1) % 5;
        } else if (molState.tool === "prop:chargePlus") {
          hitAtom.charge = Math.min(3, (hitAtom.charge || 0) + 1);
        } else if (molState.tool === "prop:chargeMinus") {
          hitAtom.charge = Math.max(-3, (hitAtom.charge || 0) - 1);
        }
        drawMolecule();
        analyzeMolecule();
        return;
      }

      if (molState.tool.indexOf("fg:") === 0) {
        const fgKey = molState.tool.split(":")[1];
        pushMolHistory();
        let anchor = hitAtom;
        if (!anchor) {
          const newId = molState.atoms.reduce(function(m, a) { return Math.max(m, a.id); }, 0) + 1;
          anchor = { id: newId, element: "C", x: pt.x, y: pt.y, charge: 0, lonePairs: 0 };
          molState.atoms.push(anchor);
        }
        attachFunctionalGroup(anchor, fgKey);
        drawMolecule();
        analyzeMolecule();
        return;
      }

      if (molState.tool.indexOf("ring:") === 0) {
        pushMolHistory();
        stampRing(pt.x, pt.y, molState.tool.split(":")[1], hitAtom);
        drawMolecule();
        analyzeMolecule();
        return;
      }

      if (molState.tool.indexOf("bond:") === 0) {
        const rawOrder = molState.tool.split(":")[1];
        const order = (rawOrder === "wedge" || rawOrder === "dash") ? rawOrder : parseInt(rawOrder, 10);
        if (hitAtom) {
          molState.dragStartAtomId = hitAtom.id;
          molState.pointerPos = pt;
        } else if (hitBond) {
          pushMolHistory();
          hitBond.order = order;
          drawMolecule();
          analyzeMolecule();
        }
        return;
      }

      if (molState.tool.indexOf("atom:") === 0) {
        const elem = molState.tool.split(":")[1];
        if (hitAtom) {
          molState.dragStartAtomId = hitAtom.id;
          molState.pointerPos = pt;
          if (hitAtom.element !== elem) {
            pushMolHistory();
            hitAtom.element = elem;
            drawMolecule();
            analyzeMolecule();
          }
        } else if (hitBond) {
          pushMolHistory();
          const curOrd = typeof hitBond.order === "number" ? hitBond.order : 1;
          hitBond.order = (curOrd % 3) + 1;
          drawMolecule();
          analyzeMolecule();
        } else {
          pushMolHistory();
          const newId = molState.atoms.reduce(function(m, a) { return Math.max(m, a.id); }, 0) + 1;
          let nearest = null, minD = 75;
          molState.atoms.forEach(function(a) {
            const d = Math.hypot(a.x - pt.x, a.y - pt.y);
            if (d < minD) { minD = d; nearest = a; }
          });
          molState.atoms.push({ id: newId, element: elem, x: pt.x, y: pt.y, charge: 0, lonePairs: 0 });
          if (nearest) addOrUpdateBond(nearest.id, newId, 1);
          drawMolecule();
          analyzeMolecule();
        }
      }
    }

    function onPointerMove(e) {
      if (molState.panDragStart && scroller) {
        const cp = getClientPoint(e);
        scroller.scrollLeft = molState.panDragStart.scrollLeft - (cp.clientX - molState.panDragStart.x);
        scroller.scrollTop = molState.panDragStart.scrollTop - (cp.clientY - molState.panDragStart.y);
        return;
      }

      const pt = getCanvasCoords(e);
      if (molState.tool === "lasso") {
        if (molState.lassoDragLast && molState.selectedAtomIds.length > 0) {
          const dx = pt.x - molState.lassoDragLast.x;
          const dy = pt.y - molState.lassoDragLast.y;
          molState.atoms.forEach(function(a) {
            if (molState.selectedAtomIds.indexOf(a.id) !== -1) { a.x += dx; a.y += dy; }
          });
          molState.lassoDragLast = pt;
          drawMolecule();
        } else if (molState.lassoPoints) {
          molState.lassoPoints.push(pt);
          drawMolecule();
        }
        return;
      }
      if (molState.dragStartAtomId || molState.dragAnnoStart) {
        molState.pointerPos = pt;
        drawMolecule();
      }
    }

    function onPointerUp(e) {
      if (molState.panDragStart) {
        molState.panDragStart = null;
        canvas.style.cursor = (molState.canvasLocked || molState.tool === "pan") ? "grab" : "crosshair";
        return;
      }
      if (molState.canvasLocked) return;
      if (molState.tool === "lasso") {
        if (molState.lassoPoints && molState.lassoPoints.length > 2) {
          const poly = molState.lassoPoints;
          molState.selectedAtomIds = molState.atoms.filter(function(a) {
            return pointInPolygon({ x: a.x, y: a.y }, poly);
          }).map(function(a) { return a.id; });
        }
        molState.lassoPoints = null;
        molState.lassoDragLast = null;
        drawMolecule();
        return;
      }

      if (molState.dragAnnoStart) {
        const pt = molState.pointerPos || getCanvasCoords(e);
        const dragDist = Math.hypot(pt.x - molState.dragAnnoStart.x, pt.y - molState.dragAnnoStart.y);
        if (dragDist > 10) {
          pushMolHistory();
          molState.annotations.push({
            type: molState.dragAnnoStart.type,
            style: molState.dragAnnoStart.style,
            x1: molState.dragAnnoStart.x,
            y1: molState.dragAnnoStart.y,
            x2: pt.x,
            y2: pt.y
          });
        } else if (molState.dragAnnoStart.type === "bracket") {
          pushMolHistory();
          molState.annotations.push({
            type: "bracket",
            style: "bracket",
            x1: molState.dragAnnoStart.x - 24,
            y1: molState.dragAnnoStart.y - 32,
            x2: molState.dragAnnoStart.x + 24,
            y2: molState.dragAnnoStart.y + 32
          });
        }
        molState.dragAnnoStart = null;
        molState.pointerPos = null;
        drawMolecule();
        return;
      }

      if (!molState.dragStartAtomId) return;
      const pt = molState.pointerPos || getCanvasCoords(e);
      const targetAtom = findAtomNear(pt.x, pt.y, 20);
      let order = 1;
      if (molState.tool.indexOf("bond:") === 0) {
        const rawOrder = molState.tool.split(":")[1];
        order = (rawOrder === "wedge" || rawOrder === "dash") ? rawOrder : parseInt(rawOrder, 10);
      }

      if (targetAtom && targetAtom.id !== molState.dragStartAtomId) {
        pushMolHistory();
        addOrUpdateBond(molState.dragStartAtomId, targetAtom.id, order);
      } else if (!targetAtom && molState.pointerPos) {
        const startAtom = molState.atoms.find(function(a) { return a.id === molState.dragStartAtomId; });
        if (startAtom && Math.hypot(pt.x - startAtom.x, pt.y - startAtom.y) > 22) {
          pushMolHistory();
          const elem = molState.tool.indexOf("atom:") === 0 ? molState.tool.split(":")[1] : "C";
          const newId = molState.atoms.reduce(function(m, a) { return Math.max(m, a.id); }, 0) + 1;
          const rawAng = Math.atan2(pt.y - startAtom.y, pt.x - startAtom.x);
          const snapAng = Math.round(rawAng / (Math.PI / 6)) * (Math.PI / 6);
          const dist = Math.hypot(pt.x - startAtom.x, pt.y - startAtom.y);
          const snapLen = Math.abs(dist - 50) < 16 ? 50 : dist;
          molState.atoms.push({
            id: newId,
            element: elem,
            x: startAtom.x + snapLen * Math.cos(snapAng),
            y: startAtom.y + snapLen * Math.sin(snapAng),
            charge: 0,
            lonePairs: 0
          });
          addOrUpdateBond(startAtom.id, newId, order);
        }
      }

      molState.dragStartAtomId = null;
      molState.pointerPos = null;
      drawMolecule();
      analyzeMolecule();
    }

    canvas.addEventListener("mousedown", onPointerDown);
    canvas.addEventListener("mousemove", onPointerMove);
    window.addEventListener("mouseup", onPointerUp);
    canvas.addEventListener("touchstart", function(e) { e.preventDefault(); onPointerDown(e); }, { passive: false });
    canvas.addEventListener("touchmove", function(e) { e.preventDefault(); onPointerMove(e); }, { passive: false });
    canvas.addEventListener("touchend", onPointerUp);
    const isMobileViewport = window.matchMedia("(max-width: 768px)").matches || ("ontouchstart" in window && window.innerWidth <= 900);
    const tlPref = (typeof photonSettings !== "undefined" && photonSettings.touchLock) || "auto";
    molState.canvasLocked = tlPref === "locked" ? true : (tlPref === "unlocked" ? false : isMobileViewport);
    const orgToolbar = document.getElementById("orgToolbar");
    const mTop = document.getElementById("orgMobileTopBar");
    const mRail = document.getElementById("orgMobileChemRail");
    const mMore = document.getElementById("orgMobileMoreTray");
    const mMoreBtn = document.getElementById("orgMobileMoreBtn");
    const mQuickCap = document.getElementById("orgMobileQuickCap");
    const mSecCap = document.getElementById("orgMobileSecCap");

    const desktopRows = orgToolbar ? Array.from(orgToolbar.querySelectorAll(".org-toolbar-row")) : [];
    const histGroup = orgToolbar ? orgToolbar.querySelector('[title="History"]') : null;
    const atomsGroup = orgToolbar ? orgToolbar.querySelector('[title="Common Atoms"]') : null;
    const bondsGroup = orgToolbar ? orgToolbar.querySelector('[title="Bonds & Stereochemistry"]') : null;
    const ringsGroup = orgToolbar ? orgToolbar.querySelector('[title="Primary Rings"]') : null;
    const eraseGroup = orgToolbar ? orgToolbar.querySelector('[title="Erase & Clear"]') : null;
    const eraseBtn = orgToolbar ? orgToolbar.querySelector('[data-mol-tool="erase"]') : null;
    const clearBtn = document.getElementById("clearMolBtn");
    const selGroup = orgToolbar ? orgToolbar.querySelector('[title="Selection & Pan"]') : null;
    const lassoBtn = orgToolbar ? orgToolbar.querySelector('[data-mol-tool="lasso"]') : null;
    const panBtn = orgToolbar ? orgToolbar.querySelector('[data-mol-tool="pan"]') : null;
    const alignGroup = orgToolbar ? orgToolbar.querySelector('[title="Align & Transform"]') : null;
    const viewGroup = orgToolbar ? orgToolbar.querySelector('[title="Viewport"]') : null;
    const palettesGroup = orgToolbar ? orgToolbar.querySelector('[title="Palettes & Annotations"]') : null;
    const lockGroup = orgToolbar ? orgToolbar.querySelector(".mol-lock-group") : null;
    const exportWrap = desktopRows[1] ? desktopRows[1].querySelector(".org-tool-group--right") : null;

    const desktopSnapshots = [
      { parent: eraseGroup, children: eraseGroup ? Array.from(eraseGroup.children) : [] },
      { parent: selGroup, children: selGroup ? Array.from(selGroup.children) : [] },
      { parent: desktopRows[0], children: desktopRows[0] ? Array.from(desktopRows[0].children) : [] },
      { parent: desktopRows[1], children: desktopRows[1] ? Array.from(desktopRows[1].children) : [] }
    ];

    let orgMobileModeActive = null;
    function syncOrgMobileToolbar() {
      if (!orgToolbar || !mTop || !mRail || !mMore || !mMoreBtn || !mQuickCap || !mSecCap) return;
      const isPhone = window.matchMedia("(max-width: 640px)").matches;
      if (isPhone === orgMobileModeActive) return;
      orgMobileModeActive = isPhone;

      if (isPhone) {
        if (lockGroup) mTop.appendChild(lockGroup);
        if (histGroup) mTop.appendChild(histGroup);
        if (eraseBtn) mQuickCap.appendChild(eraseBtn);
        if (lassoBtn) mQuickCap.appendChild(lassoBtn);
        mTop.appendChild(mQuickCap);
        mTop.appendChild(mMoreBtn);

        if (atomsGroup) mRail.appendChild(atomsGroup);
        if (bondsGroup) mRail.appendChild(bondsGroup);
        if (ringsGroup) mRail.appendChild(ringsGroup);
        if (palettesGroup) mRail.appendChild(palettesGroup);

        if (alignGroup) mMore.appendChild(alignGroup);
        if (viewGroup) mMore.appendChild(viewGroup);
        if (panBtn) mSecCap.appendChild(panBtn);
        if (clearBtn) mSecCap.appendChild(clearBtn);
        mMore.appendChild(mSecCap);
        if (exportWrap) mMore.appendChild(exportWrap);
      } else {
        mMore.classList.remove("open");
        mMoreBtn.classList.remove("open");
        mMoreBtn.setAttribute("aria-expanded", "false");
        desktopSnapshots.forEach(function(snap) {
          if (!snap.parent) return;
          snap.children.forEach(function(ch) { snap.parent.appendChild(ch); });
        });
        orgToolbar.appendChild(mMoreBtn);
      }
      refreshMolStatusText();
    }

    if (mMoreBtn && mMore) {
      mMoreBtn.addEventListener("click", function() {
        const isOpen = mMore.classList.toggle("open");
        mMoreBtn.classList.toggle("open", isOpen);
        mMoreBtn.setAttribute("aria-expanded", String(isOpen));
      });
    }
    syncOrgMobileToolbar();
    window.addEventListener("resize", syncOrgMobileToolbar);

    resizeMolCanvas();
    updateCanvasLockUI();
    loadMolPreset("ethanol");
    document.addEventListener("keydown", function(e) {
      const orgView = document.getElementById("view-organic");
      if (!orgView || !orgView.classList.contains("active")) return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault(); const u = document.getElementById("molUndoBtn"); if (u) u.click(); return;
      }
      if ((mod && e.key.toLowerCase() === "y") || (mod && e.shiftKey && e.key.toLowerCase() === "z")) {
        e.preventDefault(); const r = document.getElementById("molRedoBtn"); if (r) r.click(); return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && molState.selectedAtomIds.length > 0) {
        e.preventDefault(); pushMolHistory();
        const delSet = new Set(molState.selectedAtomIds);
        molState.atoms = molState.atoms.filter(function(a) { return !delSet.has(a.id); });
        molState.bonds = molState.bonds.filter(function(b) { return !delSet.has(b.a) && !delSet.has(b.b); });
        molState.selectedAtomIds = []; drawMolecule(); analyzeMolecule(); return;
      }
      if (e.key === "Escape" && molState.selectedAtomIds.length > 0) {
        molState.selectedAtomIds = []; drawMolecule(); return;
      }
      const keyToolMap = { "1": "bond:1", "2": "bond:2", "3": "bond:3", "c": "atom:C", "n": "atom:N", "o": "atom:O", "s": "atom:S", "p": "atom:P", "f": "atom:F", "e": "erase", "l": "lasso" };
      const mapped = keyToolMap[e.key.toLowerCase()];
      if (mapped && !mod) { const chip = card.querySelector('[data-mol-tool="' + mapped + '"]'); if (chip) chip.click(); }
    });
    molState.undoStack = [];
    updateUndoRedoButtons();
  }
