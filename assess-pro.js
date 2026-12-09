// assess-pro.js - AROM Goniometer Wizard, Dynamic Functional Tests (Balance & 5xSTS) & Pre/Post Comparison
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, setDoc, getDocs, collection, query, where, limit
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  var auth = app ? getAuth(app) : null;
  var db = app ? getFirestore(app) : null;

  var css = document.createElement("style");
  css.textContent =
    ".pt-ap-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:12px 0 6px}" +
    ".pt-ap-tabs button{min-height:40px;font-size:.82rem;padding:4px 6px;border-radius:8px;background:var(--navy);border:1px solid var(--line);color:var(--text)}" +
    ".pt-ap-tabs button.active{background:var(--teal);color:var(--navy);border-color:var(--teal);font-weight:700}" +
    ".pt-ap-panel{display:none;margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}.pt-ap-panel.on{display:block}" +
    ".pt-arom-table{width:100%;border-collapse:collapse;font-size:.88rem;margin-top:10px}" +
    ".pt-arom-table th,.pt-arom-table td{padding:8px 6px;border-bottom:1px solid var(--line);text-align:left}" +
    ".pt-arom-table th{color:var(--muted);font-weight:600}" +
    ".pt-delta-good{color:var(--teal);font-weight:700}.pt-delta-warn{color:var(--amber);font-weight:700}";
  document.head.appendChild(css);

  function uid() {
    return (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random().toString(16).slice(2);
  }

  function angle3(a, b, c) {
    var v1 = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)];
    var v2 = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)];
    var m1 = Math.hypot(v1[0], v1[1], v1[2]), m2 = Math.hypot(v2[0], v2[1], v2[2]);
    if (!m1 || !m2) return null;
    var cos = (v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]) / (m1 * m2);
    return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  }

  // =========================================================================
  // 1. SAFE GETTER/SETTER HOOK INTO window.PT_assess
  // =========================================================================
  var mode = null; // "arom" | "balance" | "5xsts"
  var timerEnd = 0, testStartMs = 0;
  var peakDeg = 0, startDeg = null;
  var hipXSamples = [], pelvisTilts = [];
  var stsCount = 0, stsPhase = "down";
  var aromResults = {};

  function installAssessHook() {
    var origAssess = window.PT_assess;
    if (!origAssess || origAssess._proWrapped) return;

    var wrapped = {
      _proWrapped: true,
      get active() {
        return Boolean(origAssess.active) || mode !== null;
      },
      set active(v) {
        origAssess.active = v;
      },
      frame: function (lms, world) {
        if (origAssess.active) {
          origAssess.frame(lms, world);
          return;
        }
        if (!mode) return;
        runProFrame(lms, world);
      }
    };
    window.PT_assess = wrapped;
  }

  installAssessHook();
  setTimeout(installAssessHook, 200);

  // =========================================================================
  // 2. MOUNT SUB-PANELS INSIDE .pt-assess-card
  // =========================================================================
  function mountPanels() {
    var assessCard = document.querySelector(".pt-assess-card");
    if (!assessCard || assessCard.querySelector(".pt-ap-tabs")) return;

    var navBar = document.createElement("div");
    navBar.className = "pt-ap-tabs";
    navBar.innerHTML =
      '<button type="button" data-ap="arom">AROM Goniometer</button>' +
      '<button type="button" data-ap="func">Balance &amp; 5xSTS</button>' +
      '<button type="button" data-ap="comp">Pre / Post Compare</button>';
    assessCard.appendChild(navBar);

    // PANEL A: AROM GONIOMETER WIZARD (L vs R)
    var aromPanel = document.createElement("div");
    aromPanel.className = "pt-ap-panel";
    aromPanel.innerHTML =
      '<h3 style="margin:0 0 6px;font-size:1rem;color:var(--teal)">Active Range of Motion (AROM) Goniometer</h3>' +
      '<p class="small">Select a joint movement, perform 1 maximum pain-free reach on each side, and capture peak angles.</p>' +
      '<div class="pt-scan-grid">' +
        '<div><label>Joint Movement</label>' +
          '<select id="ptAromJoint">' +
            '<option value="shoulder_flex|side|11,23,13">Shoulder Flexion (Side View)</option>' +
            '<option value="shoulder_abd|front|11,23,13">Shoulder Abduction (Front View)</option>' +
            '<option value="elbow_flex|front|11,13,15">Elbow Flexion (Front View)</option>' +
            '<option value="hip_flex|side|11,23,25">Hip Flexion (Side View)</option>' +
            '<option value="knee_flex|side|23,25,27">Knee Flexion / Extension (Side View)</option>' +
          '</select>' +
        '</div>' +
        '<div><label>Side Being Tested</label>' +
          '<select id="ptAromSide"><option value="0">Left Side</option><option value="1">Right Side</option></select>' +
        '</div>' +
      '</div>' +
      '<div class="btns">' +
        '<button type="button" id="ptAromCapBtn" class="main full">Capture Peak ROM (5s)</button>' +
        '<button type="button" id="ptAromSaveBtn" class="full" disabled>Save AROM Report to Cloud</button>' +
      '</div>' +
      '<div id="ptAromTableWrap"></div>';
    assessCard.appendChild(aromPanel);

    // PANEL B: DYNAMIC FUNCTIONAL TESTS (BALANCE & 5xSTS)
    var funcPanel = document.createElement("div");
    funcPanel.className = "pt-ap-panel";
    funcPanel.innerHTML =
      '<h3 style="margin:0 0 6px;font-size:1rem;color:var(--teal)">Dynamic Functional &amp; Balance Tests</h3>' +
      '<p class="small">Objective neuromuscular stability and lower-limb functional power benchmarks.</p>' +
      '<div class="pt-scan-grid">' +
        '<div><label>Functional Test</label>' +
          '<select id="ptFuncType">' +
            '<option value="balance">Single-Leg Stance Balance (30s Front View)</option>' +
            '<option value="5xsts">5-Times Sit-to-Stand Power Test (Side View)</option>' +
          '</select>' +
        '</div>' +
        '<div><label>Stance Leg (for Balance)</label>' +
          '<select id="ptFuncLeg"><option value="0">Left Leg</option><option value="1">Right Leg</option></select>' +
        '</div>' +
      '</div>' +
      '<div class="btns">' +
        '<button type="button" id="ptFuncRunBtn" class="main full">Start Functional Test</button>' +
      '</div>' +
      '<div id="ptFuncOut"></div>';
    assessCard.appendChild(funcPanel);

    // PANEL C: PRE / POST ASSESSMENT COMPARISON
    var compPanel = document.createElement("div");
    compPanel.className = "pt-ap-panel";
    compPanel.innerHTML =
      '<h3 style="margin:0 0 6px;font-size:1rem;color:var(--teal)">Initial vs. Latest Posture Scan Comparison</h3>' +
      '<p class="small">Compares your earliest saved posture assessment against your most recent scan.</p>' +
      '<div class="btns"><button type="button" id="ptCompLoadBtn" class="main full">Compare Scans</button></div>' +
      '<div id="ptCompOut"></div>';
    assessCard.appendChild(compPanel);

    // Sub-tab toggle
    navBar.addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn) return;
      var target = btn.getAttribute("data-ap");
      var wasActive = btn.classList.contains("active");

      navBar.querySelectorAll("button").forEach(function (b) { b.classList.remove("active"); });
      [aromPanel, funcPanel, compPanel].forEach(function (p) { p.classList.remove("on"); });

      if (!wasActive) {
        btn.classList.add("active");
        if (target === "arom") aromPanel.classList.add("on");
        if (target === "func") funcPanel.classList.add("on");
        if (target === "comp") compPanel.classList.add("on");
      }
    });

    // Start AROM Capture
    document.getElementById("ptAromCapBtn").addEventListener("click", function () {
      var video = document.getElementById("video");
      if (!video || !video.classList.contains("on")) {
        alert("Please tap Start Camera first.");
        return;
      }
      installAssessHook();
      startDeg = null;
      peakDeg = 0;
      mode = "arom";
      timerEnd = Date.now() + 5000;
      this.disabled = true;
      this.textContent = "Reaching... (5s)";
    });

    // Save AROM Table to Firestore
    document.getElementById("ptAromSaveBtn").addEventListener("click", async function () {
      if (!auth || !db || !auth.currentUser) {
        alert("Sign in to save AROM measurements to your clinical report.");
        return;
      }
      var rows = Object.keys(aromResults).map(function (k) {
        var r = aromResults[k];
        return {
          name: r.label + " (L / R)",
          status: "Measured",
          measured: (r.left !== undefined ? Math.round(r.left) + "°" : "-") + " / " + (r.right !== undefined ? Math.round(r.right) + "°" : "-")
        };
      });
      try {
        await setDoc(doc(db, "assessments", uid()), {
          userId: auth.currentUser.uid,
          area: "Active ROM Goniometry",
          test: "Bilateral AROM Assessment",
          results: rows,
          performedAt: new Date().toISOString()
        });
        this.disabled = true;
        this.textContent = "Saved to Clinical Report ✓";
      } catch (e) {
        alert("Error saving AROM: " + e.message);
      }
    });

    // Start Functional Test (Balance or 5xSTS)
    document.getElementById("ptFuncRunBtn").addEventListener("click", function () {
      var video = document.getElementById("video");
      if (!video || !video.classList.contains("on")) {
        alert("Please tap Start Camera first.");
        return;
      }
      installAssessHook();
      var type = document.getElementById("ptFuncType").value;
      if (type === "balance") {
        hipXSamples = [];
        pelvisTilts = [];
        mode = "balance";
        timerEnd = Date.now() + 30000;
        this.disabled = true;
        this.textContent = "Balancing (30s)...";
      } else {
        stsCount = 0;
        stsPhase = "down";
        mode = "5xsts";
        testStartMs = Date.now();
        this.disabled = true;
        this.textContent = "Counting 5 Sit-to-Stands...";
      }
    });

    // Load & Compare Initial vs Latest Firestore Posture Assessments
    document.getElementById("ptCompLoadBtn").addEventListener("click", async function () {
      var out = document.getElementById("ptCompOut");
      if (!auth || !db || !auth.currentUser) {
        out.innerHTML = '<p class="small" style="color:var(--red);margin-top:8px">Sign in to compare saved cloud scans.</p>';
        return;
      }
      out.innerHTML = '<p class="small" style="margin-top:8px">Loading assessment history...</p>';
      try {
        var q = query(collection(db, "assessments"), where("userId", "==", auth.currentUser.uid), limit(50));
        var snap = await getDocs(q);
        var list = snap.docs.map(function (d) { return d.data(); })
          .filter(function (item) { return item.area === "Full Body Posture"; })
          .sort(function (a, b) { return (a.performedAt || "") > (b.performedAt || "") ? 1 : -1; });

        if (list.length < 2) {
          out.innerHTML = '<p class="small" style="margin-top:8px">Complete at least 2 posture scans on different days to see your progress comparison.</p>';
          return;
        }

        var first = list[0], last = list[list.length - 1];
        var rowsHtml = (last.results || []).map(function (lr, i) {
          var fr = (first.results && first.results[i]) ? first.results[i] : { measured: "-", status: "-" };
          return '<tr><td>' + lr.name + '</td><td>' + fr.measured + ' (' + fr.status + ')</td><td><b>' + lr.measured + '</b> (' + lr.status + ')</td></tr>';
        }).join("");

        out.innerHTML =
          '<table class="pt-arom-table">' +
            '<thead><tr><th>Parameter</th><th>Initial (' + first.performedAt.slice(0, 10) + ')</th><th>Latest (' + last.performedAt.slice(0, 10) + ')</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>';
      } catch (e) {
        out.innerHTML = '<p class="small" style="color:var(--red);margin-top:8px">Error loading scans: ' + e.message + '</p>';
      }
    });
  }

  function renderAromTable() {
    var keys = Object.keys(aromResults);
    var wrapEl = document.getElementById("ptAromTableWrap");
    var saveBtn = document.getElementById("ptAromSaveBtn");
    if (!wrapEl) return;
    if (!keys.length) { wrapEl.innerHTML = ""; return; }

    var rows = keys.map(function (k) {
      var r = aromResults[k];
      var lTxt = r.left !== undefined ? Math.round(r.left) + "°" : "-";
      var rTxt = r.right !== undefined ? Math.round(r.right) + "°" : "-";
      var diff = (r.left !== undefined && r.right !== undefined) ? Math.abs(Math.round(r.left - r.right)) + "°" : "-";
      var diffCls = (diff !== "-" && parseInt(diff, 10) > 10) ? "pt-delta-warn" : "pt-delta-good";
      return '<tr><td>' + r.label + '</td><td>' + lTxt + '</td><td>' + rTxt + '</td><td class="' + diffCls + '">' + diff + '</td></tr>';
    }).join("");

    wrapEl.innerHTML =
      '<table class="pt-arom-table">' +
        '<thead><tr><th>Movement</th><th>Left</th><th>Right</th><th>Diff</th></tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>';

    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = "Save AROM Report to Cloud";
    }
  }

  function runProFrame(lms, world) {
    var fbText = document.getElementById("feedbackText");

    if (mode === "arom") {
      var parts = document.getElementById("ptAromJoint").value.split("|");
      var jKey = parts[0];
      var baseIdx = parts[2].split(",").map(Number);
      var s = parseInt(document.getElementById("ptAromSide").value, 10);
      var a = world[baseIdx[0] + s], b = world[baseIdx[1] + s], c = world[baseIdx[2] + s];
      var deg = (a && b && c) ? angle3(a, b, c) : null;

      if (deg !== null) {
        if (startDeg === null) startDeg = deg;
        if (Math.abs(deg - startDeg) > Math.abs(peakDeg - startDeg)) peakDeg = deg;
      }
      var leftSec = Math.max(0, Math.ceil((timerEnd - Date.now()) / 1000));
      if (fbText) fbText.textContent = "Measuring AROM (" + Math.round(deg || 0) + "°)... " + leftSec + "s";

      if (Date.now() >= timerEnd) {
        var label = document.getElementById("ptAromJoint").selectedOptions[0].textContent.split(" (")[0];
        if (!aromResults[jKey]) aromResults[jKey] = { label: label };
        if (s === 0) aromResults[jKey].left = peakDeg;
        else aromResults[jKey].right = peakDeg;
        renderAromTable();
        mode = null;
        var capBtn = document.getElementById("ptAromCapBtn");
        if (capBtn) {
          capBtn.disabled = false;
          capBtn.textContent = "Capture Peak ROM (5s)";
        }
        if (fbText) fbText.textContent = label + " peak captured: " + Math.round(peakDeg) + "°";
      }
    } else if (mode === "balance") {
      if (world[23] && world[24]) {
        hipXSamples.push((world[23].x + world[24].x) / 2);
        var pTilt = Math.abs(Math.atan2(world[24].y - world[23].y, Math.abs(world[24].x - world[23].x) || 0.01) * 180 / Math.PI);
        pelvisTilts.push(pTilt);
      }
      var rem = Math.max(0, Math.ceil((timerEnd - Date.now()) / 1000));
      if (fbText) fbText.textContent = "Single-Leg Balance Hold... " + rem + "s remaining";

      if (Date.now() >= timerEnd) {
        mode = null;
        var runBtn = document.getElementById("ptFuncRunBtn");
        if (runBtn) {
          runBtn.disabled = false;
          runBtn.textContent = "Start Functional Test";
        }
        var meanX = hipXSamples.reduce(function (a, b) { return a + b; }, 0) / (hipXSamples.length || 1);
        var swayCm = Math.sqrt(hipXSamples.reduce(function (a, b) { return a + Math.pow(b - meanX, 2); }, 0) / (hipXSamples.length || 1)) * 100;
        var avgDrop = pelvisTilts.reduce(function (a, b) { return a + b; }, 0) / (pelvisTilts.length || 1);
        var trendelenburg = avgDrop > 5.5 ? "Positive Pelvic Drop (" + avgDrop.toFixed(1) + "°)" : "Negative / Stable (" + avgDrop.toFixed(1) + "°)";
        document.getElementById("ptFuncOut").innerHTML =
          '<div class="pt-deform-item ' + (avgDrop > 5.5 ? "mild" : "") + '" style="margin-top:10px">' +
            '<div class="pt-deform-head"><span>30s Single-Leg Balance Result</span><span class="pt-badge ' + (avgDrop > 5.5 ? "mild" : "ok") + '">Sway: ' + swayCm.toFixed(1) + ' cm</span></div>' +
            '<div class="pt-deform-desc">Trendelenburg Sign: <b>' + trendelenburg + '</b>. Lower sway and &lt;5° pelvic drop indicate strong hip abductor &amp; ankle stability.</div>' +
          '</div>';
      }
    } else if (mode === "5xsts") {
      var kDeg = (world[24] && world[26] && world[28]) ? angle3(world[24], world[26], world[28]) : null;
      if (kDeg !== null) {
        if (stsPhase === "down" && kDeg > 160) {
          stsPhase = "up";
          stsCount++;
        } else if (stsPhase === "up" && kDeg < 115) {
          stsPhase = "down";
        }
      }
      var elap = ((Date.now() - testStartMs) / 1000).toFixed(1);
      if (fbText) fbText.textContent = "5x Sit-to-Stand: " + stsCount + "/5 reps (" + elap + "s)";

      if (stsCount >= 5) {
        mode = null;
        var runBtn2 = document.getElementById("ptFuncRunBtn");
        if (runBtn2) {
          runBtn2.disabled = false;
          runBtn2.textContent = "Start Functional Test";
        }
        var totalSec = parseFloat(elap);
        var rating = totalSec <= 11.5 ? "Excellent Lower-Limb Power" : (totalSec <= 15 ? "Normal Functional Mobility" : "Elevated Fall-Risk / Weakness (>15s)");
        document.getElementById("ptFuncOut").innerHTML =
          '<div class="pt-deform-item ' + (totalSec > 15 ? "mod" : "") + '" style="margin-top:10px">' +
            '<div class="pt-deform-head"><span>5-Times Sit-to-Stand (5xSTS)</span><span class="pt-badge ' + (totalSec > 15 ? "mod" : "ok") + '">' + totalSec.toFixed(1) + ' sec</span></div>' +
            '<div class="pt-deform-desc">Clinical Benchmark: <b>' + rating + '</b> (normative adult cutoff &le; 12–15s).</div>' +
          '</div>';
      }
    }
  }

  mountPanels();
  var domObs = new MutationObserver(mountPanels);
  domObs.observe(document.body, { childList: true, subtree: true });
})();
