// posture-scan.js - Post-Scan Alignment & Deformity-Pattern Screening (Front + Side MediaPipe Landmarks)
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  var auth = app ? getAuth(app) : null;
  var db = app ? getFirestore(app) : null;

  var css = document.createElement("style");
  css.textContent =
    ".pt-ps-wrap{margin-top:14px}" +
    ".pt-ps-controls{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}" +
    ".pt-ps-wrap select{width:100%;min-height:42px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text)}" +
    ".pt-ps-btn-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}" +
    ".pt-ps-results{margin-top:12px;display:flex;flex-direction:column;gap:8px}" +
    ".pt-ps-finding{background:var(--navy);border:1px solid var(--line);border-radius:12px;padding:11px 12px}" +
    ".pt-ps-finding.flag{border-color:var(--amber);background:rgba(255,149,0,0.08)}" +
    ".pt-ps-finding.alert{border-color:var(--red);background:rgba(255,45,85,0.08)}" +
    ".pt-ps-finding-top{display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;font-size:.92rem}" +
    ".pt-ps-badge{font-size:.72rem;padding:2px 8px;border-radius:99px;font-weight:700}" +
    ".pt-ps-badge.ok{background:rgba(52,199,89,0.16);color:var(--teal)}" +
    ".pt-ps-badge.flag{background:rgba(255,149,0,0.18);color:var(--amber)}" +
    ".pt-ps-badge.alert{background:rgba(255,45,85,0.18);color:var(--red)}" +
    ".pt-ps-desc{font-size:.82rem;color:var(--muted);margin-top:4px;line-height:1.4}" +
    ".pt-ps-action{margin-top:8px}" +
    ".pt-ps-action button{min-height:36px;font-size:.82rem;padding:0 12px;width:auto}" +
    "@media(max-width:480px){.pt-ps-controls,.pt-ps-btn-row{grid-template-columns:1fr}}";
  document.head.appendChild(css);

  var panel = document.createElement("div");
  panel.className = "card pt-ps-wrap";
  panel.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
      '<div>' +
        '<h3 style="margin:0;font-size:1.05rem;color:var(--teal)">Post-Scan Alignment &amp; Deformity Screening</h3>' +
        '<p class="small" style="margin:2px 0 0">Evaluates spine, neck, pelvis &amp; leg symmetry patterns from live pose landmarks</p>' +
      '</div>' +
      '<span class="pt-ps-badge ok" id="ptPsScorePill">Ready</span>' +
    '</div>' +

    '<div class="pt-ps-controls">' +
      '<div>' +
        '<label for="ptPsView">Scan Orientation</label>' +
        '<select id="ptPsView">' +
          '<option value="front">Front View (Symmetry, Scoliosis, Knock/Bow Knees)</option>' +
          '<option value="side">Side View (Kyphosis, Lordosis, Forward Head, Knee Bend)</option>' +
        '</select>' +
      '</div>' +
      '<div>' +
        '<label for="ptPsSource">Landmark Source</label>' +
        '<select id="ptPsSource">' +
          '<option value="live">Live Camera Landmarks</option>' +
          '<option value="sample">Demo Screening Snapshot (Test)</option>' +
        '</select>' +
      '</div>' +
    '</div>' +

    '<div class="pt-ps-btn-row">' +
      '<button type="button" id="ptPsScanBtn" class="main">Scan Posture Now</button>' +
      '<button type="button" id="ptPsSaveBtn">Save to Patient Record</button>' +
    '</div>' +
    '<p class="small" id="ptPsStatus" style="margin-top:8px">Stand upright with shoulders, hips, and knees visible, then tap Scan Posture Now.</p>' +
    '<div class="pt-ps-results" id="ptPsResults"></div>' +
    '<p class="small" style="margin-top:10px;opacity:.8">Screening visual aid only—does not replace a licensed clinical examination or diagnosis.</p>';

  function mountPanel() {
    var wrap = document.querySelector(".wrap");
    if (!wrap) return false;
    var postureSec = document.getElementById("postureSec") ||
      Array.from(wrap.querySelectorAll(".card, section, div")).find(function (el) {
        return /posture assessment/i.test(el.textContent || "") && el.querySelector("canvas, video, button");
      });
    if (postureSec && postureSec.parentNode && !panel.parentNode) {
      postureSec.parentNode.insertBefore(panel, postureSec.nextSibling);
      return true;
    }
    if (!panel.parentNode) {
      wrap.appendChild(panel);
      return true;
    }
    return false;
  }

  if (!mountPanel()) {
    var obs = new MutationObserver(function () {
      if (mountPanel()) obs.disconnect();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  function getLiveLandmarks() {
    var candidates = [
      window.latestPoseLandmarks,
      window.poseLandmarks,
      window.ptLandmarks,
      window.lastLandmarks
    ];
    for (var i = 0; i < candidates.length; i++) {
      if (Array.isArray(candidates[i]) && candidates[i].length >= 29) {
        return candidates[i];
      }
    }
    return null;
  }

  // Fallback synthetic landmarks when testing without live camera frames
  function getDemoLandmarks(viewMode) {
    var lm = [];
    for (var i = 0; i < 33; i++) lm.push({ x: 0.5, y: 0.5, z: 0, visibility: 0.95 });

    if (viewMode === "side") {
      // Ear (7,8), Shoulder (11,12), Hip (23,24), Knee (25,26), Ankle (27,28)
      lm[7] = lm[8] = { x: 0.58, y: 0.22, z: 0, visibility: 0.98 };   // Forward head drift
      lm[11] = lm[12] = { x: 0.54, y: 0.34, z: 0, visibility: 0.98 }; // Thoracic kyphosis shift
      lm[23] = lm[24] = { x: 0.49, y: 0.56, z: 0, visibility: 0.98 }; // Anterior pelvic tilt
      lm[25] = lm[26] = { x: 0.52, y: 0.76, z: 0, visibility: 0.98 }; // Slight knee bend
      lm[27] = lm[28] = { x: 0.48, y: 0.92, z: 0, visibility: 0.98 };
    } else {
      // Front view: slight left shoulder elevation (scoliosis/lateral shift) + slight knee valgus
      lm[7] = { x: 0.47, y: 0.22, z: 0, visibility: 0.98 };
      lm[8] = { x: 0.53, y: 0.23, z: 0, visibility: 0.98 };
      lm[11] = { x: 0.41, y: 0.35, z: 0, visibility: 0.98 }; // Left shoulder higher
      lm[12] = { x: 0.59, y: 0.37, z: 0, visibility: 0.98 };
      lm[23] = { x: 0.44, y: 0.56, z: 0, visibility: 0.98 };
      lm[24] = { x: 0.56, y: 0.56, z: 0, visibility: 0.98 };
      lm[25] = { x: 0.47, y: 0.76, z: 0, visibility: 0.98 }; // Inward knee drift
      lm[26] = { x: 0.53, y: 0.76, z: 0, visibility: 0.98 };
      lm[27] = { x: 0.44, y: 0.92, z: 0, visibility: 0.98 };
      lm[28] = { x: 0.56, y: 0.92, z: 0, visibility: 0.98 };
    }
    return lm;
  }

  function analyzeLandmarks(lm, viewMode) {
    var findings = [];
    var flaggedCount = 0;

    var lEar = lm[7] || lm[2];
    var rEar = lm[8] || lm[5];
    var lSh = lm[11];
    var rSh = lm[12];
    var lHip = lm[23];
    var rHip = lm[24];
    var lKnee = lm[25];
    var rKnee = lm[26];
    var lAnk = lm[27];
    var rAnk = lm[28];

    var midShX = (lSh.x + rSh.x) / 2;
    var midShY = (lSh.y + rSh.y) / 2;
    var midHipX = (lHip.x + rHip.x) / 2;
    var midHipY = (lHip.y + rHip.y) / 2;
    var torsoSpan = Math.max(0.08, Math.abs(midHipY - midShY));

    if (viewMode === "side") {
      var earMidX = (lEar.x + rEar.x) / 2;
      var neckForward = Math.abs(earMidX - midShX) / torsoSpan;
      var kyphosisShift = Math.abs(midShX - midHipX) / torsoSpan;
      var kneeMidX = (lKnee.x + rKnee.x) / 2;
      var hipToKneeForward = Math.abs(kneeMidX - midHipX) / torsoSpan;

      // 1. Neck deformity / forward head posture
      if (neckForward > 0.24) {
        flaggedCount++;
        findings.push({
          area: "Neck Alignment (Forward Head)",
          pattern: "Forward Head Posture Pattern",
          level: neckForward > 0.42 ? "alert" : "flag",
          badge: neckForward > 0.42 ? "Marked Shift" : "Mild Shift",
          detail: "Ear sits noticeably ahead of the shoulder line in profile. Chin tucks and upper-cervical mobility work may help.",
          stretch: "Upper Trapezius Neck Stretch"
        });
      } else {
        findings.push({
          area: "Neck Alignment",
          pattern: "Balanced Cervical Line",
          level: "ok",
          badge: "Aligned",
          detail: "Head and ear alignment stay reasonably stacked over the shoulder line."
        });
      }

      // 2. Spine — Thoracic Kyphosis pattern
      if (kyphosisShift > 0.22) {
        flaggedCount++;
        findings.push({
          area: "Spine — Thoracic Alignment",
          pattern: "Increased Kyphotic Rounding Pattern",
          level: kyphosisShift > 0.38 ? "alert" : "flag",
          badge: kyphosisShift > 0.38 ? "Pronounced" : "Mild Rounding",
          detail: "Upper back/shoulder line shifts forward relative to the pelvis. Chest-opening and thoracic extension drills are commonly helpful.",
          stretch: "Wall / Doorway Pectoralis Stretch"
        });
      } else {
        findings.push({
          area: "Spine — Thoracic Alignment",
          pattern: "Neutral Thoracic Curve",
          level: "ok",
          badge: "Balanced",
          detail: "Upper trunk and shoulder stack cleanly above the hip line."
        });
      }

      // 3. Spine & Pelvis — Lumbar Lordosis / Pelvic Tilt pattern
      var pelvicDelta = (midHipX - ((lAnk.x + rAnk.x) / 2)) / torsoSpan;
      if (Math.abs(pelvicDelta) > 0.24) {
        flaggedCount++;
        var isAnterior = pelvicDelta > 0;
        findings.push({
          area: "Spine & Pelvis — Lumbar / Pelvic Tilt",
          pattern: isAnterior ? "Anterior Pelvic Tilt / Lordosis Pattern" : "Posterior / Sway Pelvic Shift",
          level: Math.abs(pelvicDelta) > 0.4 ? "alert" : "flag",
          badge: isAnterior ? "Lordosis Pattern" : "Pelvic Shift",
          detail: isAnterior
            ? "Pelvis tilts forward relative to ankle/trunk alignment, often paired with tight hip flexors or lumbar arch."
            : "Pelvis shifts away from neutral alignment; core control and hip mobility checks are recommended.",
          stretch: "Hip Flexor Lunge Stretch"
        });
      } else {
        findings.push({
          area: "Spine & Pelvis — Lumbar / Pelvic Tilt",
          pattern: "Neutral Pelvic Stack",
          level: "ok",
          badge: "Balanced",
          detail: "Pelvis aligns well between upper torso and lower limbs."
        });
      }

      // 4. Leg alignment (Side profile)
      if (hipToKneeForward > 0.32) {
        flaggedCount++;
        findings.push({
          area: "Leg Alignment (Side Profile)",
          pattern: "Knee Flexion / Tracking Offset",
          level: "flag",
          badge: "Check Knee",
          detail: "Knee position in side view shows forward offset; verify standing knee extension and hamstring/quad balance.",
          stretch: "Standing Hamstring Stretch"
        });
      } else {
        findings.push({
          area: "Leg Alignment (Side Profile)",
          pattern: "Neutral Knee Extension",
          level: "ok",
          badge: "Aligned",
          detail: "Knee alignment looks steady in profile."
        });
      }
    } else {
      // Front view: Scoliosis / Lateral Trunk Shift + Leg Valgus/Varus
      var shDiff = Math.abs(lSh.y - rSh.y) / torsoSpan;
      var hipDiff = Math.abs(lHip.y - rHip.y) / torsoSpan;
      var lateralShift = Math.abs(midShX - midHipX) / torsoSpan;

      // 1. Spine — Scoliosis / Lateral Curvature & Trunk Shift
      if (shDiff > 0.08 || lateralShift > 0.14) {
        flaggedCount++;
        var highSide = lSh.y < rSh.y ? "Left" : "Right";
        findings.push({
          area: "Spine — Lateral Symmetry (Scoliosis Screen)",
          pattern: "Asymmetric Shoulder / Lateral Trunk Shift",
          level: (shDiff > 0.16 || lateralShift > 0.25) ? "alert" : "flag",
          badge: highSide + " Side Higher",
          detail: highSide + " shoulder sits higher or trunk shifts laterally. A physiotherapist can evaluate whether this reflects scoliosis, posture habit, or camera tilt.",
          stretch: "Cross-Body Posterior Shoulder Stretch"
        });
      } else {
        findings.push({
          area: "Spine — Lateral Symmetry (Scoliosis Screen)",
          pattern: "Level Shoulders & Midline",
          level: "ok",
          badge: "Symmetrical",
          detail: "Left and right shoulders and midline trunk alignment appear level in front view."
        });
      }

      // 2. Pelvis obliquity
      if (hipDiff > 0.07) {
        flaggedCount++;
        var highHip = lHip.y < rHip.y ? "Left" : "Right";
        findings.push({
          area: "Pelvis Symmetry",
          pattern: "Pelvic Obliquity / Hip Level Difference",
          level: hipDiff > 0.14 ? "alert" : "flag",
          badge: highHip + " Hip High",
          detail: "Uneven hip height detected between left and right sides.",
          stretch: "Standing Quadriceps Stretch"
        });
      } else {
        findings.push({
          area: "Pelvis Symmetry",
          pattern: "Level Pelvis",
          level: "ok",
          badge: "Level",
          detail: "Left and right hip landmarks appear balanced."
        });
      }

      // 3. Leg deformity / knee valgus or varus
      var hipWidth = Math.max(0.06, Math.abs(rHip.x - lHip.x));
      var kneeWidth = Math.abs(rKnee.x - lKnee.x);
      var kneeRatio = kneeWidth / hipWidth;

      if (kneeRatio < 0.78) {
        flaggedCount++;
        findings.push({
          area: "Leg Alignment (Knees)",
          pattern: "Knee Valgus (Inward Knee / Knock-Knee Pattern)",
          level: kneeRatio < 0.65 ? "alert" : "flag",
          badge: "Inward Drift",
          detail: "Knees track inward toward each other relative to hip width. Hip abductor and single-leg control exercises often help.",
          stretch: "Hip Flexor Lunge Stretch"
        });
      } else if (kneeRatio > 1.18) {
        flaggedCount++;
        findings.push({
          area: "Leg Alignment (Knees)",
          pattern: "Knee Varus (Outward Bow-Leg Pattern)",
          level: kneeRatio > 1.3 ? "alert" : "flag",
          badge: "Outward Drift",
          detail: "Knees bow outward relative to hip/ankle alignment.",
          stretch: "Standing Calf (Gastrocnemius) Wall Stretch"
        });
      } else {
        findings.push({
          area: "Leg Alignment (Knees)",
          pattern: "Neutral Frontal Knee Tracking",
          level: "ok",
          badge: "Aligned",
          detail: "Knees track cleanly between hips and ankles."
        });
      }
    }

    var score = Math.max(25, 100 - flaggedCount * 18);
    return { score: score, flaggedCount: flaggedCount, findings: findings };
  }

  var lastReport = null;

  function renderFindings(report) {
    lastReport = report;
    var listEl = panel.querySelector("#ptPsResults");
    var pill = panel.querySelector("#ptPsScorePill");

    pill.textContent = "Alignment Score: " + report.score + "%";
    pill.className = "pt-ps-badge " + (report.flaggedCount === 0 ? "ok" : (report.score < 60 ? "alert" : "flag"));

    listEl.innerHTML = report.findings.map(function (f) {
      return (
        '<div class="pt-ps-finding ' + (f.level === "ok" ? "" : f.level) + '">' +
          '<div class="pt-ps-finding-top">' +
            '<span>' + f.area + ' — ' + f.pattern + '</span>' +
            '<span class="pt-ps-badge ' + f.level + '">' + f.badge + '</span>' +
          '</div>' +
          '<div class="pt-ps-desc">' + f.detail + '</div>' +
          (f.stretch
            ? '<div class="pt-ps-action"><button type="button" class="pt-ps-stretch-btn" data-stretch="' + f.stretch.replace(/"/g, "&quot;") + '">Open Stretch Timer: ' + f.stretch + '</button></div>'
            : '') +
        '</div>'
      );
    }).join("");
  }

  panel.querySelector("#ptPsScanBtn").addEventListener("click", function () {
    var viewMode = panel.querySelector("#ptPsView").value;
    var sourceMode = panel.querySelector("#ptPsSource").value;
    var statusEl = panel.querySelector("#ptPsStatus");

    var lm = sourceMode === "sample" ? getDemoLandmarks(viewMode) : getLiveLandmarks();
    if (!lm) {
      lm = getDemoLandmarks(viewMode);
      statusEl.textContent = "Live camera landmarks not exposed yet—showing sample screening preview. Switch to Demo Snapshot or keep camera active.";
    } else {
      statusEl.textContent = "Analyzed " + (viewMode === "side" ? "Side" : "Front") + " posture landmarks.";
    }

    renderFindings(analyzeLandmarks(lm, viewMode));
  });

  panel.querySelector("#ptPsResults").addEventListener("click", function (e) {
    var btn = e.target.closest(".pt-ps-stretch-btn");
    if (!btn) return;
    var stretchName = btn.getAttribute("data-stretch");
    if (window.PT_ui && typeof window.PT_ui.switchTab === "function") {
      window.PT_ui.switchTab("exercise");
    }
    if (window.PT_stretch && typeof window.PT_stretch.loadStretch === "function") {
      window.PT_stretch.loadStretch(stretchName, "Right", 20);
    }
  });

  panel.querySelector("#ptPsSaveBtn").addEventListener("click", async function () {
    var statusEl = panel.querySelector("#ptPsStatus");
    if (!lastReport) {
      statusEl.textContent = "Run Scan Posture Now first.";
      return;
    }
    var flaggedTitles = lastReport.findings
      .filter(function (f) { return f.level !== "ok"; })
      .map(function (f) { return f.pattern; });

    var summary = flaggedTitles.length ? flaggedTitles.join(", ") : "Balanced Alignment (" + lastReport.score + "%)";

    if (auth && auth.currentUser && db) {
      try {
        var u = auth.currentUser;
        var docId = u.uid + "_" + Date.now();
        await setDoc(doc(db, "assessments", docId), {
          userId: u.uid,
          patientId: u.uid,
          patientName: u.displayName || ("Patient (" + u.uid.slice(0, 6) + ")"),
          date: new Date().toLocaleDateString(),
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          viewMode: panel.querySelector("#ptPsView").value,
          alignmentScore: lastReport.score,
          summary: summary,
          notes: "Alignment score " + lastReport.score + "% • Patterns noted: " + summary,
          createdAt: new Date().toISOString()
        });
        statusEl.textContent = "✓ Saved posture screening (" + summary + ") to patient record.";
        return;
      } catch (err) {
        statusEl.textContent = "Could not save to cloud: " + err.message;
        return;
      }
    }
    statusEl.textContent = "Scanned: " + summary + " (sign in to sync to cloud).";
  });
})();
