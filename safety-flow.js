// safety-flow.js - VAS Pain Check-In, Rest Timer & Share Summary for AI PhysioTrack
(function () {
  var css = document.createElement("style");
  css.textContent =
    ".pt-modal-bg{position:fixed;inset:0;z-index:1600;background:rgba(10,22,40,.92);display:flex;align-items:center;justify-content:center;padding:16px}" +
    ".pt-modal{width:100%;max-width:420px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:18px;box-shadow:0 12px 32px rgba(0,0,0,.5);text-align:center}" +
    ".pt-modal h3{margin:0 0 6px;font-size:1.2rem;color:var(--teal)}" +
    ".pt-vas-row{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:14px 0}" +
    ".pt-vas-btn{min-height:44px;padding:0;font-size:.95rem;border-radius:8px;border:1px solid var(--line);background:var(--navy);color:var(--text)}" +
    ".pt-vas-btn.sel{background:var(--teal);color:var(--navy);border-color:var(--teal);font-weight:700}" +
    ".pt-vas-btn.high.sel{background:var(--red);color:#fff;border-color:var(--red)}" +
    ".pt-timer-ring{font-size:3rem;font-weight:800;color:var(--teal);margin:12px 0}" +
    ".pt-alert-banner{background:rgba(248,113,113,.15);border:1px solid var(--red);color:var(--red);padding:10px;border-radius:10px;font-size:.88rem;margin:10px 0;text-align:left}";
  document.head.appendChild(css);

  var prePainScore = null;
  var postPainScore = null;
  var lastSavedSummary = "";

  function speakCue(text) {
    if (window.PT_voice && typeof window.PT_voice.speak === "function") {
      window.PT_voice.speak(text, true);
    }
  }

  // 1. Prompt Pre-Session Pain Check when Start Camera is clicked (once per session)
  var startBtn = document.getElementById("startBtn");
  if (startBtn) {
    startBtn.addEventListener("click", function () {
      if (prePainScore === null) {
        showPainModal("Before you start: Rate your current pain (0–10)", function (score) {
          prePainScore = score;
          if (score >= 7) {
            alert("High resting pain (" + score + "/10). Please keep movements gentle and stop immediately if pain increases.");
          }
        });
      }
    });
  }

  // 2. Intercept Save Session to record Post-Set Pain Score & check for flare-ups
  var saveBtn = document.getElementById("saveBtn");
  if (saveBtn) {
    saveBtn.addEventListener("click", function (e) {
      if (saveBtn._bypassPain) {
        saveBtn._bypassPain = false;
        return;
      }
      var repsEl = document.getElementById("reps");
      if (!repsEl || parseInt(repsEl.textContent, 10) === 0) return;

      e.stopImmediatePropagation();
      showPainModal("Set finished! Rate your pain during this set (0–10)", function (score) {
        postPainScore = score;
        // Attach pain scores to the latest saved session after index.html saves it
        setTimeout(function () {
          try {
            var list = JSON.parse(localStorage.getItem("physiotrack:sessions") || "[]");
            if (list.length) {
              var last = list[list.length - 1];
              last.prePain = prePainScore;
              last.postPain = postPainScore;
              last.painSpike = (prePainScore !== null) ? (postPainScore - prePainScore) : 0;
              localStorage.setItem("physiotrack:sessions", JSON.stringify(list));

              lastSavedSummary =
                "AI PhysioTrack Summary:\n" +
                "• Exercise: " + last.exercise + " (" + last.side + ")\n" +
                "• Completed: " + last.reps + "/" + last.goal + " reps\n" +
                "• Form Score: " + last.form + "\n" +
                (last.peakAngle ? "• Peak Angle: " + last.peakAngle + "°\n" : "") +
                "• Pain Score: " + postPainScore + "/10";
            }
          } catch (err) {}

          // Check for clinical pain flare-up
          var spike = (prePainScore !== null) ? (postPainScore - prePainScore) : 0;
          if (postPainScore >= 6 || spike >= 2) {
            speakCue("Pain level is high. Please rest and consult your physiotherapist before continuing.");
            showFlareUpWarning(postPainScore, spike);
          } else {
            startRestTimer(30);
          }
        }, 120);

        saveBtn._bypassPain = true;
        saveBtn.click();
      });
    }, true);
  }

  function showPainModal(title, onSelect) {
    var bg = document.createElement("div");
    bg.className = "pt-modal-bg";
    var chosen = 0;

    var btnsHtml = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) {
      var cls = n >= 6 ? "pt-vas-btn high" : "pt-vas-btn";
      return '<button type="button" class="' + cls + '" data-val="' + n + '">' + n + '</button>';
    }).join("");

    bg.innerHTML =
      '<div class="pt-modal">' +
        '<h3>' + title + '</h3>' +
        '<p class="small">0 = No pain · 5 = Moderate · 10 = Severe pain</p>' +
        '<div class="pt-vas-row">' + btnsHtml + '</div>' +
        '<div class="btns">' +
          '<button type="button" id="ptPainSkip">Skip</button>' +
          '<button type="button" id="ptPainConfirm" class="main">Confirm (0/10)</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(bg);

    var confirmBtn = document.getElementById("ptPainConfirm");
    bg.querySelectorAll(".pt-vas-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        bg.querySelectorAll(".pt-vas-btn").forEach(function (x) { x.classList.remove("sel"); });
        b.classList.add("sel");
        chosen = parseInt(b.getAttribute("data-val"), 10);
        confirmBtn.textContent = "Confirm (" + chosen + "/10)";
      });
    });

    document.getElementById("ptPainSkip").addEventListener("click", function () {
      bg.remove();
      onSelect(0);
    });

    confirmBtn.addEventListener("click", function () {
      bg.remove();
      onSelect(chosen);
    });
  }

  function showFlareUpWarning(score, spike) {
    var bg = document.createElement("div");
    bg.className = "pt-modal-bg";
    bg.innerHTML =
      '<div class="pt-modal">' +
        '<h3 style="color:var(--red)">Pain Safety Alert</h3>' +
        '<div class="pt-alert-banner">' +
          '<b>Recorded Pain: ' + score + '/10' + (spike >= 2 ? ' (+' + spike + ' increase)' : '') + '</b><br>' +
          'Your pain increased significantly during this set. Stop this exercise for today, rest the joint, and let your physiotherapist review this session.' +
        '</div>' +
        '<div class="btns">' +
          '<button type="button" id="ptShareAlertBtn">Share with Physio</button>' +
          '<button type="button" id="ptAckAlertBtn" class="main">Stop &amp; Rest</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(bg);

    document.getElementById("ptShareAlertBtn").addEventListener("click", function () {
      shareSummary();
    });
    document.getElementById("ptAckAlertBtn").addEventListener("click", function () {
      var stopBtn = document.getElementById("stopBtn");
      if (stopBtn && !stopBtn.disabled) stopBtn.click();
      bg.remove();
    });
  }

  // 3. Hands-Free 30-Second Rest Countdown + Share Progress Button
  function startRestTimer(seconds) {
    var left = seconds;
    speakCue("Set saved. Rest for " + seconds + " seconds.");

    var bg = document.createElement("div");
    bg.className = "pt-modal-bg";
    bg.innerHTML =
      '<div class="pt-modal">' +
        '<h3>Recovery Rest Timer</h3>' +
        '<p class="small">Relax and breathe steadily before your next set.</p>' +
        '<div class="pt-timer-ring" id="ptRestCount">' + left + 's</div>' +
        '<div class="btns">' +
          '<button type="button" id="ptShareProgBtn">Share Summary</button>' +
          '<button type="button" id="ptSkipRestBtn" class="main">Ready Now</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(bg);

    var countEl = document.getElementById("ptRestCount");
    var timer = setInterval(function () {
      left--;
      if (countEl) countEl.textContent = left + "s";
      if (left === 5) speakCue("5 seconds left. Get ready.");
      if (left <= 0) {
        clearInterval(timer);
        bg.remove();
        speakCue("Rest complete. Begin your next set.");
      }
    }, 1000);

    document.getElementById("ptSkipRestBtn").addEventListener("click", function () {
      clearInterval(timer);
      bg.remove();
    });

    document.getElementById("ptShareProgBtn").addEventListener("click", function () {
      shareSummary();
    });
  }

  function shareSummary() {
    if (!lastSavedSummary) return;
    if (navigator.share) {
      navigator.share({ title: "AI PhysioTrack Progress", text: lastSavedSummary }).catch(function () {});
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lastSavedSummary).then(function () {
        alert("Progress summary copied! Paste it into WhatsApp or SMS for your physiotherapist.");
      });
    }
  }
})();
