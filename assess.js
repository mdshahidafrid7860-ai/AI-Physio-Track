// assess.js - Reliable Automated Postural Deformity Scanner, Camera Controls & Switcher
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  var auth = app ? getAuth(app) : null;
  var db = app ? getFirestore(app) : null;

  var css = document.createElement("style");
  css.textContent =
    ".pt-assess-card{margin-top:16px}" +
    ".pt-scan-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}" +
    ".pt-score-banner{display:flex;justify-content:space-between;align-items:center;background:var(--navy);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:12px 0}" +
    ".pt-score-banner b{font-size:1.8rem;color:var(--teal)}" +
    ".pt-deform-list{display:flex;flex-direction:column;gap:8px;margin-top:10px}" +
    ".pt-deform-item{background:var(--navy);border-left:4px solid var(--teal);border-radius:8px;padding:10px 12px}" +
    ".pt-deform-item.mild{border-left-color:var(--amber)}" +
    ".pt-deform-item.mod{border-left-color:var(--red)}" +
    ".pt-deform-head{display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:.95rem;gap:8px}" +
    ".pt-badge{font-size:.75rem;padding:2px 8px;border-radius:99px;font-weight:700;white-space:nowrap}" +
    ".pt-badge.ok{background:rgba(45,212,191,.18);color:var(--teal)}" +
    ".pt-badge.mild{background:rgba(251,191,36,.18);color:var(--amber)}" +
    ".pt-badge.mod{background:rgba(248,113,113,.18);color:var(--red)}" +
    ".pt-deform-desc{color:var(--muted);font-size:.84rem;margin-top:4px;line-height:1.4}" +
    ".pt-deform-rx{color:var(--teal);font-size:.82rem;margin-top:5px;font-weight:600}";
  document.head.appendChild(css);

  // =========================================================================
  // 1. GLOBAL FRONT / BACK CAMERA SWITCHER
  // =========================================================================
  var currentFacing = "user";

  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    var origGetUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = function (constraints) {
      if (constraints && constraints.video && typeof constraints.video === "object") {
        constraints.video.facingMode = currentFacing;
      }
      return origGetUserMedia(constraints);
    };
  }

  function flipCamera() {
    currentFacing = currentFacing === "user" ? "environment" : "user";
    var isFront = currentFacing === "user";

    var mirrorChk = document.getElementById("mirrorChk");
    var vid = document.getElementById("video");
    var ov = document.getElementById("overlay");
    if (mirrorChk) mirrorChk.checked = isFront;
    if (vid) vid.classList.toggle("mirror", isFront);
    if (ov) ov.classList.toggle("mirror", isFront);

    var label = isFront ? "🔄 Switch to Back Cam" : "🔄 Switch to Front Cam";
    document.querySelectorAll(".pt-flip-cam-btn").forEach(function (b) {
      b.textContent = label;
    });

    var mainStartBtn = document.getElementById("startBtn");
    if (mainStartBtn && mainStartBtn.textContent === "Stop Camera") {
      mainStartBtn.click();
      setTimeout(function () { mainStartBtn.click(); }, 350);
    }
  }

  var mainStartBtn = document.getElementById("startBtn");
  if (mainStartBtn && mainStartBtn.parentNode) {
    var exFlipBtn = document.createElement("button");
    exFlipBtn.type = "button";
    exFlipBtn.className = "full pt-flip-cam-btn";
    exFlipBtn.textContent = "🔄 Switch to Back Cam";
    exFlipBtn.addEventListener("click", flipCamera);
    mainStartBtn.parentNode.insertBefore(exFlipBtn, mainStartBtn.nextSibling);
  }

  // =========================================================================
  // 2. POSTURE ASSESSMENT CARD UI
  // =========================================================================
  var card = document.createElement("div");
  card.className = "card pt-assess-card";
  card.innerHTML =
    '<h2>Automated Postural Deformity Screening</h2>' +
    '<p class="small">1. Start the camera &rarr; 2. Stand 2m back so head-to-ankles are visible &rarr; 3. Run the 5-second posture scan.</p>' +
    '<div class="pt-scan-grid">' +
      '<div><label for="ptScanView">Scan View</label>' +
        '<select id="ptScanView">' +
          '<option value="front">Full Body — Front View (Coronal)</option>' +
          '<option value="side">Full Body — Side View (Sagittal)</option>' +
        '</select>' +
      '</div>' +
      '<div><label for="ptScanSide">Side (for Side View)</label>' +
        '<select id="ptScanSide">' +
          '<option value="right">Right Side Facing Camera</option>' +
          '<option value="left">Left Side Facing Camera</option>' +
        '</select>' +
      '</div>' +
    '</div>' +
    '<div class="btns">' +
      '<button type="button" id="ptPostureCamBtn">Start Camera</button>' +
      '<button type="button" id="ptPostureFlipBtn" class="pt-flip-cam-btn">🔄 Switch to Back Cam</button>' +
      '<button type="button" id="ptScanStartBtn" class="main full">Run 5-Second Posture Scan</button>' +
    '</div>' +
    '<div id="ptScanOutput"></div>';

  var wrap = document.querySelector(".wrap");
  if (wrap) wrap.appendChild(card);

  var postureCamBtn = document.getElementById("ptPostureCamBtn");
  var postureFlipBtn = document.getElementById("ptPostureFlipBtn");

  if (postureFlipBtn) postureFlipBtn.addEventListener("click", flipCamera);

  if (postureCamBtn && mainStartBtn) {
    postureCamBtn.addEventListener("click", function () { mainStartBtn.click(); });

    function syncPostureCamLabel() {
      postureCamBtn.textContent = mainStartBtn.textContent;
      postureCamBtn.disabled = mainStartBtn.disabled;
      postureCamBtn.classList.toggle("danger", mainStartBtn.textContent === "Stop Camera");
    }

    var btnObs = new MutationObserver(syncPostureCamLabel);
    btnObs.observe(mainStartBtn, { childList: true, attributes: true, attributeFilter: ["disabled"] });
    syncPostureCamLabel();
  }

  // =========================================================================
  // 3. POSTURAL DEFORMITY DIAGNOSTIC ENGINE & PLUMB-LINE OVERLAY
  // =========================================================================
  var scanBtn = document.getElementById("ptScanStartBtn");
  var viewSel = document.getElementById("ptScanView");
  var sideSel = document.getElementById("ptScanSide");
  var outEl = document.getElementById("ptScanOutput");
  var overlay = document.getElementById("overlay");

  var scanning = false;
  var scanEndMs = 0;
  var samples = [];

  function uid() {
    return (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random().toString(16).slice(2);
  }

  // Slightly more forgiving visibility threshold (0.45) for static full-body scans
  function seen(p) {
    return p && (p.visibility === undefined || p.visibility >= 0.45);
  }

  function degBetween2D(a, b, c) {
    var v1x = a.x - b.x, v1y = a.y - b.y;
    var v2x = c.x - b.x, v2y = c.y - b.y;
    var m1 = Math.hypot(v1x, v1y), m2 = Math.hypot(v2x, v2y);
    if (!m1 || !m2) return null;
    var cos = (v1x * v2x + v1y * v2y) / (m1 * m2);
    return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  }

  function median(arr) {
    if (!arr.length) return null;
    var s = arr.slice().sort(function (a, b) { return a - b; });
    return s[Math.floor(s.length / 2)];
  }

  function drawPlumbOverlay(lms, view) {
    if (!overlay || !overlay.width) return;
    var ctx = overlay.getContext("2d");
    var w = overlay.width, h = overlay.height;

    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = Math.max(2, w / 260);
    ctx.strokeStyle = "rgba(45, 212, 191, 0.9)";

    if (view === "front") {
      var cx = (seen(lms[27]) && seen(lms[28]))
        ? ((lms[27].x + lms[28].x) / 2) * w
        : ((lms[23].x + lms[24].x) / 2) * w;
      ctx.beginPath(); ctx.moveTo(cx, h * 0.05); ctx.lineTo(cx, h * 0.95); ctx.stroke();

      [[7, 8], [11, 12], [23, 24], [25, 26]].forEach(function (pair) {
        var a = lms[pair[0]], b = lms[pair[1]];
        if (seen(a) && seen(b)) {
          var slope = Math.abs(Math.atan2((b.y - a.y) * h, (b.x - a.x) * w) * 180 / Math.PI);
          if (slope > 90) slope = 180 - slope;
          ctx.strokeStyle = slope > 3.2 ? "#fbbf24" : "#2dd4bf";
          ctx.setLineDash([]);
          ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
        }
      });
    } else {
      var s = sideSel.value === "right" ? 1 : 0;
      var ref = seen(lms[27 + s]) ? lms[27 + s] : lms[23 + s];
      if (seen(ref)) {
        var ax = ref.x * w;
        ctx.beginPath(); ctx.moveTo(ax, h * 0.05); ctx.lineTo(ax, h * 0.95); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function sampleFrame(lms, world, view) {
    var row = {};
    if (view === "front") {
      // 1. Ear / Head lateral tilt
      if (seen(lms[7]) && seen(lms[8])) {
        var dyE = lms[8].y - lms[7].y;
        var dxE = Math.abs(lms[8].x - lms[7].x) || 0.001;
        row.headTilt = Math.atan2(dyE, dxE) * 180 / Math.PI;
      }
      // 2. Shoulder level asymmetry
      if (seen(lms[11]) && seen(lms[12])) {
        var dyS = lms[12].y - lms[11].y;
        var dxS = Math.abs(lms[12].x - lms[11].x) || 0.001;
        row.shoulderTilt = Math.atan2(dyS, dxS) * 180 / Math.PI;
      }
      // 3. Pelvic obliquity (hip level)
      if (seen(lms[23]) && seen(lms[24])) {
        var dyH = lms[24].y - lms[23].y;
        var dxH = Math.abs(lms[24].x - lms[23].x) || 0.001;
        row.pelvisTilt = Math.atan2(dyH, dxH) * 180 / Math.PI;
      }
      // 4. Trunk lateral shift (Scoliosis list)
      if (seen(lms[11]) && seen(lms[12]) && seen(lms[23]) && seen(lms[24])) {
        var sx = (lms[11].x + lms[12].x) / 2, sy = (lms[11].y + lms[12].y) / 2;
        var hx = (lms[23].x + lms[24].x) / 2, hy = (lms[23].y + lms[24].y) / 2;
        row.trunkShift = Math.atan2(sx - hx, Math.abs(sy - hy) || 0.001) * 180 / Math.PI;
      }
      // 5. Frontal Knee Alignment (Genu Valgum / Varum)
      if (seen(lms[23]) && seen(lms[25]) && seen(lms[27])) {
        row.leftKneeFrontal = degBetween2D(lms[23], lms[25], lms[27]);
      }
      if (seen(lms[24]) && seen(lms[26]) && seen(lms[28])) {
        row.rightKneeFrontal = degBetween2D(lms[24], lms[26], lms[28]);
      }
    } else {
      // SIDE VIEW (2D screen-space plumb alignment — immune to mirroring & Z noise)
      var s = sideSel.value === "right" ? 1 : 0;
      var nose = lms[0], ear = lms[7 + s], sh = lms[11 + s], hip = lms[23 + s], knee = lms[25 + s], ankle = lms[27 + s];

      // Facing direction (+1 if nose is to the right of ear, -1 if to the left)
      var facingDir = (seen(nose) && seen(ear)) ? (nose.x >= ear.x ? 1 : -1) : 1;

      // 1. Forward Head Posture (ear anterior to shoulder)
      if (seen(ear) && seen(sh)) {
        var fwdHead = (ear.x - sh.x) * facingDir;
        var dyHead = Math.abs(ear.y - sh.y) || 0.001;
        row.fhpAngle = Math.atan2(fwdHead, dyHead) * 180 / Math.PI;
      }
      // 2. Thoracic / Trunk Sagittal Inclination (+ = forward kyphosis, - = swayback)
      if (seen(sh) && seen(hip)) {
        var fwdLean = (sh.x - hip.x) * facingDir;
        var trunkH = Math.abs(sh.y - hip.y) || 0.001;
        row.sagittalTrunk = Math.atan2(fwdLean, trunkH) * 180 / Math.PI;
      }
      // 3. Sagittal Knee Alignment (- = hyperextension / recurvatum, + = flexed knee)
      if (seen(hip) && seen(knee) && seen(ankle)) {
        var midX = (hip.x + ankle.x) / 2;
        var kneeOffset = (knee.x - midX) * facingDir;
        var legLen = Math.abs(hip.y - ankle.y) || 0.001;
        row.kneeSagittal = Math.atan2(kneeOffset, legLen) * 180 / Math.PI;
      }
    }
    return row;
  }

  function diagnoseDeformities(view) {
    var findings = [];
    var penalty = 0;

    function addFinding(name, status, severityClass, measuredText, clinicalNote, correctiveRx) {
      findings.push({
        name: name,
        status: status,
        severity: severityClass,
        measured: measuredText,
        note: clinicalNote,
        rx: correctiveRx
      });
    }

    if (view === "front") {
      var head = median(samples.map(function (r) { return r.headTilt; }).filter(function (v) { return v !== undefined; }));
      var sh = median(samples.map(function (r) { return r.shoulderTilt; }).filter(function (v) { return v !== undefined; }));
      var pelv = median(samples.map(function (r) { return r.pelvisTilt; }).filter(function (v) { return v !== undefined; }));
      var shift = median(samples.map(function (r) { return r.trunkShift; }).filter(function (v) { return v !== undefined; }));
      var lKnee = median(samples.map(function (r) { return r.leftKneeFrontal; }).filter(function (v) { return v !== null && v !== undefined; }));
      var rKnee = median(samples.map(function (r) { return r.rightKneeFrontal; }).filter(function (v) { return v !== null && v !== undefined; }));

      if (head !== null) {
        var absH = Math.abs(head);
        var sideH = head > 0 ? "Right" : "Left";
        if (absH <= 3) {
          addFinding("Cervical Frontal Alignment", "Normal", "ok", absH.toFixed(1) + "° tilt", "Head and eye line are level.", "");
        } else {
          var sevH = absH > 6 ? "mod" : "mild";
          penalty += absH > 6 ? 15 : 8;
          addFinding("Lateral Head Tilt (" + sideH + ")", absH > 6 ? "Moderate" : "Mild", sevH, absH.toFixed(1) + "° toward " + sideH,
            "Indicates upper trapezius / sternocleidomastoid tightness on the " + sideH.toLowerCase() + " side.",
            "Recommended: Gentle contralateral neck stretch & postural mirror awareness.");
        }
      }

      if (sh !== null) {
        var absS = Math.abs(sh);
        var lowS = sh > 0 ? "Right" : "Left";
        if (absS <= 3) {
          addFinding("Shoulder Girdle Level", "Normal", "ok", absS.toFixed(1) + "° difference", "Acromion heights are symmetrical.", "");
        } else {
          var sevS = absS > 6 ? "mod" : "mild";
          penalty += absS > 6 ? 18 : 10;
          addFinding("Uneven Shoulders (" + lowS + " Depressed)", absS > 6 ? "Moderate" : "Mild", sevS, absS.toFixed(1) + "° asymmetry",
            "Asymmetrical shoulder height may reflect handedness dominance, scapular depression, or thoracic scoliosis.",
            "Recommended: Scapular retraction drills, Shoulder abduction & Standing side bend.");
        }
      }

      if (pelv !== null) {
        var absP = Math.abs(pelv);
        var lowP = pelv > 0 ? "Right" : "Left";
        if (absP <= 3) {
          addFinding("Pelvic Level (Iliac Crest Symmetry)", "Normal", "ok", absP.toFixed(1) + "° obliquity", "Pelvis is balanced in the coronal plane.", "");
        } else {
          var sevP = absP > 5.5 ? "mod" : "mild";
          penalty += absP > 5.5 ? 18 : 10;
          addFinding("Pelvic Obliquity (" + lowP + " Drop)", absP > 5.5 ? "Moderate" : "Mild", sevP, absP.toFixed(1) + "° pelvic tilt",
            "Associated with quadratus lumborum imbalance, gluteus medius weakness, or functional leg-length discrepancy.",
            "Recommended: Hip abduction (leg to side), Glute bridge & Single-leg stance.");
        }
      }

      if (shift !== null && Math.abs(shift) > 3.5) {
        var dirSh = shift > 0 ? "Right" : "Left";
        penalty += 12;
        addFinding("Lateral Trunk Shift (" + dirSh + ")", "Mild–Moderate", "mild", Math.abs(shift).toFixed(1) + "° lateral list",
          "Thorax is shifted laterally over the pelvis (screen for scoliotic curve or antalgic shift).",
          "Recommended: Standing side bend & core stabilization.");
      }

      if (lKnee !== null && rKnee !== null) {
        var avgKnee = (lKnee + rKnee) / 2;
        if (avgKnee >= 172 && avgKnee <= 183) {
          addFinding("Frontal Knee Alignment (Q-Angle Screen)", "Normal", "ok", "L " + Math.round(lKnee) + "° / R " + Math.round(rKnee) + "°",
            "Neutral hip-knee-ankle mechanical axis.", "");
        } else if (avgKnee < 172) {
          penalty += 15;
          addFinding("Genu Valgum Tendency (Knock-Knees)", "Detected", "mod", "L " + Math.round(lKnee) + "° / R " + Math.round(rKnee) + "°",
            "Medial knee angulation increases patellofemoral and MCL stress; often linked to hip abductor weakness.",
            "Recommended: Hip abduction, Sumo squat (focus knees out) & Glute bridge.");
        } else {
          penalty += 12;
          addFinding("Genu Varum Tendency (Bow-Legs)", "Detected", "mild", "L " + Math.round(lKnee) + "° / R " + Math.round(rKnee) + "°",
            "Outward knee bowing increases medial tibiofemoral compartment load.",
            "Recommended: Terminal knee extension & controlled Squat alignment.");
        }
      }
    } else {
      var fhp = median(samples.map(function (r) { return r.fhpAngle; }).filter(function (v) { return v !== undefined; }));
      var trunkSag = median(samples.map(function (r) { return r.sagittalTrunk; }).filter(function (v) { return v !== undefined; }));
      var kneeSag = median(samples.map(function (r) { return r.kneeSagittal; }).filter(function (v) { return v !== undefined; }));

      if (fhp !== null) {
        if (fhp <= 14) {
          addFinding("Craniovertebral / Head Plumb Alignment", "Normal", "ok", Math.max(0, fhp).toFixed(1) + "° off plumb",
            "External auditory meatus aligns well over the acromion.", "");
        } else {
          var sevF = fhp > 22 ? "mod" : "mild";
          penalty += fhp > 22 ? 22 : 12;
          addFinding("Forward Head Posture (FHP)", fhp > 22 ? "Moderate" : "Mild", sevF, fhp.toFixed(1) + "° anterior shift",
            "Head sits anterior to the shoulder plumb line, increasing cervical extensor and upper-trapezius load.",
            "Recommended: Deep neck flexor chin tucks, Scaption & Shoulder extension.");
        }
      }

      if (trunkSag !== null) {
        if (trunkSag >= -5 && trunkSag <= 9) {
          addFinding("Thoracolumbar Sagittal Posture", "Normal", "ok", trunkSag.toFixed(1) + "° inclination",
            "Balanced thoracic and lumbar curves over the pelvis.", "");
        } else if (trunkSag > 9) {
          var sevK = trunkSag > 17 ? "mod" : "mild";
          penalty += trunkSag > 17 ? 20 : 12;
          addFinding("Thoracic Hyperkyphosis / Rounded Upper Back", trunkSag > 17 ? "Moderate" : "Mild", sevK, trunkSag.toFixed(1) + "° forward lean",
            "Increased upper-back rounding often paired with tight pectorals and weak mid-thoracic extensors.",
            "Recommended: Shoulder blade squeeze (row), Shoulder extension & Overhead reach.");
        } else {
          penalty += 14;
          addFinding("Swayback Posture (Posterior Trunk Lean)", "Detected", "mild", Math.abs(trunkSag).toFixed(1) + "° backward lean",
            "Upper trunk sits behind the hip plumb line, stressing anterior hip ligaments and lumbar spine.",
            "Recommended: Standing hip hinge (good morning), Glute bridge & Plank hold.");
        }
      }

      if (kneeSag !== null) {
        if (kneeSag >= -3.5 && kneeSag <= 5) {
          addFinding("Sagittal Knee Alignment", "Normal", "ok", kneeSag.toFixed(1) + "° knee plumb",
            "Neutral knee extension without posterior joint locking.", "");
        } else if (kneeSag < -3.5) {
          penalty += 15;
          addFinding("Genu Recurvatum (Knee Hyperextension)", "Detected", "mod", Math.abs(kneeSag).toFixed(1) + "° hyperextension",
            "Knees lock backward behind the plumb line, placing strain on the posterior capsule and ACL.",
            "Recommended: Standing hamstring curl, Mini squat & Standing calf raise.");
        } else {
          penalty += 10;
          addFinding("Flexed Knee Posture", "Mild", "mild", kneeSag.toFixed(1) + "° flexion",
            "Incomplete knee extension in quiet standing; screen for hamstring tightness or hip flexion contracture.",
            "Recommended: Terminal knee extension & Seated knee extension.");
        }
      }
    }

    if (!findings.length) {
      addFinding("Full-Body Framing Incomplete", "Retry", "mild", "Partial view",
        "Ensure head, shoulders, hips, knees, and ankles are all inside the camera frame.",
        "Step back ~2 meters and run the scan again.");
    }

    var score = Math.max(35, Math.min(100, 100 - penalty));
    return { score: score, findings: findings };
  }

  async function saveAssessmentToCloud(view, diagnosis) {
    if (!auth || !db || !auth.currentUser) return;
    try {
      await setDoc(doc(db, "assessments", uid()), {
        userId: auth.currentUser.uid,
        area: "Full Body Posture",
        test: "Automated Deformity Scan (" + view.toUpperCase() + ")",
        view: view,
        side: sideSel.value,
        results: diagnosis.findings.map(function (f) {
          return { name: f.name, status: f.status, measured: f.measured };
        }),
        performedAt: new Date().toISOString()
      });
    } catch (e) {
      console.warn("Assessment cloud save skipped:", e);
    }
  }

  function renderDiagnosis(view, diagnosis) {
    var detectedCount = diagnosis.findings.filter(function (f) { return f.severity !== "ok"; }).length;
    var scoreColor = diagnosis.score >= 85 ? "var(--teal)" : (diagnosis.score >= 65 ? "var(--amber)" : "var(--red)");

    var listHtml = diagnosis.findings.map(function (f) {
      return (
        '<div class="pt-deform-item ' + f.severity + '">' +
          '<div class="pt-deform-head">' +
            '<span>' + f.name + '</span>' +
            '<span class="pt-badge ' + f.severity + '">' + f.status + ' (' + f.measured + ')</span>' +
          '</div>' +
          '<div class="pt-deform-desc">' + f.note + '</div>' +
          (f.rx ? '<div class="pt-deform-rx">' + f.rx + '</div>' : '') +
        '</div>'
      );
    }).join("");

    outEl.innerHTML =
      '<div class="pt-score-banner">' +
        '<div>' +
          '<div style="font-weight:700;font-size:1rem">Postural Alignment Score</div>' +
          '<div class="small">' + (detectedCount === 0 ? "No significant postural deformities detected." : detectedCount + " postural deviation(s) identified for clinical review.") + '</div>' +
        '</div>' +
        '<b style="color:' + scoreColor + '">' + diagnosis.score + '/100</b>' +
      '</div>' +
      '<div class="pt-deform-list">' + listHtml + '</div>' +
      '<p class="small" style="margin-top:10px">Note: Camera screening highlights postural tendencies and is not a substitute for radiographic or hands-on clinical diagnosis.</p>';
  }

  window.PT_assess = {
    active: false,
    frame: function (lms, world) {
      if (!scanning) return;
      var view = viewSel.value;
      drawPlumbOverlay(lms, view);
      samples.push(sampleFrame(lms, world, view));

      var left = Math.max(0, Math.ceil((scanEndMs - Date.now()) / 1000));
      var fbText = document.getElementById("feedbackText");
      if (fbText) fbText.textContent = "Scanning posture (" + view + " view)... Hold still: " + left + "s";
      outEl.innerHTML = '<p class="small" style="margin-top:10px">Scanning... ' + left + 's left (' + samples.length + ' frames captured)</p>';

      if (Date.now() >= scanEndMs) {
        scanning = false;
        window.PT_assess.active = false;
        scanBtn.disabled = false;
        scanBtn.textContent = "Run 5-Second Posture Scan";

        if (samples.length < 5) {
          outEl.innerHTML = '<p class="small" style="color:var(--red);margin-top:10px">Not enough body landmarks captured (' + samples.length + ' frames). Step back so your full body is visible and try again.</p>';
          return;
        }

        var diagnosis = diagnoseDeformities(view);
        renderDiagnosis(view, diagnosis);
        saveAssessmentToCloud(view, diagnosis);

        if (window.PT_voice && window.PT_voice.speak) {
          var issues = diagnosis.findings.filter(function (f) { return f.severity !== "ok"; });
          if (issues.length) {
            window.PT_voice.speak("Scan complete. Detected " + issues.map(function (i) { return i.name; }).join(" and ") + ".", true);
          } else {
            window.PT_voice.speak("Scan complete. Your posture alignment looks balanced.", true);
          }
        }
      }
    }
  };

  scanBtn.addEventListener("click", function () {
    var video = document.getElementById("video");
    if (!video || !video.classList.contains("on")) {
      outEl.innerHTML = '<p class="small" style="color:var(--red);margin-top:10px">Please tap <b>Start Camera</b> first, then run the posture scan.</p>';
      return;
    }
    samples = [];
    scanning = true;
    window.PT_assess.active = true;
    scanEndMs = Date.now() + 5000;
    scanBtn.disabled = true;
    scanBtn.textContent = "Scanning (5s)... Hold Still";
    outEl.innerHTML = '<p class="small" style="margin-top:10px">Capturing plumb-line alignment landmarks...</p>';
  });
})();
