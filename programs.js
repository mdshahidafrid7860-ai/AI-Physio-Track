// programs.js - Clinician Exercise Prescription & Patient Assigned Program Loader
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, deleteDoc, collection, query, where, onSnapshot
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
    ".pt-prog-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}" +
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

  function uid() {
    return (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random().toString(16).slice(2);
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

    var cleanTarget = (exName || "").trim().toLowerCase();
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
        return t.indexOf(cleanTarget) !== -1 || cleanTarget.indexOf(base) !== -1;
      });

      if (exact || partial) {
        matchedCat = cats[i];
        matchedExVal = (exact || partial).value;
        break;
      }
    }

    if (!matchedCat || matchedExVal === null) {
      alert("Exercise \"" + exName + "\" was not found in the exercise library.");
      return false;
    }

    // Apply Category & Exercise
    catSel.value = matchedCat;
    catSel.dispatchEvent(new Event("change"));
    exSel.value = matchedExVal;
    exSel.dispatchEvent(new Event("change"));

    // Apply Side (Right = "1", Left = "0")
    if (sideSel && sideLabel) {
      var isLeft = String(sideLabel).toLowerCase().indexOf("left") !== -1;
      sideSel.value = isLeft ? "0" : "1";
      sideSel.dispatchEvent(new Event("change"));
    }

    // Apply Rep Goal (supports standard or custom rep counts)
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

    // Reset previous reps & jump to Exercise tab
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
      msgEl.textContent = "Loaded prescribed exercise: " + exName;
      msgEl.className = "ok";
    }
    return true;
  }

  // =========================================================================
  // 2. PROGRAM CARD UI (PATIENT ASSIGNED LIST + PHYSIO PRESCRIPTION PANEL)
  // =========================================================================
  var progCard = document.createElement("div");
  progCard.className = "card pt-prog-card";
  progCard.innerHTML =
    '<h2 style="margin:0 0 4px;font-size:1.1rem">Assigned Rehabilitation Program</h2>' +
    '<p class="small" id="ptProgSub">Sign in to view exercises assigned by your physiotherapist.</p>' +
    '<div class="pt-uid-bar" id="ptUidBar" style="display:none">' +
      '<span>Your Patient ID: <code id="ptMyUid"></code></span>' +
      '<button type="button" id="ptCopyUidBtn">Copy ID</button>' +
    '</div>' +
    '<div class="pt-prog-list" id="ptProgList"></div>' +

    // Clinician Prescription Form (visible only to users with role === "physio")
    '<div class="pt-rx-form" id="ptPhysioRxBox" style="display:none">' +
      '<h3 style="margin:0 0 6px;font-size:1rem;color:var(--teal)">Assign Exercise to Patient (Clinician)</h3>' +
      '<div class="pt-rx-grid">' +
        '<div><label>Patient UID</label><input id="ptRxPatientUid" placeholder="Paste patient ID here"></div>' +
        '<div><label>Select Exercise</label><select id="ptRxExSelect"></select></div>' +
        '<div><label>Target Side</label><select id="ptRxSide"><option value="Right">Right Side</option><option value="Left">Left Side</option><option value="Both">Both Sides</option></select></div>' +
        '<div><label>Sets &times; Reps</label><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px"><input id="ptRxSets" type="number" value="3" min="1" max="10" placeholder="Sets"><input id="ptRxReps" type="number" value="10" min="1" max="50" placeholder="Reps"></div></div>' +
      '</div>' +
      '<div style="margin-bottom:8px"><label>Clinical Notes / Precautions</label><input id="ptRxNotes" placeholder="e.g., Pain-free range only, pause 2s at top"></div>' +
      '<button type="button" id="ptRxAssignBtn" class="main full">Assign Exercise to Patient</button>' +
      '<p class="small" id="ptRxMsg"></p>' +
    '</div>';

  var wrap = document.querySelector(".wrap");
  if (wrap) wrap.appendChild(progCard);

  // Populate clinician exercise dropdown from main library
  function populateClinicianExercises() {
    var rxSel = document.getElementById("ptRxExSelect");
    var catSel = document.getElementById("category");
    var exSel = document.getElementById("exercise");
    if (!rxSel || !catSel || !exSel || rxSel.options.length > 0) return;

    var origCat = catSel.value;
    Array.from(catSel.options).forEach(function (cOpt) {
      catSel.value = cOpt.value;
      catSel.dispatchEvent(new Event("change"));
      Array.from(exSel.options).forEach(function (eOpt) {
        var opt = document.createElement("option");
        opt.value = eOpt.textContent;
        opt.textContent = cOpt.value + " — " + eOpt.textContent;
        rxSel.appendChild(opt);
      });
    });
    catSel.value = origCat;
    catSel.dispatchEvent(new Event("change"));
  }
  setTimeout(populateClinicianExercises, 300);

  // Copy Patient UID button
  document.getElementById("ptCopyUidBtn").addEventListener("click", function () {
    var code = document.getElementById("ptMyUid").textContent;
    if (navigator.clipboard && code) {
      navigator.clipboard.writeText(code);
      this.textContent = "Copied!";
      var btn = this;
      setTimeout(function () { btn.textContent = "Copy ID"; }, 1800);
    }
  });

  // Delegate clicks on "Load Exercise" and "Remove" buttons inside the assigned list
  progCard.addEventListener("click", async function (e) {
    var loadBtn = e.target.closest(".pt-load-ex-btn");
    if (loadBtn) {
      var exName = loadBtn.getAttribute("data-ex") || "";
      var side = loadBtn.getAttribute("data-side") || "Right";
      var reps = loadBtn.getAttribute("data-reps") || "10";
      loadAssignedExercise(exName, side, reps);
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

  // Clinician Assign Exercise button
  document.getElementById("ptRxAssignBtn").addEventListener("click", async function () {
    if (!auth.currentUser) return;
    var pUid = document.getElementById("ptRxPatientUid").value.trim();
    var exName = document.getElementById("ptRxExSelect").value;
    var side = document.getElementById("ptRxSide").value;
    var sets = parseInt(document.getElementById("ptRxSets").value, 10) || 3;
    var reps = parseInt(document.getElementById("ptRxReps").value, 10) || 10;
    var notes = document.getElementById("ptRxNotes").value.trim();
    var msg = document.getElementById("ptRxMsg");

    if (!pUid) {
      msg.textContent = "Please paste the patient's UID first.";
      msg.style.color = "var(--red)";
      return;
    }

    try {
      await setDoc(doc(db, "programs", uid()), {
        patientId: pUid,
        physioId: auth.currentUser.uid,
        exercise: exName,
        side: side,
        sets: sets,
        reps: reps,
        notes: notes,
        assignedAt: new Date().toISOString()
      });
      msg.textContent = "Assigned \"" + exName + "\" to patient!";
      msg.style.color = "var(--teal)";
      document.getElementById("ptRxNotes").value = "";
    } catch (err) {
      msg.textContent = "Error assigning exercise: " + err.message;
      msg.style.color = "var(--red)";
    }
  });

  // =========================================================================
  // 3. REAL-TIME FIRESTORE SYNC FOR ASSIGNED PROGRAMS & PHYSIO ROLE
  // =========================================================================
  var unsubPrograms = null;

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

    uidBar.style.display = "flex";
    document.getElementById("ptMyUid").textContent = user.uid;
    subEl.textContent = "Tap Load Exercise to configure the camera tracker automatically.";

    // Check if current user is a Physiotherapist
    var isPhysio = false;
    try {
      var roleSnap = await getDoc(doc(db, "roles", user.uid));
      isPhysio = roleSnap.exists() && roleSnap.data().role === "physio";
    } catch (e) {}
    rxBox.style.display = isPhysio ? "block" : "none";
    if (isPhysio) populateClinicianExercises();

    // Listen to programs assigned to this patient (or assigned by this physio)
    var q = isPhysio
      ? query(collection(db, "programs"), where("physioId", "==", user.uid))
      : query(collection(db, "programs"), where("patientId", "==", user.uid));

    unsubPrograms = onSnapshot(q, function (snap) {
      if (snap.empty) {
        listEl.innerHTML = '<p class="small">' + (isPhysio ? "No exercises assigned yet. Use the form below to prescribe exercises to a patient." : "No exercises assigned yet. Share your Patient ID above with your physiotherapist.") + '</p>';
        return;
      }

      listEl.innerHTML = snap.docs.map(function (d) {
        var item = d.data();
        var exTitle = item.exercise || item.name || "Prescribed Exercise";
        var sideVal = item.side || "Right";
        var repsVal = item.reps || 10;
        var setsVal = item.sets || 3;
        var safeExAttr = exTitle.replace(/"/g, "&quot;");

        return (
          '<div class="pt-prog-item">' +
            '<div class="pt-prog-top">' +
              '<div>' +
                '<div class="pt-prog-title">' + exTitle + '</div>' +
                '<div class="pt-prog-meta">' + setsVal + ' sets &times; ' + repsVal + ' reps &middot; ' + sideVal + ' side' + (isPhysio ? ' &middot; Patient: ' + (item.patientId || "").slice(0, 8) + '…' : '') + '</div>' +
              '</div>' +
            '</div>' +
            (item.notes ? '<div class="pt-prog-note">Note: ' + item.notes + '</div>' : '') +
            '<div class="pt-prog-actions">' +
              '<button type="button" class="main pt-load-ex-btn" data-ex="' + safeExAttr + '" data-side="' + sideVal + '" data-reps="' + repsVal + '">Load Exercise</button>' +
              (isPhysio ? '<button type="button" class="danger pt-del-rx-btn" data-id="' + d.id + '" style="width:auto;padding:0 12px">Remove</button>' : '') +
            '</div>' +
          '</div>'
        );
      }).join("");
    });
  });
})();
