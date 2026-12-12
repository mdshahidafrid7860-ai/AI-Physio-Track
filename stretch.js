// stretch.js - Guided Clinical Stretching, Program Handoff & Cloud Session Sync
(function () {
  var HISTORY_KEY = "physiotrack:sessions";

  var STRETCHES = [
    {
      name: "Upper Trapezius Neck Stretch",
      region: "Neck & Upper Back",
      targetHoldSec: 20,
      cue: "Gently tilt ear toward shoulder while keeping the opposite shoulder relaxed down.",
      formTip: "Avoid shrugging the opposite shoulder or rotating your chin upward."
    },
    {
      name: "Cross-Body Posterior Shoulder Stretch",
      region: "Shoulder",
      targetHoldSec: 20,
      cue: "Bring one arm straight across your chest and gently press above the elbow with your opposite hand.",
      formTip: "Keep your shoulder blade down away from your ear; do not twist your torso."
    },
    {
      name: "Overhead Triceps & Lat Stretch",
      region: "Shoulder & Upper Back",
      targetHoldSec: 20,
      cue: "Reach one hand down behind your neck and gently guide the elbow upward with your other hand.",
      formTip: "Keep your ribs tucked down so your lower back does not arch."
    },
    {
      name: "Wall / Doorway Pectoralis Stretch",
      region: "Chest & Posture",
      targetHoldSec: 25,
      cue: "Place forearm against a wall/doorframe at shoulder height and gently lean chest forward.",
      formTip: "Stop at a mild-to-moderate chest pull; avoid poking your head forward."
    },
    {
      name: "Standing Hamstring Stretch",
      region: "Hip & Knee",
      targetHoldSec: 30,
      cue: "Place heel slightly forward with knee straight and hinge forward from your hips.",
      formTip: "Keep your spine neutral and chest lifted—do not round your lower back."
    },
    {
      name: "Standing Quadriceps Stretch",
      region: "Hip & Knee",
      targetHoldSec: 25,
      cue: "Hold a wall for balance, bend one knee behind you, and gently pull your ankle toward your glutes.",
      formTip: "Keep both knees close together and tuck your pelvis slightly under."
    },
    {
      name: "Hip Flexor Lunge Stretch",
      region: "Hip & Pelvis",
      targetHoldSec: 30,
      cue: "Step one foot back into a gentle split stance and shift your hips forward until you feel a front-hip stretch.",
      formTip: "Squeeze the back glute and keep your torso upright without arching your lower back."
    },
    {
      name: "Standing Calf (Gastrocnemius) Wall Stretch",
      region: "Knee & Ankle",
      targetHoldSec: 25,
      cue: "Step one leg straight back with your heel flat on the floor and lean gently toward the wall.",
      formTip: "Keep your back knee straight and toes pointing straight ahead."
    }
  ];

  var css = document.createElement("style");
  css.textContent =
    ".pt-stretch-card{margin-top:14px;border-left:4px solid #38bdf8;transition:box-shadow .3s}" +
    ".pt-stretch-card.pt-highlight{box-shadow:0 0 22px rgba(56,189,248,.35)}" +
    ".pt-stretch-head{display:flex;justify-content:space-between;align-items:center;gap:8px}" +
    ".pt-stretch-head h3{margin:0;font-size:1.02rem;color:#38bdf8}" +
    ".pt-stretch-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}" +
    ".pt-stretch-card select{width:100%;min-height:44px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:.93rem}" +
    ".pt-stretch-cue{background:var(--navy);border:1px solid var(--line);border-radius:10px;padding:10px;font-size:.86rem;line-height:1.45;margin-bottom:10px}" +
    ".pt-stretch-timer-box{display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--navy);border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:10px}" +
    ".pt-stretch-clock{font-size:2rem;font-weight:800;color:#38bdf8;font-variant-numeric:tabular-nums}" +
    ".pt-stretch-ring{height:8px;background:var(--panel);border-radius:99px;overflow:hidden;border:1px solid var(--line);margin-bottom:10px}" +
    ".pt-stretch-ring i{display:block;height:100%;width:0%;background:#38bdf8;transition:width .25s linear}" +
    ".pt-stretch-btns{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}" +
    ".pt-stretch-btns button{min-height:42px;font-size:.88rem}" +
    "@media(max-width:480px){.pt-stretch-grid{grid-template-columns:1fr}}";
  document.head.appendChild(css);

  var wrap = document.querySelector(".wrap");
  var camCard = document.getElementById("cam") ? document.getElementById("cam").closest(".card") : null;
  if (!wrap) return;

  var card = document.createElement("div");
  card.className = "card pt-stretch-card";
  card.innerHTML =
    '<div class="pt-stretch-head">' +
      '<div>' +
        '<h3>Guided Stretching &amp; Hold Timer</h3>' +
        '<p class="small" style="margin:2px 0 0">Static flexibility holds with audio countdown &amp; form cues</p>' +
      '</div>' +
      '<span style="font-size:.76rem;font-weight:700;padding:4px 10px;border-radius:99px;background:rgba(56,189,248,.14);color:#38bdf8;border:1px solid rgba(56,189,248,.35)">Mobility</span>' +
    '</div>' +

    '<div class="pt-stretch-grid">' +
      '<div>' +
        '<label for="ptStretchSel">Select Stretch</label>' +
        '<select id="ptStretchSel"></select>' +
      '</div>' +
      '<div>' +
        '<label for="ptStretchSide">Target Side &amp; Hold Time</label>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' +
          '<select id="ptStretchSide"><option value="Right">Right</option><option value="Left">Left</option><option value="Both">Both</option></select>' +
          '<select id="ptStretchSec"><option value="15">15 sec</option><option value="20" selected>20 sec</option><option value="30">30 sec</option><option value="45">45 sec</option></select>' +
        '</div>' +
      '</div>' +
    '</div>' +

    '<div class="pt-stretch-cue" id="ptStretchCueBox"></div>' +

    '<div class="pt-stretch-timer-box">' +
      '<div>' +
        '<div class="small" id="ptStretchStatus">Ready — get into stretch position, then tap Start Hold</div>' +
        '<div style="font-size:.84rem;color:var(--muted);margin-top:4px">Completed Sets Today: <b id="ptStretchSets" style="color:var(--teal)">0</b></div>' +
      '</div>' +
      '<div class="pt-stretch-clock" id="ptStretchClock">00:20</div>' +
    '</div>' +

    '<div class="pt-stretch-ring"><i id="ptStretchBar"></i></div>' +

    '<div class="pt-stretch-btns">' +
      '<button type="button" id="ptStretchStartBtn" class="main">▶ Start Hold</button>' +
      '<button type="button" id="ptStretchResetBtn">Reset</button>' +
      '<button type="button" id="ptStretchSaveBtn">Save Stretch</button>' +
    '</div>';

  if (camCard && camCard.nextSibling) {
    wrap.insertBefore(card, camCard.nextSibling);
  } else {
    wrap.appendChild(card);
  }

  var stretchSel = document.getElementById("ptStretchSel");
  var sideSel = document.getElementById("ptStretchSide");
  var secSel = document.getElementById("ptStretchSec");
  var cueBox = document.getElementById("ptStretchCueBox");
  var clockEl = document.getElementById("ptStretchClock");
  var statusEl = document.getElementById("ptStretchStatus");
  var barEl = document.getElementById("ptStretchBar");
  var setsEl = document.getElementById("ptStretchSets");
  var startBtn = document.getElementById("ptStretchStartBtn");

  STRETCHES.forEach(function (st, idx) {
    var opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = st.name + " (" + st.region + ")";
    stretchSel.appendChild(opt);
  });

  var timerId = null;
  var totalSeconds = 20;
  var remainingSeconds = 20;
  var completedSets = 0;

  function speakCue(text) {
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(text);
        u.rate = 0.98;
        window.speechSynthesis.speak(u);
      }
    } catch (e) {}
  }

  function formatClock(sec) {
    var s = Math.max(0, Math.floor(sec));
    return "00:" + (s < 10 ? "0" + s : String(s));
  }

  function updateDisplay() {
    clockEl.textContent = formatClock(remainingSeconds);
    var pct = totalSeconds > 0 ? Math.round(((totalSeconds - remainingSeconds) / totalSeconds) * 100) : 0;
    barEl.style.width = Math.min(100, Math.max(0, pct)) + "%";
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    startBtn.textContent = "▶ Start Hold";
  }

  function syncStretchInfo(customHoldSec) {
    stopTimer();
    var item = STRETCHES[Number(stretchSel.value) || 0];
    var targetSec = customHoldSec || item.targetHoldSec;
    var hasSecOpt = Array.from(secSel.options).some(function (o) { return Number(o.value) === Number(targetSec); });
    if (!hasSecOpt) {
      var opt = document.createElement("option");
      opt.value = String(targetSec);
      opt.textContent = targetSec + " sec";
      secSel.appendChild(opt);
    }
    secSel.value = String(targetSec);
    totalSeconds = Number(targetSec);
    remainingSeconds = totalSeconds;
    cueBox.innerHTML =
      '<div><b>How to perform:</b> ' + item.cue + '</div>' +
      '<div style="color:var(--amber);margin-top:4px"><b>Posture Check:</b> ' + item.formTip + '</div>';
    statusEl.textContent = "Ready — hold gently without bouncing";
    updateDisplay();
  }

  // Expose public API so `programs.js` can load any prescribed stretch directly
  window.PT_stretch = {
    list: STRETCHES.map(function (s) { return s.name; }),
    loadStretch: function (stretchName, sideLabel, holdSec) {
      var clean = String(stretchName || "").replace(/\s*\(Stretch\)\s*$/i, "").trim().toLowerCase();
      var idx = STRETCHES.findIndex(function (s) {
        return s.name.toLowerCase() === clean || s.name.toLowerCase().indexOf(clean) !== -1;
      });
      if (idx === -1) return false;

      stretchSel.value = String(idx);
      if (sideLabel) {
        var sLow = String(sideLabel).toLowerCase();
        sideSel.value = sLow.indexOf("left") !== -1 ? "Left" : (sLow.indexOf("both") !== -1 ? "Both" : "Right");
      }
      var parsedHold = parseInt(holdSec, 10);
      syncStretchInfo(parsedHold >= 10 ? parsedHold : null);

      setTimeout(function () {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        card.classList.add("pt-highlight");
        setTimeout(function () { card.classList.remove("pt-highlight"); }, 1800);
      }, 150);
      return true;
    }
  };

  stretchSel.addEventListener("change", function () { syncStretchInfo(); });
  secSel.addEventListener("change", function () {
    stopTimer();
    totalSeconds = parseInt(secSel.value, 10) || 20;
    remainingSeconds = totalSeconds;
    updateDisplay();
  });

  startBtn.addEventListener("click", function () {
    if (timerId) {
      stopTimer();
      statusEl.textContent = "Paused at " + remainingSeconds + "s";
      return;
    }

    if (remainingSeconds <= 0) {
      remainingSeconds = totalSeconds;
    }

    var item = STRETCHES[Number(stretchSel.value) || 0];
    startBtn.textContent = "⏸ Pause";
    statusEl.textContent = "Holding " + item.name + " (" + sideSel.value + ")… breathe steadily";
    speakCue("Hold the stretch for " + remainingSeconds + " seconds. Breathe steadily.");

    timerId = setInterval(function () {
      remainingSeconds -= 1;
      updateDisplay();

      if (remainingSeconds === 10) {
        speakCue("10 seconds remaining");
      } else if (remainingSeconds <= 3 && remainingSeconds > 0) {
        speakCue(String(remainingSeconds));
      }

      if (remainingSeconds <= 0) {
        stopTimer();
        completedSets += 1;
        setsEl.textContent = String(completedSets);
        statusEl.textContent = "✓ Hold complete! Relax slowly before the next set.";
        speakCue("Hold complete. Relax slowly.");
      }
    }, 1000);
  });

  document.getElementById("ptStretchResetBtn").addEventListener("click", function () {
    stopTimer();
    remainingSeconds = totalSeconds;
    statusEl.textContent = "Timer reset";
    updateDisplay();
  });

  document.getElementById("ptStretchSaveBtn").addEventListener("click", function () {
    var item = STRETCHES[Number(stretchSel.value) || 0];
    var setsToSave = Math.max(1, completedSets);
    var entry = {
      id: "str_" + Date.now(),
      date: new Date().toLocaleDateString(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      exercise: item.name + " (Stretch)",
      side: sideSel.value,
      reps: setsToSave,
      goal: 3,
      maxAngle: totalSeconds + "s hold",
      quality: 100
    };
    try {
      var list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      list.unshift(entry);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 100)));
      window.dispatchEvent(new Event("physiotrack:saved"));
      statusEl.textContent = "✓ Saved " + setsToSave + " set(s) of " + item.name + " to History!";
      completedSets = 0;
      setsEl.textContent = "0";
    } catch (e) {}
  });

  syncStretchInfo();
})();
