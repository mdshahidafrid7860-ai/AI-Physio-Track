// programs.js - First-Time Safety/Consent Gate & Physiotherapist Prescribed Programs for AI PhysioTrack
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, getDocs, collection
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  if (!app) return;
  var auth = getAuth(app);
  var db = getFirestore(app);

  // Inject styling matching AI PhysioTrack's dark navy & teal palette
  var css = document.createElement("style");
  css.textContent =
    // Welcome & Safety Modal
    ".pt-onboard{position:fixed;inset:0;z-index:1500;background:rgba(10,22,40,.97);overflow:auto;display:flex;align-items:center;justify-content:center;padding:16px}" +
    ".pt-onboard-card{width:100%;max-width:460px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:20px;box-shadow:0 12px 32px rgba(0,0,0,.45)}" +
    ".pt-onboard-card h2{margin:0 0 8px;font-size:1.3rem;color:var(--teal)}" +
    ".pt-safety-box{background:rgba(248,113,113,.12);border:1px solid var(--red);border-radius:10px;padding:12px;margin:12px 0;font-size:.9rem;line-height:1.45}" +
    ".pt-safety-box b{color:var(--red);display:block;margin-bottom:4px}" +
    ".pt-info-list{margin:10px 0;padding-left:18px;color:var(--text);font-size:.9rem;line-height:1.5}" +
    ".pt-consent-chk{display:flex;gap:10px;align-items:flex-start;margin:14px 0;font-size:.86rem;color:var(--muted);cursor:pointer}" +
    ".pt-consent-chk input{margin-top:3px;flex:none;width:18px;height:18px}" +

    // Today's Program & Builder Cards
    ".pt-prog-card{margin-bottom:14px;border:1px solid var(--teal)}" +
    ".pt-prog-item{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px;border-radius:10px;background:var(--navy);border:1px solid var(--line);margin-top:8px}" +
    ".pt-prog-item.done{opacity:.65;border-color:var(--teal)}" +
    ".pt-prog-item.active{border-color:var(--amber);box-shadow:0 0 0 1px var(--amber)}" +
    ".pt-prog-meta{font-size:.82rem;color:var(--muted);margin-top:2px}" +
    ".pt-prog-btn{min-height:38px;padding:0 12px;font-size:.85rem;white-space:nowrap}" +
    ".pt-builder-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}" +
    ".pt-chip{display:inline-block;padding:2px 8px;border-radius:99px;font-size:.75rem;font-weight:700;background:rgba(45,212,191,.16);color:var(--teal)}";
  document.head.appendChild(css);

  var currentUser = null;
  var isPhysio = false;
  var progContainer = null;
  var activeProgram = null;
  var activeStepIdx = -1;
  var completedSets = {}; // key: stepIndex -> count of sets saved today

  function todayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function loadProgress(uid) {
    try {
      var raw = localStorage.getItem("physiotrack:prog_done:" + uid + ":" + todayKey());
      completedSets = raw ? JSON.parse(raw) : {};
    } catch (e) { completedSets = {}; }
  }

  function saveProgress(uid) {
    try {
      localStorage.setItem("physiotrack:prog_done:" + uid + ":" + todayKey(), JSON.stringify(completedSets));
    } catch (e) {}
  }

  // =========================================================================
  // 1. ONE-TIME WELCOME, SAFETY & INFORMED CONSENT SCREEN
  // =========================================================================
  async function checkAndShowWelcome(user, profileData) {
    var localKey = "physiotrack:welcome_ok:" + user.uid;
    var alreadyAccepted = false;
    try { if (localStorage.getItem(localKey) === "1") alreadyAccepted = true; } catch (e) {}
    if (profileData && profileData.safetyAcceptedAt) alreadyAccepted = true;
    if (alreadyAccepted) return;

    var overlay = document.createElement("div");
    overlay.className = "pt-onboard";
    overlay.innerHTML =
      '<div class="pt-onboard-card">' +
        '<h2>Welcome to AI PhysioTrack</h2>' +
        '<p class="small">Your guided home physiotherapy and posture movement assistant.</p>' +
        '<ul class="pt-info-list">' +
          '<li><b>How it works:</b> Place your device 2–3 metres away so your full body is visible. The camera tracks joint angles and counts your repetitions in real time.</li>' +
          '<li><b>Privacy first:</b> Camera video is processed live on your device and is <b>never recorded or uploaded</b>. Only your exercise counts, angles, and posture scores are shared with your physiotherapist.</li>' +
        '</ul>' +
        '<div class="pt-safety-box">' +
          '<b>Important Safety Warning</b>' +
          'Stop exercising immediately if you feel sharp pain, joint locking, dizziness, numbness, or unusual discomfort. Mild muscle stretch is normal, but pain is a signal to rest and consult your physiotherapist.' +
        '</div>' +
        '<label class="pt-consent-chk">' +
          '<input type="checkbox" id="ptWelcomeAgree">' +
          '<span>I have read the safety instructions, understand this app is a movement guide (not an emergency medical service), and consent to sharing my session results with my physiotherapist.</span>' +
        '</label>' +
        '<button id="ptWelcomeContinue" class="main full" disabled>I Understand &amp; Continue</button>' +
      '</div>';

    document.body.appendChild(overlay);

    var chk = document.getElementById("ptWelcomeAgree");
    var btn = document.getElementById("ptWelcomeContinue");
    chk.addEventListener("change", function () {
      btn.disabled = !chk.checked;
    });

    btn.addEventListener("click", async function () {
      btn.disabled = true;
      btn.textContent = "Saving...";
      var nowIso = new Date().toISOString();
      try { localStorage.setItem(localKey, "1"); } catch (e) {}
      try {
        await setDoc(doc(db, "profiles", user.uid), { safetyAcceptedAt: nowIso }, { merge: true });
      } catch (e) {}
      overlay.remove();
    });
  }

  // =========================================================================
  // 2A. PATIENT VIEW: "TODAY'S PROGRAM" GUIDED WORKFLOW
  // =========================================================================
  function selectExerciseInApp(item) {
    var catSel = document.getElementById("category");
    var exSel = document.getElementById("exercise");
    var sideSel = document.getElementById("side");
    var targetSel = document.getElementById("target");
    var resetBtn = document.getElementById("resetBtn");

    if (!catSel || !exSel) return;

    // 1. Set Category and trigger fillExercises()
    if (item.category) {
      catSel.value = item.category;
      catSel.dispatchEvent(new Event("change"));
    }

    // 2. Find matching Exercise option by name
    for (var i = 0; i < exSel.options.length; i++) {
      if (exSel.options[i].textContent === item.exercise) {
        exSel.selectedIndex = i;
        exSel.dispatchEvent(new Event("change"));
        break;
      }
    }

    // 3. Set Side ("auto", "1" Right, "0" Left)
    if (sideSel && item.side !== undefined) {
      sideSel.value = String(item.side);
      sideSel.dispatchEvent(new Event("change"));
    }

    // 4. Set Rep Goal (add option dynamically if custom rep count like 8 or 12)
    if (targetSel && item.reps) {
      var repStr = String(item.reps);
      var exists = Array.from(targetSel.options).some(function (o) { return o.value === repStr; });
      if (!exists) {
        var opt = document.createElement("option");
        opt.value = repStr;
        opt.textContent = repStr;
        targetSel.appendChild(opt);
      }
      targetSel.value = repStr;
      targetSel.dispatchEvent(new Event("change"));
    }

    if (resetBtn) resetBtn.click();
  }

  function renderPatientProgram(prog) {
    if (!progContainer) return;
    activeProgram = prog;

    if (!prog || !Array.isArray(prog.items) || !prog.items.length) {
      progContainer.innerHTML =
        '<h2>Today\'s Program</h2>' +
        '<p class="small">Your physiotherapist has not assigned a specific routine yet. You can choose any exercise below.</p>';
      return;
    }

    var totalSets = prog.items.reduce(function (sum, it) { return sum + (it.sets || 1); }, 0);
    var doneSetsCount = prog.items.reduce(function (sum, it, idx) {
      return sum + Math.min(it.sets || 1, completedSets[idx] || 0);
    }, 0);

    // Auto-select first incomplete exercise if none is active yet
    if (activeStepIdx < 0 || activeStepIdx >= prog.items.length) {
      activeStepIdx = prog.items.findIndex(function (it, idx) {
        return (completedSets[idx] || 0) < (it.sets || 1);
      });
    }

    var itemsHtml = prog.items.map(function (it, idx) {
      var setsTarget = it.sets || 1;
      var setsDone = Math.min(setsTarget, completedSets[idx] || 0);
      var isDone = setsDone >= setsTarget;
      var isCurrent = idx === activeStepIdx && !isDone;
      var sideLabel = it.side === "1" ? "Right" : (it.side === "0" ? "Left" : "Auto side");

      return (
        '<div class="pt-prog-item ' + (isDone ? "done" : (isCurrent ? "active" : "")) + '">' +
          '<div>' +
            '<div><b>' + (idx + 1) + '. ' + it.exercise + '</b></div>' +
            '<div class="pt-prog-meta">' +
              setsTarget + ' set(s) × ' + it.reps + ' reps · ' + sideLabel +
              ' · <b>Set ' + setsDone + '/' + setsTarget + '</b>' +
            '</div>' +
          '</div>' +
          '<button class="pt-prog-btn ' + (isCurrent ? "main" : "") + '" data-step="' + idx + '">' +
            (isDone ? "Completed ✓" : (isCurrent ? "Load Exercise" : "Select")) +
          '</button>' +
        '</div>'
      );
    }).join("");

    progContainer.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center">' +
        '<h2>Today\'s Program</h2>' +
        '<span class="pt-chip">' + doneSetsCount + ' / ' + totalSets + ' Sets Done</span>' +
      '</div>' +
      (prog.notes ? '<p class="small" style="margin:4px 0 8px"><b>Physio note:</b> ' + prog.notes + '</p>' : '') +
      itemsHtml;

    progContainer.querySelectorAll("button[data-step]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = parseInt(btn.getAttribute("data-step"), 10);
        activeStepIdx = idx;
        selectExerciseInApp(prog.items[idx]);
        renderPatientProgram(prog);
        var cam = document.getElementById("cam");
        if (cam) cam.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  }

  // Listen for session saves to advance sets and move to the next prescribed exercise automatically
  window.addEventListener("physiotrack:saved", function () {
    if (!currentUser || isPhysio || !activeProgram || activeStepIdx < 0) return;
    var item = activeProgram.items[activeStepIdx];
    if (!item) return;

    completedSets[activeStepIdx] = (completedSets[activeStepIdx] || 0) + 1;
    saveProgress(currentUser.uid);

    // If all sets for this exercise are finished, advance to the next incomplete exercise
    if (completedSets[activeStepIdx] >= (item.sets || 1)) {
      var nextIdx = activeProgram.items.findIndex(function (it, idx) {
        return (completedSets[idx] || 0) < (it.sets || 1);
      });
      activeStepIdx = nextIdx;
      if (nextIdx >= 0) {
        selectExerciseInApp(activeProgram.items[nextIdx]);
      }
    }
    renderPatientProgram(activeProgram);
  });

  // =========================================================================
  // 2B. PHYSIOTHERAPIST VIEW: ASSIGN EXERCISE PROGRAM BUILDER
  // =========================================================================
  async function renderPhysioBuilder() {
    if (!progContainer) return;

    var pSnap = await getDocs(collection(db, "profiles"));
    var patients = [];
    pSnap.forEach(function (d) {
      var data = d.data();
      patients.push({ uid: d.id, name: data.name || data.email || d.id });
    });

    // Collect full exercise catalog from the page's category/exercise dropdowns
    var catalog = [];
    var catSel = document.getElementById("category");
    var exSel = document.getElementById("exercise");
    if (catSel && exSel) {
      var origCat = catSel.value;
      Array.from(catSel.options).forEach(function (cOpt) {
        catSel.value = cOpt.value;
        catSel.dispatchEvent(new Event("change"));
        Array.from(exSel.options).forEach(function (eOpt) {
          catalog.push({ category: cOpt.value, exercise: eOpt.textContent });
        });
      });
      catSel.value = origCat;
      catSel.dispatchEvent(new Event("change"));
    }

    var draftItems = [];

    progContainer.innerHTML =
      '<h2>Assign Patient Exercise Program</h2>' +
      '<p class="small">Build an ordered daily program. Patients see this as "Today\'s Program" and complete it in sequence.</p>' +
      '<div style="margin-top:8px">' +
        '<label for="ptProgPatient">Select Patient</label>' +
        '<select id="ptProgPatient">' +
          patients.map(function (p) { return '<option value="' + p.uid + '">' + p.name + '</option>'; }).join("") +
        '</select>' +
      '</div>' +
      '<div class="pt-builder-row">' +
        '<div style="grid-column:1/-1">' +
          '<label for="ptProgEx">Exercise</label>' +
          '<select id="ptProgEx">' +
            catalog.map(function (c, i) { return '<option value="' + i + '">' + c.category + ' — ' + c.exercise + '</option>'; }).join("") +
          '</select>' +
        '</div>' +
        '<div>' +
          '<label for="ptProgSets">Sets</label>' +
          '<select id="ptProgSets"><option value="1">1 Set</option><option value="2">2 Sets</option><option value="3" selected>3 Sets</option><option value="4">4 Sets</option></select>' +
        '</div>' +
        '<div>' +
          '<label for="ptProgReps">Reps per Set</label>' +
          '<select id="ptProgReps"><option value="5">5 Reps</option><option value="8">8 Reps</option><option value="10" selected>10 Reps</option><option value="12">12 Reps</option><option value="15">15 Reps</option></select>' +
        '</div>' +
        '<div style="grid-column:1/-1">' +
          '<label for="ptProgSide">Target Side</label>' +
          '<select id="ptProgSide"><option value="auto">Auto (best seen)</option><option value="1">Right Side</option><option value="0">Left Side</option></select>' +
        '</div>' +
      '</div>' +
      '<div class="btns" style="margin-top:10px">' +
        '<button id="ptAddStepBtn" class="full">+ Add Exercise to Program</button>' +
      '</div>' +
      '<div id="ptDraftList" style="margin-top:10px"></div>' +
      '<div style="margin-top:10px">' +
        '<label for="ptProgNotes">Clinical Instructions (optional)</label>' +
        '<input id="ptProgNotes" type="text" placeholder="e.g., Rest 30s between sets. Stop if pain exceeds 3/10." style="width:100%;padding:10px;border-radius:8px;border:1px solid var(--line);background:var(--navy);color:var(--text)">' +
      '</div>' +
      '<div class="btns" style="margin-top:10px">' +
        '<button id="ptSaveProgBtn" class="main full">Assign Program to Patient</button>' +
      '</div>' +
      '<p id="ptProgStatus" class="small" style="margin-top:8px"></p>';

    var patSel = document.getElementById("ptProgPatient");
    var draftEl = document.getElementById("ptDraftList");
    var notesIn = document.getElementById("ptProgNotes");
    var statusEl = document.getElementById("ptProgStatus");

    function drawDraft() {
      if (!draftItems.length) {
        draftEl.innerHTML = '<p class="small">No exercises in program yet. Add exercises above.</p>';
        return;
      }
      draftEl.innerHTML = draftItems.map(function (it, idx) {
        var sLbl = it.side === "1" ? "Right" : (it.side === "0" ? "Left" : "Auto");
        return (
          '<div class="pt-prog-item">' +
            '<div><b>' + (idx + 1) + '. ' + it.exercise + '</b><div class="pt-prog-meta">' + it.sets + ' sets × ' + it.reps + ' reps (' + sLbl + ')</div></div>' +
            '<button class="stop pt-prog-btn" data-del="' + idx + '">Remove</button>' +
          '</div>'
        );
      }).join("");

      draftEl.querySelectorAll("button[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          draftItems.splice(parseInt(b.getAttribute("data-del"), 10), 1);
          drawDraft();
        });
      });
    }

    async function loadExistingProgram(patientUid) {
      statusEl.textContent = "Loading patient's current program...";
      draftItems = [];
      notesIn.value = "";
      try {
        var snap = await getDoc(doc(db, "programs", patientUid));
        if (snap.exists()) {
          var d = snap.data();
          draftItems = Array.isArray(d.items) ? d.items.slice() : [];
          notesIn.value = d.notes || "";
        }
        statusEl.textContent = "";
      } catch (e) {
        statusEl.textContent = "Note: Ensure Firestore rules allow read/write on 'programs'.";
      }
      drawDraft();
    }

    document.getElementById("ptAddStepBtn").addEventListener("click", function () {
      var chosen = catalog[parseInt(document.getElementById("ptProgEx").value, 10)];
      if (!chosen) return;
      draftItems.push({
        category: chosen.category,
        exercise: chosen.exercise,
        sets: parseInt(document.getElementById("ptProgSets").value, 10),
        reps: parseInt(document.getElementById("ptProgReps").value, 10),
        side: document.getElementById("ptProgSide").value
      });
      drawDraft();
    });

    document.getElementById("ptSaveProgBtn").addEventListener("click", async function () {
      var pUid = patSel.value;
      if (!pUid) return;
      statusEl.textContent = "Saving program...";
      try {
        await setDoc(doc(db, "programs", pUid), {
          patientId: pUid,
          assignedBy: currentUser.uid,
          updatedAt: new Date().toISOString(),
          notes: notesIn.value.trim(),
          items: draftItems
        });
        statusEl.textContent = "Program assigned! Patient will see it immediately under Today's Program.";
        statusEl.style.color = "var(--teal)";
      } catch (e) {
        statusEl.textContent = "Save failed: " + (e.code || e.message);
        statusEl.style.color = "var(--red)";
      }
    });

    patSel.addEventListener("change", function () { loadExistingProgram(patSel.value); });
    if (patSel.value) loadExistingProgram(patSel.value);
  }

  // =========================================================================
  // INITIALIZE ON AUTH STATE CHANGE
  // =========================================================================
  onAuthStateChanged(auth, async function (u) {
    if (progContainer) { progContainer.remove(); progContainer = null; }
    currentUser = u;
    if (!u) return;

    var profileData = null;
    try {
      var pSnap = await getDoc(doc(db, "profiles", u.uid));
      if (pSnap.exists()) profileData = pSnap.data();
    } catch (e) {}

    // 1. Trigger One-Time Welcome & Safety Screen
    await checkAndShowWelcome(u, profileData);

    // 2. Check role (Physiotherapist vs Patient)
    isPhysio = false;
    try {
      var rSnap = await getDoc(doc(db, "roles", u.uid));
      if (rSnap.exists() && rSnap.data().role === "physio") isPhysio = true;
    } catch (e) {}

    // Mount Program Card at the top of .wrap (above exercise picker)
    var wrap = document.querySelector(".wrap");
    var firstCard = wrap ? wrap.querySelector(".card") : null;
    progContainer = document.createElement("div");
    progContainer.className = "card pt-prog-card";
    if (wrap && firstCard) wrap.insertBefore(progContainer, firstCard);
    else if (wrap) wrap.appendChild(progContainer);

    if (isPhysio) {
      await renderPhysioBuilder();
    } else {
      loadProgress(u.uid);
      try {
        var progSnap = await getDoc(doc(db, "programs", u.uid));
        var prog = progSnap.exists() ? progSnap.data() : null;
        renderPatientProgram(prog);
        if (prog && Array.isArray(prog.items) && prog.items.length && activeStepIdx >= 0) {
          selectExerciseInApp(prog.items[activeStepIdx]);
        }
      } catch (e) {
        renderPatientProgram(null);
      }
    }
  });
})();
