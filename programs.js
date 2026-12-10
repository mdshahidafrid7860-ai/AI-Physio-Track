// programs.js - Clinician Patient Selection by Name (Multi-Source Discovery + Roster Linker)
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, getDocs, setDoc, deleteDoc, collection, onSnapshot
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

  var css = document.createElement("style");
  css.textContent =
    ".pt-prog-card{margin-top:16px}" +
    ".pt-daily-box{background:var(--navy);border:1px solid var(--line);border-radius:12px;padding:12px;margin:10px 0}" +
    ".pt-daily-top{display:flex;justify-content:space-between;align-items:center;font-size:.9rem;font-weight:700;margin-bottom:6px}" +
    ".pt-daily-top b{color:var(--teal)}" +
    ".pt-daily-bar{height:8px;background:var(--panel);border-radius:99px;overflow:hidden;border:1px solid var(--line)}" +
    ".pt-daily-bar i{display:block;height:100%;width:0%;background:var(--teal);transition:width .25s}" +
    ".pt-prog-list{display:flex;flex-direction:column;gap:10px;margin-top:10px}" +
    ".pt-prog-item{background:var(--navy);border:1px solid var(--line);border-left:4px solid var(--teal);border-radius:12px;padding:12px}" +
    ".pt-prog-item.done{border-left-color:#34d399;opacity:.92}" +
    ".pt-prog-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}" +
    ".pt-prog-title{font-weight:700;font-size:.98rem}" +
    ".pt-side-badge{font-size:.75rem;font-weight:700;padding:3px 9px;border-radius:99px;background:rgba(45,212,191,.14);color:var(--teal);border:1px solid rgba(45,212,191,.35);white-space:nowrap}" +
    ".pt-done-badge{font-size:.75rem;font-weight:700;padding:3px 9px;border-radius:99px;background:rgba(52,211,153,.18);color:#34d399;white-space:nowrap}" +
    ".pt-prog-meta{color:var(--muted);font-size:.84rem;margin-top:4px}" +
    ".pt-prog-note{color:var(--amber);font-size:.83rem;margin-top:6px}" +
    ".pt-prog-actions{display:flex;gap:8px;margin-top:10px}" +
    ".pt-prog-actions button{min-height:40px;font-size:.88rem}" +
    ".pt-share-details{margin-top:14px;border-top:1px solid var(--line);padding-top:10px}" +
    ".pt-share-details summary{cursor:pointer;font-size:.84rem;color:var(--muted)}" +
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
    "Balance & Mobility": ["Single-leg knee lift hold", "Dynamic hamstring sweep", "Jumping jack arm raise", "Step-back reach overhead"]
  };

  function uid() {
    return (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random().toString(16).slice(2);
  }

  function formatReadableName(data, fallbackId) {
    if (data) {
      var n = (data.name || data.fullName || data.displayName || data.patientName || "").trim();
      if (n) return n;
      if (data.email && data.email.indexOf("@") !== -1) {
        var prefix = data.email.split("@")[0].replace(/[._-]+/g, " ");
        return prefix.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      }
    }
    return "Patient (" + String(fallbackId).slice(0, 6) + ")";
  }

  function getTodayCompletedSet() {
    var done = new Set();
    var todayStr = new Date().toLocaleDateString();
    try {
      var list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      list.forEach(function (s) {
        if (s && s.date === todayStr && s.exercise) {
          done.add(s.exercise.trim().toLowerCase());
        }
      });
    } catch (e) {}
    return done;
  }

  // =========================================================================
  // 1. SAFE LOAD EXERCISE HANDLER
  // =========================================================================
  function loadAssignedExercise(exName, sideLabel, repsGoal) {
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
      var exact = opts.find(function (o) {
        return o.textContent.trim().toLowerCase() === cleanTarget;
      });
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

    if (targetSel && repsGoal) {
      var repNum = parseInt(repsGoal, 10);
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
  // 2. PROGRAM CARD UI
  // =========================================================================
  var progCard = document.createElement("div");
  progCard.className = "card pt-prog-card";
  progCard.innerHTML =
    '<h2 style="margin:0 0 4px;font-size:1.12rem" id="ptProgHeading">Assigned Rehabilitation Program</h2>' +
    '<p class="small" id="ptProgSub">Sign in to view exercises assigned by your physiotherapist.</p>' +

    '<div class="pt-daily-box" id="ptDailyBox" style="display:none">' +
      '<div class="pt-daily-top"><span>Today\'s Rehab Progress</span><b id="ptDailyCount">0 of 0 completed</b></div>' +
      '<div class="pt-daily-bar"><i id="ptDailyFill"></i></div>' +
    '</div>' +

    '<div class="pt-rx-form" id="ptPhysioRxBox" style="display:none">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">' +
        '<span class="small" id="ptRosterStatus" style="margin:0;color:var(--teal)">Loading patients…</span>' +
        '<button type="button" id="ptRefreshPatientsBtn" style="width:auto;min-height:32px;padding:0 10px;font-size:.78rem">↻ Refresh</button>' +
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
        '<summary style="cursor:pointer;font-size:.83rem;color:var(--teal);font-weight:700">+ Add / Save New Patient to My List</summary>' +
        '<div class="pt-rx-grid" style="margin-top:8px">' +
          '<div><label>Patient Full Name</label><input id="ptNewPatName" placeholder="e.g., Rahul Sharma"></div>' +
          '<div><label>Patient ID (from patient\'s app)</label><input id="ptNewPatUid" placeholder="Paste Patient ID"></div>' +
        '</div>' +
        '<button type="button" id="ptSaveNewPatBtn" style="min-height:38px;font-size:.86rem;border-color:var(--teal);color:var(--teal)">Save Patient to Dropdown</button>' +
      '</details>' +

      '<div class="pt-rx-grid">' +
        '<div>' +
          '<label for="ptRxCatSel">Exercise Category</label>' +
          '<select id="ptRxCatSel"></select>' +
        '</div>' +
        '<div>' +
          '<label for="ptRxExSel">Exercise</label>' +
          '<select id="ptRxExSel"></select>' +
        '</div>' +
        '<div>' +
          '<label for="ptRxSide">Target Side</label>' +
          '<select id="ptRxSide"><option value="Right">Right Side</option><option value="Left">Left Side</option><option value="Both">Both Sides</option></select>' +
        '</div>' +
        '<div>' +
          '<label>Sets &times; Reps</label>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' +
            '<input id="ptRxSets" type="number" value="3" min="1" max="10" placeholder="Sets">' +
            '<input id="ptRxReps" type="number" value="10" min="1" max="50" placeholder="Reps">' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="margin-bottom:8px"><label>Clinical Precautions / Cue Notes</label><input id="ptRxNotes" placeholder="e.g., Pain-free range only, pause 2s at top"></div>' +
      '<button type="button" id="ptRxAssignBtn" class="main full">Assign Exercise to Patient</button>' +
      '<p class="small" id="ptRxMsg"></p>' +
    '</div>' +

    '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">' +
      '<h3 id="ptListHeader" style="margin:0;font-size:.96rem;color:var(--teal);display:none">Active Program</h3>' +
    '</div>' +
    '<div class="pt-prog-list" id="ptProgList"></div>' +

    '<details class="pt-share-details" id="ptShareDetails" style="display:none">' +
      '<summary>Share ID with Physiotherapist</summary>' +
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

  Object.keys(EXERCISE_CATALOG).forEach(function (cat) {
    var opt = document.createElement("option");
    opt.value = cat; opt.textContent = cat;
    rxCatSel.appendChild(opt);
  });
  function updateRxExercises() {
    rxExSel.innerHTML = "";
    (EXERCISE_CATALOG[rxCatSel.value] || []).forEach(function (name) {
      var opt = document.createElement("option");
      opt.value = name; opt.textContent = name;
      rxExSel.appendChild(opt);
    });
  }
  rxCatSel.addEventListener("change", updateRxExercises);
  updateRxExercises();

  function renderPatientDropdown(filterText) {
    var prevSelected = ptPatientSel.value;
    var q = (filterText || "").trim().toLowerCase();
    var filtered = allPatientsList.filter(function (p) {
      return !q || p.name.toLowerCase().indexOf(q) !== -1 || (p.email && p.email.toLowerCase().indexOf(q) !== -1);
    });

    ptPatientSel.innerHTML = "";
    if (!filtered.length) {
      ptPatientSel.innerHTML = '<option value="">No patients found — use "+ Add / Save New Patient" below</option>';
      renderProgramCards();
      return;
    }

    var defOpt = document.createElement("option");
    defOpt.value = "";
    defOpt.textContent = "-- Select Patient by Name (" + filtered.length + ") --";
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
    renderProgramCards();
  }

  ptPatientSearch.addEventListener("input", function () {
    renderPatientDropdown(ptPatientSearch.value);
  });

  ptPatientSel.addEventListener("change", function () {
    renderProgramCards();
  });

  // =========================================================================
  // 3. MULTI-SOURCE PATIENT DISCOVERY (HANDLES FIRESTORE RULE RESTRICTIONS)
  // =========================================================================
  async function loadPatientMenu(physioUid) {
    var statusEl = document.getElementById("ptRosterStatus");
    if (statusEl) statusEl.textContent = "Loading patients…";

    var found = new Map();
    var hadPermissionBlock = false;

    function addCandidate(pId, data) {
      if (!pId || pId === physioUid) return;
      var role = ((data && (data.role || data.userType)) || "").toLowerCase();
      if (role === "physio" || role === "physiotherapist" || role === "clinician" || role === "doctor") return;

      var cleanName = formatReadableName(data, pId);
      var existing = found.get(pId);
      var hasExplicitName = data && (data.name || data.displayName || data.fullName || data.patientName);

      if (!existing || hasExplicitName) {
        var emailStr = (data && data.email) || (existing && existing.email) || "";
        found.set(pId, {
          id: pId,
          name: cleanName,
          email: emailStr,
          displayLabel: cleanName
        });
        patientNameMap[pId] = cleanName;
      }
    }

    // Source A: Clinician's saved personal roster (`physio_roster`)
    try {
      var rosterSnap = await getDocs(collection(db, "physio_roster"));
      rosterSnap.forEach(function (d) {
        var data = d.data() || {};
        if (!data.physioId || data.physioId === physioUid) {
          addCandidate(data.patientId || d.id, data);
        }
      });
    } catch (e) {}

    // Source B: Standard user/role/patient collections
    var topCollections = ["users", "roles", "patients", "clinic_patients"];
    for (var i = 0; i < topCollections.length; i++) {
      try {
        var snap = await getDocs(collection(db, topCollections[i]));
        snap.forEach(function (d) {
          var data = d.data() || {};
          addCandidate(data.uid || data.patientUid || data.patientId || d.id, data);
        });
      } catch (err) {
        if (err && err.code === "permission-denied") hadPermissionBlock = true;
      }
    }

    // Source C: Patients already present in `programs`, `sessions`, or `assessments`
    var activityCollections = ["programs", "sessions", "assessments", "messages"];
    for (var j = 0; j < activityCollections.length; j++) {
      try {
        var actSnap = await getDocs(collection(db, activityCollections[j]));
        actSnap.forEach(function (d) {
          var data = d.data() || {};
          var pId = data.patientId || data.patientUid || data.userId || data.uid;
          if (pId && pId !== physioUid) {
            addCandidate(pId, {
              patientName: data.patientName || data.userName || data.name,
              email: data.patientEmail || data.email
            });
          }
        });
      } catch (e) {}
    }

    // Disambiguate duplicate names with email
    var nameCounts = {};
    found.forEach(function (p) {
      var key = p.name.toLowerCase();
      nameCounts[key] = (nameCounts[key] || 0) + 1;
    });
    found.forEach(function (p) {
      if (nameCounts[p.name.toLowerCase()] > 1 && p.email) {
        p.displayLabel = p.name + " (" + p.email + ")";
      }
    });

    allPatientsList = Array.from(found.values()).sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });

    if (statusEl) {
      if (allPatientsList.length > 0) {
        statusEl.textContent = allPatientsList.length + " patient" + (allPatientsList.length === 1 ? "" : "s") + " loaded";
      } else if (hadPermissionBlock) {
        statusEl.textContent = "Firestore rules restrict listing all users — add your patient below once";
        document.getElementById("ptAddPatientDetails").open = true;
      } else {
        statusEl.textContent = "No patients registered yet — add a patient below";
        document.getElementById("ptAddPatientDetails").open = true;
      }
    }

    renderPatientDropdown(ptPatientSearch.value);
  }

  document.getElementById("ptRefreshPatientsBtn").addEventListener("click", function () {
    if (currentUserObj && isClinician) loadPatientMenu(currentUserObj.uid);
  });

  // Save a new patient (Name + ID) into clinician's roster so they appear in the dropdown by name
  document.getElementById("ptSaveNewPatBtn").addEventListener("click", async function () {
    if (!auth.currentUser) return;
    var pName = document.getElementById("ptNewPatName").value.trim();
    var pUid = document.getElementById("ptNewPatUid").value.trim();
    var msg = document.getElementById("ptRxMsg");

    if (!pName || !pUid) {
      msg.textContent = "Enter both Patient Full Name and Patient ID.";
      msg.style.color = "var(--red)";
      return;
    }

    try {
      await setDoc(doc(db, "physio_roster", auth.currentUser.uid + "_" + pUid), {
        physioId: auth.currentUser.uid,
        patientId: pUid,
        name: pName,
        addedAt: new Date().toISOString()
      });
      document.getElementById("ptNewPatName").value = "";
      document.getElementById("ptNewPatUid").value = "";
      document.getElementById("ptAddPatientDetails").open = false;
      await loadPatientMenu(auth.currentUser.uid);
      ptPatientSel.value = pUid;
      renderProgramCards();
      msg.textContent = "Saved " + pName + " to your patient list!";
      msg.style.color = "var(--teal)";
    } catch (err) {
      msg.textContent = "Could not save patient: " + err.message;
      msg.style.color = "var(--red)";
    }
  });

  // =========================================================================
  // 4. RENDER CARDS
  // =========================================================================
  function renderProgramCards() {
    var listEl = document.getElementById("ptProgList");
    var dailyBox = document.getElementById("ptDailyBox");
    var listHeader = document.getElementById("ptListHeader");
    if (!currentUserObj || !listEl) return;

    var selectedPatientId = isClinician ? ptPatientSel.value : currentUserObj.uid;
    var doneToday = getTodayCompletedSet();
    var cards = [];

    latestSnapshotDocs.forEach(function (d) {
      var item = d.data() || {};
      var targetPatient = item.patientId || item.patientUid || item.userId || d.id;
      var assignedBy = item.physioId || item.clinicianId || "";

      if (isClinician) {
        if (selectedPatientId) {
          if (targetPatient !== selectedPatientId) return;
        } else if (assignedBy && assignedBy !== currentUserObj.uid) {
          return;
        }
      } else {
        if (targetPatient !== currentUserObj.uid) return;
      }

      var resolvedName = item.patientName || patientNameMap[targetPatient] || formatReadableName(null, targetPatient);

      if (Array.isArray(item.exercises)) {
        item.exercises.forEach(function (exObj) {
          cards.push({
            docId: d.id,
            canDelete: false,
            patientName: resolvedName,
            title: exObj.exercise || exObj.name || "Prescribed Exercise",
            side: exObj.side || "Right",
            reps: exObj.reps || 10,
            sets: exObj.sets || 3,
            notes: exObj.notes || item.notes || ""
          });
        });
      } else {
        cards.push({
          docId: d.id,
          canDelete: isClinician,
          patientName: resolvedName,
          title: item.exercise || item.exerciseName || item.title || item.name || "Prescribed Exercise",
          side: item.side || "Right",
          reps: item.reps || 10,
          sets: item.sets || 3,
          notes: item.notes || ""
        });
      }
    });

    if (isClinician) {
      dailyBox.style.display = "none";
      listHeader.style.display = "block";
      listHeader.textContent = selectedPatientId
        ? "Prescribed Plan for " + (patientNameMap[selectedPatientId] || "Selected Patient") + " (" + cards.length + ")"
        : "All Assigned Exercises (" + cards.length + ")";
    } else {
      listHeader.style.display = "none";
      if (cards.length > 0) {
        dailyBox.style.display = "block";
        var completedCount = cards.filter(function (c) {
          return doneToday.has(c.title.trim().toLowerCase());
        }).length;
        document.getElementById("ptDailyCount").textContent = completedCount + " of " + cards.length + " exercises completed today";
        document.getElementById("ptDailyFill").style.width = Math.round((completedCount / cards.length) * 100) + "%";
      } else {
        dailyBox.style.display = "none";
      }
    }

    if (!cards.length) {
      listEl.innerHTML = '<p class="small">' + (
        isClinician
          ? (selectedPatientId ? "No exercises assigned to this patient yet." : "Select a patient above to prescribe or filter exercises.")
          : "No exercises assigned yet. Open \"Share ID with Physiotherapist\" below so your clinician can assign your plan."
      ) + '</p>';
      return;
    }

    listEl.innerHTML = cards.map(function (c) {
      var safeExAttr = c.title.replace(/"/g, "&quot;");
      var isDone = !isClinician && doneToday.has(c.title.trim().toLowerCase());
      var primaryBtnLabel = isClinician ? "Preview in Camera" : (isDone ? "Repeat Exercise" : "Load Exercise");

      return (
        '<div class="pt-prog-item' + (isDone ? ' done' : '') + '">' +
          '<div class="pt-prog-head">' +
            '<div class="pt-prog-title">' + c.title + '</div>' +
            '<div style="display:flex;gap:6px;align-items:center">' +
              (isDone ? '<span class="pt-done-badge">✓ Done</span>' : '') +
              '<span class="pt-side-badge">' + c.side + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="pt-prog-meta">' + c.sets + ' sets &times; ' + c.reps + ' reps' + (isClinician && !selectedPatientId ? ' &middot; Patient: <b>' + c.patientName + '</b>' : '') + '</div>' +
          (c.notes ? '<div class="pt-prog-note">Note: ' + c.notes + '</div>' : '') +
          '<div class="pt-prog-actions">' +
            '<button type="button" class="main pt-load-ex-btn" data-ex="' + safeExAttr + '" data-side="' + c.side + '" data-reps="' + c.reps + '">' + primaryBtnLabel + '</button>' +
            (c.canDelete ? '<button type="button" class="danger pt-del-rx-btn" data-id="' + c.docId + '" style="width:auto;padding:0 12px">Remove</button>' : '') +
          '</div>' +
        '</div>'
      );
    }).join("");
  }

  window.addEventListener("physiotrack:saved", renderProgramCards);

  document.getElementById("ptCopyUidBtn").addEventListener("click", function () {
    var code = document.getElementById("ptMyUid").textContent;
    if (navigator.clipboard && code) {
      navigator.clipboard.writeText(code);
      this.textContent = "Copied!";
      var btn = this;
      setTimeout(function () { btn.textContent = "Copy ID"; }, 1800);
    }
  });

  progCard.addEventListener("click", async function (e) {
    var loadBtn = e.target.closest(".pt-load-ex-btn");
    if (loadBtn) {
      loadAssignedExercise(
        loadBtn.getAttribute("data-ex") || "",
        loadBtn.getAttribute("data-side") || "Right",
        loadBtn.getAttribute("data-reps") || "10"
      );
      return;
    }
    var delBtn = e.target.closest(".pt-del-rx-btn");
    if (delBtn) {
      var docId = delBtn.getAttribute("data-id");
      if (docId && confirm("Remove this prescribed exercise?")) {
        await deleteDoc(doc(db, "programs", docId)).catch(function () {});
      }
    }
  });

  document.getElementById("ptRxAssignBtn").addEventListener("click", async function () {
    if (!auth.currentUser) return;
    var pUid = (ptPatientSel.value || "").trim();
    var pName = patientNameMap[pUid] || "Patient";
    var exName = rxExSel.value;
    var side = document.getElementById("ptRxSide").value;
    var sets = parseInt(document.getElementById("ptRxSets").value, 10) || 3;
    var reps = parseInt(document.getElementById("ptRxReps").value, 10) || 10;
    var notes = document.getElementById("ptRxNotes").value.trim();
    var msg = document.getElementById("ptRxMsg");

    if (!pUid) {
      msg.textContent = "Please select a patient by name first (or add one using '+ Add / Save New Patient').";
      msg.style.color = "var(--red)";
      return;
    }

    try {
      await setDoc(doc(db, "programs", uid()), {
        patientId: pUid,
        patientUid: pUid,
        userId: pUid,
        patientName: pName,
        physioId: auth.currentUser.uid,
        exercise: exName,
        side: side,
        sets: sets,
        reps: reps,
        notes: notes,
        createdAt: new Date().toISOString()
      });
      msg.textContent = "Assigned \"" + exName + "\" to " + pName + "!";
      msg.style.color = "var(--teal)";
      document.getElementById("ptRxNotes").value = "";
    } catch (err) {
      msg.textContent = "Error: " + err.message;
      msg.style.color = "var(--red)";
    }
  });

  // =========================================================================
  // 5. AUTH & REAL-TIME FIRESTORE LISTENER
  // =========================================================================
  var unsubPrograms = null;

  async function checkIsPhysio(user) {
    var rolePaths = [doc(db, "roles", user.uid), doc(db, "users", user.uid)];
    for (var i = 0; i < rolePaths.length; i++) {
      try {
        var snap = await getDoc(rolePaths[i]);
        if (snap.exists()) {
          var r = (snap.data().role || snap.data().userType || "").toLowerCase();
          if (r === "physio" || r === "physiotherapist" || r === "clinician" || r === "doctor") return true;
        }
      } catch (e) {}
    }
    return false;
  }

  onAuthStateChanged(auth, async function (user) {
    var headingEl = document.getElementById("ptProgHeading");
    var subEl = document.getElementById("ptProgSub");
    var shareDetails = document.getElementById("ptShareDetails");
    var rxBox = document.getElementById("ptPhysioRxBox");
    var listEl = document.getElementById("ptProgList");

    if (unsubPrograms) { unsubPrograms(); unsubPrograms = null; }
    currentUserObj = user;

    if (!user) {
      isClinician = false;
      headingEl.textContent = "Assigned Rehabilitation Program";
      subEl.textContent = "Sign in to view exercises assigned by your physiotherapist.";
      shareDetails.style.display = "none";
      rxBox.style.display = "none";
      document.getElementById("ptDailyBox").style.display = "none";
      document.getElementById("ptListHeader").style.display = "none";
      listEl.innerHTML = "";
      return;
    }

    isClinician = await checkIsPhysio(user);
    rxBox.style.display = isClinician ? "block" : "none";
    shareDetails.style.display = isClinician ? "none" : "block";
    document.getElementById("ptMyUid").textContent = user.uid;

    headingEl.textContent = isClinician ? "Clinician Prescription Console" : "Assigned Rehabilitation Program";
    subEl.textContent = isClinician
      ? "Select a patient by name to view or assign their rehabilitation exercises."
      : "Tap Load Exercise to launch camera-guided tracking automatically.";

    if (isClinician) {
      await loadPatientMenu(user.uid);
    }

    unsubPrograms = onSnapshot(collection(db, "programs"), function (snap) {
      latestSnapshotDocs = snap.docs;
      renderProgramCards();
    });
  });
})();
