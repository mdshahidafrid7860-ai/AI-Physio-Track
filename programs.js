// programs.js - Unified Strength & Stretching Prescriptions + Cloud Session Sync + Playlist UI
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, getDocs, setDoc, deleteDoc, collection, query, where, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  var auth = app ? getAuth(app) : null;
  var db = app ? getFirestore(app) : null;
  if (!auth || !db) return;

  var HISTORY_KEY = "physiotrack:sessions";
  var patientNameMap = {};
  var allPatientsList = [];
  var latestSnapshotDocs = [];
  var currentUserObj = null;
  var isClinician = false;
  var nextExercisePayload = null;

  var css = document.createElement("style");
  css.textContent =
    ".pt-prog-card{margin-top:16px}" +
    ".pt-week-strip{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin:12px 0}" +
    ".pt-day-pill{background:var(--navy);border:1px solid var(--line);border-radius:12px;padding:7px 2px;display:flex;flex-direction:column;align-items:center;gap:5px;font-size:.76rem;font-weight:700;color:var(--muted)}" +
    ".pt-day-pill .pt-day-dot{width:24px;height:24px;border-radius:50%;border:1.5px solid var(--line);display:grid;place-items:center;font-size:.72rem;color:transparent}" +
    ".pt-day-pill.done{background:var(--teal);border-color:var(--teal);color:#042622}" +
    ".pt-day-pill.done .pt-day-dot{background:#042622;border-color:#042622;color:var(--teal)}" +
    ".pt-day-pill.today{border:1.5px solid var(--teal);box-shadow:0 0 12px rgba(45,212,191,.22);color:var(--text)}" +
    ".pt-day-pill.today .pt-day-dot{border-color:var(--teal)}" +
    ".pt-day-pill.today.done{background:rgba(45,212,191,.16);color:var(--teal)}" +
    ".pt-day-pill.today.done .pt-day-dot{background:var(--teal);border-color:var(--teal);color:#042622}" +
    ".pt-day-sub{font-size:.62rem;line-height:1;height:9px;color:var(--teal)}" +

    ".pt-hero-box{display:flex;align-items:center;gap:14px;background:var(--navy);border:1px solid var(--line);border-radius:14px;padding:14px;margin:10px 0 16px}" +
    ".pt-ring-wrap{position:relative;width:78px;height:78px;flex-shrink:0;display:grid;place-items:center}" +
    ".pt-ring-wrap svg{width:78px;height:78px;transform:rotate(-90deg)}" +
    ".pt-ring-bg{fill:none;stroke:rgba(255,255,255,.08);stroke-width:7}" +
    ".pt-ring-fg{fill:none;stroke:var(--teal);stroke-width:7;stroke-linecap:round;transition:stroke-dashoffset .35s ease;filter:drop-shadow(0 0 6px rgba(45,212,191,.45))}" +
    ".pt-ring-text{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}" +
    ".pt-ring-pct{font-size:1.05rem;font-weight:800;color:var(--text);line-height:1.1}" +
    ".pt-ring-sub{font-size:.64rem;color:var(--muted)}" +
    ".pt-hero-info{flex:1;min-width:0}" +
    ".pt-hero-title{font-weight:800;font-size:1rem;margin:0 0 2px}" +
    ".pt-hero-eta{font-size:.82rem;color:var(--muted);margin:0 0 8px}" +
    ".pt-hero-btn{min-height:38px!important;font-size:.85rem!important;padding:0 12px!important}" +

    ".pt-timeline{display:flex;flex-direction:column;gap:12px;margin-top:8px}" +
    ".pt-step-row{display:flex;gap:12px;align-items:stretch}" +
    ".pt-step-rail{display:flex;flex-direction:column;align-items:center;width:28px;flex-shrink:0}" +
    ".pt-step-num{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:.8rem;font-weight:800;background:var(--navy);border:1.5px solid var(--line);color:var(--muted);flex-shrink:0}" +
    ".pt-step-line{width:2px;flex:1;background:var(--line);margin-top:4px;min-height:14px}" +
    ".pt-step-row:last-child .pt-step-line{display:none}" +
    ".pt-step-row.is-done .pt-step-num{background:#34d399;border-color:#34d399;color:#042622}" +
    ".pt-step-row.is-done .pt-step-line{background:#34d399}" +
    ".pt-step-row.is-next .pt-step-num{border-color:var(--teal);color:var(--teal);box-shadow:0 0 10px rgba(45,212,191,.35)}" +

    ".pt-step-card{flex:1;background:var(--navy);border:1px solid var(--line);border-radius:14px;padding:12px;transition:border-color .2s,box-shadow .2s}" +
    ".pt-step-row.is-done .pt-step-card{border-color:rgba(52,211,153,.3);background:rgba(52,211,153,.05)}" +
    ".pt-step-row.is-next .pt-step-card{border:1.5px solid var(--teal);box-shadow:0 0 18px rgba(45,212,191,.16);background:rgba(45,212,191,.06)}" +
    ".pt-step-row.is-upcoming .pt-step-card{opacity:.82}" +
    ".pt-step-top{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}" +
    ".pt-status-pill{font-size:.7rem;font-weight:800;letter-spacing:.03em;padding:3px 9px;border-radius:99px;text-transform:uppercase}" +
    ".pt-status-pill.done{background:rgba(52,211,153,.18);color:#34d399}" +
    ".pt-status-pill.next{background:rgba(45,212,191,.18);color:var(--teal)}" +
    ".pt-status-pill.upcoming{background:rgba(255,255,255,.07);color:var(--muted)}" +
    ".pt-stretch-tag{font-size:.68rem;font-weight:700;padding:2px 8px;border-radius:99px;background:rgba(56,189,248,.16);color:#38bdf8;border:1px solid rgba(56,189,248,.35)}" +
    ".pt-step-title{font-weight:700;font-size:.98rem;margin-bottom:3px}" +
    ".pt-step-meta{color:var(--muted);font-size:.83rem}" +
    ".pt-step-note{color:var(--amber);font-size:.82rem;margin-top:6px}" +
    ".pt-step-actions{display:flex;gap:8px;margin-top:10px}" +
    ".pt-step-actions button{min-height:40px;font-size:.88rem}" +

    ".pt-share-details{margin-top:16px;border-top:1px solid var(--line);padding-top:10px}" +
    ".pt-share-details summary{cursor:pointer;font-size:.84rem;color:var(--muted);text-align:center}" +
    ".pt-uid-pill{display:flex;justify-content:space-between;align-items:center;gap:8px;background:var(--navy);border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-top:8px;font-size:.82rem}" +
    ".pt-uid-pill code{color:var(--teal);font-weight:700;word-break:break-all}" +
    ".pt-uid-pill button{width:auto!important;min-height:32px;padding:0 10px;font-size:.78rem}" +
    ".pt-rx-form{margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid var(--line)}" +
    ".pt-rx-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}" +
    ".pt-rx-form input,.pt-rx-form select{width:100%;min-height:44px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:.94rem}" +
    ".pt-link-box{background:rgba(10,22,40,.65);border:1px dashed var(--line);border-radius:10px;padding:10px;margin:8px 0}" +
    "@media(max-width:480px){.pt-rx-grid{grid-template-columns:1fr}}";
  document.head.appendChild(css);

  var EXERCISE_CATALOG = {
    "Shoulder": ["Shoulder flexion (arm forward)", "Shoulder abduction (arm to side)", "Scaption (arm at 45° angle)", "Overhead reach (both arms)", "Shoulder extension (arm behind)", "Wall slide / overhead press", "Front raise (to shoulder height)", "Lateral raise (to shoulder height)"],
    "Elbow & Forearm": ["Elbow flexion (bicep curl)", "Elbow extension (straightening)", "Overhead triceps extension", "Hammer curl (neutral grip)", "Shoulder-height elbow bend"],
    "Hip & Pelvis": ["Hip flexion (standing knee raise)", "High knee march", "Hip abduction (leg to side)", "Hip extension (leg behind)", "Standing hip hinge (good morning)", "Glute bridge (floor side view)", "Straight leg raise (lying)"],
    "Knee & Ankle": ["Knee flexion (standing hamstring curl)", "Seated knee extension", "Terminal knee extension (TKE)", "Heel slide (lying knee bend)", "Step-up knee drive", "Standing calf raise", "Seated ankle plantarflexion"],
    "Squats & Lunges": ["Mini squat (shallow)", "Bodyweight squat (parallel)", "Chair sit-to-stand", "Wall sit transition", "Forward lunge", "Reverse lunge", "Split squat", "Sumo / wide squat"],
    "Trunk & Spine": ["Standing trunk forward bend", "Standing back extension", "Standing side bend", "Trunk lateral reach", "Bird-dog hip & knee extend", "Cat-cow pelvic/trunk tilt", "Supine crunch / curl-up"],
    "Upper Back & Posture": ["Shoulder blade squeeze (row)", "Y-raise (lower trapezius)", "W-to-Y overhead press", "Postural chest opener"],
    "Balance & Mobility": ["Single-leg knee lift hold", "Dynamic hamstring sweep", "Jumping jack arm raise", "Step-back reach overhead"],
    "Stretching & Mobility": [
      "Upper Trapezius Neck Stretch (Stretch)",
      "Cross-Body Posterior Shoulder Stretch (Stretch)",
      "Overhead Triceps & Lat Stretch (Stretch)",
      "Wall / Doorway Pectoralis Stretch (Stretch)",
      "Standing Hamstring Stretch (Stretch)",
      "Standing Quadriceps Stretch (Stretch)",
      "Hip Flexor Lunge Stretch (Stretch)",
      "Standing Calf (Gastrocnemius) Wall Stretch (Stretch)"
    ]
  };

  function uid() {
    return (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random().toString(16).slice(2);
  }

  function extractExplicitName(data) {
    if (!data || typeof data !== "object") return "";
    var nested = data.profile || data.user || data.details || {};
    var combinedFirstLast = [
      data.firstName || nested.firstName || "",
      data.lastName || nested.lastName || ""
    ].join(" ").trim();

    var raw = (
      data.name ||
      data.fullName ||
      data.displayName ||
      data.patientName ||
      data.userName ||
      data.username ||
      nested.name ||
      nested.fullName ||
      nested.displayName ||
      combinedFirstLast ||
      ""
    ).trim();

    if (raw && !/^patient\s*\(/i.test(raw)) return raw;

    var email = (data.email || data.patientEmail || nested.email || "").trim();
    if (email && email.indexOf("@") !== -1) {
      var prefix = email.split("@")[0].replace(/[._-]+/g, " ");
      return prefix.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    }
    return "";
  }

  function formatReadableName(data, fallbackId) {
    var explicit = extractExplicitName(data);
    if (explicit) return explicit;
    return "Patient (" + String(fallbackId).slice(0, 6) + ")";
  }

  function getSessionHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); }
    catch (e) { return []; }
  }

  // =========================================================================
  // CLOUD SESSION SYNC (LOCALSTORAGE <-> FIRESTORE `sessions`)
  // =========================================================================
  function sessionFingerprint(s) {
    return [
      s.date || "",
      s.time || "",
      (s.exercise || "").trim().toLowerCase(),
      s.side || "",
      String(s.reps || "")
    ].join("|");
  }

  async function pushLocalSessionsToCloud(user) {
    if (!user || isClinician) return;
    var localList = getSessionHistory();
    if (!localList.length) return;

    for (var i = 0; i < Math.min(localList.length, 40); i++) {
      var s = localList[i];
      if (!s || !s.exercise) continue;
      var safeDocId = user.uid + "_" + sessionFingerprint(s).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
      setDoc(doc(db, "sessions", safeDocId), {
        userId: user.uid,
        patientId: user.uid,
        patientName: user.displayName || formatReadableName(null, user.uid),
        date: s.date || new Date().toLocaleDateString(),
        time: s.time || "",
        exercise: s.exercise,
        side: s.side || "Right",
        reps: s.reps || 0,
        goal: s.goal || 10,
        maxAngle: s.maxAngle || "",
        quality: s.quality || 100,
        syncedAt: new Date().toISOString()
      }, { merge: true }).catch(function () {});
    }
  }

  function mergeCloudSessionsIntoLocal(cloudSessions) {
    var localList = getSessionHistory();
    var seen = new Set(localList.map(sessionFingerprint));
    var added = false;

    cloudSessions.forEach(function (cs) {
      var fp = sessionFingerprint(cs);
      if (!seen.has(fp) && cs.exercise) {
        seen.add(fp);
        localList.push({
          date: cs.date || "",
          time: cs.time || "",
          exercise: cs.exercise,
          side: cs.side || "Right",
          reps: cs.reps || 0,
          goal: cs.goal || 10,
          maxAngle: cs.maxAngle || "",
          quality: cs.quality || 100
        });
        added = true;
      }
    });

    if (added) {
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(localList.slice(0, 120)));
      } catch (e) {}
    }
  }

  function normalizeExerciseKey(name) {
    return String(name || "")
      .replace(/\s*\(Stretch\)\s*$/i, "")
      .trim()
      .toLowerCase();
  }

  function getTodayCompletedSet() {
    var done = new Set();
    var todayStr = new Date().toLocaleDateString();
    getSessionHistory().forEach(function (s) {
      if (s && s.date === todayStr && s.exercise) {
        done.add(normalizeExerciseKey(s.exercise));
      }
    });
    return done;
  }

  function renderWeekStrip() {
    var stripEl = document.getElementById("ptWeekStrip");
    if (!stripEl) return;

    var activeDates = new Set();
    getSessionHistory().forEach(function (s) {
      if (s && s.date) activeDates.add(s.date);
    });

    var labels = ["M", "T", "W", "T", "F", "S", "S"];
    var now = new Date();
    var dayOfWeek = now.getDay();
    var diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    var monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
    var todayStr = now.toLocaleDateString();

    var html = "";
    for (var i = 0; i < 7; i++) {
      var d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      var dStr = d.toLocaleDateString();
      var isToday = dStr === todayStr;
      var isDone = activeDates.has(dStr);
      var cls = "pt-day-pill" + (isDone ? " done" : "") + (isToday ? " today" : "");

      html +=
        '<div class="' + cls + '">' +
          '<span>' + labels[i] + '</span>' +
          '<div class="pt-day-dot">' + (isDone ? "✓" : "") + '</div>' +
          '<span class="pt-day-sub">' + (isToday ? "Today" : "") + '</span>' +
        '</div>';
    }
    stripEl.innerHTML = html;
  }

  // =========================================================================
  // 1. SAFE LOAD EXERCISE HANDLER (ROUTES BOTH STRENGTH & STRETCHING)
  // =========================================================================
  function isStretchExercise(name) {
    return /\(Stretch\)/i.test(String(name || "")) ||
      EXERCISE_CATALOG["Stretching & Mobility"].some(function (s) {
        return normalizeExerciseKey(s) === normalizeExerciseKey(name);
      });
  }

  function loadAssignedExercise(exName, sideLabel, repsOrHoldGoal) {
    // Route stretching prescriptions directly to `stretch.js`
    if (isStretchExercise(exName)) {
      if (window.PT_ui && typeof window.PT_ui.switchTab === "function") {
        window.PT_ui.switchTab("exercise");
      } else {
        var exTab = document.querySelector('.pt-nav button[data-tab="exercise"]');
        if (exTab) exTab.click();
      }
      if (window.PT_stretch && typeof window.PT_stretch.loadStretch === "function") {
        window.PT_stretch.loadStretch(exName, sideLabel, repsOrHoldGoal);
      }
      return true;
    }

    var catSel = document.getElementById("category");
    var exSel = document.getElementById("exercise");
    var sideSel = document.getElementById("side");
    var targetSel = document.getElementById("target");
    if (!catSel || !exSel) return false;

    var rawName = (exName || "").indexOf(" — ") !== -1 ? exName.split(" — ")[1] : exName;
    var cleanTarget = (rawName || "").trim().toLowerCase();
    var matchedCat = null;
    var matchedExVal = null;

    var cats = Array.from(catSel.options).map(function (o) { return o.value; });
    for (var i = 0; i < cats.length; i++) {
      catSel.value = cats[i];
      catSel.dispatchEvent(new Event("change"));

      var opts = Array.from(exSel.options);
      var exact = opts.find(function (o) { return o.textContent.trim().toLowerCase() === cleanTarget; });
      var partial = opts.find(function (o) {
        var t = o.textContent.trim().toLowerCase();
        var base = t.split(" (")[0];
        return t.indexOf(cleanTarget) !== -1 || (base.length > 3 && cleanTarget.indexOf(base) !== -1);
      });

      if (exact || partial) {
        matchedCat = cats[i];
        matchedExVal = (exact || partial).value;
        break;
      }
    }

    if (!matchedCat || matchedExVal === null) {
      alert("Exercise \"" + rawName + "\" was not found in the library.");
      return false;
    }

    catSel.value = matchedCat;
    catSel.dispatchEvent(new Event("change"));
    exSel.value = matchedExVal;
    exSel.dispatchEvent(new Event("change"));

    if (sideSel && sideLabel) {
      var isLeft = String(sideLabel).toLowerCase().indexOf("left") !== -1;
      sideSel.value = isLeft ? "0" : "1";
      sideSel.dispatchEvent(new Event("change"));
    }

    if (targetSel && repsOrHoldGoal) {
      var repNum = parseInt(repsOrHoldGoal, 10);
      if (repNum > 0) {
        var repStr = String(repNum);
        var hasOpt = Array.from(targetSel.options).some(function (o) { return o.value === repStr; });
        if (!hasOpt) {
          var customOpt = document.createElement("option");
          customOpt.value = repStr;
          customOpt.textContent = repStr + " reps";
          targetSel.appendChild(customOpt);
        }
        targetSel.value = repStr;
        targetSel.dispatchEvent(new Event("change"));
      }
    }

    var resetBtn = document.getElementById("resetBtn");
    if (resetBtn) resetBtn.click();

    if (window.PT_ui && typeof window.PT_ui.switchTab === "function") {
      window.PT_ui.switchTab("exercise");
    } else {
      var exTabBtn = document.querySelector('.pt-nav button[data-tab="exercise"]');
      if (exTabBtn) exTabBtn.click();
    }

    var msgEl = document.getElementById("msg");
    if (msgEl) {
      msgEl.textContent = "Loaded prescribed exercise: " + rawName;
      msgEl.className = "ok";
    }
    return true;
  }

  // =========================================================================
  // 2. PROGRAM CARD DOM
  // =========================================================================
  var progCard = document.createElement("div");
  progCard.className = "card pt-prog-card";
  progCard.innerHTML =
    '<h2 style="margin:0 0 2px;font-size:1.15rem" id="ptProgHeading">Daily Rehab Playlist</h2>' +
    '<p class="small" id="ptProgSub" style="margin-bottom:8px">Sign in to view exercises assigned by your physiotherapist.</p>' +

    '<div class="pt-week-strip" id="ptWeekStrip" style="display:none"></div>' +

    '<div class="pt-hero-box" id="ptHeroBox" style="display:none">' +
      '<div class="pt-ring-wrap">' +
        '<svg viewBox="0 0 80 80">' +
          '<circle class="pt-ring-bg" cx="40" cy="40" r="33"></circle>' +
          '<circle class="pt-ring-fg" id="ptRingCircle" cx="40" cy="40" r="33" stroke-dasharray="207.35" stroke-dashoffset="207.35"></circle>' +
        '</svg>' +
        '<div class="pt-ring-text">' +
          '<span class="pt-ring-pct" id="ptRingPct">0%</span>' +
          '<span class="pt-ring-sub" id="ptRingCount">0 of 0 Done</span>' +
        '</div>' +
      '</div>' +
      '<div class="pt-hero-info">' +
        '<div class="pt-hero-title">Rehabilitation Plan</div>' +
        '<p class="pt-hero-eta" id="ptHeroEta">~0 mins left</p>' +
        '<button type="button" id="ptStartNextBtn" class="main pt-hero-btn">▶ Start Next Exercise</button>' +
      '</div>' +
    '</div>' +

    '<div class="pt-rx-form" id="ptPhysioRxBox" style="display:none">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">' +
        '<span class="small" id="ptRosterStatus" style="margin:0;color:var(--teal)">Loading patients…</span>' +
        '<div style="display:flex;gap:6px">' +
          '<button type="button" id="ptRenamePatBtn" style="width:auto;min-height:32px;padding:0 10px;font-size:.78rem;display:none">✎ Set Name</button>' +
          '<button type="button" id="ptRefreshPatientsBtn" style="width:auto;min-height:32px;padding:0 10px;font-size:.78rem">↻ Refresh</button>' +
        '</div>' +
      '</div>' +
      '<div class="pt-rx-grid">' +
        '<div>' +
          '<label for="ptRxPatientSearch">Search Patient by Name</label>' +
          '<input id="ptRxPatientSearch" placeholder="Type name to filter…">' +
        '</div>' +
        '<div>' +
          '<label for="ptRxPatientSel">Select Patient</label>' +
          '<select id="ptRxPatientSel"><option value="">Loading patients…</option></select>' +
        '</div>' +
      '</div>' +
      '<details class="pt-link-box" id="ptAddPatientDetails">' +
        '<summary style="cursor:pointer;font-size:.83rem;color:var(--teal);font-weight:700">+ Add / Save New Patient Name</summary>' +
        '<div class="pt-rx-grid" style="margin-top:8px">' +
          '<div><label>Patient Full Name</label><input id="ptNewPatName" placeholder="e.g., Rahul Sharma"></div>' +
          '<div><label>Patient ID (from patient\'s app)</label><input id="ptNewPatUid" placeholder="Paste Patient ID"></div>' +
        '</div>' +
        '<button type="button" id="ptSaveNewPatBtn" style="min-height:38px;font-size:.86rem;border-color:var(--teal);color:var(--teal)">Save Patient Name</button>' +
      '</details>' +
      '<div class="pt-rx-grid">' +
        '<div><label for="ptRxCatSel">Exercise Category</label><select id="ptRxCatSel"></select></div>' +
        '<div><label for="ptRxExSel">Exercise / Stretch</label><select id="ptRxExSel"></select></div>' +
        '<div><label for="ptRxSide">Target Side</label><select id="ptRxSide"><option value="Right">Right Side</option><option value="Left">Left Side</option><option value="Both">Both Sides</option></select></div>' +
        '<div><label id="ptRxDosageLabel">Sets &times; Reps</label><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px"><input id="ptRxSets" type="number" value="3" min="1" max="10" placeholder="Sets"><input id="ptRxReps" type="number" value="10" min="1" max="60" placeholder="Reps"></div></div>' +
      '</div>' +
      '<div style="margin-bottom:8px"><label>Clinical Precautions / Cue Notes</label><input id="ptRxNotes" placeholder="e.g., Keep motion slow and controlled"></div>' +
      '<button type="button" id="ptRxAssignBtn" class="main full">Assign Exercise to Patient</button>' +
      '<p class="small" id="ptRxMsg"></p>' +
    '</div>' +

    '<h3 id="ptListHeader" style="margin:6px 0 4px;font-size:.96rem;color:var(--teal);display:none">Active Program</h3>' +
    '<div class="pt-timeline" id="ptProgList"></div>' +

    '<details class="pt-share-details" id="ptShareDetails" style="display:none">' +
      '<summary>Your Patient ID</summary>' +
      '<div class="pt-uid-pill">' +
        '<code id="ptMyUid"></code>' +
        '<button type="button" id="ptCopyUidBtn">Copy ID</button>' +
      '</div>' +
    '</details>';

  var wrap = document.querySelector(".wrap");
  if (wrap) wrap.appendChild(progCard);

  var ptPatientSel = document.getElementById("ptRxPatientSel");
  var ptPatientSearch = document.getElementById("ptRxPatientSearch");
  var rxCatSel = document.getElementById("ptRxCatSel");
  var rxExSel = document.getElementById("ptRxExSel");
  var renameBtn = document.getElementById("ptRenamePatBtn");

  Object.keys(EXERCISE_CATALOG).forEach(function (cat) {
    var opt = document.createElement("option");
    opt.value = cat; opt.textContent = cat;
    rxCatSel.appendChild(opt);
  });

  function updateRxExercises() {
    rxExSel.innerHTML = "";
    var isStretchCat = rxCatSel.value === "Stretching & Mobility";
    document.getElementById("ptRxDosageLabel").innerHTML = isStretchCat
      ? "Sets &times; Hold (sec)"
      : "Sets &times; Reps";
    document.getElementById("ptRxReps").value = isStretchCat ? "25" : "10";

    (EXERCISE_CATALOG[rxCatSel.value] || []).forEach(function (name) {
      var opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name.replace(/\s*\(Stretch\)\s*$/i, "");
      rxExSel.appendChild(opt);
    });
  }
  rxCatSel.addEventListener("change", updateRxExercises);
  updateRxExercises();

  function renderPatientDropdown(filterText) {
    var prevSelected = ptPatientSel.value;
    var q = (filterText || "").trim().toLowerCase();
    var filtered = allPatientsList.filter(function (p) {
      return !q || p.name.toLowerCase().indexOf(q) !== -1 || (p.email && p.email.toLowerCase().indexOf(q) !== -1) || p.id.toLowerCase().indexOf(q) !== -1;
    });

    ptPatientSel.innerHTML = "";
    if (!filtered.length) {
      ptPatientSel.innerHTML = '<option value="">No patients found — add below</option>';
      renameBtn.style.display = "none";
      renderProgramCards();
      return;
    }

    var defOpt = document.createElement("option");
    defOpt.value = "";
    defOpt.textContent = "-- Select Patient (" + filtered.length + ") --";
    ptPatientSel.appendChild(defOpt);

    filtered.forEach(function (p) {
      var opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.displayLabel;
      ptPatientSel.appendChild(opt);
    });

    if (q && filtered.length === 1) {
      ptPatientSel.value = filtered[0].id;
    } else if (prevSelected && filtered.some(function (p) { return p.id === prevSelected; })) {
      ptPatientSel.value = prevSelected;
    }
    renameBtn.style.display = ptPatientSel.value ? "inline-block" : "none";
    renderProgramCards();
  }

  ptPatientSearch.addEventListener("input", function () { renderPatientDropdown(ptPatientSearch.value); });
  ptPatientSel.addEventListener("change", function () {
    renameBtn.style.display = ptPatientSel.value ? "inline-block" : "none";
    renderProgramCards();
  });

  // =========================================================================
  // 3. DEEP NAME LOOKUP ACROSS COLLECTIONS
  // =========================================================================
  async function loadPatientMenu(physioUid) {
    var statusEl = document.getElementById("ptRosterStatus");
    if (statusEl) statusEl.textContent = "Resolving patient names…";

    var found = new Map();

    function upsertPatient(pId, data) {
      if (!pId || pId === physioUid) return;
      var role = ((data && (data.role || data.userType)) || "").toLowerCase();
      if (role === "physio" || role === "physiotherapist" || role === "clinician" || role === "doctor") return;

      var existing = found.get(pId);
      var explicitName = extractExplicitName(data);
      var emailStr = (data && (data.email || data.patientEmail)) || (existing && existing.email) || "";

      var resolvedName = explicitName || (existing && existing.hasRealName ? existing.name : "") || formatReadableName(null, pId);
      var hasRealName = Boolean(explicitName || (existing && existing.hasRealName));

      found.set(pId, {
        id: pId,
        name: resolvedName,
        email: emailStr,
        hasRealName: has
