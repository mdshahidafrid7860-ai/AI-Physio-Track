// auth.js - Firebase sign-in, cloud saving and physiotherapist dashboard for AI PhysioTrack
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signInWithPopup, GoogleAuthProvider, sendPasswordResetEmail, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, getFirestore,
  doc, getDoc, setDoc, getDocs, collection, query, where, orderBy, limit
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// ===== PASTE YOUR FIREBASE VALUES HERE (keep the quote marks) =====
var firebaseConfig = {
  apiKey: "AIzaSyD7032UTRgaWneXeKUAZNDSG400kvGzaeo",
  authDomain: "ai-physio-track.firebaseapp.com",
  projectId: ""ai-physio-track",
  appId: "1:501094417684: web: d627d4136938eed69dee01",
};
// ===================================================================

var configured = firebaseConfig.apiKey.indexOf("AIza") === 0 &&
  firebaseConfig.projectId.indexOf("PASTE") !== 0 &&
  firebaseConfig.authDomain.indexOf("PASTE") !== 0 &&
  firebaseConfig.appId.indexOf("PASTE") !== 0;

if (configured) start();
else showSetupBanner();

function showSetupBanner() {
  var b = document.createElement("div");
  b.textContent = "Sign-in is not set up yet. Open auth.js in GitHub and replace the four PASTE_ values with your Firebase details.";
  b.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:2000;background:#f87171;color:#0a1628;padding:12px;font:600 14px system-ui,sans-serif;text-align:center";
  document.body.appendChild(b);
  console.info("Cloud sign-in is off: add your Firebase details to auth.js.");
}

function h(tag, props, kids) {
  var el = document.createElement(tag);
  Object.keys(props || {}).forEach(function (k) {
    if (k === "class") el.className = props[k];
    else if (k === "text") el.textContent = props[k];
    else el.setAttribute(k, props[k]);
  });
  (kids || []).forEach(function (c) { el.appendChild(c); });
  return el;
}

function start() {
  var app = initializeApp(firebaseConfig);
  var auth = getAuth(app);
  var db;
  try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch (e) { db = getFirestore(app); }

  var user = null, profile = null, role = "patient", mode = "signin", selected = "all", cache = null;
  var consentGiven = false, pendingName = "";
  var gate, gateMsg, bar, statusEl, panel, panelBody;

  var css = document.createElement("style");
  css.textContent =
    ".pt-gate{position:fixed;inset:0;z-index:1000;background:var(--navy);overflow:auto;display:flex;align-items:center;justify-content:center;padding:16px}" +
    ".pt-card{width:100%;max-width:380px;display:grid;gap:10px}" +
    ".pt-card h1{margin:0;font-size:1.5rem}" +
    ".pt-sub{margin:0 0 6px;color:var(--muted);font-size:.95rem}" +
    ".pt-card input[type=text],.pt-card input[type=email],.pt-card input[type=password]{width:100%;padding:12px;font-size:1rem;border-radius:8px;border:1px solid var(--line);background:var(--panel);color:var(--text)}" +
    ".pt-consent{display:none;gap:10px;align-items:flex-start;color:var(--muted);font-size:.85rem}" +
    ".pt-consent input{margin-top:3px;flex:none}" +
    ".pt-consent label{margin:0}" +
    ".pt-msg{min-height:1.4em;margin:0;font-size:.92rem;color:var(--teal)}" +
    ".pt-msg.err{color:var(--red)}" +
    ".pt-link{background:none;border:0;color:var(--teal);min-height:40px;font-weight:600}" +
    ".pt-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:12px;font-size:.9rem}" +
    ".pt-bar button{min-height:40px;padding:0 14px}" +
    ".pt-status{color:var(--muted);font-size:.85rem}" +
    ".pt-panel{margin-top:16px}" +
    ".pt-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}" +
    ".pt-head h2{margin:0}" +
    ".pt-head button{min-height:40px;padding:0 14px}" +
    ".pt-scroll{overflow-x:auto;margin:8px 0}" +
    ".pt-table{border-collapse:collapse;width:100%;font-size:.85rem;white-space:nowrap}" +
    ".pt-table th,.pt-table td{text-align:left;padding:6px 10px;border-bottom:1px solid var(--line)}" +
    ".pt-table th{color:var(--muted);font-weight:600}" +
    ".pt-note{color:var(--muted);font-size:.9rem;margin:6px 0}";
  document.head.appendChild(css);

  // ---------- Sign-in screen ----------
  var CONSENT_TEXT = "My exercise results (reps, form score, time) are saved online and can be seen by my physiotherapist. My camera video is never uploaded.";
  var nameIn = h("input", { type: "text", placeholder: "Full name", autocomplete: "name" });
  var emailIn = h("input", { type: "email", placeholder: "Email", autocomplete: "email" });
  var passIn = h("input", { type: "password", placeholder: "Password (8+ characters)", autocomplete: "current-password" });
  var consentBox = h("input", { type: "checkbox", id: "ptConsent" });
  var consentRow = h("div", { class: "pt-consent" }, [consentBox, h("label", { for: "ptConsent", text: "I understand: " + CONSENT_TEXT })]);
  gateMsg = h("p", { class: "pt-msg" });
  var submitBtn = h("button", { class: "main", text: "Sign in" });
  var googleBtn = h("button", { text: "Continue with Google" });
  var toggleBtn = h("button", { class: "pt-link" });
  var forgotBtn = h("button", { class: "pt-link", text: "Forgot password?" });
  gate = h("div", { class: "pt-gate" }, [
    h("div", { class: "pt-card" }, [
      h("h1", { text: "AI PhysioTrack" }),
      h("p", { class: "pt-sub", text: "Sign in to track your rehabilitation exercises." }),
      nameIn, emailIn, passIn, consentRow, gateMsg, submitBtn, googleBtn, toggleBtn, forgotBtn
    ])
  ]);
  document.body.appendChild(gate);

  function say(text, isErr) { gateMsg.textContent = text; gateMsg.className = "pt-msg" + (isErr ? " err" : ""); }

  function friendly(e) {
    var c = e && e.code || "";
    if (c === "auth/invalid-credential" || c === "auth/wrong-password" || c === "auth/user-not-found") return "Wrong email or password.";
    if (c === "auth/email-already-in-use") return "That email already has an account. Try signing in.";
    if (c === "auth/weak-password") return "Choose a stronger password (8+ characters).";
    if (c === "auth/invalid-email") return "That email address does not look right.";
    if (c === "auth/too-many-requests") return "Too many attempts. Wait a few minutes and try again.";
    if (c === "auth/network-request-failed") return "No internet connection.";
    if (c === "auth/unauthorized-domain") return "This website address is not authorised. In Firebase, add it under Authentication > Settings > Authorized domains.";
    if (c === "auth/operation-not-allowed") return "This sign-in method is switched off. In Firebase, enable it under Authentication > Sign-in method.";
    if (c === "auth/api-key-not-valid" || c === "auth/invalid-api-key") return "The Firebase apiKey in auth.js is not correct. Copy it again from Project settings.";
    if (c === "auth/popup-blocked") return "Your browser blocked the Google window. Allow pop-ups and try again.";
    if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return "";
    return (e && e.message) || "Something went wrong. Try again.";
  }

  function setMode(m) {
    mode = m;
    var up = m === "signup";
    nameIn.style.display = up ? "block" : "none";
    consentRow.style.display = up ? "flex" : "none";
    passIn.autocomplete = up ? "new-password" : "current-password";
    submitBtn.textContent = up ? "Create account" : "Sign in";
    toggleBtn.textContent = up ? "I already have an account" : "Create a new account";
    forgotBtn.style.display = up ? "none" : "block";
    say("", false);
  }
  setMode("signin");

  async function submit() {
    var email = emailIn.value.trim(), pass = passIn.value;
    if (!email || !pass) { say("Enter your email and password.", true); return; }
    if (mode === "signup") {
      if (!nameIn.value.trim()) { say("Enter your name.", true); return; }
      if (pass.length < 8) { say("Use a password of at least 8 characters.", true); return; }
      if (!consentBox.checked) { say("Please tick the box to agree.", true); return; }
    }
    submitBtn.disabled = true;
    try {
      if (mode === "signup") {
        consentGiven = true; pendingName = nameIn.value.trim();
        var cred = await createUserWithEmailAndPassword(auth, email, pass);
        try { await updateProfile(cred.user, { displayName: pendingName }); } catch (e2) {}
      } else {
        consentGiven = false;
        await signInWithEmailAndPassword(auth, email, pass);
      }
    } catch (e) { say(friendly(e), true); }
    submitBtn.disabled = false;
  }

  async function google() {
    if (mode === "signup" && !consentBox.checked) { say("Please tick the box to agree.", true); return; }
    consentGiven = mode === "signup" && consentBox.checked;
    pendingName = nameIn.value.trim();
    try { await signInWithPopup(auth, new GoogleAuthProvider()); }
    catch (e) { say(friendly(e), true); }
  }

  submitBtn.addEventListener("click", submit);
  googleBtn.addEventListener("click", google);
  passIn.addEventListener("keydown", function (e) { if (e.key === "Enter") submit(); });
  toggleBtn.addEventListener("click", function () { setMode(mode === "signup" ? "signin" : "signup"); });
  forgotBtn.addEventListener("click", async function () {
    var email = emailIn.value.trim();
    if (!email) { say("Type your email above first.", true); return; }
    try { await sendPasswordResetEmail(auth, email); say("If that email has an account, a reset link is on its way.", false); }
    catch (e) { say(friendly(e), true); }
  });

  function showGate() {
    var stop = document.getElementById("stopBtn");
    if (stop && !stop.disabled) stop.click();       // switch the camera off
    passIn.value = "";
    gate.style.display = "flex";
  }

  // ---------- Top bar and dashboard ----------
  function nameOf(p) { return (p && (p.name || p.email)) || "Unknown"; }
  function fmtDate(v) { return new Date(v).toLocaleString([], { dateStyle: "short", timeStyle: "short" }); }
  function fmtTime(ms) {
    var s = Math.round((ms || 0) / 1000), m = Math.floor(s / 60); s = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function clearUi() {
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    bar = null; panel = null; cache = null; statusEl = null; panelBody = null;
  }

  function buildBar() {
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    var label = role === "physio" ? "Physiotherapist" : "Patient";
    statusEl = h("span", { class: "pt-status" });
    var out = h("button", { text: "Sign out" });
    out.addEventListener("click", function () { signOut(auth); });
    bar = h("div", { class: "pt-bar" }, [h("span", { text: nameOf(profile) + " (" + label + ")" }), statusEl, out]);
    var wrap = document.querySelector(".wrap");
    wrap.insertBefore(bar, wrap.firstChild);
  }

  function setStatus(t) { if (statusEl) statusEl.textContent = t; }

  function buildPanel() {
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    var refresh = h("button", { text: "Refresh" });
    refresh.addEventListener("click", loadDashboard);
    panelBody = h("div");
    panel = h("div", { class: "card pt-panel" }, [
      h("div", { class: "pt-head" }, [h("h2", { text: role === "physio" ? "Patient activity" : "My online history" }), refresh]),
      panelBody
    ]);
    document.querySelector(".wrap").appendChild(panel);
  }

  function table(head, rows) {
    var t = h("table", { class: "pt-table" }), tr = h("tr");
    head.forEach(function (x) { tr.appendChild(h("th", { text: x })); });
    t.appendChild(tr);
    rows.forEach(function (r) {
      var row = h("tr");
      r.forEach(function (c) { row.appendChild(h("td", { text: String(c) })); });
      t.appendChild(row);
    });
    return h("div", { class: "pt-scroll" }, [t]);
  }

  function draw() {
    if (!cache || !panelBody) return;
    var sessions = cache.sessions, people = cache.people, isPhysio = role === "physio";
    panelBody.textContent = "";

    var stats = {};
    sessions.forEach(function (s) {
      var a = stats[s.userId] || (stats[s.userId] = { n: 0, reps: 0, forms: [], last: s.performedAt });
      a.n++; a.reps += s.reps || 0;
      if (typeof s.formPct === "number") a.forms.push(s.formPct);
      if (s.performedAt > a.last) a.last = s.performedAt;
    });
    function avgForm(a) {
      if (!a || !a.forms.length) return "-";
      var t = 0; a.forms.forEach(function (x) { t += x; });
      return Math.round(t / a.forms.length) + "%";
    }

    if (isPhysio) {
      var ids = Object.keys(people);
      ids.sort(function (x, y) { return ((stats[y] && stats[y].last) || "") > ((stats[x] && stats[x].last) || "") ? 1 : -1; });
      panelBody.appendChild(h("p", { class: "pt-note", text: ids.length + " account(s). Latest activity first." }));
      panelBody.appendChild(table(["Person", "Sessions", "Total reps", "Avg form", "Last active"],
        ids.map(function (id) {
          var a = stats[id];
          return [nameOf(people[id]), a ? a.n : 0, a ? a.reps : 0, avgForm(a), a ? fmtDate(a.last) : "never"];
        })));
      var sel = h("select");
      sel.appendChild(h("option", { value: "all", text: "All people" }));
      ids.forEach(function (id) { sel.appendChild(h("option", { value: id, text: nameOf(people[id]) })); });
      sel.value = ids.indexOf(selected) >= 0 ? selected : "all";
      selected = sel.value;
      sel.addEventListener("change", function () { selected = sel.value; draw(); });
      panelBody.appendChild(h("label", { text: "Show sessions for" }));
      panelBody.appendChild(sel);
    } else {
      var me = stats[user.uid];
      panelBody.appendChild(h("p", { class: "pt-note", text: me ? me.n + " session(s), " + me.reps + " reps, average form " + avgForm(me) + "." : "No online sessions yet. Finish a set and tap Save session." }));
    }

    var list = sessions.filter(function (s) { return !isPhysio || selected === "all" || s.userId === selected; });
    if (list.length) {
      var shown = list.slice(0, 50);
      panelBody.appendChild(table(
        isPhysio ? ["Person", "Exercise", "Reps", "Form", "Time", "Date"] : ["Exercise", "Reps", "Form", "Time", "Date"],
        shown.map(function (s) {
          var row = [s.exercise + (s.side ? " (" + s.side + ")" : ""), s.reps + (s.goal ? "/" + s.goal : ""),
            typeof s.formPct === "number" ? s.formPct + "%" : "-", fmtTime(s.durationMs), fmtDate(s.performedAt)];
          if (isPhysio) row.unshift(nameOf(people[s.userId]));
          return row;
        })));
      panelBody.appendChild(h("p", { class: "pt-note", text: "Showing the latest " + shown.length + " of " + list.length + " session(s)." }));
    }
  }

  async function loadDashboard() {
    if (!user || !panelBody) return;
    panelBody.textContent = "Loading...";
    try {
      var sq = role === "physio"
        ? query(collection(db, "sessions"), orderBy("performedAt", "desc"), limit(300))
        : query(collection(db, "sessions"), where("userId", "==", user.uid), limit(300));
      var sSnap = await getDocs(sq);
      var sessions = sSnap.docs.map(function (d) { var o = d.data(); o.id = d.id; return o; });
      sessions.sort(function (a, b) { return a.performedAt < b.performedAt ? 1 : -1; });
      var people = {};
      if (role === "physio") {
        var pSnap = await getDocs(collection(db, "profiles"));
        pSnap.forEach(function (d) { people[d.id] = d.data(); });
      } else people[user.uid] = profile;
      cache = { sessions: sessions, people: people };
      draw();
    } catch (e) { panelBody.textContent = "Could not load activity: " + (e.code || e.message); }
  }

  // ---------- Saving sessions online (Firestore keeps them safe while offline) ----------
  function uid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2); }

  function saveLast() {
    if (!user) return;
    var all = [];
    try { all = JSON.parse(localStorage.getItem("physiotrack:sessions") || "[]"); } catch (e) {}
    var s = all[all.length - 1];
    if (!s) return;
    var form = parseInt(s.form, 10);
    var data = {
      userId: user.uid, exercise: String(s.exercise), side: String(s.side || ""),
      reps: Math.round(s.reps), goal: Math.round(s.goal || 0), cleanReps: Math.round(s.cleanReps || 0),
      formPct: isNaN(form) ? null : form, durationMs: Math.round(s.ms || 0), performedAt: s.date
    };
    setStatus(navigator.onLine ? "Saving..." : "Saved on this device. Will sync when online.");
    setDoc(doc(db, "sessions", uid()), data).then(function () {
      setStatus("Synced"); loadDashboard();
    }).catch(function (e) { setStatus("Could not save: " + (e.code || e.message)); });
  }

  // ---------- Session handling ----------
  async function ensureProfile(u) {
    var ref = doc(db, "profiles", u.uid), snap;
    try { snap = await getDoc(ref); } catch (e) { return { name: u.displayName || "", email: u.email || "" }; }
    if (snap.exists()) return snap.data();
    if (!consentGiven) {
      consentGiven = window.confirm("Before you continue: " + CONSENT_TEXT + "\n\nDo you agree?");
      if (!consentGiven) { signOut(auth); return null; }
    }
    var p = { name: pendingName || u.displayName || "", email: u.email || "", consentAt: new Date().toISOString(), createdAt: new Date().toISOString() };
    try { await setDoc(ref, p); } catch (e) { setStatus("Setup problem: " + (e.code || e.message)); }
    return p;
  }

  async function apply(u) {
    if (!u) { user = null; profile = null; role = "patient"; clearUi(); showGate(); return; }
    user = u;
    var p = await ensureProfile(u);
    if (!p) return;
    profile = p;
    role = "patient";
    try { var r = await getDoc(doc(db, "roles", u.uid)); if (r.exists() && r.data().role === "physio") role = "physio"; } catch (e) {}
    gate.style.display = "none";
    buildBar(); buildPanel();
    setStatus(navigator.onLine ? "Online" : "Offline");
    loadDashboard();
  }

  onAuthStateChanged(auth, function (u) {
    if (u && user && user.uid === u.uid) return;
    apply(u);
  });

  window.addEventListener("physiotrack:saved", saveLast);
  window.addEventListener("online", function () { setStatus("Back online"); });
  window.addEventListener("offline", function () { setStatus("Offline"); });
}
