"use strict";

const emSimState = {
    t: 0,
    phase: 0,
    nanoDots: [],
    flowParts: [],
    photoDyes: [],
    photoPhotons: [],
    photoBubbles: [],
    batchWaste: 0.25,
    flowWaste: 0.08,
    cbTargets: [],
    cbProbes: [],
    cbRos: [],
    cbHealth: 100,
    cbPairs: [],
    cbShreds: [],
    cbDegraded: 0,
    ccAtoms: [],
    ccBonds: [],
    ccAngles: [],
    ccEpot: 0,
    ccFrms: 0,
    ccTorsions: [],
    ccExcl: null,
    ccOneFour: null,
    ccEtorsion: 0,
    ccTinst: 300,
    ccHBonds: 0,
    ccClashes: 0,
    ccHistory: [],
    ccDragIdx: -1,
    lastConceptKey: "",
    ccDragZc: 0,
    ccYaw: 0.38,
    ccPitch: 0.28,
    ccOrbiting: false,
    ccOrbitX: 0,
    ccOrbitY: 0,
    ccEbonded: 0,
    ccEvdw: 0,
    ccEelec: 0,
    ccEkin: 0,
    ccEtot: 0,
    ccUnstable: false,
    ccMeasSel: [],
    ccTrajFrames: [],
    ccReplayIdx: -1,
    ccLastSnapT: -1,
    photoC: 1.0,
    photoHistory: [],
    cbClickHistory: [],
    cbPoiPct: 100
  };

  function syncEmPlayBtn() {
    const btn = document.getElementById("emPlayPauseBtn");
    const vBtn = document.getElementById("vlabVizPlayBtn");
    const html = vlabState.animPlaying ? (UI_ICONS.pause + " Pause") : (UI_ICONS.play + " Play");
    if (btn) btn.innerHTML = html;
    if (vBtn) {
      vBtn.innerHTML = vlabState.animPlaying ? UI_ICONS.pause : UI_ICONS.play;
      vBtn.title = vlabState.animPlaying ? "Pause Visualization" : "Play Visualization";
      vBtn.setAttribute("aria-label", vBtn.title);
    }
  }

  function syncEmStaticText(key, titleHtml, textHtml, chPrompt, chLabel, chAction) {
    if (emSimState.lastConceptKey === key) return;
    emSimState.lastConceptKey = key;
    const tEl = document.getElementById("labConceptTitle");
    const bEl = document.getElementById("labConceptText");
    if (tEl) tEl.innerHTML = titleHtml;
    if (bEl) bEl.innerHTML = textHtml;
    setLabChallenge(chPrompt, chLabel, chAction);
  }

  function resetEmSimulation() {
    emSimState.t = 0;
    emSimState.phase = 0;
    emSimState.batchWaste = 0.22;
    emSimState.flowWaste = 0.06;
    emSimState.lastConceptKey = "";
    emSimState.ccDragIdx = -1;
    emSimState.ccHistory = [];
    emSimState.ccYaw = 0.38;
    emSimState.ccPitch = 0.28;
    emSimState.ccOrbiting = false;
    emSimState.ccUnstable = false;
    emSimState.ccMeasSel = [];
    emSimState.ccTrajFrames = [];
    emSimState.ccReplayIdx = -1;
    emSimState.ccLastSnapT = -1;
    vlabState.lastFrameMs = 0;
    vlabState.lastDomSyncMs = 0;
    emSimState.photoC = 1.0;
    emSimState.photoHistory = [{ t: 0, c: 1.0 }];
    emSimState.cbClickHistory = [{ t: 0, pct: 0 }];
    emSimState.cbPoiPct = 100;

    emSimState.nanoDots = [];
    for (let i = 0; i < 15; i++) {
      const ang = (i * 2.39996) % (Math.PI * 2);
      const spd = 0.14 + (i % 4) * 0.04;
      emSimState.nanoDots.push({
        x: 0.14 + ((i * 0.29) % 0.72),
        y: 0.18 + ((i * 0.37) % 0.66),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        cluster: i % 3
      });
    }

    emSimState.flowParts = [];
    for (let i = 0; i < 24; i++) {
      emSimState.flowParts.push({
        s: (i / 24),
        lane: i % 2,
        isCat: i % 6 === 0,
        ang: (i * 0.9) % (Math.PI * 2),
        rad: 0.2 + (i % 4) * 0.18
      });
    }

    emSimState.photoDyes = [];
    for (let i = 0; i < 16; i++) {
      emSimState.photoDyes.push({
        x: 0.1 + ((i * 0.23) % 0.8),
        y: 0.18 + ((i * 0.31) % 0.56),
        vx: ((i % 2 === 0 ? 1 : -1) * (0.08 + (i % 3) * 0.03)),
        vy: ((i % 3 === 0 ? 1 : -1) * 0.05),
        fade: 1.0
      });
    }

    emSimState.photoPhotons = [];
    for (let i = 0; i < 8; i++) {
      emSimState.photoPhotons.push({
        x: 0.14 + i * 0.105,
        y: (i * 0.19) % 0.85,
        speed: 0.42 + (i % 3) * 0.06
      });
    }

    emSimState.photoBubbles = [];
    for (let i = 0; i < 12; i++) {
      emSimState.photoBubbles.push({
        x: 0.14 + ((i * 0.17) % 0.72),
        y: 0.76 - (i * 0.05),
        vy: 0.14 + (i % 3) * 0.04,
        kind: i % 2 === 0 ? "rad" : "gas",
        life: (i * 0.13) % 1
      });
    }
    emSimState.cbHealth = 100;
    emSimState.cbDegraded = 0;

    emSimState.cbTargets = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i * 2.1) % (Math.PI * 2);
      emSimState.cbTargets.push({
        x: 0.14 + ((i * 0.23) % 0.72),
        y: 0.18 + ((i * 0.37) % 0.64),
        vx: Math.cos(ang) * 0.09,
        vy: Math.sin(ang) * 0.09,
        labeled: false,
        glow: 0
      });
    }

    emSimState.cbProbes = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i * 1.7 + 0.8) % (Math.PI * 2);
      emSimState.cbProbes.push({
        x: 0.12 + ((i * 0.31) % 0.76),
        y: 0.16 + ((i * 0.29) % 0.68),
        vx: Math.cos(ang) * 0.15,
        vy: Math.sin(ang) * 0.15
      });
    }

    emSimState.cbRos = [];
    for (let i = 0; i < 10; i++) {
      emSimState.cbRos.push({
        x: 0.18 + ((i * 0.19) % 0.64),
        y: 0.20 + ((i * 0.27) % 0.60),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.22),
        vy: ((i % 3 === 0 ? 1 : -1) * 0.18),
        life: (i * 0.1) % 1
      });
    }

    emSimState.cbPairs = [];
    for (let i = 0; i < 5; i++) {
      emSimState.cbPairs.push({
        x: 0.14 + (i * 0.09),
        y: 0.20 + ((i * 0.17) % 0.58),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.06),
        vy: ((i % 3 === 0 ? 1 : -1) * 0.05),
        ubProgress: (i * 0.2) % 1
      });
    }

    emSimState.cbShreds = [];
    for (let i = 0; i < 12; i++) {
      emSimState.cbShreds.push({
        x: 0.82,
        y: 0.50,
        vx: 0.06 + (i % 3) * 0.03,
        vy: ((i % 2 === 0 ? 1 : -1) * (0.08 + (i % 4) * 0.03)),
        life: (i * 0.08) % 1
      });
    }
    initEmCompChem();
  }

  function stepEmNano(dt) {
    const mode = document.getElementById("emNanoMode")?.value || "qd";
    const aggPct = mode === "lspr" ? Math.max(0, Math.min(100, parseFloat(document.getElementById("emNanoAggNum")?.value) || 0)) : 0;
    const aggFrac = aggPct / 100;
    const nClustered = Math.round(aggFrac * emSimState.nanoDots.length);
    const centers = [[0.28, 0.36], [0.68, 0.42], [0.46, 0.72]];

    emSimState.nanoDots.forEach(function(p, idx) {
      if (idx < nClustered) {
        const c = centers[p.cluster];
        const offA = idx * 1.45 + emSimState.t * 0.25;
        const spread = 0.042 + (1 - aggFrac) * 0.055;
        const tx = c[0] + Math.cos(offA) * spread;
        const ty = c[1] + Math.sin(offA) * spread;
        p.x += (tx - p.x) * Math.min(1, dt * (2.5 + aggFrac * 2.5));
        p.y += (ty - p.y) * Math.min(1, dt * (2.5 + aggFrac * 2.5));
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < 0.08) { p.x = 0.08; p.vx = Math.abs(p.vx); }
        if (p.x > 0.92) { p.x = 0.92; p.vx = -Math.abs(p.vx); }
        if (p.y < 0.12) { p.y = 0.12; p.vy = Math.abs(p.vy); }
        if (p.y > 0.88) { p.y = 0.88; p.vy = -Math.abs(p.vy); }
      }
    });
  }

  function getGreenPhotoEff() {
    const light = document.getElementById("emGreenLight")?.value || "uv";
    const cat = document.getElementById("emGreenCat")?.value || "tio2";
    const eGap = cat === "tio2" ? 3.20 : (cat === "gcn" ? 2.70 : 2.50);
    let effFrac = 0;
    if (light === "uv") effFrac = 1.0;
    else if (light === "solar") effFrac = eGap <= 2.65 ? 1.0 : (eGap <= 2.75 ? 0.44 : 0.18);
    else effFrac = eGap <= 2.62 ? 0.85 : 0;
    return { light: light, cat: cat, eGap: eGap, effFrac: effFrac, active: effFrac > 0 };
  }

  function stepEmGreen(dt) {
    const gMode = document.getElementById("emGreenMode")?.value || "flow";
    if (gMode === "flow") {
      const rate = Math.max(0.5, parseFloat(document.getElementById("emGreenFlowRateNum")?.value) || 1.5);
      emSimState.flowParts.forEach(function(p) {
        p.s = (p.s + dt * 0.18 * rate) % 1;
        p.ang = (p.ang + dt * (1.8 + rate * 1.1)) % (Math.PI * 2);
      });
      return;
    }

    const ph = getGreenPhotoEff();
    const pollLoad = Math.max(0.2, (parseFloat(document.getElementById("emGreenPollNum")?.value) || 75) / 100);

    emSimState.photoPhotons.forEach(function(p) {
      p.y += p.speed * dt;
      if (p.y > (ph.active ? 0.78 : 0.92)) p.y = 0.05;
    });

    emSimState.photoDyes.forEach(function(d) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < 0.08) { d.x = 0.08; d.vx = Math.abs(d.vx); }
      if (d.x > 0.92) { d.x = 0.92; d.vx = -Math.abs(d.vx); }
      if (d.y < 0.16) { d.y = 0.16; d.vy = Math.abs(d.vy); }
      if (d.y > 0.73) { d.y = 0.73; d.vy = -Math.abs(d.vy); }
    });

    if (ph.active) {
      const kApp = (ph.effFrac * 0.22) / pollLoad;
      emSimState.photoC = Math.max(0.02, emSimState.photoC * Math.exp(-kApp * dt));
      emSimState.photoBubbles.forEach(function(b) {
        b.life += dt * (0.4 + ph.effFrac * 0.45);
        if (b.life >= 1) b.life = 0;
      });
    }

    const lastPt = emSimState.photoHistory[emSimState.photoHistory.length - 1];
    if (!lastPt || emSimState.t - lastPt.t >= 0.18) {
      emSimState.photoHistory.push({ t: emSimState.t, c: emSimState.photoC });
      if (emSimState.photoHistory.length > 70) emSimState.photoHistory.shift();
    }
  }

  function computeProtacEquilibrium(dose, linker) {
    const u = Math.pow(10, (dose - 30) / 25);
    const alpha = linker === "opt" ? 20.0 : (linker === "neutral" ? 3.0 : 0.4);
    const theta = (alpha * u) / (1 + (2 + alpha) * u + u * u);
    return { u: u, alpha: alpha, theta: theta };
  }

  function stepEmChemBio(dt) {
    const cbMode = document.getElementById("emCbMode")?.value || "click";
    if (cbMode === "click") {
      const clickType = document.getElementById("emCbClickType")?.value || "cuaac";
      const env = document.getElementById("emCbEnv")?.value || "livecell";
      const useThpta = Boolean(document.getElementById("emCbThpta")?.checked);
      const probePct = Math.max(20, parseFloat(document.getElementById("emCbProbeNum")?.value) || 70);
      const nActiveProbes = Math.max(2, Math.round((probePct / 100) * emSimState.cbProbes.length));
      const spdMult = clickType === "iedda" ? 1.55 : (clickType === "cuaac" ? (useThpta ? 1.25 : 1.05) : 0.85);
      const capR = clickType === "iedda" ? 0.095 : (clickType === "cuaac" ? 0.072 : 0.056);

      emSimState.cbProbes.forEach(function(p) {
        p.x += p.vx * spdMult * dt;
        p.y += p.vy * spdMult * dt;
        if (p.x < 0.08) { p.x = 0.08; p.vx = Math.abs(p.vx); }
        if (p.x > 0.92) { p.x = 0.92; p.vx = -Math.abs(p.vx); }
        if (p.y < 0.14) { p.y = 0.14; p.vy = Math.abs(p.vy); }
        if (p.y > 0.74) { p.y = 0.74; p.vy = -Math.abs(p.vy); }
      });

      emSimState.cbTargets.forEach(function(t) {
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        if (t.x < 0.10) { t.x = 0.10; t.vx = Math.abs(t.vx); }
        if (t.x > 0.90) { t.x = 0.90; t.vx = -Math.abs(t.vx); }
        if (t.y < 0.16) { t.y = 0.16; t.vy = Math.abs(t.vy); }
        if (t.y > 0.72) { t.y = 0.72; t.vy = -Math.abs(t.vy); }

        if (!t.labeled) {
          for (let j = 0; j < nActiveProbes; j++) {
            const pr = emSimState.cbProbes[j];
            if (Math.hypot(t.x - pr.x, t.y - pr.y) < capR) {
              t.labeled = true;
              t.glow = 1.0;
              break;
            }
          }
        } else {
          t.glow = Math.max(0.55, t.glow - dt * 0.25);
        }
      });

      const toxic = clickType === "cuaac" && env === "livecell" && !useThpta;
      if (toxic) {
        emSimState.cbHealth = Math.max(22, emSimState.cbHealth - dt * 11.0);
        emSimState.cbRos.forEach(function(r) {
          r.x += r.vx * dt;
          r.y += r.vy * dt;
          if (r.x < 0.08 || r.x > 0.92) r.vx *= -1;
          if (r.y < 0.14 || r.y > 0.86) r.vy *= -1;
          r.life = (r.life + dt * 1.4) % 1;
        });
      } else {
        const targetHp = (clickType === "cuaac" && env === "livecell" && useThpta) ? 92 : 100;
        emSimState.cbHealth += (targetHp - emSimState.cbHealth) * Math.min(1, dt * 2.5);
      }

      const labeledCnt = emSimState.cbTargets.filter(function(t) { return t.labeled; }).length;
      const pct = (labeledCnt / emSimState.cbTargets.length) * 100;
      const lastPt = emSimState.cbClickHistory[emSimState.cbClickHistory.length - 1];
      if (!lastPt || emSimState.t - lastPt.t >= 0.15) {
        emSimState.cbClickHistory.push({ t: emSimState.t, pct: pct });
        if (emSimState.cbClickHistory.length > 65) emSimState.cbClickHistory.shift();
      }
      return;
    }

    const dose = Math.max(5, Math.min(100, parseFloat(document.getElementById("emCbDoseNum")?.value) || 30));
    const linker = document.getElementById("emCbLinker")?.value || "opt";
    const eq = computeProtacEquilibrium(dose, linker);
    const nTernary = Math.round(eq.theta * emSimState.cbPairs.length);
    const targetPoi = 100 * (1 - 0.88 * eq.theta);
    emSimState.cbPoiPct += (targetPoi - emSimState.cbPoiPct) * Math.min(1, dt * 1.8);

    emSimState.cbPairs.forEach(function(pr, idx) {
      if (idx < nTernary) {
        pr.ubProgress += dt * (0.28 + 0.25 * eq.theta);
        if (pr.ubProgress >= 1.0) {
          pr.ubProgress = 0;
          pr.x = 0.14 + ((idx * 0.08) % 0.28);
          pr.y = 0.20 + ((idx * 0.19) % 0.56);
        }
      } else {
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        if (pr.x < 0.10) { pr.x = 0.10; pr.vx = Math.abs(pr.vx); }
        if (pr.x > 0.56) { pr.x = 0.56; pr.vx = -Math.abs(pr.vx); }
        if (pr.y < 0.18) { pr.y = 0.18; pr.vy = Math.abs(pr.vy); }
        if (pr.y > 0.80) { pr.y = 0.80; pr.vy = -Math.abs(pr.vy); }
      }
    });

    emSimState.cbShreds.forEach(function(sh) {
      if (nTernary > 0) {
        sh.life += dt * 0.85;
        if (sh.life >= 1) sh.life = 0;
      }
    });
  }

  const CC_LJ_PARAMS = {
    O:  { sig: 3.15, eps: 0.64 },
    N:  { sig: 3.25, eps: 0.71 },
    C:  { sig: 3.40, eps: 0.45 },
    H:  { sig: 0.55, eps: 0.12 },
    Hn: { sig: 2.30, eps: 0.12 },
    Na: { sig: 2.15, eps: 0.38 },
    Cl: { sig: 3.60, eps: 1.10 },
    Br: { sig: 3.85, eps: 1.35 }
  };

  function pairKey(i, j) {
    return i < j ? (i + ":" + j) : (j + ":" + i);
  }

  function buildCompTopologySets() {
    const n = emSimState.ccAtoms.length;
    const adj = Array.from({ length: n }, function() { return []; });
    emSimState.ccBonds.forEach(function(b) {
      adj[b.a].push(b.b);
      adj[b.b].push(b.a);
    });
    const excl = new Set();
    const oneFour = new Set();
    for (let i = 0; i < n; i++) {
      adj[i].forEach(function(j) {
        excl.add(pairKey(i, j));
        adj[j].forEach(function(k) {
          if (k !== i) {
            excl.add(pairKey(i, k));
            adj[k].forEach(function(l) {
              if (l !== j && l !== i) oneFour.add(pairKey(i, l));
            });
          }
        });
      });
    }
    excl.forEach(function(k) { oneFour.delete(k); });
    emSimState.ccExcl = excl;
    emSimState.ccOneFour = oneFour;
  }

  function computeDihedralDeg(a1, a2, a3, a4) {
    const b1x = a2.x - a1.x, b1y = a2.y - a1.y, b1z = a2.z - a1.z;
    const b2x = a3.x - a2.x, b2y = a3.y - a2.y, b2z = a3.z - a2.z;
    const b3x = a4.x - a3.x, b3y = a4.y - a3.y, b3z = a4.z - a3.z;
    const mx = b1y * b2z - b1z * b2y, my = b1z * b2x - b1x * b2z, mz = b1x * b2y - b1y * b2x;
    const nx = b2y * b3z - b2z * b3y, ny = b2z * b3x - b2x * b3z, nz = b2x * b3y - b2y * b3x;
    const mLen = Math.hypot(mx, my, mz), nLen = Math.hypot(nx, ny, nz), b2Len = Math.hypot(b2x, b2y, b2z);
    if (mLen < 1e-5 || nLen < 1e-5 || b2Len < 1e-5) return 0;
    const cosPhi = Math.max(-1, Math.min(1, (mx * nx + my * ny + mz * nz) / (mLen * nLen)));
    const cx = my * nz - mz * ny, cy = mz * nx - mx * nz, cz = mx * ny - my * nx;
    const sinPhi = (b2x * cx + b2y * cy + b2z * cz) / (b2Len * mLen * nLen);
    return (Math.atan2(sinPhi, cosPhi) * 180) / Math.PI;
  }

  function addTetraHsToAtom(cIdx, backIdx, rCH, phaseOff, count) {
    const c = emSimState.ccAtoms[cIdx], bk = emSimState.ccAtoms[backIdx];
    const ux = c.x - bk.x, uy = c.y - bk.y, uz = c.z - bk.z;
    const uLen = Math.hypot(ux, uy, uz) || 1;
    const ax = ux / uLen, ay = uy / uLen, az = uz / uLen;
    let rx = Math.abs(ax) < 0.8 ? 1 : 0, ry = Math.abs(ax) < 0.8 ? 0 : 1, rz = 0;
    const dot = rx * ax + ry * ay + rz * az;
    rx -= dot * ax; ry -= dot * ay; rz -= dot * az;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    const v1x = rx / rLen, v1y = ry / rLen, v1z = rz / rLen;
    const v2x = ay * v1z - az * v1y, v2y = az * v1x - ax * v1z, v2z = ax * v1y - ay * v1x;
    const out = [];
    for (let k = 0; k < count; k++) {
      const th = phaseOff + (k * 2 * Math.PI) / 3;
      const dx = 0.3333 * ax + 0.9428 * (Math.cos(th) * v1x + Math.sin(th) * v2x);
      const dy = 0.3333 * ay + 0.9428 * (Math.cos(th) * v1y + Math.sin(th) * v2y);
      const dz = 0.3333 * az + 0.9428 * (Math.cos(th) * v1z + Math.sin(th) * v2z);
      const hIdx = emSimState.ccAtoms.length;
      emSimState.ccAtoms.push({
        el: "H", lj: "Hn", m: 1.008, mol: c.mol, q: 0.05,
        x: c.x + rCH * dx, y: c.y + rCH * dy, z: c.z + rCH * dz,
        vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0
      });
      emSimState.ccBonds.push({ a: cIdx, b: hIdx, r0: rCH, k: 2850 });
      out.push(hIdx);
    }
    return out;
  }

  function addAllAnglesFromBonds(sp2Set, kAng) {
    const atoms = emSimState.ccAtoms;
    const bondLenMap = {};
    const adj = Array.from({ length: atoms.length }, function() { return []; });
    emSimState.ccBonds.forEach(function(b) {
      adj[b.a].push(b.b); adj[b.b].push(b.a);
      bondLenMap[pairKey(b.a, b.b)] = b.r0;
    });
    for (let j = 0; j < atoms.length; j++) {
      const deg = sp2Set.has(j) ? 120 : 109.5;
      const cosT = Math.cos((deg * Math.PI) / 180);
      const nbrs = adj[j];
      for (let a = 0; a < nbrs.length; a++) {
        for (let b = a + 1; b < nbrs.length; b++) {
          const i = nbrs[a], k = nbrs[b];
          const r1 = bondLenMap[pairKey(i, j)], r2 = bondLenMap[pairKey(j, k)];
          const r13 = Math.sqrt(r1 * r1 + r2 * r2 - 2 * r1 * r2 * cosT);
          emSimState.ccAngles.push({ a: i, b: k, r0: r13, k: kAng || 400 });
        }
      }
    }
  }

  function seedCompVelocities(targetT) {
    const atoms = emSimState.ccAtoms;
    const RkJ = 8.3144626e-3;
    let px = 0, py = 0, pz = 0, totM = 0;
    atoms.forEach(function(a, i) {
      const sigV = Math.sqrt((RkJ * targetT) / a.m) * 0.01;
      const th = (i * 2.39996 + 0.7) % (Math.PI * 2);
      const ph = ((i * 1.17) % Math.PI) - Math.PI / 2;
      a.vx = sigV * Math.cos(ph) * Math.cos(th);
      a.vy = sigV * Math.sin(ph);
      a.vz = sigV * Math.cos(ph) * Math.sin(th);
      px += a.m * a.vx; py += a.m * a.vy; pz += a.m * a.vz; totM += a.m;
    });
    if (totM > 0) {
      atoms.forEach(function(a) {
        a.vx -= px / totM; a.vy -= py / totM; a.vz -= pz / totM;
      });
    }
  }

  function initEmCompChem(forceStrain) {
    const sys = document.getElementById("emCompSys")?.value || "water_cluster";
    const mode = document.getElementById("emCompMode")?.value || "opt";
    const strained = typeof forceStrain === "boolean" ? forceStrain : (mode === "opt");
    const targetT = Math.max(50, Math.min(600, parseFloat(document.getElementById("emCompTempNum")?.value) || 300));

    emSimState.ccAtoms = [];
    emSimState.ccBonds = [];
    emSimState.ccAngles = [];
    emSimState.ccTorsions = [];
    emSimState.ccHistory = [];
    emSimState.ccDragIdx = -1;
    emSimState.ccUnstable = false;
    emSimState.ccMeasSel = [];
    emSimState.ccTrajFrames = [];
    emSimState.ccReplayIdx = -1;
    emSimState.ccLastSnapT = -1;

    if (sys === "water_cluster") {
      const centers = strained
        ? [[-1.35, -1.25, -0.55], [1.25, -1.15, 0.65], [-1.15, 1.25, 0.70], [1.30, 1.20, -0.60]]
        : [[-2.00, -1.65, -0.80], [2.00, -1.65, 0.80], [-1.85, 1.75, 0.85], [1.95, 1.65, -0.85]];
      const rOH = 0.96;
      const rHH = 2 * rOH * Math.sin((104.5 * Math.PI) / 360);

      centers.forEach(function(c, mIdx) {
        const base = emSimState.ccAtoms.length;
        const rot = mIdx * 1.15 + (strained ? 0.50 : 0);
        const tilt = (mIdx % 2 === 0 ? 0.45 : -0.45);
        const h1Ang = rot + (strained ? 0.35 : 0.91);
        const h2Ang = rot - (strained ? 0.35 : 0.91);
        const l1 = strained ? rOH * (mIdx % 2 === 0 ? 1.28 : 0.78) : rOH;
        const l2 = strained ? rOH * (mIdx % 2 === 0 ? 0.80 : 1.25) : rOH;

        emSimState.ccAtoms.push({ el: "O", m: 15.999, mol: mIdx, q: -0.82, x: c[0], y: c[1], z: c[2], vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
        emSimState.ccAtoms.push({ el: "H", m: 1.008, mol: mIdx, q: 0.41, x: c[0] + l1 * Math.cos(h1Ang), y: c[1] + l1 * Math.sin(h1Ang) * Math.cos(tilt), z: c[2] + l1 * Math.sin(h1Ang) * Math.sin(tilt), vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
        emSimState.ccAtoms.push({ el: "H", m: 1.008, mol: mIdx, q: 0.41, x: c[0] + l2 * Math.cos(h2Ang), y: c[1] + l2 * Math.sin(h2Ang) * Math.cos(-tilt), z: c[2] + l2 * Math.sin(h2Ang) * Math.sin(-tilt), vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });

        emSimState.ccBonds.push({ a: base, b: base + 1, r0: rOH, k: 4630 });
        emSimState.ccBonds.push({ a: base, b: base + 2, r0: rOH, k: 4630 });
        emSimState.ccAngles.push({ a: base + 1, b: base + 2, r0: rHH, k: 420 });
      });
    } else if (sys === "salt_bridge") {
      const rCN = 1.47, rNH = 1.02, rCC = 1.51, rCO = 1.26;
      const cx1 = strained ? -2.90 : -1.95, cy1 = strained ? -0.60 : 0.0, cz1 = strained ? -0.70 : -0.25;
      const cx2 = strained ? 2.95 : 2.15, cy2 = strained ? 0.55 : 0.0, cz2 = strained ? 0.70 : 0.25;

      emSimState.ccAtoms.push({ el: "C", m: 15.035, mol: 0, q: 0.22, x: cx1 - 1.40, y: cy1 + 0.35, z: cz1, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
      emSimState.ccAtoms.push({ el: "N", m: 14.007, mol: 0, q: -0.30, x: cx1, y: cy1, z: cz1, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
      const nhOffsets = [[0.50, -0.82, 0.32], [0.50, 0.78, 0.40], [0.42, 0.06, -0.92]];
      nhOffsets.forEach(function(off) {
        const sc = strained ? 1.18 : 1.0;
        emSimState.ccAtoms.push({ el: "H", m: 1.008, mol: 0, q: 0.36, x: cx1 + off[0] * sc, y: cy1 + off[1] * sc, z: cz1 + off[2] * sc, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
      });

      emSimState.ccBonds.push({ a: 0, b: 1, r0: rCN, k: 2600 });
      emSimState.ccBonds.push({ a: 1, b: 2, r0: rNH, k: 3600 });
      emSimState.ccBonds.push({ a: 1, b: 3, r0: rNH, k: 3600 });
      emSimState.ccBonds.push({ a: 1, b: 4, r0: rNH, k: 3600 });
      emSimState.ccAngles.push({ a: 0, b: 2, r0: 2.05, k: 360 });
      emSimState.ccAngles.push({ a: 0, b: 3, r0: 2.05, k: 360 });
      emSimState.ccAngles.push({ a: 0, b: 4, r0: 2.05, k: 360 });
      emSimState.ccAngles.push({ a: 2, b: 3, r0: 1.66, k: 340 });
      emSimState.ccAngles.push({ a: 2, b: 4, r0: 1.66, k: 340 });
      emSimState.ccAngles.push({ a: 3, b: 4, r0: 1.66, k: 340 });

      emSimState.ccAtoms.push({ el: "C", m: 15.035, mol: 1, q: -0.10, x: cx2 + 1.45, y: cy2 - 0.25, z: cz2, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
      emSimState.ccAtoms.push({ el: "C", m: 12.011, mol: 1, q: 0.62, x: cx2, y: cy2, z: cz2, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
      emSimState.ccAtoms.push({ el: "O", m: 15.999, mol: 1, q: -0.76, x: cx2 - 0.72, y: cy2 - 1.02, z: cz2 + 0.18, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
      emSimState.ccAtoms.push({ el: "O", m: 15.999, mol: 1, q: -0.76, x: cx2 - 0.72, y: cy2 + 1.02, z: cz2 - 0.18, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });

      emSimState.ccBonds.push({ a: 5, b: 6, r0: rCC, k: 2600 });
      emSimState.ccBonds.push({ a: 6, b: 7, r0: rCO, k: 3800 });
      emSimState.ccBonds.push({ a: 6, b: 8, r0: rCO, k: 3800 });
      emSimState.ccAngles.push({ a: 5, b: 7, r0: 2.38, k: 420 });
      emSimState.ccAngles.push({ a: 5, b: 8, r0: 2.38, k: 420 });
      emSimState.ccAngles.push({ a: 7, b: 8, r0: 2.22, k: 480 });
    } else if (sys === "butane") {
      const rCC = 1.53, rCH = 1.09;
      const phi0 = (strained ? 16 : 64) * (Math.PI / 180);
      const angRad = (69 * Math.PI) / 180;
      const c1x = -0.765 - rCC * Math.cos(angRad), c1y = rCC * Math.sin(angRad);
      const c4x = 0.765 + rCC * Math.cos(angRad), c4y = rCC * Math.sin(angRad) * Math.cos(phi0), c4z = rCC * Math.sin(angRad) * Math.sin(phi0);

      emSimState.ccAtoms.push({ el: "C", m: 12.011, mol: 0, q: -0.15, x: c1x, y: c1y, z: 0, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
      emSimState.ccAtoms.push({ el: "C", m: 12.011, mol: 0, q: -0.10, x: -0.765, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
      emSimState.ccAtoms.push({ el: "C", m: 12.011, mol: 0, q: -0.10, x: 0.765, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
      emSimState.ccAtoms.push({ el: "C", m: 12.011, mol: 0, q: -0.15, x: c4x, y: c4y, z: c4z, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });

      emSimState.ccBonds.push({ a: 0, b: 1, r0: rCC, k: 2600 });
      emSimState.ccBonds.push({ a: 1, b: 2, r0: rCC, k: 2600 });
      emSimState.ccBonds.push({ a: 2, b: 3, r0: rCC, k: 2600 });

      const h1 = addTetraHsToAtom(0, 1, rCH, Math.PI, 3);
      const h2 = addTetraHsToAtom(1, 0, rCH, 2.09, 2);
      const h3 = addTetraHsToAtom(2, 3, rCH, 2.09 + phi0, 2);
      const h4 = addTetraHsToAtom(3, 2, rCH, Math.PI + phi0, 3);
      addAllAnglesFromBonds(new Set(), 380);

      // C1-C2-C3-C4 torsional profile (anti min, gauche +3.4 kJ/mol, eclipsed ~15 kJ/mol)
      emSimState.ccTorsions.push({ i: 0, j: 1, k: 2, l: 3, n: 1, v: 2.8, g: 0 });
      emSimState.ccTorsions.push({ i: 0, j: 1, k: 2, l: 3, n: 2, v: -1.2, g: 0 });
      emSimState.ccTorsions.push({ i: 0, j: 1, k: 2, l: 3, n: 3, v: 13.5, g: 0 });
      h1.forEach(function(hi) { emSimState.ccTorsions.push({ i: hi, j: 0, k: 1, l: 2, n: 3, v: 1.4, g: 0 }); });
      h4.forEach(function(hi) { emSimState.ccTorsions.push({ i: 1, j: 2, k: 3, l: hi, n: 3, v: 1.4, g: 0 }); });
      h2.forEach(function(hi) {
        h3.forEach(function(hj) { emSimState.ccTorsions.push({ i: hi, j: 1, k: 2, l: hj, n: 3, v: 1.2, g: 0 }); });
      });
    } else if (sys === "nacl") {
      const sep = strained ? 3.85 : 2.55;
      emSimState.ccAtoms.push({ el: "Na", m: 22.99, mol: 0, q: 1.0, x: -sep * 0.5, y: 0.12, z: -0.15, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
      emSimState.ccAtoms.push({ el: "Cl", m: 35.45, mol: 1, q: -1.0, x: sep * 0.5, y: -0.12, z: 0.15, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0 });
    } else if (sys === "ala_dipeptide") {
      const pShift = strained ? 0.35 : 0;
      const coords = [
        ["C", 15.035, -0.05, -3.75, 0.45, 0.25],
        ["C", 12.011,  0.60, -2.35, -0.05, 0.10],
        ["O", 15.999, -0.55, -2.15, -1.25 + pShift, 0.25],
        ["N", 14.007, -0.42, -1.30, 0.78, -0.15],
        ["H",  1.008,  0.32, -1.48, 1.77, -0.25],
        ["C", 13.019,  0.10,  0.05, 0.25, -0.25],
        ["C", 15.035,  0.00,  0.35, -0.60 - pShift, -1.48],
        ["C", 12.011,  0.60,  1.10, 1.35, 0.05],
        ["O", 15.999, -0.55,  0.85, 2.52, -0.15],
        ["N", 14.007, -0.42,  2.28, 0.95, 0.52],
        ["H",  1.008,  0.32,  2.45, -0.02, 0.72],
        ["C", 15.035,  0.05,  3.35, 1.90 + pShift, 0.80]
      ];
      coords.forEach(function(c) {
        emSimState.ccAtoms.push({
          el: c[0], m: c[1], mol: 0, q: c[2], x: c[3], y: c[4], z: c[5],
          vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0
        });
      });
      [
        [0, 1, 1.51, 2600], [1, 2, 1.23, 3800], [1, 3, 1.34, 3400], [3, 4, 1.01, 3600],
        [3, 5, 1.46, 2700], [5, 6, 1.53, 2600], [5, 7, 1.52, 2600], [7, 8, 1.23, 3800],
        [7, 9, 1.34, 3400], [9, 10, 1.01, 3600], [9, 11, 1.46, 2700]
      ].forEach(function(b) {
        emSimState.ccBonds.push({ a: b[0], b: b[1], r0: b[2], k: b[3] });
      });
      addAllAnglesFromBonds(new Set([1, 3, 7, 9]), 430);

      // Keep trans peptide planes (ω = 180°), flexible Ramachandran (φ = 1-3-5-7, ψ = 3-5-7-9)
      [[0, 1, 3, 5], [2, 1, 3, 4], [5, 7, 9, 11], [8, 7, 9, 10]].forEach(function(t) {
        emSimState.ccTorsions.push({ i: t[0], j: t[1], k: t[2], l: t[3], n: 2, v: 34.0, g: Math.PI });
      });
      [[1, 3, 5, 7], [3, 5, 7, 9]].forEach(function(t) {
        emSimState.ccTorsions.push({ i: t[0], j: t[1], k: t[2], l: t[3], n: 1, v: 2.2, g: 0 });
        emSimState.ccTorsions.push({ i: t[0], j: t[1], k: t[2], l: t[3], n: 3, v: 2.8, g: 0 });
      });
    } else {
      // 3D 1-Bromo-4-chlorobutane
      const pts = strained
        ? [[-1.05, -1.65, -0.85], [-1.85, 0.05, -0.25], [-0.85, 1.35, 0.35], [0.75, 1.30, 0.45], [1.75, -0.05, -0.20], [1.10, -1.60, 0.65]]
        : [[-3.85, 0.65, -0.45], [-2.15, -0.30, 0.10], [-0.75, 0.35, -0.20], [0.75, -0.35, 0.20], [2.15, 0.30, -0.10], [3.75, -0.60, 0.45]];
      const elems = ["Br", "C", "C", "C", "C", "Cl"];
      const masses = [79.904, 14.027, 14.027, 14.027, 14.027, 35.45];
      const charges = [-0.28, 0.28, 0.0, 0.0, 0.26, -0.26];
      pts.forEach(function(p, idx) {
        emSimState.ccAtoms.push({
          el: elems[idx], m: masses[idx], mol: 0, q: charges[idx],
          x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 0
        });
      });
      const rBonds = [1.94, 1.54, 1.54, 1.54, 1.78];
      for (let i = 0; i < 5; i++) emSimState.ccBonds.push({ a: i, b: i + 1, r0: rBonds[i], k: 2400 });
      const rAngs = [2.85, 2.54, 2.54, 2.74];
      for (let i = 0; i < 4; i++) emSimState.ccAngles.push({ a: i, b: i + 2, r0: rAngs[i], k: 380 });
      [[0, 1, 2, 3], [1, 2, 3, 4], [2, 3, 4, 5]].forEach(function(t) {
        emSimState.ccTorsions.push({ i: t[0], j: t[1], k: t[2], l: t[3], n: 3, v: 11.5, g: 0 });
        emSimState.ccTorsions.push({ i: t[0], j: t[1], k: t[2], l: t[3], n: 1, v: 2.2, g: 0 });
      });
    }

    buildCompTopologySets();
    if (mode === "md") seedCompVelocities(targetT);
    stepEmCompChem(0);
  }

  function computeCompForces() {
    const atoms = emSimState.ccAtoms;
    const bonds = emSimState.ccBonds;
    const angles = emSimState.ccAngles;
    const torsions = emSimState.ccTorsions || [];
    const excl = emSimState.ccExcl || new Set();
    const oneFour = emSimState.ccOneFour || new Set();
    const mode = document.getElementById("emCompMode")?.value || "opt";
    const epsR = Math.max(1.0, parseFloat(document.getElementById("emCompEpsNum")?.value) || 1.0);
    const kCoul = 1389.354 / epsR;

    let eBond = 0, eAngle = 0, eTorsion = 0, eVdw = 0, eElec = 0, hBonds = 0, clashes = 0;
    atoms.forEach(function(a) { a.fx = 0; a.fy = 0; a.fz = 0; });

    bonds.forEach(function(b) {
      const a1 = atoms[b.a], a2 = atoms[b.b];
      const dx = a2.x - a1.x, dy = a2.y - a1.y, dz = a2.z - a1.z;
      const d = Math.hypot(dx, dy, dz) || 1e-4;
      const diff = d - b.r0;
      eBond += 0.5 * b.k * diff * diff;
      const f = (b.k * diff) / d;
      a1.fx += dx * f; a1.fy += dy * f; a1.fz += dz * f;
      a2.fx -= dx * f; a2.fy -= dy * f; a2.fz -= dz * f;
    });

    angles.forEach(function(ang) {
      const a1 = atoms[ang.a], a2 = atoms[ang.b];
      const dx = a2.x - a1.x, dy = a2.y - a1.y, dz = a2.z - a1.z;
      const d = Math.hypot(dx, dy, dz) || 1e-4;
      const diff = d - ang.r0;
      eAngle += 0.5 * ang.k * diff * diff;
      const f = (ang.k * diff) / d;
      a1.fx += dx * f; a1.fy += dy * f; a1.fz += dz * f;
      a2.fx -= dx * f; a2.fy -= dy * f; a2.fz -= dz * f;
    });

    torsions.forEach(function(tor) {
      const ai = atoms[tor.i], aj = atoms[tor.j], ak = atoms[tor.k], al = atoms[tor.l];
      const b1x = aj.x - ai.x, b1y = aj.y - ai.y, b1z = aj.z - ai.z;
      const b2x = ak.x - aj.x, b2y = ak.y - aj.y, b2z = ak.z - aj.z;
      const b3x = al.x - ak.x, b3y = al.y - ak.y, b3z = al.z - ak.z;

      const mx = b1y * b2z - b1z * b2y, my = b1z * b2x - b1x * b2z, mz = b1x * b2y - b1y * b2x;
      const nx = b2y * b3z - b2z * b3y, ny = b2z * b3x - b2x * b3z, nz = b2x * b3y - b2y * b3x;
      const m2 = mx * mx + my * my + mz * mz;
      const n2 = nx * nx + ny * ny + nz * nz;
      const b2 = Math.hypot(b2x, b2y, b2z);
      if (m2 < 1e-6 || n2 < 1e-6 || b2 < 1e-5) return;

      const mLen = Math.sqrt(m2), nLen = Math.sqrt(n2);
      const cosPhi = Math.max(-1, Math.min(1, (mx * nx + my * ny + mz * nz) / (mLen * nLen)));
      const cx = my * nz - mz * ny, cy = mz * nx - mx * nz, cz = mx * ny - my * nx;
      const sinPhi = (b2x * cx + b2y * cy + b2z * cz) / (b2 * mLen * nLen);
      const phi = Math.atan2(sinPhi, cosPhi);

      eTorsion += 0.5 * tor.v * (1 + Math.cos(tor.n * phi - tor.g));
      const dVdPhi = -0.5 * tor.v * tor.n * Math.sin(tor.n * phi - tor.g);

      // Exact zero-force, zero-torque torsional gradients
      const gix = -(b2 / m2) * mx, giy = -(b2 / m2) * my, giz = -(b2 / m2) * mz;
      const glx = (b2 / n2) * nx, gly = (b2 / n2) * ny, glz = (b2 / n2) * nz;
      const b2Sq = b2 * b2;
      const p = (b1x * b2x + b1y * b2y + b1z * b2z) / b2Sq;
      const q = (b3x * b2x + b3y * b2y + b3z * b2z) / b2Sq;

      const gjx = (-p - 1) * gix + q * glx, gjy = (-p - 1) * giy + q * gly, gjz = (-p - 1) * giz + q * glz;
      const gkx = p * gix - (q + 1) * glx, gky = p * giy - (q + 1) * gly, gkz = p * giz - (q + 1) * glz;

      ai.fx -= dVdPhi * gix; ai.fy -= dVdPhi * giy; ai.fz -= dVdPhi * giz;
      aj.fx -= dVdPhi * gjx; aj.fy -= dVdPhi * gjy; aj.fz -= dVdPhi * gjz;
      ak.fx -= dVdPhi * gkx; ak.fy -= dVdPhi * gky; ak.fz -= dVdPhi * gkz;
      al.fx -= dVdPhi * glx; al.fy -= dVdPhi * gly; al.fz -= dVdPhi * glz;
    });

    for (let i = 0; i < atoms.length; i++) {
      for (let j = i + 1; j < atoms.length; j++) {
        const key = i + ":" + j;
        if (excl.has(key)) continue;

        const a1 = atoms[i], a2 = atoms[j];
        const scale14 = oneFour.has(key) ? 0.5 : 1.0;
        const dx = a2.x - a1.x, dy = a2.y - a1.y, dz = a2.z - a1.z;
        const d = Math.hypot(dx, dy, dz) || 1e-4;
        const p1 = CC_LJ_PARAMS[a1.lj || a1.el] || CC_LJ_PARAMS.C;
        const p2 = CC_LJ_PARAMS[a2.lj || a2.el] || CC_LJ_PARAMS.C;
        const sigma = 0.5 * (p1.sig + p2.sig);
        const epsLj = Math.sqrt(p1.eps * p2.eps) * scale14;

        if (!oneFour.has(key) && d < sigma * 0.94) clashes++;

        const dCap = mode === "opt" ? Math.max(d, 0.78 * sigma) : Math.max(d, 0.52 * sigma);
        const u = sigma / dCap;
        const u6 = Math.pow(u, 6);
        const u12 = u6 * u6;
        eVdw += 4 * epsLj * (u12 - u6);
        const fLj = (24 * epsLj / dCap) * (2 * u12 - u6);
        const fxLj = (dx / d) * fLj, fyLj = (dy / d) * fLj, fzLj = (dz / d) * fLj;
        a1.fx -= fxLj; a1.fy -= fyLj; a1.fz -= fzLj;
        a2.fx += fxLj; a2.fy += fyLj; a2.fz += fzLj;

        const qq = a1.q * a2.q;
        if (Math.abs(qq) > 1e-4) {
          const dEl = Math.max(d, 1.35);
          const kElEff = kCoul * scale14;
          eElec += kElEff * (qq / dEl);
          const fEl = kElEff * (qq / (dEl * dEl));
          const fxEl = (dx / d) * fEl, fyEl = (dy / d) * fEl, fzEl = (dz / d) * fEl;
          a1.fx -= fxEl; a1.fy -= fyEl; a1.fz -= fzEl;
          a2.fx += fxEl; a2.fy += fyEl; a2.fz += fzEl;

          if (!oneFour.has(key) && qq < -0.15 && (a1.el === "H" || a2.el === "H") && d < 2.65) hBonds++;
        }
      }
    }

    atoms.forEach(function(a) {
      const r = Math.hypot(a.x, a.y, a.z);
      if (r > 4.9) {
        const excess = r - 4.9;
        const kWall = 180;
        eVdw += 0.5 * kWall * excess * excess;
        const fw = (kWall * excess) / r;
        a.fx -= a.x * fw; a.fy -= a.y * fw; a.fz -= a.z * fw;
      }
    });

    return {
      eBonded: eBond + eAngle + eTorsion,
      eTorsion: eTorsion,
      eVdw: eVdw,
      eElec: eElec,
      ePot: eBond + eAngle + eTorsion + eVdw + eElec,
      hBonds: hBonds,
      clashes: clashes
    };
  }

  function stepEmCompChem(dt) {
    if (!emSimState.ccAtoms.length) initEmCompChem();
    if (emSimState.ccUnstable && dt > 0) return;

    const atoms = emSimState.ccAtoms;
    const mode = document.getElementById("emCompMode")?.value || "opt";
    const ens = document.getElementById("emCompEns")?.value || "nvt";
    const targetT = Math.max(50, Math.min(600, parseFloat(document.getElementById("emCompTempNum")?.value) || 300));
    const dtFs = Math.max(0.5, Math.min(5.0, parseFloat(document.getElementById("emCompDtNum")?.value) || 1.0));
    const dragIdx = emSimState.ccDragIdx;
    const ACC_CONV = 1e-4; // (kJ/(mol·Å))/u -> Å/fs²
    const RkJ = 8.3144626e-3;

    let metrics = computeCompForces();

    if (dt > 0) {
      if (mode === "opt") {
        const substeps = 3;
        const dtOpt = 0.45;
        for (let s = 0; s < substeps; s++) {
          let pDot = 0, fSq = 0, vSq = 0;
          atoms.forEach(function(a, idx) {
            if (idx === dragIdx) { a.vx = 0; a.vy = 0; a.vz = 0; return; }
            pDot += a.fx * a.vx + a.fy * a.vy + a.fz * a.vz;
            fSq += a.fx * a.fx + a.fy * a.fy + a.fz * a.fz;
            vSq += a.vx * a.vx + a.vy * a.vy + a.vz * a.vz;
          });
          if (pDot <= 0) {
            atoms.forEach(function(a) { a.vx = 0; a.vy = 0; a.vz = 0; });
          } else if (fSq > 1e-8) {
            const mix = 0.16;
            const sc = Math.sqrt(vSq / fSq);
            atoms.forEach(function(a, idx) {
              if (idx === dragIdx) return;
              a.vx = (1 - mix) * a.vx + mix * sc * a.fx;
              a.vy = (1 - mix) * a.vy + mix * sc * a.fy;
              a.vz = (1 - mix) * a.vz + mix * sc * a.fz;
            });
          }
          atoms.forEach(function(a, idx) {
            if (idx === dragIdx) return;
            const kAcc = (ACC_CONV / a.m) * dtOpt;
            a.vx = (a.vx + a.fx * kAcc) * 0.86;
            a.vy = (a.vy + a.fy * kAcc) * 0.86;
            a.vz = (a.vz + a.fz * kAcc) * 0.86;
            const stepLen = Math.hypot(a.vx * dtOpt, a.vy * dtOpt, a.vz * dtOpt);
            const cap = stepLen > 0.12 ? 0.12 / stepLen : 1.0;
            a.x = Math.max(-5.2, Math.min(5.2, a.x + a.vx * dtOpt * cap));
            a.y = Math.max(-5.2, Math.min(5.2, a.y + a.vy * dtOpt * cap));
            a.z = Math.max(-5.2, Math.min(5.2, a.z + a.vz * dtOpt * cap));
          });
          metrics = computeCompForces();
        }
      } else {
        // Two-pass Velocity-Verlet MD in real fs
        const substeps = 2;
        for (let s = 0; s < substeps; s++) {
          atoms.forEach(function(a, idx) {
            if (idx === dragIdx) { a.vx = 0; a.vy = 0; a.vz = 0; return; }
            const invM = ACC_CONV / a.m;
            const ax = a.fx * invM, ay = a.fy * invM, az = a.fz * invM;
            a.x += a.vx * dtFs + 0.5 * ax * dtFs * dtFs;
            a.y += a.vy * dtFs + 0.5 * ay * dtFs * dtFs;
            a.z += a.vz * dtFs + 0.5 * az * dtFs * dtFs;
            a.vx += 0.5 * ax * dtFs;
            a.vy += 0.5 * ay * dtFs;
            a.vz += 0.5 * az * dtFs;
          });

          metrics = computeCompForces();

          let kinSum = 0;
          atoms.forEach(function(a, idx) {
            if (idx === dragIdx) return;
            const invM = ACC_CONV / a.m;
            a.vx += 0.5 * a.fx * invM * dtFs;
            a.vy += 0.5 * a.fy * invM * dtFs;
            a.vz += 0.5 * a.fz * invM * dtFs;
            kinSum += 0.5 * a.m * (a.vx * a.vx + a.vy * a.vy + a.vz * a.vz) * 1e4;
          });

          const dof = Math.max(3, 3 * atoms.length);
          const instT = Math.max(1, (2 * kinSum) / (dof * RkJ));
          emSimState.ccTinst = instT;

          if (!Number.isFinite(kinSum) || !Number.isFinite(metrics.ePot) || kinSum > 18000 || Math.abs(metrics.ePot) > 40000) {
            emSimState.ccUnstable = true;
            atoms.forEach(function(a) {
              a.x = Math.max(-5.2, Math.min(5.2, a.x || 0));
              a.y = Math.max(-5.2, Math.min(5.2, a.y || 0));
              a.z = Math.max(-5.2, Math.min(5.2, a.z || 0));
              a.vx = 0; a.vy = 0; a.vz = 0;
            });
            break;
          }

          if (ens === "nvt") {
            const lam = Math.sqrt(Math.max(0.5, 1 + (dtFs / 35) * (targetT / instT - 1)));
            atoms.forEach(function(a, idx) {
              if (idx !== dragIdx) { a.vx *= lam; a.vy *= lam; a.vz *= lam; }
            });
          }
        }
      }
    }

    let kinTot = 0, fSqSum = 0;
    atoms.forEach(function(a) {
      kinTot += 0.5 * a.m * (a.vx * a.vx + a.vy * a.vy + a.vz * a.vz) * 1e4;
      fSqSum += a.fx * a.fx + a.fy * a.fy + a.fz * a.fz;
    });

    emSimState.ccEbonded = metrics.eBonded;
    emSimState.ccEvdw = metrics.eVdw;
    emSimState.ccEelec = metrics.eElec;
    emSimState.ccEpot = metrics.ePot;
    emSimState.ccEkin = mode === "opt" ? 0 : kinTot;
    emSimState.ccEtorsion = metrics.eTorsion || 0;
    emSimState.ccEtot = emSimState.ccEpot + emSimState.ccEkin;
    emSimState.ccFrms = Math.sqrt(fSqSum / Math.max(1, atoms.length));
    emSimState.ccTinst = mode === "opt" ? 0 : Math.max(1, (2 * kinTot) / (Math.max(3, 3 * atoms.length) * RkJ));
    emSimState.ccHBonds = metrics.hBonds;
    emSimState.ccClashes = metrics.clashes;

    if (dt > 0 || !emSimState.ccHistory.length) {
      emSimState.ccHistory.push({
        ep: emSimState.ccEpot,
        ek: emSimState.ccEkin,
        et: emSimState.ccEtot,
        f: emSimState.ccFrms
      });
      if (emSimState.ccHistory.length > 110) emSimState.ccHistory.shift();
    }
      if (emSimState.ccReplayIdx < 0 && (dt === 0 || emSimState.t - emSimState.ccLastSnapT >= 0.08 || !emSimState.ccTrajFrames.length)) {
      emSimState.ccLastSnapT = emSimState.t;
      const coords = [];
      const vel = [];
      atoms.forEach(function(a) {
        coords.push(a.x, a.y, a.z);
        vel.push(a.vx, a.vy, a.vz);
      });
      emSimState.ccTrajFrames.push({
        coords: coords,
        vel: vel,
        ep: emSimState.ccEpot,
        ek: emSimState.ccEkin,
        et: emSimState.ccEtot,
        eb: emSimState.ccEbonded,
        ev: emSimState.ccEvdw,
        ee: emSimState.ccEelec,
        etor: emSimState.ccEtorsion || 0,
        f: emSimState.ccFrms,
        tInst: emSimState.ccTinst,
        hb: emSimState.ccHBonds,
        cl: emSimState.ccClashes
      });
      if (emSimState.ccTrajFrames.length > 120) emSimState.ccTrajFrames.shift();
    }
  }

  function loadCompReplayFrame(idx) {
    const frames = emSimState.ccTrajFrames || [];
    if (!frames.length) return;
    const clamped = Math.max(0, Math.min(frames.length - 1, idx));
    const fr = frames[clamped];
    emSimState.ccReplayIdx = clamped;
    emSimState.ccAtoms.forEach(function(a, i) {
      a.x = fr.coords[i * 3]; a.y = fr.coords[i * 3 + 1]; a.z = fr.coords[i * 3 + 2];
      a.vx = fr.vel[i * 3]; a.vy = fr.vel[i * 3 + 1]; a.vz = fr.vel[i * 3 + 2];
    });
    computeCompForces();
    emSimState.ccEpot = fr.ep;
    emSimState.ccEkin = fr.ek;
    emSimState.ccEtot = fr.et;
    emSimState.ccEbonded = fr.eb;
    emSimState.ccEvdw = fr.ev;
    emSimState.ccEelec = fr.ee;
    emSimState.ccEtorsion = fr.etor;
    emSimState.ccFrms = fr.f;
    emSimState.ccTinst = fr.tInst;
    emSimState.ccHBonds = fr.hb;
    emSimState.ccClashes = fr.cl;
  }
  
  function stepEmSimulation(dt) {
    emSimState.t += dt;
    emSimState.phase = (emSimState.phase + dt * 1.4) % (Math.PI * 2);
    if (vlabState.emSub === "nano") stepEmNano(dt);
    else if (vlabState.emSub === "greenchem") stepEmGreen(dt);
    else if (vlabState.emSub === "chembio") stepEmChemBio(dt);
    else if (vlabState.emSub === "compchem") stepEmCompChem(dt);
  }

  function startVLabLoop() {
    if (vlabState.rafId) return;
    vlabState.lastFrameMs = performance.now();
    function tick(now) {
      const labsActive = document.getElementById("view-labs")?.classList.contains("active");
      if (!labsActive || !isVLabAnimating() || document.hidden) {
        vlabState.rafId = null;
        return;
      }
      const dt = Math.min(0.04, Math.max(0, (now - vlabState.lastFrameMs) / 1000));
      vlabState.lastFrameMs = now;
      if (vlabState.active === "emerging") {
        stepEmSimulation(dt);
      } else {
        emSimState.t += dt;
        emSimState.phase = (emSimState.phase + dt * 1.4) % (Math.PI * 2);
        if (vlabState.active === "biomolecules" && typeof stepBioViz === "function") stepBioViz(dt);
        else if ((vlabState.active === "soil" || vlabState.active === "envchem") && typeof stepEnvSoilViz === "function") stepEnvSoilViz(dt);
        else if (vlabState.active === "chrom" && vlabState.chromSub === "affinity" && typeof stepAffViz === "function") stepAffViz(dt);
        else if (vlabState.active === "chrom" && vlabState.chromSub === "sec" && typeof stepSecViz === "function") stepSecViz(dt);
      }
      vlabState.isRafRender = true;
      renderActiveVLab();
      vlabState.isRafRender = false;
      vlabState.rafId = requestAnimationFrame(tick);
    }
    vlabState.rafId = requestAnimationFrame(tick);
  }
  
  function emWavelengthColor(nm) {
    const t = Math.max(0, Math.min(1, (nm - 440) / (650 - 440)));
    const hue = Math.round(252 * (1 - t));
    return "hsl(" + hue + ", 90%, 54%)";
  }

  const QD_MATERIALS = {
    CdSe:    { name: "CdSe",    egBulk: 1.74, me: 0.13, mh: 0.45, eps: 10.2 },
    CdS:     { name: "CdS",     egBulk: 2.42, me: 0.21, mh: 0.80, eps: 8.9 },
    InP:     { name: "InP",     egBulk: 1.35, me: 0.08, mh: 0.60, eps: 12.5 },
    CsPbBr3: { name: "CsPbBr₃", egBulk: 2.25, me: 0.15, mh: 0.14, eps: 22.0 }
  };

  const LSPR_METALS = {
    Au: { name: "AuNP", baseNm: 518, slope: 0.42, shiftMax: 122, col: "#f59e0b", stroke: "#92400e" },
    Ag: { name: "AgNP", baseNm: 400, slope: 0.48, shiftMax: 115, col: "#cbd5e1", stroke: "#475569" }
  };

  function drawRainbowBar(ctx, x, y, w, h, minNm, maxNm) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    [
      [380, "rgba(139,92,246,0.65)"],
      [450, "rgba(59,130,246,0.70)"],
      [500, "rgba(6,182,212,0.70)"],
      [540, "rgba(34,197,94,0.70)"],
      [580, "rgba(234,179,8,0.75)"],
      [620, "rgba(249,115,22,0.75)"],
      [700, "rgba(220,38,38,0.70)"]
    ].forEach(function(st) {
      const f = Math.max(0, Math.min(1, (st[0] - minNm) / (maxNm - minNm)));
      grad.addColorStop(f, st[1]);
    });
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }

  function renderEmNano(ctx, W, H, textColor, gridColor) {
    const mode = document.getElementById("emNanoMode")?.value || "qd";
    const isNarrow = W < 460;
    const now = performance.now();

    if (mode === "qd") {
      const matKey = document.getElementById("emNanoMat")?.value || "CdSe";
      const mat = QD_MATERIALS[matKey] || QD_MATERIALS.CdSe;
      const exciteNm = parseFloat(document.getElementById("emNanoExcite")?.value) || 365;
      const eExcite = 1239.84 / exciteNm;
      const radius = Math.max(1.5, Math.min(5.5, parseFloat(document.getElementById("emNanoRadiusNum")?.value) || 2.3));
      const shell = document.getElementById("emNanoShell")?.value || "zns";

      // Full Brus Equation: Eg(R) = E_bulk + 0.37603*(1/me + 1/mh)/R^2 - 2.5919/(eps*R)
      const kinTerm = (0.37603 * (1 / mat.me + 1 / mat.mh)) / (radius * radius);
      const coulTerm = 2.5919 / (mat.eps * radius);
      const eg = Math.max(mat.egBulk + 0.05, mat.egBulk + kinTerm - coulTerm);
      const lambdaEm = 1239.84 / eg;
      const isExcited = eExcite >= eg;
      const emCol = lambdaEm < 395 ? "hsl(265, 82%, 60%)" : (lambdaEm > 680 ? "hsl(0, 82%, 52%)" : emWavelengthColor(lambdaEm));
      const qy = isExcited ? (shell === "zns" ? 84 : 22) : 0;
      const trapNm = Math.min(735, lambdaEm + 125);

      if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const badge = !isExcited
          ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " No Absorption (E_hν &lt; E_g)</span>"
          : (shell === "zns"
            ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Passivated (QY ~84%)</span>"
            : '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " Surface Traps (QY ~22%)</span>");

        document.getElementById("emReadout").innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">' + mat.name + " Quantum Dot</span>" + badge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Bandgap E<sub>g</sub></div><div class="res-metric-val">' + eg.toFixed(2) + " eV</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Emission λ</div><div class="res-metric-val">' + (isExcited ? (lambdaEm.toFixed(0) + " nm") : "Off") + "</div></div>" +
          "</div>";

        setLabDynamicEq(
          "<span><strong>Brus:</strong> E<sub>g</sub> = E<sub>bulk</sub> + (h²/8R²)(1/m<sub>e</sub>* + 1/m<sub>h</sub>*) − 1.8e²/(4πε₀ε<sub>r</sub>R)</span>" +
          '<span class="mono">ΔE<sub>conf</sub> = +' + (kinTerm - coulTerm).toFixed(2) + " eV • E<sub>bulk</sub> = " + mat.egBulk.toFixed(2) + " eV • R = " + radius.toFixed(1) + " nm • hν = " + eExcite.toFixed(2) + " eV</span>"
        );
      }

      syncEmStaticText(
        "nano:qd",
        "Quantum Confinement, Surface Traps &amp; Brus Equation",
        "Squeezing excitons below the Bohr radius widens E<sub>g</sub>; a core–shell blocks mid-gap surface trap recombination, while excitation requires E<sub>hν</sub> ≥ E<sub>g</sub>.",
        "Shrink <strong>CdSe</strong> to <strong>1.7 nm</strong> and switch Excitation to <strong>488 nm Blue</strong> to see emission turn off when E<sub>hν</sub> &lt; E<sub>g</sub>.",
        "Try!",
        function() {
          document.getElementById("emNanoMode").value = "qd";
          document.getElementById("emNanoQdBox").style.display = "block";
          document.getElementById("emNanoLsprBox").style.display = "none";
          document.getElementById("emNanoMat").value = "CdSe";
          document.getElementById("emNanoExcite").value = "488";
          document.getElementById("emNanoRadius").value = "1.7";
          document.getElementById("emNanoRadiusNum").value = "1.7";
          document.getElementById("emNanoShell").value = "zns";
          vlabState.lastDomSyncMs = 0;
          renderActiveVLab();
        }
      );

      const qdRowH = (H - 60) * 0.50;
      const s1 = isNarrow ? { x: 18, y: 24, w: (W - 44) * 0.48, h: qdRowH } : { x: 18, y: 26, w: W * 0.34, h: H - 38 };
      const s2 = isNarrow ? { x: s1.x + s1.w + 10, y: 24, w: (W - 44) * 0.52, h: qdRowH } : { x: W * 0.39, y: 26, w: W * 0.27, h: H - 38 };
      const s3 = isNarrow ? { x: 18, y: s1.y + s1.h + 24, w: W - 36, h: qdRowH } : { x: W * 0.69, y: 26, w: W * 0.28, h: H - 38 };

      ctx.fillStyle = textColor;
      ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
      ctx.fillText(isNarrow ? (mat.name + " (" + exciteNm + "nm)") : (mat.name + " Cuvette (" + exciteNm + " nm)"), s1.x, s1.y - 8);
      ctx.fillText(isNarrow ? ("Eg = " + eg.toFixed(2) + " eV") : ("Bandgap (Eg = " + eg.toFixed(2) + " eV)"), s2.x, s2.y - 8);
      ctx.fillText("PL Emission Spectrum", s3.x, s3.y - 8);

      // Panel 1: Quartz Cuvette with meniscus & core-shell QDs
      const liqTop = s1.y + 10;
      const glowAlpha = !isExcited ? 0.04 : (shell === "zns" ? 0.24 : 0.09);
      ctx.fillStyle = emCol.replace(/\d+%\)$/, "54%, " + glowAlpha + ")").replace("hsl(", "hsla(");
      ctx.beginPath();
      ctx.moveTo(s1.x + 1, liqTop);
      ctx.quadraticCurveTo(s1.x + s1.w * 0.5, liqTop + 5, s1.x + s1.w - 1, liqTop);
      ctx.lineTo(s1.x + s1.w - 1, s1.y + s1.h - 1);
      ctx.lineTo(s1.x + 1, s1.y + s1.h - 1);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(s1.x + 2, liqTop);
      ctx.quadraticCurveTo(s1.x + s1.w * 0.5, liqTop + 5, s1.x + s1.w - 2, liqTop);
      ctx.stroke();

      // Cuvette outer quartz rim + glass highlight
      ctx.strokeStyle = textColor;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(s1.x + 5, s1.y + 5); ctx.lineTo(s1.x + 5, s1.y + s1.h - 5); ctx.stroke();

      const beamY = s1.y + s1.h * 0.36;
      ctx.save();
      ctx.strokeStyle = exciteNm === 365 ? "rgba(139, 92, 246, 0.52)" : "rgba(56, 189, 248, 0.52)";
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(s1.x - 5, beamY); ctx.lineTo(s1.x + s1.w + 3, beamY); ctx.stroke();
      ctx.restore();

      const dotR = 2.8 + radius * 1.1;
      emSimState.nanoDots.forEach(function(d, idx) {
        const dx = s1.x + d.x * s1.w;
        const dy = liqTop + 4 + d.y * (s1.h - 18);
        const trapped = isExcited && shell === "bare" && (idx % 3 === 0);
        if (isExcited && !trapped) {
          ctx.fillStyle = emCol.replace(/\d+%\)$/, "58%, 0.34)").replace("hsl(", "hsla(");
          ctx.beginPath(); ctx.arc(dx, dy, dotR + 4.5, 0, Math.PI * 2); ctx.fill();
        }
        if (shell === "zns") {
          ctx.fillStyle = ptState.darkMode ? "rgba(226, 232, 240, 0.35)" : "rgba(100, 116, 139, 0.26)";
          ctx.beginPath(); ctx.arc(dx, dy, dotR + 2.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = !isExcited ? "#64748b" : (trapped ? "#991b1b" : emCol);
        ctx.beginPath(); ctx.arc(dx, dy, dotR, 0, Math.PI * 2); ctx.fill();
        if (shell === "zns") {
          ctx.strokeStyle = ptState.darkMode ? "#f8fafc" : "#334155";
          ctx.lineWidth = 1.0;
          ctx.stroke();
        }
      });

      // Panel 2: Bandgap + Trap States + Non-Radiative Phonon Squiggle
      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.2;
      ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

      const gapNorm = Math.max(0.24, Math.min(0.66, (eg - 1.2) / 2.8));
      const bandH = s2.h * (1 - gapNorm) * 0.40;
      const cbBottom = s2.y + bandH + 10;
      const vbTop = s2.y + s2.h - bandH - 10;

      ctx.fillStyle = ptState.darkMode ? "rgba(56, 189, 248, 0.25)" : "rgba(37, 99, 235, 0.16)";
      ctx.fillRect(s2.x + 10, s2.y + 10, s2.w - 20, bandH);
      ctx.strokeStyle = "#2563eb";
      ctx.strokeRect(s2.x + 10, s2.y + 10, s2.w - 20, bandH);

      ctx.fillStyle = ptState.darkMode ? "rgba(248, 113, 113, 0.25)" : "rgba(123, 17, 19, 0.14)";
      ctx.fillRect(s2.x + 10, vbTop, s2.w - 20, bandH);
      ctx.strokeStyle = ptState.darkMode ? "#f87171" : "#7b1113";
      ctx.strokeRect(s2.x + 10, vbTop, s2.w - 20, bandH);

      ctx.fillStyle = textColor;
      ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("CB (e⁻)", s2.x + s2.w / 2, s2.y + 10 + bandH / 2 + 3);
      ctx.fillText("VB (h⁺)", s2.x + s2.w / 2, vbTop + bandH / 2 + 3);

      const midX = s2.x + s2.w / 2;
      const xOff = isNarrow ? 15 : 20;
      const exX = midX - xOff, emX = midX + xOff;
      const excCol = exciteNm === 365 ? "#8b5cf6" : "#0ea5e9";

      const trapY = cbBottom + (vbTop - cbBottom) * 0.44;
      if (shell === "bare") {
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(s2.x + 18, trapY); ctx.lineTo(s2.x + s2.w - 18, trapY); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#dc2626"; ctx.font = "700 8.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText("Surface Traps", midX, trapY - 5);

        // Non-radiative phonon loss squiggle from traps to VB
        if (isExcited) {
          ctx.strokeStyle = "rgba(220, 38, 38, 0.72)";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          const pSteps = 14;
          for (let ps = 0; ps <= pSteps; ps++) {
            const py = trapY + (ps / pSteps) * (vbTop - trapY - 2);
            const px = midX + Math.sin(ps * 1.6) * 3.5;
            if (ps === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.strokeStyle = excCol; ctx.lineWidth = 2;
      const excTop = isExcited ? cbBottom : (vbTop - (vbTop - cbBottom) * 0.48);
      ctx.beginPath(); ctx.moveTo(exX, vbTop); ctx.lineTo(exX, excTop); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(exX - 3.5, excTop + 6); ctx.lineTo(exX, excTop); ctx.lineTo(exX + 3.5, excTop + 6); ctx.stroke();

      if (isExcited) {
        ctx.strokeStyle = emCol; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(emX, cbBottom); ctx.lineTo(emX, vbTop); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(emX - 3.5, vbTop - 6); ctx.lineTo(emX, vbTop); ctx.lineTo(emX + 3.5, vbTop - 6); ctx.stroke();
        const cycle = (emSimState.t * 0.85) % 1;
        const eY = cycle < 0.45 ? (vbTop - (cycle / 0.45) * (vbTop - cbBottom)) : (cbBottom + ((cycle - 0.45) / 0.55) * (vbTop - cbBottom));
        ctx.fillStyle = cycle < 0.45 ? excCol : emCol;
        ctx.beginPath(); ctx.arc(cycle < 0.45 ? exX : emX, eY, 4.0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "#dc2626"; ctx.font = "700 9px 'IBM Plex Sans', sans-serif";
        ctx.fillText("hν < Eg", midX, (cbBottom + vbTop) / 2);
      }
      ctx.textAlign = "left";

      // Panel 3: Live PL Emission Spectrum (380 - 760 nm)
      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.2;
      ctx.strokeRect(s3.x, s3.y, s3.w, s3.h);
      const spPadL = 10, spPadR = 10, spPadT = 16, spPadB = 24;
      const spW = s3.w - spPadL - spPadR, spH = s3.h - spPadT - spPadB;
      const baseLineY = s3.y + spPadT + spH;
      drawRainbowBar(ctx, s3.x + spPadL, baseLineY + 2, spW, 5, 380, 760);

      if (exciteNm >= 380) {
        const exMarkerX = s3.x + spPadL + ((exciteNm - 380) / 380) * spW;
        ctx.save();
        ctx.setLineDash([2, 2]); ctx.strokeStyle = "#0ea5e9"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(exMarkerX, s3.y + spPadT); ctx.lineTo(exMarkerX, baseLineY); ctx.stroke();
        ctx.restore();
      }

      if (isExcited) {
        const ampMain = shell === "zns" ? 0.92 : 0.34;
        const sigMain = shell === "zns" ? 15 : 19;
        const ampTrap = shell === "bare" ? 0.28 : 0;
        ctx.strokeStyle = emCol;
        ctx.fillStyle = emCol.replace(/\d+%\)$/, "54%, 0.22)").replace("hsl(", "hsla(");
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(s3.x + spPadL, baseLineY);
        for (let k = 0; k <= 60; k++) {
          const wl = 380 + (k / 60) * (760 - 380);
          const gMain = ampMain * Math.exp(-0.5 * Math.pow((wl - lambdaEm) / sigMain, 2));
          const gTrap = ampTrap * Math.exp(-0.5 * Math.pow((wl - trapNm) / 44, 2));
          const px = s3.x + spPadL + (k / 60) * spW;
          const py = baseLineY - Math.min(1, gMain + gTrap) * spH;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(s3.x + spPadL + spW, baseLineY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const pkX = s3.x + spPadL + (Math.max(0, Math.min(1, (lambdaEm - 380) / 380))) * spW;
        ctx.fillStyle = textColor; ctx.font = "700 9px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText(lambdaEm.toFixed(0) + " nm", Math.max(s3.x + 28, Math.min(s3.x + s3.w - 28, pkX)), s3.y + 12);
      } else {
        ctx.fillStyle = textColor; ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("No PL Emission", s3.x + s3.w / 2, s3.y + s3.h * 0.48);
      }
      ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "left"; ctx.fillText("380", s3.x + spPadL, baseLineY + 18);
      const qdEqPad = (typeof photonSettings === "undefined" || photonSettings.showEqPill) ? 24 : 0;
      ctx.textAlign = "right"; ctx.fillText("760 nm", s3.x + s3.w - spPadR - qdEqPad, baseLineY + 18);
      ctx.textAlign = "left";
        
      vlabState.hoverSolver = function(px, py) {
        if (px >= s3.x && px <= s3.x + s3.w && py >= s3.y && py <= s3.y + s3.h) {
          const wl = Math.max(380, Math.min(760, 380 + ((px - (s3.x + spPadL)) / spW) * 380));
          return { x: px, y: py, noLine: true, dotColor: emCol, padL: s3.x, padR: W - (s3.x + s3.w), padT: s3.y, padB: H - (s3.y + s3.h), lines: ["λ = " + wl.toFixed(0) + " nm • Peak = " + lambdaEm.toFixed(0) + " nm", shell === "bare" ? "Broad trap emission ~" + trapNm.toFixed(0) + " nm" : "Narrow band-edge PL (QY " + qy + "%)"] };
        }
        if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
          return { x: s1.x + s1.w * 0.5, y: s1.y + s1.h * 0.5, dotColor: emCol, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: [mat.name + " R = " + radius.toFixed(1) + " nm", isExcited ? ("λ_em = " + lambdaEm.toFixed(0) + " nm • QY ≈ " + qy + "%") : "Blocked: hν (" + eExcite.toFixed(2) + " eV) < Eg"] };
        }
        return null;
      };
      return;
    }

    // Mode 2: Metal Nanoparticles (AuNP / AgNP LSPR Biosensor)
    const metalKey = document.getElementById("emNanoMetal")?.value || "Au";
    const mMeta = LSPR_METALS[metalKey] || LSPR_METALS.Au;
    const diam = Math.max(15, Math.min(90, parseFloat(document.getElementById("emNanoDiamNum")?.value) || 20));
    const aggPct = Math.max(0, Math.min(100, parseFloat(document.getElementById("emNanoAggNum")?.value) || 0));
    const aggFrac = aggPct / 100;
    const lsprNm = mMeta.baseNm + mMeta.slope * (diam - 15) + mMeta.shiftMax * Math.pow(aggFrac, 1.15);

    let solColor, solLabel;
    if (metalKey === "Au") {
      solColor = aggFrac < 0.25 ? "rgba(220, 38, 38, 0.36)" : (aggFrac < 0.65 ? "rgba(147, 51, 234, 0.36)" : "rgba(37, 99, 235, 0.38)");
      solLabel = aggFrac < 0.25 ? "Ruby Red" : (aggFrac < 0.65 ? "Purple-Violet" : "Deep Blue (Coupled)");
    } else {
      solColor = aggFrac < 0.25 ? "rgba(234, 179, 8, 0.36)" : (aggFrac < 0.65 ? "rgba(249, 115, 22, 0.36)" : "rgba(185, 28, 28, 0.36)");
      solLabel = aggFrac < 0.25 ? "Bright Yellow" : (aggFrac < 0.65 ? "Amber-Orange" : "Brick Red (Coupled)");
    }

    if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const badge = aggPct >= 55
        ? '<span class="lab-status-pill warn">Coupled Aggregates (Redshift)</span>'
        : (aggPct >= 20 ? '<span class="lab-status-pill warn">Partial Dimers / Screening</span>' : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Citrate-Dispersed</span>");
      document.getElementById("emReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">' + mMeta.name + " Colloid</span>" + badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">LSPR λ<sub>max</sub></div><div class="res-metric-val">' + lsprNm.toFixed(0) + " nm</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Color</div><div class="res-metric-val" style="font-size:0.84rem;">' + solLabel + "</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>LSPR Biosensor:</strong> Na⁺ screens citrate⁻ → dipole coupling redshifts λ<sub>max</sub></span>" +
        '<span class="mono">d = ' + diam.toFixed(0) + " nm • [NaCl] " + aggPct + "%</span>"
      );
    }

    syncEmStaticText(
      "nano:lspr",
      "Localized Surface Plasmon Resonance (LSPR) &amp; Colloidal Aggregation",
      "Incoming light oscillates conduction electrons; adding NaCl screens citrate repulsion so nanoparticles cluster, coupling dipoles and redshifting the UV-Vis extinction band.",
      "Increase <strong>Aggregation / [NaCl]</strong> to <strong>80%</strong> on <strong>AuNPs</strong> to watch the 520 nm plasmon peak shift past 620 nm as the solution turns blue.",
      "Try!",
      function() {
        document.getElementById("emNanoMode").value = "lspr";
        document.getElementById("emNanoQdBox").style.display = "none";
        document.getElementById("emNanoLsprBox").style.display = "block";
        document.getElementById("emNanoMetal").value = "Au";
        document.getElementById("emNanoDiam").value = "20";
        document.getElementById("emNanoDiamNum").value = "20";
        document.getElementById("emNanoAgg").value = "80";
        document.getElementById("emNanoAggNum").value = "80";
        vlabState.lastDomSyncMs = 0;
        renderActiveVLab();
      }
    );

    const s1 = isNarrow ? { x: 18, y: 24, w: W - 36, h: (H - 60) * 0.46 } : { x: 20, y: 26, w: W * 0.40, h: H - 38 };
    const s2 = isNarrow ? { x: 18, y: s1.y + s1.h + 24, w: W - 36, h: (H - 60) * 0.54 } : { x: W * 0.45, y: 26, w: W * 0.51, h: H - 38 };

    ctx.fillStyle = textColor;
    ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText(mMeta.name + " Cuvette (" + solLabel + ")", s1.x, s1.y - 8);
    ctx.fillText("UV-Vis Extinction Spectrum (360–780 nm)", s2.x, s2.y - 8);

    // Panel 1: Quartz Colloidal Cuvette with Meniscus
    const liqTop = s1.y + 10;
    ctx.fillStyle = solColor;
    ctx.beginPath();
    ctx.moveTo(s1.x + 1, liqTop);
    ctx.quadraticCurveTo(s1.x + s1.w * 0.5, liqTop + 5, s1.x + s1.w - 1, liqTop);
    ctx.lineTo(s1.x + s1.w - 1, s1.y + s1.h - 1);
    ctx.lineTo(s1.x + 1, s1.y + s1.h - 1);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(s1.x + 2, liqTop);
    ctx.quadraticCurveTo(s1.x + s1.w * 0.5, liqTop + 5, s1.x + s1.w - 2, liqTop);
    ctx.stroke();

    ctx.strokeStyle = textColor;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(s1.x + 5, s1.y + 5); ctx.lineTo(s1.x + 5, s1.y + s1.h - 5); ctx.stroke();

    const auR = 3.0 + (diam / 90) * 5.8;
    const nClust = Math.round(aggFrac * emSimState.nanoDots.length);
    const dipoleOsc = Math.sin(emSimState.t * 7.5);
    emSimState.nanoDots.forEach(function(d, idx) {
      const dx = s1.x + d.x * s1.w;
      const dy = liqTop + 4 + d.y * (s1.h - 18);
      if (idx >= nClust) {
        // Electrostatic citrate repulsion shell + oscillating plasmon dipole cloud
        ctx.fillStyle = "rgba(250, 204, 21, 0.16)";
        ctx.beginPath();
        ctx.ellipse(dx + dipoleOsc * 2.2, dy, auR + 4.8, auR + 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.52)";
        ctx.lineWidth = 1.0;
        ctx.setLineDash([2, 2]);
        ctx.beginPath(); ctx.arc(dx, dy, auR + 3.8, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      const pGrad = ctx.createRadialGradient(dx - auR * 0.3, dy - auR * 0.3, 1, dx, dy, auR);
      pGrad.addColorStop(0, metalKey === "Au" ? "#fde047" : "#f8fafc");
      pGrad.addColorStop(1, mMeta.col);
      ctx.fillStyle = pGrad;
      ctx.beginPath(); ctx.arc(dx, dy, auR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = mMeta.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    const nSaltDots = Math.round(aggFrac * 10);
    for (let k = 0; k < nSaltDots; k++) {
      const sx = s1.x + 14 + ((k * 0.27 + emSimState.t * 0.05) % 0.85) * (s1.w - 28);
      const sy = liqTop + 6 + ((k * 0.31) % 0.75) * (s1.h - 24);
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath(); ctx.arc(sx, sy, 2.0, 0, Math.PI * 2); ctx.fill();
    }

    // Panel 2: Live UV-Vis Extinction Spectrum (360 - 780 nm)
    ctx.strokeStyle = gridColor; ctx.lineWidth = 1.2;
    ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);
    const spPadL = 14, spPadR = 14, spPadT = 18, spPadB = 26;
    const spW = s2.w - spPadL - spPadR, spH = s2.h - spPadT - spPadB;
    const baseY = s2.y + spPadT + spH;
    drawRainbowBar(ctx, s2.x + spPadL, baseY + 2, spW, 5, 360, 780);

    const monoPeakNm = mMeta.baseNm + mMeta.slope * (diam - 15);
    const coupledPeakNm = monoPeakNm + mMeta.shiftMax;
    const specCol = aggFrac < 0.25 ? (metalKey === "Au" ? "#dc2626" : "#eab308") : (aggFrac < 0.65 ? "#9333ea" : "#2563eb");

    // Monomer reference dashed line so redshift Δλ is clear
    if (aggFrac >= 0.15) {
      const refX = s2.x + spPadL + ((monoPeakNm - 360) / 420) * spW;
      ctx.save();
      ctx.setLineDash([3, 3]); ctx.strokeStyle = gridColor; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(refX, s2.y + spPadT); ctx.lineTo(refX, baseY); ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = specCol;
    const specFill = aggFrac < 0.25
      ? (metalKey === "Au" ? "rgba(220,38,38,0.16)" : "rgba(234,179,8,0.18)")
      : (aggFrac < 0.65 ? "rgba(147,51,234,0.16)" : "rgba(37,99,235,0.18)");
    ctx.fillStyle = specFill;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(s2.x + spPadL, baseY);
    for (let k = 0; k <= 70; k++) {
      const wl = 360 + (k / 70) * (780 - 360);
      const monoAmp = 0.88 * (1 - 0.58 * aggFrac);
      const coupAmp = 0.78 * aggFrac;
      const gMono = monoAmp * Math.exp(-0.5 * Math.pow((wl - monoPeakNm) / 24, 2));
      const gCoup = coupAmp * Math.exp(-0.5 * Math.pow((wl - coupledPeakNm) / 48, 2));
      const px = s2.x + spPadL + (k / 70) * spW;
      const py = baseY - Math.min(1, gMono + gCoup) * spH;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.lineTo(s2.x + spPadL + spW, baseY);
    ctx.closePath();
    ctx.fill();

    const pkX = s2.x + spPadL + ((lsprNm - 360) / 420) * spW;
    ctx.fillStyle = textColor; ctx.font = "700 10px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
    ctx.fillText("λₘₐₓ ≈ " + lsprNm.toFixed(0) + " nm", Math.max(s2.x + 52, Math.min(s2.x + s2.w - 52, pkX)), s2.y + 13);
    ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "left"; ctx.fillText("360", s2.x + spPadL, baseY + 19);
    const lsprEqPad = (typeof photonSettings === "undefined" || photonSettings.showEqPill) ? 22 : 0;
    ctx.textAlign = "right"; ctx.fillText("780 nm", s2.x + s2.w - spPadR - lsprEqPad, baseY + 19);
    ctx.textAlign = "left";
      
    vlabState.hoverSolver = function(px, py) {
      if (px >= s2.x && px <= s2.x + s2.w && py >= s2.y && py <= s2.y + s2.h) {
        const wl = Math.max(360, Math.min(780, 360 + ((px - (s2.x + spPadL)) / spW) * 420));
        return { x: px, y: py, noLine: true, dotColor: specCol, padL: s2.x, padR: W - (s2.x + s2.w), padT: s2.y, padB: H - (s2.y + s2.h), lines: ["λ = " + wl.toFixed(0) + " nm • λ_LSPR = " + lsprNm.toFixed(0) + " nm", aggFrac > 0.2 ? "Coupled shoulder broadening" : "Sharp dipolar plasmon"] };
      }
      if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
        return { x: s1.x + s1.w * 0.5, y: s1.y + s1.h * 0.5, dotColor: mMeta.col, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: [mMeta.name + " d = " + diam.toFixed(0) + " nm • Agg. " + aggPct + "%", "Color: " + solLabel] };
      }
      return null;
    };
  }

  function renderEmGreen(ctx, W, H, textColor, gridColor) {
    const gMode = document.getElementById("emGreenMode")?.value || "flow";
    const isNarrow = W < 460;
    const now = performance.now();

    if (gMode === "flow") {
      const solv = document.getElementById("emGreenSolvent")?.value || "water";
      const rec = Math.max(0, Math.min(98, Math.round(parseFloat(document.getElementById("emGreenRecNum")?.value) || 90)));
      const rate = Math.max(0.5, parseFloat(document.getElementById("emGreenFlowRateNum")?.value) || 1.5);
      const tau = 6.0 / rate;
      const flowConv = (1 - Math.exp(-0.55 * tau)) * 100;
      const flowSel = 96;
      const batchSel = 68;

      const solvMeta = {
        dcm:   { label: "DCM / DMF", baseEf: 8.5, badge: '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Hazardous Solvent</span>", col: "#ef4444" },
        methf: { label: "2-MeTHF",   baseEf: 4.2, badge: '<span class="lab-status-pill warn">Bio-Derived Solvent</span>', col: "#f59e0b" },
        water: { label: "H₂O / EtOH",baseEf: 2.1, badge: '<span class="lab-status-pill ok">' + UI_ICONS.check + " Green Medium</span>", col: "#16a34a" }
      }[solv];

      const eFactorFlow = Math.max(0.4, solvMeta.baseEf * (1 - 0.52 * (rec / 100)) * (100 / Math.max(30, flowConv)) * 0.45);
      const eFactorBatch = solvMeta.baseEf * 1.45 + 2.8;
      const wasteSaved = Math.max(0, Math.round(((eFactorBatch - eFactorFlow) / eFactorBatch) * 100));

      if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        document.getElementById("emReadout").innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Solvent &amp; Intensity</span>' + solvMeta.badge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">E-Factor</div><div class="res-metric-val">' + eFactorFlow.toFixed(1) + " / " + eFactorBatch.toFixed(1) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Conv. / Sel.</div><div class="res-metric-val">' + flowConv.toFixed(0) + "% / " + flowSel + "%</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>E-Factor:</strong> Mass<sub>waste</sub> / Mass<sub>product</sub> • Microflow τ = " + tau.toFixed(1) + " min</span>" +
          '<span class="mono">−' + wasteSaved + "% waste • Batch Sel. " + batchSel + "% • Cat. Loop " + rec + "%</span>"
        );
      }

      syncEmStaticText(
        "green:flow",
        "Continuous-Flow Microreactor vs. Stirred Batch",
        "High surface-to-volume microchannels prevent thermal hot-spots that create batch byproducts, while inline catalyst separation recycles catalyst and lowers E-Factor.",
        "Switch from <strong>DCM / DMF</strong> (0% recovery) to <strong>Water / Ethanol</strong> with <strong>94% Catalyst Recycle</strong> to slash E-Factor and eliminate hot-spot byproducts.",
        "Try!",
        function() {
          document.getElementById("emGreenMode").value = "flow";
          document.getElementById("emGreenFlowBox").style.display = "block";
          document.getElementById("emGreenPhotoBox").style.display = "none";
          document.getElementById("emGreenSolvent").value = "water";
          document.getElementById("emGreenRec").value = "94";
          document.getElementById("emGreenRecNum").value = "94";
          vlabState.lastDomSyncMs = 0;
          renderActiveVLab();
        }
      );

      const s1 = isNarrow ? { x: 20, y: 24, w: W - 40, h: (H - 60) * 0.50 } : { x: 20, y: 26, w: W * 0.42, h: H - 38 };
      const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 24, w: W - 40, h: (H - 60) * 0.50 } : { x: W * 0.48, y: 26, w: W * 0.48, h: H - 38 };

      ctx.fillStyle = textColor;
      ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
      ctx.fillText("Stirred Batch (Hot-Spot • Sel. " + batchSel + "%)", s1.x, s1.y - 8);
      ctx.fillText("Microflow + Cat. Separator (Sel. " + flowSel + "%)", s2.x, s2.y - 8);

      function drawWasteCarboy(dx, dy, dw, dh, fillFrac, col, eVal) {
        ctx.save();
        // Neck & cap
        ctx.fillStyle = gridColor;
        ctx.fillRect(dx + dw * 0.30, dy - 5, dw * 0.40, 5);
        ctx.strokeStyle = textColor; ctx.lineWidth = 1.4;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(dx, dy, dw, dh, 4); else ctx.rect(dx, dy, dw, dh);
        ctx.stroke();

        ctx.save();
        ctx.clip();
        const fH = dh * fillFrac;
        ctx.fillStyle = col;
        ctx.fillRect(dx + 1, dy + dh - fH, dw - 2, fH);
        // Carboy structural ribs
        ctx.strokeStyle = "rgba(255, 255, 255, 0.35)"; ctx.lineWidth = 1;
        [0.33, 0.66].forEach(function(rf) {
          ctx.beginPath(); ctx.moveTo(dx + 2, dy + dh * rf); ctx.lineTo(dx + dw - 2, dy + dh * rf); ctx.stroke();
        });
        ctx.restore();

        ctx.fillStyle = textColor; ctx.font = "700 9px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("E=" + eVal.toFixed(1), dx + dw * 0.5, dy - 9);
        ctx.restore();
      }

      // Panel 1: Jacketed Round-Bottom Batch Flask + Overhead Stirrer
      const tankX = s1.x + 12, tankY = s1.y + 18, tankW = s1.w * 0.58, tankH = s1.h - 46;
      const impX = tankX + tankW / 2, impY = tankY + tankH * 0.60;
      const flaskR = Math.min(tankW * 0.48, tankH * 0.48);

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.2;
      ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);

      // Overhead stirrer motor + shaft
      ctx.fillStyle = ptState.darkMode ? "#475569" : "#64748b";
      ctx.fillRect(impX - 8, tankY - 14, 16, 8);

      // Round-bottom CSTR vessel path
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(impX - flaskR * 0.36, tankY);
      ctx.lineTo(impX - flaskR * 0.36, tankY + tankH * 0.24);
      ctx.arc(impX, tankY + tankH - flaskR, flaskR, Math.PI * 1.18, Math.PI * 1.82, true);
      ctx.lineTo(impX + flaskR * 0.36, tankY);
      ctx.closePath();

      const hotGrad = ctx.createRadialGradient(impX, impY, 3, impX, impY, flaskR * 0.95);
      hotGrad.addColorStop(0, "rgba(239, 68, 68, 0.52)");
      hotGrad.addColorStop(1, solv === "dcm" ? "rgba(239, 68, 68, 0.14)" : "rgba(245, 158, 11, 0.12)");
      ctx.fillStyle = hotGrad;
      ctx.fill();
      ctx.strokeStyle = textColor; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();

      // Pitched-blade impeller
      const bladeW = Math.min(flaskR * 0.55, 16) * Math.cos(emSimState.t * 5);
      ctx.strokeStyle = textColor; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(impX, tankY - 6); ctx.lineTo(impX, impY);
      ctx.moveTo(impX - bladeW, impY); ctx.lineTo(impX + bladeW, impY); ctx.stroke();

      emSimState.flowParts.slice(0, 12).forEach(function(p, idx) {
        const px = impX + Math.cos(p.ang) * (flaskR * 0.65 * p.rad);
        const py = impY + Math.sin(p.ang) * (flaskR * 0.52 * p.rad);
        ctx.fillStyle = p.isCat ? "#f59e0b" : (idx % 3 === 0 ? "#dc2626" : (idx % 2 === 0 ? "#16a34a" : "#2563eb"));
        ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
      });

      const drumX = tankX + tankW + 14, drumW = Math.max(26, s1.w - tankW - 34), drumH = tankH * 0.72, drumY = tankY + tankH - drumH;
      drawWasteCarboy(drumX, drumY, drumW, drumH, Math.min(0.92, eFactorBatch / 15), solvMeta.col, eFactorBatch);

      drawLegendPill(ctx, s1.x, s1.y + s1.h, s1.w, [
        { color: "#2563eb", label: "A" },
        { color: "#16a34a", label: "Prod." },
        { color: "#dc2626", label: "Byprod." },
        { color: "#f59e0b", label: "Cat." }
      ], textColor);

      // Panel 2: Cooled Serpentine Microflow + Inline Catalyst Membrane Separator
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

      const chL = s2.x + 18, chR = s2.x + s2.w - 64;
      const y1 = s2.y + s2.h * 0.22, y2 = s2.y + s2.h * 0.43, y3 = s2.y + s2.h * 0.64;

      // Cooling / heat-exchange jacket block
      ctx.fillStyle = "rgba(56, 189, 248, 0.09)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(chL - 8, y1 - 11, (chR - chL) + 16, (y3 - y1) + 22, 6);
      else ctx.rect(chL - 8, y1 - 11, (chR - chL) + 16, (y3 - y1) + 22);
      ctx.fill(); ctx.stroke();

      ctx.strokeStyle = textColor;
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(chL, y1); ctx.lineTo(chR, y1); ctx.lineTo(chR, y2); ctx.lineTo(chL, y2); ctx.lineTo(chL, y3); ctx.lineTo(chR, y3);
      ctx.stroke();

      ctx.strokeStyle = ptState.darkMode ? "#1e293b" : "#f1f5f9";
      ctx.lineWidth = 4.5;
      ctx.stroke();

      // Inline Catalyst Membrane Separator housing
      ctx.fillStyle = "rgba(245, 158, 11, 0.24)";
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(chR - 8, y3 - 8, 16, 16, 3); else ctx.rect(chR - 8, y3 - 8, 16, 16);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(chR - 5, y3 + 5); ctx.lineTo(chR + 5, y3 - 5); ctx.stroke();

      if (rec > 5) {
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(chR, y3 - 8); ctx.lineTo(chR + 12, y3 - 8); ctx.lineTo(chR + 12, y1 - 16); ctx.lineTo(chL, y1 - 16); ctx.lineTo(chL, y1);
        ctx.stroke();
        ctx.restore();
      }

      function flowPtXY(s) {
        if (s < 0.30) return [chL + (s / 0.30) * (chR - chL), y1];
        if (s < 0.36) return [chR, y1 + ((s - 0.30) / 0.06) * (y2 - y1)];
        if (s < 0.66) return [chR - ((s - 0.36) / 0.30) * (chR - chL), y2];
        if (s < 0.72) return [chL, y2 + ((s - 0.66) / 0.06) * (y3 - y2)];
        return [chL + ((s - 0.72) / 0.28) * (chR - chL), y3];
      }

      const convFrac = flowConv / 100;
      emSimState.flowParts.forEach(function(p) {
        if (p.isCat && rec > 5 && p.s > 0.80) {
          const rs = (p.s - 0.80) / 0.20;
          const rx = rs < 0.25 ? (chR + 12) : (rs < 0.85 ? (chR + 12 - ((rs - 0.25) / 0.60) * (chR + 12 - chL)) : chL);
          const ry = rs < 0.25 ? (y3 - (rs / 0.25) * (y3 - (y1 - 16))) : (rs < 0.85 ? (y1 - 16) : (y1 - 16 + ((rs - 0.85) / 0.15) * 16));
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath(); ctx.arc(rx, ry, 3.6, 0, Math.PI * 2); ctx.fill();
          return;
        }
        const xy = flowPtXY(p.s);
        ctx.fillStyle = p.isCat ? "#f59e0b" : (p.s < (1 - convFrac * 0.75) ? "#2563eb" : "#16a34a");
        ctx.beginPath(); ctx.arc(xy[0], xy[1], 3.6, 0, Math.PI * 2); ctx.fill();
      });

      const fDrumX = chR + 20, fDrumW = Math.max(24, s2.x + s2.w - fDrumX - 10), fDrumH = s2.h * 0.50, fDrumY = s2.y + s2.h - fDrumH - 26;
      drawWasteCarboy(fDrumX, fDrumY, fDrumW, fDrumH, Math.min(0.92, eFactorFlow / 15), solvMeta.col, eFactorFlow);

      drawLegendPill(ctx, s2.x, s2.y + s2.h, s2.w, [
        { color: "#f59e0b", shape: "sq", label: "Separator" },
        { color: "#16a34a", label: "Isothermal Prod." }
      ], textColor);

      vlabState.hoverSolver = function(px, py) {
        if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
          return { x: impX, y: impY, dotColor: "#ef4444", padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: ["Batch (" + solvMeta.label + ") • Selectivity " + batchSel + "%", "Hot-spot byproducts • E-Factor ≈ " + eFactorBatch.toFixed(1)] };
        }
        if (px >= s2.x && px <= s2.x + s2.w && py >= s2.y && py <= s2.y + s2.h) {
          return { x: (chL + chR) / 2, y: y2, dotColor: "#16a34a", padL: s2.x, padR: W - (s2.x + s2.w), padT: s2.y, padB: H - (s2.y + s2.h), lines: ["Microflow (τ = " + tau.toFixed(1) + " min) • Conv. " + flowConv.toFixed(0) + "%", "Cat. Recycle " + rec + "% • E-Factor ≈ " + eFactorFlow.toFixed(1)] };
        }
        return null;
      };
      return;
    }

    // Mode 2: Solar Photocatalytic Degradation
    const ph = getGreenPhotoEff();
    const catName = ph.cat === "tio2" ? "TiO₂" : (ph.cat === "gcn" ? "g-C₃N₄" : "N-TiO₂");
    const lightLbl = ph.light === "uv" ? "UV (365 nm)" : (ph.light === "solar" ? "Solar AM 1.5G" : "Visible (>420 nm)");
    const mineralPct = Math.round((1 - emSimState.photoC) * 100);

    if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const badge = ph.effFrac >= 0.8
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Fast Mineralization</span>"
        : (ph.active
          ? '<span class="lab-status-pill warn">Partial Solar Tail (' + Math.round(ph.effFrac * 100) + "%)</span>"
          : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Inactive (E_hν &lt; E_g)</span>");
      document.getElementById("emReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Photocatalysis</span>' + badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">C / C₀</div><div class="res-metric-val">' + Math.round(emSimState.photoC * 100) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Bandgap</div><div class="res-metric-val">' + ph.eGap.toFixed(2) + " eV</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>Langmuir–Hinshelwood:</strong> " + catName + " + hν → e⁻/h⁺ → •OH  |  C/C₀ = e<sup>−k·t</sup></span>" +
        '<span class="mono">' + lightLbl + " • " + mineralPct + "% mineralized</span>"
      );
    }

    syncEmStaticText(
      "green:photo",
      "Solar Photocatalytic Dye Mineralization (C/C₀ Kinetics)",
      "Under AM 1.5G sunlight, pristine TiO₂ (3.2 eV) uses only the small UV tail, while narrow-gap g-C₃N₄ (2.7 eV) and N-TiO₂ (2.5 eV) harvest visible photons for rapid •OH mineralization.",
      "Switch Light to <strong>Sunlight (AM 1.5G)</strong>, compare <strong>TiO₂</strong> vs <strong>N-TiO₂</strong>, then click <strong>Re-spike Dye</strong> to watch first-order decay.",
      "Try!",
      function() {
        document.getElementById("emGreenMode").value = "photo";
        document.getElementById("emGreenFlowBox").style.display = "none";
        document.getElementById("emGreenPhotoBox").style.display = "block";
        document.getElementById("emGreenLight").value = "solar";
        document.getElementById("emGreenCat").value = "ntio2";
        emSimState.photoC = 1.0;
        emSimState.photoHistory = [{ t: emSimState.t, c: 1.0 }];
        vlabState.lastDomSyncMs = 0;
        renderActiveVLab();
      }
    );

    const s1 = isNarrow ? { x: 18, y: 24, w: W - 36, h: (H - 60) * 0.52 } : { x: 20, y: 26, w: W * 0.58, h: H - 38 };
    const s2 = isNarrow ? { x: 18, y: s1.y + s1.h + 24, w: W - 36, h: (H - 60) * 0.48 } : { x: W * 0.63, y: 26, w: W * 0.33, h: H - 38 };

    ctx.fillStyle = textColor;
    ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText(catName + " Reactor (" + lightLbl + ")", s1.x, s1.y - 8);
    ctx.fillText("First-Order Decay (C/C₀)", s2.x, s2.y - 8);

    // Panel 1: Reactor Vessel + Top Lamp + Porous Catalyst Bead Bed
    const bedY = s1.y + s1.h * 0.72;
    const liqTop = s1.y + s1.h * 0.14;
    ctx.fillStyle = "rgba(37, 99, 235, " + (0.04 + 0.28 * emSimState.photoC).toFixed(2) + ")";
    ctx.fillRect(s1.x, liqTop, s1.w, bedY - liqTop);

    // Top lamp / solar emitter fixture
    ctx.fillStyle = ph.light === "uv" ? "rgba(139, 92, 246, 0.32)" : "rgba(250, 204, 21, 0.36)";
    ctx.fillRect(s1.x + 12, s1.y + 3, s1.w - 24, 7);
    ctx.strokeStyle = ph.light === "uv" ? "#8b5cf6" : "#eab308";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(s1.x + 12, s1.y + 3, s1.w - 24, 7);

    // Porous semiconductor catalyst beads along the reactor bed
    const beadFill = ph.cat === "ntio2" ? (ptState.darkMode ? "#b45309" : "#fcd34d") : (ph.cat === "gcn" ? (ptState.darkMode ? "#a16207" : "#fef08a") : (ptState.darkMode ? "#475569" : "#e2e8f0"));
    const beadStroke = ptState.darkMode ? "#94a3b8" : "#64748b";
    const beadR = 7.5;
    const nBeadCols = Math.max(6, Math.floor((s1.w - 20) / (beadR * 2.1)));
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < nBeadCols; col++) {
        const bxPos = s1.x + 14 + col * ((s1.w - 28) / Math.max(1, nBeadCols - 1)) + (row % 2 ? 4 : 0);
        const byPos = bedY + 7 + row * 12;
        if (byPos + beadR > s1.y + s1.h - 14) continue;
        ctx.fillStyle = beadFill;
        ctx.strokeStyle = beadStroke;
        ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.arc(bxPos, byPos, beadR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (ph.active && ((col + row + Math.floor(emSimState.t * 4)) % 5 === 0)) {
          ctx.fillStyle = "rgba(250, 204, 21, 0.45)";
          ctx.beginPath(); ctx.arc(bxPos, byPos, beadR * 0.55, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    ctx.strokeStyle = textColor;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);

    ctx.fillStyle = textColor; ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText(catName + " Bed (Eg = " + ph.eGap.toFixed(1) + " eV)", s1.x + 8, bedY - 5);

    emSimState.photoPhotons.forEach(function(p, idx) {
      const px = s1.x + p.x * s1.w;
      const py = s1.y + 12 + p.y * (s1.h - 16);
      const isUvRay = ph.light === "uv" || (ph.light === "solar" && idx % 4 === 0);
      const absorbed = ph.active && (isUvRay || ph.eGap <= 2.75);
      ctx.save();
      if (!absorbed) ctx.globalAlpha = 0.45;
      ctx.strokeStyle = isUvRay ? "#8b5cf6" : "#eab308";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) {
        const yy = py - k;
        const xx = px + Math.sin(k * 0.9) * 3.0;
        if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
      ctx.restore();
    });

    emSimState.photoDyes.forEach(function(d) {
      const dx = s1.x + d.x * s1.w;
      const dy = s1.y + d.y * s1.h;
      ctx.fillStyle = "rgba(37, 99, 235, " + Math.max(0.06, emSimState.photoC).toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(dx, dy, 5.8, 0, Math.PI * 2); ctx.fill();
    });

    if (ph.active) {
      emSimState.photoBubbles.forEach(function(b) {
        const bx = s1.x + b.x * s1.w;
        const by = bedY - b.life * (bedY - s1.y - 14);
        ctx.fillStyle = b.kind === "rad" ? "rgba(245, 158, 11, " + (1 - b.life).toFixed(2) + ")" : "rgba(226, 232, 240, " + (1 - b.life).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(bx, by, b.kind === "rad" ? 3.0 : 3.8, 0, Math.PI * 2); ctx.fill();
      });
    }

    drawLegendPill(ctx, s1.x, s1.y + s1.h, s1.w, [
      { color: "#8b5cf6", shape: "line", label: "UV" },
      { color: "#eab308", shape: "line", label: "Vis" },
      { color: "#2563eb", label: "Dye" },
      { color: "#f59e0b", label: "•OH" }
    ], textColor);

    // Panel 2: Live First-Order C/C0 Decay Curve (non-mono)
    ctx.strokeStyle = gridColor; ctx.lineWidth = 1.2;
    ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);
    const padL = 32, padR = 10, padT = 14, padB = 20;
    const cw = s2.w - padL - padR, ch = Math.max(24, s2.h - padT - padB);
    const ox = s2.x + padL, oy = s2.y + padT;

    ctx.strokeStyle = gridColor;
    [0, 0.5, 1.0].forEach(function(f) {
      const gy = oy + ch - f * ch;
      ctx.beginPath(); ctx.moveTo(ox, gy); ctx.lineTo(ox + cw, gy); ctx.stroke();
      ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
      ctx.fillText(Math.round(f * 100) + "%", ox - 4, gy + 3);
    });
    ctx.textAlign = "left";

    const hist = emSimState.photoHistory;
    if (hist.length >= 2) {
      ctx.strokeStyle = "#2563eb";
      ctx.fillStyle = "rgba(37, 99, 235, 0.14)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      hist.forEach(function(pt, i) {
        const px = ox + (i / Math.max(1, hist.length - 1)) * cw;
        const py = oy + ch - pt.c * ch;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.lineTo(ox + cw, oy + ch);
      ctx.lineTo(ox, oy + ch);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
    ctx.fillText("Time →", ox + 4, oy + ch + 14);
      
    vlabState.hoverSolver = function(px, py) {
      if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
        return { x: s1.x + s1.w * 0.5, y: bedY, dotColor: "#8b5cf6", padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: [catName + " (Eg = " + ph.eGap.toFixed(1) + " eV) • " + lightLbl, ph.active ? ("C/C₀ = " + Math.round(emSimState.photoC * 100) + "% remaining") : "Blocked: Photon energy < Bandgap"] };
      }
      return null;
    };
  }

  function renderEmChemBio(ctx, W, H, textColor, gridColor) {
    const cbMode = document.getElementById("emCbMode")?.value || "click";
    const isNarrow = W < 460;
    const now = performance.now();

    if (cbMode === "click") {
      const clickType = document.getElementById("emCbClickType")?.value || "cuaac";
      const env = document.getElementById("emCbEnv")?.value || "livecell";
      const useThpta = Boolean(document.getElementById("emCbThpta")?.checked);
      const probePct = Math.max(20, parseFloat(document.getElementById("emCbProbeNum")?.value) || 70);
      const nActiveProbes = Math.max(2, Math.round((probePct / 100) * emSimState.cbProbes.length));
      const labeledCnt = emSimState.cbTargets.filter(function(t) { return t.labeled; }).length;
      const labeledPct = Math.round((labeledCnt / emSimState.cbTargets.length) * 100);
      const toxic = clickType === "cuaac" && env === "livecell" && !useThpta;
      const k2Str = clickType === "iedda" ? "k₂ ≈ 2,000 M⁻¹s⁻¹" : (clickType === "cuaac" ? "k₂ ≈ 25 M⁻¹s⁻¹" : "k₂ ≈ 1.2 M⁻¹s⁻¹");
      const rxnLabel = clickType === "iedda" ? "IEDDA (Tetrazine–TCO)" : (clickType === "spaac" ? "SPAAC (DBCO)" : "CuAAC" + (useThpta ? " + THPTA" : ""));

      if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const badge = toxic
          ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Cu(I) ROS Cytotoxicity</span>"
          : '<span class="lab-status-pill ok">' + UI_ICONS.check + (clickType === "iedda" ? " Ultra-Fast Fluorogenic" : (clickType === "spaac" ? " Biocompatible (Cu-Free)" : (useThpta ? " THPTA-Protected" : " Clean Buffer"))) + "</span>";
        document.getElementById("emReadout").innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Click Status</span>' + badge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Labeled</div><div class="res-metric-val">' + labeledPct + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">' + (env === "livecell" ? "Viability" : "Medium") + '</div><div class="res-metric-val">' + (env === "livecell" ? Math.round(emSimState.cbHealth) + "%" : "Buffer") + "</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>" + rxnLabel + ":</strong> " + (clickType === "iedda" ? "TCO + Tetrazine → Dihydropyridazine + N₂↑" : "R–N₃ + Alkyne → 1,2,3-Triazole") + "</span>" +
          '<span class="mono">' + k2Str + "</span>"
        );
      }

      syncEmStaticText(
        "chembio:click:" + clickType,
        "Bioorthogonal Click Chemistry (CuAAC vs. SPAAC vs. IEDDA)",
        "CuAAC requires Cu⁺ (generating toxic ROS in live cells unless THPTA ligand is added); copper-free SPAAC and ultra-fast fluorogenic IEDDA label live-cell biomolecules without cytotoxicity.",
        "Watch bare <strong>CuAAC</strong> damage live-cell viability via ROS, then switch to <strong>IEDDA (Tetrazine–TCO)</strong> for ultra-fast biocompatible turn-on.",
        "Try!",
        function() {
          document.getElementById("emCbMode").value = "click";
          document.getElementById("emCbClickBox").style.display = "block";
          document.getElementById("emCbProtacBox").style.display = "none";
          document.getElementById("emCbClickType").value = "iedda";
          document.getElementById("emCbEnv").value = "livecell";
          const thptaWrap = document.getElementById("emCbThptaWrap");
          if (thptaWrap) thptaWrap.style.display = "none";
          resetEmSimulation();
          renderActiveVLab();
        }
      );

      const s1 = isNarrow ? { x: 18, y: 24, w: W - 36, h: (H - 60) * 0.58 } : { x: 20, y: 26, w: W * 0.62, h: H - 38 };
      const s2 = isNarrow ? { x: 18, y: s1.y + s1.h + 24, w: W - 36, h: (H - 60) * 0.42 } : { x: W * 0.67, y: 26, w: W * 0.29, h: H - 38 };

      ctx.fillStyle = textColor;
      ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
      ctx.fillText(env === "livecell" ? "Live Cell Cytoplasm (" + rxnLabel + ")" : "Cell-Free Buffer Vessel", s1.x, s1.y - 8);
      ctx.fillText("Labeling % & Viability", s2.x, s2.y - 8);

      // Panel 1: Double-leaflet Plasma Membrane & Faint Nucleus (blebbing under ROS)
      function traceCellContour(inset) {
        const cx = s1.x + s1.w * 0.5, cy = s1.y + s1.h * 0.5;
        const bleb = toxic && env === "livecell" ? (100 - emSimState.cbHealth) * 0.065 : 0;
        ctx.beginPath();
        if (env === "livecell") {
          for (let k = 0; k <= 44; k++) {
            const ang = (k / 44) * Math.PI * 2;
            const rx = Math.max(20, s1.w * 0.48 - inset + Math.sin(ang * 7 + emSimState.t * 4) * bleb);
            const ry = Math.max(20, s1.h * 0.46 - inset + Math.cos(ang * 5 - emSimState.t * 3) * bleb);
            const px = cx + Math.cos(ang) * rx;
            const py = cy + Math.sin(ang) * ry;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
        } else {
          if (ctx.roundRect) ctx.roundRect(s1.x + inset, s1.y + inset, s1.w - inset * 2, s1.h - inset * 2, 8);
          else ctx.rect(s1.x + inset, s1.y + inset, s1.w - inset * 2, s1.h - inset * 2);
        }
      }

      ctx.fillStyle = toxic
        ? "rgba(239, 68, 68, " + (0.08 + (100 - emSimState.cbHealth) * 0.0022).toFixed(2) + ")"
        : (env === "livecell" ? "rgba(16, 185, 129, 0.08)" : "rgba(59, 130, 246, 0.06)");
      traceCellContour(0);
      ctx.fill();
      ctx.strokeStyle = toxic ? "#ef4444" : (env === "livecell" ? "#10b981" : textColor);
      ctx.lineWidth = env === "livecell" ? 2.0 : 1.5;
      ctx.stroke();

      if (env === "livecell") {
        // Inner phospholipid leaflet
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.3;
        traceCellContour(4.5);
        ctx.stroke();
        ctx.restore();

        // Subtle cell nucleus silhouette (shrinks under severe Cu+ ROS toxicity)
        const nucScale = 0.65 + 0.35 * (emSimState.cbHealth / 100);
        const nucX = s1.x + s1.w * 0.5, nucY = s1.y + s1.h * 0.5;
        ctx.save();
        ctx.fillStyle = toxic ? "rgba(239, 68, 68, 0.09)" : "rgba(16, 185, 129, 0.10)";
        ctx.strokeStyle = toxic ? "rgba(239, 68, 68, 0.32)" : "rgba(16, 185, 129, 0.28)";
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(nucX, nucY, s1.w * 0.16 * nucScale, s1.h * 0.19 * nucScale, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      if (clickType === "cuaac") {
        for (let c = 0; c < 6; c++) {
          const cx = s1.x + (0.15 + 0.7 * ((Math.sin(emSimState.t * 0.9 + c * 1.7) + 1) / 2)) * s1.w;
          const cy = s1.y + (0.18 + 0.64 * ((Math.cos(emSimState.t * 1.1 + c * 2.1) + 1) / 2)) * s1.h;
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath(); ctx.arc(cx, cy, 3.8, 0, Math.PI * 2); ctx.fill();
          if (useThpta) {
            ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.arc(cx, cy, 6.2, 0, Math.PI * 2); ctx.stroke();
          }
        }
      }

      if (toxic) {
        emSimState.cbRos.forEach(function(r) {
          const rx = s1.x + r.x * s1.w, ry = s1.y + r.y * s1.h;
          ctx.fillStyle = "rgba(239, 68, 68, " + (1 - r.life * 0.5).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(rx, ry, 3.2, 0, Math.PI * 2); ctx.fill();
        });
      }

      for (let j = 0; j < nActiveProbes; j++) {
        const pr = emSimState.cbProbes[j];
        const px = s1.x + pr.x * s1.w, py = s1.y + pr.y * s1.h;
        ctx.strokeStyle = clickType === "iedda" ? "#a855f7" : (clickType === "spaac" ? "#16a34a" : "#2563eb");
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (clickType === "spaac") ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        else if (clickType === "iedda") { ctx.rect(px - 4.5, py - 4.5, 9, 9); }
        else { ctx.moveTo(px - 5.5, py); ctx.lineTo(px + 5.5, py); }
        ctx.stroke();
        // Tetrazine quenches fluorophore until IEDDA click occurs (fluorogenic turn-on!)
        ctx.fillStyle = clickType === "iedda" ? "#64748b" : "#4ade80";
        ctx.beginPath(); ctx.arc(px + 6.5, py, 2.6, 0, Math.PI * 2); ctx.fill();
      }

      emSimState.cbTargets.forEach(function(t) {
        const tx = s1.x + t.x * s1.w, ty = s1.y + t.y * s1.h;
        if (t.labeled) {
          ctx.fillStyle = "rgba(74, 222, 128, " + (0.44 * t.glow).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(tx, ty, 15, 0, Math.PI * 2); ctx.fill();
        }
        // Folded protein blob + protruding bioorthogonal tag
        ctx.fillStyle = t.labeled ? "#16a34a" : (ptState.darkMode ? "#60a5fa" : "#1d4ed8");
        ctx.beginPath();
        ctx.ellipse(tx - 1, ty, 8.5, 6.8, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 7.5px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(t.labeled ? "★" : (clickType === "iedda" ? "TCO" : "N₃"), tx - 1, ty + 2.8);
        ctx.textAlign = "left";
      });

      const cbLeg = [
        { color: "#1d4ed8", label: clickType === "iedda" ? "TCO" : "N₃" },
        { color: "#16a34a", label: "Clicked" }
      ];
      if (clickType === "cuaac") cbLeg.push({ color: "#f59e0b", label: useThpta ? "Cu⁺·THPTA" : "Cu⁺" });
      if (toxic) cbLeg.push({ color: "#ef4444", label: "ROS" });
      drawLegendPill(ctx, s1.x, s1.y + s1.h, s1.w, cbLeg, textColor);

      // Panel 2: Live Conversion % Curve + Viability Bar (non-mono)
      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.2;
      ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);
      const padL = 34, padR = 10, padT = 12, padB = env === "livecell" ? 38 : 14;
      const cw = s2.w - padL - padR, ch = Math.max(24, s2.h - padT - padB);
      const ox = s2.x + padL, oy = s2.y + padT;

      [0, 50, 100].forEach(function(pct) {
        const gy = oy + ch - (pct / 100) * ch;
        ctx.strokeStyle = gridColor;
        ctx.beginPath(); ctx.moveTo(ox, gy); ctx.lineTo(ox + cw, gy); ctx.stroke();
        ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
        ctx.fillText(pct + "%", ox - 4, gy + 3);
      });
      ctx.textAlign = "left";

      const hist = emSimState.cbClickHistory;
      if (hist.length >= 2) {
        ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 2.2;
        ctx.beginPath();
        hist.forEach(function(pt, i) {
          const px = ox + (i / Math.max(1, hist.length - 1)) * cw;
          const py = oy + ch - (pt.pct / 100) * ch;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }

      if (env === "livecell") {
        const hpY = s2.y + s2.h - 15;
        ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
        ctx.fillText("Viability: " + Math.round(emSimState.cbHealth) + "%", s2.x + 10, hpY - 5);
        ctx.fillStyle = gridColor;
        ctx.fillRect(s2.x + 10, hpY, s2.w - 20, 7);
        ctx.fillStyle = emSimState.cbHealth > 70 ? "#16a34a" : (emSimState.cbHealth > 45 ? "#f59e0b" : "#ef4444");
        ctx.fillRect(s2.x + 10, hpY, ((s2.w - 20) * emSimState.cbHealth) / 100, 7);
      }
        
      vlabState.hoverSolver = function(px, py) {
        if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
          return { x: s1.x + s1.w * 0.5, y: s1.y + s1.h * 0.5, dotColor: toxic ? "#ef4444" : "#16a34a", padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: [labeledCnt + "/" + emSimState.cbTargets.length + " clicked (" + rxnLabel + ")", toxic ? "Cu(I) generating ROS — viability " + Math.round(emSimState.cbHealth) + "%" : k2Str] };
        }
        return null;
      };
      return;
    }

    // Mode 2: PROTAC & Hook Effect
    const dose = Math.max(5, Math.min(100, parseFloat(document.getElementById("emCbDoseNum")?.value) || 30));
    const linker = document.getElementById("emCbLinker")?.value || "opt";
    const eq = computeProtacEquilibrium(dose, linker);
    const ternaryPct = Math.round(eq.theta * 100);
    const nTernary = Math.round(eq.theta * emSimState.cbPairs.length);
    const isHook = dose > 55 && eq.theta < 0.55;

    if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const badge = linker === "poor"
        ? '<span class="lab-status-pill warn">Steric Clash (α = 0.4)</span>'
        : (isHook
          ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Hook Effect (Binary Saturation)</span>"
          : (ternaryPct >= 50
            ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Optimal Ternary Complex</span>"
            : '<span class="lab-status-pill warn">Sub-Optimal Ternary Yield</span>'));
      document.getElementById("emReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Degradation State</span>' + badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Ternary</div><div class="res-metric-val">' + ternaryPct + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">POI Left</div><div class="res-metric-val">' + Math.round(emSimState.cbPoiPct) + "% left</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>Cooperative Ternary:</strong> θ = αu / [1 + (2 + α)u + u²]</span>" +
        '<span class="mono">α = ' + eq.alpha.toFixed(1) + " • Dose " + dose + "%</span>"
      );
    }

    syncEmStaticText(
      "chembio:protac",
      "PROTAC Targeted Protein Degradation &amp; Cooperative Hook Effect",
      "Bifunctional PROTACs bridge a target POI and E3 ligase for 26S destruction; positive cooperativity (α &gt; 1) widens the bell curve, while excess dose saturates binary complexes (Hook Effect).",
      "Push <strong>PROTAC Dose</strong> to <strong>95%</strong> to trigger the <strong>Hook Effect</strong> on the bell curve, then compare <strong>α = 20</strong> vs <strong>α = 3.0</strong> at <strong>55%</strong>.",
      "Try!",
      function() {
        document.getElementById("emCbMode").value = "protac";
        document.getElementById("emCbClickBox").style.display = "none";
        document.getElementById("emCbProtacBox").style.display = "block";
        document.getElementById("emCbDose").value = "95";
        document.getElementById("emCbDoseNum").value = "95";
        document.getElementById("emCbLinker").value = "opt";
        vlabState.lastDomSyncMs = 0;
        renderActiveVLab();
      }
    );

    const arena = isNarrow ? { x: 18, y: 24, w: W - 36, h: (H - 60) * 0.52 } : { x: 20, y: 26, w: W * 0.56, h: H - 38 };
    const bellBox = isNarrow ? { x: 18, y: arena.y + arena.h + 24, w: W - 36, h: (H - 60) * 0.48 } : { x: W * 0.61, y: 26, w: W * 0.35, h: H - 38 };

    ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
    ctx.strokeRect(arena.x, arena.y, arena.w, arena.h);
    ctx.strokeRect(bellBox.x, bellBox.y, bellBox.w, bellBox.h);

    ctx.fillStyle = textColor;
    ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText(isHook ? "Cytoplasm (Hook Effect: Binary Saturation)" : "Cytoplasm → 26S Proteasome", arena.x, arena.y - 8);
    ctx.fillText("Hook-Effect Bell Curve (α = " + eq.alpha.toFixed(1) + ")", bellBox.x, bellBox.y - 8);

    // Textbook 26S Proteasome (20S stacked-ring barrel + top/bottom 19S regulatory caps)
    const pCx = arena.x + arena.w - 34, pCy = arena.y + arena.h * 0.46;
    const pRad = 22;
    ctx.save();
    ctx.translate(pCx, pCy);
    const pulse = nTernary > 0 ? Math.sin(emSimState.t * 5) * 1.2 : 0;
    // 19S Regulatory Caps
    ctx.fillStyle = "#b45309";
    ctx.beginPath(); ctx.arc(0, -18 - pulse, 13, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 18 + pulse, 13, 0, Math.PI); ctx.closePath(); ctx.fill();
    // 20S Catalytic Core (4 alpha/beta stacked rings)
    [-12, -4, 4, 12].forEach(function(ry, rIdx) {
      ctx.fillStyle = rIdx === 1 || rIdx === 2 ? "#f59e0b" : "#d97706";
      ctx.strokeStyle = "#92400e"; ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-14, ry - 3.5, 28, 7, 3); else ctx.rect(-14, ry - 3.5, 28, 7);
      ctx.fill(); ctx.stroke();
    });
    ctx.fillStyle = "#ffffff"; ctx.font = "700 8px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
    ctx.fillText("26S", 0, 3);
    ctx.restore();

    if (nTernary > 0) {
      emSimState.cbShreds.forEach(function(sh, idx) {
        const sx = pCx + (idx % 2 === 0 ? 1 : -1) * sh.life * pRad * 1.1;
        const sy = pCy + (sh.vy * 4) * sh.life * pRad;
        ctx.fillStyle = "rgba(96, 165, 250, " + (1 - sh.life).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(sx, sy, 2.5, 0, Math.PI * 2); ctx.fill();
      });
    }

    function drawDumbbell(x, y) {
      ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.stroke();
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath(); ctx.arc(x - 7, y, 3.0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 7, y, 3.0, 0, Math.PI * 2); ctx.fill();
    }

    function drawPocketProtein(x, y, col, faceRight) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = col;
      ctx.beginPath();
      if (faceRight) ctx.arc(0, 0, 8.2, 0.45, Math.PI * 2 - 0.45);
      else ctx.arc(0, 0, 8.2, Math.PI + 0.45, Math.PI - 0.45);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    emSimState.cbPairs.forEach(function(pr, idx) {
      if (idx < nTernary) {
        const prog = pr.ubProgress;
        const startX = arena.x + pr.x * (arena.w - 60);
        const startY = arena.y + pr.y * arena.h;
        const tx = startX + (pCx - startX) * prog;
        const ty = startY + (pCy - startY) * prog;
        const scale = Math.max(0.3, 1 - Math.max(0, prog - 0.72) * 2.5);

        ctx.save();
        ctx.translate(tx, ty);
        ctx.scale(scale, scale);
        drawPocketProtein(-12, 0, "#2563eb", true);
        drawPocketProtein(12, 0, "#7c3aed", false);
        drawDumbbell(0, 0);

        const nUb = Math.min(3, Math.floor(prog * 4));
        for (let uIdx = 0; uIdx < nUb; uIdx++) {
          ctx.fillStyle = "#facc15";
          ctx.beginPath(); ctx.arc(-12, -12 - uIdx * 6, 2.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      } else {
        const px = arena.x + pr.x * (arena.w - 60);
        const py = arena.y + pr.y * arena.h;
        drawPocketProtein(px - 16, py, "#2563eb", true);
        drawPocketProtein(px + 18, py + 10, "#7c3aed", false);
        if (isHook) {
          drawDumbbell(px - 6, py);
          drawDumbbell(px + 8, py + 10);
        }
      }
    });

    drawLegendPill(ctx, arena.x, arena.y + arena.h, arena.w, [
      { color: "#2563eb", label: "POI" },
      { color: "#7c3aed", label: "E3" },
      { color: "#16a34a", shape: "line", label: "PROTAC" },
      { color: "#d97706", shape: "sq", label: "26S" }
    ], textColor);

    // Panel 2: Live Hook-Effect Bell Curve (non-mono)
    const padL = 32, padR = 12, padT = 16, padB = 22;
    const cw = bellBox.w - padL - padR, ch = Math.max(36, bellBox.h - padT - padB);
    const ox = bellBox.x + padL, oy = bellBox.y + padT;

    [0, 50, 100].forEach(function(pct) {
      const gy = oy + ch - (pct / 100) * ch;
      ctx.strokeStyle = gridColor;
      ctx.beginPath(); ctx.moveTo(ox, gy); ctx.lineTo(ox + cw, gy); ctx.stroke();
      ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
      ctx.fillText(pct + "%", ox - 4, gy + 3);
    });
    ctx.textAlign = "left";

    ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let d = 5; d <= 100; d += 2) {
      const ptEq = computeProtacEquilibrium(d, linker);
      const px = ox + ((d - 5) / 95) * cw;
      const py = oy + ch - ptEq.theta * ch;
      if (d === 5) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    const curX = ox + ((dose - 5) / 95) * cw;
    const curY = oy + ch - eq.theta * ch;
    ctx.fillStyle = isHook ? "#ef4444" : "#d97706";
    ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(curX, curY, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
    ctx.fillText("Log [PROTAC] Dose →", ox + 4, oy + ch + 15);
      
    vlabState.hoverSolver = function(px, py) {
      if (px >= bellBox.x && px <= bellBox.x + bellBox.w && py >= bellBox.y && py <= bellBox.y + bellBox.h) {
        const dHov = Math.max(5, Math.min(100, 5 + ((px - ox) / cw) * 95));
        const hEq = computeProtacEquilibrium(dHov, linker);
        return { x: px, y: oy + ch - hEq.theta * ch, dotColor: "#16a34a", padL: bellBox.x, padR: W - (bellBox.x + bellBox.w), padT: bellBox.y, padB: H - (bellBox.y + bellBox.h), lines: ["Dose " + Math.round(dHov) + "% • Ternary = " + Math.round(hEq.theta * 100) + "%", "Cooperativity α = " + eq.alpha.toFixed(1)] };
      }
      if (px >= arena.x && px <= arena.x + arena.w && py >= arena.y && py <= arena.y + arena.h) {
        return { x: arena.x + arena.w * 0.5, y: arena.y + arena.h * 0.5, dotColor: isHook ? "#ef4444" : "#16a34a", padL: arena.x, padR: W - (arena.x + arena.w), padT: arena.y, padB: H - (arena.y + arena.h), lines: ["PROTAC Dose: " + dose + "% • Ternary: " + ternaryPct + "%", "Steady-state POI: " + Math.round(emSimState.cbPoiPct) + "% left"] };
      }
      return null;
    };
  }

  function projectComp3D(wx, wy, wz, box, yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = wx * cy + wz * sy;
    const z1 = -wx * sy + wz * cy;
    const xc = x1;
    const yc = wy * cp - z1 * sp;
    const zc = wy * sp + z1 * cp;
    const persp = 1 / Math.max(0.55, 1 - zc / 26);
    const pxPerAng = (Math.min(box.w, box.h) * 0.84) / 10.6;
    return {
      sx: box.x + box.w * 0.5 + xc * pxPerAng * persp,
      sy: box.y + box.h * 0.5 + yc * pxPerAng * persp,
      xc: xc,
      yc: yc,
      zc: zc,
      persp: persp
    };
  }

  function screenToWorldOnViewPlane(px, py, zcFixed, box, yaw, pitch) {
    const persp = 1 / Math.max(0.55, 1 - zcFixed / 26);
    const pxPerAng = (Math.min(box.w, box.h) * 0.84) / 10.6;
    const xc = (px - (box.x + box.w * 0.5)) / (pxPerAng * persp);
    const yc = (py - (box.y + box.h * 0.5)) / (pxPerAng * persp);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    // R^T inverse pitch then inverse yaw
    const x1 = xc;
    const y1 = yc * cp + zcFixed * sp;
    const z1 = -yc * sp + zcFixed * cp;
    return {
      x: Math.max(-5.0, Math.min(5.0, x1 * cy - z1 * sy)),
      y: Math.max(-5.0, Math.min(5.0, y1)),
      z: Math.max(-5.0, Math.min(5.0, x1 * sy + z1 * cy))
    };
  }

  function renderEmCompChem(ctx, W, H, textColor, gridColor) {
    if (!emSimState.ccAtoms.length) initEmCompChem();
    const mode = document.getElementById("emCompMode")?.value || "opt";
    const sys = document.getElementById("emCompSys")?.value || "water_cluster";
    const ens = document.getElementById("emCompEns")?.value || "nvt";
    const epsR = Math.max(1.0, parseFloat(document.getElementById("emCompEpsNum")?.value) || 1.0);
    const targetT = Math.max(50, Math.min(600, parseFloat(document.getElementById("emCompTempNum")?.value) || 300));
    const dtFs = Math.max(0.5, Math.min(5.0, parseFloat(document.getElementById("emCompDtNum")?.value) || 1.0));
    const showForces = document.getElementById("emCompShowForces") ? document.getElementById("emCompShowForces").checked : true;
    const showHb = document.getElementById("emCompShowHb") ? document.getElementById("emCompShowHb").checked : true;
    const showCharges = document.getElementById("emCompShowCharges") ? document.getElementById("emCompShowCharges").checked : false;
    const isNarrow = W < 460;
    const now = performance.now();
    const converged = mode === "opt" && emSimState.ccFrms < 8.0 && emSimState.ccClashes === 0;
    const nonBonded = emSimState.ccEvdw + emSimState.ccEelec;
    let liveAngleTxt = "ε = " + epsR.toFixed(1) + " • H-Bonds: " + emSimState.ccHBonds + " • Clashes: " + emSimState.ccClashes;
    if (sys === "butane" && emSimState.ccAtoms.length >= 4) {
      const phi = computeDihedralDeg(emSimState.ccAtoms[0], emSimState.ccAtoms[1], emSimState.ccAtoms[2], emSimState.ccAtoms[3]);
      const absP = Math.abs(phi);
      const conf = absP > 145 ? "anti" : (absP < 35 ? "eclipsed" : "gauche");
      liveAngleTxt = "φ(C₁–C₄) = " + phi.toFixed(0) + "° (" + conf + ") • E_tor = " + (emSimState.ccEtorsion || 0).toFixed(1) + " kJ";
    } else if (sys === "ala_dipeptide" && emSimState.ccAtoms.length >= 10) {
      const phi = computeDihedralDeg(emSimState.ccAtoms[1], emSimState.ccAtoms[3], emSimState.ccAtoms[5], emSimState.ccAtoms[7]);
      const psi = computeDihedralDeg(emSimState.ccAtoms[3], emSimState.ccAtoms[5], emSimState.ccAtoms[7], emSimState.ccAtoms[9]);
      liveAngleTxt = "φ = " + phi.toFixed(0) + "°, ψ = " + psi.toFixed(0) + "° • H-Bonds: " + emSimState.ccHBonds;
    } else if (sys === "nacl" && emSimState.ccAtoms.length >= 2) {
      const dIon = Math.hypot(emSimState.ccAtoms[1].x - emSimState.ccAtoms[0].x, emSimState.ccAtoms[1].y - emSimState.ccAtoms[0].y, emSimState.ccAtoms[1].z - emSimState.ccAtoms[0].z);
      liveAngleTxt = "r(Na⁺···Cl⁻) = " + dIon.toFixed(2) + " Å • ε = " + epsR.toFixed(1);
    }

    if (now - vlabState.lastDomSyncMs > 200 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const badge = emSimState.ccUnstable
        ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Integrator Drift (Lower Δt &amp; Perturb)</span>"
        : (mode === "opt"
          ? (converged
            ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Converged (Min. Energy)</span>"
            : '<span class="lab-status-pill warn">Relaxing Forces (||F|| = ' + emSimState.ccFrms.toFixed(1) + ")</span>")
          : '<span class="lab-status-pill ok">' + UI_ICONS.check + " " + ens.toUpperCase() + " (" + Math.round(emSimState.ccTinst) + " K • " + dtFs.toFixed(2) + " fs)</span>");

      document.getElementById("emReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Force Field (3D)</span>' + badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">' + (mode === "md" ? "E<sub>pot</sub> / E<sub>tot</sub>" : "E<sub>pot</sub>") + '</div><div class="res-metric-val">' + emSimState.ccEpot.toFixed(1) + (mode === "md" ? (" / " + emSimState.ccEtot.toFixed(1)) : "") + " kJ</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">' + (mode === "md" ? "E<sub>kin</sub>" : "||F|| / H-B") + '</div><div class="res-metric-val">' + (mode === "md" ? (emSimState.ccEkin.toFixed(1) + " kJ") : (emSimState.ccFrms.toFixed(1) + " / " + emSimState.ccHBonds)) + "</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>3D Force Field:</strong> E<sub>tot</sub> = E<sub>bond</sub> + E<sub>angle</sub> + E<sub>torsion</sub> + E<sub>LJ</sub> + E<sub>elec</sub>/ε</span>" +
        '<span class="mono">' + liveAngleTxt + " • Bond: " + emSimState.ccEbonded.toFixed(1) + " • vdW: " + emSimState.ccEvdw.toFixed(1) + " • Elec: " + emSimState.ccEelec.toFixed(1) + " kJ</span>"
      );
        const repEl = document.getElementById("emCompReplay");
      const repLbl = document.getElementById("emCompReplayLbl");
      const nFr = (emSimState.ccTrajFrames || []).length;
      if (repEl && nFr > 0) {
        repEl.max = String(nFr - 1);
        const curFr = emSimState.ccReplayIdx >= 0 ? emSimState.ccReplayIdx : (nFr - 1);
        repEl.value = String(curFr);
        if (repLbl) {
          repLbl.textContent = emSimState.ccReplayIdx >= 0
            ? ("Frame " + (curFr + 1) + "/" + nFr)
            : ("Live (" + nFr + ")");
        }
      }
    }

    syncEmStaticText(
      "compchem:" + mode + ":" + sys,
      "3D Force-Field Minimization &amp; Velocity-Verlet MD",
      "Drag atoms along the view plane like molecular tweezers, or drag empty space to orbit in 3D. In NVE mode, E_tot stays conserved at small Δt (≤ 1.5 fs) and drifts if Δt exceeds the O–H stretch stability limit (~2.9 fs).",
      "Switch to <strong>Salt Bridge</strong> in <strong>MD (NVT)</strong> and scrub <strong>Dielectric ε</strong> from <strong>1.0 (Vacuum)</strong> up to <strong>78.4 (Water)</strong> to watch Coulombic attraction weaken continuously.",
      "Try!",
      function() {
        document.getElementById("emCompMode").value = "md";
        document.getElementById("emCompMdBox").style.display = "block";
        document.getElementById("emCompSys").value = "salt_bridge";
        document.getElementById("emCompSolv").value = "vacuum";
        document.getElementById("emCompEps").value = "1.0";
        document.getElementById("emCompEpsNum").value = "1.0";
        document.getElementById("emCompEns").value = "nvt";
        document.getElementById("emCompTempWrap").style.display = "block";
        initEmCompChem(false);
        vlabState.lastDomSyncMs = 0;
        renderActiveVLab();
      }
    );

    const panelH = H - 38;
    const boxSize = isNarrow ? Math.max(110, Math.min(W - 40, Math.round((H - 134) * 0.86))) : Math.min(W * 0.48, panelH);
    const box = isNarrow
      ? { x: (W - boxSize) / 2, y: 24, w: boxSize, h: boxSize }
      : { x: 20, y: 26, w: boxSize, h: panelH };
    const gaugeY = box.y + box.h + 24;
    const gauge = isNarrow
      ? { x: 20, y: gaugeY, w: W - 40, h: Math.max(78, H - gaugeY - 8) }
      : { x: box.x + box.w + 20, y: 26, w: W - (box.x + box.w + 38), h: panelH };
      
    ctx.fillStyle = epsR >= 20 ? "rgba(56, 189, 248, 0.08)" : (epsR >= 4 ? "rgba(168, 85, 247, 0.06)" : "rgba(148, 163, 184, 0.05)");
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.strokeStyle = emSimState.ccUnstable ? "#ef4444" : gridColor;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(box.x, box.y, box.w, box.h);

    ctx.fillStyle = textColor;
    ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText(mode === "opt" ? "3D FIRE Box (Drag Atom / Orbit BG)" : ("3D " + ens.toUpperCase() + " (" + Math.round(emSimState.ccTinst) + " K • " + dtFs.toFixed(2) + " fs)"), box.x, box.y - 8);
    ctx.fillText(mode === "md" ? "Energy Conservation Trace (kJ/mol)" : "Energy & Gradient Trace", gauge.x, gauge.y - 8);

    const atoms = emSimState.ccAtoms;
    const yaw = emSimState.ccYaw || 0;
    const pitch = emSimState.ccPitch || 0;
    const proj = atoms.map(function(a) { return projectComp3D(a.x, a.y, a.z, box, yaw, pitch); });

    // Build unified Painter's Algorithm draw queue sorted back-to-front by camera z_c
    const drawQueue = [];

    if (showHb && sys !== "strained_chain") {
      for (let i = 0; i < atoms.length; i++) {
        for (let j = i + 1; j < atoms.length; j++) {
          const key = i + ":" + j;
          if (emSimState.ccExcl && emSimState.ccExcl.has(key)) continue;
          if (emSimState.ccOneFour && emSimState.ccOneFour.has(key)) continue;
          const a1 = atoms[i], a2 = atoms[j];
          if (a1.q * a2.q < -0.15 && (a1.el === "H" || a2.el === "H")) {
            const d = Math.hypot(a2.x - a1.x, a2.y - a1.y, a2.z - a1.z);
            if (d < 2.65) {
              drawQueue.push({ kind: "hb", z: 0.5 * (proj[i].zc + proj[j].zc), i: i, j: j });
            }
          }
        }
      }
    }

    emSimState.ccBonds.forEach(function(b) {
      drawQueue.push({ kind: "bond", z: 0.5 * (proj[b.a].zc + proj[b.b].zc), a: b.a, b: b.b });
    });

    atoms.forEach(function(a, idx) {
      drawQueue.push({ kind: "atom", z: proj[idx].zc, idx: idx });
    });

    drawQueue.sort(function(p, q) { return p.z - q.z; });

    const elCol = { O: [220, 38, 38], N: [37, 99, 235], H: [226, 232, 240], C: ptState.darkMode ? [56, 189, 248] : [51, 65, 85], Na: [139, 92, 246], Br: [153, 27, 27], Cl: [22, 163, 74] };
    const baseRad = { H: 6.0, O: 9.8, N: 9.8, C: 10.2, Na: 10.8, Cl: 11.4, Br: 12.2 };

    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x + 1, box.y + 1, box.w - 2, box.h - 2);
    ctx.clip();

    drawQueue.forEach(function(item) {
      const depthT = Math.max(0, Math.min(1, (item.z + 4.5) / 9.0));
      const shadeAlpha = 0.56 + 0.44 * depthT;

      if (item.kind === "hb") {
        const p1 = proj[item.i], p2 = proj[item.j];
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "rgba(6, 182, 212, " + shadeAlpha.toFixed(2) + ")";
        ctx.lineWidth = 1.8 * (0.5 * (p1.persp + p2.persp));
        ctx.beginPath(); ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.stroke();
        ctx.restore();
      } else if (item.kind === "bond") {
        const p1 = proj[item.a], p2 = proj[item.b];
        const avgPersp = 0.5 * (p1.persp + p2.persp);
        ctx.strokeStyle = ptState.darkMode ? ("rgba(203, 213, 225, " + shadeAlpha.toFixed(2) + ")") : ("rgba(51, 65, 85, " + shadeAlpha.toFixed(2) + ")");
        ctx.lineWidth = 3.6 * avgPersp;
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.stroke();
      } else {
        const idx = item.idx;
        const a = atoms[idx];
        const p = proj[idx];
        const r = (baseRad[a.el] || 9.8) * p.persp;

        if (showForces) {
          const fMag = Math.hypot(a.fx, a.fy, a.fz);
          if (fMag > 5.0) {
            const fLen = Math.min(1.6, fMag * 0.0018);
            const fTip = projectComp3D(a.x + (a.fx / fMag) * fLen, a.y + (a.fy / fMag) * fLen, a.z + (a.fz / fMag) * fLen, box, yaw, pitch);
            ctx.strokeStyle = "#ef4444";
            ctx.lineWidth = 1.9;
            ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(fTip.sx, fTip.sy); ctx.stroke();
          }
        }

        if (idx === emSimState.ccDragIdx) {
          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(p.sx, p.sy, r + 4, 0, Math.PI * 2); ctx.stroke();
        }

        const rgb = elCol[a.el] || [100, 116, 139];
        const darkMul = 0.65 + 0.35 * depthT;
        ctx.fillStyle = "rgb(" + Math.round(rgb[0] * darkMul) + "," + Math.round(rgb[1] * darkMul) + "," + Math.round(rgb[2] * darkMul) + ")";
        ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2); ctx.fill();

        // Subtle 3D specular highlight
        ctx.fillStyle = "rgba(255, 255, 255, " + (0.28 * depthT + 0.08).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(p.sx - r * 0.28, p.sy - r * 0.28, r * 0.36, 0, Math.PI * 2); ctx.fill();

        ctx.strokeStyle = ptState.darkMode ? "#0f172a" : "#334155";
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2); ctx.stroke();

        ctx.fillStyle = a.el === "H" ? "#0f172a" : "#ffffff";
        ctx.font = "700 " + Math.max(7, Math.round(8.2 * p.persp)) + "px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(a.el, p.sx, p.sy + 3);

        if (showCharges && Math.abs(a.q) >= 0.05) {
          ctx.fillStyle = a.q > 0 ? "#2563eb" : "#dc2626";
          ctx.font = "700 7.5px JetBrains Mono, monospace";
          ctx.fillText((a.q > 0 ? "+" : "") + a.q.toFixed(2), p.sx, p.sy - r - 3);
        }
        ctx.textAlign = "left";
      }
    });
      // Live Geometry Measurement Overlay (2 atoms = Distance, 3 = Angle, 4 = Dihedral)
    const sel = (emSimState.ccMeasSel || []).filter(function(idx) { return idx >= 0 && idx < atoms.length; });
    const measPill = { x: box.x + 8, y: box.y + box.h - 24, w: 72, h: 17 };
    if (sel.length > 0) {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.2;
      if (sel.length >= 2) {
        ctx.beginPath();
        sel.forEach(function(idx, k) {
          const pt = proj[idx];
          if (k === 0) ctx.moveTo(pt.sx, pt.sy); else ctx.lineTo(pt.sx, pt.sy);
        });
        ctx.stroke();
      }
      ctx.setLineDash([]);

      if (sel.length === 3) {
        const pA = proj[sel[0]], pB = proj[sel[1]], pC = proj[sel[2]];
        const ang1 = Math.atan2(pA.sy - pB.sy, pA.sx - pB.sx);
        const ang2 = Math.atan2(pC.sy - pB.sy, pC.sx - pB.sx);
        let diff = ang2 - ang1;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(pB.sx, pB.sy, 17, ang1, ang1 + diff, diff < 0);
        ctx.stroke();
      }

      sel.forEach(function(idx, k) {
        const pt = proj[idx];
        const rH = (baseRad[atoms[idx].el] || 9.8) * pt.persp + 3.5;
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(pt.sx, pt.sy, rH, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath(); ctx.arc(pt.sx + rH * 0.72, pt.sy - rH * 0.72, 6.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.font = "700 7.5px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(String(k + 1), pt.sx + rH * 0.72, pt.sy - rH * 0.72 + 2.6);
      });

      let measTxt = "Pick 2–4 atoms (" + sel.length + "/4)";
      if (sel.length === 2) {
        const a1 = atoms[sel[0]], a2 = atoms[sel[1]];
        const dist = Math.hypot(a2.x - a1.x, a2.y - a1.y, a2.z - a1.z);
        measTxt = "d(1–2) = " + dist.toFixed(3) + " Å";
      } else if (sel.length === 3) {
        const a1 = atoms[sel[0]], a2 = atoms[sel[1]], a3 = atoms[sel[2]];
        const ux = a1.x - a2.x, uy = a1.y - a2.y, uz = a1.z - a2.z;
        const vx = a3.x - a2.x, vy = a3.y - a2.y, vz = a3.z - a2.z;
        const cosT = Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / ((Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz)) || 1)));
        const deg = (Math.acos(cosT) * 180) / Math.PI;
        measTxt = "∠(1–2–3) = " + deg.toFixed(1) + "°";
      } else if (sel.length === 4) {
        const phi = computeDihedralDeg(atoms[sel[0]], atoms[sel[1]], atoms[sel[2]], atoms[sel[3]]);
        measTxt = "φ(1–4) = " + phi.toFixed(1) + "°";
      }

      ctx.font = "700 9.5px JetBrains Mono, monospace";
      const badgeW = ctx.measureText(measTxt).width + 32;
      measPill.w = Math.min(box.w - 16, badgeW);
      ctx.fillStyle = ptState.darkMode ? "rgba(15, 23, 42, 0.88)" : "rgba(255, 255, 255, 0.92)";
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(measPill.x, measPill.y, measPill.w, measPill.h, 8);
      else ctx.rect(measPill.x, measPill.y, measPill.w, measPill.h);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = textColor;
      ctx.textAlign = "left";
      ctx.fillText(measTxt + " ✕", measPill.x + 8, measPill.y + 11.5);
      ctx.restore();
    }
    ctx.restore();

    // Right Panel: Energy Decomposition Bars + Multi-Trace Plot
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(gauge.x, gauge.y, gauge.w, gauge.h);

    const bars = [
      { label: "E_bonded", val: Math.min(1, Math.abs(emSimState.ccEbonded) / 350), text: emSimState.ccEbonded.toFixed(1) + " kJ", col: "#8b5cf6" },
      { label: mode === "opt" ? "||F||" : "E_kin", val: mode === "opt" ? Math.min(1, emSimState.ccFrms / 800) : Math.min(1, emSimState.ccEkin / 120), text: mode === "opt" ? emSimState.ccFrms.toFixed(1) : (emSimState.ccEkin.toFixed(1) + " kJ"), col: mode === "opt" ? (converged ? "#16a34a" : "#ef4444") : "#16a34a" }
    ];

    let spY;
    if (isNarrow) {
      const colW = (gauge.w - 34) / 2;
      bars.forEach(function(b, idx) {
        const bx = gauge.x + 12 + idx * (colW + 10);
        const by = gauge.y + 13;
        ctx.fillStyle = textColor;
        ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
        ctx.fillText(b.label + ": " + b.text, bx, by);
        ctx.fillStyle = gridColor;
        ctx.fillRect(bx, by + 4, colW, 5);
        ctx.fillStyle = b.col;
        ctx.fillRect(bx, by + 4, Math.max(4, colW * b.val), 5);
      });
      spY = gauge.y + 28;
    } else {
      const barGapEff = 33;
      bars.forEach(function(b, idx) {
        const by = gauge.y + 12 + idx * barGapEff;
        const bw = gauge.w - 24;
        ctx.fillStyle = textColor;
        ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText(b.label + ": " + b.text, gauge.x + 12, by);
        ctx.fillStyle = gridColor;
        ctx.fillRect(gauge.x + 12, by + 4, bw, 6);
        ctx.fillStyle = b.col;
        ctx.fillRect(gauge.x + 12, by + 4, Math.max(4, bw * b.val), 6);
      });
      spY = gauge.y + 12 + bars.length * barGapEff + 4;
    }

    const spX = gauge.x + 12;
    const spW = gauge.w - 24, spH = Math.max(24, gauge.y + gauge.h - spY - 16);
    ctx.strokeStyle = gridColor;
    ctx.strokeRect(spX, spY, spW, spH);
    const hist = emSimState.ccHistory;
    if (hist.length >= 2) {
      let minV = Infinity, maxV = -Infinity;
      hist.forEach(function(pt) {
        const vals = mode === "md" ? [pt.ep, pt.ek, pt.et] : [pt.ep];
        vals.forEach(function(v) {
          if (Number.isFinite(v)) {
            if (v < minV) minV = v;
            if (v > maxV) maxV = v;
          }
        });
      });
      if (!Number.isFinite(minV) || maxV - minV < 5) { minV = (Number.isFinite(minV) ? minV : 0) - 5; maxV = minV + 10; }

      function plotSeries(key, col, dashed) {
        ctx.save();
        if (dashed) ctx.setLineDash([4, 3]);
        ctx.strokeStyle = col;
        ctx.lineWidth = dashed ? 1.5 : 1.9;
        ctx.beginPath();
        hist.forEach(function(pt, i) {
          const px = spX + (i / Math.max(1, hist.length - 1)) * spW;
          const v = Number.isFinite(pt[key]) ? pt[key] : maxV;
          const py = spY + spH - ((v - minV) / (maxV - minV)) * (spH - 8) - 4;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.restore();
      }

      plotSeries("ep", "#2563eb", false);
      if (mode === "md") {
        plotSeries("ek", "#16a34a", false);
        plotSeries("et", "#f59e0b", true);
      }
    }
    ctx.fillStyle = textColor;
    ctx.font = "600 8.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText(mode === "md" ? (isNarrow ? "E_pot (blue), E_kin (grn), E_tot (amb)" : "E_pot (blue), E_kin (green), E_tot (amber)") : "E_pot convergence trace (kJ/mol)", spX + 2, spY + spH + 11);

    vlabState.hoverSolver = function(px, py) {
      if (px < box.x || px > box.x + box.w || py < box.y || py > box.y + box.h) return null;
      let bestIdx = -1, bestZ = -Infinity;
      for (let i = 0; i < atoms.length; i++) {
        const d = Math.hypot(px - proj[i].sx, py - proj[i].sy);
        if (d < 20 && proj[i].zc > bestZ) { bestZ = proj[i].zc; bestIdx = i; }
      }
      if (bestIdx < 0) return null;
      const best = atoms[bestIdx];
      const fMag = Math.hypot(best.fx, best.fy, best.fz);
      return {
        x: proj[bestIdx].sx, y: proj[bestIdx].sy, dotColor: "#ef4444", padL: box.x, padR: W - (box.x + box.w), padT: box.y, padB: H - (box.y + box.h),
        lines: ["Atom: " + best.el + " (q=" + (best.q > 0 ? "+" : "") + best.q + ") — Drag atom", "||F|| = " + fMag.toFixed(1) + " kJ/(mol·Å) • z=" + best.z.toFixed(2) + " Å"]
      };
    };

    vlabState.dragSolver = function(px, py, isStart) {
      if (isStart) {
        if (px < box.x || px > box.x + box.w || py < box.y || py > box.y + box.h) return false;
        let bestIdx = -1, bestZ = -Infinity;
        for (let i = 0; i < atoms.length; i++) {
          const d = Math.hypot(px - proj[i].sx, py - proj[i].sy);
          if (d < 24 && proj[i].zc > bestZ) { bestZ = proj[i].zc; bestIdx = i; }
        }
        if (bestIdx >= 0) {
          emSimState.ccDragIdx = bestIdx;
          emSimState.ccDragZc = proj[bestIdx].zc;
          emSimState.ccOrbiting = false;
          return true;
        }
        emSimState.ccDragIdx = -1;
        emSimState.ccOrbiting = true;
        emSimState.ccOrbitX = px;
        emSimState.ccOrbitY = py;
        return true;
      }
      if (emSimState.ccDragIdx >= 0 && atoms[emSimState.ccDragIdx]) {
        const a = atoms[emSimState.ccDragIdx];
        const worldPos = screenToWorldOnViewPlane(px, py, emSimState.ccDragZc, box, yaw, pitch);
        a.x = worldPos.x; a.y = worldPos.y; a.z = worldPos.z;
        a.vx = 0; a.vy = 0; a.vz = 0;
        stepEmCompChem(0);
        renderActiveVLab();
        return true;
      }
      if (emSimState.ccOrbiting) {
        emSimState.ccYaw += (px - emSimState.ccOrbitX) * 0.012;
        emSimState.ccPitch = Math.max(-1.35, Math.min(1.35, emSimState.ccPitch + (py - emSimState.ccOrbitY) * 0.012));
        emSimState.ccOrbitX = px;
        emSimState.ccOrbitY = py;
        renderActiveVLab();
        return true;
      }
      return false;
    };
      vlabState.clickSolver = function(px, py) {
      if (px < box.x || px > box.x + box.w || py < box.y || py > box.y + box.h) return;
      if (sel.length > 0 && px >= measPill.x - 8 && px <= measPill.x + Math.max(44, measPill.w) + 8 && py >= measPill.y - 12 && py <= measPill.y + measPill.h + 10) {
        emSimState.ccMeasSel = [];
        vlabState.hoverPt = null;
        renderActiveVLab();
        return;
      }
      let bestIdx = -1, bestZ = -Infinity;
      for (let i = 0; i < atoms.length; i++) {
        const d = Math.hypot(px - proj[i].sx, py - proj[i].sy);
        if (d < 24 && proj[i].zc > bestZ) { bestZ = proj[i].zc; bestIdx = i; }
      }
      if (bestIdx >= 0) {
        const cur = emSimState.ccMeasSel || [];
        const existingPos = cur.indexOf(bestIdx);
        if (existingPos >= 0) cur.splice(existingPos, 1);
        else if (cur.length >= 4) emSimState.ccMeasSel = [bestIdx];
        else cur.push(bestIdx);
        if (cur.length < 4 && existingPos < 0 && emSimState.ccMeasSel !== cur) emSimState.ccMeasSel = cur;
      } else {
        emSimState.ccMeasSel = [];
      }
      renderActiveVLab();
    };
  }

  function renderEmergingLab(ctx, W, H, textColor, gridColor) {
    const sub = vlabState.emSub || "compchem";
    if (sub === "nano") { renderEmNano(ctx, W, H, textColor, gridColor); return; }
    if (sub === "greenchem") { renderEmGreen(ctx, W, H, textColor, gridColor); return; }
    if (sub === "chembio") { renderEmChemBio(ctx, W, H, textColor, gridColor); return; }
    renderEmCompChem(ctx, W, H, textColor, gridColor);
  }

  const bioVizState = {
    ready: false,
    lastSub: "",
    lastMutAnomer: "",
    carbT: 0,
    carbSugars: [],
    carbEnzs: [],
    carbMuts: [],
    lipidsTop: [],
    lipidsBot: [],
    lipWaters: [],
    lipProbes: [],
    enzMols: [],
    enzSubs: [],
    enzInhs: [],
    enzProds: [],
    naTemp: 55,
    naDir: 1,
    naAutoSweep: true
  };

  function initBioViz() {
    bioVizState.ready = true;
    bioVizState.lastSub = vlabState.bioSub || "carbs";
    bioVizState.carbT = 0;

    bioVizState.carbSugars = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i * 2.15) % (Math.PI * 2);
      bioVizState.carbSugars.push({
        x: 0.14 + ((i * 0.25) % 0.72),
        y: 0.18 + ((i * 0.31) % 0.56),
        vx: Math.cos(ang) * 0.075,
        vy: Math.sin(ang) * 0.075,
        cleaved: false,
        flash: 0
      });
    }

    bioVizState.carbEnzs = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i * 1.65 + 0.4) % (Math.PI * 2);
      bioVizState.carbEnzs.push({
        x: 0.16 + ((i * 0.19) % 0.68),
        y: 0.22 + ((i * 0.29) % 0.54),
        vx: Math.cos(ang) * 0.15,
        vy: Math.sin(ang) * 0.15
      });
    }

    const initAnomer = document.getElementById("bioMutAnomer")?.value || "alpha";
    bioVizState.carbMuts = [];
    for (let i = 0; i < 10; i++) {
      const ang = (i * 2.0 + 0.3) % (Math.PI * 2);
      bioVizState.carbMuts.push({
        x: 0.12 + ((i * 0.23) % 0.76),
        y: 0.18 + ((i * 0.27) % 0.58),
        vx: Math.cos(ang) * 0.09,
        vy: Math.sin(ang) * 0.09,
        form: initAnomer,
        openTimer: 0,
        nextFlipIn: 0.45 + i * 0.28,
        flipSeq: i
      });
    }

    bioVizState.lipidsTop = [];
    bioVizState.lipidsBot = [];
    for (let i = 0; i < 12; i++) {
      bioVizState.lipidsTop.push({ xFrac: (i + 0.5) / 12, phase: i * 0.62, dir: 1 });
      bioVizState.lipidsBot.push({ xFrac: (i + 0.5) / 12, phase: i * 0.78 + 1.1, dir: -1 });
    }
    bioVizState.lipWaters = [];
    for (let i = 0; i < 12; i++) {
      const isTop = i < 6;
      bioVizState.lipWaters.push({
        x: 0.08 + ((i * 0.17) % 0.84),
        y: isTop ? (0.06 + (i % 3) * 0.04) : (0.84 + (i % 3) * 0.04),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.09),
        vy: ((i % 3 === 0 ? 1 : -1) * 0.05),
        top: isTop
      });
    }
    bioVizState.lipProbes = [];
    for (let i = 0; i < 4; i++) {
      bioVizState.lipProbes.push({
        x: 0.18 + i * 0.21,
        y: i % 2 === 0 ? 0.10 : 0.90,
        vx: ((i % 2 === 0 ? 1 : -1) * 0.06),
        vy: (i % 2 === 0 ? 0.16 : -0.16)
      });
    }

    bioVizState.enzMols = [
      { x: 0.28, y: 0.30, vx: 0.03, vy: 0.02, state: "free", timer: 0, rState: 0, flash: 0 },
      { x: 0.68, y: 0.32, vx: -0.03, vy: 0.025, state: "free", timer: 0, rState: 0, flash: 0 },
      { x: 0.30, y: 0.66, vx: 0.025, vy: -0.03, state: "free", timer: 0, rState: 0, flash: 0 },
      { x: 0.68, y: 0.66, vx: -0.025, vy: -0.025, state: "free", timer: 0, rState: 0, flash: 0 }
    ];
    bioVizState.enzSubs = [];
    for (let i = 0; i < 14; i++) {
      const ang = (i * 1.9) % (Math.PI * 2);
      bioVizState.enzSubs.push({
        x: 0.1 + ((i * 0.29) % 0.8),
        y: 0.14 + ((i * 0.37) % 0.68),
        vx: Math.cos(ang) * 0.17,
        vy: Math.sin(ang) * 0.17,
        dockedTo: -1
      });
    }
    bioVizState.enzInhs = [];
    for (let i = 0; i < 10; i++) {
      const ang = (i * 2.4 + 0.7) % (Math.PI * 2);
      bioVizState.enzInhs.push({
        x: 0.14 + ((i * 0.21) % 0.72),
        y: 0.16 + ((i * 0.33) % 0.64),
        vx: Math.cos(ang) * 0.15,
        vy: Math.sin(ang) * 0.15,
        dockedTo: -1
      });
    }
    bioVizState.enzProds = [];
    for (let i = 0; i < 12; i++) {
      bioVizState.enzProds.push({ x: 0.5, y: 0.5, vx: 0.1, vy: -0.1, life: 0 });
    }

    bioVizState.naTemp = 50;
    bioVizState.naDir = 1;
    bioVizState.naAutoSweep = true;
    bioVizState.beRotorAng = 0;
    bioVizState.beElectrons = [];
    for (let i = 0; i < 10; i++) {
      bioVizState.beElectrons.push({ s: i / 10 });
    }
    bioVizState.beProtons = [];
    for (let i = 0; i < 18; i++) {
      bioVizState.beProtons.push({
        lane: i % 4, // 0=CI, 1=CIII, 2=CIV, 3=Synthase/Uncoupler
        life: (i * 0.14) % 1,
        xOff: ((i % 3) - 1) * 0.014
      });
    }
    bioVizState.beMols = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i * 1.9) % (Math.PI * 2);
      bioVizState.beMols.push({
        x: 0.12 + ((i * 0.23) % 0.76),
        y: 0.18 + ((i * 0.29) % 0.54),
        vx: Math.cos(ang) * 0.11,
        vy: Math.sin(ang) * 0.11,
        reacted: false,
        flash: 0
      });
    }
  }

  function stepBioViz(dt) {
    const sub = vlabState.bioSub || "carbs";
    if (!bioVizState.ready || bioVizState.lastSub !== sub) initBioViz();

    if (sub === "carbs") {
      const p = getBioCarbParams();
      const tScale = 0.65 + ((p.tempC - 15) / 40) * 1.15;

      if (p.mode === "mutarotation") {
        const maxCycle = Math.max(2, Math.min(120, p.tHalf * 4.5));
        bioVizState.carbT += dt * (maxCycle / 9);
        const curAn = document.getElementById("bioMutAnomer")?.value || "alpha";
        if (bioVizState.lastMutAnomer && bioVizState.lastMutAnomer !== curAn) {
          bioVizState.carbMuts.forEach(function(m, idx) {
            m.form = curAn; m.openTimer = 0; m.nextFlipIn = 0.45 + idx * 0.28;
          });
        }
        bioVizState.lastMutAnomer = curAn;
        const flipRate = Math.min(2.4, 0.28 + p.kCur * 2.2);
        bioVizState.carbMuts.forEach(function(m, idx) {
          m.x += m.vx * tScale * dt;
          m.y += m.vy * tScale * dt;
          if (m.x < 0.10) { m.x = 0.10; m.vx = Math.abs(m.vx); }
          if (m.x > 0.90) { m.x = 0.90; m.vx = -Math.abs(m.vx); }
          if (m.y < 0.14) { m.y = 0.14; m.vy = Math.abs(m.vy); }
          if (m.y > 0.78) { m.y = 0.78; m.vy = -Math.abs(m.vy); }

          if (m.form === "open") {
            m.openTimer -= dt;
            if (m.openTimer <= 0) {
              m.flipSeq = (m.flipSeq || 0) + 1;
              const chooseBeta = ((m.flipSeq * 37 + idx * 19) % 100) < 64;
              m.form = chooseBeta ? "beta" : "alpha";
              m.nextFlipIn = (m.form === "alpha" ? 1.7 : 3.0) + (idx % 4) * 0.45;
            }
          } else {
            m.nextFlipIn -= dt * flipRate;
            if (m.nextFlipIn <= 0) {
              m.form = "open";
              m.openTimer = 0.28;
            }
          }
        });
        return;
      }

      const dose = Math.max(0.5, parseFloat(document.getElementById("bioCarbEnzDose")?.value) || 2.0);
      const nEnz = Math.max(2, Math.min(8, Math.round(dose * 0.85)));
      bioVizState.carbT += dt * 3.2;
      if (bioVizState.carbT > 40) {
        bioVizState.carbT = 0;
        bioVizState.carbSugars.forEach(function(s) { s.cleaved = false; s.flash = 0; });
      }
      const maxCleaved = Math.round((1 - Math.exp(-p.kCur * bioVizState.carbT)) * bioVizState.carbSugars.length);
      let curCleaved = bioVizState.carbSugars.filter(function(s) { return s.cleaved; }).length;

      for (let i = 0; i < nEnz; i++) {
        const e = bioVizState.carbEnzs[i];
        e.x += e.vx * tScale * dt;
        e.y += e.vy * tScale * dt;
        if (e.x < 0.08) { e.x = 0.08; e.vx = Math.abs(e.vx); }
        if (e.x > 0.92) { e.x = 0.92; e.vx = -Math.abs(e.vx); }
        if (e.y < 0.14) { e.y = 0.14; e.vy = Math.abs(e.vy); }
        if (e.y > 0.78) { e.y = 0.78; e.vy = -Math.abs(e.vy); }
      }

      bioVizState.carbSugars.forEach(function(s) {
        s.x += s.vx * tScale * dt;
        s.y += s.vy * tScale * dt;
        if (s.x < 0.10) { s.x = 0.10; s.vx = Math.abs(s.vx); }
        if (s.x > 0.90) { s.x = 0.90; s.vx = -Math.abs(s.vx); }
        if (s.y < 0.16) { s.y = 0.16; s.vy = Math.abs(s.vy); }
        if (s.y > 0.78) { s.y = 0.78; s.vy = -Math.abs(s.vy); }
        if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 1.8);

        if (!s.cleaved && curCleaved <= maxCleaved) {
          for (let i = 0; i < nEnz; i++) {
            const e = bioVizState.carbEnzs[i];
            if (Math.hypot(s.x - e.x, s.y - e.y) < 0.085) {
              s.cleaved = true;
              s.flash = 1.0;
              curCleaved++;
              break;
            }
          }
        }
      });
      return;
    }

    if (sub === "lipids") {
      const chain = parseInt(document.getElementById("bioLipChain").value, 10) || 16;
      const db = parseInt(document.getElementById("bioLipDb").value, 10) || 0;
      const chol = Math.max(0, Math.min(45, parseFloat(document.getElementById("bioLipCholNum").value) || 0));
      const tCur = parseFloat(document.getElementById("bioLipTempNum").value) || 37;
      const baseTm = ({ 12: -2.0, 14: 24.0, 16: 41.5, 18: 55.0, 20: 66.0 }[chain] || 41.5) - (db === 1 ? 43 : (db === 2 ? 68 : 0)) - chol * 0.14;
      const dHvH = Math.max(18, (320 - db * 75) * Math.exp(-chol / 20)) * 1000;
      const fCur = 1 / (1 + Math.exp((dHvH / 8.3144626) * (1 / (tCur + 273.15) - 1 / (baseTm + 273.15))));
      const wiggle = (0.18 + fCur * 1.35) * (1 - chol * 0.011);
      const latSpd = (0.004 + fCur * 0.09) * (1 - chol * 0.012);

      bioVizState.lipidsTop.forEach(function(lp) {
        lp.phase += dt * (1.1 + wiggle * 4.2);
        lp.xFrac = (lp.xFrac + lp.dir * latSpd * dt + 1) % 1;
      });
      bioVizState.lipidsBot.forEach(function(lp) {
        lp.phase += dt * (1.1 + wiggle * 4.2);
        lp.xFrac = (lp.xFrac + lp.dir * latSpd * dt + 1) % 1;
      });
      bioVizState.lipWaters.forEach(function(w) {
        w.x += w.vx * (0.6 + fCur) * dt;
        w.y += w.vy * (0.6 + fCur) * dt;
        if (w.x < 0.06) { w.x = 0.06; w.vx = Math.abs(w.vx); }
        if (w.x > 0.94) { w.x = 0.94; w.vx = -Math.abs(w.vx); }
        if (w.top) {
          if (w.y < 0.05) { w.y = 0.05; w.vy = Math.abs(w.vy); }
          if (w.y > 0.19) { w.y = 0.19; w.vy = -Math.abs(w.vy); }
        } else {
          if (w.y < 0.81) { w.y = 0.81; w.vy = Math.abs(w.vy); }
          if (w.y > 0.95) { w.y = 0.95; w.vy = -Math.abs(w.vy); }
        }
      });
      bioVizState.lipProbes.forEach(function(pr) {
        pr.x += pr.vx * dt;
        pr.y += pr.vy * (0.4 + fCur * 0.8) * dt;
        if (pr.x < 0.08) { pr.x = 0.08; pr.vx = Math.abs(pr.vx); }
        if (pr.x > 0.92) { pr.x = 0.92; pr.vx = -Math.abs(pr.vx); }
        if (fCur > 0.55) {
          if (pr.y < 0.06) { pr.y = 0.06; pr.vy = Math.abs(pr.vy); }
          if (pr.y > 0.94) { pr.y = 0.94; pr.vy = -Math.abs(pr.vy); }
        } else {
          if (pr.y > 0.20 && pr.y < 0.50) { pr.y = 0.20; pr.vy = -Math.abs(pr.vy); }
          else if (pr.y < 0.80 && pr.y >= 0.50) { pr.y = 0.80; pr.vy = Math.abs(pr.vy); }
          if (pr.y < 0.06) { pr.y = 0.06; pr.vy = Math.abs(pr.vy); }
          if (pr.y > 0.94) { pr.y = 0.94; pr.vy = -Math.abs(pr.vy); }
        }
      });
      return;
    }

    if (sub === "enzymes") {
      const inhType = document.getElementById("bioEnzInhType").value;
      const vmax = parseFloat(document.getElementById("bioEnzVmaxNum").value) || 100;
      const km = parseFloat(document.getElementById("bioEnzKmNum").value) || 2.0;
      const inhRatio = inhType === "none" ? 0 : (parseFloat(document.getElementById("bioEnzInhRatioNum").value) || 0);
      const nH = Math.max(0.3, Math.min(3.0, parseFloat(document.getElementById("bioEnzHill").value) || 1.0));
      const isHill = Math.abs(nH - 1.0) > 0.05;
      const nInhActive = inhType === "none" ? 0 : Math.min(10, Math.round(inhRatio * 2));
      const turnRate = 0.55 + (vmax / 100) * 0.9;

      bioVizState.enzMols.forEach(function(e) {
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.x < 0.16) { e.x = 0.16; e.vx = Math.abs(e.vx); }
        if (e.x > 0.84) { e.x = 0.84; e.vx = -Math.abs(e.vx); }
        if (e.y < 0.22) { e.y = 0.22; e.vy = Math.abs(e.vy); }
        if (e.y > 0.72) { e.y = 0.72; e.vy = -Math.abs(e.vy); }
        if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 2.2);

        if (e.state === "es") {
          e.timer += dt * turnRate;
          if (isHill) e.rState = Math.min(1, e.rState + dt * 2.4);
          if (e.timer >= 1.0) {
            e.timer = 0;
            e.state = "free";
            e.flash = 1.0;
            bioVizState.enzSubs.forEach(function(s) {
              if (s.dockedTo === bioVizState.enzMols.indexOf(e)) {
                s.dockedTo = -1;
                s.x = Math.max(0.10, e.x - 0.12);
              }
            });
            for (let p = 0; p < bioVizState.enzProds.length; p++) {
              const pr = bioVizState.enzProds[p];
              if (pr.life <= 0) {
                pr.x = e.x + 0.05; pr.y = e.y; pr.life = 1.0;
                pr.vx = 0.14; pr.vy = (p % 2 === 0 ? -0.09 : 0.09);
                break;
              }
            }
          }
        } else if (e.state === "inh_comp" || e.state === "inh_uncomp" || e.state === "inh_allo") {
          e.timer += dt * 0.65;
          if (e.timer >= 1.0) {
            e.timer = 0;
            const myIdx = bioVizState.enzMols.indexOf(e);
            bioVizState.enzInhs.forEach(function(inh) {
              if (inh.dockedTo === myIdx) { inh.dockedTo = -1; inh.x = Math.max(0.08, e.x - 0.11); }
            });
            bioVizState.enzSubs.forEach(function(s) {
              if (s.dockedTo === myIdx) { s.dockedTo = -1; s.x = Math.min(0.90, e.x + 0.11); }
            });
            e.state = "free";
          }
        } else {
          if (isHill) e.rState = Math.max(0, e.rState - dt * 1.2);
        }
      });

      const kmCaptureR = Math.max(0.045, 0.092 - (km / 15) * 0.036);
      bioVizState.enzSubs.forEach(function(s) {
        if (s.dockedTo >= 0) {
          const host = bioVizState.enzMols[s.dockedTo];
          s.x = host.x + 0.032; s.y = host.y;
          return;
        }
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.x < 0.08) { s.x = 0.08; s.vx = Math.abs(s.vx); }
        if (s.x > 0.92) { s.x = 0.92; s.vx = -Math.abs(s.vx); }
        if (s.y < 0.12) { s.y = 0.12; s.vy = Math.abs(s.vy); }
        if (s.y > 0.78) { s.y = 0.78; s.vy = -Math.abs(s.vy); }

        for (let eIdx = 0; eIdx < bioVizState.enzMols.length; eIdx++) {
          const e = bioVizState.enzMols[eIdx];
          if (e.state === "free") {
            const capR = kmCaptureR * (isHill ? (nH > 1 ? 0.85 + 0.55 * e.rState : 1.15 - 0.35 * e.rState) : 1.0);
            if (Math.hypot(s.x - (e.x + 0.035), s.y - e.y) < capR) {
              e.state = "es"; e.timer = 0; s.dockedTo = eIdx;
              break;
            }
          }
        }
      });

      for (let i = 0; i < nInhActive; i++) {
        const inh = bioVizState.enzInhs[i];
        if (inh.dockedTo >= 0) {
          const host = bioVizState.enzMols[inh.dockedTo];
          if (host.state === "inh_comp") { inh.x = host.x + 0.032; inh.y = host.y; }
          else if (host.state === "inh_uncomp") { inh.x = host.x + 0.056; inh.y = host.y; }
          else { inh.x = host.x - 0.048; inh.y = host.y; }
          continue;
        }
        inh.x += inh.vx * dt; inh.y += inh.vy * dt;
        if (inh.x < 0.08) { inh.x = 0.08; inh.vx = Math.abs(inh.vx); }
        if (inh.x > 0.92) { inh.x = 0.92; inh.vx = -Math.abs(inh.vx); }
        if (inh.y < 0.12) { inh.y = 0.12; inh.vy = Math.abs(inh.vy); }
        if (inh.y > 0.78) { inh.y = 0.78; inh.vy = -Math.abs(inh.vy); }

        for (let eIdx = 0; eIdx < bioVizState.enzMols.length; eIdx++) {
          const e = bioVizState.enzMols[eIdx];
          if (inhType === "comp" && e.state === "free" && Math.hypot(inh.x - (e.x + 0.035), inh.y - e.y) < 0.075) {
            e.state = "inh_comp"; e.timer = 0; inh.dockedTo = eIdx; break;
          } else if (inhType === "uncomp" && e.state === "es" && Math.hypot(inh.x - (e.x + 0.045), inh.y - e.y) < 0.085) {
            e.state = "inh_uncomp"; e.timer = 0; inh.dockedTo = eIdx; break;
          } else if ((inhType === "noncomp" || inhType === "mixed") && e.state === "free" && Math.hypot(inh.x - (e.x - 0.045), inh.y - e.y) < 0.080) {
            e.state = "inh_allo"; e.timer = 0; inh.dockedTo = eIdx; break;
          }
        }
      }

      bioVizState.enzProds.forEach(function(p) {
        if (p.life > 0) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.life = Math.max(0, p.life - dt * 0.9);
        }
      });
      return;
    }

    if (sub === "bioenergetics") {
      const be = computeBioenergeticsState();
      if (be.mode === "coupled") {
        const canReact = be.dgNet < 0;
        bioVizState.beMols.forEach(function(m) {
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.x < 0.08) { m.x = 0.08; m.vx = Math.abs(m.vx); }
          if (m.x > 0.92) { m.x = 0.92; m.vx = -Math.abs(m.vx); }
          if (m.y < 0.16) { m.y = 0.16; m.vy = Math.abs(m.vy); }
          if (m.y > 0.74) { m.y = 0.74; m.vy = -Math.abs(m.vy); }
          if (m.flash > 0) m.flash = Math.max(0, m.flash - dt * 1.4);
          if (canReact && Math.hypot(m.x - 0.5, m.y - 0.46) < 0.115) {
            if (!m.reacted) { m.reacted = true; m.flash = 1.0; }
          } else if (m.x < 0.15 || m.x > 0.85 || !canReact) {
            m.reacted = false;
          }
        });
        return;
      }

      const stopStage = (be.donor === "nadh" && be.agent === "rotenone") ? 0
        : (be.agent === "antimycin" ? 1 : (be.agent === "cyanide" ? 2 : 3));
      const stopFrac = stopStage === 0 ? 0.12 : (stopStage === 1 ? 0.49 : (stopStage === 2 ? 0.86 : 1.0));
      const startFrac = be.donor === "nadh" ? 0.0 : 0.22;
      const eSpd = be.etcBlocked ? 0.04 : (be.oligomycin ? 0.05 : 0.22 * Math.min(1.6, be.o2Rate));
      bioVizState.beElectrons.forEach(function(el) {
        el.s += eSpd * dt;
        if (el.s > stopFrac) el.s = startFrac;
        if (el.s < startFrac) el.s = startFrac;
      });
      if (!be.uncoupled && !be.oligomycin && !be.etcBlocked && be.pmfMv > 60) {
        bioVizState.beRotorAng = (bioVizState.beRotorAng + dt * (1.2 + be.pmfMv * 0.014)) % (Math.PI * 2);
      }
      const pSpd = be.uncoupled ? 0.72 : (be.etcBlocked ? 0.06 : 0.38);
      bioVizState.beProtons.forEach(function(pr) {
        pr.life = (pr.life + dt * pSpd) % 1;
      });
      return;
    }
      
    if (bioVizState.naAutoSweep) {
      const gc = Math.max(20, Math.min(80, parseFloat(document.getElementById("bioNaGcNum").value) || 52));
      const saltMm = Math.max(10, parseFloat(document.getElementById("bioNaSalt").value) || 150);
      const bp = Math.max(12, parseFloat(document.getElementById("bioNaLen").value) || 40);
      const form = Math.max(0, Math.min(50, parseFloat(document.getElementById("bioNaForm").value) || 0));
      const tm = 81.5 + 16.6 * Math.log10(saltMm / 1000) + 0.41 * gc - 500 / bp - 0.63 * form;
      const minScan = Math.max(20, tm - 22), maxScan = Math.min(105, tm + 18);
      bioVizState.naTemp += bioVizState.naDir * dt * 7.5;
      if (bioVizState.naTemp >= maxScan) { bioVizState.naTemp = maxScan; bioVizState.naDir = -1; }
      if (bioVizState.naTemp <= minScan) { bioVizState.naTemp = minScan; bioVizState.naDir = 1; }
    }
  }

  function drawHaworthRing(ctx, x, y, r, strokeCol, fillCol) {
    ctx.strokeStyle = strokeCol;
    ctx.fillStyle = fillCol;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const vx = x + Math.cos(a) * r, vy = y + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawPerspectiveHaworth(ctx, x, y, r, anomer, strokeCol, fillCol) {
    const c1 = [x + r * 1.04, y];
    const c2 = [x + r * 0.54, y + r * 0.56];
    const c3 = [x - r * 0.54, y + r * 0.56];
    const c4 = [x - r * 1.04, y];
    const c5 = [x - r * 0.50, y - r * 0.52];
    const o5 = [x + r * 0.50, y - r * 0.52];

    ctx.save();
    ctx.fillStyle = fillCol;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(c1[0], c1[1]);
    ctx.lineTo(c2[0], c2[1]);
    ctx.lineTo(c3[0], c3[1]);
    ctx.lineTo(c4[0], c4[1]);
    ctx.lineTo(c5[0], c5[1]);
    ctx.lineTo(o5[0], o5[1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Thickened front C2–C3 perspective edge
    ctx.lineWidth = 3.0;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(c2[0], c2[1]);
    ctx.lineTo(c3[0], c3[1]);
    ctx.stroke();

    // C6 CH2OH flagpole up on C5
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(c5[0], c5[1]);
    ctx.lineTo(c5[0] - 1.5, c5[1] - r * 0.68);
    ctx.stroke();
    ctx.fillStyle = strokeCol;
    ctx.beginPath();
    ctx.arc(c5[0] - 1.5, c5[1] - r * 0.68, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Ring oxygen atom at back-right
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(o5[0], o5[1], 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Anomeric C1–OH (axial down for alpha, equatorial up for beta)
    const isAlpha = anomer === "alpha";
    const ohX = c1[0] + (isAlpha ? 0.5 : 2.0);
    const ohY = c1[1] + (isAlpha ? r * 0.72 : -r * 0.72);
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(c1[0], c1[1]);
    ctx.lineTo(ohX, ohY);
    ctx.stroke();
    ctx.fillStyle = isAlpha ? "#dc2626" : "#2563eb";
    ctx.beginPath();
    ctx.arc(ohX, ohY, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGlassTestTube(ctx, tx, ty, tw, th, liqFill, strokeCol, fillFrac) {
    const r = tw * 0.5;
    const cylBot = ty + th - r;
    const liqY = ty + th * (1 - Math.max(0.15, Math.min(0.88, fillFrac)));

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx, cylBot);
    ctx.arc(tx + r, cylBot, r, Math.PI, 0, true);
    ctx.lineTo(tx + tw, ty);
    ctx.closePath();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = liqFill;
    ctx.beginPath();
    ctx.moveTo(tx - 2, liqY);
    ctx.quadraticCurveTo(tx + r, liqY + 4, tx + tw + 2, liqY);
    ctx.lineTo(tx + tw + 2, ty + th + 4);
    ctx.lineTo(tx - 2, ty + th + 4);
    ctx.closePath();
    ctx.fill();

    // Concave meniscus highlight & glass glare
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tx + 2, liqY);
    ctx.quadraticCurveTo(tx + r, liqY + 4, tx + tw - 2, liqY);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tx + 5, ty + 8);
    ctx.lineTo(tx + 5, cylBot - 4);
    ctx.stroke();
    ctx.restore();

    // Tube outline + flared top rim
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tx - 3, ty);
    ctx.lineTo(tx, ty + 3);
    ctx.lineTo(tx, cylBot);
    ctx.arc(tx + r, cylBot, r, Math.PI, 0, true);
    ctx.lineTo(tx + tw, ty + 3);
    ctx.lineTo(tx + tw + 3, ty);
    ctx.stroke();
    ctx.restore();
  }

  function drawLegendStrip(ctx, x, y, w, items, textColor) {
    ctx.save();
    ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    let cx = x + 6;
    items.forEach(function(it) {
      const labelW = ctx.measureText(it.label).width;
      const itemW = (it.shape === "line" ? 13 : 10) + labelW;
      if (cx + itemW > x + w - 2) return;
      ctx.fillStyle = it.color;
      if (it.shape === "sq") {
        ctx.fillRect(cx, y - 3.5, 7, 7);
        if (it.stroke) {
          ctx.strokeStyle = it.stroke;
          ctx.lineWidth = 1.1;
          ctx.strokeRect(cx, y - 3.5, 7, 7);
        }
      } else if (it.shape === "line") {
        ctx.strokeStyle = it.color; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + 10, y); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(cx + 3.5, y, 3.6, 0, Math.PI * 2); ctx.fill();
        if (it.stroke) {
          ctx.strokeStyle = it.stroke;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }
      ctx.fillStyle = textColor;
      ctx.fillText(it.label, cx + (it.shape === "line" ? 13 : 10), y + 0.5);
      cx += itemW + 8;
    });
    ctx.restore();
  }

  function drawLegendPill(ctx, x, bottomY, maxW, items, textColor) {
    ctx.save();
    ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
    let totalW = 16;
    items.forEach(function(it, idx) {
      totalW += (it.shape === "line" ? 13 : 10) + ctx.measureText(it.label).width + (idx < items.length - 1 ? 8 : 0);
    });
    const pillW = Math.min(maxW - 14, Math.ceil(totalW));
    const pillH = 18;
    const px = x + 6;
    const py = bottomY - pillH - 5;
    ctx.fillStyle = ptState.darkMode ? "rgba(15, 23, 42, 0.56)" : "rgba(255, 255, 255, 0.58)";
    ctx.strokeStyle = ptState.darkMode ? "rgba(148, 163, 184, 0.22)" : "rgba(100, 116, 139, 0.20)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(px, py, pillW, pillH, 9);
    else ctx.rect(px, py, pillW, pillH);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawLegendStrip(ctx, px + 2, py + pillH / 2, pillW - 4, items, textColor);
  }

  function drawFishIcon(ctx, x, y, dir, col, tiltRad) {
    ctx.save();
    ctx.translate(x, y);
    if (tiltRad) ctx.rotate(tiltRad);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-dir * 7.5, 0);
    ctx.lineTo(-dir * 13.5, -4.2);
    ctx.lineTo(-dir * 13.5, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(dir * 4.5, -1.1, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function renderBioViz(ctx, W, H, textColor, gridColor) {
    const sub = vlabState.bioSub || "carbs";
    if (!bioVizState.ready || bioVizState.lastSub !== sub) initBioViz();
    const isNarrow = W < 460;
    const now = performance.now();
    const out = document.getElementById("bioReadout");
    const linkBtn = document.getElementById("bioContextLinkerBtn");
    const conceptTitle = document.getElementById("labConceptTitle");
    const conceptText = document.getElementById("labConceptText");

    if (sub === "carbs") {
      const p = getBioCarbParams();
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const sp = linkBtn.querySelector("span");
        if (sp) sp.textContent = p.mode === "mutarotation" ? "Open in Polarimetry" : "Open in UV-Vis Lab";
      }

      if (p.mode === "mutarotation") {
        const conc = Math.max(0.01, parseFloat(document.getElementById("bioMutConc").value) || 0.10);
        const curAn = document.getElementById("bioMutAnomer")?.value || "alpha";
        if (bioVizState.lastMutAnomer && bioVizState.lastMutAnomer !== curAn) {
          bioVizState.carbMuts.forEach(function(m, idx) {
            m.form = curAn; m.openTimer = 0; m.nextFlipIn = 0.45 + idx * 0.28;
          });
        }
        bioVizState.lastMutAnomer = curAn;
        const alphaCnt = bioVizState.carbMuts.filter(function(m) { return m.form === "alpha"; }).length;
        const betaCnt = bioVizState.carbMuts.filter(function(m) { return m.form === "beta"; }).length;
        const closedCnt = Math.max(1, alphaCnt + betaCnt);
        const alphaFrac = alphaCnt / closedCnt;
        const curSpec = alphaFrac * 112.2 + (1 - alphaFrac) * 18.7;

        if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
          vlabState.lastDomSyncMs = now;
          const catBadge = p.ph < 4.5
            ? '<span class="lab-status-pill warn">Acid-Catalyzed</span>'
            : (p.ph > 7.5 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Base-Catalyzed</span>" : '<span class="lab-status-pill ok">Neutral (~36% α : 64% β)</span>');
          out.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
              '<span class="res-metric-label" style="margin:0;">Mutarotation</span>' + catBadge +
            "</div>" +
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Rate k<sub>obs</sub></div><div class="res-metric-val">' + p.kCur.toFixed(4) + " min⁻¹</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">Live [α]<sub>D</sub></div><div class="res-metric-val">+' + curSpec.toFixed(1) + "°</div></div>" +
            "</div>";
          setLabDynamicEq(
            "<span><strong>Anomer Eq.:</strong> α-D-Glc (+112.2°) ⇌ Open ⇌ β-D-Glc (+18.7°)</span>" +
            '<span class="mono">[α]<sub>eq</sub> = +52.7° • t<sub>1/2</sub> = ' + p.tHalf.toFixed(1) + " min • " + Math.round(alphaFrac * 100) + "% α : " + Math.round((1 - alphaFrac) * 100) + "% β</span>"
          );
        }

        conceptTitle.innerHTML = "Haworth Ring-Opening Mutarotation &amp; Polarimetry";
        conceptText.innerHTML =
          "Perspective Haworth pyranoses show axial (down) C1–OH α-D-glucose and equatorial (up) β-D-glucose interconverting via the open-chain aldehyde until reaching +52.7° (36% α : 64% β).";

        const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 68) * 0.54 } : { x: 20, y: 30, w: W * 0.54, h: H - 56 };
        const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 26, w: W - 40, h: (H - 68) * 0.46 } : { x: W * 0.59, y: 30, w: W * 0.37, h: H - 56 };

        ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText("Haworth Ring-Flipping (pH " + p.ph.toFixed(1) + ")", s1.x, s1.y - 8);
        ctx.fillText("Polarimeter (" + (curSpec * conc).toFixed(2) + "° obs.)", s2.x, s2.y - 8);

        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
        ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);
        ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

        bioVizState.carbMuts.forEach(function(m) {
          const px = s1.x + m.x * s1.w, py = s1.y + m.y * s1.h;
          if (m.form === "open") {
            ctx.save();
            ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.0; ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(px - 11, py + 3);
            ctx.lineTo(px - 4, py - 2);
            ctx.lineTo(px + 3, py + 2);
            ctx.lineTo(px + 10, py - 3);
            ctx.stroke();
            ctx.fillStyle = "#ef4444";
            ctx.beginPath(); ctx.arc(px + 11, py - 4, 2.4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#d97706"; ctx.font = "700 8.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
            ctx.fillText("−CHO", px, py - 8);
            ctx.restore();
          } else {
            const isAlpha = m.form === "alpha";
            const col = isAlpha ? "#dc2626" : "#2563eb";
            drawPerspectiveHaworth(ctx, px, py, 10.5, m.form, col, isAlpha ? "rgba(220,38,38,0.12)" : "rgba(37,99,235,0.12)");
          }
        });

        drawLegendPill(ctx, s1.x, s1.y + s1.h, s1.w, [
          { color: "#dc2626", label: "α (OH down)" },
          { color: "#2563eb", label: "β (OH up)" },
          { color: "#f59e0b", shape: "line", label: "Open −CHO" }
        ], textColor);

        // Optical Polarimeter Dial (non-mono sans-serif)
        const dr = Math.min(s2.w * 0.36, (s2.h - 40) * 0.76);
        const dcx = s2.x + s2.w / 2, dcy = s2.y + (s2.h + dr - 14) / 2;

        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(dcx, dcy, dr + 9, Math.PI, 0); ctx.stroke();

        ctx.strokeStyle = ptState.darkMode ? "rgba(148,163,184,0.35)" : "rgba(100,116,139,0.28)";
        ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.arc(dcx, dcy, dr, Math.PI, 0); ctx.stroke();

        for (let deg = 0; deg <= 120; deg += 30) {
          const a = Math.PI + (deg / 120) * Math.PI;
          ctx.strokeStyle = textColor; ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(dcx + Math.cos(a) * (dr - 4), dcy + Math.sin(a) * (dr - 4));
          ctx.lineTo(dcx + Math.cos(a) * (dr + 4), dcy + Math.sin(a) * (dr + 4));
          ctx.stroke();
        }

        [[112.2, "#dc2626", "α"], [52.7, "#16a34a", "Eq"], [18.7, "#2563eb", "β"]].forEach(function(mk) {
          const a = Math.PI + (mk[0] / 120) * Math.PI;
          ctx.strokeStyle = mk[1]; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(dcx + Math.cos(a) * (dr - 6), dcy + Math.sin(a) * (dr - 6)); ctx.lineTo(dcx + Math.cos(a) * (dr + 6), dcy + Math.sin(a) * (dr + 6)); ctx.stroke();
          ctx.fillStyle = mk[1]; ctx.font = "700 10px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText(mk[2], dcx + Math.cos(a) * (dr + 16), dcy + Math.sin(a) * (dr + 16) + 3);
        });

        const curAng = Math.PI + (curSpec / 120) * Math.PI;
        ctx.fillStyle = textColor;
        ctx.beginPath();
        ctx.moveTo(dcx + Math.cos(curAng) * (dr - 3), dcy + Math.sin(curAng) * (dr - 3));
        ctx.lineTo(dcx + Math.cos(curAng + Math.PI / 2) * 3.2, dcy + Math.sin(curAng + Math.PI / 2) * 3.2);
        ctx.lineTo(dcx + Math.cos(curAng - Math.PI / 2) * 3.2, dcy + Math.sin(curAng - Math.PI / 2) * 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath(); ctx.arc(dcx, dcy, 4.8, 0, Math.PI * 2); ctx.fill();
        ctx.font = "700 12px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("[α] = +" + curSpec.toFixed(1) + "°", dcx, dcy + 20);
        ctx.textAlign = "left";

        vlabState.hoverSolver = function(px, py) {
          if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
            return { x: px, y: py, noLine: true, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: ["pH " + p.ph.toFixed(1) + " • T = " + p.tempC + " °C", alphaCnt + " α : " + betaCnt + " β • [α] = +" + curSpec.toFixed(1) + "°"] };
          }
          return null;
        };
        return;
      }

      const subKey = document.getElementById("bioCarbSubstrate").value;
      const dose = Math.max(0.5, parseFloat(document.getElementById("bioCarbEnzDose")?.value) || 2.0);
      const nEnz = Math.max(2, Math.min(8, Math.round(dose * 0.85)));
      const a0 = subKey === "sucrose" ? 0.000 : 0.085;
      const cleavedCnt = bioVizState.carbSugars.filter(function(s) { return s.cleaved; }).length;
      const prog = cleavedCnt / bioVizState.carbSugars.length;
      const curAbs = a0 + (1.42 - a0) * prog;

      if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const baseBadge = subKey === "sucrose"
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Non-Reducing Disaccharide</span>"
          : '<span class="lab-status-pill warn">Reducing-End Baseline (+0.085)</span>';
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">DNS Hydrolysis</span>' + baseBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Live A<sub>540</sub></div><div class="res-metric-val">' + curAbs.toFixed(3) + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Hydrolyzed</div><div class="res-metric-val">' + Math.round(prog * 100) + "%</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Hydrolysis:</strong> " + (subKey === "sucrose" ? "Sucrose + H₂O → Glc + Fru" : "Starch + n H₂O → Maltose + Glc") + "</span>" +
          '<span class="mono">T = ' + p.tempC + " °C • E<sub>a</sub> = " + p.eaKj.toFixed(1) + " kJ/mol • " + nEnz + " enz. units</span>"
        );
      }

      conceptTitle.innerHTML = "Enzymatic Collision Hydrolysis &amp; Boiling DNS Assay";
      conceptText.innerHTML =
        "Starch amylose chains carry an exposed reducing end at t = 0, whereas sucrose must first collide with invertase to expose reducing glucose and fructose that reduce yellow DNS to brick-red 3-amino-5-nitrosalicylate.";

      const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 68) * 0.54 } : { x: 20, y: 30, w: W * 0.58, h: H - 56 };
      const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 26, w: W - 40, h: (H - 68) * 0.46 } : { x: W * 0.64, y: 30, w: W * 0.32, h: H - 56 };

      ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
      ctx.fillText((subKey === "sucrose" ? "Sucrose + Invertase" : "Amylose Starch + α-Amylase") + " (" + dose.toFixed(1) + " U/mL)", s1.x, s1.y - 8);
      ctx.fillText("DNS Heat Assay (A₅₄₀)", s2.x, s2.y - 8);

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
      ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);

      // Sculpted bi-lobed glycoside hydrolase enzymes
      for (let i = 0; i < nEnz; i++) {
        const e = bioVizState.carbEnzs[i];
        const ex = s1.x + e.x * s1.w, ey = s1.y + e.y * s1.h;
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = "#f59e0b";
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0.48, Math.PI * 2 - 0.48);
        ctx.lineTo(2.5, 2.5);
        ctx.lineTo(0, 0);
        ctx.lineTo(2.5, -2.5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      bioVizState.carbSugars.forEach(function(s) {
        const sx = s1.x + s.x * s1.w, sy = s1.y + s.y * s1.h;
        if (s.flash > 0) {
          ctx.fillStyle = "rgba(249, 115, 22, " + (0.45 * s.flash).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(sx, sy, 18, 0, Math.PI * 2); ctx.fill();
        }
        if (s.cleaved) {
          if (subKey === "sucrose") {
            drawHaworthRing(ctx, sx - 9, sy - 2, 5.5, "#dc2626", "rgba(220,38,38,0.28)");
            ctx.fillStyle = "#f97316";
            ctx.beginPath();
            for (let k = 0; k < 5; k++) {
              const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
              if (k === 0) ctx.moveTo(sx + 9 + Math.cos(a) * 5.5, sy + 2 + Math.sin(a) * 5.5);
              else ctx.lineTo(sx + 9 + Math.cos(a) * 5.5, sy + 2 + Math.sin(a) * 5.5);
            }
            ctx.closePath(); ctx.fill();
          } else {
            drawHaworthRing(ctx, sx - 8, sy, 5.2, "#dc2626", "rgba(220,38,38,0.26)");
            drawHaworthRing(ctx, sx + 8, sy, 5.2, "#f97316", "rgba(249,115,22,0.26)");
          }
        } else if (subKey === "sucrose") {
          ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(sx - 4, sy); ctx.lineTo(sx + 4, sy); ctx.stroke();
          drawHaworthRing(ctx, sx - 7, sy, 5.5, "#2563eb", "rgba(37,99,235,0.2)");
          ctx.fillStyle = "rgba(22,163,74,0.25)"; ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
            if (k === 0) ctx.moveTo(sx + 7 + Math.cos(a) * 5.5, sy + Math.sin(a) * 5.5);
            else ctx.lineTo(sx + 7 + Math.cos(a) * 5.5, sy + Math.sin(a) * 5.5);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else {
          for (let u = 0; u < 4; u++) {
            const ux = sx + (u - 1.5) * 10;
            const uy = sy + (u % 2 === 0 ? -2.5 : 2.5);
            const isEnd = u === 3;
            drawHaworthRing(ctx, ux, uy, 4.8, isEnd ? "#f97316" : "#2563eb", isEnd ? "rgba(249,115,22,0.35)" : "rgba(37,99,235,0.2)");
          }
        }
      });

      drawLegendPill(ctx, s1.x, s1.y + s1.h, s1.w, [
        { color: "#f59e0b", label: "Enzyme" },
        { color: "#2563eb", label: subKey === "sucrose" ? "Sucrose" : "Amylose" },
        { color: "#dc2626", label: "Reducing Sugar" }
      ], textColor);

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
      ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

      const redMix = Math.min(1, curAbs / 1.45);
      const rCol = Math.round(250 - redMix * 65), gCol = Math.round(204 - redMix * 165), bCol = Math.round(21 + redMix * 7);
      const dnsColor = "rgba(" + rCol + "," + gCol + "," + bCol + ",0.88)";

      function drawTubeSteam(cx, topY) {
        ctx.save();
        ctx.strokeStyle = ptState.darkMode ? "rgba(203, 213, 225, 0.35)" : "rgba(100, 116, 139, 0.35)";
        ctx.lineWidth = 1.4; ctx.lineCap = "round";
        [-7, 0, 7].forEach(function(ox, idx) {
          const phase = emSimState.t * 2.5 + idx * 1.4;
          ctx.beginPath();
          ctx.moveTo(cx + ox, topY - 2);
          ctx.quadraticCurveTo(cx + ox + Math.sin(phase) * 4, topY - 9, cx + ox - Math.sin(phase) * 3, topY - 15);
          ctx.stroke();
        });
        ctx.restore();
      }

      if (isNarrow) {
        const tubeW = Math.min(44, s2.w * 0.18);
        const tubeH = Math.max(54, Math.min(90, s2.h - 26));
        const infoW = Math.min(156, s2.w * 0.56);
        const groupGap = 18;
        const groupX = s2.x + (s2.w - (tubeW + groupGap + infoW)) / 2;
        const tubeY = s2.y + (s2.h - tubeH) / 2 + 5;

        drawTubeSteam(groupX + tubeW / 2, tubeY);
        drawGlassTestTube(ctx, groupX, tubeY, tubeW, tubeH, dnsColor, textColor, 0.72);

        const infoX = groupX + tubeW + groupGap;
        const midInfoY = s2.y + s2.h / 2;
        ctx.fillStyle = "#ef4444"; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText("100 °C Boiling Bath", infoX, midInfoY - 14);
        ctx.fillStyle = textColor; ctx.font = "700 12.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText("A₅₄₀ = " + curAbs.toFixed(3), infoX, midInfoY + 4);
        ctx.fillStyle = gridColor;
        ctx.fillRect(infoX, midInfoY + 13, infoW, 7);
        ctx.fillStyle = dnsColor;
        ctx.fillRect(infoX, midInfoY + 13, Math.max(4, infoW * redMix), 7);
      } else {
        const tubeW = Math.min(46, s2.w * 0.36), tubeH = Math.min(s2.h - 58, s2.h * 0.58);
        const tubeX = s2.x + (s2.w - tubeW) / 2;
        const tubeY = s2.y + Math.max(18, (s2.h - (tubeH + 34)) / 2);

        drawTubeSteam(tubeX + tubeW / 2, tubeY);
        drawGlassTestTube(ctx, tubeX, tubeY, tubeW, tubeH, dnsColor, textColor, 0.72);

        ctx.fillStyle = "#ef4444"; ctx.font = "700 10px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("100 °C Bath", s2.x + s2.w / 2, tubeY + tubeH + 15);
        ctx.fillStyle = textColor; ctx.font = "700 11.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText("A₅₄₀ = " + curAbs.toFixed(3), s2.x + s2.w / 2, tubeY + tubeH + 31);
        ctx.textAlign = "left";
      }
        
      vlabState.hoverSolver = function(px, py) {
        if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
          return { x: px, y: py, noLine: true, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: [cleavedCnt + "/" + bioVizState.carbSugars.length + " cleaved • " + nEnz + " enzymes", "DNS A₅₄₀ = " + curAbs.toFixed(3) + " (" + p.tempC + " °C)"] };
        }
        return null;
      };
      return;
    }

    if (sub === "lipids") {
      const chain = parseInt(document.getElementById("bioLipChain").value, 10) || 16;
      const db = parseInt(document.getElementById("bioLipDb").value, 10) || 0;
      const chol = Math.max(0, Math.min(45, parseFloat(document.getElementById("bioLipCholNum").value) || 0));
      const tCur = parseFloat(document.getElementById("bioLipTempNum").value) || 37;
      const tm = ({ 12: -2.0, 14: 24.0, 16: 41.5, 18: 55.0, 20: 66.0 }[chain] || 41.5) - (db === 1 ? 43 : (db === 2 ? 68 : 0)) - chol * 0.14;
      const dHvH = Math.max(18, (320 - db * 75) * Math.exp(-chol / 20)) * 1000;
      const fCur = 1 / (1 + Math.exp((dHvH / 8.3144626) * (1 / (tCur + 273.15) - 1 / (tm + 273.15))));
      const thicknessNm = (2.8 + (chain - 12) * 0.18) * (1 - fCur * 0.18 - db * 0.05);

      if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const stateHtml = chol >= 32 ? "Liquid-Ordered (L<sub>o</sub>)" : (fCur < 0.15 ? "Gel Phase (L<sub>β</sub>)" : (fCur > 0.85 ? "Fluid (L<sub>α</sub>)" : "Coexistence"));
        const lipBadge = chol >= 32
          ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Buffered Fluidity (Chol.)</span>"
          : (fCur > 0.85 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Fluid Bilayer</span>" : (fCur < 0.15 ? '<span class="lab-status-pill warn">Rigid Gel Phase</span>' : '<span class="lab-status-pill warn">Transition Window</span>'));
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Membrane Phase</span>' + lipBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">T<sub>m</sub></div><div class="res-metric-val">' + tm.toFixed(1) + " °C</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">At ' + tCur.toFixed(0) + ' °C</div><div class="res-metric-val" style="font-size:0.84rem;">' + stateHtml + "</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Cooperativity:</strong> f<sub>fluid</sub> = [1 + exp((ΔH<sub>vH</sub>/R)(1/T − 1/T<sub>m</sub>))]<sup>−1</sup></span>" +
          '<span class="mono">Thickness ≈ ' + thicknessNm.toFixed(2) + " nm • " + (fCur * 100).toFixed(0) + "% fluid</span>"
        );
      }

      conceptTitle.innerHTML = "Bilayer Lateral Diffusion, cis-Kinks &amp; Permeability";
      conceptText.innerHTML =
        "Cis-alkene kinks expand lateral spacing and thin the membrane, cholesterol buffers tail motion, and fluid Lₐ bilayers allow neutral solutes to permeate.";

      const bx = 24, by = 32, bw = W - 48, bh = H - 60;
      ctx.fillStyle = "rgba(56, 189, 248, 0.08)";
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.2;
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
      ctx.fillText("Bilayer Cross-Section (~" + thicknessNm.toFixed(1) + " nm • C" + chain + ":" + db + ")", bx, by - 10);

      bioVizState.lipWaters.forEach(function(w) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.72)";
        ctx.beginPath(); ctx.arc(bx + w.x * bw, by + w.y * bh, 2.8, 0, Math.PI * 2); ctx.fill();
      });

      const tailLen = Math.min(bh * 0.30, (22 + (chain - 12) * 3.5) * (1 - fCur * 0.16 - db * 0.05));
      const midY = by + bh / 2;
      const gapY = 6 + fCur * 10;
      const nChol = Math.round((chol / 45) * 6);
      const padEdge = 24;
      const spanW = bw - padEdge * 2;

      function drawSteroidRings(cx, yTop, len, isTop) {
        const ringH = Math.max(5.5, len * 0.15);
        const yDir = isTop ? 1 : -1;
        ctx.save();
        ctx.fillStyle = "rgba(234, 179, 8, 0.86)";
        ctx.strokeStyle = "#a16207";
        ctx.lineWidth = 1.0;
        for (let r = 0; r < 4; r++) {
          const rx = cx + (r % 2 === 0 ? -1.2 : 1.2);
          const ry = yTop + yDir * (r * ringH * 0.85 + ringH * 0.6);
          ctx.beginPath();
          const sides = r === 3 ? 5 : 6;
          for (let k = 0; k < sides; k++) {
            const ang = (k * 2 * Math.PI) / sides;
            const vx = rx + Math.cos(ang) * (ringH * 0.56);
            const vy = ry + Math.sin(ang) * (ringH * 0.48);
            if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
        // Polar 3-beta-OH head dot near membrane surface
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.arc(cx - 1.2, yTop, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      function drawLeaflet(list, isTop) {
        const dir = isTop ? 1 : -1;
        list.forEach(function(lp, idx) {
          const cx = bx + padEdge + lp.xFrac * spanW;
          const hy = isTop ? (midY - gapY / 2 - tailLen) : (midY + gapY / 2 + tailLen);

          [-4.2, 4.2].forEach(function(off, tIdx) {
            const x0 = cx + off, y0 = hy + dir * 5;
            const wag1 = Math.sin(lp.phase + tIdx) * (1.2 + fCur * 4.2);
            const wag2 = Math.cos(lp.phase * 1.2 + tIdx) * (1.8 + fCur * 5.6);
            const kink1 = (db >= 1 && tIdx === 1) ? 8.5 : 0;
            const kink2 = (db >= 2 && tIdx === 1) ? 14.5 : kink1;

            const x1 = x0 + wag1 * 0.4, y1 = y0 + dir * (tailLen - 5) * 0.34;
            const x2 = x0 + kink1 + wag1 * 0.7, y2 = y0 + dir * (tailLen - 5) * 0.68;
            const x3 = x0 + kink2 + wag2, y3 = y0 + dir * (tailLen - 5);

            ctx.lineCap = "round";
            ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.0;
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + wag1 * 0.2, (y0 + y1) / 2, x1, y1); ctx.stroke();

            if (db >= 1 && tIdx === 1) {
              ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2.6;
              ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            } else {
              ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.0;
              ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2 + wag1 * 0.25, (y1 + y2) / 2, x2, y2); ctx.stroke();
            }

            ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.0;
            ctx.beginPath(); ctx.moveTo(x2, y2); ctx.quadraticCurveTo((x2 + x3) / 2 - wag2 * 0.25, (y2 + y3) / 2, x3, y3); ctx.stroke();
          });

          // Polar headgroup with subtle 3D specular highlight
          const hGrad = ctx.createRadialGradient(cx - 2, hy - 2, 1.5, cx, hy, 7.2);
          hGrad.addColorStop(0, "#60a5fa");
          hGrad.addColorStop(1, "#1d4ed8");
          ctx.fillStyle = hGrad;
          ctx.beginPath(); ctx.arc(cx, hy, 7.0, 0, Math.PI * 2); ctx.fill();

          if (idx < nChol) {
            drawSteroidRings(cx + 11, hy + dir * 7, tailLen, isTop);
          }
        });
      }

      drawLeaflet(bioVizState.lipidsTop, true);
      drawLeaflet(bioVizState.lipidsBot, false);

      bioVizState.lipProbes.forEach(function(pr) {
        ctx.fillStyle = "#16a34a";
        ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
        ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.arc(bx + pr.x * bw, by + pr.y * bh, 4.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });

      drawLegendPill(ctx, bx, by + bh, bw, [
        { color: "#2563eb", label: "Head" },
        { color: "#dc2626", shape: "line", label: "cis C=C" },
        { color: "#eab308", label: "Cholesterol" },
        { color: "#38bdf8", label: "H₂O" },
        { color: "#16a34a", label: "Solute" }
      ], textColor);
        
      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        const lbl = chol >= 32 ? "Liquid-Ordered (Lₒ)" : (fCur < 0.15 ? "Rigid Gel (Lᵦ)" : (fCur > 0.85 ? "Fluid (Lₐ)" : "Phase Coexistence"));
        return { x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh), lines: [lbl + " at " + tCur.toFixed(0) + " °C (Thickness " + thicknessNm.toFixed(2) + " nm)", (fCur * 100).toFixed(0) + "% fluid • " + (fCur > 0.55 ? "Permeable to solutes" : "Tight gel barrier")] };
      };
      return;
    }

    if (sub === "enzymes") {
      const inhType = document.getElementById("bioEnzInhType").value;
      const vmax = parseFloat(document.getElementById("bioEnzVmaxNum").value) || 100;
      const km = parseFloat(document.getElementById("bioEnzKmNum").value) || 2.0;
      const inhRatio = inhType === "none" ? 0 : (parseFloat(document.getElementById("bioEnzInhRatioNum").value) || 0);
      const nH = Math.max(0.3, Math.min(3.0, parseFloat(document.getElementById("bioEnzHill").value) || 1.0));
      const isHill = Math.abs(nH - 1.0) > 0.05;
      let a = 1, ap = 1;
      if (inhType === "comp") a = 1 + inhRatio;
      else if (inhType === "uncomp") ap = 1 + inhRatio;
      else if (inhType === "noncomp") { a = 1 + inhRatio; ap = 1 + inhRatio; }
      else if (inhType === "mixed") { a = 1 + inhRatio; ap = 1 + 0.45 * inhRatio; }

      if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const vmaxApp = vmax / ap, kmApp = km * Math.pow(a / ap, 1 / nH);
        const enzBadge = inhType === "none"
          ? (isHill ? '<span class="lab-status-pill warn">Allosteric Hill (n<sub>H</sub>=' + nH.toFixed(1) + ")</span>" : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Uninhibited</span>")
          : '<span class="lab-status-pill warn">' + ({ comp: "Competitive", uncomp: "Uncompetitive", noncomp: "Non-Competitive", mixed: "Mixed" }[inhType]) + " Inhibition</span>";
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Enzyme Mode</span>' + enzBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">App. V<sub>max</sub></div><div class="res-metric-val">' + vmaxApp.toFixed(1) + " µM/min</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">App. K<sub>m</sub></div><div class="res-metric-val">' + kmApp.toFixed(2) + " mM</div></div>" +
          "</div>";
        const sTerm = isHill ? ("[S]<sup>" + nH.toFixed(1) + "</sup>") : "[S]";
        const kTerm = isHill ? ("K<sub>m</sub><sup>" + nH.toFixed(1) + "</sup>") : "K<sub>m</sub>";
        const apP = Math.abs(ap - 1.0) > 0.01 ? (ap.toFixed(2) + "·") : "";
        const aP = Math.abs(a - 1.0) > 0.01 ? (a.toFixed(2) + "·") : "";
        setLabDynamicEq(
          "<span><strong>Rate Law:</strong> v<sub>0</sub> = V<sub>max</sub>" + sTerm + " / (" + apP + sTerm + " + " + aP + kTerm + ")</span>" +
          '<span class="mono">V<sub>max</sub>/K<sub>m</sub> = ' + (vmaxApp / kmApp).toFixed(1) + " min⁻¹ • Base V<sub>max</sub> = " + vmax.toFixed(1) + " • α=" + a.toFixed(2) + ", α'=" + ap.toFixed(2) + "</span>"
        );
      }

      conceptTitle.textContent = "Collision-Driven Active-Site & Allosteric Kinetics";
      conceptText.textContent =
        "Substrates dock into active sites to yield green products; competitive inhibitors compete directly, uncompetitive lock ES, and allosteric inhibitors distort the pocket.";

      const bx = 24, by = 30, bw = W - 48, bh = H - 56;
      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
      ctx.fillText(isHill ? "Cooperative Allosteric Dimers (T ⇌ R State)" : "Enzyme–Substrate–Inhibitor Binding Arena", bx, by - 8);

      function drawSubstrateShape(sx, sy, col) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = col;
        ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-7.5, 0);
        ctx.lineTo(3.5, -5.8);
        ctx.lineTo(6.5, 0);
        ctx.lineTo(3.5, 5.8);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      function drawInhibitorShape(ix, iy) {
        ctx.save();
        ctx.translate(ix, iy);
        if (inhType === "comp") {
          // Complementary active-site wedge (competes directly with S)
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.moveTo(-7.5, 0);
          ctx.lineTo(4.5, -5.5);
          ctx.lineTo(4.5, 5.5);
          ctx.closePath();
          ctx.fill();
        } else if (inhType === "uncomp") {
          // Crescent clamp that locks onto the outer ES interface
          ctx.fillStyle = "#d97706";
          ctx.beginPath();
          ctx.arc(0, 0, 6.2, -Math.PI * 0.65, Math.PI * 0.65);
          ctx.lineTo(-1, 2.5);
          ctx.lineTo(-1, -2.5);
          ctx.closePath();
          ctx.fill();
        } else {
          // Allosteric effector sphere (docks in left-side allosteric pocket)
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#991b1b"; ctx.lineWidth = 1; ctx.stroke();
        }
        ctx.restore();
      }

      bioVizState.enzMols.forEach(function(e) {
        const ex = bx + e.x * bw, ey = by + e.y * bh;
        if (e.flash > 0) {
          ctx.fillStyle = "rgba(34, 197, 94, " + (0.38 * e.flash).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(ex, ey, 30, 0, Math.PI * 2); ctx.fill();
        }
        const pinch = e.state === "inh_allo" ? 0.14 : (isHill ? (nH > 1 ? 0.28 + 0.26 * e.rState : 0.45 - 0.18 * e.rState) : 0.46);
        const bodyCol = e.state === "es" ? "#16a34a" : (e.state === "inh_comp" || e.state === "inh_uncomp" || e.state === "inh_allo" ? "#b91c1c" : (ptState.darkMode ? "#475569" : "#94a3b8"));
        const strokeBody = ptState.darkMode ? "#94a3b8" : "#64748b";
        const rE = 21;

        // Globular enzyme body with sculpted V-shaped catalytic cleft (right) & allosteric pocket (left)
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = bodyCol;
        ctx.strokeStyle = strokeBody;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, rE, pinch, Math.PI - 0.22);
        // Left-side allosteric pocket notch
        ctx.quadraticCurveTo(-rE * 0.62, 0, -rE * Math.cos(0.22), -rE * Math.sin(0.22));
        ctx.arc(0, 0, rE, Math.PI + 0.22, Math.PI * 2 - pinch);
        // Right-side shaped active-site pocket
        ctx.lineTo(2, -4);
        ctx.lineTo(0, 0);
        ctx.lineTo(2, 4);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        if (isHill) {
          ctx.fillStyle = e.rState > 0.4 ? "#2563eb" : (ptState.darkMode ? "#334155" : "#cbd5e1");
          ctx.beginPath(); ctx.arc(-15, 15, 10.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffffff"; ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText(e.rState > 0.4 ? "R" : "T", -15, 18.5);
        }
        ctx.restore();
      });

      bioVizState.enzSubs.forEach(function(s) {
        drawSubstrateShape(bx + s.x * bw, by + s.y * bh, "#2563eb");
      });

      const nInhActive = inhType === "none" ? 0 : Math.min(10, Math.round(inhRatio * 2));
      for (let i = 0; i < nInhActive; i++) {
        const inh = bioVizState.enzInhs[i];
        drawInhibitorShape(bx + inh.x * bw, by + inh.y * bh);
      }

      bioVizState.enzProds.forEach(function(p) {
        if (p.life > 0) {
          ctx.fillStyle = "rgba(34, 197, 94, " + p.life.toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(bx + p.x * bw, by + p.y * bh, 5, 0, Math.PI * 2); ctx.fill();
        }
      });

      drawLegendPill(ctx, bx, by + bh, bw, [
        { color: "#94a3b8", label: "Free E" },
        { color: "#16a34a", label: "ES / P" },
        { color: "#2563eb", label: "Substrate (S)" },
        { color: inhType === "uncomp" ? "#d97706" : "#dc2626", label: "Inhibitor (I)" }
      ], textColor);
        
      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        const esCnt = bioVizState.enzMols.filter(function(e) { return e.state === "es"; }).length;
        const inhCnt = bioVizState.enzMols.filter(function(e) { return e.state.indexOf("inh_") === 0; }).length;
        return { x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh), lines: ["Active ES: " + esCnt + "/4 • Inhibited: " + inhCnt + "/4", "Km = " + km.toFixed(1) + " mM • Hill nH = " + nH.toFixed(1)] };
      };
      return;
    }

    if (sub === "bioenergetics") {
      const be = computeBioenergeticsState();
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const sp = linkBtn.querySelector("span");
        if (sp) sp.textContent = be.mode === "etc" ? "Electrochemistry (Nernst)" : "Buffer Prep";
      }

      if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const beBadge = be.mode === "coupled"
          ? (be.dgNet < 0 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Spontaneous (ΔG′ &lt; 0)</span>" : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Endergonic (ΔG′ &gt; 0)</span>")
          : (be.uncoupled ? '<span class="lab-status-pill warn">Uncoupled (Heat ↑, ATP 0)</span>' : (be.etcBlocked || be.oligomycin ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " OXPHOS Blocked</span>" : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Coupled OXPHOS</span>"));

        out.innerHTML = be.mode === "coupled"
          ? '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
              '<span class="res-metric-label" style="margin:0;">Thermodynamics</span>' + beBadge +
            "</div>" +
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Net ΔG′</div><div class="res-metric-val">' + be.dgNet.toFixed(1) + " kJ/mol</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">ATP ΔG′°</div><div class="res-metric-val">' + be.dg0Atp.toFixed(1) + " kJ/mol</div></div>" +
            "</div>"
          : '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
              '<span class="res-metric-label" style="margin:0;">Chemiosmosis</span>' + beBadge +
            "</div>" +
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">PMF Δp</div><div class="res-metric-val">' + be.pmfMv.toFixed(0) + " mV</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">P / O Ratio</div><div class="res-metric-val">' + be.poRatio.toFixed(2) + "</div></div>" +
            "</div>";

        setLabDynamicEq(be.mode === "coupled"
          ? "<span><strong>Alberty Coupling:</strong> ΔG′ = ΔG′°(pH, pMg) + RT ln Q</span><span class='mono'>pH " + be.ph.toFixed(1) + " • pMg " + be.pmg.toFixed(1) + " • ΔG′<sub>ATP</sub> = " + be.dgAtp.toFixed(1) + " kJ/mol</span>"
          : "<span><strong>Mitchell PMF:</strong> Δp = Δψ + 59.2·ΔpH &nbsp;|&nbsp; ΔG<sub>H⁺</sub> = −FΔp</span><span class='mono'>ΔE′° = +" + be.dE.toFixed(2) + " V • ΔG<sub>H⁺</sub> = " + be.dgProtonKj.toFixed(1) + " kJ/mol • O₂ " + Math.round(be.o2Rate * 100) + "%</span>");
      }

      if (be.mode === "coupled") {
        conceptTitle.innerHTML = "Mg²⁺–ATP Chelation &amp; Coupled Reaction Engine";
        conceptText.innerHTML =
          "Mg²⁺ bridges ATP⁴⁻ β/γ-phosphates inside the active site to lower the kinetic barrier; exergonic ATP hydrolysis pulls uphill phosphorylations (ΔG′_net &lt; 0) forward.";

        const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 68) * 0.56 } : { x: 20, y: 30, w: W * 0.56, h: H - 56 };
        const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 26, w: W - 40, h: (H - 68) * 0.44 } : { x: W * 0.61, y: 30, w: W * 0.35, h: H - 56 };

        ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText(be.rxn.coupledName + " (pMg " + be.pmg.toFixed(1) + ")", s1.x, s1.y - 8);
        ctx.fillText("Free-Energy Waterfall (kJ/mol)", s2.x, s2.y - 8);

        ctx.fillStyle = be.dgNet < 0 ? "rgba(22, 163, 74, 0.04)" : "rgba(220, 38, 38, 0.05)";
        ctx.fillRect(s1.x, s1.y, s1.w, s1.h);
        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
        ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);
        ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

        // Bilobed two-substrate catalytic kinase / synthetase
        const kx = s1.x + s1.w * 0.5, ky = s1.y + s1.h * 0.46;
        const kRad = isNarrow ? 22 : 28;
        const kGrad = ctx.createRadialGradient(kx - 6, ky - 6, 4, kx, ky, kRad);
        kGrad.addColorStop(0, be.dgNet < 0 ? "rgba(34, 197, 94, 0.28)" : "rgba(239, 68, 68, 0.26)");
        kGrad.addColorStop(1, be.dgNet < 0 ? "rgba(22, 163, 74, 0.08)" : "rgba(220, 38, 38, 0.08)");
        ctx.fillStyle = kGrad;
        ctx.strokeStyle = be.dgNet < 0 ? "#16a34a" : "#dc2626";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(kx, ky, kRad, 0.34, Math.PI - 0.34);
        ctx.lineTo(kx - kRad * 0.42, ky);
        ctx.lineTo(kx - kRad * Math.cos(0.34), ky - kRad * Math.sin(0.34));
        ctx.arc(kx, ky, kRad, Math.PI + 0.34, Math.PI * 2 - 0.34);
        ctx.lineTo(kx + kRad * 0.42, ky);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText(be.rxnKey === "pep" ? "PK" : (be.rxnKey === "gln" ? "GS" : (be.rxnKey === "hk" ? "HK" : "ATPase")), kx, ky + 3.5);
        ctx.font = "600 8.5px 'IBM Plex Sans', sans-serif";
        ctx.fillStyle = be.dgNet < 0 ? (ptState.darkMode ? "#4ade80" : "#15803d") : (ptState.darkMode ? "#fca5a5" : "#b91c1c");
        ctx.fillText(be.dgNet < 0 ? "Active Coupling" : "Endergonic Stall", kx, ky + kRad + 13);
        ctx.textAlign = "left";

        const mgFrac = 1 / (1 + Math.pow(10, be.pmg - 3.5));
        bioVizState.beMols.forEach(function(m, idx) {
          const px = s1.x + m.x * s1.w, py = s1.y + m.y * s1.h;
          const hasMg = (idx / bioVizState.beMols.length) < mgFrac;
          if (m.flash > 0) {
            ctx.fillStyle = "rgba(34, 197, 94, " + (0.45 * m.flash).toFixed(2) + ")";
            ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
          }
          if (m.reacted) {
            ctx.fillStyle = "#16a34a";
            ctx.beginPath(); ctx.arc(px, py, 6.5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#facc15"; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(px + 6, py - 5, 2.8, 0, Math.PI * 2); ctx.stroke();
          } else {
            // Adenine ring + 3 phosphate beads (alpha, beta, gamma) + chelated Mg2+
            ctx.fillStyle = "#b45309";
            ctx.beginPath(); ctx.ellipse(px - 8, py, 5.2, 3.6, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(px - 3, py); ctx.lineTo(px + 9, py); ctx.stroke();
            [0, 4.5, 9].forEach(function(off) {
              ctx.fillStyle = "#fbbf24";
              ctx.strokeStyle = "#b45309"; ctx.lineWidth = 0.7;
              ctx.beginPath(); ctx.arc(px + off, py, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            });
            if (hasMg) {
              ctx.fillStyle = "#0ea5e9";
              ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
              ctx.lineWidth = 1;
              ctx.beginPath(); ctx.arc(px + 6.8, py - 4.8, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
          }
        });

        drawLegendPill(ctx, s1.x, s1.y + s1.h, s1.w - 34, [
          { color: "#f59e0b", label: "ATP⁴⁻" },
          { color: "#0ea5e9", label: "Mg²⁺" },
          { color: "#16a34a", label: "Product" }
        ], textColor);

        const wfRows = be.rxnKey === "atp_only"
          ? [{ lbl: "ATP ΔG′°", val: be.dg0Atp, col: "#2563eb" }, { lbl: "Actual ΔG′", val: be.dgAtp, col: "#16a34a" }]
          : [
              { lbl: "Uncoupled", val: be.dgUncoupled, col: be.dgUncoupled < 0 ? "#16a34a" : "#dc2626" },
              { lbl: be.isAtpSynth ? "ATP Synth." : "ATP Hydro.", val: be.isAtpSynth ? -be.dgAtp : be.dgAtp, col: "#2563eb" },
              { lbl: "Net ΔG′", val: be.dgNet, col: be.dgNet < 0 ? "#15803d" : "#b91c1c" }
            ];
        const padX2 = 14, innerW2 = s2.w - padX2 * 2;
        const maxAbsG = 72;
        const midX2 = s2.x + padX2 + innerW2 * 0.56;
        const toBarX = function(v) { return midX2 + (Math.max(-maxAbsG, Math.min(maxAbsG * 0.78, v)) / maxAbsG) * (innerW2 * 0.56); };

        [-60, -30, 0, 30].forEach(function(tickG) {
          const tx = toBarX(tickG);
          ctx.strokeStyle = tickG === 0 ? textColor : gridColor;
          ctx.lineWidth = tickG === 0 ? 1.4 : 1.0;
          ctx.beginPath(); ctx.moveTo(tx, s2.y + 10); ctx.lineTo(tx, s2.y + s2.h - 22); ctx.stroke();
          ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText(String(tickG), tx, s2.y + s2.h - 8);
        });
        ctx.textAlign = "left";

        const availH2 = s2.h - 36;
        const rowGap = availH2 / wfRows.length;
        const barH2 = Math.min(24, Math.max(12, rowGap * 0.44));
        let prevEndX = null;
        wfRows.forEach(function(rw, rIdx) {
          const ry = s2.y + 12 + rIdx * rowGap;
          const xEnd = toBarX(rw.val);
          const bxBar = Math.min(midX2, xEnd);
          const bwBar = Math.max(4, Math.abs(xEnd - midX2));
          ctx.fillStyle = textColor; ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
          ctx.fillText(rw.lbl + ": " + rw.val.toFixed(1) + " kJ/mol", s2.x + padX2, ry + 10);
          ctx.fillStyle = rw.col;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(bxBar, ry + 14, bwBar, barH2, 4);
          else ctx.rect(bxBar, ry + 14, bwBar, barH2);
          ctx.fill();
          if (prevEndX !== null && rIdx === wfRows.length - 1) {
            ctx.save();
            ctx.setLineDash([2, 2]);
            ctx.strokeStyle = gridColor; ctx.lineWidth = 1.1;
            ctx.beginPath(); ctx.moveTo(prevEndX, ry - rowGap + 14 + barH2); ctx.lineTo(xEnd, ry + 14); ctx.stroke();
            ctx.restore();
          }
          prevEndX = xEnd;
        });
          
        vlabState.hoverSolver = function(px, py) {
          if (px < s1.x || px > s1.x + s1.w || py < s1.y || py > s1.y + s1.h) return null;
          return { x: kx, y: ky, noLine: true, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: [be.rxn.coupledName, "Net ΔG′ = " + be.dgNet.toFixed(1) + " kJ/mol • Mg²⁺ bound ≈ " + Math.round(mgFrac * 100) + "%"] };
        };
        return;
      }

      // Mode 2: Animated Inner Mitochondrial Membrane (ETC + PMF + ATP Synthase + DNP)
      conceptTitle.innerHTML = "Inner Mitochondrial Membrane: ETC, H⁺ Gradient &amp; F₀F₁ ATP Synthase";
      conceptText.innerHTML =
        "Complexes I, III, and IV pump H⁺ across the phospholipid bilayer into the intermembrane space (Complex II transfers FADH₂ electrons to Q without pumping H⁺). The resulting PMF drives H⁺ back through F₀ to spin the F₁ α₃β₃ rosette for ATP synthesis; DNP/FCCP protonophores short-circuit Δp as heat.";

      const bx = 18, by = 28, bw = W - 36, bh = H - 50;
      const imsBot = by + bh * 0.27;
      const matTop = by + bh * 0.56;
      const memH = matTop - imsBot;
      const memMidY = (imsBot + matTop) / 2;
      const imsAlpha = Math.min(0.28, 0.04 + (be.pmfMv / 220) * 0.22);

      const isNadh = be.donor === "nadh";
      const activeCI = isNadh && be.agent !== "rotenone";
      const activeCII = !isNadh;
      const activeCIII = !(isNadh && be.agent === "rotenone") && be.agent !== "antimycin";
      const activeCIV = activeCIII && be.agent !== "cyanide";
      const activeSyn = !be.uncoupled && !be.oligomycin && !be.etcBlocked && be.pmfMv > 60;

      // Compartment backgrounds (IMS / Bilayer Core / Mitochondrial Matrix)
      ctx.fillStyle = "rgba(34, 197, 94, " + imsAlpha.toFixed(2) + ")";
      ctx.fillRect(bx, by, bw, imsBot - by);
      ctx.fillStyle = ptState.darkMode ? "rgba(217, 119, 6, 0.14)" : "rgba(251, 191, 36, 0.14)";
      ctx.fillRect(bx, imsBot, bw, memH);
      ctx.fillStyle = "rgba(59, 130, 246, 0.05)";
      ctx.fillRect(bx, matTop, bw, by + bh - matTop);

      // Complex horizontal centers & footprints
      const xCI = bx + 0.115 * bw, wCI = Math.max(26, bw * 0.084);
      const xCII = bx + 0.245 * bw, wCII = Math.max(22, bw * 0.066);
      const qOsc = (!be.etcBlocked && !be.oligomycin) ? Math.sin(emSimState.t * 2.2) * 3.5 : 0;
      const xQ = bx + 0.345 * bw + qOsc;
      const xCIII = bx + 0.455 * bw, wCIII = Math.max(28, bw * 0.092);
      const cOsc = activeCIII ? Math.sin(emSimState.t * 2.5 + 1.0) * 4.5 : 0;
      const xCytC = bx + 0.57 * bw + cOsc;
      const xCIV = bx + 0.68 * bw, wCIV = Math.max(28, bw * 0.092);
      const xDnp = bx + 0.785 * bw;
      const xF0 = bx + 0.89 * bw, wF0 = Math.max(26, bw * 0.080);

      // Phospholipid bilayer (polar headgroups + wavy hydrophobic acyl tails)
      const headR = isNarrow ? 2.2 : 2.7;
      const tailSpan = Math.max(8, memH * 0.42);
      const lipidStep = isNarrow ? 8 : 9;
      for (let lx = bx + 8; lx <= bx + bw - 8; lx += lipidStep) {
        const hitTransmem =
          Math.abs(lx - xCI) < wCI * 0.53 ||
          Math.abs(lx - xCIII) < wCIII * 0.52 ||
          Math.abs(lx - xCIV) < wCIV * 0.52 ||
          Math.abs(lx - xF0) < wF0 * 0.54 ||
          (be.uncoupled && Math.abs(lx - xDnp) < 8);
        if (hitTransmem) continue;

        const hitCIIBottom = Math.abs(lx - xCII) < wCII * 0.52;

        // Top leaflet (IMS side)
        ctx.strokeStyle = ptState.darkMode ? "rgba(251, 191, 36, 0.34)" : "rgba(217, 119, 6, 0.36)";
        ctx.lineWidth = 1.05;
        [-1.4, 1.4].forEach(function(off) {
          ctx.beginPath();
          ctx.moveTo(lx + off, imsBot + headR);
          ctx.quadraticCurveTo(lx + off * 1.6, imsBot + tailSpan * 0.55, lx + off * 0.8, imsBot + tailSpan);
          ctx.stroke();
        });
        ctx.fillStyle = ptState.darkMode ? "rgba(251, 191, 36, 0.72)" : "rgba(217, 119, 6, 0.78)";
        ctx.beginPath(); ctx.arc(lx, imsBot, headR, 0, Math.PI * 2); ctx.fill();

        // Bottom leaflet (Matrix side — interrupted by peripheral/integral CII)
        if (!hitCIIBottom) {
          ctx.strokeStyle = ptState.darkMode ? "rgba(251, 191, 36, 0.34)" : "rgba(217, 119, 6, 0.36)";
          [-1.4, 1.4].forEach(function(off) {
            ctx.beginPath();
            ctx.moveTo(lx + off, matTop - headR);
            ctx.quadraticCurveTo(lx + off * 1.6, matTop - tailSpan * 0.55, lx + off * 0.8, matTop - tailSpan);
            ctx.stroke();
          });
          ctx.fillStyle = ptState.darkMode ? "rgba(251, 191, 36, 0.72)" : "rgba(217, 119, 6, 0.78)";
          ctx.beginPath(); ctx.arc(lx, matTop, headR, 0, Math.PI * 2); ctx.fill();
        }
      }

      // IMS top header label
      ctx.fillStyle = textColor;
      ctx.font = "700 " + (isNarrow ? "9.5px" : "10.5px") + " 'IBM Plex Sans', sans-serif";
      ctx.fillText((isNarrow ? "IMS" : "Intermembrane Space") + " (+H⁺ • Δp = " + be.pmfMv.toFixed(0) + " mV)", bx + 8, by + 16);

      // 1. Complex I — Textbook L-shaped boot extending into matrix
      (function drawComplexI() {
        const armW = wCI;
        const footW = wCI * 0.85;
        const topY = imsBot - 5, botY = matTop + 18, heelY = matTop - 2;
        const leftX = xCI - armW * 0.5, rightArmX = xCI + armW * 0.5, footEndX = rightArmX + footW;
        const r = 7;

        ctx.save();
        if (!isNadh) ctx.globalAlpha = 0.42;
        const grad = ctx.createLinearGradient(0, topY, 0, botY);
        grad.addColorStop(0, "#3b82f6");
        grad.addColorStop(1, "#1d4ed8");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(leftX + r, topY);
        ctx.lineTo(rightArmX - r, topY);
        ctx.quadraticCurveTo(rightArmX, topY, rightArmX, topY + r);
        ctx.lineTo(rightArmX, heelY - 4);
        ctx.quadraticCurveTo(rightArmX, heelY, rightArmX + 5, heelY);
        ctx.lineTo(footEndX - r, heelY);
        ctx.quadraticCurveTo(footEndX, heelY, footEndX, heelY + r);
        ctx.lineTo(footEndX, botY - r);
        ctx.quadraticCurveTo(footEndX, botY, footEndX - r, botY);
        ctx.lineTo(leftX + r, botY);
        ctx.quadraticCurveTo(leftX, botY, leftX, botY - r);
        ctx.lineTo(leftX, topY + r);
        ctx.quadraticCurveTo(leftX, topY, leftX + r, topY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = 1.1; ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CI", xCI, imsBot + 17);
        if (be.agent === "rotenone" && isNadh) {
          ctx.fillStyle = "#ef4444"; ctx.font = "800 13px 'IBM Plex Sans', sans-serif";
          ctx.fillText("✕", xCI, topY - 4);
        }
        ctx.restore();
      })();

      // 2. Complex II — Matrix-facing Succinate Dehydrogenase
      (function drawComplexII() {
        const topY = memMidY + 3, botY = matTop + 13;
        const leftX = xCII - wCII * 0.5, hw = wCII, ch = botY - topY;
        ctx.save();
        if (!activeCII) ctx.globalAlpha = 0.36;
        const grad = ctx.createLinearGradient(0, topY, 0, botY);
        grad.addColorStop(0, "#14b8a6");
        grad.addColorStop(1, "#0f766e");
        ctx.fillStyle = grad;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(leftX, topY, hw, ch, 8); else ctx.rect(leftX, topY, hw, ch);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = 1.1; ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CII", xCII, topY + ch * 0.45);
        ctx.restore();
      })();

      // 3. Ubiquinone (Q) — Hexagonal lipid-soluble quinone inside hydrophobic core
      (function drawUbiquinone() {
        const rQ = isNarrow ? 9 : 11;
        ctx.save();
        const grad = ctx.createRadialGradient(xQ - 3, memMidY - 3, 2, xQ, memMidY, rQ);
        grad.addColorStop(0, "#fde047");
        grad.addColorStop(1, "#ca8a04");
        ctx.fillStyle = grad;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3;
          const vx = xQ + Math.cos(ang) * rQ, vy = memMidY + Math.sin(ang) * rQ;
          if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#92400e"; ctx.lineWidth = 1.2; ctx.stroke();

        ctx.fillStyle = "#0f172a";
        ctx.font = "800 9.5px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Q", xQ, memMidY - rQ - 4);
        ctx.restore();
      })();

      // 4. Complex III — Symmetrical bilobed / hourglass Cytochrome bc1 dimer
      (function drawComplexIII() {
        const topY = imsBot - 6, botY = matTop + 6;
        const hw = wCIII * 0.5, pinch = hw * 0.74;
        ctx.save();
        if (!activeCIII && be.agent !== "antimycin") ctx.globalAlpha = 0.42;
        const grad = ctx.createLinearGradient(0, topY, 0, botY);
        grad.addColorStop(0, "#8b5cf6");
        grad.addColorStop(1, "#6d28d9");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(xCIII - hw * 0.72, topY);
        ctx.lineTo(xCIII + hw * 0.72, topY);
        ctx.bezierCurveTo(xCIII + hw * 1.08, topY + 6, xCIII + pinch, memMidY - 8, xCIII + pinch, memMidY);
        ctx.bezierCurveTo(xCIII + pinch, memMidY + 8, xCIII + hw * 1.08, botY - 6, xCIII + hw * 0.72, botY);
        ctx.lineTo(xCIII - hw * 0.72, botY);
        ctx.bezierCurveTo(xCIII - hw * 1.08, botY - 6, xCIII - pinch, memMidY + 8, xCIII - pinch, memMidY);
        ctx.bezierCurveTo(xCIII - pinch, memMidY - 8, xCIII - hw * 1.08, topY + 6, xCIII - hw * 0.72, topY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = 1.1; ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CIII", xCIII + 2, imsBot + 17);
        if (be.agent === "antimycin") {
          ctx.fillStyle = "#ef4444"; ctx.font = "800 13px 'IBM Plex Sans', sans-serif";
          ctx.fillText("✕", xCIII, topY - 4);
        }
        ctx.restore();
      })();

      // 5. Cytochrome c — Compact globular heme protein on the IMS leaflet
      (function drawCytC() {
        const cy = imsBot - 10, rC = isNarrow ? 9 : 11;
        ctx.save();
        if (!activeCIII) ctx.globalAlpha = 0.45;
        const grad = ctx.createRadialGradient(xCytC - 3, cy - 3, 2, xCytC, cy, rC);
        grad.addColorStop(0, "#f472b6");
        grad.addColorStop(1, "#be185d");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(xCytC, cy, rC, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1.1; ctx.stroke();

        ctx.fillStyle = textColor;
        ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Cyt c", xCytC, cy - rC - 4);
        ctx.restore();
      })();

      // 6. Complex IV — Cupped / Y-shaped Cytochrome c Oxidase
      (function drawComplexIV() {
        const topY = imsBot - 6, botY = matTop + 6;
        const hw = wCIV * 0.5;
        ctx.save();
        if (!activeCIV && be.agent !== "cyanide") ctx.globalAlpha = 0.42;
        const grad = ctx.createLinearGradient(0, topY, 0, botY);
        grad.addColorStop(0, "#ef4444");
        grad.addColorStop(1, "#b91c1c");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(xCIV - hw * 1.05, topY);
        ctx.quadraticCurveTo(xCIV, topY + 7, xCIV + hw * 1.05, topY);
        ctx.quadraticCurveTo(xCIV + hw * 0.92, memMidY, xCIV + hw * 0.72, botY);
        ctx.quadraticCurveTo(xCIV, botY - 5, xCIV - hw * 0.72, botY);
        ctx.quadraticCurveTo(xCIV - hw * 0.92, memMidY, xCIV - hw * 1.05, topY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = 1.1; ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CIV", xCIV + 2, imsBot + 17);
        if (be.agent === "cyanide") {
          ctx.fillStyle = "#ef4444"; ctx.font = "800 13px 'IBM Plex Sans', sans-serif";
          ctx.fillText("✕", xCIV, topY - 4);
        }
        ctx.restore();
      })();

      // 7. DNP / FCCP Protonophore Uncoupler (only when active)
      if (be.uncoupled) {
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "#f97316"; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(xDnp, imsBot - 7); ctx.lineTo(xDnp, matTop + 7); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#f97316";
        ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("DNP", xDnp, memMidY + 3);
        ctx.fillText("HEAT", xDnp, matTop + 18);
        ctx.restore();
      }

      // 8. F0F1 ATP Synthase (c-ring barrel + a-channel + b2 stator stalk + rotating F1 hexamer)
      (function drawAtpSynthase() {
        const f0Top = imsBot - 3, f0Bot = matTop + 3, f0H = f0Bot - f0Top;
        const f0Left = xF0 - wF0 * 0.44, f0W = wF0 * 0.88;
        const f1Y = matTop + 31;
        const f1SubR = isNarrow ? 5.2 : 6.4;
        const f1RingR = isNarrow ? 7.2 : 8.8;

        // Peripheral stator stalk (b2 + OSCP)
        ctx.save();
        ctx.strokeStyle = ptState.darkMode ? "#cbd5e1" : "#475569";
        ctx.lineWidth = 2.4;
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(f0Left + f0W - 2, f0Top + 4);
        ctx.lineTo(f0Left + f0W + 7, f0Top + 4);
        ctx.lineTo(f0Left + f0W + 7, f1Y + f1RingR + 4);
        ctx.lineTo(xF0, f1Y + f1RingR + 4);
        ctx.stroke();

        // F0 c-ring transmembrane barrel
        const f0Grad = ctx.createLinearGradient(0, f0Top, 0, f0Bot);
        f0Grad.addColorStop(0, "#f59e0b");
        f0Grad.addColorStop(1, "#b45309");
        ctx.fillStyle = f0Grad;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(f0Left, f0Top, f0W, f0H, 6); else ctx.rect(f0Left, f0Top, f0W, f0H);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = 1.1; ctx.stroke();

        // Subtle c-ring vertical grooves + a-subunit H+ channel strip on left
        ctx.fillStyle = "rgba(15, 23, 42, 0.18)";
        ctx.fillRect(f0Left + 2, f0Top + 2, 7, f0H - 4);
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("F₀", xF0 + 3, imsBot + 17);

        // Central rotating gamma-stalk
        ctx.fillStyle = "#92400e";
        ctx.fillRect(xF0 - 3.5, f0Bot - 1, 7, f1Y - f0Bot);

        // Rotating F1 alpha3-beta3 hexameric catalytic rosette
        ctx.save();
        ctx.translate(xF0, f1Y);
        ctx.rotate(bioVizState.beRotorAng);
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          ctx.fillStyle = be.oligomycin ? "#64748b" : (k % 2 === 0 ? "#f59e0b" : "#fbbf24");
          ctx.strokeStyle = be.oligomycin ? "#475569" : "#b45309";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * f1RingR, Math.sin(a) * f1RingR, f1SubR, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
        }
        ctx.restore();

        // Central F1 hub label
        ctx.fillStyle = "#92400e";
        ctx.beginPath(); ctx.arc(xF0, f1Y, isNarrow ? 5.0 : 6.0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 8px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("F₁", xF0, f1Y + 2.8);

        if (be.oligomycin) {
          ctx.fillStyle = "#ef4444"; ctx.font = "800 13px 'IBM Plex Sans', sans-serif";
          ctx.fillText("✕", xF0, f0Top - 4);
        }
        ctx.restore();
      })();

      // Biochemical Electron Relay Pathway (connects redox centers cleanly below complex labels)
      const eRelayPts = isNadh
        ? [
            { s: 0.00, x: xCI + wCI * 0.72, y: matTop + 9 },
            { s: 0.12, x: xCI,              y: memMidY + 9 },
            { s: 0.32, x: xQ,               y: memMidY },
            { s: 0.49, x: xCIII,            y: memMidY + 9 },
            { s: 0.67, x: xCytC,            y: imsBot - 10 },
            { s: 0.84, x: xCIV,             y: memMidY + 9 },
            { s: 1.00, x: xCIV,             y: matTop + 10 }
          ]
        : [
            { s: 0.22, x: xCII,             y: matTop + 7 },
            { s: 0.27, x: xCII,             y: memMidY + 6 },
            { s: 0.34, x: xQ,               y: memMidY },
            { s: 0.49, x: xCIII,            y: memMidY + 9 },
            { s: 0.67, x: xCytC,            y: imsBot - 10 },
            { s: 0.84, x: xCIV,             y: memMidY + 9 },
            { s: 1.00, x: xCIV,             y: matTop + 10 }
          ];

      function getEtcElectronXY(s) {
        if (s <= eRelayPts[0].s) return eRelayPts[0];
        for (let i = 0; i < eRelayPts.length - 1; i++) {
          const p1 = eRelayPts[i], p2 = eRelayPts[i + 1];
          if (s <= p2.s) {
            const t = (s - p1.s) / Math.max(1e-5, p2.s - p1.s);
            return { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t };
          }
        }
        return eRelayPts[eRelayPts.length - 1];
      }

      // Faint dashed electron pathway guide
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      eRelayPts.forEach(function(pt, i) { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
      ctx.stroke();
      ctx.restore();

      // Animated Electron Particles (e⁻)
      bioVizState.beElectrons.forEach(function(el) {
        const pt = getEtcElectronXY(el.s);
        ctx.fillStyle = "#38bdf8";
        ctx.strokeStyle = "#0284c7";
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });

      // Animated Proton Pumping & Return (H⁺ along offset channels)
      const laneXs = [
        xCI - wCI * 0.28,
        xCIII - wCIII * 0.26,
        xCIV - wCIV * 0.26,
        be.uncoupled ? xDnp : (xF0 - wF0 * 0.24)
      ];
      bioVizState.beProtons.forEach(function(pr) {
        if (pr.lane === 0 && !activeCI) return;
        if (pr.lane === 1 && !activeCIII) return;
        if (pr.lane === 2 && !activeCIV) return;
        if (pr.lane === 3 && !be.uncoupled && !activeSyn) return;
        const isDown = pr.lane === 3;
        const px = laneXs[pr.lane] + pr.xOff * bw * 0.35;
        const py = isDown
          ? (imsBot - 12 + pr.life * (memH + 24))
          : (matTop + 10 - pr.life * (memH + 24));
        ctx.fillStyle = isDown && be.uncoupled ? "#f97316" : "#22c55e";
        ctx.beginPath(); ctx.arc(px, py, 3.0, 0, Math.PI * 2); ctx.fill();
      });

      // Clean, non-overlapping reaction & compartment labels (IBM Plex Sans — non-mono!)
      ctx.save();
      ctx.font = "700 " + (isNarrow ? "9px" : "9.5px") + " 'IBM Plex Sans', sans-serif";
      ctx.textAlign = "center";

      ctx.fillStyle = activeCI ? (ptState.darkMode ? "#60a5fa" : "#1d4ed8") : "#64748b";
      ctx.fillText("NADH → NAD⁺", xCI + wCI * 0.34, matTop + 33);

      ctx.fillStyle = activeCII ? (ptState.darkMode ? "#2dd4bf" : "#0f766e") : "#64748b";
      ctx.fillText("FADH₂ → FAD", xCII, matTop + 47);

      ctx.fillStyle = activeCIV ? (ptState.darkMode ? "#fca5a5" : "#b91c1c") : "#64748b";
      ctx.fillText(activeCIV ? (isNarrow ? "½O₂ → H₂O" : "½O₂ + 2H⁺ → H₂O") : "O₂ Blocked", xCIV, matTop + 33);

      if (be.oligomycin) {
        ctx.fillStyle = "#ef4444";
        ctx.fillText("ATP Blocked", xF0, matTop + 59);
      } else if (activeSyn) {
        ctx.fillStyle = ptState.darkMode ? "#4ade80" : "#15803d";
        ctx.fillText(isNarrow ? "ADP → ATP" : "ADP + Pᵢ → ATP", xF0, matTop + 59);
      } else {
        ctx.fillStyle = "#64748b";
        ctx.fillText("ATP Idle", xF0, matTop + 59);
      }

      ctx.textAlign = "left";
      ctx.fillStyle = textColor;
      ctx.font = "600 " + (isNarrow ? "9px" : "9.5px") + " 'IBM Plex Sans', sans-serif";
      ctx.fillText("Mitochondrial Matrix • O₂ Rate: " + Math.round(be.o2Rate * 100) + "% • P/O: " + be.poRatio.toFixed(2), bx + 8, by + bh - 29);
      ctx.restore();

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = textColor; ctx.font = "700 11px 'IBM Plex Sans', sans-serif";
      ctx.fillText("Inner Mitochondrial Membrane (" + be.donor.toUpperCase() + ")", bx, by - 8);

      const etcLeg = [
        { color: "#38bdf8", label: "e⁻" },
        { color: "#22c55e", label: "H⁺" },
        { color: "#f59e0b", label: "F₀F₁" }
      ];
      if (be.uncoupled) etcLeg.push({ color: "#f97316", label: "DNP (Heat)" });
      else if (be.etcBlocked || be.oligomycin) etcLeg.push({ color: "#ef4444", label: "Blocked" });
      drawLegendPill(ctx, bx, by + bh, bw - 34, etcLeg, textColor);

      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        let hLines = [
          "PMF Δp = " + be.pmfMv.toFixed(0) + " mV • P/O = " + be.poRatio.toFixed(2),
          "O₂ Rate: " + Math.round(be.o2Rate * 100) + "% (" + (be.uncoupled ? "Uncoupled" : (be.etcBlocked || be.oligomycin ? "Inhibited" : "Coupled")) + ")"
        ];
        if (py >= imsBot - 22 && py <= matTop + 44) {
          if (Math.abs(px - xCI) < wCI * 0.9) hLines = ["Complex I (NADH Dehydrogenase)", isNadh ? (activeCI ? "Oxidizes NADH • Pumps 4 H⁺" : "Blocked by Rotenone") : "Bypassed when FADH₂ is donor"];
          else if (Math.abs(px - xCII) < wCII * 0.7) hLines = ["Complex II (Succinate Dehydrogenase)", activeCII ? "Oxidizes FADH₂ → Q (0 H⁺ pumped)" : "Inactive (NADH mode)"];
          else if (Math.abs(px - xQ) < 18) hLines = ["Ubiquinone (Coenzyme Q)", "Mobile hydrophobic e⁻ carrier (Q → QH₂)"];
          else if (Math.abs(px - xCIII) < wCIII * 0.65) hLines = ["Complex III (Cytochrome bc₁)", activeCIII ? "Q-cycle → Cyt c • Pumps 4 H⁺" : "Blocked (Antimycin A / upstream)"];
          else if (Math.abs(px - xCytC) < 18 && py <= imsBot + 6) hLines = ["Cytochrome c", "IMS mobile heme shuttle (CIII → CIV)"];
          else if (Math.abs(px - xCIV) < wCIV * 0.65) hLines = ["Complex IV (Cyt c Oxidase)", activeCIV ? "½O₂ + 2H⁺ → H₂O • Pumps 2 H⁺" : "Blocked (Cyanide / upstream)"];
          else if (be.uncoupled && Math.abs(px - xDnp) < 16) hLines = ["DNP / FCCP Uncoupler", "Protonophore short-circuits Δp → Heat"];
          else if (Math.abs(px - xF0) < wF0 * 0.85) hLines = ["F₀F₁ ATP Synthase", activeSyn ? "H⁺ flow spins F₁ (~4 H⁺ per ATP)" : (be.oligomycin ? "Blocked by Oligomycin" : "Idle (insufficient PMF)")];
        }
        return { x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh), lines: hLines };
      };
      return;
    }

    const gc = Math.max(20, Math.min(80, parseFloat(document.getElementById("bioNaGcNum").value) || 52));
    const saltMm = Math.max(10, parseFloat(document.getElementById("bioNaSalt").value) || 150);
    const bp = Math.max(12, parseFloat(document.getElementById("bioNaLen").value) || 40);
    const form = Math.max(0, Math.min(50, parseFloat(document.getElementById("bioNaForm").value) || 0));
    const a260 = Math.max(0.01, parseFloat(document.getElementById("bioNaA260").value) || 1.20);
    const a280 = Math.max(0.01, parseFloat(document.getElementById("bioNaA280").value) || 0.65);
    const tm = 81.5 + 16.6 * Math.log10(saltMm / 1000) + 0.41 * gc - 500 / bp - 0.63 * form;
    const dH = (7.5 + 0.025 * gc) * Math.min(bp, 45) * 1000;
    const theta = 1 / (1 + Math.exp((dH / 8.3144626) * (1 / (bioVizState.naTemp + 273.15) - 1 / (tm + 273.15))));

    if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const ratio = a260 / a280;
      const purityTag = ratio < 1.7 ? "Protein contam." : (ratio > 2.0 ? "RNA-rich" : "Pure dsDNA");
      const naBadge = ratio >= 1.75 && ratio <= 2.0
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Pure dsDNA (" + ratio.toFixed(2) + ")</span>"
        : '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " " + purityTag + " (" + ratio.toFixed(2) + ")</span>";
      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Sample Purity</span>' + naBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">T<sub>m</sub></div><div class="res-metric-val">' + tm.toFixed(1) + " °C</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Melted</div><div class="res-metric-val">' + Math.round(theta * 100) + "%</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>T<sub>m</sub> =</strong> 81.5 + 16.6·log<sub>10</sub>[Na⁺] + 0.41(%GC) − 500/N − 0.63(%Form)</span>" +
        '<span class="mono">Stage T = ' + bioVizState.naTemp.toFixed(1) + " °C • A₂₆₀/A₂₈₀ = " + ratio.toFixed(2) + "</span>"
      );
    }

    conceptTitle.innerHTML = "dsDNA Melting Bubbles, Na⁺ Screening &amp; A₂₆₀/A₂₈₀ Purity";
    conceptText.innerHTML =
      "AT-rich interior segments unzip first into local melting bubbles before triple-bonded G≡C clamps separate; click the thermal bar below the helix to hold any temperature.";

    const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 68) * 0.56 } : { x: 20, y: 30, w: W * 0.62, h: H - 56 };
    const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 26, w: W - 40, h: (H - 68) * 0.44 } : { x: W * 0.68, y: 30, w: W * 0.28, h: H - 56 };

    ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
    ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);
    ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

    ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText("Double Helix (" + bioVizState.naTemp.toFixed(0) + " °C vs Tₘ " + tm.toFixed(1) + " °C)", s1.x, s1.y - 8);
    ctx.fillText("UV Purity (A₂₆₀/A₂₈₀)", s2.x, s2.y - 8);

    const nPairs = 14;
    const midY = s1.y + s1.h * 0.38;
    const nGC = Math.round((gc / 100) * nPairs);
    const seqPattern = [0, 13, 1, 12, 2, 11, 3, 10, 4, 9, 5, 8, 6, 7];
    const isGcIdx = new Set(seqPattern.slice(0, nGC));
    const nSalt = Math.min(8, Math.max(1, Math.round(Math.log10(saltMm) * 2.5)));

    // Precompute pair openness & smooth sinusoidal helix coordinates
    const xStart = s1.x + 24, xSpan = s1.w - 48;
    const pairInfos = [];
    for (let i = 0; i < nPairs; i++) {
      const isGC = isGcIdx.has(i);
      const localTm = isGC ? (tm + 6.5) : (tm - 6.5);
      const pairOpen = 1 / (1 + Math.exp((dH / 8.3144626) * (1 / (bioVizState.naTemp + 273.15) - 1 / (localTm + 273.15))));
      pairInfos.push({ u: i / (nPairs - 1), isGC: isGC, open: pairOpen });
    }

    function openAtU(u) {
      const f = u * (nPairs - 1);
      const i0 = Math.min(nPairs - 1, Math.max(0, Math.floor(f)));
      const i1 = Math.min(nPairs - 1, i0 + 1);
      const frac = f - i0;
      return pairInfos[i0].open * (1 - frac) + pairInfos[i1].open * frac;
    }

    // Draw base-pair rungs & complementary bases first
    pairInfos.forEach(function(pf, i) {
      const px = xStart + pf.u * xSpan;
      const phase = pf.u * Math.PI * 3.1 + emSimState.t * 0.55;
      const amp = 13 + pf.open * (s1.h * 0.16);
      const sVal = Math.sin(phase) * (1 - pf.open * 0.72);
      const y1 = midY - Math.max(5, Math.abs(sVal) * amp + pf.open * (s1.h * 0.13));
      const y2 = midY + Math.max(5, Math.abs(sVal) * amp + pf.open * (s1.h * 0.13));
      const topFlip = sVal >= 0;
      const ty = topFlip ? y1 : y2;
      const by = topFlip ? y2 : y1;

      if (pf.open < 0.45 && Math.abs(by - ty) > 10) {
        ctx.strokeStyle = pf.isGC ? "rgba(22, 163, 74, 0.72)" : "rgba(245, 158, 11, 0.72)";
        ctx.lineWidth = 1.4;
        const nHb = pf.isGC ? 3 : 2;
        for (let h = 0; h < nHb; h++) {
          const hx = px + (h - (nHb - 1) / 2) * 2.8;
          ctx.beginPath(); ctx.moveTo(hx, Math.min(ty, by) + 5); ctx.lineTo(hx, Math.max(ty, by) - 5); ctx.stroke();
        }
      }

      const dir = ty < by ? 1 : -1;
      ctx.fillStyle = pf.isGC ? "#2563eb" : "#dc2626";
      ctx.fillRect(px - 3.2, ty, 6.4, dir * 7);
      ctx.fillStyle = pf.isGC ? "#16a34a" : "#f59e0b";
      ctx.fillRect(px - 3.2, by, 6.4, -dir * 7);
    });

    // Draw smooth 3D-shaded sinusoidal sugar-phosphate backbones
    const steps = 64;
    for (let s = 0; s < steps; s++) {
      const u0 = s / steps, u1 = (s + 1) / steps;
      const p0 = u0 * Math.PI * 3.1 + emSimState.t * 0.55;
      const p1 = u1 * Math.PI * 3.1 + emSimState.t * 0.55;
      const op0 = openAtU(u0), op1 = openAtU(u1);
      const amp0 = 13 + op0 * (s1.h * 0.16), amp1 = 13 + op1 * (s1.h * 0.16);
      const sv0 = Math.sin(p0) * (1 - op0 * 0.72), sv1 = Math.sin(p1) * (1 - op1 * 0.72);
      const d0 = Math.max(5, Math.abs(sv0) * amp0 + op0 * (s1.h * 0.13));
      const d1 = Math.max(5, Math.abs(sv1) * amp1 + op1 * (s1.h * 0.13));

      const x0 = xStart + u0 * xSpan, x1 = xStart + u1 * xSpan;
      const yA0 = midY - (sv0 >= 0 ? d0 : -d0), yA1 = midY - (sv1 >= 0 ? d1 : -d1);
      const yB0 = midY + (sv0 >= 0 ? d0 : -d0), yB1 = midY + (sv1 >= 0 ? d1 : -d1);
      const frontA = Math.cos(p0) >= 0;

      ctx.lineCap = "round";
      ctx.strokeStyle = ptState.darkMode
        ? (frontA ? "#e2e8f0" : "rgba(148, 163, 184, 0.45)")
        : (frontA ? "#0f172a" : "rgba(100, 116, 139, 0.45)");
      ctx.lineWidth = frontA ? 3.0 : 2.0;
      ctx.beginPath(); ctx.moveTo(x0, yA0); ctx.lineTo(x1, yA1); ctx.stroke();

      ctx.strokeStyle = ptState.darkMode
        ? (!frontA ? "#e2e8f0" : "rgba(148, 163, 184, 0.45)")
        : (!frontA ? "#0f172a" : "rgba(100, 116, 139, 0.45)");
      ctx.lineWidth = !frontA ? 3.0 : 2.0;
      ctx.beginPath(); ctx.moveTo(x0, yB0); ctx.lineTo(x1, yB1); ctx.stroke();
    }

    for (let k = 0; k < nSalt; k++) {
      const sx = s1.x + 24 + (k / Math.max(1, nSalt - 1)) * (s1.w - 48);
      const syOff = Math.sin(emSimState.t * 2.2 + k) * 3;
      ctx.fillStyle = "#06b6d4";
      ctx.beginPath(); ctx.arc(sx, midY - 28 - (k % 2) * 8 + syOff, 3.6, 0, Math.PI * 2); ctx.fill();
    }

    if (form > 5) {
      const nForm = Math.round((form / 50) * 5);
      for (let k = 0; k < nForm; k++) {
        const fx = s1.x + 38 + k * ((s1.w - 76) / Math.max(1, nForm));
        ctx.fillStyle = "#9333ea";
        ctx.beginPath(); ctx.arc(fx, midY, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }

    const barSc = { x: s1.x + 42, y: s1.y + s1.h - 36, w: s1.w - 84, h: 8 };
    const tmFrac = Math.max(0, Math.min(1, (tm - 20) / 85));
    const tFrac = Math.max(0, Math.min(1, (bioVizState.naTemp - 20) / 85));

    ctx.fillStyle = gridColor;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(barSc.x, barSc.y, barSc.w, barSc.h, 4);
    else ctx.rect(barSc.x, barSc.y, barSc.w, barSc.h);
    ctx.fill();

    ctx.fillStyle = "#7b1113";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(barSc.x, barSc.y, Math.max(6, tFrac * barSc.w), barSc.h, 4);
    else ctx.rect(barSc.x, barSc.y, Math.max(6, tFrac * barSc.w), barSc.h);
    ctx.fill();

    const tmX = barSc.x + tmFrac * barSc.w;
    ctx.fillStyle = "#d97706";
    ctx.fillRect(tmX - 1.5, barSc.y - 4, 3, barSc.h + 8);
    ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Tₘ", tmX, barSc.y - 8);

    const knobX = barSc.x + tFrac * barSc.w;
    const knobY = barSc.y + barSc.h / 2;
    ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113";
    ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(knobX, knobY, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("20°C", barSc.x - 6, knobY + 3);
    ctx.textAlign = "left";
    ctx.fillText("105°C", barSc.x + barSc.w + 6, knobY + 3);

    drawLegendStrip(ctx, s1.x, s1.y + s1.h - 11, s1.w, [
      { color: "#16a34a", label: "G≡C" },
      { color: "#f59e0b", label: "A=T" },
      { color: "#06b6d4", label: "Na⁺" },
      { color: "#9333ea", label: "Formamide" }
    ], textColor);

    const uvMax = Math.max(a260 * 1.4, a280, 1.5);
    const uBarH = Math.max(36, Math.min(s2.h - 46, s2.h * 0.64)), uBarW = isNarrow ? 32 : 24;
    const uTop = s2.y + Math.max(8, (s2.h - (uBarH + 34)) / 2);
    const x260 = s2.x + s2.w * (isNarrow ? 0.37 : 0.34) - uBarW / 2;
    const x280 = s2.x + s2.w * (isNarrow ? 0.63 : 0.66) - uBarW / 2;
    const f260 = Math.min(1, (a260 * (1 + 0.38 * theta)) / uvMax);
    const f280 = Math.min(1, a280 / uvMax);

    // Quartz cuvette bars + subtle 1.80x reference check
    [ [x260, f260, "rgba(37, 99, 235, 0.85)", "260 nm"], [x280, f280, "rgba(147, 51, 234, 0.85)", "280 nm"] ].forEach(function(bar) {
      ctx.strokeStyle = textColor; ctx.lineWidth = 1.4;
      ctx.strokeRect(bar[0], uTop, uBarW, uBarH);
      const fillH = Math.max(3, bar[1] * uBarH);
      ctx.fillStyle = bar[2];
      ctx.fillRect(bar[0] + 1.5, uTop + uBarH - fillH, uBarW - 3, fillH);
      ctx.fillStyle = textColor; ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText(bar[3], bar[0] + uBarW / 2, uTop + uBarH + 14);
    });

    ctx.fillStyle = textColor; ctx.font = "700 11px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
    ctx.fillText("Ratio = " + (a260 / a280).toFixed(2), s2.x + s2.w / 2, uTop + uBarH + 30);
    ctx.textAlign = "left";
      
    vlabState.hoverSolver = function(px, py) {
      if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
        return { x: px, y: py, noLine: true, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: ["Temp: " + bioVizState.naTemp.toFixed(1) + " °C (Drag slider to scrub)", Math.round(theta * 100) + "% melted • " + gc + "% GC"] };
      }
      return null;
    };
    function updateNaTempFromPx(px) {
      const f = Math.max(0, Math.min(1, (px - barSc.x) / barSc.w));
      bioVizState.naAutoSweep = false;
      bioVizState.naTemp = 20 + f * 85;
      renderActiveVLab();
    }
    vlabState.clickSolver = function(px, py) {
      if (px >= barSc.x - 14 && px <= barSc.x + barSc.w + 14 && py >= barSc.y - 20 && py <= barSc.y + barSc.h + 20) {
        vlabState.hoverPt = null;
        updateNaTempFromPx(px);
      }
    };
    vlabState.dragSolver = function(px, py, isStart) {
      if (isStart && !(px >= barSc.x - 14 && px <= barSc.x + barSc.w + 14 && py >= barSc.y - 20 && py <= barSc.y + barSc.h + 20)) {
        return false;
      }
      updateNaTempFromPx(px);
      return true;
    };
  }
  
  const envSoilVizState = {
    ready: false,
    lastKey: "",
    soilBubbles: [],
    soilUptake: [],
    riverParts: [],
    riverFish: [],
    metalFlocs: [],
    gacIons: [],
    rainDrops: [],
    oceanCo2: [],
    oceanIons: [],
    oceanSparks: [],
    leachIons: [],
    xylemDots: [],
    smogHour: 13.5,
    smogAutoCycle: true,
    smogPlumes: [],
    smogCars: []
  };

  function initEnvSoilViz() {
    envSoilVizState.ready = true;
    envSoilVizState.lastKey = vlabState.active + ":" + (vlabState.envSub || "");

    envSoilVizState.soilBubbles = [];
    for (let i = 0; i < 14; i++) {
      envSoilVizState.soilBubbles.push({
        x: 0.14 + ((i * 0.17) % 0.72),
        life: (i * 0.11) % 1,
        spd: 0.24 + (i % 3) * 0.06
      });
    }
    envSoilVizState.soilUptake = [];
    for (let i = 0; i < 6; i++) {
      envSoilVizState.soilUptake.push({ life: (i / 6), branch: (i % 3) - 1 });
    }

    envSoilVizState.riverParts = [];
    for (let i = 0; i < 30; i++) {
      envSoilVizState.riverParts.push({
        x: (i / 30),
        y: 0.14 + ((i * 0.23) % 0.72),
        spd: 0.12 + (i % 4) * 0.025,
        isO2: i % 2 === 0
      });
    }
    envSoilVizState.riverFish = [
      { x: 0.18, y: 0.44, dir: 1 },
      { x: 0.68, y: 0.62, dir: -1 },
      { x: 0.84, y: 0.48, dir: 1 }
    ];

    envSoilVizState.metalFlocs = [];
    for (let i = 0; i < 18; i++) {
      envSoilVizState.metalFlocs.push({
        x: 0.12 + ((i * 0.21) % 0.76),
        y: 0.18 + ((i * 0.29) % 0.52),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.06),
        vy: 0.08 + (i % 3) * 0.04
      });
    }
    envSoilVizState.gacIons = [];
    for (let i = 0; i < 12; i++) {
      envSoilVizState.gacIons.push({
        x: 0.16 + ((i * 0.19) % 0.68),
        y: (i * 0.13) % 1,
        spd: 0.28 + (i % 3) * 0.06
      });
    }

    envSoilVizState.rainDrops = [];
    for (let i = 0; i < 22; i++) {
      envSoilVizState.rainDrops.push({
        x: 0.08 + ((i * 0.17) % 0.84),
        y: (i * 0.13) % 1,
        spd: 0.55 + (i % 3) * 0.12
      });
    }

    envSoilVizState.oceanCo2 = [];
    for (let i = 0; i < 14; i++) {
      envSoilVizState.oceanCo2.push({
        x: 0.10 + ((i * 0.23) % 0.80),
        y: 0.06 + ((i * 0.19) % 0.34),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.07),
        vy: 0.08 + (i % 3) * 0.03
      });
    }
    envSoilVizState.oceanIons = [];
    for (let i = 0; i < 16; i++) {
      envSoilVizState.oceanIons.push({
        x: 0.10 + ((i * 0.27) % 0.80),
        y: 0.38 + ((i * 0.21) % 0.36),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.05),
        vy: ((i % 3 === 0 ? 1 : -1) * 0.04)
      });
    }
    envSoilVizState.oceanSparks = [];
    for (let i = 0; i < 10; i++) {
      envSoilVizState.oceanSparks.push({
        x: 0.14 + (i % 5) * 0.17 + (i >= 5 ? 0.04 : -0.04),
        life: (i * 0.17) % 1
      });
    }

    envSoilVizState.leachIons = [];
    for (let i = 0; i < 18; i++) {
      envSoilVizState.leachIons.push({
        x: 0.12 + ((i * 0.19) % 0.76),
        y: 0.28 + ((i * 0.23) % 0.44),
        vx: ((i % 2 === 0 ? 1 : -1) * 0.04),
        vy: 0.09 + (i % 3) * 0.03
      });
    }
    envSoilVizState.xylemDots = [];
    for (let i = 0; i < 8; i++) {
      envSoilVizState.xylemDots.push({ life: (i / 8), lane: i % 2 });
    }

    envSoilVizState.smogHour = 13.5;
    envSoilVizState.smogAutoCycle = true;
    envSoilVizState.smogPlumes = [];
    for (let i = 0; i < 16; i++) {
      envSoilVizState.smogPlumes.push({
        x: 0.12 + ((i * 0.17) % 0.76),
        y: 0.74 - ((i * 0.11) % 0.42),
        life: (i * 0.15) % 1,
        kind: i % 2 === 0 ? "no" : "voc"
      });
    }
    envSoilVizState.smogCars = [];
    for (let i = 0; i < 10; i++) {
      envSoilVizState.smogCars.push({
        x: (i / 10),
        dir: i % 2 === 0 ? 1 : -1,
        spd: 0.14 + (i % 3) * 0.04
      });
    }
      envSoilVizState.ecoToxDots = [];
    for (let i = 0; i < 20; i++) {
      const ang = (i * 2.3) % (Math.PI * 2);
      envSoilVizState.ecoToxDots.push({
        x: 0.10 + ((i * 0.21) % 0.80),
        y: 0.18 + ((i * 0.29) % 0.56),
        vx: Math.cos(ang) * 0.08,
        vy: Math.sin(ang) * 0.07
      });
    }
    envSoilVizState.ecoFish = [
      { x: 0.22, y: 0.34, dir: 1 },
      { x: 0.55, y: 0.52, dir: -1 },
      { x: 0.78, y: 0.40, dir: 1 },
      { x: 0.38, y: 0.64, dir: -1 }
    ];
  }

  function stepEnvSoilViz(dt) {
    const curKey = vlabState.active + ":" + (vlabState.envSub || "");
    if (!envSoilVizState.ready || envSoilVizState.lastKey !== curKey) initEnvSoilViz();

    if (vlabState.active === "soil") {
      const cec = parseFloat(document.getElementById("soilTexture")?.value) || 18;
      const basePH = Math.max(3.5, Math.min(7.0, parseFloat(document.getElementById("soilInitPhNum")?.value) || 4.65));
      const lime = parseFloat(document.getElementById("soilLimeNum")?.value) || 0;
      const soilPH = Math.min(7.8, basePH + (lime * 10.5) / cec);
      if (lime > 0.1 && soilPH < 7.2) {
        envSoilVizState.soilBubbles.forEach(function(b) {
          b.life += dt * b.spd * (0.6 + Math.min(2, lime * 0.2));
          if (b.life >= 1) b.life = 0;
        });
      }
      const uptakeSpd = (soilPH >= 5.2 && soilPH <= 7.4) ? 0.45 : 0.20;
      envSoilVizState.soilUptake.forEach(function(u) {
        u.life += dt * uptakeSpd;
        if (u.life >= 1) u.life = 0;
      });
      return;
    }

    const sub = vlabState.envSub || "watershed";
    if (sub === "watershed") {
      const wsMode = document.getElementById("envWsMode")?.value || "dosag";
      if (wsMode === "dosag") {
        const flow = Math.max(0.5, parseFloat(document.getElementById("envStreamFlow")?.value) || 2.0);
        const d = computeEnvDoSagParams();
        envSoilVizState.riverParts.forEach(function(p) {
          p.x += p.spd * (flow / 2.0) * dt;
          if (p.x > 1.0) p.x = 0.02;
        });
        envSoilVizState.riverFish.forEach(function(f) {
          const localDo = d.doAtKm(f.x * d.maxKm).doVal;
          const nextX = Math.max(0.05, Math.min(0.95, f.x + f.dir * 0.04));
          const nextDo = d.doAtKm(nextX * d.maxKm).doVal;
          if (localDo < 4.0) {
            f.x += f.dir * 0.015 * dt;
          } else if (localDo < 4.8) {
            f.dir = f.x * d.maxKm < d.critKm ? -1 : 1;
            f.x += f.dir * 0.095 * dt;
          } else {
            if (nextDo < 4.8) f.dir *= -1;
            f.x += f.dir * 0.055 * dt;
          }
          if (f.x < 0.06) { f.x = 0.06; f.dir = 1; }
          if (f.x > 0.94) { f.x = 0.94; f.dir = -1; }
        });
      } else if (wsMode === "metal") {
        const mSt = computeEnvMetalState();
        envSoilVizState.metalFlocs.forEach(function(m) {
          m.x += m.vx * dt;
          if (m.x < 0.08 || m.x > 0.92) m.vx *= -1;
          if (mSt.precipitates) {
            m.y += m.vy * dt;
            if (m.y > 0.86) m.y = 0.18;
          } else {
            m.y += Math.sin(emSimState.t * 2 + m.x * 10) * 0.06 * dt;
            if (m.y < 0.16) m.y = 0.16;
            if (m.y > 0.72) m.y = 0.72;
          }
        });
        envSoilVizState.gacIons.forEach(function(g) {
          g.y += g.spd * dt;
          if (g.y > 1.0) g.y = 0;
        });
      } else {
        const natAlk = parseFloat(document.getElementById("envWatershedAlk")?.value) || 65;
        const limeDose = Math.max(0, parseFloat(document.getElementById("envLimeRemed")?.value) || 0);
        const alkMg = natAlk + limeDose;
        const loadMeq = Math.max(0, parseFloat(document.getElementById("envAcidLoadNum")?.value) || 0.9);
        if (loadMeq > 0.02) {
          envSoilVizState.rainDrops.forEach(function(r) {
            r.y += r.spd * (0.5 + loadMeq * 0.35) * dt;
            if (r.y > 0.76) r.y = 0.18;
          });
        }
        if (loadMeq > 0.02 && alkMg > 10) {
          envSoilVizState.soilBubbles.forEach(function(b) {
            b.life += dt * b.spd;
            if (b.life >= 1) b.life = 0;
          });
        }
      }
      return;
    }
  
    if (sub === "ocean") {
      const pco2 = parseFloat(document.getElementById("envPco2Num")?.value) || 425;
      const flux = 0.6 + (pco2 / 600);
      envSoilVizState.oceanCo2.forEach(function(c) {
        c.x += c.vx * dt;
        c.y += c.vy * flux * dt;
        if (c.x < 0.08 || c.x > 0.92) c.vx *= -1;
        if (c.y > 0.44) c.y = 0.06;
      });
      envSoilVizState.oceanIons.forEach(function(ion) {
        ion.x += ion.vx * dt;
        ion.y += ion.vy * dt;
        if (ion.x < 0.08 || ion.x > 0.92) ion.vx *= -1;
        if (ion.y < 0.36 || ion.y > 0.72) ion.vy *= -1;
      });
      envSoilVizState.oceanSparks.forEach(function(sp) {
        sp.life += dt * 0.48;
        if (sp.life >= 1) sp.life = 0;
      });
      return;
    }

    if (sub === "leaching") {
      const lSt = computeEnvLeachingParams();
      const nMobile = Math.round((lSt.mobPct / 100) * envSoilVizState.leachIons.length);
      const edtaBoost = lSt.phytoMult > 1.65 ? 1.25 : 1.0;
      envSoilVizState.rainDrops.forEach(function(r) {
        r.y += r.spd * 0.45 * dt;
        if (r.y > 0.78) r.y = 0.14;
      });
      envSoilVizState.leachIons.forEach(function(ion, idx) {
        if (idx < nMobile) {
          ion.y += ion.vy * dt * (0.5 + lSt.mobPct / 65) * edtaBoost;
          if (ion.y > 0.88) ion.y = 0.29;
        } else {
          ion.x += Math.sin(emSimState.t * 2 + idx) * 0.015 * dt;
          if (ion.y > 0.67 || ion.y < 0.29) ion.y = 0.34 + ((idx * 0.11) % 0.31);
        }
      });
      envSoilVizState.xylemDots.forEach(function(xd) {
        xd.life += dt * (0.28 * lSt.phytoMult);
        if (xd.life >= 1) xd.life = 0;
      });
      return;
    }

      if (sub === "ecotox") {
      const ec = computeEcotoxState();
      const vigor = ec.mode === "dose_ssd" ? Math.max(0.08, 1 - ec.mortPct / 100) : 0.85;
      envSoilVizState.ecoToxDots.forEach(function(d) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.x < 0.08) { d.x = 0.08; d.vx = Math.abs(d.vx); }
        if (d.x > 0.92) { d.x = 0.92; d.vx = -Math.abs(d.vx); }
        if (d.y < 0.16) { d.y = 0.16; d.vy = Math.abs(d.vy); }
        if (d.y > 0.74) { d.y = 0.74; d.vy = -Math.abs(d.vy); }
      });
      envSoilVizState.ecoFish.forEach(function(f, idx) {
        const alive = (idx / envSoilVizState.ecoFish.length) >= (ec.mortPct / 100);
        const spd = alive ? (0.07 * vigor) : 0.008;
        f.x += f.dir * spd * dt;
        if (f.x < 0.10) { f.x = 0.10; f.dir = 1; }
        if (f.x > 0.90) { f.x = 0.90; f.dir = -1; }
      });
      return;
    }

    if (envSoilVizState.smogAutoCycle) {
      envSoilVizState.smogHour = (envSoilVizState.smogHour + dt * 1.4) % 24;
    }
    const inv = parseFloat(document.getElementById("envInversion")?.value) || 1.0;
    const windSpd = inv < 0.8 ? 0.22 : (inv > 1.2 ? 0.03 : 0.10);
    envSoilVizState.smogPlumes.forEach(function(p) {
      p.life += dt * 0.45;
      p.x += windSpd * dt;
      if (p.x > 0.92) p.x = 0.12;
      if (p.life >= 1) p.life = 0;
    });
    envSoilVizState.smogCars.forEach(function(c) {
      c.x = (c.x + c.dir * c.spd * dt + 1) % 1;
    });
  }

  function renderSoilViz(ctx, W, H, textColor, gridColor) {
    if (!envSoilVizState.ready || envSoilVizState.lastKey !== "soil:") initEnvSoilViz();
    const cec = parseFloat(document.getElementById("soilTexture").value) || 18;
    const crop = document.getElementById("soilCrop").value;
    const lime = parseFloat(document.getElementById("soilLimeNum").value) || 0;
    const basePH = Math.max(3.5, Math.min(7.0, parseFloat(document.getElementById("soilInitPhNum")?.value) || 4.65));
    const targetPH = ({ rice: 6.0, corn: 6.2, legume: 6.5 }[crop]) || 6.2;
    const soilPH = Math.min(7.8, basePH + (lime * 10.5) / cec);
    const baseSat = Math.min(100, Math.round(28 + ((soilPH - 4.5) / 2.8) * 72));
    const reqLime = Math.max(0, ((targetPH - basePH) * cec) / 10.5);
    const nA = Math.round(Math.max(25, Math.min(100, 100 - Math.abs(soilPH - 6.5) * 32)));
    const pA = Math.round(Math.max(15, Math.min(100, 100 - Math.abs(soilPH - 6.5) * 42)));
    const kA = Math.round(Math.max(30, Math.min(100, 100 - Math.abs(soilPH - 6.4) * 28)));
    const now = performance.now();

    if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const phBadge = Math.abs(soilPH - targetPH) <= 0.3
        ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Optimal Crop pH</span>"
        : (soilPH < targetPH - 0.3
          ? '<span class="lab-status-pill warn">Acidic — Needs Lime</span>'
          : (lime <= 0 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Above Target (No Lime Needed)</span>" : '<span class="lab-status-pill warn">Over-Limed (&gt; Target)</span>'));
      const fertRec = crop === "rice" ? "90-30-30 kg NPK/ha" : (crop === "corn" ? "120-60-60 kg NPK/ha" : "30-60-60 kg NPK/ha");
      document.getElementById("soilReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Liming Status</span>' + phBadge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Soil pH</div><div class="res-metric-val">' + soilPH.toFixed(2) + "</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Lime Req.</div><div class="res-metric-val">' + reqLime.toFixed(2) + " t/ha</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>Exchange:</strong> 2 Soil–H⁺ + CaCO₃ → Soil–Ca²⁺ + H₂O + CO₂↑</span>" +
        '<span class="mono">CEC = ' + cec + " cmol(+)/kg • Base Sat. " + baseSat + "% • " + fertRec + "</span>"
      );
      syncSoilLabChallenge();
      const barsEl = document.getElementById("soilNutrientBars");
      if (barsEl) {
        barsEl.innerHTML = [["Nitrogen (N)", nA], ["Phosphorus (P)", pA], ["Potassium (K)", kA]].map(function(it) {
          return '<div class="nutrient-row"><div class="nutrient-row-head"><span>' + it[0] + "</span><span>" + it[1] + '%</span></div><div class="nutrient-track"><div class="nutrient-fill" style="width:' + it[1] + '%"></div></div></div>';
        }).join("");
      }
    }

    document.getElementById("labConceptTitle").textContent = "Soil Clay Micelle Exchange & Rhizosphere Health";
    document.getElementById("labConceptText").textContent =
      "Dissolving CaCO₃ swaps out Al³⁺ and H⁺ on clay micelles with Ca²⁺, releasing locked-up phosphate and restoring root N–P–K uptake; over-liming above pH 7.4 causes Ca–P and micronutrient lockup.";

    const bx = 20, by = 28, bw = W - 40, bh = H - 52;
    const gndY = by + bh * 0.38;

    ctx.fillStyle = "rgba(56, 189, 248, 0.08)";
    ctx.fillRect(bx, by, bw, gndY - by);
    if (crop === "rice") {
      ctx.fillStyle = "rgba(14, 165, 233, 0.25)";
      ctx.fillRect(bx, gndY - 12, bw, 12);
    }
    ctx.fillStyle = ptState.darkMode ? "rgba(120, 53, 15, 0.42)" : "rgba(180, 83, 9, 0.16)";
    ctx.fillRect(bx, gndY, bw, by + bh - gndY);
    ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText("Rhizosphere & Clay Micelles (CEC " + cec + " • pH " + soilPH.toFixed(2) + ")", bx, by - 8);

    const plantHealthy = soilPH >= 5.2 && soilPH <= 7.4;
    const rootDepth = plantHealthy ? (bh * 0.42) : (bh * 0.20);
    const stemX = bx + bw * (isNarrow ? 0.24 : 0.25);

    // Subtle rhizosphere moisture/pH halo around root zone
    const rhizoGrad = ctx.createRadialGradient(stemX, gndY + rootDepth * 0.48, 4, stemX, gndY + rootDepth * 0.48, rootDepth * 0.95);
    rhizoGrad.addColorStop(0, plantHealthy ? "rgba(22, 163, 74, 0.14)" : "rgba(217, 119, 6, 0.12)");
    rhizoGrad.addColorStop(1, "rgba(22, 163, 74, 0)");
    ctx.fillStyle = rhizoGrad;
    ctx.beginPath();
    ctx.ellipse(stemX, gndY + rootDepth * 0.48, rootDepth * 0.95, rootDepth * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = plantHealthy ? "#16a34a" : "#ca8a04";
    ctx.lineCap = "round";
    if (crop === "rice") {
      ctx.lineWidth = 2.4;
      [-14, -4, 6, 16].forEach(function(off, idx) {
        ctx.beginPath();
        ctx.moveTo(stemX + off * 0.4, gndY);
        ctx.quadraticCurveTo(stemX + off * 1.1, gndY - bh * 0.18, stemX + off * 1.6, gndY - bh * (0.24 + (idx % 2) * 0.05));
        ctx.stroke();
      });
    } else if (crop === "corn") {
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(stemX, gndY); ctx.lineTo(stemX, gndY - bh * 0.30); ctx.stroke();
      ctx.lineWidth = 2.4;
      [-1, 1].forEach(function(dir, idx) {
        ctx.beginPath();
        ctx.moveTo(stemX, gndY - bh * (0.12 + idx * 0.06));
        ctx.quadraticCurveTo(stemX + dir * 24, gndY - bh * 0.28, stemX + dir * 36, gndY - bh * 0.16);
        ctx.stroke();
      });
      ctx.fillStyle = "#facc15";
      ctx.beginPath(); ctx.arc(stemX, gndY - bh * 0.31, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(stemX, gndY); ctx.lineTo(stemX, gndY - bh * 0.24); ctx.stroke();
      ctx.fillStyle = plantHealthy ? "#16a34a" : "#ca8a04";
      [[-14, -0.18], [14, -0.18], [0, -0.26]].forEach(function(lf) {
        ctx.beginPath(); ctx.arc(stemX + lf[0], gndY + bh * lf[1], 7, 0, Math.PI * 2); ctx.fill();
      });
    }

    ctx.strokeStyle = plantHealthy ? "#f8fafc" : "#b45309";
    ctx.lineWidth = 2.0;
    for (let r = -2; r <= 2; r++) {
      ctx.beginPath();
      ctx.moveTo(stemX, gndY);
      ctx.quadraticCurveTo(stemX + r * 14, gndY + rootDepth * 0.48, stemX + r * 20, gndY + rootDepth);
      ctx.stroke();
      if (crop === "legume" && soilPH >= 5.5 && r !== 0) {
        ctx.fillStyle = "#f472b6";
        ctx.beginPath(); ctx.arc(stemX + r * 11, gndY + rootDepth * 0.52, 3.6, 0, Math.PI * 2); ctx.fill();
      }
    }

    envSoilVizState.soilUptake.forEach(function(u) {
      const r = u.branch;
      const t = 1 - u.life;
      const omt = 1 - t;
      const p1x = stemX + r * 14, p1y = gndY + rootDepth * 0.48;
      const p2x = stemX + r * 20, p2y = gndY + rootDepth;
      const ux = omt * omt * stemX + 2 * omt * t * p1x + t * t * p2x;
      const uy = omt * omt * gndY + 2 * omt * t * p1y + t * t * p2y;
      ctx.fillStyle = plantHealthy ? "#16a34a" : "#84cc16";
      ctx.beginPath(); ctx.arc(ux, uy, plantHealthy ? 3.2 : 2.1, 0, Math.PI * 2); ctx.fill();
    });

    const isFizzing = lime > 0.1 && soilPH < 7.2;
    if (lime > 0.1) {
      const nGrains = Math.min(8, Math.max(2, Math.round(lime * 0.9)));
      for (let g = 0; g < nGrains; g++) {
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1;
        ctx.fillRect(bx + bw * 0.45 + g * 11, gndY - 3, 5, 4);
        ctx.strokeRect(bx + bw * 0.45 + g * 11, gndY - 3, 5, 4);
      }
      if (isFizzing) {
        envSoilVizState.soilBubbles.forEach(function(b) {
          const lx = bx + bw * 0.44 + b.x * (bw * 0.18);
          const ly = gndY - 2 - b.life * (gndY - by - 12);
          ctx.fillStyle = "rgba(226, 232, 240, " + (1 - b.life).toFixed(2) + ")";
          ctx.strokeStyle = "rgba(71, 85, 105, " + ((1 - b.life) * 0.72).toFixed(2) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(lx, ly, 3.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
      }
    }

    // Layered phyllosilicate clay micelle platelets (CEC-) + crystalline phosphate precipitates
    const nMic = cec <= 10 ? 2 : (cec <= 20 ? 3 : 5);
    const startMX = bx + bw * (isNarrow ? 0.54 : 0.52), spanMX = bw * 0.39;
    const fracCa = Math.max(0.1, Math.min(0.95, baseSat / 100));

    function drawCrystalCluster(cx, cy, col) {
      ctx.save();
      ctx.fillStyle = col;
      ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx + 5, cy);
      ctx.lineTo(cx, cy + 6);
      ctx.lineTo(cx - 5, cy);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    for (let m = 0; m < nMic; m++) {
      const mx = startMX + (m / Math.max(1, nMic - 1)) * spanMX;
      const my = gndY + bh * (m % 2 === 0 ? 0.23 : 0.41);
      const pw = (isNarrow ? 26 : 32) + (cec > 20 ? 6 : 0);
      const ph = 18;

      // 3 stacked phyllosilicate platelets
      [-5, 0, 5].forEach(function(yOff, pIdx) {
        ctx.fillStyle = ptState.darkMode ? (pIdx === 1 ? "#92400e" : "#78350f") : (pIdx === 1 ? "#b45309" : "#a16207");
        ctx.strokeStyle = ptState.darkMode ? "#451a03" : "#78350f";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(mx - pw * 0.5, my + yOff - 2.5, pw, 5, 2.5);
        else ctx.rect(mx - pw * 0.5, my + yOff - 2.5, pw, 5);
        ctx.fill(); ctx.stroke();
      });

      ctx.fillStyle = "#ffffff"; ctx.font = "700 7.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("CEC⁻", mx, my + 2.5);

      for (let c = 0; c < 6; c++) {
        const ang = (c * Math.PI) / 3 + emSimState.t * 0.15;
        const cx = mx + Math.cos(ang) * (pw * 0.58);
        const cy = my + Math.sin(ang) * (ph * 0.78);
        const isCa = (c / 6) < fracCa;
        ctx.fillStyle = isCa ? "#2563eb" : "#dc2626";
        ctx.beginPath(); ctx.arc(cx, cy, 3.8, 0, Math.PI * 2); ctx.fill();
      }
      if (soilPH < 5.5) drawCrystalCluster(mx - pw * 0.5 - 6, my + 10, "#9333ea");
      else if (soilPH > 7.4) drawCrystalCluster(mx - pw * 0.5 - 6, my + 10, "#ec4899");
    }
    ctx.textAlign = "left";

    const soilLegend = [
      { color: "#2563eb", label: "Ca²⁺" },
      { color: "#dc2626", label: "Al³⁺/H⁺" }
    ];
    if (lime > 0.1) soilLegend.push({ color: "#f8fafc", stroke: "#64748b", shape: "sq", label: "CaCO₃" });
    if (isFizzing) soilLegend.push({ color: "#e2e8f0", stroke: "#475569", label: "CO₂" });
    if (soilPH < 5.5) soilLegend.push({ color: "#9333ea", shape: "sq", label: "Al/Fe–P" });
    else if (soilPH > 7.4) soilLegend.push({ color: "#ec4899", shape: "sq", label: "Ca–P" });
    soilLegend.push({ color: "#16a34a", label: "NPK" });
    drawLegendPill(ctx, bx, by + bh, bw, soilLegend, textColor);
      
    vlabState.hoverSolver = function(px, py) {
      if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
      if (px < bx + bw * 0.44) {
        return { x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh), lines: ["Crop: " + crop.toUpperCase() + " (pH " + soilPH.toFixed(2) + ")", "Avail: N " + nA + "% • P " + pA + "% • K " + kA + "%"] };
      }
      const lockStatus = soilPH < 5.5 ? "Al/Fe–P fixation active" : (soilPH > 7.4 ? "Ca–P & Fe/Zn lockup (>7.4)" : "Phosphorus & cations unlocked");
      return { x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh), lines: ["CEC = " + cec + " • Base Sat.: " + baseSat + "%", lockStatus] };
    };
  }

  function renderEnvViz(ctx, W, H, textColor, gridColor) {
    const sub = vlabState.envSub || "watershed";
    const curKey = "envchem:" + sub;
    if (!envSoilVizState.ready || envSoilVizState.lastKey !== curKey) initEnvSoilViz();
    const isNarrow = W < 460;
    const now = performance.now();
    const out = document.getElementById("envReadout");
    const linkBtn = document.getElementById("envContextLinkerBtn");
    const conceptTitle = document.getElementById("labConceptTitle");
    const conceptText = document.getElementById("labConceptText");

    if (sub === "watershed") {
      const wsMode = document.getElementById("envWsMode").value;
      if (wsMode === "dosag") {
        const d = computeEnvDoSagParams();
        const flow = Math.max(0.5, parseFloat(document.getElementById("envStreamFlow").value) || 2.0);
        const reaer = parseFloat(document.getElementById("envReaerFactor").value) || 1.0;
        const nut = Math.max(1.0, parseFloat(document.getElementById("envNutNum").value) || 1.4);

        if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
          vlabState.lastDomSyncMs = now;
          const badge = d.minDo >= 6
            ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Healthy (DO ≥ 6 mg/L)</span>"
            : (d.minDo >= 4 ? '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " Stressed (4–6 mg/L)</span>" : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Hypoxic (&lt; 4 mg/L)</span>");
          out.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
              '<span class="res-metric-label" style="margin:0;">Stream Health</span>' + badge +
            "</div>" +
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Min. DO</div><div class="res-metric-val">' + d.minDo.toFixed(2) + " mg/L</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">DO<sub>sat</sub></div><div class="res-metric-val">' + d.doSat.toFixed(2) + " mg/L</div></div>" +
            "</div>";
          setLabDynamicEq(
            "<span><strong>Streeter–Phelps:</strong> D(t) = [k₁L₀/(k₂−k₁)](e<sup>−k₁t</sup> − e<sup>−k₂t</sup>) + D₀e<sup>−k₂t</sup></span>" +
            '<span class="mono">k₁=' + d.k1.toFixed(2) + " d⁻¹ • k₂=" + d.k2.toFixed(2) + " d⁻¹ • x<sub>c</sub>=" + d.critKm.toFixed(1) + " km • L₀=" + d.l0.toFixed(1) + " mg/L</span>"
          );
          syncWatershedChallenge("dosag");
        }

        conceptTitle.textContent = "River Eutrophication, Algal Blooms & DO Sag";
        conceptText.textContent =
          "Excess nutrient runoff drives surface algal mats and high BOD decay downstream until turbulent surface reaeration restores dissolved oxygen.";

        const rx = 20, ry = 30, rw = W - 40, rh = H - 54;
        const surfY = ry + rh * 0.22, bedY = ry + rh * 0.77;

        ctx.fillStyle = "rgba(148, 163, 184, 0.06)";
        ctx.fillRect(rx, ry, rw, surfY - ry);

        const grad = ctx.createLinearGradient(rx, 0, rx + rw, 0);
        const zoneRuns = [];
        let curZone = null;
        for (let s = 0; s <= 24; s++) {
          const frac = s / 24;
          const localDo = d.doAtKm(frac * d.maxKm).doVal;
          const col = localDo < 4.0
            ? "rgba(220, 38, 38, 0.26)"
            : (localDo < 6.0 ? "rgba(234, 179, 8, 0.22)" : "rgba(37, 99, 235, 0.22)");
          grad.addColorStop(frac, col);
          const zKey = localDo < 4.0 ? "Hypoxic (<4)" : (localDo < 6.0 ? "Stressed (4–6)" : "Healthy (≥6)");
          if (!curZone || curZone.key !== zKey) {
            curZone = { key: zKey, start: frac, end: frac, col: localDo < 4.0 ? "#b91c1c" : (localDo < 6.0 ? "#b45309" : "#1d4ed8") };
            zoneRuns.push(curZone);
          } else {
            curZone.end = frac;
          }
        }
        ctx.fillStyle = grad;
        ctx.fillRect(rx, surfY, rw, bedY - surfY);

        ctx.fillStyle = ptState.darkMode ? "rgba(120, 113, 108, 0.34)" : "rgba(168, 162, 158, 0.28)";
        ctx.fillRect(rx, bedY, rw, ry + rh - bedY);

        if (nut > 1.05) {
          const bloomStart = rx + rw * 0.10;
          const bloomW = Math.min(rw * 0.44, rw * (0.14 + (nut - 1.0) * 0.15));
          const algaeGrad = ctx.createLinearGradient(bloomStart, 0, bloomStart + bloomW, 0);
          algaeGrad.addColorStop(0, "rgba(22, 163, 74, 0.65)");
          algaeGrad.addColorStop(0.65, "rgba(101, 163, 13, 0.62)");
          algaeGrad.addColorStop(1, "rgba(133, 77, 14, 0.58)");
          ctx.fillStyle = algaeGrad;
          ctx.fillRect(bloomStart, surfY - 3.5, bloomW, 7);
          for (let dIdx = 0; dIdx < 6; dIdx++) {
            const dx = bloomStart + bloomW * (0.52 + dIdx * 0.08);
            const dropOff = ((emSimState.t * 22 + dIdx * 11) % 36);
            ctx.fillStyle = "rgba(120, 53, 15, " + (0.68 - dropOff / 58).toFixed(2) + ")";
            ctx.beginPath(); ctx.arc(dx, surfY + 6 + dropOff, 2.2, 0, Math.PI * 2); ctx.fill();
          }
        }

        ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.2; ctx.beginPath();
        const amp = reaer > 1.3 ? 5.2 : (reaer < 0.8 ? 1.2 : 2.8);
        for (let px = 0; px <= rw; px += 6) {
          const wy = surfY + Math.sin(px * 0.09 - emSimState.t * 4 * flow) * amp;
          if (px === 0) ctx.moveTo(rx + px, wy); else ctx.lineTo(rx + px, wy);
        }
        ctx.stroke();

        const critX = rx + (d.critKm / d.maxKm) * rw;
        ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = "#dc2626";
        ctx.beginPath(); ctx.moveTo(critX, surfY); ctx.lineTo(critX, bedY); ctx.stroke();
        ctx.restore();

        ctx.font = "700 8.8px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        zoneRuns.forEach(function(z) {
          const zw = (z.end - z.start) * rw;
          if (zw >= 74) {
            ctx.fillStyle = ptState.darkMode ? "#f8fafc" : z.col;
            ctx.fillText(z.key, rx + ((z.start + z.end) / 2) * rw, surfY + 14);
          }
        });
        ctx.textAlign = "left";

        ctx.fillStyle = ptState.darkMode ? "#475569" : "#64748b";
        ctx.fillRect(rx - 4, ry + 6, 22, 13);
        ctx.fillStyle = "rgba(180, 83, 9, 0.58)";
        ctx.beginPath(); ctx.moveTo(rx + 18, ry + 12); ctx.lineTo(rx + 36, surfY + 12); ctx.lineTo(rx + 14, surfY + 12); ctx.closePath(); ctx.fill();

        envSoilVizState.riverParts.forEach(function(p) {
          const isUpstream = p.x < 0.045;
          const local = d.doAtKm(p.x * d.maxKm);
          const px = rx + p.x * rw, py = surfY + 22 + p.y * (bedY - surfY - 28);
          if (p.isO2) {
            const o2Val = isUpstream ? d.doSat : local.doVal;
            const rO2 = 1.8 + (o2Val / Math.max(1, d.doSat)) * 3.5;
            ctx.fillStyle = "rgba(56, 189, 248, 0.85)";
            ctx.beginPath(); ctx.arc(px, py, rO2, 0, Math.PI * 2); ctx.fill();
          } else if (!isUpstream) {
            const rBod = Math.min(5.2, 1.5 + (local.bodVal / 30) * 3.4);
            if (rBod > 1.8) {
              ctx.fillStyle = "rgba(180, 83, 9, 0.72)";
              ctx.beginPath(); ctx.arc(px, py, rBod, 0, Math.PI * 2); ctx.fill();
            }
          }
        });

        envSoilVizState.riverFish.forEach(function(f) {
          const fx = rx + f.x * rw, fy = surfY + 26 + f.y * (bedY - surfY - 34);
          const localDo = d.doAtKm(f.x * d.maxKm).doVal;
          const isHypoxic = localDo < 4.0;
          drawFishIcon(ctx, fx, fy, f.dir, isHypoxic ? "#94a3b8" : "#f59e0b", isHypoxic ? 0.35 : 0);
        });

        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(rx, ry, rw, rh);
        ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText("River Profile (0 km Effluent → " + d.maxKm + " km Downstream)", rx, ry - 8);
        ctx.font = "700 9.5px JetBrains Mono, monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "#dc2626";
        ctx.fillText("Crit: " + d.critKm.toFixed(0) + " km", Math.max(rx + 60, Math.min(rx + rw - 44, critX)), surfY - 12);
        ctx.textAlign = "left";
        ctx.fillStyle = textColor;
        ctx.font = "600 9.5px JetBrains Mono, monospace";
        ctx.fillText("0 km", rx + 8, bedY + 12);
        ctx.textAlign = "right";
        ctx.fillText(d.maxKm + " km", rx + rw - 8, bedY + 12);
        ctx.textAlign = "left";

        drawLegendPill(ctx, rx, ry + rh, rw, [
          { color: "#38bdf8", label: "O₂" },
          { color: "#b45309", label: "BOD" },
          { color: "#16a34a", shape: "line", label: "Algae" },
          { color: "#f59e0b", label: "Fish" },
          { color: "#dc2626", shape: "line", label: "Crit." }
        ], textColor);

        vlabState.hoverSolver = function(px, py) {
          if (px < rx || px > rx + rw || py < ry || py > ry + rh) return null;
          const km = Math.max(0, Math.min(d.maxKm, ((px - rx) / rw) * d.maxKm));
          const r = d.doAtKm(km);
          return { x: px, y: py, noLine: true, padL: rx, padR: W - (rx + rw), padT: ry, padB: H - (ry + rh), lines: [km.toFixed(1) + " km • DO = " + r.doVal.toFixed(2) + " mg/L", "BOD = " + r.bodVal.toFixed(1) + " mg/L"] };
        };
        return;
      }

      if (wsMode === "metal") {
        const mSt = computeEnvMetalState();
        const ion = mSt.ion, ph = mSt.ph, dose = mSt.dose;
        const afterPrecip = mSt.afterPrecip, ce = mSt.ce, passMcl = mSt.passMcl, precipitates = mSt.precipitates;

        if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
          vlabState.lastDomSyncMs = now;
          const mBadge = passMcl ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Compliant (≤ MCL)</span>" : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Exceeds MCL</span>";
          out.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
              '<span class="res-metric-label" style="margin:0;">Treatment Target (' + ion + "²⁺)</span>" + mBadge +
            "</div>" +
            '<div class="res-grid">' +
              '<div class="res-metric"><div class="res-metric-label">Final Conc.</div><div class="res-metric-val">' + (ce < 0.01 ? formatLabNumberHtml(ce, 2) : ce.toFixed(3)) + " mg/L</div></div>" +
              '<div class="res-metric"><div class="res-metric-label">Target MCL</div><div class="res-metric-val">' + mSt.meta.mcl + " mg/L</div></div>" +
            "</div>";
          setLabDynamicEq(
            "<span><strong>Two-Stage:</strong> " + ion + "²⁺ + 2 OH⁻ ⇌ " + ion + "(OH)₂(s) → GAC Adsorption</span>" +
            '<span class="mono">Precip: ' + (afterPrecip < 0.01 ? formatLabNumberHtml(afterPrecip, 2) : afterPrecip.toFixed(2)) + " mg/L • " + dose.toFixed(1) + " g/L GAC</span>"
          );
          syncWatershedChallenge("metal");
        }

        conceptTitle.textContent = "Hydroxide Flocculation & Activated Carbon Polishing";
        conceptText.textContent =
          "Alkaline pH precipitates metal hydroxides according to Kₛₚ before water flows through the submerged granular activated carbon column.";

        const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: (H - 68) * 0.46 } : { x: 20, y: 30, w: W * 0.43, h: H - 56 };
        const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 28, w: W - 40, h: (H - 68) * 0.48 } : { x: W * 0.53, y: 30, w: W * 0.43, h: H - 56 };

        ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText("pH " + ph.toFixed(1) + " Clarifier (" + (precipitates ? "Settling Flocs" : "Dissolved") + ")", s1.x, s1.y - 8);
        ctx.fillText("Activated Carbon Column (" + dose.toFixed(1) + " g/L)", s2.x, s2.y - 8);

        ctx.save();
        if (!isNarrow) {
          const pipeY1 = s1.y + s1.h * 0.24;
          ctx.strokeStyle = gridColor; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(s1.x + s1.w, pipeY1); ctx.lineTo(s2.x, pipeY1); ctx.stroke();
          ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.5;
          ctx.setLineDash([5, 5]); ctx.lineDashOffset = -emSimState.t * 24;
          ctx.beginPath(); ctx.moveTo(s1.x + s1.w, pipeY1); ctx.lineTo(s2.x, pipeY1); ctx.stroke();
        } else {
          const pipeX = s1.x + s1.w * 0.5;
          ctx.strokeStyle = gridColor; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(pipeX, s1.y + s1.h); ctx.lineTo(pipeX, s2.y); ctx.stroke();
          ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.2;
          ctx.setLineDash([4, 4]); ctx.lineDashOffset = -emSimState.t * 20;
          ctx.beginPath(); ctx.moveTo(pipeX, s1.y + s1.h); ctx.lineTo(pipeX, s2.y); ctx.stroke();
        }
        ctx.restore();

        // Panel 1: Tapered Hopper Clarifier Tank + Flocculator Paddle
        const hopTop = s1.y + s1.h * 0.68;
        const hopInset = s1.w * 0.16;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y + 12);
        ctx.lineTo(s1.x + s1.w, s1.y + 12);
        ctx.lineTo(s1.x + s1.w, hopTop);
        ctx.lineTo(s1.x + s1.w - hopInset, s1.y + s1.h);
        ctx.lineTo(s1.x + hopInset, s1.y + s1.h);
        ctx.lineTo(s1.x, hopTop);
        ctx.closePath();

        ctx.fillStyle = precipitates ? "rgba(56, 189, 248, 0.12)" : "rgba(239, 68, 68, 0.16)";
        ctx.fill();
        if (precipitates) {
          ctx.save();
          ctx.clip();
          ctx.fillStyle = ion === "Cu" ? "rgba(2, 132, 199, 0.45)" : "rgba(100, 116, 139, 0.42)";
          ctx.fillRect(s1.x, hopTop + 4, s1.w, s1.y + s1.h - hopTop);
          ctx.restore();
        }
        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.restore();

        // Slow flocculator paddle
        const padX = s1.x + s1.w * 0.24, padY = s1.y + s1.h * 0.40;
        const padSpan = 13 * Math.cos(emSimState.t * 2.2);
        ctx.strokeStyle = textColor; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(padX, s1.y + 4); ctx.lineTo(padX, padY + 8);
        ctx.moveTo(padX - padSpan, padY); ctx.lineTo(padX + padSpan, padY); ctx.stroke();

        envSoilVizState.metalFlocs.forEach(function(m) {
          const fx = s1.x + (0.14 + m.x * 0.72) * s1.w;
          const fy = s1.y + 16 + m.y * (s1.h - 26);
          if (precipitates) {
            ctx.fillStyle = ion === "Cu" ? "#38bdf8" : "#64748b";
            [[-2, -1], [2, 1], [0, -2.5]].forEach(function(off) {
              ctx.beginPath(); ctx.arc(fx + off[0], fy + off[1], 2.5, 0, Math.PI * 2); ctx.fill();
            });
          } else {
            ctx.fillStyle = "#ef4444";
            ctx.beginPath(); ctx.arc(fx, fy, 3.4, 0, Math.PI * 2); ctx.fill();
          }
        });

        // Panel 2: Packed-Bed GAC Column + Support Frit
        const bedH = dose > 0.01 ? Math.max(12, Math.min(s2.h * 0.44, (dose / 5.0) * s2.h * 0.44)) : 0;
        const bedTop = s2.y + s2.h * 0.24;
        ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
        ctx.fillRect(s2.x, s2.y + 14, s2.w, bedTop - (s2.y + 14));
        ctx.fillStyle = passMcl ? "rgba(22, 163, 74, 0.20)" : "rgba(239, 68, 68, 0.20)";
        ctx.fillRect(s2.x + 1, bedTop + bedH, s2.w - 2, s2.y + s2.h - (bedTop + bedH) - 1);
        if (bedH > 0) {
          ctx.fillStyle = ptState.darkMode ? "#1e293b" : "#334155";
          ctx.fillRect(s2.x + 8, bedTop, s2.w - 16, bedH);
          for (let g = 0; g < 16; g++) {
            const gx = s2.x + 18 + ((g * 37) % Math.max(20, s2.w - 36));
            const gy = bedTop + 5 + ((g * 19) % Math.max(8, bedH - 10));
            ctx.fillStyle = g % 2 === 0 ? "#64748b" : "#475569";
            ctx.beginPath(); ctx.arc(gx, gy, 3.1, 0, Math.PI * 2); ctx.fill();
          }
          // Glass frit support disc beneath carbon bed
          ctx.fillStyle = ptState.darkMode ? "rgba(148, 163, 184, 0.35)" : "rgba(148, 163, 184, 0.45)";
          ctx.fillRect(s2.x + 8, bedTop + bedH, s2.w - 16, 4);
        } else {
          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = gridColor;
          ctx.beginPath(); ctx.moveTo(s2.x + 10, bedTop); ctx.lineTo(s2.x + s2.w - 10, bedTop); ctx.stroke();
          ctx.restore();
          ctx.fillStyle = textColor; ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText("No Carbon (Bypass)", s2.x + s2.w / 2, bedTop + 14);
          ctx.textAlign = "left";
        }
        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
        ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

        const breakFrac = afterPrecip > 1e-6 ? Math.min(1, ce / afterPrecip) : 0;
        envSoilVizState.gacIons.forEach(function(g, gIdx) {
          const gy = s2.y + 16 + g.y * (s2.h - 34);
          const inBed = bedH > 0 && gy >= bedTop && gy <= bedTop + bedH;
          const inEffluent = gy > bedTop + bedH;
          let alpha = 1.0;
          if (inBed) {
            const depthFrac = (gy - bedTop) / Math.max(1, bedH);
            if (passMcl || (gIdx / envSoilVizState.gacIons.length) >= breakFrac) {
              alpha = Math.max(0.08, 1 - depthFrac * 0.92);
            }
          } else if (inEffluent && (passMcl || (gIdx / envSoilVizState.gacIons.length) >= breakFrac)) {
            return;
          }
          ctx.fillStyle = inEffluent ? ("rgba(239, 68, 68, " + alpha.toFixed(2) + ")") : ("rgba(245, 158, 11, " + alpha.toFixed(2) + ")");
          ctx.beginPath(); ctx.arc(s2.x + g.x * s2.w, gy, 3.2, 0, Math.PI * 2); ctx.fill();
        });

        ctx.fillStyle = passMcl ? (ptState.darkMode ? "#4ade80" : "#15803d") : (ptState.darkMode ? "#fca5a5" : "#dc2626");
        ctx.font = "700 10px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText(passMcl ? "Effluent ≤ MCL ✓" : "Breakthrough ⚠", s2.x + s2.w / 2, s2.y + 13);
        ctx.textAlign = "left";

        drawLegendPill(ctx, s1.x, s1.y + s1.h, s1.w, [
          { color: "#ef4444", label: "M²⁺" },
          { color: ion === "Cu" ? "#38bdf8" : "#64748b", label: ion + "(OH)₂ Floc" }
        ], textColor);
        drawLegendPill(ctx, s2.x, s2.y + s2.h, s2.w, [
          { color: "#334155", shape: "sq", label: "GAC" },
          { color: passMcl ? "#f59e0b" : "#ef4444", label: passMcl ? "Adsorbing" : "Breakthrough" }
        ], textColor);
          
        vlabState.hoverSolver = function(px, py) {
          if (px >= s1.x && px <= s1.x + s1.w && py >= s1.y && py <= s1.y + s1.h) {
            return { x: px, y: py, noLine: true, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: [ion + "²⁺ after precip: " + afterPrecip.toFixed(3) + " mg/L", ion === "Pb" && ph > 9.8 ? "Amphoteric Pb(OH)₃⁻ redissolution" : "pH = " + ph.toFixed(1)] };
          }
          if (px >= s2.x && px <= s2.x + s2.w && py >= s2.y && py <= s2.y + s2.h) {
            return { x: px, y: py, noLine: true, padL: s2.x, padR: W - (s2.x + s2.w), padT: s2.y, padB: H - (s2.y + s2.h), lines: ["Final Effluent: " + ce.toFixed(3) + " mg/L", "Target MCL: " + mSt.meta.mcl + " mg/L"] };
          }
          return null;
        };
        return;
      }

      // Mode C: Acid Rain & CaCO3 Buffering
      const natAlk = parseFloat(document.getElementById("envWatershedAlk").value) || 65;
      const limeDose = Math.max(0, parseFloat(document.getElementById("envLimeRemed").value) || 0);
      const alkMg = natAlk + limeDose;
      const loadMeq = Math.max(0, parseFloat(document.getElementById("envAcidLoadNum").value) || 0.9);
      const capMeq = alkMg / 50.043;
      const rockLabel = natAlk >= 150 ? "Limestone" : (natAlk >= 50 ? "Mixed Loam" : "Granite");
      const lakePh = (function(alk, acidMeq) {
        const net = alk / 50.043 - acidMeq;
        if (net > 0.05) return Math.min(8.3, 6.45 + 0.9 * Math.log10(net / 0.1 + 1));
        if (net > -0.05) return 5.8 + (net + 0.05) * 6;
        return Math.max(3.2, -Math.log10(Math.max(1e-5, -net * 1e-3)));
      })(alkMg, loadMeq);

      if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const arBadge = lakePh >= 6.0 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Buffered (pH ≥ 6.0)</span>" : (lakePh >= 5.5 ? '<span class="lab-status-pill warn">Alkalinity Exhausted ⚠</span>' : '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Acidified (&lt; 5.5)</span>");
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Watershed Status</span>' + arBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Lake pH</div><div class="res-metric-val">' + lakePh.toFixed(2) + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Alkalinity</div><div class="res-metric-val">' + alkMg + " mg/L</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Neutralization:</strong> HCO₃⁻ + H⁺ → H₂CO₃ → H₂O + CO₂↑</span>" +
          '<span class="mono">Rem. Cap: ' + Math.max(0, capMeq - loadMeq).toFixed(2) + " / " + capMeq.toFixed(2) + " meq/L • Load: " + loadMeq.toFixed(2) + " meq/L</span>"
        );
        syncWatershedChallenge("acidrain");
      }

      conceptTitle.textContent = "Acid Rain Runoff, Bedrock Buffering & Lake Recovery";
      conceptText.textContent =
        "Carbonate-rich limestone basins or added CaCO₃ lime neutralize falling H⁺ droplets into CO₂ fizz, keeping lake pH safe above 6.0.";

      const bx = 20, by = 30, bw = W - 40, bh = H - 56;
      const lakeY = by + bh * 0.62;

      ctx.fillStyle = "rgba(100, 116, 139, 0.06)";
      ctx.fillRect(bx, by, bw, bh);

      ctx.fillStyle = lakePh >= 6.0 ? "rgba(37, 99, 235, 0.30)" : (lakePh >= 5.5 ? "rgba(234, 179, 8, 0.30)" : "rgba(220, 38, 38, 0.32)");
      ctx.fillRect(bx + bw * 0.30, lakeY, bw * 0.70, by + bh - lakeY);

      ctx.fillStyle = natAlk >= 150 ? (ptState.darkMode ? "#64748b" : "#cbd5e1") : (natAlk >= 50 ? (ptState.darkMode ? "#78350f" : "#a16207") : (ptState.darkMode ? "#334155" : "#475569"));
      ctx.beginPath();
      ctx.moveTo(bx, lakeY - 34); ctx.lineTo(bx + bw * 0.32, lakeY); ctx.lineTo(bx + bw * 0.44, by + bh); ctx.lineTo(bx, by + bh); ctx.closePath(); ctx.fill();

      ctx.save();
      ctx.clip();
      if (natAlk >= 150) {
        ctx.strokeStyle = "rgba(100, 116, 139, 0.36)"; ctx.lineWidth = 1.2;
        for (let ly = lakeY - 18; ly < by + bh; ly += 14) {
          ctx.beginPath(); ctx.moveTo(bx, ly); ctx.lineTo(bx + bw * 0.42, ly + 8); ctx.stroke();
        }
      } else if (natAlk >= 50) {
        ctx.fillStyle = "rgba(120, 53, 15, 0.28)";
        for (let p = 0; p < 16; p++) {
          ctx.beginPath(); ctx.arc(bx + ((p * 29) % (bw * 0.34)), lakeY - 4 + ((p * 19) % (by + bh - lakeY + 4)), 2.2, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.fillStyle = "rgba(226, 232, 240, 0.28)";
        for (let p = 0; p < 22; p++) {
          ctx.fillRect(bx + ((p * 23) % (bw * 0.34)), lakeY - 8 + ((p * 17) % (by + bh - lakeY + 8)), 2.4, 2.4);
        }
      }
      ctx.restore();

      ctx.fillStyle = (natAlk >= 150 && !ptState.darkMode) ? "#0f172a" : "#f8fafc";
      ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
      ctx.fillText(rockLabel, bx + 8, lakeY + 20);

      const cloudCol = ptState.darkMode ? "rgba(71, 85, 105, 0.88)" : "rgba(100, 116, 139, 0.72)";
      ctx.fillStyle = cloudCol;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw, by + 28);
      const puffs = [[0.92, 34, 22], [0.80, 38, 28], [0.66, 36, 25], [0.51, 41, 31], [0.36, 35, 24], [0.22, 39, 29], [0.08, 34, 22]];
      puffs.forEach(function(pf) {
        ctx.arc(bx + bw * pf[0], by + pf[1] - 12, pf[2], 0, Math.PI, false);
      });
      ctx.lineTo(bx, by + 28);
      ctx.closePath();
      ctx.fill();

      if (limeDose > 0) {
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(bx + bw * 0.25, lakeY - 8, 10, Math.PI, 0); ctx.fill(); ctx.stroke();
        const nLime = Math.min(12, Math.max(3, Math.round(limeDose / 16)));
        for (let lIdx = 0; lIdx < nLime; lIdx++) {
          const lx = bx + bw * (0.34 + ((lIdx * 0.13 + emSimState.t * 0.04) % 0.60));
          const ly = lakeY + 12 + ((lIdx * 23) % Math.max(18, by + bh - lakeY - 28));
          ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
          ctx.beginPath(); ctx.arc(lx, ly, 2.3, 0, Math.PI * 2); ctx.fill();
        }
      }

      const activeFizz = loadMeq > 0.02 && alkMg > 10;
      if (activeFizz) {
        const reactFrac = Math.min(1, Math.min(loadMeq, capMeq) / 1.2);
        const nFizz = Math.max(3, Math.round(4 + reactFrac * 10));
        envSoilVizState.soilBubbles.slice(0, nFizz).forEach(function(b) {
          const fx = bx + bw * (0.33 + b.x * 0.63);
          const fy = lakeY + 12 - b.life * 26;
          ctx.fillStyle = "rgba(255, 255, 255, " + (1 - b.life).toFixed(2) + ")";
          ctx.strokeStyle = "rgba(71, 85, 105, " + ((1 - b.life) * 0.75).toFixed(2) + ")";
          ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.arc(fx, fy, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
      }

      if (lakePh >= 5.0) {
        const fx = bx + bw * 0.72 + Math.sin(emSimState.t) * (lakePh >= 5.8 ? 18 : 6);
        const fy = lakeY + (by + bh - lakeY) * 0.42;
        const stressed = lakePh < 5.8;
        drawFishIcon(ctx, fx, fy, Math.cos(emSimState.t) >= 0 ? 1 : -1, stressed ? "#94a3b8" : "#f59e0b", stressed ? 0.30 : 0);
        if (stressed) {
          ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
          ctx.fillText("Acid Stress", fx - 22, fy - 11);
        }
      } else {
        ctx.fillStyle = ptState.darkMode ? "#fca5a5" : "#dc2626";
        ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Acidified (Fish Loss)", bx + bw * 0.68, lakeY + (by + bh - lakeY) * 0.45);
        ctx.textAlign = "left";
      }

      if (loadMeq > 0.02) {
        const nDrops = Math.min(22, Math.max(4, Math.round(loadMeq * 11)));
        envSoilVizState.rainDrops.slice(0, nDrops).forEach(function(r) {
          const rx = bx + r.x * bw, ry = by + 26 + r.y * (bh - 34);
          const surfLimit = r.x < 0.32 ? (lakeY - 34 + (r.x / 0.32) * 34) : lakeY;
          if (ry > surfLimit - 4) return;
          ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 2, ry + 8); ctx.stroke();
        });
      }

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
      ctx.fillText("Acid Rain (" + loadMeq.toFixed(2) + " meq H⁺/L) → Lake pH " + lakePh.toFixed(2), bx, by - 8);

      const arLegend = [
        { color: lakePh >= 6.0 ? "#2563eb" : "#dc2626", shape: "sq", label: "Lake" }
      ];
      if (loadMeq > 0.02) arLegend.unshift({ color: "#ef4444", shape: "line", label: "H⁺ Rain" });
      if (activeFizz) arLegend.push({ color: "#ffffff", stroke: "#64748b", label: "CO₂ Fizz" });
      if (limeDose > 0) arLegend.push({ color: "#f8fafc", stroke: "#94a3b8", shape: "sq", label: "CaCO₃" });
      if (lakePh >= 5.0) arLegend.push({ color: lakePh >= 5.8 ? "#f59e0b" : "#94a3b8", label: "Fish" });
      drawLegendPill(ctx, bx, by + bh, bw, arLegend, textColor);

      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        return {
          x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh),
          lines: [
            "Lake pH = " + lakePh.toFixed(2) + " (" + rockLabel + ")",
            "Load = " + loadMeq.toFixed(2) + " • Rem. Cap = " + Math.max(0, capMeq - loadMeq).toFixed(2) + " meq/L"
          ]
        };
      };
      return;
    }

    if (sub === "ocean") {
      const pco2 = Math.max(180, Math.min(1200, parseFloat(document.getElementById("envPco2Num").value) || 425));
      const sst = Math.max(0, Math.min(32, parseFloat(document.getElementById("envSst").value) || 20));
      const sal = Math.max(25, Math.min(38, parseFloat(document.getElementById("envSalinity").value) || 35));
      const st = computeEnvOceanState(pco2, sst, sal);

      if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const dic = Math.max(1, st.co2Aq + st.hco3 + st.co3);
        const omegaBadge = st.omega < 1.0 ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Shell Dissolution (Ω &lt; 1)</span>" : (st.omega < 3.0 ? '<span class="lab-status-pill warn">' + UI_ICONS.alertTriangle + " Calcifier Stress (1 ≤ Ω &lt; 3)</span>" : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Healthy Reef (Ω ≥ 3)</span>");
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Calcifier Health</span>' + omegaBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Surface pH</div><div class="res-metric-val">' + st.ph.toFixed(3) + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Aragonite Ω</div><div class="res-metric-val">' + st.omega.toFixed(2) + "</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Le Chatelier:</strong> CO₂(aq) + H₂O + CO₃²⁻ ⇌ 2 HCO₃⁻</span>" +
          '<span class="mono">[CO₃²⁻] = ' + st.co3.toFixed(0) + " µmol/kg • CO₃²⁻: " + ((st.co3 / dic) * 100).toFixed(1) + "%</span>"
        );
        syncOceanChallenge();
      }

      conceptTitle.innerHTML = "Air–Sea CO<sub>2</sub> Exchange &amp; Aragonite Coral Calcification";
      conceptText.innerHTML =
        "Dissolving atmospheric CO₂ lowers ocean pH and consumes CO₃²⁻ ions; reefs calcify vigorously at Ω ≥ 3, stall in the 1–3 stress zone, and shed dissolving Ca²⁺ below Ω = 1.";

      const bx = 20, by = 30, bw = W - 40, bh = H - 56;
      const surfY = by + bh * 0.26, bedY = by + bh * 0.80;

      ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
      ctx.fillRect(bx, by, bw, surfY - by);
      const warmTint = sst > 24 ? "rgba(14, 165, 233, 0.26)" : "rgba(37, 99, 235, 0.22)";
      ctx.fillStyle = st.omega < 1.0 ? "rgba(234, 179, 8, 0.16)" : warmTint;
      ctx.fillRect(bx, surfY, bw, bedY - surfY);
      ctx.fillStyle = ptState.darkMode ? "rgba(120, 113, 108, 0.36)" : "rgba(214, 211, 209, 0.50)";
      ctx.fillRect(bx, bedY, bw, by + bh - bedY);

      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let px = 0; px <= bw; px += 6) {
        const wy = surfY + Math.sin(px * 0.08 + emSimState.t * 2.5) * 3.5;
        if (px === 0) ctx.moveTo(bx + px, wy); else ctx.lineTo(bx + px, wy);
      }
      ctx.stroke();

      const nFlux = Math.min(4, Math.max(1, Math.round(pco2 / 300)));
      for (let f = 0; f < nFlux; f++) {
        const fx = bx + bw * (0.20 + f * 0.20);
        ctx.strokeStyle = "rgba(100, 116, 139, 0.55)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(fx, surfY - 12); ctx.lineTo(fx, surfY + 12); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(fx - 3.5, surfY + 7); ctx.lineTo(fx, surfY + 12); ctx.lineTo(fx + 3.5, surfY + 7); ctx.stroke();
      }

      const nCo2 = Math.min(14, Math.max(3, Math.round((pco2 / 1000) * 14)));
      for (let i = 0; i < nCo2; i++) {
        const c = envSoilVizState.oceanCo2[i];
        const cx = bx + c.x * bw, cy = by + c.y * bh;
        const isDissolved = cy > surfY;
        ctx.fillStyle = isDissolved ? "#94a3b8" : "#64748b";
        ctx.beginPath(); ctx.arc(cx, cy, 3.8, 0, Math.PI * 2); ctx.fill();
        if (isDissolved) {
          ctx.strokeStyle = "rgba(245, 158, 11, 0.80)";
          ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.arc(cx, cy, 5.8, 0, Math.PI * 2); ctx.stroke();
        }
      }

      const co3Frac = Math.max(0.05, Math.min(0.45, st.co3 / 360));
      const nCo3 = Math.round(co3Frac * envSoilVizState.oceanIons.length);
      envSoilVizState.oceanIons.forEach(function(ion, idx) {
        const ix = bx + ion.x * bw, iy = by + ion.y * bh;
        if (idx < nCo3) {
          ctx.fillStyle = "#16a34a";
          ctx.beginPath(); ctx.arc(ix, iy, 4.5, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = "#06b6d4";
          ctx.strokeStyle = "#0e7490";
          ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.arc(ix, iy, 4.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      });

      const coralCol = st.omega >= 3.0 ? "#f43f5e" : (st.omega >= 1.0 ? "#fda4af" : "#94a3b8");
      const coralH = st.omega >= 3.0 ? 34 : (st.omega >= 1.0 ? 26 : 16);
      for (let r = 0; r < 5; r++) {
        const cx = bx + bw * (0.16 + r * 0.17);
        ctx.strokeStyle = coralCol; ctx.lineWidth = 4.5; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx, bedY); ctx.lineTo(cx, bedY - coralH);
        ctx.moveTo(cx, bedY - coralH * 0.4); ctx.lineTo(cx - 11, bedY - coralH * 0.82);
        ctx.moveTo(cx, bedY - coralH * 0.4); ctx.lineTo(cx + 11, bedY - coralH * 0.82);
        ctx.stroke();

        const shX = cx + 19, shY = bedY - 1;
        ctx.fillStyle = st.omega < 1.0 ? "#94a3b8" : "#f8fafc";
        ctx.strokeStyle = st.omega < 1.0 ? "#64748b" : "#94a3b8";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(shX, shY, 7, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        [-3, 0, 3].forEach(function(rxOff) {
          ctx.beginPath(); ctx.moveTo(shX, shY); ctx.lineTo(shX + rxOff * 1.4, shY - 5); ctx.stroke();
        });
      }

      const nCalcSparks = st.omega >= 3.0 ? envSoilVizState.oceanSparks.length : (st.omega >= 1.0 ? 3 : 0);
      if (st.omega >= 1.0) {
        envSoilVizState.oceanSparks.slice(0, nCalcSparks).forEach(function(sp) {
          const sx = bx + sp.x * bw;
          const sy = bedY - 10 - (1 - sp.life) * 28;
          const op = (1 - Math.abs(sp.life - 0.5) * 2) * (st.omega >= 3.0 ? 1.0 : 0.45);
          ctx.fillStyle = "rgba(255, 255, 255, " + op.toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(sx, sy, 2.5, 0, Math.PI * 2); ctx.fill();
        });
      } else {
        envSoilVizState.oceanSparks.forEach(function(sp) {
          const sx = bx + sp.x * bw;
          const sy = bedY - 8 - sp.life * 28;
          ctx.fillStyle = "rgba(248, 113, 113, " + (1 - sp.life).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(sx, sy, 2.8, 0, Math.PI * 2); ctx.fill();
        });
      }

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
      const oceanHeader = isNarrow
        ? ("pCO₂ " + pco2 + " ppm • " + sst.toFixed(0) + "°C • Ω=" + st.omega.toFixed(2))
        : ("Air–Sea CO₂ (pCO₂ " + pco2 + " ppm • " + sst.toFixed(1) + "°C • " + sal.toFixed(0) + " PSU • Ω=" + st.omega.toFixed(2) + ")");
      ctx.fillText(oceanHeader, bx, by - 8);

      const reefLbl = st.omega < 1.0 ? "Dissolving Reef" : (st.omega < 3.0 ? "Stressed Reef" : "Healthy Reef");
      const ocLegend = [
        { color: "#64748b", label: "CO₂" },
        { color: "#16a34a", label: "CO₃²⁻" },
        { color: "#06b6d4", stroke: "#0e7490", label: "HCO₃⁻" },
        { color: coralCol, label: reefLbl }
      ];
      if (st.omega >= 3.0) ocLegend.push({ color: "#ffffff", stroke: "#94a3b8", label: "CaCO₃" });
      else if (st.omega < 1.0) ocLegend.push({ color: "#f87171", label: "Dissolving Ca²⁺" });
      drawLegendPill(ctx, bx, by + bh, bw, ocLegend, textColor);

      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        return {
          x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh),
          lines: [
            "pCO₂ = " + pco2 + " ppm • " + sst.toFixed(1) + "°C • " + sal.toFixed(0) + " PSU",
            "pH = " + st.ph.toFixed(3) + " • Ω(arag) = " + st.omega.toFixed(2) + " • [CO₃²⁻] = " + st.co3.toFixed(0)
          ]
        };
      };
      return;
    }

    if (sub === "leaching") {
      const lSt = computeEnvLeachingParams();
      const metal = lSt.metal, cec = lSt.cec, phytoMult = lSt.phytoMult;
      const ph = lSt.ph, eh = lSt.eh, som = lSt.som, yrs = lSt.yrs;
      const mobPct = lSt.mobPct, kPhyto = lSt.kPhyto, remPhyto = lSt.remPhyto;
      const speciesTxt = lSt.speciesTxt, redoxTxt = lSt.redoxTxt;

      if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        const riskBadge = mobPct > 40 ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " High Leaching Risk</span>" : (mobPct > 15 ? '<span class="lab-status-pill warn">Moderate Mobility</span>' : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Immobilized (&lt;15%)</span>");
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Contaminant Fate (' + speciesTxt + ")</span>" + riskBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Mobile %</div><div class="res-metric-val">' + mobPct.toFixed(1) + "%</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">After ' + yrs + ' yr</div><div class="res-metric-val">' + remPhyto.toFixed(1) + "% left</div></div>" +
          "</div>";
        setLabDynamicEq(
          "<span><strong>Vadose Fate:</strong> " + speciesTxt + " (" + redoxTxt + " • pH " + ph.toFixed(1) + ", Eₕ " + eh + " mV)</span>" +
          '<span class="mono">k<sub>phyto</sub> = ' + kPhyto.toFixed(2) + " yr⁻¹ • Sorbed: " + (100 - mobPct).toFixed(1) + "% • Extracted: " + (100 - remPhyto).toFixed(1) + "%</span>"
        );
        syncLeachingChallenge();
      }

      conceptTitle.innerHTML = "Vadose Leaching, E<sub>h</sub>–pH Speciation &amp; Xylem Phytoremediation";
      conceptText.innerHTML =
        "SOM/CEC pockets pin down immobile ions while hyperaccumulators draw mobile metals up xylem vessels; anoxic Eₕ &lt; +150 mV shifts Cr(VI)→Cr(III) and As(V)→As(III), and EDTA chelates mobilize soil ions.";

      const bx = 20, by = 30, bw = W - 40, bh = H - 56;
      const gndY = by + bh * 0.25, bHorY = by + bh * 0.48, aqY = by + bh * 0.72;
      const somAlpha = Math.min(0.45, 0.12 + (som / 10) * 0.28);

      // Topsoil (A-horizon, SOM-rich) & Subsoil (B-horizon)
      ctx.fillStyle = ptState.darkMode ? ("rgba(120, 53, 15, " + (somAlpha + 0.16).toFixed(2) + ")") : ("rgba(146, 64, 14, " + (somAlpha + 0.04).toFixed(2) + ")");
      ctx.fillRect(bx, gndY, bw, bHorY - gndY);
      ctx.fillStyle = ptState.darkMode ? "rgba(146, 64, 14, 0.22)" : "rgba(217, 119, 6, 0.14)";
      ctx.fillRect(bx, bHorY, bw, aqY - bHorY);

      ctx.save();
      ctx.setLineDash([4, 3]); ctx.strokeStyle = gridColor; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(bx, bHorY); ctx.lineTo(bx + bw, bHorY); ctx.stroke();
      ctx.restore();

      if (eh < 150) {
        const anoxicFrac = Math.min(1, (150 - eh) / 350);
        const anoxY = gndY + (aqY - gndY) * (0.55 - anoxicFrac * 0.32);
        ctx.fillStyle = "rgba(15, 118, 110, " + (0.12 + anoxicFrac * 0.22).toFixed(2) + ")";
        ctx.fillRect(bx, anoxY, bw, aqY - anoxY);
      }

      ctx.fillStyle = "rgba(37, 99, 235, 0.26)";
      ctx.fillRect(bx, aqY, bw, by + bh - aqY);

      const isHyper = phytoMult > 1.2 && phytoMult < 1.65;
      const isEdta = phytoMult >= 1.65;
      const stX = bx + bw * 0.24;
      const shootTopY = by + (isHyper ? 4 : 8);

      ctx.strokeStyle = "#16a34a"; ctx.lineWidth = isHyper ? 4.4 : 3.4;
      ctx.beginPath(); ctx.moveTo(stX, gndY); ctx.lineTo(stX, shootTopY); ctx.stroke();

      const leafPairs = isHyper ? [[-13, 15, 10], [13, 15, 10], [-10, 6, 8], [10, 6, 8]] : [[-12, 16, 9], [12, 16, 9]];
      leafPairs.forEach(function(lf) {
        ctx.fillStyle = "#16a34a";
        ctx.beginPath();
        ctx.ellipse(stX + lf[0], by + lf[1], lf[2], 4.5, (lf[0] < 0 ? -1 : 1) * 0.4, 0, Math.PI * 2);
        ctx.fill();
        if (isHyper && mobPct > 12) {
          ctx.fillStyle = "#facc15";
          ctx.beginPath(); ctx.arc(stX + lf[0], by + lf[1], 2.0, 0, Math.PI * 2); ctx.fill();
        }
      });

      const rootBranches = isHyper ? [-3, -2, -1, 0, 1, 2, 3] : [-2, -1, 0, 1, 2];
      ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = isHyper ? 2.2 : 1.9;
      rootBranches.forEach(function(r) {
        ctx.beginPath();
        ctx.moveTo(stX, gndY);
        ctx.lineTo(stX + r * (isHyper ? 15 : 18), gndY + bh * (isHyper ? 0.36 : 0.32));
        ctx.stroke();
      });

      const nMob = Math.round((mobPct / 100) * envSoilVizState.leachIons.length);
      const mobCol = metal === "Cr"
        ? (eh > 320 ? "#eab308" : "#16a34a")
        : (metal === "As" ? (eh < 120 ? "#a855f7" : "#ec4899") : "#ef4444");

      envSoilVizState.xylemDots.forEach(function(xd) {
        const xy = gndY + 18 - xd.life * (gndY - shootTopY + 12);
        ctx.fillStyle = mobCol;
        ctx.beginPath(); ctx.arc(stX + (xd.lane === 0 ? -2 : 2), xy, 2.8, 0, Math.PI * 2); ctx.fill();
      });

      envSoilVizState.rainDrops.forEach(function(r) {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.65)"; ctx.lineWidth = 1.4;
        const rx = bx + r.x * bw, ry = by + r.y * (bh - 20);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry + 7); ctx.stroke();
      });

      envSoilVizState.leachIons.forEach(function(ion, idx) {
        const isMob = idx < nMob;
        const safeY = isMob ? ion.y : Math.min(0.67, Math.max(0.29, ion.y));
        const ix = bx + ion.x * bw, iy = by + safeY * (bh - 16);
        if (!isMob) {
          // Irregular humic-clay aggregate pocket pinning down bound metal
          ctx.fillStyle = ptState.darkMode ? "#78350f" : "#92400e";
          ctx.beginPath();
          ctx.arc(ix - 2, iy, 5.2, 0, Math.PI * 2);
          ctx.arc(ix + 2.5, iy + 1, 4.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = isMob ? mobCol : "#16a34a";
        ctx.beginPath(); ctx.arc(ix, iy, 4.0, 0, Math.PI * 2); ctx.fill();
        if (isMob && isEdta) {
          ctx.strokeStyle = "#a855f7"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(ix, iy, 6.6, 0, Math.PI * 2); ctx.stroke();
        }
      });

      ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
      ctx.fillText("A-Horizon (SOM)", bx + bw - 8, gndY + 13);
      ctx.fillText("B-Horizon", bx + bw - 8, bHorY + 13);
      ctx.fillText("Deep Aquifer", bx + bw - 8, aqY + 15);
      ctx.textAlign = "left";

      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
      const leachHeader = isNarrow
        ? (speciesTxt + " • " + redoxTxt + " • Mob. " + mobPct.toFixed(0) + "%")
        : ("Vadose Zone (" + speciesTxt + " • " + redoxTxt + " Eₕ=" + eh + " mV • Mobile " + mobPct.toFixed(0) + "%)");
      ctx.fillText(leachHeader, bx, by - 8);

      const leachLegend = [
        { color: "#16a34a", label: "Bound" },
        { color: mobCol, label: "Mobile/Xylem" },
        { color: "#38bdf8", shape: "line", label: "Rain" },
        { color: "#2563eb", shape: "sq", label: "Aquifer" }
      ];
      if (isEdta) leachLegend.push({ color: "#ffffff", stroke: "#a855f7", label: "EDTA" });
      else if (eh < 150) leachLegend.push({ color: "#0f766e", shape: "sq", label: "Anoxic" });
      drawLegendPill(ctx, bx, by + bh, bw, leachLegend, textColor);
        
      const stratTxt = isEdta ? "EDTA Chelate" : (isHyper ? "Hyperaccumulator" : "Brassica (Std.)");
      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        return {
          x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh),
          lines: [
            speciesTxt + " (" + redoxTxt + ") • Mobility " + mobPct.toFixed(1) + "%",
            stratTxt + " • " + remPhyto.toFixed(1) + "% left after " + yrs + " yr"
          ]
        };
      };
      return;
    }

      if (sub === "ecotox") {
      const ec = computeEcotoxState();
      if (linkBtn) {
        linkBtn.style.display = "inline-flex";
        const sp = linkBtn.querySelector("span");
        if (sp) sp.textContent = (ec.mode === "blm_trophic" && ec.blmView === "trophic") ? "pH Speciation (log D)" : "Water Quality (Hardness)";
      }

      if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
        vlabState.lastDomSyncMs = now;
        let ecoBadge, m1L, m1V, m2L, m2V, eqStr;
        if (ec.mode === "dose_ssd") {
          ecoBadge = ec.rq >= 1.0 ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Ecological Risk (RQ ≥ 1)</span>" : (ec.rq >= 0.5 ? '<span class="lab-status-pill warn">Moderate Risk (0.5–1)</span>' : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Safe (RQ &lt; 0.5)</span>");
          m1L = "Effect / TU"; m1V = ec.mortPct.toFixed(1) + "%";
          m2L = "Risk RQ"; m2V = ec.rq >= 100 || ec.rq < 0.01 ? formatLabNumberHtml(ec.rq, 2) : ec.rq.toFixed(2);
          eqStr = "<span><strong>Hill + CA:</strong> %E = 100 / [1 + (ΣTU)<sup>−n</sup>]</span><span class='mono'>HC₅ = " + ec.hc5.toFixed(2) + " • PNEC = " + ec.pnec.toFixed(3) + " µg/L • ΣTU = " + ec.tuTot.toFixed(2) + "</span>";
        } else if (ec.blmView === "blm") {
          ecoBadge = ec.blmLc50 > ec.blmMeta.baseLc50 * 4 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Strong Water Protection</span>" : '<span class="lab-status-pill warn">High Metal Bioavailability</span>';
          m1L = "BLM LC₅₀"; m1V = ec.blmLc50.toFixed(1) + " µg/L";
          m2L = "Free M²⁺"; m2V = ec.blmFreePct.toFixed(0) + "%";
          eqStr = "<span><strong>BLM:</strong> LC₅₀ ∝ (1 + K<sub>Ca</sub>[Ca²⁺] + K<sub>H</sub>[H⁺]) / f<sub>free</sub></span><span class='mono'>Hard " + ec.hardMg + " mg/L • DOC " + ec.docMg + " mg/L</span>";
        } else {
          ecoBadge = ec.tmf >= 1.2 ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Biomagnifies (TMF &gt; 1)</span>" : (ec.tmf < 0.95 ? '<span class="lab-status-pill ok">' + UI_ICONS.check + " Trophic Biodilution</span>" : '<span class="lab-status-pill warn">Near Equilibrium</span>');
          m1L = "TMF"; m1V = ec.tmf.toFixed(2) + "×";
          m2L = "BCF"; m2V = ec.bcf >= 1000 ? formatLabNumberHtml(ec.bcf, 2) : ec.bcf.toFixed(0);
          eqStr = "<span><strong>Trophic Transfer:</strong> log₁₀[C] = slope·TL + b  (TMF = 10<sup>slope</sup>)</span><span class='mono'>log K<sub>ow</sub> = " + ec.logKow.toFixed(1) + " • k<sub>m</sub> = " + ec.kMet + " d⁻¹</span>";
        }
        out.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<span class="res-metric-label" style="margin:0;">Ecotoxicology</span>' + ecoBadge +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">' + m1L + '</div><div class="res-metric-val">' + m1V + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">' + m2L + '</div><div class="res-metric-val">' + m2V + "</div></div>" +
          "</div>";
        setLabDynamicEq(eqStr);
      }

      if (ec.mode === "dose_ssd") {
        conceptTitle.innerHTML = "Aquatic Bioassay Mesocosm &amp; Ecological Risk Quotient (RQ)";
        conceptText.innerHTML =
          "Elevated PEC and additive co-toxicant mixtures (TU₂) reduce algal vigor and fish survival; Risk Quotient RQ = PEC / PNEC flags ecological hazard whenever RQ ≥ 1.";

        const s1 = isNarrow ? { x: 20, y: 26, w: W - 40, h: Math.round((H - 68) * 0.47) } : { x: 20, y: 30, w: W * 0.58, h: H - 56 };
        const s2 = isNarrow ? { x: 20, y: s1.y + s1.h + 24, w: W - 40, h: Math.max(128, H - (s1.y + s1.h + 24) - 8) } : { x: W * 0.62, y: 30, w: W * 0.34, h: H - 56 };

        const surfY = s1.y + s1.h * 0.12;
        const sedY = s1.y + s1.h * 0.85;
        ctx.fillStyle = "rgba(148, 163, 184, 0.06)";
        ctx.fillRect(s1.x, s1.y, s1.w, surfY - s1.y);
        const waterGrad = ctx.createLinearGradient(0, surfY, 0, sedY);
        if (ec.rq >= 1) {
          waterGrad.addColorStop(0, "rgba(239, 68, 68, 0.14)");
          waterGrad.addColorStop(1, "rgba(185, 28, 28, 0.07)");
        } else {
          waterGrad.addColorStop(0, "rgba(56, 189, 248, 0.18)");
          waterGrad.addColorStop(1, "rgba(37, 99, 235, 0.09)");
        }
        ctx.fillStyle = waterGrad;
        ctx.fillRect(s1.x, surfY, s1.w, sedY - surfY);
        ctx.fillStyle = ptState.darkMode ? "rgba(120, 113, 108, 0.36)" : "rgba(180, 166, 148, 0.34)";
        ctx.fillRect(s1.x, sedY, s1.w, s1.y + s1.h - sedY);

        ctx.strokeStyle = ec.rq >= 1 ? "rgba(248, 113, 113, 0.65)" : "#38bdf8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let px = 0; px <= s1.w; px += 8) {
          const wy = surfY + Math.sin(px * 0.08 + emSimState.t * 2.4) * 2.4;
          if (px === 0) ctx.moveTo(s1.x + px, wy); else ctx.lineTo(s1.x + px, wy);
        }
        ctx.stroke();

        [0.14, 0.44, 0.78].forEach(function(mxFrac, mIdx) {
          const mx = s1.x + s1.w * mxFrac;
          ctx.strokeStyle = ec.mortPct > 65 ? "#84cc16" : "#15803d";
          ctx.lineWidth = 2.4; ctx.lineCap = "round";
          [-6, 0, 6].forEach(function(off, bIdx) {
            const sway = Math.sin(emSimState.t * 1.4 + mIdx + bIdx) * 3;
            ctx.beginPath();
            ctx.moveTo(mx + off * 0.5, sedY + 3);
            ctx.quadraticCurveTo(mx + off + sway, sedY - 18, mx + off * 1.4 + sway, sedY - (26 + (bIdx % 2) * 8));
            ctx.stroke();
          });
        });

        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4;
        ctx.strokeRect(s1.x, s1.y, s1.w, s1.h);
        ctx.strokeRect(s2.x, s2.y, s2.w, s2.h);

        ctx.fillStyle = textColor; ctx.font = "700 11px 'IBM Plex Sans', sans-serif";
        ctx.fillText(ec.chem.name + " Bioassay Mesocosm (Effect " + ec.mortPct.toFixed(0) + "%)", s1.x, s1.y - 8);
        ctx.fillText("Risk Quotient & Exposure Summary", s2.x, s2.y - 8);

        const nDots = Math.min(20, Math.max(2, Math.round((Math.log10(ec.pec) + 1.5) * 4)));
        for (let i = 0; i < nDots; i++) {
          const d = envSoilVizState.ecoToxDots[i];
          ctx.fillStyle = (ec.tu2 > 0.05 && i % 3 === 0) ? "#a855f7" : "#ef4444";
          ctx.beginPath(); ctx.arc(s1.x + d.x * s1.w, surfY + 12 + d.y * (sedY - surfY - 20), 3.1, 0, Math.PI * 2); ctx.fill();
        }

        for (let a = 0; a < 7; a++) {
          const ax = s1.x + 22 + a * ((s1.w - 44) / 6);
          const ay = surfY + 18 + Math.sin(emSimState.t * 1.5 + a) * 3;
          ctx.fillStyle = ec.mortPct > 60 ? "rgba(163, 163, 163, 0.75)" : "rgba(22, 163, 74, 0.85)";
          ctx.beginPath(); ctx.arc(ax, ay, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(ax + 5, ay + 3, 2.8, 0, Math.PI * 2); ctx.fill();
        }
        [0.26, 0.52, 0.76].forEach(function(dxFrac, dIdx) {
          const dDead = (dIdx / 3) < (ec.mortPct / 100);
          const dx = s1.x + s1.w * dxFrac + Math.sin(emSimState.t * 1.8 + dIdx) * 8;
          const dy = surfY + 28 + dIdx * 8;
          ctx.save();
          ctx.fillStyle = dDead ? "#94a3b8" : "#0ea5e9";
          ctx.strokeStyle = dDead ? "#64748b" : "#0284c7";
          ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.ellipse(dx, dy, 4.2, 2.6, -0.35, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.moveTo(dx + 2, dy - 1.5); ctx.lineTo(dx + 6.5, dy - 5); ctx.stroke();
          ctx.restore();
        });
        envSoilVizState.ecoFish.forEach(function(f, idx) {
          const dead = (idx / envSoilVizState.ecoFish.length) < (ec.mortPct / 100);
          const fy = surfY + 34 + (f.y - 0.25) * (sedY - surfY - 46);
          drawFishIcon(ctx, s1.x + f.x * s1.w, Math.max(surfY + 26, Math.min(sedY - 16, fy)), f.dir, dead ? "#94a3b8" : "#f59e0b", dead ? 0.42 : 0);
        });

        const ecoVizLeg = [
          { color: "#f59e0b", label: "Healthy" },
          { color: "#94a3b8", label: "Affected" },
          { color: "#ef4444", label: ec.chem.name }
        ];
        if (ec.tu2 > 0.05) ecoVizLeg.push({ color: "#a855f7", label: "Co-Tox" });
        drawLegendPill(ctx, s1.x, s1.y + s1.h, s1.w - 16, ecoVizLeg, textColor);

        const bx2 = s2.x + 14, bw2 = s2.w - 28;
        const barH2 = isNarrow ? Math.max(12, Math.min(16, Math.floor((s2.h - 50) * 0.12))) : 20;
        const yBar1 = s2.y + (isNarrow ? 22 : 34);
        const yBar2 = isNarrow
          ? (yBar1 + barH2 + Math.max(28, Math.floor((s2.h - 62 - barH2 * 2) * 0.55)))
          : (yBar1 + 64);
        const rqMaxAxis = 2.5;
        const rqFrac = Math.min(1, ec.rq / rqMaxAxis);
        const effFrac = ec.mortPct / 100;

        ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText("RQ = " + (ec.rq >= 10 ? ec.rq.toFixed(1) : ec.rq.toFixed(2)) + (ec.rq >= 1 ? " (Exceeds 1.0!)" : " (Safe < 1)"), bx2, yBar1 - 7);
        ctx.fillStyle = gridColor;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx2, yBar1, bw2, barH2, 4); else ctx.rect(bx2, yBar1, bw2, barH2); ctx.fill();
        ctx.fillStyle = ec.rq >= 1 ? "#dc2626" : (ec.rq >= 0.5 ? "#f59e0b" : "#16a34a");
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx2, yBar1, Math.max(6, bw2 * rqFrac), barH2, 4); else ctx.rect(bx2, yBar1, Math.max(6, bw2 * rqFrac), barH2); ctx.fill();
        if (ec.rq > rqMaxAxis) {
          ctx.save();
          ctx.fillStyle = "#ffffff"; ctx.font = "800 9.5px JetBrains Mono, monospace";
          ctx.textAlign = "right"; ctx.textBaseline = "middle";
          ctx.fillText(ec.rq.toFixed(1) + " →", bx2 + bw2 - 6, yBar1 + barH2 / 2 + 0.5);
          ctx.restore();
        }
        const threshX = bx2 + (1.0 / rqMaxAxis) * bw2;
        ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.moveTo(threshX, yBar1 - 3); ctx.lineTo(threshX, yBar1 + barH2 + 3); ctx.stroke();
        ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
        ctx.fillText("0", bx2, yBar1 + barH2 + 12);
        ctx.textAlign = "center"; ctx.fillText("1.0 Limit", threshX, yBar1 + barH2 + 12);
        ctx.textAlign = "right"; ctx.fillText("2.5+", bx2 + bw2, yBar1 + barH2 + 12);
        ctx.textAlign = "left";

        ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText("Population Effect: " + ec.mortPct.toFixed(1) + "%", bx2, yBar2 - 7);
        ctx.fillStyle = gridColor;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx2, yBar2, bw2, barH2, 4); else ctx.rect(bx2, yBar2, bw2, barH2); ctx.fill();
        ctx.fillStyle = ptState.darkMode ? "#f87171" : "#7b1113";
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx2, yBar2, Math.max(5, bw2 * effFrac), barH2, 4); else ctx.rect(bx2, yBar2, Math.max(5, bw2 * effFrac), barH2); ctx.fill();
        ctx.fillStyle = textColor; ctx.font = "600 9px 'IBM Plex Sans', sans-serif";
        ctx.fillText("0%", bx2, yBar2 + barH2 + 12);
        ctx.textAlign = "center"; ctx.fillText("50%", bx2 + bw2 * 0.5, yBar2 + barH2 + 12);
        ctx.textAlign = "right"; ctx.fillText("100%", bx2 + bw2, yBar2 + barH2 + 12);
        ctx.textAlign = "left";

        const divY = yBar2 + barH2 + (isNarrow ? 21 : 28);
        if (divY + 26 <= s2.y + s2.h) {
          ctx.strokeStyle = gridColor; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(bx2, divY); ctx.lineTo(bx2 + bw2, divY); ctx.stroke();

          if (isNarrow) {
            ctx.fillStyle = textColor; ctx.font = "600 10px 'IBM Plex Sans', sans-serif";
            ctx.fillText("HC₅: " + ec.hc5.toFixed(2) + " " + ec.chem.unit + "  •  PNEC: " + ec.pnec.toFixed(3) + " " + ec.chem.unit, bx2, divY + 14);
            if (divY + 32 <= s2.y + s2.h) {
              ctx.fillText("ΣTU: " + ec.tuTot.toFixed(2) + " (TU₁ " + ec.tu1.toFixed(2) + " + TU₂ " + ec.tu2.toFixed(2) + ")", bx2, divY + 29);
            }
          } else {
            const metricsList = [
              ["HC₅", ec.hc5.toFixed(2) + " " + ec.chem.unit],
              ["PNEC", ec.pnec.toFixed(3) + " " + ec.chem.unit],
              ["ΣTU", ec.tuTot.toFixed(2) + " (" + ec.tu1.toFixed(2) + " + " + ec.tu2.toFixed(2) + ")"]
            ];
            const rowStep = Math.min(24, Math.max(18, Math.floor((s2.y + s2.h - divY - 10) / 3)));
            metricsList.forEach(function(item, mIdx) {
              const ry = divY + 18 + mIdx * rowStep;
              if (ry > s2.y + s2.h - 4) return;
              ctx.fillStyle = textColor; ctx.font = "600 10.5px 'IBM Plex Sans', sans-serif";
              ctx.textAlign = "left";
              ctx.fillText(item[0], bx2, ry);
              ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
              ctx.textAlign = "right";
              ctx.fillText(item[1], bx2 + bw2, ry);
            });
            ctx.textAlign = "left";
          }
        }
          
        vlabState.hoverSolver = function(px, py) {
          if (px < s1.x || px > s1.x + s1.w || py < s1.y || py > s1.y + s1.h) return null;
          return { x: px, y: py, noLine: true, padL: s1.x, padR: W - (s1.x + s1.w), padT: s1.y, padB: H - (s1.y + s1.h), lines: [ec.chem.name + " PEC = " + ec.pec + " " + ec.chem.unit, "Effect = " + ec.mortPct.toFixed(1) + "% • RQ = " + ec.rq.toFixed(2)] };
        };
        return;
      }

      if (ec.blmView === "blm") {
        conceptTitle.innerHTML = "Biotic Ligand Model: Gill Receptor Competition &amp; DOC Chelation";
        conceptText.innerHTML =
          "Ca²⁺ hardness ions and H⁺ compete directly with free metal cations at gill receptors (BL⁻), while DOC organic ligands complex M²⁺ in solution—protecting aquatic organisms.";

        const bx = 20, by = 30, bw = W - 40, bh = H - 56;
        const gillY = by + bh * 0.67;
        const gillCurve = function(xFrac) { return gillY - Math.sin(xFrac * Math.PI) * 14; };

        const wGrad = ctx.createLinearGradient(0, by, 0, gillY);
        wGrad.addColorStop(0, "rgba(14, 165, 233, 0.16)");
        wGrad.addColorStop(1, "rgba(56, 189, 248, 0.08)");
        ctx.fillStyle = wGrad;
        ctx.fillRect(bx, by, bw, gillY - by);

        // Curved gill epithelium + translucent mucus microenvironment
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(bx, by + bh);
        for (let k = 0; k <= 30; k++) {
          const f = k / 30;
          ctx.lineTo(bx + f * bw, gillCurve(f));
        }
        ctx.lineTo(bx + bw, by + bh);
        ctx.closePath();
        ctx.fillStyle = ptState.darkMode ? "rgba(190, 18, 60, 0.28)" : "rgba(244, 63, 94, 0.16)";
        ctx.fill();

        // Mucus boundary ribbon
        ctx.strokeStyle = "rgba(251, 191, 36, 0.24)";
        ctx.lineWidth = 10;
        ctx.beginPath();
        for (let k = 0; k <= 30; k++) {
          const f = k / 30;
          const gy = gillCurve(f) - 5;
          if (k === 0) ctx.moveTo(bx + f * bw, gy); else ctx.lineTo(bx + f * bw, gy);
        }
        ctx.stroke();

        // Apical membrane outline
        ctx.strokeStyle = "#e11d48"; ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let k = 0; k <= 30; k++) {
          const f = k / 30;
          const gy = gillCurve(f);
          if (k === 0) ctx.moveTo(bx + f * bw, gy); else ctx.lineTo(bx + f * bw, gy);
        }
        ctx.stroke();
        ctx.restore();

        const nDoc = Math.min(8, Math.max(1, Math.round((ec.docMg / 20) * 8)));
        for (let d = 0; d < nDoc; d++) {
          const dx = bx + bw * (0.12 + (d / Math.max(1, nDoc - 1)) * 0.76) + Math.sin(emSimState.t + d) * 6;
          const dy = by + bh * (0.20 + (d % 2) * 0.14);
          ctx.strokeStyle = "#92400e"; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(dx, dy, 10.5, 0.3, Math.PI * 1.8); ctx.stroke();
          ctx.fillStyle = "rgba(146, 64, 14, 0.88)";
          ctx.beginPath(); ctx.arc(dx, dy, 8.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ef4444";
          ctx.beginPath(); ctx.arc(dx + 6, dy - 4, 3.4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffffff"; ctx.font = "700 7px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText("DOC", dx - 1, dy + 2.5);
        }
        ctx.textAlign = "left";

        const nFree = Math.max(1, Math.round((ec.blmFreePct / 100) * 10));
        for (let m = 0; m < nFree; m++) {
          const d = envSoilVizState.ecoToxDots[m];
          ctx.fillStyle = "#ef4444";
          ctx.beginPath(); ctx.arc(bx + d.x * bw, by + 16 + d.y * (gillY - by - 36), 4.5, 0, Math.PI * 2); ctx.fill();
        }

        // Transmembrane BL- receptor channels along curved gill epithelium
        const nSites = 8;
        const freeBindFrac = Math.max(0.08, Math.min(0.85, (ec.blmMeta.baseLc50 / ec.blmLc50) * 1.4));
        const nMetalSites = Math.max(1, Math.round(freeBindFrac * nSites));
        const nCaSites = Math.min(nSites - nMetalSites, Math.round((ec.hardMg / 300) * (nSites - nMetalSites + 1)));
        const chW = isNarrow ? 7 : 9, chH = 16;

        for (let s = 0; s < nSites; s++) {
          const f = 0.10 + (s / (nSites - 1)) * 0.80;
          const sx = bx + bw * f;
          const sy = gillCurve(f);

          // Split transmembrane channel protein lobes
          ctx.fillStyle = ptState.darkMode ? "#334155" : "#ffffff";
          ctx.strokeStyle = "#e11d48"; ctx.lineWidth = 1.4;
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(sx - chW - 2, sy - 4, chW, chH, 3);
            ctx.roundRect(sx + 2, sy - 4, chW, chH, 3);
          } else {
            ctx.rect(sx - chW - 2, sy - 4, chW, chH);
            ctx.rect(sx + 2, sy - 4, chW, chH);
          }
          ctx.fill(); ctx.stroke();

          const ionCol = s < nMetalSites ? "#ef4444" : (s < nMetalSites + nCaSites ? "#2563eb" : "#f59e0b");
          ctx.fillStyle = ionCol;
          ctx.beginPath(); ctx.arc(sx, sy - 2, isNarrow ? 4.4 : 5.2, 0, Math.PI * 2); ctx.fill();
        }

        const metalPct = Math.round((nMetalSites / nSites) * 100);
        const pillTxt = "BL⁻ Metal Load: " + metalPct + "% • Protected: " + (100 - metalPct) + "%";
        ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif";
        const pw = ctx.measureText(pillTxt).width + 16;
        ctx.fillStyle = ptState.darkMode ? "rgba(15, 23, 42, 0.78)" : "rgba(255, 255, 255, 0.88)";
        ctx.strokeStyle = gridColor; ctx.lineWidth = 1;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx + bw - pw - 8, by + 8, pw, 20, 8); else ctx.rect(bx + bw - pw - 8, by + 8, pw, 20); ctx.fill(); ctx.stroke();
        ctx.fillStyle = textColor;
        ctx.fillText(pillTxt, bx + bw - pw, by + 21);

        ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(bx, by, bw, bh);
        ctx.fillStyle = textColor; ctx.font = "700 11px 'IBM Plex Sans', sans-serif";
        ctx.fillText("Fish Gill Biotic Ligand (BLM LC₅₀ = " + ec.blmLc50.toFixed(1) + " µg/L)", bx, by - 8);
        ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
        ctx.fillText("Gill Epithelium (BL⁻ Channels)", bx + 10, gillY + 26);

        drawLegendPill(ctx, bx, by + bh, bw - 34, [
          { color: "#ef4444", label: ec.blmMeta.name },
          { color: "#2563eb", label: "Ca²⁺ Shield" },
          { color: "#f59e0b", label: "H⁺" },
          { color: "#92400e", label: "DOC–M" }
        ], textColor);
          
        vlabState.hoverSolver = function(px, py) {
          if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
          return { x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh), lines: ["Hardness " + ec.hardMg + " mg/L • DOC " + ec.docMg + " mg/L", "Free " + ec.blmMeta.name + ": " + ec.blmFreePct.toFixed(0) + "% • LC₅₀ = " + ec.blmLc50.toFixed(1) + " µg/L"] };
        };
        return;
      }

      conceptTitle.innerHTML = "Food-Web Bioaccumulation &amp; Trophic Magnification (TMF)";
      conceptText.innerHTML =
        "Persistent lipophilic compounds (high log K_ow, low k_m) amplify upward across trophic levels (TMF &gt; 1); rapidly metabolized solutes biodilute upward (TMF &lt; 1).";

      const bx = 20, by = 30, bw = W - 40, bh = H - 56;
      ctx.fillStyle = ec.tmf >= 1.1 ? "rgba(220, 38, 38, 0.05)" : "rgba(22, 163, 74, 0.05)";
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = textColor; ctx.font = "700 11px 'IBM Plex Sans', sans-serif";
      ctx.fillText("Aquatic Food Web (TMF = " + ec.tmf.toFixed(2) + "× • BCF = " + (ec.bcf >= 1000 ? ec.bcf.toExponential(1) : ec.bcf.toFixed(0)) + ")", bx, by - 8);

      const tiers = [
        { tl: 4, lbl: "TL 4: Osprey",  yFrac: 0.14, col: "#dc2626", wFrac: 0.44 },
        { tl: 3, lbl: "TL 3: Fish",    yFrac: 0.34, col: "#d97706", wFrac: 0.58 },
        { tl: 2, lbl: "TL 2: Daphnia", yFrac: 0.54, col: "#2563eb", wFrac: 0.72 },
        { tl: 1, lbl: "TL 1: Algae",   yFrac: 0.74, col: "#16a34a", wFrac: 0.86 }
      ];

      const tlBaseLog = Math.log10(Math.max(1, ec.bcf));
      const burdenCol = ec.tmf >= 1.1 ? "#dc2626" : "#16a34a";
      const tierH = Math.min(34, bh * 0.145);

      ctx.strokeStyle = burdenCol; ctx.lineWidth = 1.6;
      for (let i = 1; i < tiers.length; i++) {
        const yBot = by + tiers[i].yFrac * bh - tierH / 2 - 1;
        const yTop = by + tiers[i - 1].yFrac * bh + tierH / 2 + 2;
        const ax = bx + bw * 0.5;
        if (yBot > yTop + 4) {
          ctx.beginPath(); ctx.moveTo(ax, yBot); ctx.lineTo(ax, yTop); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(ax - 3.5, yTop + 4); ctx.lineTo(ax, yTop); ctx.lineTo(ax + 3.5, yTop + 4); ctx.stroke();
        }
      }

      tiers.forEach(function(tr) {
        const ty = by + tr.yFrac * bh;
        const boxW = bw * tr.wFrac;
        const boxX = bx + (bw - boxW) / 2;
        const relLog = tlBaseLog + ec.tmfSlope * (tr.tl - 1);
        const relMult = Math.pow(ec.tmf, tr.tl - 1);
        const dotCount = Math.max(1, Math.min(9, Math.round(2 + (relLog - tlBaseLog) * 2.4 + (ec.logKow - 2) * 0.4)));

        ctx.fillStyle = ptState.darkMode ? "rgba(30, 41, 59, 0.88)" : "rgba(255, 255, 255, 0.94)";
        ctx.strokeStyle = tr.col; ctx.lineWidth = 1.8;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(boxX, ty - tierH / 2, boxW, tierH, 8); else ctx.rect(boxX, ty - tierH / 2, boxW, tierH);
        ctx.fill(); ctx.stroke();

        const icX = boxX + 18;
        if (tr.tl === 1) {
          ctx.fillStyle = "#16a34a";
          [[-4, -2], [2, -3], [-1, 3]].forEach(function(o) { ctx.beginPath(); ctx.arc(icX + o[0], ty + o[1], 3.2, 0, Math.PI * 2); ctx.fill(); });
        } else if (tr.tl === 2) {
          ctx.fillStyle = "#2563eb";
          ctx.beginPath(); ctx.ellipse(icX, ty + 1, 5.2, 3.2, -0.3, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(icX + 3, ty - 1); ctx.lineTo(icX + 8, ty - 5); ctx.stroke();
        } else if (tr.tl === 3) {
          drawFishIcon(ctx, icX, ty, 1, "#d97706", 0);
        } else {
          ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(icX - 8, ty - 3); ctx.quadraticCurveTo(icX - 4, ty - 7, icX, ty + 2); ctx.quadraticCurveTo(icX + 4, ty - 7, icX + 8, ty - 3); ctx.stroke();
        }

        ctx.fillStyle = textColor; ctx.font = "700 10px 'IBM Plex Sans', sans-serif";
        ctx.fillText(tr.lbl, boxX + 34, ty + 3.5);

        const multTxt = relMult >= 100 ? relMult.toFixed(0) + "×" : (relMult >= 10 ? relMult.toFixed(1) + "×" : relMult.toFixed(2) + "×");
        ctx.fillStyle = burdenCol; ctx.font = "700 9.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "right";
        ctx.fillText(multTxt, boxX + boxW - 10, ty + 3.5);
        ctx.textAlign = "left";

        const rightEnd = boxX + boxW - 56;
        for (let d = 0; d < dotCount; d++) {
          const dx = rightEnd - d * 8.5;
          if (dx < boxX + (isNarrow ? 105 : 122)) break;
          const wobble = Math.sin(emSimState.t * 2 + d + tr.tl) * 1.6;
          ctx.fillStyle = burdenCol;
          ctx.beginPath(); ctx.arc(dx, ty + wobble, 3.0, 0, Math.PI * 2); ctx.fill();
        }
      });

      drawLegendPill(ctx, bx, by + bh, bw - 34, [
        { color: burdenCol, label: ec.tmf >= 1.1 ? "Biomagnifying Burden" : "Biodiluting Burden" },
        { color: "#16a34a", label: "Primary Producer" }
      ], textColor);

      vlabState.hoverSolver = function(px, py) {
        if (px < bx || px > bx + bw || py < by || py > by + bh) return null;
        return { x: px, y: py, noLine: true, padL: bx, padR: W - (bx + bw), padT: by, padB: H - (by + bh), lines: ["log Kow = " + ec.logKow.toFixed(1) + " • km = " + ec.kMet + " d⁻¹", "TMF = " + ec.tmf.toFixed(2) + "× per trophic level"] };
      };
      return;
    }
    
    const sm = computeEnvSmogDiurnal();
    if (now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const o3Badge = sm.peakO3 > 70 ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Exceeds 70 ppb NAAQS</span>" : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Within 70 ppb Limit</span>";
      out.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Air Quality (' + sm.regime + ")</span>" + o3Badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Peak O<sub>3</sub></div><div class="res-metric-val">' + sm.peakO3.toFixed(0) + " ppb</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">VOC / NO<sub>x</sub></div><div class="res-metric-val">' + sm.ratio.toFixed(1) + "</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>Leighton + VOC:</strong> NO₂ + hν → NO + O  |  O + O₂ → O₃</span>" +
        '<span class="mono">' + sm.regime + " • Peak ~" + Math.floor(sm.peakHr) + ":00" + (sm.isWeekend ? " (Weekend)" : "") + " • Eff. NOₓ = " + sm.noxEff.toFixed(0) + " ppb/d</span>"
      );
    }

    conceptTitle.innerHTML = "24-Hour Photochemical Smog, Traffic &amp; Inversion";
    conceptText.innerHTML =
      "Rush-hour NO and VOCs accumulate beneath morning thermal inversions until midday UV photolyzes NO₂ into afternoon O₃; drag the time slider below or scrub across the skyline.";

    const bx = 20, by = 30, bw = W - 40, bh = H - 72;
    const hr = envSoilVizState.smogHour;
    const idx = Math.min(sm.series.length - 1, Math.round(hr * 2));
    const curPt = sm.series[idx];
    const daySun = Math.max(0, Math.sin(((hr - 6) / 12) * Math.PI));
    const inv = parseFloat(document.getElementById("envInversion")?.value) || 1.0;
    const uvVal = parseFloat(document.getElementById("envUvLevel")?.value) || 1.0;
    const roadY = by + bh - 24;
    const skyH = roadY - by;

    // Diurnal boundary layer / inversion lid height (traps low in morning, lifts in afternoon)
    const thermalLift = Math.exp(-Math.pow((hr - 14.5) / 4.2, 2));
    const baseLidFrac = inv > 1.2 ? 0.54 : (inv < 0.8 ? 0.30 : 0.42);
    const liftDropFrac = inv > 1.2 ? 0.20 : (inv < 0.8 ? 0.20 : 0.26);
    const lidFrac = baseLidFrac - liftDropFrac * thermalLift;
    const lidY = by + skyH * lidFrac;

    ctx.fillStyle = daySun > 0.1
      ? ("rgba(56, 189, 248, " + (0.10 + daySun * 0.18).toFixed(2) + ")")
      : "rgba(15, 23, 42, 0.48)";
    ctx.fillRect(bx, by, bw, roadY - by);

    ctx.fillStyle = ptState.darkMode ? "rgba(30, 41, 59, 0.90)" : "rgba(71, 85, 105, 0.22)";
    ctx.fillRect(bx, roadY, bw, by + bh - roadY);

    // Realistic haze: brownish-amber as NO2 peaks in late morning -> milky/amber as O3 peaks ~14:00
    const no2Weight = Math.min(1, curPt.no2 / 38);
    const o3Weight = Math.min(1, Math.max(0, (curPt.o3 - 20) / 85));
    const totalHazeW = no2Weight + o3Weight + 1e-4;
    const o3Mix = o3Weight / totalHazeW;
    const no2Rgb = ptState.darkMode ? [180, 83, 24] : [162, 74, 16];
    const o3Rgb = ptState.darkMode ? [222, 180, 88] : [235, 206, 134];
    const hazeR = Math.round(no2Rgb[0] * (1 - o3Mix) + o3Rgb[0] * o3Mix);
    const hazeG = Math.round(no2Rgb[1] * (1 - o3Mix) + o3Rgb[1] * o3Mix);
    const hazeB = Math.round(no2Rgb[2] * (1 - o3Mix) + o3Rgb[2] * o3Mix);
    const hazeAlpha = Math.min(0.50, 0.06 + no2Weight * 0.22 + o3Weight * 0.28);

    const hazeTop = Math.max(by, lidY - 12);
    const hazeGrad = ctx.createLinearGradient(0, hazeTop, 0, roadY);
    hazeGrad.addColorStop(0, "rgba(" + hazeR + "," + hazeG + "," + hazeB + ", 0)");
    hazeGrad.addColorStop(Math.min(0.35, 18 / Math.max(24, roadY - hazeTop)), "rgba(" + hazeR + "," + hazeG + "," + hazeB + ", " + (hazeAlpha * 0.85).toFixed(2) + ")");
    hazeGrad.addColorStop(1, "rgba(" + hazeR + "," + hazeG + "," + hazeB + ", " + hazeAlpha.toFixed(2) + ")");
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(bx, hazeTop, bw, roadY - hazeTop);

    if (daySun > 0.02) {
      const sunX = bx + ((hr - 6) / 12) * bw;
      const sunY = by + skyH * 0.42 - daySun * (skyH * 0.30);

      // Faint yellow wavy hν UV rays radiating from sun into the smog layer
      const rayAngles = uvVal < 0.6 ? [-0.28, 0, 0.28] : [-0.52, -0.25, 0, 0.25, 0.52];
      const rayAlpha = Math.min(0.82, 0.26 + 0.40 * uvVal * daySun);
      const rayLen = Math.min(roadY - sunY - 22, 48 + daySun * 52 * Math.min(1.25, uvVal));
      ctx.save();
      ctx.strokeStyle = "rgba(250, 204, 21, " + rayAlpha.toFixed(2) + ")";
      ctx.fillStyle = "rgba(250, 204, 21, " + rayAlpha.toFixed(2) + ")";
      ctx.lineWidth = 1.7;
      rayAngles.forEach(function(ang, rIdx) {
        const dx = Math.sin(ang), dy = Math.cos(ang);
        const nx = dy, ny = -dx;
        const startR = 14, endR = startR + rayLen;
        ctx.beginPath();
        for (let s = 0; s <= 20; s++) {
          const dist = startR + (s / 20) * (endR - startR);
          const wave = Math.sin(dist * 0.35 - emSimState.t * 8 + rIdx) * 3.0 * (s / 20 > 0.1 && s / 20 < 0.9 ? 1 : 0.3);
          const rx = sunX + dx * dist + nx * wave;
          const ry = sunY + dy * dist + ny * wave;
          if (s === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
        }
        ctx.stroke();

        const tipX = sunX + dx * endR, tipY = sunY + dy * endR;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(tipX - dx * 5 + nx * 3, tipY - dy * 5 + ny * 3);
        ctx.lineTo(tipX - dx * 5 - nx * 3, tipY - dy * 5 - ny * 3);
        ctx.closePath();
        ctx.fill();
      });
      if (daySun > 0.18) {
        ctx.font = "italic 700 9.5px 'IBM Plex Sans', sans-serif";
        ctx.fillText("hν", sunX + 14, sunY + 24);
      }
      ctx.restore();

      ctx.fillStyle = "#facc15";
      ctx.beginPath(); ctx.arc(sunX, sunY, 11, 0, Math.PI * 2); ctx.fill();
    } else {
      const nightFrac = hr >= 18 ? (hr - 18) / 12 : (hr + 6) / 12;
      const nightMoon = Math.sin(nightFrac * Math.PI);
      const moonX = bx + nightFrac * bw;
      const moonY = by + skyH * 0.42 - nightMoon * (skyH * 0.30);

      ctx.fillStyle = "rgba(248, 250, 252, 0.72)";
      [ [0.14, 0.14], [0.32, 0.22], [0.58, 0.12], [0.76, 0.25] ].forEach(function(st) {
        ctx.beginPath(); ctx.arc(bx + st[0] * bw, by + st[1] * skyH, 1.4, 0, Math.PI * 2); ctx.fill();
      });

      ctx.save();
      ctx.translate(moonX, moonY);
      ctx.rotate(-0.35);
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, Math.PI * 0.5, Math.PI * 1.5, false);
      ctx.quadraticCurveTo(-5.5, 0, 0, 10.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Dashed Inversion / Mixing Layer Lid + Left-Side Temperature Profile Curve T(z)
    const isTrapping = inv > 1.2 || thermalLift < 0.45;
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = isTrapping ? "#f59e0b" : "rgba(148, 163, 184, 0.75)";
    ctx.lineWidth = isTrapping ? 2.0 : 1.5;
    ctx.beginPath(); ctx.moveTo(bx + 54, lidY); ctx.lineTo(bx + bw, lidY); ctx.stroke();
    ctx.restore();

    const tpX0 = bx + 12, tpTop = by + 16, tpBot = roadY - 8;
    const invStrength = (inv > 1.2 ? 1.0 : 0.72) * Math.max(0.08, 1 - thermalLift * (inv > 1.2 ? 0.42 : 0.90));
    const tSurfX = tpX0 + 20 + thermalLift * 10;
    const tKneeX = tpX0 + 10;
    const tNoseX = tKneeX + 16 * invStrength;
    const tTopX = tpX0 + 4;

    ctx.save();
    ctx.strokeStyle = ptState.darkMode ? "rgba(148, 163, 184, 0.45)" : "rgba(71, 85, 105, 0.40)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tpX0, tpTop); ctx.lineTo(tpX0, tpBot); ctx.stroke();

    ctx.strokeStyle = isTrapping ? "#f59e0b" : "#38bdf8";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(tSurfX, tpBot);
    ctx.lineTo(tKneeX, Math.min(tpBot - 4, lidY + 10));
    ctx.lineTo(tNoseX, Math.max(tpTop + 4, lidY - 6));
    ctx.lineTo(tTopX, tpTop);
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = "700 8.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText("T(z)", tpX0 - 2, tpTop - 5);
    ctx.font = "600 9.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText(isTrapping ? "Inversion Lid (Trapping)" : "Mixing Layer (Lifted)", bx + 60, lidY - 5);
    ctx.restore();

    const bHeights = [0.24, 0.35, 0.20, 0.40, 0.28, 0.33, 0.22];
    const bW = bw / (bHeights.length * 1.45);
    bHeights.forEach(function(bhFrac, bIdx) {
      const bH = bh * bhFrac;
      const bX = bx + 18 + bIdx * (bw - 36) / bHeights.length;
      ctx.fillStyle = ptState.darkMode ? "#1e293b" : "#334155";
      ctx.fillRect(bX, roadY - bH, bW, bH);
      if (daySun < 0.2) {
        ctx.fillStyle = "#fde047";
        ctx.fillRect(bX + 5, roadY - bH + 8, 4, 4);
        ctx.fillRect(bX + bW - 9, roadY - bH + 16, 4, 4);
      }
    });

    const rushScale = (Math.exp(-Math.pow((hr - 7.5) / 2.2, 2)) + 0.7 * Math.exp(-Math.pow((hr - 17.5) / 2.5, 2))) * (sm.isWeekend ? 0.6 : 1.0);
    const nCars = Math.max(2, Math.min(10, Math.round((2 + rushScale * 8) * (sm.noxEff / 60))));
    for (let c = 0; c < nCars; c++) {
      const car = envSoilVizState.smogCars[c];
      const cx = bx + 10 + car.x * (bw - 20);
      ctx.fillStyle = c % 2 === 0 ? "#ef4444" : "#3b82f6";
      ctx.fillRect(cx - 5, roadY - 5, 10, 4);
    }

    const maxPlumeRise = Math.max(26, roadY - lidY - 6);
    envSoilVizState.smogPlumes.forEach(function(p, pIdx) {
      const px = bx + p.x * bw;
      const py = roadY - 8 - p.life * maxPlumeRise;
      const showNo2Plume = p.kind === "no" && (pIdx % 4 === 0 || (daySun > 0.12 && p.life > 0.38));
      const pCol = p.kind === "voc"
        ? "rgba(168, 85, 247, "
        : (showNo2Plume ? "rgba(180, 83, 9, " : "rgba(148, 163, 184, ");
      ctx.fillStyle = pCol + (1 - p.life).toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(px, py, 3.6 + p.life * 3.8, 0, Math.PI * 2); ctx.fill();
    });

    const gW = 124, gH = 58;
    const gX = bx + bw - gW - 8, gY = by + 8;
    ctx.fillStyle = ptState.darkMode ? "rgba(15,23,42,0.82)" : "rgba(255,255,255,0.90)";
    ctx.strokeStyle = gridColor; ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(gX, gY, gW, gH, 7);
    else ctx.rect(gX, gY, gW, gH);
    ctx.fill(); ctx.stroke();
    [ ["NO", curPt.no, "#94a3b8", 0], ["NO₂", curPt.no2, "#b45309", 1], ["O₃", curPt.o3, "#eab308", 2] ].forEach(function(g) {
      const gy = gY + 8 + g[3] * 16;
      ctx.fillStyle = textColor; ctx.font = "700 10px JetBrains Mono, monospace";
      ctx.fillText(g[0], gX + 7, gy + 8);
      ctx.fillStyle = gridColor;
      ctx.fillRect(gX + 36, gy + 1, 52, 8);
      ctx.fillStyle = g[2];
      ctx.fillRect(gX + 36, gy + 1, Math.min(52, (g[1] / 140) * 52), 8);
      ctx.fillStyle = textColor; ctx.font = "600 9.5px JetBrains Mono, monospace"; ctx.textAlign = "right";
      ctx.fillText(String(Math.round(g[1])), gX + gW - 7, gy + 8);
      ctx.textAlign = "left";
    });

    ctx.strokeStyle = gridColor; ctx.lineWidth = 1.4; ctx.strokeRect(bx, by, bw, bh);
    const hrStr = String(Math.floor(hr)).padStart(2, "0") + ":" + (hr % 1 >= 0.5 ? "30" : "00");
    ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText("Diurnal Urban Airshed (" + hrStr + " • O₃ = " + curPt.o3.toFixed(0) + " ppb)", bx, by - 8);

    drawLegendPill(ctx, bx, by + bh, bw, [
      { color: "#94a3b8", label: "NO" },
      { color: "#b45309", label: "NO₂" },
      { color: "#a855f7", label: "VOC" },
      { color: "#eab308", shape: "sq", label: "O₃ Haze" },
      { color: "#facc15", shape: "line", label: "hν UV" }
    ], textColor);

    // Subtle interactive time-slider bar + Auto-cycle pill along bottom edge of canvas
    const eqReserve = (typeof photonSettings === "undefined" || photonSettings.showEqPill) ? 26 : 0;
    const sliderX = bx + 36, sliderW = Math.max(68, bw - 122 - eqReserve), sliderY = by + bh + 18;
    const autoBtnW = 46, autoBtnH = 16, autoBtnX = bx + bw - autoBtnW - eqReserve, autoBtnY = sliderY - 8;
    const isAutoRunning = Boolean(envSoilVizState.smogAutoCycle && vlabState.animPlaying);
    const hrFrac = Math.max(0, Math.min(1, hr / 24));

    ctx.save();
    ctx.fillStyle = gridColor;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(sliderX, sliderY - 3, sliderW, 6, 3);
    else ctx.rect(sliderX, sliderY - 3, sliderW, 6);
    ctx.fill();

    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(sliderX, sliderY - 3, Math.max(6, hrFrac * sliderW), 6, 3);
    else ctx.rect(sliderX, sliderY - 3, Math.max(6, hrFrac * sliderW), 6);
    ctx.fill();

    [6, 12, 18].forEach(function(tickH) {
      const tx = sliderX + (tickH / 24) * sliderW;
      ctx.strokeStyle = textColor;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tx, sliderY + 4); ctx.lineTo(tx, sliderY + 7); ctx.stroke();
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = textColor;
      ctx.font = "600 8.5px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText(String(tickH).padStart(2, "0") + "h", tx, sliderY + 15);
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = textColor;
    ctx.font = "700 9px JetBrains Mono, monospace";
    ctx.textAlign = "right";
    ctx.fillText("00:00", sliderX - 5, sliderY + 3);
    ctx.textAlign = "left";
    ctx.fillText("24:00", sliderX + sliderW + 5, sliderY + 3);

    const knobX = sliderX + hrFrac * sliderW;
    ctx.fillStyle = "#d97706";
    ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(knobX, sliderY, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Auto-cycle toggle pill
    ctx.fillStyle = isAutoRunning ? "rgba(22, 163, 74, 0.16)" : "rgba(217, 119, 6, 0.18)";
    ctx.strokeStyle = isAutoRunning ? "#16a34a" : "#d97706";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(autoBtnX, autoBtnY, autoBtnW, autoBtnH, 8);
    else ctx.rect(autoBtnX, autoBtnY, autoBtnW, autoBtnH);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = isAutoRunning ? (ptState.darkMode ? "#4ade80" : "#15803d") : (ptState.darkMode ? "#fbbf24" : "#b45309");
    ctx.font = "700 8.5px 'IBM Plex Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(isAutoRunning ? "Auto ✓" : "↻ Auto", autoBtnX + autoBtnW / 2, sliderY);
    ctx.restore();

    function smogHourFromPointer(px, py) {
      if (py >= by + bh + 4) {
        return Math.max(0, Math.min(23.9, ((px - sliderX) / sliderW) * 24));
      }
      return Math.max(0, Math.min(23.9, ((px - bx) / bw) * 24));
    }

    function isOnSmogAutoBtn(px, py) {
      return px >= autoBtnX - 6 && px <= autoBtnX + autoBtnW + 8 && py >= autoBtnY - 12 && py <= autoBtnY + autoBtnH + 12;
    }

    vlabState.hoverSolver = function(px, py) {
      if (isOnSmogAutoBtn(px, py)) {
        return {
          x: autoBtnX + autoBtnW / 2,
          y: sliderY,
          noLine: true,
          padL: bx,
          padR: W - (bx + bw),
          padT: by,
          padB: H - (sliderY + 14),
          lines: ["24h Auto-Cycle: " + (isAutoRunning ? "Running" : "Paused"), "Click to " + (isAutoRunning ? "hold current hour" : "resume 24h loop")]
        };
      }
      const onSlider = py >= sliderY - 12 && py <= sliderY + 18 && px >= sliderX - 10 && px <= sliderX + sliderW + 10;
      const onSky = px >= bx && px <= bx + bw && py >= by && py <= by + bh;
      if (!onSlider && !onSky) return null;
      return {
        x: onSlider ? knobX : px,
        y: onSlider ? sliderY : py,
        noLine: true,
        padL: bx,
        padR: W - (bx + bw),
        padT: by,
        padB: H - (sliderY + 14),
        lines: [hrStr + " • O₃ = " + curPt.o3.toFixed(1) + " ppb ", "NO = " + curPt.no.toFixed(1) + " • NO₂ = " + curPt.no2.toFixed(1) + " ppb"]
      };
    };
    function updateSmogHourFromPointer(px, py) {
      envSoilVizState.smogAutoCycle = false;
      envSoilVizState.smogHour = smogHourFromPointer(px, py);
      renderActiveVLab();
    }
    vlabState.clickSolver = function(px, py) {
      if (isOnSmogAutoBtn(px, py)) {
        vlabState.hoverPt = null;
        if (isAutoRunning) {
          envSoilVizState.smogAutoCycle = false;
        } else {
          envSoilVizState.smogAutoCycle = true;
          vlabState.animPlaying = true;
          syncEmPlayBtn();
          startVLabLoop();
        }
        renderActiveVLab();
        return;
      }
      const onSlider = py >= sliderY - 18 && py <= sliderY + 22 && px >= sliderX - 14 && px <= sliderX + sliderW + 14;
      const onSky = px >= bx && px <= bx + bw && py >= by && py <= by + bh;
      if (onSlider || onSky) {
        vlabState.hoverPt = null;
        updateSmogHourFromPointer(px, py);
      }
    };
    vlabState.dragSolver = function(px, py, isStart, isTouch) {
      if (isStart) {
        if (isOnSmogAutoBtn(px, py)) return false;
        const onSlider = py >= sliderY - 18 && py <= sliderY + 22 && px >= sliderX - 14 && px <= sliderX + sliderW + 14;
        const onSky = !isTouch && px >= bx && px <= bx + bw && py >= by && py <= by + bh;
        if (!onSlider && !onSky) return false;
        envSoilVizState.smogDragFromSlider = onSlider;
      }
      updateSmogHourFromPointer(px, envSoilVizState.smogDragFromSlider ? sliderY : by + 10);
      return true;
    };
  }

  function getPackedBeads(colX, colW, colY, colH, rows, cols) {
    const out = [];
    for (let r = 0; r < rows; r++) {
      const shift = r % 2 === 0 ? -0.05 : 0.05;
      for (let c = 0; c < cols; c++) {
        out.push({
          nx: 0.14 + (c / Math.max(1, cols - 1)) * 0.72 + shift,
          ny: 0.14 + (r / Math.max(1, rows - 1)) * 0.72
        });
      }
    }
    return out;
  }

  function drawIntricatePorousBead(ctx, bx, by, br, gridColor, poreScale) {
    // 3D Translucent Gel Bead Volume
    const grad = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.35, br * 0.12, bx, by, br);
    grad.addColorStop(0, ptState.darkMode ? "rgba(148, 163, 184, 0.38)" : "rgba(255, 255, 255, 0.95)");
    grad.addColorStop(0.7, ptState.darkMode ? "rgba(51, 65, 85, 0.40)" : "rgba(226, 232, 240, 0.85)");
    grad.addColorStop(1, ptState.darkMode ? "rgba(30, 41, 59, 0.55)" : "rgba(148, 163, 184, 0.65)");
    ctx.fillStyle = grad;
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    if (poreScale > 0) {
      ctx.save();
      ctx.beginPath(); ctx.arc(bx, by, br - 1.2, 0, Math.PI * 2); ctx.clip();

      // Intricate interconnected labyrinth pore channels
      ctx.strokeStyle = ptState.darkMode ? "rgba(56, 189, 248, 0.55)" : "rgba(30, 64, 175, 0.45)";
      ctx.lineWidth = Math.max(1.3, 2.3 * poreScale);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.beginPath();
      // Primary horizontal tortuous channel
      ctx.moveTo(bx - br * 0.95, by - br * 0.18);
      ctx.bezierCurveTo(bx - br * 0.4, by + br * 0.45, bx + br * 0.15, by - br * 0.45, bx + br * 0.95, by + br * 0.15);

      // Branching cross-capillaries
      ctx.moveTo(bx - br * 0.25, by + br * 0.15);
      ctx.quadraticCurveTo(bx - br * 0.55, by - br * 0.55, bx - br * 0.15, by - br * 0.92);

      ctx.moveTo(bx + br * 0.10, by - br * 0.12);
      ctx.quadraticCurveTo(bx + br * 0.45, by + br * 0.55, bx + br * 0.35, by + br * 0.92);

      ctx.moveTo(bx - br * 0.60, by + br * 0.65);
      ctx.lineTo(bx - br * 0.10, by + br * 0.35);
      ctx.stroke();

      // Surface pore mouths (entrances)
      ctx.fillStyle = ptState.darkMode ? "rgba(14, 165, 233, 0.65)" : "rgba(30, 64, 175, 0.55)";
      [
        [bx - br * 0.92, by - br * 0.18],
        [bx + br * 0.92, by + br * 0.15],
        [bx - br * 0.15, by - br * 0.88],
        [bx + br * 0.35, by + br * 0.88]
      ].forEach(function(pt) {
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 1.8 * poreScale, 0, Math.PI * 2); ctx.fill();
      });

      ctx.restore();
    }
  }

  const AFF_BEAD_FRACS = getPackedBeads(0, 1, 0, 1, 3, 4);

  const affVizState = {
    ready: false,
    stage: 0.2,
    autoCycle: true,
    mols: [],
    eluents: []
  };

  function initAffViz() {
    affVizState.ready = true;
    affVizState.stage = 0.2;
    affVizState.mols = [];
    for (let i = 0; i < 24; i++) {
      const kind = i % 3 === 0 ? "host" : (i % 3 === 1 ? "imp" : "target");
      affVizState.mols.push({
        kind: kind,
        x: 0.08 + ((i * 0.19) % 0.84),
        y: (i * 0.09) % 1,
        spd: 0.18 + (i % 4) * 0.035,
        slot: i % AFF_BEAD_FRACS.length,
        ligIdx: i % 4
      });
    }
    affVizState.eluents = [];
    for (let i = 0; i < 18; i++) {
      affVizState.eluents.push({ x: 0.08 + ((i * 0.23) % 0.84), y: (i * 0.11) % 1, spd: 0.30 + (i % 3) * 0.05 });
    }
  }

  function stepAffViz(dt) {
    if (!affVizState.ready) initAffViz();
    if (affVizState.autoCycle) {
      affVizState.stage = (affVizState.stage + dt * 0.20) % 3.0;
    }
    const stIdx = Math.floor(affVizState.stage);
    affVizState.mols.forEach(function(m) {
      if (m.kind === "host" || (m.kind === "imp" && stIdx >= 1) || (m.kind === "target" && stIdx === 2)) {
        m.y += m.spd * dt;
        if (m.y > 1.0) m.y = 0.03;
      }
    });
    affVizState.eluents.forEach(function(el) {
      el.y += el.spd * dt;
      if (el.y > 1.0) el.y = 0.02;
    });
  }

  function renderAffViz(ctx, W, H, textColor, gridColor) {
    if (!affVizState.ready) initAffViz();
    const af = computeAffinityData();
    const stIdx = Math.floor(affVizState.stage);
    const stNames = ["1. Load", "2. Wash", "3. Elute"];
    const now = performance.now();

    if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const badge = af.targPrematureWash > 0.25
        ? '<span class="lab-status-pill bad">' + UI_ICONS.alertTriangle + " Harsh Wash — Target Lost</span>"
        : (af.purityPct < 88 ? '<span class="lab-status-pill warn">Weak Wash — Impurity Carryover</span>' : '<span class="lab-status-pill ok">' + UI_ICONS.check + " " + stNames[stIdx] + "</span>");
      document.getElementById("affReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Stage View</span>' + badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Purity</div><div class="res-metric-val">' + af.purityPct.toFixed(1) + "%</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">Yield</div><div class="res-metric-val">' + af.yieldPct.toFixed(1) + "%</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>" + af.sys.name + ":</strong> " + stNames[stIdx] + "</span>" +
        '<span class="mono">Carryover: ' + (af.impCarryToElute * 100).toFixed(0) + "% • K<sub>d</sub> = " + af.kdUm.toFixed(1) + " µM</span>"
      );
    }

    document.getElementById("labConceptTitle").textContent = "Lock-and-Key Capture & Competitive Displacement";
    document.getElementById("labConceptText").textContent =
      "Immobilized " + af.sys.resLbl + " ligands capture " + af.sys.tagLbl + "-tagged proteins while host proteins flow through interstitial gaps; click the stage pills above to inspect or toggle Auto.";

    const isNarrow = W < 440;
    const colX = 18, colW = W - 36, colY = 30;
    const tubeH = 32;
    const tubeY = H - tubeH - 10;
    const colH = tubeY - colY - 8;

    // Compact stage pill strip along top-right header
    const pillSpecs = [
      { label: "Load", st: 0.3, w: isNarrow ? 38 : 44 },
      { label: "Wash", st: 1.3, w: isNarrow ? 42 : 48 },
      { label: "Elute", st: 2.3, w: isNarrow ? 42 : 48 },
      { label: affVizState.autoCycle ? "Auto ✓" : "↻ Auto", st: -1, w: isNarrow ? 48 : 52 }
    ];
    let pxCur = colX + colW;
    const pillBoxes = [];
    for (let i = pillSpecs.length - 1; i >= 0; i--) {
      pxCur -= pillSpecs[i].w;
      pillBoxes.unshift({ x: pxCur, y: 5, w: pillSpecs[i].w, h: 20, spec: pillSpecs[i], idx: i });
      pxCur -= 4;
    }

    ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText(isNarrow ? af.sys.resLbl + " Column" : (af.sys.name + " Resin"), colX, 18);

    pillBoxes.forEach(function(pb) {
      const active = pb.spec.st < 0 ? affVizState.autoCycle : (stIdx === pb.idx);
      ctx.fillStyle = active ? (pb.spec.st < 0 ? "rgba(22, 163, 74, 0.16)" : "rgba(123, 17, 19, 0.15)") : (ptState.darkMode ? "rgba(30,41,59,0.75)" : "rgba(241,245,249,0.92)");
      ctx.strokeStyle = active ? (pb.spec.st < 0 ? "#16a34a" : "#7b1113") : gridColor;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(pb.x, pb.y, pb.w, pb.h, 10); else ctx.rect(pb.x, pb.y, pb.w, pb.h);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = active && pb.spec.st < 0 ? (ptState.darkMode ? "#4ade80" : "#15803d") : textColor;
      ctx.font = "700 8.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText(pb.spec.label, pb.x + pb.w / 2, pb.y + 13);
    });
    ctx.textAlign = "left";

    // Column body & porous glass frits
    ctx.fillStyle = stIdx === 2 ? "rgba(168, 85, 247, 0.07)" : (stIdx === 1 ? "rgba(245, 158, 11, 0.06)" : "rgba(56, 189, 248, 0.06)");
    ctx.fillRect(colX, colY, colW, colH);

    const beadR = Math.min(20, colW * 0.048, colH * 0.125);
    const beadPts = AFF_BEAD_FRACS.map(function(b) {
      return { x: colX + b.nx * colW, y: colY + b.ny * colH };
    });

    function deflectAroundBeads(px, py, pad) {
      let x = px, y = py;
      beadPts.forEach(function(bp) {
        const dx = x - bp.x, dy = y - bp.y;
        const d = Math.hypot(dx, dy) || 0.1;
        const minD = beadR + pad;
        if (d < minD) {
          x = bp.x + (dx / d) * minD;
          y = bp.y + (dy / d) * minD;
        }
      });
      return [Math.max(colX + 6, Math.min(colX + colW - 6, x)), Math.max(colY + 6, Math.min(colY + colH - 6, y))];
    }

    ctx.save();
    ctx.beginPath(); ctx.rect(colX + 1, colY + 1, colW - 2, colH - 2); ctx.clip();

    beadPts.forEach(function(bp) {
      drawIntricatePorousBead(ctx, bp.x, bp.y, beadR, gridColor, 0);
      for (let a = 0; a < 4; a++) {
        const ang = (a * Math.PI) / 2 + 0.4;
        const ux = Math.cos(ang), uy = Math.sin(ang);
        const nx = -uy, ny = ux;
        const x0 = bp.x + ux * beadR, y0 = bp.y + uy * beadR;
        const jx = bp.x + ux * (beadR + 4.5), jy = bp.y + uy * (beadR + 4.5);
        const l1x = jx + ux * 3.5 + nx * 3.0, l1y = jy + uy * 3.5 + ny * 3.0;
        const l2x = jx + ux * 3.5 - nx * 3.0, l2y = jy + uy * 3.5 - ny * 3.0;
        ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(jx, jy);
        ctx.moveTo(l1x, l1y); ctx.lineTo(jx, jy); ctx.lineTo(l2x, l2y);
        ctx.stroke();
      }
    });

    if (stIdx >= 1) {
      const nElu = stIdx === 2 ? Math.round((af.elutePct / 100) * 18) : Math.round((af.washPct / 80) * 7);
      affVizState.eluents.slice(0, nElu).forEach(function(el) {
        const pt = deflectAroundBeads(colX + el.x * colW, colY + el.y * colH, 4);
        ctx.fillStyle = "#a855f7";
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 3.0, 0, Math.PI * 2); ctx.fill();
      });
    }

    affVizState.mols.forEach(function(m) {
      const bp = beadPts[m.slot];
      const isBoundImp = m.kind === "imp" && (stIdx === 0 || (stIdx === 1 && af.impCarryToElute > 0.35));
      const isBoundTarg = m.kind === "target" && (stIdx === 0 || (stIdx === 1 && af.targPrematureWash < 0.35) || (stIdx === 2 && af.targEluteEff < 0.35));
      let mx, my;
      if (isBoundImp || isBoundTarg) {
        const ang = m.ligIdx * (Math.PI / 2) + 0.4;
        const wob = Math.sin(emSimState.t * 3 + m.slot) * 0.8;
        mx = bp.x + Math.cos(ang) * (beadR + 10) + wob;
        my = bp.y + Math.sin(ang) * (beadR + 10);
      } else {
        const pt = deflectAroundBeads(colX + m.x * colW, colY + 8 + m.y * (colH - 16), 7);
        mx = pt[0]; my = pt[1];
      }
      ctx.fillStyle = m.kind === "host" ? "#64748b" : (m.kind === "imp" ? "#d97706" : "#16a34a");
      ctx.beginPath(); ctx.arc(mx, my, m.kind === "target" ? 5.6 : 4.2, 0, Math.PI * 2); ctx.fill();
      if (m.kind === "target") {
        // Affinity tag tail projecting into the Y-ligand cup
        ctx.fillStyle = "#facc15";
        ctx.strokeStyle = "#15803d"; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(mx, my, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    });

    // Outlet glass frit line
    ctx.fillStyle = ptState.darkMode ? "rgba(148,163,184,0.28)" : "rgba(100,116,139,0.22)";
    ctx.fillRect(colX, colY + colH - 5, colW, 5);
    ctx.restore();

    ctx.strokeStyle = textColor; ctx.lineWidth = 1.6;
    ctx.strokeRect(colX, colY, colW, colH);

    // Bottom Collector Rack with rounded-bottom glass test tubes
    const rackW = colW - 44;
    const tubeW = Math.min(82, (rackW - 16) / 3);
    const tubeStart = colX + (rackW - (tubeW * 3 + 16)) / 2;
    [
      { lbl: "Flow-Thru", fill: stIdx >= 0 ? "rgba(100,116,139,0.45)" : null, col: "#64748b", x: tubeStart },
      { lbl: "Wash",      fill: stIdx >= 1 ? (af.targPrematureWash > 0.25 ? "rgba(22,163,74,0.45)" : "rgba(217,119,6,0.45)") : null, col: af.targPrematureWash > 0.25 ? "#16a34a" : "#d97706", x: tubeStart + tubeW + 8 },
      { lbl: "Elution",   fill: stIdx === 2 ? (af.purityPct < 88 ? "rgba(217,119,6,0.45)" : "rgba(22,163,74,0.45)") : null, col: af.purityPct < 88 ? "#d97706" : "#16a34a", x: tubeStart + (tubeW + 8) * 2 }
    ].forEach(function(tb, idx) {
      const vialW = Math.min(20, tubeW * 0.45);
      const vialH = 21;
      const vialX = tb.x + (tubeW - vialW) / 2;
      const strokeTube = stIdx === idx ? "#7b1113" : textColor;
      drawGlassTestTube(ctx, vialX, tubeY, vialW, vialH, tb.fill || "rgba(148,163,184,0.10)", strokeTube, tb.fill ? 0.65 : 0.15);
      ctx.fillStyle = stIdx === idx ? (ptState.darkMode ? "#fca5a5" : "#7b1113") : textColor;
      ctx.font = "700 8.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText(tb.lbl, tb.x + tubeW / 2, tubeY + vialH + 10);
    });
    ctx.textAlign = "left";

    drawLegendPill(ctx, colX, colY + colH - 4, colW, [
      { color: "#64748b", label: "Host" },
      { color: "#d97706", label: "Imp." },
      { color: "#16a34a", label: af.sys.tagLbl },
      { color: "#a855f7", label: af.sys.eluentName }
    ], textColor);

    vlabState.clickSolver = function(px, py) {
      pillBoxes.forEach(function(pb) {
        if (px >= pb.x - 2 && px <= pb.x + pb.w + 2 && py >= pb.y - 8 && py <= pb.y + pb.h + 12) {
          vlabState.hoverPt = null;
          if (pb.spec.st < 0) {
            affVizState.autoCycle = !affVizState.autoCycle;
            if (affVizState.autoCycle) {
              vlabState.animPlaying = true;
              syncEmPlayBtn();
              startVLabLoop();
            }
          } else {
            affVizState.autoCycle = false;
            affVizState.stage = pb.spec.st;
          }
          renderActiveVLab();
        }
      });
    };
  }

  function getHexPackedBeads(colX, colW, colY, colH, beadR) {
    const out = [];
    const stepX = beadR * 2.08;
    const stepY = beadR * 1.80;
    const padX = beadR + 6;
    const padY = beadR + 8;
    let row = 0;
    for (let y = colY + padY; y <= colY + colH - padY; y += stepY) {
      const offsetX = (row % 2 === 1) ? (stepX * 0.5) : 0;
      for (let x = colX + padX + offsetX; x <= colX + colW - padX; x += stepX) {
        out.push({ x: x, y: y });
      }
      row++;
    }
    return out;
  }

  function secGaussianRand() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  const secVizState = {
    ready: false,
    elutedVol: 0,
    lastConfigKey: "",
    dots: [],
    tubeBins: []
  };

  function initSecViz(scOpt) {
    const sc = scOpt || (typeof computeSecData === "function" ? computeSecData() : { resKey: "s75", vt: 24, flow: 0.8, unkMw: 35, sigma: 0.65, v0: 8.4, kavOf: function() { return 0.5; }, unkPeak: { kav: 0.5 } });
    secVizState.ready = true;
    secVizState.elutedVol = 0;
    secVizState.lastConfigKey = [sc.resKey, sc.vt, sc.flow.toFixed(2), sc.unkMw].join(":");
    secVizState.tubeBins = Array.from({ length: 6 }, function() {
      return { void: 0, std: 0, unk: 0, small: 0 };
    });
    secVizState.dots = [];

    const speciesMeta = [
      { kind: "void",  kav: 0 },
      { kind: "std",   kav: sc.kavOf(45) },
      { kind: "unk",   kav: sc.unkPeak.kav },
      { kind: "small", kav: 1.0 }
    ];
    const perSpecies = 32;

    speciesMeta.forEach(function(sp, sIdx) {
      const baseVe = sc.v0 + sp.kav * (sc.vt - sc.v0);
      for (let i = 0; i < perSpecies; i++) {
        // Sample Gaussian retention volume offset so band width matches sigma
        const z = Math.max(-2.6, Math.min(2.6, secGaussianRand()));
        const personalVe = Math.max(sc.v0 * 0.85, baseVe + z * sc.sigma);
        secVizState.dots.push({
          kind: sp.kind,
          kav: sp.kav,
          personalVe: personalVe,
          lane: 0.06 + (((i + sIdx * 0.25) / perSpecies) * 0.88 + (secGaussianRand() * 0.018)),
          y: -0.01 - (i % 5) * 0.008,
          phase: (sIdx * 32 + i) * 1.37,
          activeBeadIdx: -1,
          acceptedBead: false,
          binned: false
        });
      }
    });
  }

  function stepSecViz(dt) {
    const sc = computeSecData();
    const cfgKey = [sc.resKey, sc.vt, sc.flow.toFixed(2), sc.unkMw].join(":");
    if (!secVizState.ready || secVizState.lastConfigKey !== cfgKey) {
      initSecViz(sc);
      return;
    }

    const maxV = sc.vt * 1.15;
    // Advance eluted volume in mL/s scaled to visual speed
    const dVol = dt * sc.flow * 2.8;
    secVizState.elutedVol += dVol;

    if (secVizState.elutedVol > maxV) {
      initSecViz(sc);
      return;
    }

    secVizState.dots.forEach(function(d) {
      if (d.binned) return;
      // Normalized column position y = elutedVol / personalVe -> hits outlet (y = 1) at exact personalVe
      d.y = secVizState.elutedVol / d.personalVe;
      const insideFactor = (d.activeBeadIdx >= 0 && d.acceptedBead) ? 1.55 : 1.0;
      d.phase += dt * (2.6 + sc.flow * 2.2) * (0.6 + d.kav * 0.9) * insideFactor;

      if (d.y >= 1.0) {
        d.binned = true;
        const tubeIdx = Math.min(5, Math.max(0, Math.floor((secVizState.elutedVol / maxV) * 6)));
        secVizState.tubeBins[tubeIdx][d.kind] += 1;
      }
    });
  }

  function renderSecViz(ctx, W, H, textColor, gridColor) {
    const sc = computeSecData();
    const cfgKey = [sc.resKey, sc.vt, sc.flow.toFixed(2), sc.unkMw].join(":");
    if (!secVizState.ready || secVizState.lastConfigKey !== cfgKey) initSecViz(sc);
    const oligoStr = sc.oligo === 1 ? "Monomer" : (sc.oligo === 2 ? "Homodimer" : "Homotetramer");
    const now = performance.now();

    if (!vlabState.isRafRender || now - vlabState.lastDomSyncMs > 220 || vlabState.lastDomSyncMs === 0) {
      vlabState.lastDomSyncMs = now;
      const badge = sc.unkPeak.kav <= 0.02
        ? '<span class="lab-status-pill warn">Excluded at V₀ (&gt; ' + sc.resin.maxKda + " kDa)</span>"
        : (sc.unkPeak.kav >= 0.98
          ? '<span class="lab-status-pill warn">Total Permeation Vₜ (&lt; ' + sc.resin.minKda + " kDa)</span>"
          : '<span class="lab-status-pill ok">' + UI_ICONS.check + " Resolved in Linear Range</span>");
      document.getElementById("secReadout").innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
          '<span class="res-metric-label" style="margin:0;">Unknown (' + oligoStr + ")</span>" + badge +
        "</div>" +
        '<div class="res-grid">' +
          '<div class="res-metric"><div class="res-metric-label">Elution V<sub>e</sub></div><div class="res-metric-val">' + sc.unkPeak.ve.toFixed(2) + " mL</div></div>" +
          '<div class="res-metric"><div class="res-metric-label">V₀ / Vₜ</div><div class="res-metric-val">' + sc.v0.toFixed(1) + " / " + sc.vt.toFixed(0) + " mL</div></div>" +
        "</div>";
      setLabDynamicEq(
        "<span><strong>SEC Partition:</strong> K<sub>av</sub> = (V<sub>e</sub> − V₀)/(Vₜ − V₀) • " + sc.resin.name + "</span>" +
        '<span class="mono">K<sub>av</sub> = ' + sc.unkPeak.kav.toFixed(3) + "</span>"
      );
    }

    document.getElementById("labConceptTitle").textContent = "Porous-Bead Sieving: Interstitial Bypass vs. Pore Tortuosity";
    document.getElementById("labConceptText").textContent =
      "Large macromolecules (blue) bypass tightly packed beads through narrow interstitial voids to elute at V₀; smaller solutes partition into porous beads according to Kₐᵥ, broadening via diffusion and eluting later.";

    const isNarrow = W < 440;
    const colX = 18, colW = W - 36, colY = 30;
    const tubeH = 30;
    const uvStripH = 34;
    const tubeY = H - tubeH - 8;
    const uvStripY = tubeY - uvStripH - 6;
    const colH = uvStripY - colY - 6;
    const pillBox = { x: colX + colW - 74, y: 5, w: 74, h: 20 };

    ctx.fillStyle = textColor; ctx.font = "700 10.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText(isNarrow ? (sc.resin.name + " (" + sc.resin.minKda + "–" + sc.resin.maxKda + " kDa)") : (sc.resin.name + " Packed Bed (" + sc.resin.minKda + "–" + sc.resin.maxKda + " kDa)"), colX, 18);

    ctx.fillStyle = ptState.darkMode ? "rgba(30, 41, 59, 0.75)" : "rgba(241, 245, 249, 0.92)";
    ctx.strokeStyle = gridColor; ctx.lineWidth = 1.1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(pillBox.x, pillBox.y, pillBox.w, pillBox.h, 10); else ctx.rect(pillBox.x, pillBox.y, pillBox.w, pillBox.h);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = textColor; ctx.font = "600 8.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
    ctx.fillText("↻ Re-inject", pillBox.x + pillBox.w / 2, pillBox.y + 13.5);
    ctx.textAlign = "left";

    ctx.fillStyle = "rgba(56, 189, 248, 0.05)";
    ctx.fillRect(colX, colY, colW, colH);

    // Dense hexagonal close-packed bead bed (~33% interstitial void space)
    const beadR = Math.max(12, Math.min(18, colH / 7.2));
    const poreScale = sc.resin.poreSz / 5.5;
    const beadPts = getHexPackedBeads(colX, colW, colY, colH, beadR);

    function routeAroundBead(px, py, bp, pad) {
      const dx = px - bp.x, dy = py - bp.y;
      const d = Math.hypot(dx, dy) || 0.1;
      const minD = beadR + pad;
      if (d < minD) {
        return [
          Math.max(colX + 6, Math.min(colX + colW - 6, bp.x + (dx / d) * minD)),
          Math.max(colY + 6, Math.min(colY + colH - 6, bp.y + (dy / d) * minD))
        ];
      }
      return [px, py];
    }

    ctx.save();
    ctx.beginPath(); ctx.rect(colX + 1, colY + 1, colW - 2, colH - 2); ctx.clip();

    // 1. Draw packed porous microspheres
    beadPts.forEach(function(bp) {
      drawIntricatePorousBead(ctx, bp.x, bp.y, beadR, gridColor, poreScale);
    });

    // 2. Draw migrating analyte bands with Kav-weighted pore entry
    secVizState.dots.forEach(function(d) {
      if (d.binned || d.y < 0) return;
      const wiggleAmp = (d.activeBeadIdx >= 0 && d.acceptedBead) ? (beadR * 0.45) : (3.5 + d.kav * 5.0);
      const clampedLane = Math.max(0.04, Math.min(0.96, d.lane));
      let px = Math.max(colX + 6, Math.min(colX + colW - 6, colX + clampedLane * colW + Math.sin(d.phase) * wiggleAmp));
      let py = colY + 6 + d.y * (colH - 12);

      // Find nearest bead to evaluate pore entry vs. interstitial bypass
      let nearestIdx = -1, nearestDist = Infinity;
      for (let b = 0; b < beadPts.length; b++) {
        const dist = Math.hypot(px - beadPts[b].x, py - beadPts[b].y);
        if (dist < nearestDist) { nearestDist = dist; nearestIdx = b; }
      }

      if (nearestIdx >= 0 && nearestDist < beadR + 3.5) {
        if (d.activeBeadIdx !== nearestIdx) {
          d.activeBeadIdx = nearestIdx;
          // Roll once per bead encounter using Kav as pore-partition probability
          d.acceptedBead = d.kav > 0.02 && (Math.random() < d.kav);
        }
        if (!d.acceptedBead) {
          const routed = routeAroundBead(px, py, beadPts[nearestIdx], 3.5);
          px = routed[0]; py = routed[1];
        }
      } else {
        d.activeBeadIdx = -1;
        d.acceptedBead = false;
      }

      let col = "#2563eb", rad = 4.2;
      if (d.kind === "std") { col = "#0891b2"; rad = 3.2; }
      else if (d.kind === "unk") { col = "#d97706"; rad = Math.max(2.8, Math.min(4.4, 2.3 + Math.log10(sc.unkMw) * 0.85)); }
      else if (d.kind === "small") { col = "#dc2626"; rad = 2.3; }

      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
      if (d.kind === "unk") {
        ctx.strokeStyle = ptState.darkMode ? "#0b1120" : "#ffffff";
        ctx.lineWidth = 0.8; ctx.stroke();
      }
    });

    // 3. Translucent bead top-gloss so internal pore solutes appear inside the gel matrix
    beadPts.forEach(function(bp) {
      const innerGrad = ctx.createRadialGradient(bp.x - beadR * 0.35, bp.y - beadR * 0.35, beadR * 0.1, bp.x, bp.y, beadR);
      innerGrad.addColorStop(0, "rgba(255, 255, 255, 0.20)");
      innerGrad.addColorStop(1, ptState.darkMode ? "rgba(30, 41, 59, 0.22)" : "rgba(203, 213, 225, 0.18)");
      ctx.fillStyle = innerGrad;
      ctx.beginPath(); ctx.arc(bp.x, bp.y, beadR - 0.5, 0, Math.PI * 2); ctx.fill();
    });

    ctx.fillStyle = ptState.darkMode ? "rgba(148,163,184,0.28)" : "rgba(100,116,139,0.22)";
    ctx.fillRect(colX, colY + colH - 5, colW, 5);
    ctx.restore();

    ctx.strokeStyle = textColor; ctx.lineWidth = 1.6;
    ctx.strokeRect(colX, colY, colW, colH);

    // Live inline UV280 chromatogram strip synchronized with elutedVol
    const maxV = sc.vt * 1.15;
    const uvX = colX, uvW = colW - 44;
    ctx.strokeStyle = gridColor; ctx.lineWidth = 1.0;
    ctx.strokeRect(uvX, uvStripY, uvW, uvStripH);

    const toUvX = function(v) { return uvX + (v / maxV) * uvW; };
    const toUvY = function(s) { return uvStripY + uvStripH - 3 - (Math.min(1.35, s) / 1.35) * (uvStripH - 7); };

    // V0 and Vt tick markers on inline UV trace
    [[sc.v0, "#2563eb"], [sc.vt, "#dc2626"]].forEach(function(mk) {
      const mx = toUvX(mk[0]);
      ctx.save(); ctx.setLineDash([2, 2]); ctx.strokeStyle = mk[1]; ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.moveTo(mx, uvStripY + 1); ctx.lineTo(mx, uvStripY + uvStripH - 1); ctx.stroke();
      ctx.restore();
    });

    // Faint full-run preview + solid live trace up to secVizState.elutedVol
    sc.peaks.forEach(function(pk) {
      ctx.save();
      ctx.strokeStyle = pk.col;
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let px = 0; px <= uvW; px += 2) {
        const v = (px / uvW) * maxV;
        const y = toUvY(pk.amp * Math.exp(-0.5 * Math.pow((v - pk.ve) / pk.sigma, 2)));
        if (px === 0) ctx.moveTo(uvX + px, y); else ctx.lineTo(uvX + px, y);
      }
      ctx.stroke();

      ctx.globalAlpha = 1.0;
      ctx.lineWidth = pk.isUnk ? 2.1 : 1.7;
      ctx.beginPath();
      let started = false;
      for (let px = 0; px <= uvW; px += 1.5) {
        const v = (px / uvW) * maxV;
        if (v > secVizState.elutedVol) break;
        const y = toUvY(pk.amp * Math.exp(-0.5 * Math.pow((v - pk.ve) / pk.sigma, 2)));
        if (!started) { ctx.moveTo(uvX + px, y); started = true; } else ctx.lineTo(uvX + px, y);
      }
      ctx.stroke();
      ctx.restore();
    });

    ctx.fillStyle = textColor; ctx.font = "700 8.5px 'IBM Plex Sans', sans-serif";
    ctx.fillText("UV₂₈₀ (" + secVizState.elutedVol.toFixed(1) + "/" + sc.vt.toFixed(0) + " mL)", uvX + 5, uvStripY + 10);

    // Bottom fraction collector rack with rounded-bottom glass test tubes
    const rackW = colW - 44;
    const nTubes = 6, gapT = 6;
    const tubeW = Math.min(54, (rackW - (nTubes - 1) * gapT) / nTubes);
    const tubeStart = colX + (rackW - (tubeW * nTubes + gapT * (nTubes - 1))) / 2;
    const speciesColors = { void: "#2563eb", std: "#0891b2", unk: "#d97706", small: "#dc2626" };

    for (let t = 0; t < nTubes; t++) {
      const tx = tubeStart + t * (tubeW + gapT);
      const bin = secVizState.tubeBins[t] || { void: 0, std: 0, unk: 0, small: 0 };
      const totalInTube = bin.void + bin.std + bin.unk + bin.small;
      let dominantCol = null, maxCnt = 0;
      Object.keys(speciesColors).forEach(function(k) {
        if (bin[k] > maxCnt) { maxCnt = bin[k]; dominantCol = speciesColors[k]; }
      });

      const vialW = Math.min(18, tubeW * 0.72);
      const vialH = 20;
      const vialX = tx + (tubeW - vialW) / 2;
      const fillFrac = totalInTube > 0 ? Math.min(0.84, 0.25 + (totalInTube / 32) * 0.59) : 0.10;
      const liqTint = dominantCol ? (dominantCol + "77") : "rgba(148,163,184,0.10)";
      drawGlassTestTube(ctx, vialX, tubeY, vialW, vialH, liqTint, dominantCol || textColor, fillFrac);

      ctx.fillStyle = textColor; ctx.font = "700 8.5px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("F" + (t + 1), tx + tubeW / 2, tubeY + vialH + 10);
    }
    ctx.textAlign = "left";
      
    drawLegendPill(ctx, colX, colY + colH - 4, colW, [
      { color: "#2563eb", label: "Blue Dextran (V₀)" },
      { color: "#0891b2", label: "Ovalbumin (45k)" },
      { color: "#d97706", label: "Unknown (" + sc.unkMw + "k)" },
      { color: "#dc2626", label: "Vit B₁₂ (Vₜ)" }
    ], textColor);

    vlabState.clickSolver = function(px, py) {
      if (px >= pillBox.x - 8 && px <= pillBox.x + pillBox.w + 8 && py >= pillBox.y - 10 && py <= pillBox.y + pillBox.h + 12) {
        vlabState.hoverPt = null;
        initSecViz(sc);
        renderActiveVLab();
      }
    };
  }

  function renderVLabViz(ctx, W, H, textColor, gridColor) {
    if (vlabState.active === "biomolecules") {
      renderBioViz(ctx, W, H, textColor, gridColor);
      return;
    }
    if (vlabState.active === "soil") {
      renderSoilViz(ctx, W, H, textColor, gridColor);
      return;
    }
    if (vlabState.active === "envchem") {
      renderEnvViz(ctx, W, H, textColor, gridColor);
      return;
    }
    if (vlabState.active === "chrom" && vlabState.chromSub === "affinity") {
      renderAffViz(ctx, W, H, textColor, gridColor);
      return;
    }
    if (vlabState.active === "chrom" && vlabState.chromSub === "sec") {
      renderSecViz(ctx, W, H, textColor, gridColor);
      return;
    }
  }
