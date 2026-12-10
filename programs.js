// programs.js - Original Clinician Prescription & Patient Assigned Program Module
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

  var css = document.createElement("style");
  css.textContent =
    ".pt-prog-card{margin-top:16px}" +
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

  function uid() {
    return (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random().toString(16).slice(2);
  }

  var progCard = document.createElement("div");
  progCard.className = "card pt-prog-card";
  progCard.innerHTML =
    '<h2 style="margin:0 0 4px;font-size:1.1rem">Assigned Program</h2>' +
    '<p class="small" id="ptProgSub">Sign in to view exercises assigned by your physiotherapist.</p>' +
    '<div class="pt-prog-list" id="ptProgList"></div>' +

    '<div class="pt-rx-form" id="ptPhysioRxBox" style="display:none">' +
      '<h3 style="margin:0 0 6px;font-size:1rem;color:var(--teal)">Assign Exercise to Patient</h3>' +
      '<div class="pt-rx-grid">' +
        '<div>' +
          '<label for="ptRxPatientSel">Select Patient</label>' +
          '<select id="ptRxPatientSel"><option value="">Loading patients…</option></select>' +
        '</div>' +
        '<div>' +
          '<label for="ptRxExSel">Select Exercise</label>' +
          '<select id="ptRxExSel"></select>' +
        '</div>' +
        '<div>' +
          '<label for="ptRxSide">Side</label>' +
          '<select id="ptRxSide"><option value="Right">Right</option><option value="Left">Left</option></select>' +
        '</div>' +
        '<div>' +
          '<label>Sets &times; Reps</label>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' +
            '<input id="ptRxSets" type="number" value="3" min="1" max="10" placeholder="Sets">' +
            '<input id="ptRxReps" type="number" value="10" min="1" max="50" placeholder="Reps">' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="margin-bottom:8px"><label>Notes</label><input id="ptRxNotes" placeholder="Optional instructions"></div>' +
      '<button type="button" id="ptRxAssignBtn" class="main full">Assign Exercise</button>' +
      '<p class="small" id="ptRxMsg"></p>' +
    '</div>';

  var wrap = document.querySelector(".wrap");
  if (wrap) wrap.appendChild(progCard);

  var ptPatientSel = document.getElementById("ptRxPatientSel");
  var rxExSel = document.getElementById("ptRxExSel");

  function syncExerciseOptions() {
    var exSel = document.getElementById("exercise");
    var catSel = document.getElementById("category");
    if (!exSel || !catSel || rxExSel.options.length > 0) return;

    var origCat = catSel.value;
    Array.from(catSel.options).forEach(function (cOpt) {
      catSel.value = cOpt.value;
      catSel.dispatchEvent(new Event("change"));
      Array.from(exSel.options).forEach(function (eOpt) {
        var opt = document.createElement("option");
        opt.value = eOpt.textContent;
        opt.textContent = eOpt.textContent;
        rxExSel.appendChild(opt);
      });
    });
    catSel.value = origCat;
    catSel.dispatchEvent(new Event("change"));
  }
  setTimeout(syncExerciseOptions, 250);

  async function populatePatients(physioUid) {
    ptPatientSel.innerHTML = '<option value="">Loading patients…</option>';
    try {
      var snap = await getDocs(collection(db, "users"));
      var opts = ['<option value="">-- Select Patient --</option>'];
      snap.forEach(function (d) {
        var data = d.data() || {};
        if (d.id === physioUid || data.role === "physio") return;
        var label = data.name || data.displayName || data.email || d.id;
        opts.push('<option value="' + d.id + '">' + label + '</option>');
      });
      ptPatientSel.innerHTML = opts.join("");
    } catch (e) {
      ptPatientSel.innerHTML = '<option value="">Could not load patients</option>';
    }
  }

  progCard.addEventListener("click", async function (e) {
    var loadBtn = e.target.closest(".pt-load-ex-btn");
    if (loadBtn) {
      var targetEx = loadBtn.getAttribute("data-ex");
      var targetSide = loadBtn.getAttribute("data-side");
      var targetReps = loadBtn.getAttribute("data-reps");

      var catSel = document.getElementById("category");
      var exSel = document.getElementById("exercise");
      var sideSel = document.getElementById("side");
      var targetSel = document.getElementById("target");

      if (catSel && exSel) {
        Array.from(catSel.options).some(function (cOpt) {
          catSel.value = cOpt.value;
          catSel.dispatchEvent(new Event("change"));
          var match = Array.from(exSel.options).find(function (o) {
            return o.textContent === targetEx;
          });
          if (match) {
            exSel.value = match.value;
            exSel.dispatchEvent(new Event("change"));
            return true;
          }
          return false;
        });
      }
      if (sideSel && targetSide) {
        sideSel.value = targetSide === "Left" ? "0" : "1";
        sideSel.dispatchEvent(new Event("change"));
      }
      if (targetSel && targetReps) {
        targetSel.value = String(targetReps);
        targetSel.dispatchEvent(new Event("change"));
      }
      if (window.PT_ui && window.PT_ui.switchTab) {
        window.PT_ui.switchTab("exercise");
      }
      return;
    }

    var delBtn = e.target.closest(".pt-del-rx-btn");
    if (delBtn) {
      var id = delBtn.getAttribute("data-id");
      if (id) await deleteDoc(doc(db, "programs", id)).catch(function () {});
    }
  });

  document.getElementById("ptRxAssignBtn").addEventListener("click", async function () {
    if (!auth.currentUser) return;
    var patientId = ptPatientSel.value;
    var exercise = rxExSel.value;
    var side = document.getElementById("ptRxSide").value;
    var sets = Number(document.getElementById("ptRxSets").value) || 3;
    var reps = Number(document.getElementById("ptRxReps").value) || 10;
    var notes = document.getElementById("ptRxNotes").value.trim();
    var msg = document.getElementById("ptRxMsg");

    if (!patientId) {
      msg.textContent = "Please select a patient.";
      return;
    }

    try {
      await setDoc(doc(db, "programs", uid()), {
        patientId: patientId,
        physioId: auth.currentUser.uid,
        exercise: exercise,
        side: side,
        sets: sets,
        reps: reps,
        notes: notes,
        createdAt: new Date().toISOString()
      });
      msg.textContent = "Exercise assigned!";
      document.getElementById("ptRxNotes").value = "";
    } catch (e) {
      msg.textContent = "Error: " + e.message;
    }
  });

  var unsub = null;

  onAuthStateChanged(auth, async function (user) {
    var subEl = document.getElementById("ptProgSub");
    var listEl = document.getElementById("ptProgList");
    var rxBox = document.getElementById("ptPhysioRxBox");

    if (unsub) { unsub(); unsub = null; }

    if (!user) {
      subEl.textContent = "Sign in to view exercises assigned by your physiotherapist.";
      rxBox.style.display = "none";
      listEl.innerHTML = "";
      return;
    }

    var isPhysio = false;
    try {
      var roleDoc = await getDoc(doc(db, "roles", user.uid));
      if (roleDoc.exists() && roleDoc.data().role === "physio") isPhysio = true;
    } catch (e) {}

    rxBox.style.display = isPhysio ? "block" : "none";
    if (isPhysio) populatePatients(user.uid);

    var q = isPhysio
      ? query(collection(db, "programs"), where("physioId", "==", user.uid))
      : query(collection(db, "programs"), where("patientId", "==", user.uid));

    unsub = onSnapshot(q, function (snap) {
      if (snap.empty) {
        listEl.innerHTML = '<p class="small">No exercises assigned yet.</p>';
        return;
      }
      listEl.innerHTML = snap.docs.map(function (d) {
        var item = d.data();
        return (
          '<div class="pt-prog-item">' +
            '<div class="pt-prog-title">' + item.exercise + '</div>' +
            '<div class="pt-prog-meta">' + item.sets + ' sets &times; ' + item.reps + ' reps &middot; ' + item.side + '</div>' +
            (item.notes ? '<div class="pt-prog-note">' + item.notes + '</div>' : '') +
            '<div class="pt-prog-actions">' +
              '<button type="button" class="main pt-load-ex-btn" data-ex="' + item.exercise + '" data-side="' + item.side + '" data-reps="' + item.reps + '">Load Exercise</button>' +
              (isPhysio ? '<button type="button" class="danger pt-del-rx-btn" data-id="' + d.id + '" style="width:auto;padding:0 12px">Delete</button>' : '') +
            '</div>' +
          '</div>'
        );
      }).join("");
    });
  });
})();
