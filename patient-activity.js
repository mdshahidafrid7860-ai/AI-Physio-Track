// patient-activity.js - Live Patient Activity Feed in Profile Tab (Clinician & Patient Views)
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, getDocs, collection, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  var auth = app ? getAuth(app) : null;
  var db = app ? getFirestore(app) : null;
  if (!auth || !db) return;

  var css = document.createElement("style");
  css.textContent =
    ".pt-act-box{margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}" +
    ".pt-act-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}" +
    ".pt-act-head h3{margin:0;font-size:1.02rem;color:var(--teal)}" +
    ".pt-act-filter{width:100%;min-height:42px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:.92rem;margin-bottom:10px}" +
    ".pt-act-list{display:flex;flex-direction:column;gap:8px;max-height:300px;overflow-y:auto}" +
    ".pt-act-item{background:var(--navy);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font-size:.88rem}" +
    ".pt-act-top{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px}" +
    ".pt-act-name{font-weight:700;color:var(--teal)}" +
    ".pt-act-time{font-size:.75rem;color:var(--muted)}" +
    ".pt-act-detail{color:var(--text);font-weight:600}" +
    ".pt-act-meta{font-size:.78rem;color:var(--muted);margin-top:2px}";
  document.head.appendChild(css);

  var actBox = document.createElement("div");
  actBox.className = "pt-act-box";
  actBox.style.display = "none";
  actBox.innerHTML =
    '<div class="pt-act-head">' +
      '<div>' +
        '<h3 id="ptActTitle">Patient Activity</h3>' +
        '<p class="small" id="ptActSub" style="margin:2px 0 0">Recent workouts, stretches &amp; assessments</p>' +
      '</div>' +
      '<button type="button" id="ptActRefreshBtn" style="width:auto;min-height:32px;padding:0 10px;font-size:.78rem">↻ Sync</button>' +
    '</div>' +
    '<select id="ptActPatFilter" class="pt-act-filter" style="display:none">' +
      '<option value="">All Patients</option>' +
    '</select>' +
    '<div class="pt-act-list" id="ptActList">' +
      '<p class="small">Loading activity…</p>' +
    '</div>';

  function mountIntoProfile() {
    var profCard = document.querySelector(".pt-prof-card");
    if (profCard && !profCard.contains(actBox)) {
      // Hide any broken duplicate legacy activity box if present
      Array.from(profCard.children).forEach(function (child) {
        if (child !== actBox && /patient activity/i.test(child.textContent || "") && child.id !== "ptChatBox") {
          child.style.display = "none";
        }
      });
      var chatBox = profCard.querySelector(".pt-chat-box");
      if (chatBox) profCard.insertBefore(actBox, chatBox);
      else profCard.appendChild(actBox);
      return true;
    }
    return false;
  }

  if (!mountIntoProfile()) {
    var obs = new MutationObserver(function () {
      if (mountIntoProfile()) obs.disconnect();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  var filterSel = actBox.querySelector("#ptActPatFilter");
  var listEl = actBox.querySelector("#ptActList");
  var currentUser = null;
  var isClinician = false;
  var nameMap = {};
  var sessionItems = [];
  var assessItems = [];

  function escapeHtml(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  async function resolveNames() {
    var sources = ["patient_directory", "physio_roster", "users"];
    for (var i = 0; i < sources.length; i++) {
      try {
        var snap = await getDocs(collection(db, sources[i]));
        snap.forEach(function (d) {
          var data = d.data() || {};
          var pId = data.patientId || data.uid || d.id;
          var n = (data.name || data.displayName || data.fullName || "").trim();
          if (pId && n) nameMap[pId] = n;
        });
      } catch (e) {}
    }

    var prev = filterSel.value;
    filterSel.innerHTML = '<option value="">All Patients (' + Object.keys(nameMap).length + ')</option>';
    Object.keys(nameMap).sort(function (a, b) {
      return nameMap[a].localeCompare(nameMap[b]);
    }).forEach(function (pId) {
      var opt = document.createElement("option");
      opt.value = pId;
      opt.textContent = nameMap[pId];
      filterSel.appendChild(opt);
    });
    if (prev) filterSel.value = prev;
  }

  function renderActivity() {
    if (!currentUser) return;
    var selectedPat = isClinician ? filterSel.value : currentUser.uid;
    var combined = [];

    sessionItems.forEach(function (s) {
      var pId = s.userId || s.patientId || "";
      if (isClinician) {
        if (selectedPat && pId !== selectedPat) return;
      } else if (pId !== currentUser.uid) {
        return;
      }
      combined.push({
        pId: pId,
        pName: nameMap[pId] || s.patientName || ("Patient (" + pId.slice(0, 6) + ")"),
        title: s.exercise || "Exercise Session",
        meta: (s.reps || 0) + " reps/sets • " + (s.side || "Right") + " Side" +
              (s.maxAngle ? " • Peak: " + s.maxAngle : "") +
              (s.quality ? " • Form: " + s.quality + "%" : ""),
        dateStr: [s.date, s.time].filter(Boolean).join(" "),
        sortKey: s.syncedAt || s.createdAt || s.date || ""
      });
    });

    assessItems.forEach(function (a) {
      var pId = a.userId || a.patientId || "";
      if (isClinician) {
        if (selectedPat && pId !== selectedPat) return;
      } else if (pId !== currentUser.uid) {
        return;
      }
      combined.push({
        pId: pId,
        pName: nameMap[pId] || a.patientName || ("Patient (" + pId.slice(0, 6) + ")"),
        title: "Posture Assessment" + (a.summary ? ": " + a.summary : ""),
        meta: a.notes || "Camera posture check completed",
        dateStr: [a.date, a.time].filter(Boolean).join(" "),
        sortKey: a.createdAt || a.date || ""
      });
    });

    combined.sort(function (a, b) {
      return String(b.sortKey).localeCompare(String(a.sortKey));
    });

    if (!combined.length) {
      listEl.innerHTML = '<p class="small">No recorded sessions yet. Completed exercises and stretches will appear here automatically.</p>';
      return;
    }

    listEl.innerHTML = combined.slice(0, 40).map(function (item) {
      return (
        '<div class="pt-act-item">' +
          '<div class="pt-act-top">' +
            '<span class="pt-act-name">' + escapeHtml(isClinician ? item.pName : "Completed") + '</span>' +
            '<span class="pt-act-time">' + escapeHtml(item.dateStr) + '</span>' +
          '</div>' +
          '<div class="pt-act-detail">' + escapeHtml(item.title) + '</div>' +
          '<div class="pt-act-meta">' + escapeHtml(item.meta) + '</div>' +
        '</div>'
      );
    }).join("");
  }

  filterSel.addEventListener("change", renderActivity);
  actBox.querySelector("#ptActRefreshBtn").addEventListener("click", async function () {
    if (isClinician) await resolveNames();
    renderActivity();
  });

  async function checkClinician(user) {
    var paths = [doc(db, "roles", user.uid), doc(db, "users", user.uid)];
    for (var i = 0; i < paths.length; i++) {
      try {
        var snap = await getDoc(paths[i]);
        if (snap.exists()) {
          var r = (snap.data().role || snap.data().userType || "").toLowerCase();
          if (r === "physio" || r === "physiotherapist" || r === "clinician" || r === "doctor") return true;
        }
      } catch (e) {}
    }
    return false;
  }

  var unsubSess = null;
  var unsubAssess = null;

  onAuthStateChanged(auth, async function (user) {
    if (unsubSess) { unsubSess(); unsubSess = null; }
    if (unsubAssess) { unsubAssess(); unsubAssess = null; }
    currentUser = user;

    if (!user) {
      actBox.style.display = "none";
      return;
    }

    mountIntoProfile();
    isClinician = await checkClinician(user);
    actBox.style.display = "block";
    filterSel.style.display = isClinician ? "block" : "none";
    actBox.querySelector("#ptActTitle").textContent = isClinician ? "Patient Activity" : "My Recent Activity";

    if (isClinician) await resolveNames();

    unsubSess = onSnapshot(collection(db, "sessions"), function (snap) {
      sessionItems = snap.docs.map(function (d) { return d.data() || {}; });
      renderActivity();
    }, function (err) {
      listEl.innerHTML = '<p class="small" style="color:var(--red)">Could not load activity: ' + escapeHtml(err.message) + '</p>';
    });

    unsubAssess = onSnapshot(collection(db, "assessments"), function (snap) {
      assessItems = snap.docs.map(function (d) { return d.data() || {}; });
      renderActivity();
    }, function () {});
  });
})();
