// motivation.js - 7-Day Adherence Streak, Emoji Pain Faces & Tab/Modal i18n for AI PhysioTrack
(function () {
  var css = document.createElement("style");
  css.textContent =
    ".pt-streak-card{margin-bottom:12px;border:1px solid var(--line);background:linear-gradient(135deg,rgba(45,212,191,.1),rgba(18,35,61,.95))}" +
    ".pt-streak-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}" +
    ".pt-streak-head b{font-size:1rem;color:var(--teal)}" +
    ".pt-streak-badge{background:rgba(45,212,191,.18);color:var(--teal);padding:3px 10px;border-radius:99px;font-size:.8rem;font-weight:700}" +
    ".pt-week-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center}" +
    ".pt-day-pill{background:var(--navy);border:1px solid var(--line);border-radius:10px;padding:8px 2px;font-size:.75rem;color:var(--muted)}" +
    ".pt-day-pill.done{border-color:var(--teal);background:rgba(45,212,191,.16);color:var(--text);font-weight:700}" +
    ".pt-day-pill.today{box-shadow:0 0 0 1px var(--amber)}" +
    ".pt-day-dot{display:block;font-size:1rem;margin-top:3px}" +
    ".pt-vas-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:52px;padding:4px 0}" +
    ".pt-vas-face{font-size:1.1rem;line-height:1}";
  document.head.appendChild(css);

  // =========================================================================
  // 1. REGISTER HINDI & URDU TRANSLATIONS FOR TABS, STREAKS & PAIN MODALS
  // =========================================================================
  if (window.PT_i18n && typeof window.PT_i18n.addTranslations === "function") {
    window.PT_i18n.addTranslations("hi", {
      "Exercise": "व्यायाम",
      "Program": "प्रोग्राम",
      "Posture": "पॉश्चर",
      "History": "इतिहास",
      "Weekly Consistency": "साप्ताहिक नियमितता",
      "Today's Program": "आज का प्रोग्राम",
      "Recovery Rest Timer": "आराम का समय",
      "Ready Now": "अब तैयार हैं",
      "Share Summary": "रिपोर्ट भेजें",
      "Before you start: Rate your current pain (0–10)": "शुरू करने से पहले: अभी का दर्द बताएं (0–10)",
      "Set finished! Rate your pain during this set (0–10)": "सेट पूरा हुआ! व्यायाम के दौरान दर्द बताएं (0–10)",
      "0 = No pain · 5 = Moderate · 10 = Severe pain": "0 = कोई दर्द नहीं · 5 = मध्यम · 10 = तेज़ दर्द"
    });

    window.PT_i18n.addTranslations("ur", {
      "Exercise": "ورزش",
      "Program": "پروگرام",
      "Posture": "پوسچر",
      "History": "ریکارڈ",
      "Weekly Consistency": "ہفتہ وار باقاعدگی",
      "Today's Program": "آج کا پروگرام",
      "Recovery Rest Timer": "آرام کا وقت",
      "Ready Now": "اب تیار ہیں",
      "Share Summary": "رپورٹ شیئر کریں",
      "Before you start: Rate your current pain (0–10)": "شروع کرنے سے پہلے: موجودہ درد بتائیں (0–10)",
      "Set finished! Rate your pain during this set (0–10)": "سیٹ مکمل ہوا! ورزش کے دوران درد بتائیں (0–10)",
      "0 = No pain · 5 = Moderate · 10 = Severe pain": "0 = کوئی درد نہیں · 5 = درمیانہ · 10 = شدید درد"
    });
  }

  // =========================================================================
  // 2. 7-DAY ADHERENCE STREAK STRIP (MON – SUN)
  // =========================================================================
  var streakCard = null;

  function getSessionDatesSet() {
    var set = {};
    try {
      var list = JSON.parse(localStorage.getItem("physiotrack:sessions") || "[]");
      list.forEach(function (s) {
        if (s && s.date) set[s.date.slice(0, 10)] = true;
      });
    } catch (e) {}
    return set;
  }

  function calculateStreak(datesSet) {
    var streak = 0;
    var d = new Date();
    // If not done today yet, check starting from yesterday so active streak stays encouraging
    var todayIso = d.toISOString().slice(0, 10);
    if (!datesSet[todayIso]) d.setDate(d.getDate() - 1);

    while (true) {
      var iso = d.toISOString().slice(0, 10);
      if (datesSet[iso]) {
        streak++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  function renderStreakCard() {
    var datesSet = getSessionDatesSet();
    var streak = calculateStreak(datesSet);
    var dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    // Find Monday of current week
    var now = new Date();
    var dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
    var diffToMon = (dayOfWeek === 0 ? -6 : 1 - dayOfWeek);
    var monday = new Date(now);
    monday.setDate(now.getDate() + diffToMon);
    var todayIso = now.toISOString().slice(0, 10);

    var pillsHtml = "";
    for (var i = 0; i < 7; i++) {
      var cur = new Date(monday);
      cur.setDate(monday.getDate() + i);
      var iso = cur.toISOString().slice(0, 10);
      var done = !!datesSet[iso];
      var isToday = iso === todayIso;
      pillsHtml +=
        '<div class="pt-day-pill ' + (done ? "done" : "") + (isToday ? " today" : "") + '">' +
          '<span>' + dayNames[i] + '</span>' +
          '<span class="pt-day-dot">' + (done ? "✅" : "○") + '</span>' +
        '</div>';
    }

    if (!streakCard) {
      streakCard = document.createElement("div");
      streakCard.className = "card pt-streak-card";
      var wrap = document.querySelector(".wrap");
      var progCard = document.querySelector(".pt-prog-card");
      var dashCard = document.querySelector(".dash");
      if (progCard && progCard.parentNode) progCard.parentNode.insertBefore(streakCard, progCard);
      else if (dashCard && dashCard.parentNode) dashCard.parentNode.insertBefore(streakCard, dashCard);
      else if (wrap) wrap.appendChild(streakCard);
    }

    streakCard.innerHTML =
      '<div class="pt-streak-head">' +
        '<b>Weekly Consistency</b>' +
        '<span class="pt-streak-badge">' + (streak > 0 ? "🔥 " + streak + "-Day Streak" : "Start your streak today") + '</span>' +
      '</div>' +
      '<div class="pt-week-grid">' + pillsHtml + '</div>';
  }

  // =========================================================================
  // 3. ENHANCE VAS PAIN BUTTONS WITH VISUAL EMOJI FACES
  // =========================================================================
  var FACES = ["😊", "😊", "🙂", "🙂", "😐", "😐", "😟", "😟", "😣", "😣", "😭"];

  var modalObs = new MutationObserver(function (mutations) {
    mutations.forEach(function (m) {
      m.addedNodes.forEach(function (node) {
        if (node.nodeType !== 1) return;
        var btns = node.querySelectorAll ? node.querySelectorAll(".pt-vas-btn") : [];
        btns.forEach(function (b) {
          if (b.querySelector(".pt-vas-face")) return;
          var val = parseInt(b.getAttribute("data-val"), 10);
          var face = FACES[val] || "🙂";
          b.innerHTML = '<span class="pt-vas-face">' + face + '</span><span>' + val + '</span>';
        });
      });
    });
  });
  modalObs.observe(document.body, { childList: true });

  // Refresh streak strip whenever a new session is saved
  window.addEventListener("physiotrack:saved", renderStreakCard);
  setTimeout(renderStreakCard, 350);
})();
