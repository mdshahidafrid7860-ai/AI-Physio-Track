// checkin.js - Post-Session VAS Pain (0-10) & Effort Check-In
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  var auth = app ? getAuth(app) : null;
  var db = app ? getFirestore(app) : null;
  var HISTORY_KEY = "physiotrack:sessions";

  var css = document.createElement("style");
  css.textContent =
    ".pt-vas-backdrop{position:fixed;inset:0;z-index:9998;background:rgba(4,10,22,.82);backdrop-filter:blur(5px);display:none;align-items:flex-end;justify-content:center;padding:12px}" +
    ".pt-vas-sheet{width:100%;max-width:460px;background:var(--panel);border:1.5px solid var(--teal);border-radius:18px;padding:18px;box-shadow:0 -12px 40px rgba(0,0,0,.55)}" +
    ".pt-vas-sheet h3{margin:0 0 4px;font-size:1.1rem;color:var(--teal)}" +
    ".pt-vas-val{font-size:1.5rem;font-weight:800;color:var(--text)}" +
    ".pt-vas-slider{width:100%;margin:10px 0;accent-color:var(--teal);height:32px}" +
    ".pt-vas-efforts{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0 14px}" +
    ".pt-vas-eff{min-height:42px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-weight:700;font-size:.88rem}" +
    ".pt-vas-eff.active{border-color:var(--teal);background:rgba(45,212,191,.18);color:var(--teal)}";
  document.head.appendChild(css);

  var backdrop = document.createElement("div");
  backdrop.className = "pt-vas-backdrop";
  backdrop.innerHTML =
    '<div class="pt-vas-sheet">' +
      '<h3>Quick Session Check-In</h3>' +
      '<p class="small" id="ptVasExLabel">How did that exercise feel?</p>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">' +
        '<span class="small" style="margin:0">Pain Level (0 = None, 10 = Severe)</span>' +
        '<span class="pt-vas-val" id="ptVasNum">2 / 10</span>' +
      '</div>' +
      '<input type="range" id="ptVasSlider" class="pt-vas-slider" min="0" max="10" value="2">' +
      '<label>Perceived Effort</label>' +
      '<div class="pt-vas-efforts">' +
        '<button type="button" class="pt-vas-eff" data-eff="Easy">Easy</button>' +
        '<button type="button" class="pt-vas-eff active" data-eff="Moderate">Moderate</button>' +
        '<button type="button" class="pt-vas-eff" data-eff="Hard">Hard</button>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 2fr;gap:8px">' +
        '<button type="button" id="ptVasSkipBtn">Skip</button>' +
        '<button type="button" id="ptVasSaveBtn" class="main">Save Check-In</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(backdrop);

  var slider = backdrop.querySelector("#ptVasSlider");
  var numEl = backdrop.querySelector("#ptVasNum");
  var selectedEffort = "Moderate";
  var suppressNextEvent = false;

  slider.addEventListener("input", function () {
    var v = Number(slider.value);
    numEl.textContent = v + " / 10";
    numEl.style.color = v >= 6 ? "var(--red)" : (v >= 3 ? "var(--amber)" : "var(--teal)");
  });

  backdrop.querySelectorAll(".pt-vas-eff").forEach(function (btn) {
    btn.addEventListener("click", function () {
      backdrop.querySelectorAll(".pt-vas-eff").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      selectedEffort = btn.getAttribute("data-eff") || "Moderate";
    });
  });

  window.addEventListener("physiotrack:saved", function () {
    if (suppressNextEvent) {
      suppressNextEvent = false;
      return;
    }
    try {
      var list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      if (!list.length || list[0].painScore !== undefined) return;
      backdrop.querySelector("#ptVasExLabel").textContent = "Completed: " + (list[0].exercise || "Exercise");
      slider.value = "2";
      numEl.textContent = "2 / 10";
      numEl.style.color = "var(--teal)";
      backdrop.style.display = "flex";
    } catch (e) {}
  });

  backdrop.querySelector("#ptVasSkipBtn").addEventListener("click", function () {
    backdrop.style.display = "none";
  });

  backdrop.querySelector("#ptVasSaveBtn").addEventListener("click", async function () {
    var pain = Number(slider.value);
    try {
      var list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      if (list.length) {
        list[0].painScore = pain;
        list[0].effort = selectedEffort;
        localStorage.setItem(HISTORY_KEY, JSON.stringify(list));

        if (auth && auth.currentUser && db) {
          var s = list[0];
          var fp = [s.date || "", s.time || "", (s.exercise || "").trim().toLowerCase(), s.side || "", String(s.reps || "")].join("|");
          var safeId = auth.currentUser.uid + "_" + fp.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
          await setDoc(doc(db, "sessions", safeId), {
            painScore: pain,
            effort: selectedEffort
          }, { merge: true }).catch(function () {});
        }
      }
    } catch (e) {}

    backdrop.style.display = "none";
    suppressNextEvent = true;
    window.dispatchEvent(new Event("physiotrack:saved"));
  });
})();
