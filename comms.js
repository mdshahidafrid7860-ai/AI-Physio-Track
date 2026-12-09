// comms.js - Patient-Physio Messaging, WhatsApp Share & Daily Reminders for AI PhysioTrack
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, getDocs, collection, query, where, limit
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  if (!app) return;
  var auth = getAuth(app);
  var db = getFirestore(app);

  var css = document.createElement("style");
  css.textContent =
    ".pt-comms-card{margin-top:16px}" +
    ".pt-chat-box{max-height:220px;overflow-y:auto;background:var(--navy);border:1px solid var(--line);border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:8px;margin:10px 0}" +
    ".pt-bubble{max-width:82%;padding:8px 12px;border-radius:12px;font-size:.9rem;line-height:1.4}" +
    ".pt-bubble.me{align-self:flex-end;background:var(--teal);color:var(--navy);font-weight:500}" +
    ".pt-bubble.them{align-self:flex-start;background:var(--panel);border:1px solid var(--line);color:var(--text)}" +
    ".pt-bubble small{display:block;font-size:.72rem;opacity:.75;margin-top:3px}" +
    ".pt-quick-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}" +
    ".pt-chip-btn{min-height:32px;padding:4px 10px;font-size:.8rem;border-radius:99px;background:var(--navy);border:1px solid var(--line);color:var(--teal)}" +
    ".pt-chat-row{display:flex;gap:8px}" +
    ".pt-chat-row input{flex:1;padding:10px;border-radius:8px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:.95rem}" +
    ".pt-rem-row{display:flex;gap:8px;align-items:center;margin-top:8px}" +
    ".pt-rem-row input[type=time]{padding:10px;border-radius:8px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:1rem}";
  document.head.appendChild(css);

  var currentUser = null;
  var isPhysio = false;
  var activePatientId = null;
  var patientsList = [];
  var container = null;

  function uid() {
    return (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random().toString(16).slice(2);
  }

  function fmtTime(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    return d.toLocaleDateString([], { month: "short", day: "numeric" }) + " " +
           d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  // =========================================================================
  // 1. WHATSAPP PROGRESS SUMMARY HELPER
  // =========================================================================
  function buildWhatsAppText() {
    var list = [];
    try { list = JSON.parse(localStorage.getItem("physiotrack:sessions") || "[]"); } catch (e) {}
    if (!list.length) {
      return "Hi Doctor, I just completed my AI PhysioTrack session.";
    }
    var last = list[list.length - 1];
    return (
      "*AI PhysioTrack Progress Update*\n" +
      "• Exercise: " + last.exercise + " (" + last.side + ")\n" +
      "• Reps: " + last.reps + "/" + last.goal + "\n" +
      "• Form Score: " + last.form + "\n" +
      (last.peakAngle ? "• Peak Range: " + last.peakAngle + "°\n" : "") +
      (typeof last.postPain === "number" ? "• Pain Score: " + last.postPain + "/10\n" : "") +
      "• Date: " + fmtTime(last.date)
    );
  }

  function openWhatsAppShare() {
    var text = encodeURIComponent(buildWhatsAppText());
    window.open("https://wa.me/?text=" + text, "_blank", "noopener,noreferrer");
  }

  // =========================================================================
  // 2. DAILY REMINDER SCHEDULER + .ICS CALENDAR FILE DOWNLOAD
  // =========================================================================
  var REM_KEY = "physiotrack:reminder_time";
  var reminderTimer = null;

  function startReminderWatcher(timeStr) {
    if (reminderTimer) clearInterval(reminderTimer);
    if (!timeStr) return;

    reminderTimer = setInterval(function () {
      var now = new Date();
      var hh = (now.getHours() < 10 ? "0" : "") + now.getHours();
      var mm = (now.getMinutes() < 10 ? "0" : "") + now.getMinutes();
      var cur = hh + ":" + mm;
      var todayFiredKey = "physiotrack:rem_fired:" + now.toISOString().slice(0, 10) + ":" + timeStr;

      if (cur === timeStr && !localStorage.getItem(todayFiredKey)) {
        localStorage.setItem(todayFiredKey, "1");
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("AI PhysioTrack Reminder", {
            body: "Time for your daily physiotherapy exercises! Open the app to start."
          });
        }
        if (window.PT_voice && window.PT_voice.speak) {
          window.PT_voice.speak("Reminder: It is time for your daily physiotherapy exercises.", true);
        }
      }
    }, 20000);
  }

  function downloadCalendarReminder(timeStr) {
    var parts = (timeStr || "09:00").split(":");
    var hh = parts[0] || "09";
    var mm = parts[1] || "00";
    var today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    var dtStart = today + "T" + hh + mm + "00";
    var dtEnd = today + "T" + hh + String(Math.min(59, parseInt(mm, 10) + 15)).padStart(2, "0") + "00";

    var ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//AI PhysioTrack//Reminder//EN",
      "BEGIN:VEVENT",
      "UID:" + uid() + "@physiotrack",
      "DTSTAMP:" + today + "T000000Z",
      "DTSTART:" + dtStart,
      "DTEND:" + dtEnd,
      "RRULE:FREQ=DAILY",
      "SUMMARY:AI PhysioTrack - Daily Exercise Session",
      "DESCRIPTION:Complete your prescribed physiotherapy exercises and posture check in AI PhysioTrack.",
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");

    var blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "physiotrack-daily-reminder.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  // =========================================================================
  // 3. MESSAGING THREAD RENDER & SEND
  // =========================================================================
  async function loadMessages(patientId) {
    var box = document.getElementById("ptChatBox");
    if (!box || !patientId) return;
    box.innerHTML = '<div class="small">Loading messages...</div>';

    try {
      var q = query(collection(db, "messages"), where("patientId", "==", patientId), limit(100));
      var snap = await getDocs(q);
      var msgs = snap.docs.map(function (d) { return d.data(); })
        .sort(function (a, b) { return (a.sentAt || "") > (b.sentAt || "") ? 1 : -1; });

      if (!msgs.length) {
        box.innerHTML = '<div class="small">No messages yet. Send a note or question below.</div>';
        return;
      }

      box.innerHTML = msgs.map(function (m) {
        var mine = m.senderId === currentUser.uid;
        var roleTag = m.senderRole === "physio" ? "Physiotherapist" : "Patient";
        return (
          '<div class="pt-bubble ' + (mine ? "me" : "them") + '">' +
            '<div>' + m.text.replace(/</g, "&lt;") + '</div>' +
            '<small>' + (mine ? "You" : roleTag) + ' · ' + fmtTime(m.sentAt) + '</small>' +
          '</div>'
        );
      }).join("");
      box.scrollTop = box.scrollHeight;
    } catch (e) {
      box.innerHTML = '<div class="small">Could not load messages (' + (e.code || e.message) + '). Check Firestore rules.</div>';
    }
  }

  async function sendMessage(text) {
    var clean = (text || "").trim();
    if (!clean || !currentUser || !activePatientId) return;

    var input = document.getElementById("ptChatInput");
    var sendBtn = document.getElementById("ptChatSend");
    if (sendBtn) sendBtn.disabled = true;

    try {
      await setDoc(doc(db, "messages", uid()), {
        patientId: activePatientId,
        senderId: currentUser.uid,
        senderRole: isPhysio ? "physio" : "patient",
        text: clean,
        sentAt: new Date().toISOString()
      });
      if (input) input.value = "";
      await loadMessages(activePatientId);
    } catch (e) {
      alert("Message could not be sent: " + (e.code || e.message));
    }
    if (sendBtn) sendBtn.disabled = false;
  }

  // =========================================================================
  // 4. BUILD UI CARD
  // =========================================================================
  function buildUI() {
    if (container) container.remove();
    container = document.createElement("div");
    container.className = "card pt-comms-card";

    var savedTime = "";
    try { savedTime = localStorage.getItem(REM_KEY) || "09:00"; } catch (e) {}

    var patientPickerHtml = isPhysio
      ? '<div style="margin-bottom:8px"><label for="ptChatPatient">Select Patient Thread</label>' +
        '<select id="ptChatPatient">' +
          patientsList.map(function (p) { return '<option value="' + p.uid + '">' + p.name + '</option>'; }).join("") +
        '</select></div>'
      : '';

    var quickChipsHtml = !isPhysio
      ? '<div class="pt-quick-chips">' +
          '<button type="button" class="pt-chip-btn" data-msg="Completed today\'s exercises with no pain.">Completed pain-free ✓</button>' +
          '<button type="button" class="pt-chip-btn" data-msg="Feeling mild muscle soreness after the session.">Mild soreness</button>' +
          '<button type="button" class="pt-chip-btn" data-msg="Can you review my latest form and ROM report?">Please review ROM</button>' +
        '</div>'
      : '<div class="pt-quick-chips">' +
          '<button type="button" class="pt-chip-btn" data-msg="Great progress on your form score! Keep up the consistency.">Great progress!</button>' +
          '<button type="button" class="pt-chip-btn" data-msg="Focus on moving slower and keeping your back straight during reps.">Move slower / check posture</button>' +
        '</div>';

    var reminderSectionHtml = !isPhysio
      ? '<div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--line)">' +
          '<h2>Daily Exercise Reminders</h2>' +
          '<p class="small">Set a daily reminder or add a recurring alert to your phone calendar.</p>' +
          '<div class="pt-rem-row">' +
            '<input type="time" id="ptRemTime" value="' + savedTime + '">' +
            '<button type="button" id="ptSetRemBtn" class="main" style="flex:1">Enable Alert</button>' +
          '</div>' +
          '<div class="btns" style="margin-top:8px">' +
            '<button type="button" id="ptCalIcsBtn">Add to Phone Calendar</button>' +
            '<button type="button" id="ptWaShareBtn">Share via WhatsApp</button>' +
          '</div>' +
          '<p id="ptRemStatus" class="small" style="margin-top:6px"></p>' +
        '</div>'
      : '';

    container.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center">' +
        '<h2>' + (isPhysio ? "Patient Messages" : "Message Physiotherapist") + '</h2>' +
        '<button type="button" id="ptChatRefresh" style="min-height:36px;padding:0 12px;font-size:.85rem">Refresh</button>' +
      '</div>' +
      patientPickerHtml +
      '<div class="pt-chat-box" id="ptChatBox"></div>' +
      quickChipsHtml +
      '<div class="pt-chat-row">' +
        '<input type="text" id="ptChatInput" placeholder="' + (isPhysio ? "Write guidance for patient..." : "Ask your physiotherapist...") + '">' +
        '<button type="button" id="ptChatSend" class="main" style="padding:0 16px">Send</button>' +
      '</div>' +
      reminderSectionHtml;

    var wrap = document.querySelector(".wrap");
    if (wrap) wrap.appendChild(container);

    // Wire messaging events
    document.getElementById("ptChatRefresh").addEventListener("click", function () {
      loadMessages(activePatientId);
    });
    document.getElementById("ptChatSend").addEventListener("click", function () {
      sendMessage(document.getElementById("ptChatInput").value);
    });
    document.getElementById("ptChatInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter") sendMessage(e.target.value);
    });

    container.querySelectorAll(".pt-chip-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        sendMessage(btn.getAttribute("data-msg"));
      });
    });

    if (isPhysio) {
      var patSel = document.getElementById("ptChatPatient");
      if (patSel && patSel.value) {
        activePatientId = patSel.value;
        patSel.addEventListener("change", function () {
          activePatientId = patSel.value;
          loadMessages(activePatientId);
        });
      }
    } else {
      // Wire reminder & WhatsApp events
      var remStatus = document.getElementById("ptRemStatus");
      document.getElementById("ptSetRemBtn").addEventListener("click", async function () {
        var t = document.getElementById("ptRemTime").value;
        try { localStorage.setItem(REM_KEY, t); } catch (e) {}
        if ("Notification" in window) {
          var perm = await Notification.requestPermission();
          if (perm === "granted") {
            startReminderWatcher(t);
            remStatus.textContent = "Daily reminder active for " + t + ".";
            remStatus.style.color = "var(--teal)";
          } else {
            remStatus.textContent = "Browser notifications blocked. Tap 'Add to Phone Calendar' instead.";
            remStatus.style.color = "var(--amber)";
          }
        } else {
          remStatus.textContent = "Use 'Add to Phone Calendar' for reliable background alarms on this device.";
        }
      });

      document.getElementById("ptCalIcsBtn").addEventListener("click", function () {
        var t = document.getElementById("ptRemTime").value;
        downloadCalendarReminder(t);
        remStatus.textContent = "Calendar reminder downloaded. Open it to add a daily phone alarm.";
        remStatus.style.color = "var(--teal)";
      });

      document.getElementById("ptWaShareBtn").addEventListener("click", openWhatsAppShare);
      if (savedTime) startReminderWatcher(savedTime);
    }

    if (activePatientId) loadMessages(activePatientId);
  }

  onAuthStateChanged(auth, async function (u) {
    if (container) { container.remove(); container = null; }
    currentUser = u;
    if (!u) return;

    isPhysio = false;
    try {
      var rSnap = await getDoc(doc(db, "roles", u.uid));
      if (rSnap.exists() && rSnap.data().role === "physio") isPhysio = true;
    } catch (e) {}

    if (isPhysio) {
      var pSnap = await getDocs(collection(db, "profiles"));
      patientsList = [];
      pSnap.forEach(function (d) {
        var data = d.data();
        patientsList.push({ uid: d.id, name: data.name || data.email || d.id });
      });
      activePatientId = patientsList.length ? patientsList[0].uid : null;
    } else {
      activePatientId = u.uid;
    }

    buildUI();
  });
})();
