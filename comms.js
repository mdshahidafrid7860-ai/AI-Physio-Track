// comms.js - Expanded Patient–Physiotherapist Chat in Profile Tab (Large Typing Area + Thread History)
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, getDocs, addDoc, collection, query, orderBy, limit, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  var auth = app ? getAuth(app) : null;
  var db = app ? getFirestore(app) : null;
  if (!auth || !db) return;

  var css = document.createElement("style");
  css.textContent =
    ".pt-chat-box{margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}" +
    ".pt-chat-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}" +
    ".pt-chat-head h3{margin:0;font-size:1.02rem;color:var(--teal)}" +
    ".pt-chat-pat-row{margin-bottom:10px}" +
    ".pt-chat-pat-row select{width:100%;min-height:44px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:.94rem}" +

    /* Expanded scrollable chat history */
    ".pt-chat-log{" +
      "min-height:240px;" +
      "max-height:360px;" +
      "overflow-y:auto;" +
      "background:var(--navy);" +
      "border:1px solid var(--line);" +
      "border-radius:12px;" +
      "padding:12px;" +
      "display:flex;" +
      "flex-direction:column;" +
      "gap:10px;" +
      "scroll-behavior:smooth;" +
    "}" +
    ".pt-chat-bubble{" +
      "max-width:86%;" +
      "padding:10px 12px;" +
      "border-radius:12px;" +
      "font-size:.94rem;" +
      "line-height:1.45;" +
      "word-break:break-word;" +
      "white-space:pre-wrap;" +
    "}" +
    ".pt-chat-bubble.me{" +
      "align-self:flex-end;" +
      "background:rgba(45,212,191,.18);" +
      "border:1px solid rgba(45,212,191,.45);" +
      "color:var(--text);" +
    "}" +
    ".pt-chat-bubble.them{" +
      "align-self:flex-start;" +
      "background:var(--panel);" +
      "border:1px solid var(--line);" +
      "color:var(--text);" +
    "}" +
    ".pt-chat-meta{font-size:.72rem;color:var(--muted);margin-bottom:3px;font-weight:700}" +

    /* Large multi-line typing box stacked cleanly above Send button */
    ".pt-chat-compose{display:flex;flex-direction:column;gap:8px;margin-top:10px}" +
    ".pt-chat-textarea{" +
      "width:100%;" +
      "min-height:84px;" +
      "max-height:180px;" +
      "padding:10px 12px;" +
      "border-radius:12px;" +
      "border:1.5px solid var(--teal);" +
      "background:var(--navy);" +
      "color:var(--text);" +
      "font-family:inherit;" +
      "font-size:16px;" +
      "line-height:1.45;" +
      "resize:vertical;" +
      "box-sizing:border-box;" +
    "}" +
    ".pt-chat-textarea:focus{outline:none;box-shadow:0 0 0 3px rgba(45,212,191,.22)}" +
    ".pt-chat-footer{display:flex;justify-content:space-between;align-items:center;gap:8px}" +
    ".pt-chat-send-btn{width:auto!important;min-width:120px;min-height:42px;padding:0 18px;font-size:.94rem}";
  document.head.appendChild(css);

  var chatSection = document.createElement("div");
  chatSection.className = "pt-chat-box";
  chatSection.style.display = "none";
  chatSection.innerHTML =
    '<div class="pt-chat-head">' +
      '<div>' +
        '<h3 id="ptChatTitle">Message Physiotherapist</h3>' +
        '<p class="small" id="ptChatSub" style="margin:2px 0 0">Ask questions about pain, form, or your rehab plan</p>' +
      '</div>' +
    '</div>' +

    '<div class="pt-chat-pat-row" id="ptChatPatRow" style="display:none">' +
      '<label for="ptChatPatientSel">Select Patient Thread</label>' +
      '<select id="ptChatPatientSel"><option value="">All Patients</option></select>' +
    '</div>' +

    '<div class="pt-chat-log" id="ptChatLog">' +
      '<p class="small" style="text-align:center;margin:auto">No messages yet. Start the conversation below.</p>' +
    '</div>' +

    '<div class="pt-chat-compose">' +
      '<textarea id="ptChatInput" class="pt-chat-textarea" rows="3" placeholder="Type your full message here so you can read everything clearly before sending…"></textarea>' +
      '<div class="pt-chat-footer">' +
        '<span class="small" id="ptChatStatus" style="margin:0">Enter to send &bull; Shift+Enter for new line</span>' +
        '<button type="button" id="ptChatSendBtn" class="main pt-chat-send-btn">Send Message</button>' +
      '</div>' +
    '</div>';

  function mountIntoProfileCard() {
    var profCard = document.querySelector(".pt-prof-card");
    if (profCard && !profCard.contains(chatSection)) {
      var menuList = profCard.querySelector(".pt-menu-list");
      if (menuList) profCard.insertBefore(chatSection, menuList);
      else profCard.appendChild(chatSection);
      return true;
    }
    return false;
  }

  if (!mountIntoProfileCard()) {
    var mountObs = new MutationObserver(function () {
      if (mountIntoProfileCard()) mountObs.disconnect();
    });
    mountObs.observe(document.body, { childList: true, subtree: true });
  }

  var chatLogEl = chatSection.querySelector("#ptChatLog");
  var chatInputEl = chatSection.querySelector("#ptChatInput");
  var sendBtnEl = chatSection.querySelector("#ptChatSendBtn");
  var statusEl = chatSection.querySelector("#ptChatStatus");
  var patRowEl = chatSection.querySelector("#ptChatPatRow");
  var patSelEl = chatSection.querySelector("#ptChatPatientSel");

  var currentUser = null;
  var isClinician = false;
  var allMsgs = [];
  var patientNames = {};
  var unsubMsgs = null;

  // Auto-grow textarea height as patient types longer notes
  chatInputEl.addEventListener("input", function () {
    chatInputEl.style.height = "84px";
    chatInputEl.style.height = Math.min(180, chatInputEl.scrollHeight) + "px";
  });

  chatInputEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendBtnEl.click();
    }
  });

  function formatTime(iso) {
    if (!iso) return "";
    try {
      var d = new Date(iso);
      return d.toLocaleDateString([], { month: "short", day: "numeric" }) + " " +
             d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return "";
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function renderMessages() {
    if (!currentUser) return;
    var filterPatId = isClinician ? patSelEl.value : currentUser.uid;

    var visible = allMsgs.filter(function (m) {
      var threadId = m.patientId || m.threadId || m.senderId;
      if (isClinician) {
        return !filterPatId || threadId === filterPatId;
      }
      return threadId === currentUser.uid || m.recipientId === currentUser.uid;
    });

    if (!visible.length) {
      chatLogEl.innerHTML = '<p class="small" style="text-align:center;margin:auto">No messages yet. Type your message below.</p>';
      return;
    }

    chatLogEl.innerHTML = visible.map(function (m) {
      var isMe = m.senderId === currentUser.uid;
      var senderLabel = isMe
        ? "You"
        : (m.senderName || patientNames[m.senderId] || (m.senderRole === "physio" ? "Physiotherapist" : "Patient"));
      var timeStr = formatTime(m.createdAt);

      return (
        '<div class="pt-chat-bubble ' + (isMe ? "me" : "them") + '">' +
          '<div class="pt-chat-meta">' + escapeHtml(senderLabel) + (timeStr ? " • " + timeStr : "") + '</div>' +
          '<div>' + escapeHtml(m.text) + '</div>' +
        '</div>'
      );
    }).join("");

    chatLogEl.scrollTop = chatLogEl.scrollHeight;
  }

  patSelEl.addEventListener("change", renderMessages);

  async function loadPatientNamesForChat() {
    var sources = ["patient_directory", "physio_roster", "users"];
    for (var i = 0; i < sources.length; i++) {
      try {
        var snap = await getDocs(collection(db, sources[i]));
        snap.forEach(function (d) {
          var data = d.data() || {};
          var pId = data.patientId || data.uid || d.id;
          var n = (data.name || data.displayName || data.fullName || "").trim();
          if (pId && n) patientNames[pId] = n;
        });
      } catch (e) {}
    }

    var prev = patSelEl.value;
    patSelEl.innerHTML = '<option value="">All Patient Conversations</option>';
    Object.keys(patientNames).sort(function (a, b) {
      return patientNames[a].localeCompare(patientNames[b]);
    }).forEach(function (pId) {
      var opt = document.createElement("option");
      opt.value = pId;
      opt.textContent = patientNames[pId];
      patSelEl.appendChild(opt);
    });
    if (prev) patSelEl.value = prev;
  }

  sendBtnEl.addEventListener("click", async function () {
    if (!currentUser) return;
    var text = chatInputEl.value.trim();
    if (!text) return;

    var targetPatientId = isClinician ? patSelEl.value : currentUser.uid;
    if (isClinician && !targetPatientId) {
      statusEl.textContent = "Select a patient from the dropdown above first.";
      statusEl.style.color = "var(--red)";
      return;
    }

    sendBtnEl.disabled = true;
    statusEl.textContent = "Sending…";
    statusEl.style.color = "var(--muted)";

    try {
      await addDoc(collection(db, "messages"), {
        patientId: targetPatientId,
        threadId: targetPatientId,
        senderId: currentUser.uid,
        senderName: currentUser.displayName || (isClinician ? "Physiotherapist" : "Patient"),
        senderRole: isClinician ? "physio" : "patient",
        text: text,
        createdAt: new Date().toISOString()
      });

      chatInputEl.value = "";
      chatInputEl.style.height = "84px";
      statusEl.textContent = "Sent ✓";
      statusEl.style.color = "var(--teal)";
      setTimeout(function () {
        statusEl.textContent = "Enter to send • Shift+Enter for new line";
        statusEl.style.color = "var(--muted)";
      }, 1800);
    } catch (err) {
      statusEl.textContent = "Error: " + err.message;
      statusEl.style.color = "var(--red)";
    } finally {
      sendBtnEl.disabled = false;
    }
  });

  async function checkClinicianRole(user) {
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

  onAuthStateChanged(auth, async function (user) {
    if (unsubMsgs) { unsubMsgs(); unsubMsgs = null; }
    currentUser = user;

    if (!user) {
      chatSection.style.display = "none";
      allMsgs = [];
      return;
    }

    mountIntoProfileCard();
    isClinician = await checkClinicianRole(user);
    chatSection.style.display = "block";
    patRowEl.style.display = isClinician ? "block" : "none";

    chatSection.querySelector("#ptChatTitle").textContent = isClinician
      ? "Patient Messages"
      : "Message Physiotherapist";
    chatSection.querySelector("#ptChatSub").textContent = isClinician
      ? "Reply to patient questions and check-in notes"
      : "Ask questions about pain, form, or your rehab plan";

    if (isClinician) {
      await loadPatientNamesForChat();
    }

    var q = query(collection(db, "messages"), orderBy("createdAt", "asc"), limit(150));
    unsubMsgs = onSnapshot(q, function (snap) {
      allMsgs = snap.docs.map(function (d) { return d.data() || {}; });
      renderMessages();
    });
  });
})();
