// assess.js - Static Postural Screening & Deformity Detection for AI PhysioTrack
(function () {
  var wrap = document.querySelector(".wrap");
  var cam = document.getElementById("cam");
  var startBtn = document.getElementById("startBtn");
  if (!wrap || !cam) return;

  // Inject minimal styling matching your existing CSS variables
  var style = document.createElement("style");
  style.textContent =
    ".pt-assess-card{margin-top:16px}" +
    ".pt-assess-bar{height:10px;border-radius:6px;background:var(--navy);border:1px solid var(--line);margin:10px 0;overflow:hidden}" +
    ".pt-assess-fill{height:100%;width:0%;background:var(--teal);transition:width .2s}" +
    ".pt-finding{padding:10px;border-radius:8px;background:var(--navy);border:1px solid var(--line);margin-top:8px}" +
    ".pt-finding.flag{border-color:var(--amber)}" +
    ".pt-finding.severe{border-color:var(--red)}" +
    ".pt-badge{display:inline-block;padding:2px 8px;border-radius:99px;font-size:.75rem;font-weight:700;margin-left:6px}" +
    ".pt-badge.ok{background:rgba(45,212,191,.18);color:var(--teal)}" +
    ".pt-badge.warn{background:rgba(251,191,36,.18);color:var(--amber)}" +
    ".pt-badge.bad{background:rgba(248,113,113,.18);color:var(--red)}" +
    ".pt-disclaimer{margin-top:12px;font-size:.8rem;color:var(--muted);line-height:1.4}";
  document.head.appendChild(style);

  // Build Assessment UI Card
  var card = document.createElement("div");
  card.className = "card pt-assess-card";
  card.innerHTML =
    '<h2>Postural Deformity Screening</h2>' +
    '<p class="small">Stand naturally 2–3 metres from the camera with full body visible.</p>' +
    '<div class="pick" style="margin-top:8px">' +
      '<div><label for="ptAssessView">Assessment View</label>' +
        '<select id="ptAssessView">' +
          '<option value="front">Anterior (Front View)</option>' +
          '<option value="side">Lateral (Side View)</option>' +
        '</select>' +
      '</div>' +
      '<div><label for="ptAssessSide">Side (for Lateral View)</label>' +
        '<select id="ptAssessSide">' +
          '<option value="auto">Auto-detect</option>' +
          '<option value="1">Right side</option>' +
          '<option value="0">Left side</option>' +
        '</select>' +
      '</div>' +
    '</div>' +
    '<div class="btns" style="margin-top:10px">' +
      '<button id="ptAssessStartBtn" class="main full">Run 5-Second Posture Scan</button>' +
    '</div>' +
    '<div id="ptAssessProgWrap" class="hide">' +
      '<div class="pt-assess-bar"><div id="ptAssessFill" class="pt-assess-fill"></div></div>' +
      '<div id="ptAssessPrompt" class="small">Step into the camera view...</div>' +
    '</div>' +
    '<div style="margin-top:14px">' +
      '<h2>Result</h2>' +
      '<div id="ptAssessOut" class="small">Results appear here after the assessment.</div>' +
      '<p class="pt-disclaimer">This is a camera-based screening, not a medical diagnosis. Single-camera surface tracking cannot measure spinal curves or radiographic Cobb angles, and results can vary by several degrees. Please confirm findings with a licensed physiotherapist.</p>' +
    '</div>';

  // Insert directly below the camera/control buttons
  var dashCard = document.querySelector(".dash");
  if (dashCard) wrap.insertBefore(card, dashCard);
  else wrap.appendChild(card);

  var viewSel = document.getElementById("ptAssessView");
  var sideSel = document.getElementById("ptAssessSide");
  var runBtn = document.getElementById("ptAssessStartBtn");
  var progWrap = document.getElementById("ptAssessProgWrap");
  var fillEl = document.getElementById("ptAssessFill");
  var promptEl = document.getElementById("ptAssessPrompt");
  var outEl = document.getElementById("ptAssessOut");
  var feedbackText = document.getElementById("feedbackText");

  var SCAN_MS = 5000;
  var samples = [];
  var scanStart = 0;

  function seen(p, minV) {
    return p && (p.visibility === undefined || p.visibility >= (minV || 0.65));
  }

  function angle2D(a, b, c) {
    var v1x = a.x - b.x, v1y = a.y - b.y;
    var v2x = c.x - b.x, v2y = c.y - b.y;
    var m1 = Math.hypot(v1x, v1y), m2 = Math.hypot(v2x, v2y);
    if (!m1 || !m2) return 180;
    var cos = (v1x * v2x + v1y * v2y) / (m1 * m2);
    return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  }

  function median(arr) {
    if (!arr.length) return 0;
    var s = arr.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function bodyTurn(world) {
    var dx = world[11].x - world[12].x, dz = world[11].z - world[12].z;
    return Math.atan2(Math.abs(dz), Math.abs(dx)) * 180 / Math.PI;
  }

  function setStatus(text) {
    if (promptEl) promptEl.textContent = text;
    if (feedbackText) feedbackText.textContent = text;
  }

  function startScan() {
    var video = document.getElementById("video");
    if (!video || !video.classList.contains("on")) {
      if (startBtn) startBtn.click();
    }
    samples = [];
    scanStart = 0;
    window.PT_assess.active = true;
    progWrap.classList.remove("hide");
    fillEl.style.width = "0%";
    runBtn.textContent = "Cancel Posture Scan";
    runBtn.classList.add("stop");
    setStatus("Step into the camera view and stand still...");
  }

  function stopScan(cancelled) {
    window.PT_assess.active = false;
    runBtn.textContent = "Run 5-Second Posture Scan";
    runBtn.classList.remove("stop");
    if (cancelled) {
      progWrap.classList.add("hide");
      setStatus("Assessment cancelled.");
    }
  }

  runBtn.addEventListener("click", function () {
    if (window.PT_assess.active) stopScan(true);
    else startScan();
  });

  function processFrame(lms, world) {
    if (!window.PT_assess.active) return;

    var view = viewSel.value;
    // Check required full-body keypoints (shoulders, hips, knees, ankles)
    var req = [11, 12, 23, 24, 25, 26, 27, 28];
    var allVisible = req.every(function (i) { return seen(lms[i], 0.6); });
    if (!allVisible) {
      scanStart = 0;
      samples = [];
      fillEl.style.width = "0%";
      setStatus("Step back so head-to-ankles are fully visible.");
      return;
    }

    // Verify body orientation matches selected view
    var turn = bodyTurn(world);
    if (view === "front" && turn > 30) {
      scanStart = 0; samples = []; fillEl.style.width = "0%";
      setStatus("Face directly toward the camera (currently turned " + Math.round(turn) + "\u00B0).");
      return;
    }
    if (view === "side" && turn < 55) {
      scanStart = 0; samples = []; fillEl.style.width = "0%";
      setStatus("Turn 90\u00B0 side-on to the camera (currently " + Math.round(turn) + "\u00B0).");
      return;
    }

    if (!scanStart) scanStart = Date.now();
    var elapsed = Date.now() - scanStart;
    var pct = Math.min(100, Math.round((elapsed / SCAN_MS) * 100));
    fillEl.style.width = pct + "%";
    setStatus("Hold still... capturing posture (" + Math.max(0, Math.ceil((SCAN_MS - elapsed) / 1000)) + "s)");

    // Collect frame measurements
    var trunkH = Math.max(0.05, Math.hypot(
      ((lms[11].x + lms[12].x) / 2) - ((lms[23].x + lms[24].x) / 2),
      ((lms[11].y + lms[12].y) / 2) - ((lms[23].y + lms[24].y) / 2)
    ));

    if (view === "front") {
      var headTilt = Math.atan2(lms[8].y - lms[7].y, Math.abs(lms[8].x - lms[7].x)) * 180 / Math.PI;
      var shDiffPct = ((lms[12].y - lms[11].y) / trunkH) * 100; // + means right shoulder lower
      var hipDiffPct = ((lms[24].y - lms[23].y) / trunkH) * 100; // + means right hip lower
      var lKnee = angle2D(lms[23], lms[25], lms[27]);
      var rKnee = angle2D(lms[24], lms[26], lms[28]);
      samples.push({ headTilt: headTilt, shDiffPct: shDiffPct, hipDiffPct: hipDiffPct, lKnee: lKnee, rKnee: rKnee });
    } else {
      var s = sideSel.value === "auto"
        ? ((lms[12].visibility || 0) >= (lms[11].visibility || 0) ? 1 : 0)
        : parseInt(sideSel.value, 10);
      var ear = lms[7 + s], sh = lms[11 + s], hip = lms[23 + s], knee = lms[25 + s], ankle = lms[27 + s];
      // Forward Head Angle (angle of ear-to-shoulder line from vertical)
      var fhpAngle = Math.atan2(Math.abs(ear.x - sh.x), Math.max(0.01, sh.y - ear.y)) * 180 / Math.PI;
      // Forward Shoulder / Kyphotic Protraction (shoulder relative to hip vertical plumb line)
      var shForwardPct = (Math.abs(sh.x - hip.x) / trunkH) * 100;
      // Sagittal Knee Alignment (hyperextension / flexion)
      var sagKnee = angle2D(hip, knee, ankle);
      samples.push({ fhpAngle: fhpAngle, shForwardPct: shForwardPct, sagKnee: sagKnee, side: s === 1 ? "Right" : "Left" });
    }

    if (elapsed >= SCAN_MS && samples.length >= 10) {
      finalizeAssessment(view);
    }
  }

  function finalizeAssessment(view) {
    stopScan(false);
    setStatus("Assessment complete.");
    var results = [];
    var findings = [];

    if (view === "front") {
      var head = Math.round(median(samples.map(function (x) { return x.headTilt; })) * 10) / 10;
      var sh = Math.round(median(samples.map(function (x) { return x.shDiffPct; })) * 10) / 10;
      var hip = Math.round(median(samples.map(function (x) { return x.hipDiffPct; })) * 10) / 10;
      var lk = Math.round(median(samples.map(function (x) { return x.lKnee; })));
      var rk = Math.round(median(samples.map(function (x) { return x.rKnee; })));

      // 1. Cervical / Head Lateral Tilt
      var headStatus = Math.abs(head) > 5 ? "warn" : "ok";
      results.push({ key: "head_tilt", label: "Head Lateral Tilt", value: Math.abs(head), unit: "\u00B0", status: headStatus });
      findings.push({
        title: "Cervical Alignment (Head Tilt)",
        status: headStatus,
        badge: headStatus === "ok" ? "Normal" : "Lateral Head Tilt (" + Math.abs(head) + "\u00B0)",
        detail: headStatus === "ok"
          ? "Head is centered over the midline."
          : "Head tilts toward the " + (head > 0 ? "right" : "left") + " side. Check upper trapezius / SCM tightness."
      });

      // 2. Shoulder Level / Functional Scoliosis Screening
      var shStatus = Math.abs(sh) > 6 ? "bad" : Math.abs(sh) > 3 ? "warn" : "ok";
      results.push({ key: "shoulder_asym", label: "Shoulder Asymmetry", value: Math.abs(sh), unit: "%", status: shStatus });
      findings.push({
        title: "Shoulder Girdle Symmetry",
        status: shStatus,
        badge: shStatus === "ok" ? "Level" : "Shoulder Drop (" + (sh > 0 ? "Right" : "Left") + " lower)",
        detail: shStatus === "ok"
          ? "Acromion heights are balanced."
          : "Visible shoulder height asymmetry (" + Math.abs(sh) + "% of trunk height). Screen for upper trapezius dominance or functional thoracic curve."
      });

      // 3. Pelvic Obliquity
      var hipStatus = Math.abs(hip) > 6 ? "bad" : Math.abs(hip) > 3 ? "warn" : "ok";
      results.push({ key: "pelvic_tilt", label: "Pelvic Obliquity", value: Math.abs(hip), unit: "%", status: hipStatus });
      findings.push({
        title: "Pelvic Level (Frontal Plane)",
        status: hipStatus,
        badge: hipStatus === "ok" ? "Level" : "Pelvic Obliquity (" + (hip > 0 ? "Right" : "Left") + " lower)",
        detail: hipStatus === "ok"
          ? "Iliac / hip landmarks are level."
          : "Lateral pelvic drop detected (" + Math.abs(hip) + "%). Evaluate gluteus medius weakness, quadratus lumborum tightness, or leg-length discrepancy."
      });

      // 4. Frontal Knee Alignment (Genu Valgum / Varum)
      var kneeDev = Math.max(Math.abs(180 - lk), Math.abs(180 - rk));
      var kneeStatus = kneeDev > 10 ? "warn" : "ok";
      var kneeLabel = "Normal Alignment";
      if (lk < 170 || rk < 170) kneeLabel = "Genu Valgum Trend (Knock-Knees)";
      else if (lk > 186 || rk > 186) kneeLabel = "Genu Varum Trend (Bow-Legs)";
      results.push({ key: "frontal_knee", label: "Knee Alignment", value: Math.min(lk, rk), unit: "\u00B0", status: kneeStatus });
      findings.push({
        title: "Lower Limb Frontal Alignment",
        status: kneeStatus,
        badge: kneeStatus === "ok" ? "Neutral" : kneeLabel,
        detail: "Left knee: " + lk + "\u00B0, Right knee: " + rk + "\u00B0. " +
          (kneeStatus === "ok" ? "Hip-knee-ankle mechanical axis is well aligned." : "Recommend hip abductor strengthening and foot arch assessment.")
      });

    } else {
      var fhp = Math.round(median(samples.map(function (x) { return x.fhpAngle; })));
      var shFwd = Math.round(median(samples.map(function (x) { return x.shForwardPct; })));
      var sKnee = Math.round(median(samples.map(function (x) { return x.sagKnee; })));

      // 1. Forward Head Posture (FHP)
      var fhpStatus = fhp > 22 ? "bad" : fhp > 14 ? "warn" : "ok";
      results.push({ key: "fhp", label: "Forward Head Offset", value: fhp, unit: "\u00B0", status: fhpStatus });
      findings.push({
        title: "Forward Head Posture (FHP)",
        status: fhpStatus,
        badge: fhpStatus === "ok" ? "Neutral" : (fhpStatus === "bad" ? "Marked FHP (" + fhp + "\u00B0)" : "Mild FHP (" + fhp + "\u00B0)"),
        detail: fhpStatus === "ok"
          ? "External auditory meatus aligns closely over the acromion plumb line."
          : "Head is positioned anterior to the shoulder line. Suggest deep cervical flexor strengthening (chin tucks) and suboccipital/pectoral stretching."
      });

      // 2. Rounded Shoulders / Thoracic Kyphosis Trend
      var kyphStatus = shFwd > 18 ? "bad" : shFwd > 11 ? "warn" : "ok";
      results.push({ key: "rounded_shoulder", label: "Shoulder Protraction", value: shFwd, unit: "%", status: kyphStatus });
      findings.push({
        title: "Thoracic & Shoulder Plumb Line",
        status: kyphStatus,
        badge: kyphStatus === "ok" ? "Aligned" : "Rounded Shoulders / Kyphotic Trend",
        detail: kyphStatus === "ok"
          ? "Acromion aligns over the greater trochanter plumb line."
          : "Anterior shoulder translation (" + shFwd + "% of trunk height). Characteristic of Upper Crossed Syndrome; focus on scapular retraction and thoracic extension."
      });

      // 3. Sagittal Knee Posture (Genu Recurvatum / Flexed Knee)
      var skStatus = (sKnee > 186 || sKnee < 168) ? "warn" : "ok";
      var skLabel = sKnee > 186 ? "Genu Recurvatum (Hyperextension)" : (sKnee < 168 ? "Flexed Knee Posture" : "Neutral");
      results.push({ key: "sagittal_knee", label: "Sagittal Knee Angle", value: sKnee, unit: "\u00B0", status: skStatus });
      findings.push({
        title: "Sagittal Knee Alignment",
        status: skStatus,
        badge: skLabel + " (" + sKnee + "\u00B0)",
        detail: skStatus === "ok"
          ? "Knee joint sits in neutral extension (170\u00B0–185\u00B0)."
          : "Standing knee angle deviates from neutral plumb line; evaluate hamstring/gastrocnemius tension and pelvic tilt."
      });
    }

    renderFindings(view, findings);

    // Automatically save to Firebase via auth.js listener
    window.dispatchEvent(new CustomEvent("physiotrack:assessment", {
      detail: {
        area: "Full Body Posture",
        test: view === "front" ? "Anterior Postural Screen" : "Lateral Postural Screen",
        view: view,
        side: view === "side" ? samples[0].side : "Bilateral",
        results: results,
        date: new Date().toISOString()
      }
    }));
  }

  function renderFindings(view, findings) {
    var html = "";
    findings.forEach(function (f) {
      var cls = f.status === "bad" ? "pt-finding severe" : (f.status === "warn" ? "pt-finding flag" : "pt-finding");
      html +=
        '<div class="' + cls + '">' +
          '<div><b>' + f.title + '</b><span class="pt-badge ' + f.status + '">' + f.badge + '</span></div>' +
          '<div class="small" style="margin-top:4px">' + f.detail + '</div>' +
        '</div>';
    });
    outEl.innerHTML = html;
  }

  // Expose hook expected by your HTML's showResult() loop
  window.PT_assess = {
    active: false,
    frame: processFrame
  };
})();
