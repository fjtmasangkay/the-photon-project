"use strict";

  const BASICS_DEFAULT_AVATAR_SVG =
    '<svg viewBox="0 0 80 80" class="basics-avatar-svg" aria-hidden="true">' +
      '<circle cx="40" cy="40" r="40" fill="#e2e8f0"/>' +
      '<circle cx="40" cy="31" r="13" fill="#64748b"/>' +
      '<path d="M16,70 C18,52 62,52 64,70 Z" fill="#64748b"/>' +
    "</svg>";

  function p4Mean(arr) {
    return arr.reduce(function(a, b) { return a + b; }, 0) / arr.length;
  }

  function p4Sd(arr) {
    const m = p4Mean(arr);
    const sse = arr.reduce(function(s, x) { return s + (x - m) * (x - m); }, 0);
    return Math.sqrt(sse / Math.max(1, arr.length - 1));
  }

  function pickSuspect(arr) {
    const m = p4Mean(arr);
    const sorted = arr.slice().sort(function(a, b) { return a - b; });
    const lo = sorted[0], hi = sorted[sorted.length - 1];
    const isHigh = Math.abs(hi - m) >= Math.abs(lo - m);
    const suspect = isHigh ? hi : lo;
    const nearest = isHigh ? sorted[sorted.length - 2] : sorted[1];
    const range = Math.max(1e-9, hi - lo);
    return { suspect: suspect, nearest: nearest, lo: lo, hi: hi, range: range, isHigh: isHigh };
  }

  function makeOutlierDataset(testKind) {
    const n = testKind === "dixon" ? (4 + Math.floor(Math.random() * 3)) : (5 + Math.floor(Math.random() * 3));
    const base = +(20 + Math.random() * 15).toFixed(2);
    const stepSd = 0.08 + Math.random() * 0.06;
    const data = [];
    for (let i = 0; i < n - 1; i++) {
      data.push(+(base + (Math.random() - 0.5) * 2.4 * stepSd).toFixed(2));
    }
    const shouldReject = Math.random() < 0.55;
    const dir = Math.random() < 0.5 ? 1 : -1;
    let extra = shouldReject ? +(base + dir * (0.65 + Math.random() * 0.45)).toFixed(2) : +(base + dir * (0.14 + Math.random() * 0.07)).toFixed(2);
    data.push(extra);

    const sus = pickSuspect(data);
    const m = p4Mean(data), s = p4Sd(data);
    const qExp = Math.abs(sus.suspect - sus.nearest) / sus.range;
    const gExp = Math.abs(sus.suspect - m) / Math.max(1e-9, s);
    const crit = testKind === "dixon" ? DIXON_Q_CRIT_95[n] : (testKind === "grubbs" ? GRUBBS_G_CRIT_95[n] : CHAUVENET_CRIT[n]);
    const expVal = testKind === "dixon" ? qExp : gExp;
    return { data: shuffleArr(data), n: n, suspect: sus.suspect, mean: m, sd: s, expVal: expVal, crit: crit, reject: expVal > crit };
  }

  /* ================= STATS & QC (6 PASSES) ================= */
  function generateStatsTask(forcedPass) {
    basicsState.statsSeq = (basicsState.statsSeq || 0) + 1;
    const pass = typeof forcedPass === "number" ? forcedPass : ((basicsState.statsSeq - 1) % 6);

    if (pass === 0) {
      const base = +(10 + Math.random() * 40).toFixed(2);
      const data = [];
      for (let i = 0; i < 4; i++) data.push(+(base + (Math.random() - 0.5) * 0.6).toFixed(2));
      const m = p4Mean(data), s = p4Sd(data), rsd = (s / Math.abs(m)) * 100;
      return {
        type: "stats_desc", passNum: 1, title: "Pass 1/6: Mean, Sample SD & % RSD",
        data: data, mean: m, sd: s, rsd: rsd,
        hint: "Use sample SD with (N − 1) in the denominator! % RSD = (s / mean) × 100%.",
        why: "Analytical replicates use sample SD (N−1 = 3 here), and % RSD normalizes precision relative to the mean."
      };
    }
    if (pass === 1 || pass === 2 || pass === 3) {
      const kind = pass === 1 ? "dixon" : (pass === 2 ? "grubbs" : "chauvenet");
      const ds = makeOutlierDataset(kind);
      const lbl = kind === "dixon" ? "Pass 2/6: Dixon's Q-Test (95%)" : (kind === "grubbs" ? "Pass 3/6: Grubbs' Test (95%)" : "Pass 4/6: Chauvenet's Criterion");
      const sym = kind === "dixon" ? "Q" : (kind === "grubbs" ? "G" : "d");
      const fHint = kind === "dixon"
        ? "Q = |x_suspect − x_nearest| / (x_max − x_min). Reject if Q_exp > Q_crit."
        : (sym + " = |x_suspect − mean| / s (with N−1). Reject if " + sym + "_exp > " + sym + "_crit.");
      return {
        type: "stats_outlier", testKind: kind, sym: sym, passNum: pass + 1, title: lbl,
        data: ds.data, n: ds.n, suspect: ds.suspect, mean: ds.mean, sd: ds.sd,
        expVal: ds.expVal, crit: ds.crit, reject: ds.reject,
        hint: fHint,
        why: "With N = " + ds.n + ", " + sym + "_exp = " + ds.expVal.toFixed(3) + " vs. crit " + ds.crit.toFixed(3) + " → " + (ds.reject ? "REJECT" : "RETAIN") + " " + ds.suspect.toFixed(2) + "."
      };
    }
    if (pass === 4) {
      const sc = BASICS_ERROR_SCENARIOS[Math.floor(Math.random() * BASICS_ERROR_SCENARIOS.length)];
      return {
        type: "stats_error", passNum: 5, title: "Pass 5/6: Error Classification",
        scenario: sc.text, answer: sc.kind, pattern: sc.pattern,
        hint: "Constant offset in one direction = Systematic; symmetric scatter = Random; isolated blunder = Gross.",
        why: sc.why
      };
    }
    // Pass 6: Relative Bias (%) & Expanded Uncertainty U (k = 2)
    const crm = +(50 + Math.random() * 50).toFixed(1);
    const n = 4 + Math.floor(Math.random() * 3);
    const biasPctTrue = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 3.8);
    const xBar = +(crm * (1 + biasPctTrue / 100)).toFixed(2);
    const sd = +(0.6 + Math.random() * 1.4).toFixed(2);
    const relBias = ((xBar - crm) / crm) * 100;
    const uMean = sd / Math.sqrt(n);
    const uExp = 2 * uMean;
    const overlaps = Math.abs(xBar - crm) <= uExp;
    return {
      type: "stats_bias_u", passNum: 6, title: "Pass 6/6: Relative Bias & Uncertainty",
      crm: crm, xBar: xBar, sd: sd, n: n, relBias: relBias, uMean: uMean, uExp: uExp, overlaps: overlaps,
      hint: "Rel. Bias (%) = ((x̄ − μ) / μ) × 100%. Expanded uncertainty U(k=2) = 2 × s / √N.",
      why: "Relative bias is " + (relBias >= 0 ? "+" : "") + relBias.toFixed(2) + "% and U(k=2) = ±" + uExp.toFixed(2) + " → " + (overlaps ? "overlaps CRM μ (statistically unbiased at 95%)." : "does NOT overlap CRM μ (significant systematic bias!).") + " (Using normal coverage factor k = 2; for small N, Student's t gives a wider interval.)"
    };
  }

  function startNewStatsTask(forcedPass) {
    basicsState.statsTask = generateStatsTask(forcedPass);
    basicsState.statsDecision = "";
    basicsState.statsErrPick = "";
    basicsState.usedHint = false;
    basicsState.graded = false;
    basicsState.lastResult = null;
    resetBasicsInputs();
    const btn = document.getElementById("basicsSubmitBtn");
    if (btn) btn.textContent = "Check Answer";
    renderBasicsLab();
  }

  function buildBullseyeSvg(pattern) {
    const dark = Boolean(ptState.darkMode);
    const bg = dark ? "#0f172a" : "#ffffff";
    const ring = dark ? "#475569" : "#94a3b8";
    const shots = pattern === "high_bias"
      ? [[148, 52], [156, 48], [152, 60], [160, 56], [146, 58]]
      : (pattern === "scattered"
        ? [[88, 66], [126, 72], [116, 118], [92, 108], [134, 96]]
        : [[108, 92], [112, 88], [106, 95], [114, 94], [186, 40]]);
    return '<svg viewBox="0 0 220 175" class="basics-svg" style="max-height:190px;" role="img" aria-label="Accuracy vs precision bullseye">' +
      '<rect x="0" y="0" width="220" height="175" fill="' + bg + '" rx="8"/>' +
      '<circle cx="110" cy="92" r="66" fill="none" stroke="' + ring + '" stroke-width="1.5"/>' +
      '<circle cx="110" cy="92" r="44" fill="none" stroke="' + ring + '" stroke-width="1.5"/>' +
      '<circle cx="110" cy="92" r="22" fill="rgba(22,163,74,0.16)" stroke="#16a34a" stroke-width="1.8"/>' +
      '<circle cx="110" cy="92" r="3" fill="#16a34a"/>' +
      shots.map(function(s) { return '<circle cx="' + s[0] + '" cy="' + s[1] + '" r="4.8" fill="#dc2626" stroke="#ffffff" stroke-width="1.2"/>'; }).join("") +
    "</svg>";
  }

  function buildBiasBarSvg(task) {
    const dark = Boolean(ptState.darkMode);
    const bg = dark ? "#0f172a" : "#ffffff", fg = dark ? "#e2e8f0" : "#1e293b";
    const lo = Math.min(task.crm, task.xBar - task.uExp) - task.uExp * 0.6;
    const hi = Math.max(task.crm, task.xBar + task.uExp) + task.uExp * 0.6;
    const toX = function(v) { return 40 + ((v - lo) / Math.max(1e-6, hi - lo)) * 340; };
    const cx = toX(task.crm), mx = toX(task.xBar), lx = toX(task.xBar - task.uExp), rx = toX(task.xBar + task.uExp);
    const col = task.overlaps ? "#16a34a" : "#dc2626";
    return '<svg viewBox="0 0 420 130" class="basics-svg" style="max-height:150px;" role="img" aria-label="CRM value vs measured mean and uncertainty bar">' +
      '<rect x="0" y="0" width="420" height="130" fill="' + bg + '" rx="8"/>' +
      '<line x1="40" y1="86" x2="380" y2="86" stroke="#64748b" stroke-width="1.4"/>' +
      '<line x1="' + cx.toFixed(1) + '" y1="22" x2="' + cx.toFixed(1) + '" y2="86" stroke="#2563eb" stroke-width="2" stroke-dasharray="4,3"/>' +
      '<text x="' + cx.toFixed(1) + '" y="16" text-anchor="middle" font-size="10" font-weight="800" fill="#2563eb">CRM μ = ' + task.crm.toFixed(1) + "</text>" +
      '<line x1="' + lx.toFixed(1) + '" y1="56" x2="' + rx.toFixed(1) + '" y2="56" stroke="' + col + '" stroke-width="3"/>' +
      '<line x1="' + lx.toFixed(1) + '" y1="48" x2="' + lx.toFixed(1) + '" y2="64" stroke="' + col + '" stroke-width="2.2"/>' +
      '<line x1="' + rx.toFixed(1) + '" y1="48" x2="' + rx.toFixed(1) + '" y2="64" stroke="' + col + '" stroke-width="2.2"/>' +
      '<circle cx="' + mx.toFixed(1) + '" cy="56" r="5.5" fill="' + col + '"/>' +
      '<text x="' + mx.toFixed(1) + '" y="106" text-anchor="middle" font-size="10" font-weight="700" font-family="JetBrains Mono, monospace" fill="' + fg + '">x̄ = ' + task.xBar.toFixed(2) + " (s=" + task.sd.toFixed(2) + ", N=" + task.n + ")</text>" +
    "</svg>";
  }

  function buildStatsStageHtml(t) {
    if (t.type === "stats_desc") {
      return '<div class="basics-data-card">' +
        '<div class="basics-sub-label">Replicate Dataset (N = ' + t.data.length + ")</div>" +
        '<div class="basics-data-pills">' + t.data.map(function(x) { return '<span class="mono basics-data-chip">' + x.toFixed(2) + "</span>"; }).join("") + "</div>" +
        '<details class="basics-peek-box"><summary>Peek Formulas</summary><div class="mono" style="font-size:0.72rem;margin-top:6px;">x̄ = Σxᵢ/N &nbsp;•&nbsp; s = √[Σ(xᵢ−x̄)²/(N−1)] &nbsp;•&nbsp; %RSD = (s/x̄)×100%</div></details>' +
      "</div>";
    }
    if (t.type === "stats_outlier") {
      const tbl = t.testKind === "dixon" ? DIXON_Q_CRIT_95 : (t.testKind === "grubbs" ? GRUBBS_G_CRIT_95 : CHAUVENET_CRIT);
      const tTitle = t.testKind === "dixon" ? "Dixon Q_crit (95%)" : (t.testKind === "grubbs" ? "Grubbs G_crit (95%)" : "Chauvenet d_max");
      const rows = Object.keys(tbl).map(function(k) { return "<tr><td>" + k + "</td><td>" + tbl[k].toFixed(t.testKind === "chauvenet" ? 2 : 3) + "</td></tr>"; }).join("");
      return '<div class="basics-data-card">' +
        '<div class="basics-sub-label">Replicates (N = ' + t.n + ") — Suspect: <strong>" + t.suspect.toFixed(2) + "</strong></div>" +
        '<div class="basics-data-pills">' + t.data.map(function(x) { return '<span class="mono basics-data-chip' + (x === t.suspect ? " suspect" : "") + '">' + x.toFixed(2) + "</span>"; }).join("") + "</div>" +
        '<div class="mono" style="font-size:0.72rem;color:var(--text-secondary);margin-top:6px;">x̄ = ' + t.mean.toFixed(3) + " • s = " + t.sd.toFixed(3) + "</div>" +
        '<details class="basics-peek-box"><summary>Peek ' + tTitle + ' Table</summary><table class="stoich-table" style="margin-top:6px;font-size:0.72rem;"><thead><tr><th>N</th><th>Crit.</th></tr></thead><tbody>' + rows + "</tbody></table></details>" +
      "</div>";
    }
    if (t.type === "stats_error") {
      return '<div class="basics-data-card"><div class="basics-sub-label">Lab Scenario</div><p style="font-size:0.84rem;line-height:1.48;margin-bottom:10px;">' + escapeHtml(t.scenario) + "</p>" + buildBullseyeSvg(t.pattern) + "</div>";
    }
    return '<div class="basics-data-card">' +
      '<div class="basics-sub-label">CRM Verification (N = ' + t.n + ")</div>" +
      '<div class="mono" style="font-size:0.82rem;font-weight:700;margin-bottom:8px;">CRM μ = ' + t.crm.toFixed(1) + " mg/L &nbsp;•&nbsp; x̄ = " + t.xBar.toFixed(2) + " mg/L &nbsp;•&nbsp; s = " + t.sd.toFixed(2) + " mg/L</div>" +
      buildBiasBarSvg(t) +
       '<details class="basics-peek-box"><summary>Peek Formulas</summary><div class="mono" style="font-size:0.72rem;margin-top:6px;">Rel. Bias (%) = ((x̄ − μ)/μ)×100% &nbsp;•&nbsp; U(k=2) = 2·s / √N</div><div style="font-size:0.7rem;color:var(--text-muted);margin-top:3px;">Using normal coverage factor k = 2; for small N, Student\'s t gives a wider interval.</div></details>' +
    "</div>";
  }

  /* ================= LAB NOTEBOOK RED-PEN EDITOR ================= */
  function startNewNotebookTask() {
    basicsState.nbSeq = (basicsState.nbSeq || 0) + 1;
    basicsState.nbTask = BASICS_NOTEBOOK_TEMPLATES[(basicsState.nbSeq - 1) % BASICS_NOTEBOOK_TEMPLATES.length];
    basicsState.nbFlagged = [];
    basicsState.usedHint = false;
    basicsState.graded = false;
    basicsState.lastResult = null;
    resetBasicsInputs();
    const btn = document.getElementById("basicsSubmitBtn");
    if (btn) btn.textContent = "Check Answer";
    renderBasicsLab();
  }

  function buildNotebookHtml(t) {
    const flagged = new Set(basicsState.nbFlagged);
    return '<div class="basics-nb-sheet">' +
      '<div class="basics-nb-head"><strong>' + escapeHtml(t.title) + '</strong><span class="mono" style="font-size:0.68rem;">' + basicsState.nbFlagged.length + " selected</span></div>" +
      t.lines.map(function(ln) {
        const isF = flagged.has(ln.id);
        const gradeCls = basicsState.graded ? (ln.bad ? " nb-bad-revealed" : (isF ? " nb-false" : "")) : "";
        return '<button type="button" class="basics-nb-line' + (isF ? " flagged" : "") + gradeCls + '" data-nb-line="' + ln.id + '">' +
          '<span class="basics-nb-mark">' + (isF ? "✕" : "•") + "</span>" +
          "<span>" + escapeHtml(ln.text) + (basicsState.graded && ln.bad ? ('<br><small style="color:#dc2626;font-weight:700;">' + escapeHtml(ln.reason) + "</small>") : "") + "</span>" +
        "</button>";
      }).join("") +
    "</div>";
  }

  /* ================= PRACTICAL EXAM (NAME, PHOTO, 8 MIXED TASKS, CERTIFICATE) ================= */
  function startPracticalExam() {
    basicsState.examActive = true;
    basicsState.examDone = false;
    basicsState.examIdx = 0;
    basicsState.examScores = [];
    const safetyExamPool = [
      { type: "waste_sort", title: "Waste Carboy Sorting", items: shuffleArr(BASICS_WASTE_ITEMS).slice(0, 6), hint: "", why: "Segregate chlorinated solvents, heavy metals, acids, bases, and sharps." },
      { type: "hazard_hunt", title: "Spot-the-Hazard Bench", hazards: shuffleArr(BASICS_HAZARDS).slice(0, 4), hint: "", why: "Identify unsafe conditions, open flammables, and unchained cylinders before starting." },
      (function() {
        const seq = BASICS_SAFETY_SEQS[Math.floor(Math.random() * BASICS_SAFETY_SEQS.length)];
        return { type: "sequence", title: seq.title, seq: seq, shuffled: shuffleArr(seq.steps), hint: "", why: seq.why };
      })()
    ];
    const equipExamPool = [
      { type: "cuvette", title: "UV-Vis Cuvette Prep & Blanking", hint: "", why: "Clear walls face the beam, fingerprints wiped, and blank zeroed." },
      (function() {
        const targets = [0.2500, 0.3500, 0.5000, 0.7500];
        return { type: "balance", title: "Analytical Balance (0.0001 g)", target: targets[Math.floor(Math.random() * targets.length)], hint: "", why: "Tare the boat, close draft-shield doors until stable, and record 4 decimal places." };
      })(),
      (function() {
        const pick = BASICS_PIPETTE_TARGETS[Math.floor(Math.random() * BASICS_PIPETTE_TARGETS.length)];
        return { type: "pipette", title: "Micropipette (" + pick.vol + " µL)", targetVol: pick.vol, bestPip: pick.best, shuffled: shuffleArr(BASICS_PIPETTE_SEQ.concat([{ id: "stop2_pre", text: "Press to the 2nd stop before immersing tip", trap: true }])), hint: "", why: "Select the smallest accurate pipette range and press only to the 1st stop before aspirating." };
      })(),
      { type: "ph_cal", title: "pH Meter Calibration", shuffled: shuffleArr(BASICS_PH_CAL_STEPS.concat([{ id: "wipe_dry", text: "Rub glass bulb dry vigorously with paper towel", trap: true }])), hint: "", why: "Rinse, blot gently without wiping, calibrate offset at pH 7.00, then calibrate slope." }
    ];
    const statPasses = shuffleArr([0, 1, 2, 3, 4, 5]).slice(0, 3);
    basicsState.examQueue = [
      { sub: "glassware", task: generateGlasswareTask() },
      { sub: "safety",    task: safetyExamPool[Math.floor(Math.random() * safetyExamPool.length)] },
      { sub: "sds",       task: BASICS_SDS_TASKS[Math.floor(Math.random() * BASICS_SDS_TASKS.length)] },
      { sub: "equipment", task: equipExamPool[Math.floor(Math.random() * equipExamPool.length)] },
      { sub: "stats",     task: generateStatsTask(statPasses[0]) },
      { sub: "stats",     task: generateStatsTask(statPasses[1]) },
      { sub: "stats",     task: generateStatsTask(statPasses[2]) },
      { sub: "notebook",  task: BASICS_NOTEBOOK_TEMPLATES[Math.floor(Math.random() * BASICS_NOTEBOOK_TEMPLATES.length)] }
    ];
    loadExamItem(0);
  }

  function loadExamItem(idx) {
    const item = basicsState.examQueue[idx];
    if (!item) { finishPracticalExam(); return; }
    resetBasicsInputs();
    basicsState.examIdx = idx;
    basicsState.usedHint = false;
    basicsState.graded = false;
    basicsState.lastResult = null;
    const btn = document.getElementById("basicsSubmitBtn");
    if (btn) btn.textContent = "Submit Answer";
    const skipBtn = document.getElementById("basicsNextBtn");
    if (skipBtn) skipBtn.style.display = "none";

    if (item.sub === "glassware") {
      basicsState.currentTask = item.task;
      basicsState.eyeOffset = randomEyeOffset();
      basicsState.fillVal = 24;
    } else if (item.sub === "safety") {
      basicsState.safetyTask = item.task;
      basicsState.safetyFoundIds = [];
      basicsState.wasteSelectedId = null;
      basicsState.wastePlaced = {};
      basicsState.wasteWrongIds = [];
      basicsState.seqOrder = [];
      basicsState.seqSplashMsg = "";
    } else if (item.sub === "sds") {
      basicsState.sdsTask = item.task;
      basicsState.sdsOpenSecs = {};
      basicsState.sdsSelectedPics = [];
    } else if (item.sub === "equipment") {
      basicsState.equipTask = item.task;
      basicsState.cuvClearFacing = false;
      basicsState.cuvWiped = false;
      basicsState.cuvZeroed = false;
      basicsState.balHasBoat = false;
      basicsState.balBoatMass = +(1.1500 + Math.random() * 0.3500).toFixed(4);
      basicsState.balTared = false;
      basicsState.balTareOffset = 0;
      basicsState.balSampleMass = 0;
      basicsState.balDoorClosed = false;
      basicsState.pipSelected = item.task.bestPip === "p20" ? "p200" : "p20";
      basicsState.pipDialVal = BASICS_PIPETTES[basicsState.pipSelected].min;
      basicsState.pipOrder = [];
      basicsState.pipWarnMsg = "";
      basicsState.phOrder = [];
      basicsState.phWarnMsg = "";
    } else if (item.sub === "stats") {
      basicsState.statsTask = item.task;
      basicsState.statsDecision = "";
      basicsState.statsErrPick = "";
    } else if (item.sub === "notebook") {
      basicsState.nbTask = item.task;
      basicsState.nbFlagged = [];
    }
    renderBasicsLab();
  }

  function finishPracticalExam() {
    basicsState.examDone = true;
    const right = basicsState.examScores.filter(Boolean).length;
    const pct = Math.round((right / basicsState.examQueue.length) * 100);
    showPhotonToast(pct >= 85 ? ("Bench Clearance Passed (" + pct + "%)! ✓") : ("Exam Complete: " + pct + "% — Review & retry"), pct < 85);
    renderBasicsLab();
  }

  function exportBasicsCertificatePng() {
    const canvas = document.createElement("canvas");
    canvas.width = 900; canvas.height = 520;
    const ctx = canvas.getContext("2d");
    const name = (basicsState.examName || "Lab Candidate").trim() || "Lab Candidate";
    const right = basicsState.examScores.filter(Boolean).length;
    const total = Math.max(1, basicsState.examQueue.length);
    const pct = Math.round((right / total) * 100);
    const passed = pct >= 85;
    const dateStr = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 900, 520);
    const grad = ctx.createLinearGradient(0, 0, 900, 0);
    grad.addColorStop(0, "#4a090b"); grad.addColorStop(0.5, "#7b1113"); grad.addColorStop(1, "#164e24");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 900, 128);
    ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 4; ctx.strokeRect(18, 18, 864, 484);

    ctx.fillStyle = "#ffffff"; ctx.font = "800 30px Inter, sans-serif";
    ctx.fillText("BENZENE — LAB BASICS CLEARANCE", 44, 68);
    ctx.font = "600 16px Inter, sans-serif"; ctx.fillStyle = "rgba(255,255,255,0.86)";
    ctx.fillText("Interactive Chemistry Workbench • Practical Assessment Record", 44, 98);

    function drawBodyAndSave() {
      ctx.fillStyle = "#64748b"; ctx.font = "700 14px Inter, sans-serif";
      ctx.fillText("AWARDED TO", 220, 196);
      ctx.fillStyle = "#0f172a"; ctx.font = "800 36px Inter, sans-serif";
      ctx.fillText(name, 220, 240);
      ctx.fillStyle = "#475569"; ctx.font = "600 16px Inter, sans-serif";
      ctx.fillText("Date: " + dateStr, 220, 274);

      ctx.fillStyle = passed ? "#dcfce7" : "#fef3c7";
      ctx.strokeStyle = passed ? "#16a34a" : "#d97706";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(220, 304, 290, 56, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = passed ? "#15803d" : "#b45309";
      ctx.font = "800 22px JetBrains Mono, monospace";
      ctx.fillText(right + "/" + total + " (" + pct + "%) — " + (passed ? "CLEARED" : "REVIEW"), 240, 340);

      ctx.fillStyle = "#64748b"; ctx.font = "500 13px Inter, sans-serif";
      ctx.fillText("Modules: Glassware • Safety & Waste • SDS • Balance & Pipette • Stats & QC • Lab Notebook", 44, 464);

      const a = document.createElement("a");
      a.download = "benzene-basics-clearance.png";
      a.href = canvas.toDataURL("image/png");
      a.click();
    }

    const cx = 122, cy = 264, r = 68;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
    if (basicsState.examPhoto) {
      const img = new Image();
      img.onload = function() {
        ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
        ctx.strokeStyle = passed ? "#16a34a" : "#7b1113"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        drawBodyAndSave();
      };
      img.onerror = function() {
        ctx.fillStyle = "#e2e8f0"; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        ctx.fillStyle = "#64748b"; ctx.beginPath(); ctx.arc(cx, cy - 16, 22, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy + 54, 40, 0, Math.PI * 2); ctx.fill();
        ctx.restore(); drawBodyAndSave();
      };
      img.src = basicsState.examPhoto;
    } else {
      ctx.fillStyle = "#e2e8f0"; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = "#64748b"; ctx.beginPath(); ctx.arc(cx, cy - 16, 22, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy + 54, 40, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = passed ? "#16a34a" : "#7b1113"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      drawBodyAndSave();
    }
  }

  function renderP4Sub(sub, stage, promptEl, conceptT, conceptB) {
    if (sub === "stats") {
      if (!basicsState.statsTask) { startNewStatsTask(); return; }
      const t = basicsState.statsTask;
      if (promptEl) promptEl.innerHTML = "<strong>" + escapeHtml(t.title) + "</strong>";
      ["bStatDescBox", "bStatOutBox", "bStatErrBox", "bStatBiasBox"].forEach(function(id) {
        const el = document.getElementById(id); if (el) el.style.display = "none";
      });
      if (t.type === "stats_desc") document.getElementById("bStatDescBox").style.display = "block";
      else if (t.type === "stats_outlier") {
        document.getElementById("bStatOutBox").style.display = "block";
        document.getElementById("bStatExpLabel").textContent = t.sym + "_exp value";
        document.querySelectorAll("[data-stat-dec]").forEach(function(b) { b.classList.toggle("active", b.dataset.statDec === basicsState.statsDecision); });
      } else if (t.type === "stats_error") {
        document.getElementById("bStatErrBox").style.display = "block";
        document.querySelectorAll("[data-stat-err]").forEach(function(b) { b.classList.toggle("active", b.dataset.statErr === basicsState.statsErrPick); });
      } else {
        document.getElementById("bStatBiasBox").style.display = "block";
      }
      stage.innerHTML = buildStatsStageHtml(t);
      if (conceptT) conceptT.textContent = t.title;
      if (conceptB) conceptB.innerHTML = t.why;
      return;
    }
    if (sub === "notebook") {
      if (!basicsState.nbTask) { startNewNotebookTask(); return; }
      const t = basicsState.nbTask;
      if (promptEl) promptEl.innerHTML = t.prompt;
      const lbl = document.getElementById("basicsNbReportLabel");
      if (lbl) lbl.textContent = t.reportLabel;
      stage.innerHTML = buildNotebookHtml(t);
      stage.querySelectorAll("[data-nb-line]").forEach(function(btn) {
        btn.addEventListener("click", function() {
          if (basicsState.graded) return;
          const id = btn.dataset.nbLine;
          const pos = basicsState.nbFlagged.indexOf(id);
          if (pos >= 0) basicsState.nbFlagged.splice(pos, 1); else basicsState.nbFlagged.push(id);
          renderBasicsLab();
        });
      });
      if (conceptT) conceptT.textContent = "GLP Lab Documentation & Uncertainty Reporting";
      if (conceptB) conceptB.innerHTML = t.why;
    }
  }

  function renderExamStage(stage, promptEl, conceptT, conceptB) {
    const nameVal = basicsState.examName || "";
    const avHtml = basicsState.examPhoto
      ? '<img src="' + basicsState.examPhoto + '" alt="Candidate avatar" class="basics-avatar-img">'
      : BASICS_DEFAULT_AVATAR_SVG;

    if (!basicsState.examActive) {
      if (promptEl) promptEl.innerHTML = "<strong>Practical Exam (8 Mixed Tasks):</strong> Enter your name and optionally upload a photo to generate a Bench Clearance Certificate at the end. No hints!";
      stage.innerHTML =
        '<div class="basics-exam-setup">' +
          '<div class="basics-avatar-wrap">' + avHtml + "</div>" +
          '<div style="font-size:1.02rem;font-weight:800;">Lab Basics Practical Exam</div>' +
          '<div style="font-size:0.78rem;color:var(--text-secondary);">8 randomized interactive tasks across all 6 Basics modules • Pass threshold: <strong>85%</strong></div>' +
          '<div style="width:100%;max-width:300px;"><input type="text" id="basicsExamNameIn" class="input-box" placeholder="Enter your full name" value="' + escapeHtml(nameVal) + '"></div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;">' +
            '<input type="file" id="basicsExamPhotoIn" accept="image/*" style="display:none;">' +
            '<button type="button" class="secondary-btn" id="basicsExamPhotoBtn">Choose Photo</button>' +
            (basicsState.examPhoto ? '<button type="button" class="btn-small" id="basicsExamPhotoClearBtn">Use Default Avatar</button>' : "") +
            '<button type="button" class="primary-btn" id="basicsExamStartBtn">Start Exam →</button>' +
          "</div>" +
        "</div>";
      onEl("basicsExamNameIn", "input", function(e) { basicsState.examName = e.target.value; });
      onEl("basicsExamPhotoBtn", "click", function() { document.getElementById("basicsExamPhotoIn")?.click(); });
      onEl("basicsExamPhotoIn", "change", function(e) {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = function() { basicsState.examPhoto = String(rd.result || ""); renderBasicsLab(); };
        rd.readAsDataURL(f);
      });
      onEl("basicsExamPhotoClearBtn", "click", function() { basicsState.examPhoto = ""; renderBasicsLab(); });
      onEl("basicsExamStartBtn", "click", startPracticalExam);
      if (conceptT) conceptT.textContent = "Bench Clearance Practical Exam";
      if (conceptB) conceptB.textContent = "Your photo and name stay 100% local in your browser and are used solely to render your downloadable PNG clearance card.";
      return;
    }

    if (basicsState.examDone) {
      const right = basicsState.examScores.filter(Boolean).length;
      const pct = Math.round((right / basicsState.examQueue.length) * 100);
      const passed = pct >= 85;
      stage.innerHTML =
        '<div class="basics-cert-card">' +
          '<div class="basics-avatar-wrap">' + avHtml + "</div>" +
          '<div style="font-size:1.15rem;font-weight:800;">' + escapeHtml(nameVal || "Lab Candidate") + "</div>" +
          '<span class="lab-status-pill ' + (passed ? "ok" : "warn") + '"><span>' + right + "/" + basicsState.examQueue.length + " (" + pct + "%) — " + (passed ? "CLEARED ✓" : "NEEDS REVIEW") + "</span></span>" +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">' +
            '<button type="button" class="primary-btn" id="basicsCertDlBtn">Download Certificate PNG</button>' +
            '<button type="button" class="secondary-btn" id="basicsExamRetryBtn">Retake Exam</button>' +
          "</div>" +
        "</div>";
      onEl("basicsCertDlBtn", "click", exportBasicsCertificatePng);
      onEl("basicsExamRetryBtn", "click", function() { basicsState.examActive = false; basicsState.examDone = false; renderBasicsLab(); });
      if (promptEl) promptEl.innerHTML = passed ? "<strong>Congratulations!</strong> You cleared the Lab Basics Practical Exam." : "<strong>Good effort!</strong> Review any missed modules and retake for ≥ 85%.";
    }
  }

  function gradeP4Sub(sub) {
    if (sub === "stats") {
      const t = basicsState.statsTask;
      if (!t) return;
      if (t.type === "stats_desc") {
        const m = parseCleanNumber(document.getElementById("bStatMean")?.value, false);
        const s = parseCleanNumber(document.getElementById("bStatSd")?.value, false);
        const r = parseCleanNumber(document.getElementById("bStatRsd")?.value, false);
        if (![m, s, r].every(Number.isFinite)) {
          showPhotonToast("Enter valid numbers for Mean, SD, and % RSD", true);
          return;
        }
        const ok = Math.abs(m - t.mean) <= 0.03 &&
          Math.abs(s - t.sd) <= Math.max(0.02, t.sd * 0.06) &&
          Math.abs(r - t.rsd) <= Math.max(0.08, t.rsd * 0.06);
        awardBasicsAttempt("stats", ok, ok ? "Exact Stats ✓" : "Check Math", ok ? "ok" : "warn", "x̄ = <strong>" + t.mean.toFixed(3) + "</strong>, s = <strong>" + t.sd.toFixed(3) + "</strong>, %RSD = <strong>" + t.rsd.toFixed(2) + "%</strong>.", !ok);
      } else if (t.type === "stats_outlier") {
        const eVal = parseCleanNumber(document.getElementById("bStatExp")?.value, false);
        if (!Number.isFinite(eVal) || !basicsState.statsDecision) {
          showPhotonToast("Enter a valid number for " + t.sym + "_exp and pick Retain or Reject", true);
          return;
        }
        const decOk = (basicsState.statsDecision === "reject") === t.reject;
        const valOk = Math.abs(eVal - t.expVal) <= 0.03;
        awardBasicsAttempt("stats", decOk && valOk, (decOk && valOk) ? "Correct Call ✓" : "Re-check Test", (decOk && valOk) ? "ok" : "warn", t.why, !(decOk && valOk));
      } else if (t.type === "stats_error") {
        if (!basicsState.statsErrPick) {
          showPhotonToast("Pick Gross, Systematic, or Random", true);
          return;
        }
        const ok = basicsState.statsErrPick === t.answer;
        awardBasicsAttempt("stats", ok, ok ? "Correct Type ✓" : "Try Again", ok ? "ok" : "bad", t.why, !ok);
      } else {
        const b = parseCleanNumber(document.getElementById("bStatBias")?.value, false);
        const u = parseCleanNumber(document.getElementById("bStatU")?.value, true);
        if (!Number.isFinite(b) || !Number.isFinite(u) || u < 0) {
          showPhotonToast("Enter valid numbers for Relative Bias (%) and positive U(k=2)", true);
          return;
        }
        const ok = Math.abs(b - t.relBias) <= 0.15 && Math.abs(u - t.uExp) <= Math.max(0.04, t.uExp * 0.06);
        awardBasicsAttempt("stats", ok, ok ? "Exact Bias & U ✓" : "Re-check Bias / U", ok ? "ok" : "warn", t.why, !ok);
      }
      return;
    }
    if (sub === "notebook") {
      const t = basicsState.nbTask;
      if (!t) return;
      const rawRep = (document.getElementById("basicsNbReportInput")?.value || "").trim();
      
      function normNbNum(s) {
        return s.replace(/^0+(?=\d)/, "").replace(/^\./, "0.");
      }
      function stripTrailingZeros(s) {
        return s.replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
      }
      const normBase = rawRep
        .replace(/\s+/g, "")
        .replace(/(?:M|%)$/i, "")
        .replace(/(\d)(?:\+\/-|[–—-])(\d|\.)/g, "$1±$2");
      const normParts = normBase.split("±");
      const normRep = normParts.length === 2
        ? (normNbNum(normParts[0]) + "±" + normNbNum(normParts[1]))
        : normBase;
      const usedBarePlus = !normRep.includes("±") && /\d\s*\+\s*(?:\d|\.)/.test(rawRep);

      const badSet = new Set(t.lines.filter(function(l) { return l.bad; }).map(function(l) { return l.id; }));
      const pickedSet = new Set(basicsState.nbFlagged);
      const caughtCount = t.lines.filter(function(l) { return l.bad && pickedSet.has(l.id); }).length;
      const falsePosCount = basicsState.nbFlagged.filter(function(id) { return !badSet.has(id); }).length;
      const totalBad = badSet.size;
      const flagsOk = caughtCount === totalBad && falsePosCount === 0;

      const exactTarget = t.targetReport.replace(/\s+/g, "");
      const repOk = normRep === exactTarget;
      const targetParts = exactTarget.split("±");
      const sigFigOnlyOff = !repOk && normParts.length === 2 && targetParts.length === 2 &&
        stripTrailingZeros(normNbNum(normParts[0])) === stripTrailingZeros(targetParts[0]) &&
        stripTrailingZeros(normNbNum(normParts[1])) === stripTrailingZeros(targetParts[1]);

      if (flagsOk && repOk) {
        const inp = document.getElementById("basicsNbReportInput");
        if (inp) inp.disabled = true;
        awardBasicsAttempt("notebook", true, "Notebook Cleared ✓", "ok", t.why, false);
      } else {
        let flagMsg = "";
        if (!flagsOk) {
          const parts = ["Found " + caughtCount + "/" + totalBad + " flawed lines"];
          if (falsePosCount > 0) parts.push(falsePosCount + " valid line" + (falsePosCount === 1 ? "" : "s") + " flagged by mistake");
          flagMsg = parts.join(" • ") + ". ";
        }
        const fmtMsg = usedBarePlus
          ? "Use <strong>±</strong> (click the <strong>±</strong> button or type <code>+/-</code>) instead of <code>+</code>."
          : (sigFigOnlyOff
            ? ("Right value, extra trailing zero(s)! Match exact sig figs: <strong>" + escapeHtml(t.targetReport) + "</strong>.")
            : ("Format target with uncertainty: <strong>" + escapeHtml(t.targetReport) + "</strong>."));
        awardBasicsAttempt("notebook", false, "Check Flags / Format", "warn", flagMsg + (repOk ? "" : fmtMsg), true);
      }
    }
  }

  function setupBasicsP4() {
    document.querySelectorAll("[data-stat-dec]").forEach(function(btn) {
      btn.addEventListener("click", function() { basicsState.statsDecision = btn.dataset.statDec; renderBasicsLab(); });
    });
    document.querySelectorAll("[data-stat-err]").forEach(function(btn) {
      btn.addEventListener("click", function() { basicsState.statsErrPick = btn.dataset.statErr; renderBasicsLab(); });
    });
    onEl("basicsNbPmBtn", "click", function() {
      const inp = document.getElementById("basicsNbReportInput");
      if (!inp || inp.disabled) return;
      const start = typeof inp.selectionStart === "number" ? inp.selectionStart : inp.value.length;
      const end = typeof inp.selectionEnd === "number" ? inp.selectionEnd : inp.value.length;
      const before = inp.value.slice(0, start);
      const after = inp.value.slice(end);
      const padL = before.length && !/\s$/.test(before) ? " " : "";
      const padR = after.length && !/^\s/.test(after) ? " " : (after.length ? "" : " ");
      const insert = padL + "±" + padR;
      inp.value = before + insert + after;
      const pos = start + insert.length;
      inp.focus();
      if (inp.setSelectionRange) inp.setSelectionRange(pos, pos);
    });
    onEl("basicsNbReportInput", "keydown", function(e) {
      if (e.key === "Enter") { e.preventDefault(); handleBasicsSubmit(); }
    });
  }
