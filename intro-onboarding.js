// intro-onboarding.js - Multi-Slide Intro Carousel, Account/Profile Step & Goal Grid for AI PhysioTrack
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, updateProfile } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var INTRO_DONE_KEY = "physiotrack:intro_done_v1";
  var GOAL_KEY = "physiotrack:goal_focus";

  var app = getApps().length ? getApps()[0] : null;
  var auth = app ? getAuth(app) : null;
  var db = app ? getFirestore(app) : null;

  var SLIDES = [
    {
      eyebrow: "AI PHYSIOTRACK • MOVEMENT COACH",
      title: "MOVE WITH CONFIDENCE.",
      subtitle: "Camera-guided exercise tracking, live joint angles, and real-time posture cues.",
      accent: "#2DD4BF",
      badge: "POSE AI"
    },
    {
      eyebrow: "POSTURE & REGIONAL ROM",
      title: "TRACK EVERY ANGLE.",
      subtitle: "Screen spine, neck, pelvis, and knee alignment with baseline deltas and guided stretches.",
      accent: "#38BDF8",
      badge: "ALIGNMENT"
    },
    {
      eyebrow: "HOME & CLINIC CONNECTED",
      title: "STAY ON TRACK DAILY.",
      subtitle: "Follow your rehab playlist, log pain & effort check-ins, and share clinical reports.",
      accent: "#2DD4BF",
      badge: "REHAB LOOP"
    }
  ];

  var GOALS = [
    { id: "mobility", title: "Restore Mobility", sub: "Joint range & gentle stretches" },
    { id: "posture", title: "Improve Posture", sub: "Spine, neck & alignment balance" },
    { id: "strength", title: "Rebuild Strength", sub: "Controlled reps & stability" },
    { id: "guided_rehab", title: "Guided Rehab Plan", sub: "Follow clinician exercises" }
  ];

  var css = document.createElement("style");
  css.textContent =
    "#ptIntroOverlay{position:fixed;inset:0;z-index:9999;background:#060D1A;color:#F8FAFC;display:flex;flex-direction:column;justify-content:space-between;padding:18px;overflow-y:auto;font-family:inherit}" +
    ".pt-in-shell{width:100%;max-width:440px;margin:auto;background:linear-gradient(180deg,rgba(15,23,42,.92) 0%,rgba(6,13,26,.98) 100%);border:1px solid rgba(45,212,191,.22);border-radius:24px;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,.55)}" +
    ".pt-in-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}" +
    ".pt-in-brand{font-weight:800;letter-spacing:.04em;color:#2DD4BF;font-size:.92rem}" +
    ".pt-in-skip{background:transparent;border:none;color:#94A3B8;font-size:.82rem;font-weight:600;cursor:pointer;padding:4px 8px}" +
    ".pt-in-hero{position:relative;border-radius:18px;padding:24px 18px;min-height:220px;display:flex;flex-direction:column;justify-content:flex-end;background:radial-gradient(circle at 80% 20%,rgba(45,212,191,.24),transparent 55%),linear-gradient(160deg,#0F172A 0%,#060D1A 100%);border:1px solid rgba(148,163,184,.16);overflow:hidden}" +
    ".pt-in-pill{align-self:flex-start;background:rgba(45,212,191,.16);color:#2DD4BF;border:1px solid rgba(45,212,191,.35);padding:4px 10px;border-radius:999px;font-size:.7rem;font-weight:800;letter-spacing:.06em;margin-bottom:12px}" +
    ".pt-in-h1{margin:0;font-size:1.85rem;line-height:1.05;font-weight:900;letter-spacing:-.02em;color:#FFFFFF}" +
    ".pt-in-sub{margin:10px 0 0;font-size:.9rem;line-height:1.45;color:#CBD5E1}" +
    ".pt-in-dots{display:flex;gap:6px;justify-content:center;margin:14px 0}" +
    ".pt-in-dot{height:6px;width:18px;border-radius:999px;background:rgba(148,163,184,.28);transition:all .2s ease}" +
    ".pt-in-dot.active{width:30px;background:#2DD4BF}" +
    ".pt-in-btn{width:100%;min-height:46px;border-radius:12px;border:none;font-weight:800;font-size:.94rem;cursor:pointer;background:#2DD4BF;color:#041318;margin-top:8px}" +
    ".pt-in-btn.sec{background:rgba(15,23,42,.9);color:#F8FAFC;border:1px solid rgba(148,163,184,.25)}" +
    ".pt-in-field{margin-top:10px;text-align:left}" +
    ".pt-in-field label{display:block;font-size:.78rem;color:#94A3B8;margin-bottom:4px;font-weight:600}" +
    ".pt-in-field input,.pt-in-field select{width:100%;min-height:42px;border-radius:10px;border:1px solid rgba(148,163,184,.25);background:#060D1A;color:#F8FAFC;padding:0 12px;box-sizing:border-box}" +
    ".pt-in-goals{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}" +
    ".pt-in-goal{background:#060D1A;border:1.5px solid rgba(148,163,184,.2);border-radius:14px;padding:12px;text-align:left;cursor:pointer;color:#F8FAFC}" +
    ".pt-in-goal.active{border-color:#2DD4BF;background:rgba(45,212,191,.12)}" +
    ".pt-in-goal b{display:block;font-size:.9rem;color:#FFFFFF}" +
    ".pt-in-goal span{display:block;font-size:.75rem;color:#94A3B8;margin-top:3px}";
  document.head.appendChild(css);

  var overlay = document.createElement("div");
  overlay.id = "ptIntroOverlay";
  overlay.innerHTML =
    '<div class="pt-in-shell">' +
      '<div class="pt-in-top">' +
        '<span class="pt-in-brand">AI PHYSIOTRACK</span>' +
        '<button type="button" class="pt-in-skip" id="ptInSkipBtn">Skip</button>' +
      '</div>' +

      // Stage 1: Slides
      '<div id="ptInStageSlides">' +
        '<div class="pt-in-hero">' +
          '<span class="pt-in-pill" id="ptInBadge">POSE AI</span>' +
          '<h1 class="pt-in-h1" id="ptInTitle">MOVE WITH CONFIDENCE.</h1>' +
          '<p class="pt-in-sub" id="ptInSub">Camera-guided exercise tracking, live joint angles, and real-time posture cues.</p>' +
        '</div>' +
        '<div class="pt-in-dots" id="ptInDots"></div>' +
        '<button type="button" class="pt-in-btn" id="ptInNextSlideBtn">Get started</button>' +
      '</div>' +

      // Stage 2: Quick Profile / Role Setup
      '<div id="ptInStageProfile" style="display:none">' +
        '<span class="pt-in-pill">YOUR PROFILE</span>' +
        '<h2 class="pt-in-h1" style="font-size:1.45rem">SET UP YOUR COACH.</h2>' +
        '<p class="pt-in-sub">Personalize your exercises, posture scans, and session history.</p>' +
        '<div class="pt-in-field">' +
          '<label for="ptInName">Full Name</label>' +
          '<input id="ptInName" type="text" placeholder="Enter your name" />' +
        '</div>' +
        '<div class="pt-in-field">' +
          '<label for="ptInRole">I am using AI PhysioTrack as a</label>' +
          '<select id="ptInRole">' +
            '<option value="patient">Patient / Home Rehab User</option>' +
            '<option value="physiotherapist">Physiotherapist / Clinician</option>' +
          '</select>' +
        '</div>' +
        '<button type="button" class="pt-in-btn" id="ptInToGoalsBtn">Continue</button>' +
        '<button type="button" class="pt-in-btn sec" id="ptInBackToSlidesBtn">Back</button>' +
      '</div>' +

      // Stage 3: Goal Selection Grid
      '<div id="ptInStageGoals" style="display:none">' +
        '<span class="pt-in-pill">YOUR FOCUS</span>' +
        '<h2 class="pt-in-h1" style="font-size:1.45rem">CHOOSE YOUR PRIMARY GOAL.</h2>' +
        '<p class="pt-in-sub">Pick one focus area to tailor your starting experience.</p>' +
        '<div class="pt-in-goals" id="ptInGoalGrid"></div>' +
        '<button type="button" class="pt-in-btn" id="ptInFinishBtn">Enter AI PhysioTrack</button>' +
        '<button type="button" class="pt-in-btn sec" id="ptInBackToProfileBtn">Back</button>' +
      '</div>' +
    '</div>';

  function shouldShowIntro() {
    try {
      return !localStorage.getItem(INTRO_DONE_KEY);
    } catch (e) {
      return true;
    }
  }

  var slideIdx = 0;
  var selectedGoal = GOALS[0].id;

  var dotsWrap = overlay.querySelector("#ptInDots");
  dotsWrap.innerHTML = SLIDES.map(function (_, i) {
    return '<span class="pt-in-dot' + (i === 0 ? " active" : "") + '"></span>';
  }).join("");

  var goalGrid = overlay.querySelector("#ptInGoalGrid");
  goalGrid.innerHTML = GOALS.map(function (g) {
    return (
      '<button type="button" class="pt-in-goal' + (g.id === selectedGoal ? " active" : "") + '" data-goal="' + g.id + '">' +
        '<b>' + g.title + '</b>' +
        '<span>' + g.sub + '</span>' +
      '</button>'
    );
  }).join("");

  function renderSlide(idx) {
    slideIdx = Math.max(0, Math.min(SLIDES.length - 1, idx));
    var s = SLIDES[slideIdx];
    overlay.querySelector("#ptInBadge").textContent = s.badge;
    overlay.querySelector("#ptInTitle").textContent = s.title;
    overlay.querySelector("#ptInSub").textContent = s.subtitle;
    overlay.querySelector("#ptInNextSlideBtn").textContent =
      slideIdx === SLIDES.length - 1 ? "Continue to setup" : "Get started";

    Array.from(dotsWrap.children).forEach(function (d, i) {
      d.classList.toggle("active", i === slideIdx);
    });
  }

  function showStage(stageName) {
    overlay.querySelector("#ptInStageSlides").style.display = stageName === "slides" ? "block" : "none";
    overlay.querySelector("#ptInStageProfile").style.display = stageName === "profile" ? "block" : "none";
    overlay.querySelector("#ptInStageGoals").style.display = stageName === "goals" ? "block" : "none";
  }

  overlay.querySelector("#ptInNextSlideBtn").addEventListener("click", function () {
    if (slideIdx < SLIDES.length - 1) {
      renderSlide(slideIdx + 1);
    } else {
      showStage("profile");
    }
  });

  overlay.querySelector("#ptInBackToSlidesBtn").addEventListener("click", function () {
    showStage("slides");
  });

  overlay.querySelector("#ptInToGoalsBtn").addEventListener("click", function () {
    showStage("goals");
  });

  overlay.querySelector("#ptInBackToProfileBtn").addEventListener("click", function () {
    showStage("profile");
  });

  goalGrid.addEventListener("click", function (e) {
    var btn = e.target.closest(".pt-in-goal");
    if (!btn) return;
    selectedGoal = btn.getAttribute("data-goal");
    goalGrid.querySelectorAll(".pt-in-goal").forEach(function (el) {
      el.classList.toggle("active", el === btn);
    });
  });

  async function finishIntro() {
    var nameVal = (overlay.querySelector("#ptInName").value || "").trim();
    var roleVal = overlay.querySelector("#ptInRole").value || "patient";

    try {
      localStorage.setItem(INTRO_DONE_KEY, "1");
      localStorage.setItem(GOAL_KEY, selectedGoal);
      if (nameVal) localStorage.setItem("physiotrack:user_name", nameVal);
      localStorage.setItem("physiotrack:user_role", roleVal);
    } catch (e) {}

    if (auth && auth.currentUser) {
      try {
        if (nameVal) await updateProfile(auth.currentUser, { displayName: nameVal });
        if (db) {
          await setDoc(
            doc(db, "users", auth.currentUser.uid),
            {
              name: nameVal || auth.currentUser.displayName || "",
              role: roleVal,
              goalFocus: selectedGoal,
              updatedAt: new Date().toISOString()
            },
            { merge: true }
          );
        }
      } catch (e) {}
    }

    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    window.dispatchEvent(new CustomEvent("physiotrack:intro_completed", {
      detail: { name: nameVal, role: roleVal, goal: selectedGoal }
    }));
  }

  overlay.querySelector("#ptInFinishBtn").addEventListener("click", finishIntro);
  overlay.querySelector("#ptInSkipBtn").addEventListener("click", finishIntro);

  window.PT_replayIntro = function () {
    slideIdx = 0;
    renderSlide(0);
    showStage("slides");
    if (!overlay.parentNode) document.body.appendChild(overlay);
  };

  if (shouldShowIntro()) {
    document.body.appendChild(overlay);
  }
})();
