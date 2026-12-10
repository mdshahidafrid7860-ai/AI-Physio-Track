// programs.js - Clinician Patient Selection by Name, Assigned Program & Load Exercise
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

  var css = document.createElement("style");
  css.textContent =
    ".pt-prog-card{margin-top:16px}" +
    ".pt-uid-bar{display:flex;justify-content:space-between;align-items:center;gap:8px;background:var(--navy);border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin:10px 0;font-size:.84rem}" +
    ".pt-uid-bar code{color:var(--teal);font-weight:700;word-break:break-all}" +
    ".pt-uid-bar button{width:auto!important;min-height:34px;padding:0 10px;font-size:.8rem}" +
    ".pt-prog-list{display:flex;flex-direction:column;gap:10px;margin-top:10px}" +
    ".pt-prog-item{background:var(--navy);border:1px solid var(--line);border-left:4px solid var(--teal);border-radius:12px;padding:12px}" +
    ".pt-prog-title{font-weight:700;font-size:.98rem}" +
    ".pt-prog-meta{color:var(--muted);font-size:.84rem;margin-top:4px}" +
    ".pt-prog-note{color:var(--amber);font-size:.83rem;margin-top:6px}" +
    ".pt-prog-actions{display:flex;gap:8px;margin-top:10px}" +
    ".pt-prog-actions button{min-height:40px;font-size:.88rem}" +
    ".pt-rx-form{margin-top:14px;padding-top:14px;border-top:1px solid var(--line)}" +
    ".pt-rx-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}" +
    ".pt-rx-form input,.pt-rx-form select{width:100%;min-height:44px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:.94rem}" +
    "@media(max-width:480px){.pt-rx-grid{grid-template-columns:1fr}}";
  document.head.appendChild(css);

  var patientNameMap = {}; // { [uid]: "Patient Full Name" }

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

  // =========================================================================
  // 1. RESILIENT LOAD EXERCISE HANDLER (EXACT + PARTIAL MATCH & TAB SWITCH)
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
  // 2. PROGRAM CARD UI (PATIENT VIEW + PT NAME-BASED PATIENT SELECTOR)
  // =========================================================================
  var progCard = document.createElement("div");
  progCard.className = "card pt-prog-card";
  progCard.innerHTML =
    '<h2 style="margin:0 0 4px;font-size:1.1rem">Assigned Rehabilitation Program</h2>' +
    '<p class="small" id="ptProgSub">Sign in to view exercises assigned by your physiotherapist.</p>' +
    '<div class="pt-uid-bar" id="ptUidBar" style="display:none">' +
      '<span>Your ID: <code id="ptMyUid"></code></span>' +
      '<button type="button" id="ptCopyUidBtn">Copy ID</button>' +
    '</div>' +
    '<div class="pt-prog-list" id="ptProgList"></div>' +

    // Clinician Prescription Form (Select Patient by Name)
    '<div class="pt-rx-form" id="ptPhysioRxBox" style="display:none">' +
      '<h3 style="margin:0 0 6px;font-size:1rem;color:var(--teal)">Assign Exercise to Patient (Clinician)</h3>' +
      '<div class="pt-rx-grid">' +
        '<div>' +
          '<label for="ptRxPatientSearch">Search Patient Name</label>' +
          '<input id="ptRxPatientSearch" placeholder="Type patient name to filter…">' +
        '</div>' +
        '<div>' +
          '<label for="ptRxPatientSel">Select Patient (by Name)</label>' +
          '<select id="ptRxPatientSel"><option value="">Loading patients…</option></select>' +
        '</div>' +
        '<div>' +
          '<label for="ptRxCatSel">Exercise Category</label>' +
          '<select id="ptRxCatSel"></select>' +
        '</div>' +
        '<div>' +
          '<label for="ptRxExSel">Select Exercise</label>' +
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
      '<div style="margin-bottom:8px"><label>Clinical Notes / Precautions</label><input id="ptRxNotes" placeholder="e.g., Pain-free range only, pause 2s at top"></div>' +
      '<button type="button" id="ptRxAssignBtn" class="main full">Assign Exercise to Patient</button>' +
      '<p class="small" id="ptRxMsg"></p>' +
    '</div>';

  var wrap = document.querySelector(".wrap");
  if (wrap) wrap.appendChild(progCard);

  var ptPatientSel = document.getElementById("ptRxPatientSel");
  var ptPatientSearch = document.getElementById("ptRxPatientSearch");
  var allPatientsList = []; // [{ id, name, email, displayLabel }]

  function renderPatientDropdown(filterText) {
    var q = (filterText || "").trim().toLowerCase();
    var filtered = allPatientsList.filter(function (p) {
      return !q || p.name.toLowerCase().indexOf(q) !== -1 || (p.email && p.email.toLowerCase().indexOf(q) !== -1);
    });

    ptPatientSel.innerHTML = "";
    if (!filtered.length) {
      ptPatientSel.innerHTML = '<option value="">No matching patients found</option>';
      return;
    }

    var placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "-- Select Patient (" + filtered.length + ") --";
    ptPatientSel.appendChild(placeholder);

    filtered.forEach(function (p) {
      var opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.displayLabel;
      ptPatientSel.appendChild(opt);
    });

    // Auto-select if search narrows down to 1 exact patient
    if (q && filtered.length === 1) {
      ptPatientSel.value = filtered[0].id;
    }
  }

  ptPatientSearch.addEventListener("input", function () {
    renderPatientDropdown(ptPatientSearch.value);
  });

  // Build PT Category & Exercise dropdowns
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

  // Populate Patient Dropdown sorted alphabetically by Name
  async function loadPatientMenu(physioUid) {
    var found = new Map();
    var collectionsToCheck = ["users", "patients", "clinic_patients", "roles"];

    for (var i = 0; i < collectionsToCheck.length; i++) {
      try {
        var snap = await getDocs(collection(db, collectionsToCheck[i]));
        snap.forEach(function (d) {
          var data = d.data() || {};
          var pId = data.uid || data.patientUid || data.patientId || d.id;
          if (!pId || pId === physioUid) return;
          var role = (data.role || data.userType || "").toLowerCase();
          if (role === "physio" || role === "physiotherapist" || role === "clinician") return;

          var cleanName = formatReadableName(data, pId);
          var existing = found.get(pId);
          // Prefer real name over email-derived fallback
          if (!existing || (data.name || data.displayName || data.fullName)) {
            var emailStr = data.email || (existing && existing.email) || "";
            found.set(pId, {
              id: pId,
              name: cleanName,
              email: emailStr,
              displayLabel: emailStr && cleanName.toLowerCase() !== emailStr.toLowerCase()
                ? cleanName + " — " + emailStr
                : cleanName
            });
            patientNameMap[pId] = cleanName;
          }
        });
      } catch (e) {}
    }

    allPatientsList = Array.from(found.values()).sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });
    renderPatientDropdown(ptPatientSearch.value);
  }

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
    var pName = patientNameMap[pUid] || (ptPatientSel.selectedOptions[0] ? ptPatientSel.selectedOptions[0].textContent.split(" — ")[0] : "Patient");
    var exName = rxExSel.value;
    var side = document.getElementById("ptRxSide").value;
    var sets = parseInt(document.getElementById("ptRxSets").value, 10) || 3;
    var reps = parseInt(document.getElementById("ptRxReps").value, 10) || 10;
    var notes = document.getElementById("ptRxNotes").value.trim();
    var msg = document.getElementById("ptRxMsg");

    if (!pUid) {
      msg.textContent = "Please select a patient by name from the dropdown.";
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
        assignedAt: new Date().toISOString()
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
  // 3. REAL-TIME FIRESTORE SYNC (DISPLAYS PATIENT NAMES ON ASSIGNED CARDS)
  // =========================================================================
  var unsubPrograms = null;

  async function checkIsPhysio(user) {
    var rolePaths = [
      doc(db, "roles", user.uid),
      doc(db, "users", user.uid)
    ];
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
    var subEl = document.getElementById("ptProgSub");
    var uidBar = document.getElementById("ptUidBar");
    var listEl = document.getElementById("ptProgList");
    var rxBox = document.getElementById("ptPhysioRxBox");

    if (unsubPrograms) { unsubPrograms(); unsubPrograms = null; }

    if (!user) {
      subEl.textContent = "Sign in to view exercises assigned by your physiotherapist.";
      uidBar.style.display = "none";
      rxBox.style.display = "none";
      listEl.innerHTML = "";
      return;
    }

    var isPhysio = await checkIsPhysio(user);
    rxBox.style.display = isPhysio ? "block" : "none";
    uidBar.style.display = isPhysio ? "none" : "flex";
    document.getElementById("ptMyUid").textContent = user.uid;
    subEl.textContent = isPhysio
      ? "Select a patient by name below to prescribe exercises."
      : "Tap Load Exercise to configure the camera tracker automatically.";

    if (isPhysio) {
      await loadPatientMenu(user.uid);
    }

    unsubPrograms = onSnapshot(collection(db, "programs"), function (snap) {
      var cards = [];

      snap.docs.forEach(function (d) {
        var item = d.data() || {};
        var targetPatient = item.patientId || item.patientUid || item.userId || d.id;
        var assignedBy = item.physioId || item.clinicianId || "";

        var isForThisPatient = targetPatient === user.uid;
        var isByThisPhysio = isPhysio && (assignedBy === user.uid || !assignedBy);

        if (!isForThisPatient && !isByThisPhysio) return;

        var resolvedPatientName = item.patientName || patientNameMap[targetPatient] || ("Patient (" + String(targetPatient).slice(0, 6) + ")");

        if (Array.isArray(item.exercises)) {
          item.exercises.forEach(function (exObj) {
            cards.push({
              docId: d.id,
              canDelete: false,
              patientName: resolvedPatientName,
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
            canDelete: isPhysio,
            patientName: resolvedPatientName,
            title: item.exercise || item.exerciseName || item.title || item.name || "Prescribed Exercise",
            side: item.side || "Right",
            reps: item.reps || 10,
            sets: item.sets || 3,
            notes: item.notes || ""
          });
        }
      });

      if (!cards.length) {
        listEl.innerHTML = '<p class="small">' + (isPhysio ? "No exercises assigned yet. Choose a patient by name below to assign exercises." : "No exercises assigned yet.") + '</p>';
        return;
      }

      listEl.innerHTML = cards.map(function (c) {
        var safeExAttr = c.title.replace(/"/g, "&quot;");
        return (
          '<div class="pt-prog-item">' +
            '<div class="pt-prog-title">' + c.title + '</div>' +
            '<div class="pt-prog-meta">' + c.sets + ' sets &times; ' + c.reps + ' reps &middot; ' + c.side + ' side' + (isPhysio ? ' &middot; Assigned to: <b>' + c.patientName + '</b>' : '') + '</div>' +
            (c.notes ? '<div class="pt-prog-note">Note: ' + c.notes + '</div>' : '') +
            '<div class="pt-prog-actions">' +
              '<button type="button" class="main pt-load-ex-btn" data-ex="' + safeExAttr + '" data-side="' + c.side + '" data-reps="' + c.reps + '">Load Exercise</button>' +
              (c.canDelete ? '<button type="button" class="danger pt-del-rx-btn" data-id="' + c.docId + '" style="width:auto;padding:0 12px">Remove</button>' : '') +
            '</div>' +
          '</div>'
        );
      }).join("");
    });
  });
})();
