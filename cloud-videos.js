// cloud-videos.js - Exercise Demonstration Video Player (YouTube & MP4 + Firestore Admin Sync)
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, collection, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  var auth = app ? getAuth(app) : null;
  var db = app ? getFirestore(app) : null;

  var css = document.createElement("style");
  css.textContent =
    ".pt-vid-card{margin-bottom:14px}" +
    ".pt-vid-head{display:flex;justify-content:space-between;align-items:center;gap:10px}" +
    ".pt-vid-head h3{margin:0;font-size:1rem;color:var(--teal)}" +
    ".pt-vid-toggle{width:auto!important;min-height:38px!important;padding:0 14px!important;font-size:.86rem!important;border-color:var(--teal)!important;color:var(--teal)!important}" +
    ".pt-vid-box{margin-top:12px;border-radius:12px;overflow:hidden;background:#050b14;border:1px solid var(--line);aspect-ratio:16/9;position:relative;display:none}" +
    ".pt-vid-box.open{display:block}" +
    ".pt-vid-box iframe,.pt-vid-box video{width:100%;height:100%;border:0;object-fit:contain;display:block}" +
    ".pt-vid-empty{padding:18px;text-align:center;color:var(--muted);font-size:.88rem;display:grid;place-items:center;height:100%}" +
    ".pt-vid-admin{margin-top:12px;padding-top:10px;border-top:1px solid var(--line);display:none}" +
    ".pt-vid-admin-row{display:grid;grid-template-columns:1fr auto;gap:8px;margin-top:8px}" +
    ".pt-vid-admin input{width:100%;min-height:42px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:.9rem}";
  document.head.appendChild(css);

  // Built-in default video map (key = exact exercise name in lowercase)
  // You can pre-fill your YouTube links here OR add them live via the clinician panel
  var DEFAULT_VIDEOS = {
    // Example:
    // "shoulder flexion (arm forward)": "https://www.youtube.com/watch?v=YOUR_VIDEO_ID",
    // "shoulder abduction (arm to side)": "https://www.youtube.com/watch?v=YOUR_VIDEO_ID"
  };

  var cloudVideoMap = {}; // { [lowercaseExerciseName]: url }

  function toYouTubeEmbedUrl(rawUrl) {
    if (!rawUrl) return null;
    var url = rawUrl.trim();
    var match = url.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
    );
    if (match && match[1]) {
      return "https://www.youtube.com/embed/" + match[1] + "?rel=0&modestbranding=1&playsinline=1";
    }
    return null;
  }

  function isDirectVideoFile(rawUrl) {
    return /\.(mp4|webm|ogg)(\?.*)?$/i.test((rawUrl || "").trim());
  }

  // Create Watch Demo Card right below the Exercise Setup Card
  var wrap = document.querySelector(".wrap");
  var setupCard = document.getElementById("category") ? document.getElementById("category").closest(".card") : null;
  if (!wrap || !setupCard) return;

  var vidCard = document.createElement("div");
  vidCard.className = "card pt-vid-card";
  vidCard.innerHTML =
    '<div class="pt-vid-head">' +
      '<div>' +
        '<h3>Watch Exercise Demo</h3>' +
        '<p class="small" id="ptDemoExName" style="margin:2px 0 0">Select an exercise to preview form</p>' +
      '</div>' +
      '<button type="button" id="ptToggleDemoBtn" class="pt-vid-toggle">▶ Watch Demo</button>' +
    '</div>' +

    '<div class="pt-vid-box" id="ptDemoPlayerBox"></div>' +

    // Clinician Admin Panel to attach/update YouTube or MP4 link for current exercise
    '<details class="pt-vid-admin" id="ptVidAdminBox">' +
      '<summary style="cursor:pointer;font-size:.83rem;color:var(--teal);font-weight:700">+ Add / Update Demo Video Link (Clinician)</summary>' +
      '<div class="pt-vid-admin-row">' +
        '<input id="ptVidUrlInput" placeholder="Paste YouTube link or .mp4 URL for this exercise">' +
        '<button type="button" id="ptSaveVidBtn" class="main" style="width:auto;min-height:42px;padding:0 14px">Save</button>' +
      '</div>' +
      '<p class="small" id="ptVidSaveMsg"></p>' +
    '</details>';

  if (setupCard.nextSibling) {
    wrap.insertBefore(vidCard, setupCard.nextSibling);
  } else {
    wrap.appendChild(vidCard);
  }

  var exSel = document.getElementById("exercise");
  var toggleBtn = document.getElementById("ptToggleDemoBtn");
  var playerBox = document.getElementById("ptDemoPlayerBox");
  var demoExLabel = document.getElementById("ptDemoExName");
  var urlInput = document.getElementById("ptVidUrlInput");
  var isOpen = false;

  function getSelectedExerciseName() {
    if (!exSel || !exSel.selectedOptions || !exSel.selectedOptions[0]) return "";
    return exSel.selectedOptions[0].textContent.trim();
  }

  function getVideoUrlForExercise(exName) {
    var key = (exName || "").trim().toLowerCase();
    return cloudVideoMap[key] || DEFAULT_VIDEOS[key] || "";
  }

  function renderDemoPlayer() {
    var exName = getSelectedExerciseName();
    demoExLabel.textContent = exName || "Select an exercise";
    var vidUrl = getVideoUrlForExercise(exName);

    if (urlInput && document.activeElement !== urlInput) {
      urlInput.value = vidUrl;
    }

    toggleBtn.textContent = isOpen ? "✕ Hide Demo" : (vidUrl ? "▶ Watch Demo" : "▶ Demo Video");

    if (!isOpen) {
      playerBox.classList.remove("open");
      playerBox.innerHTML = "";
      return;
    }

    playerBox.classList.add("open");

    if (!vidUrl) {
      var ytSearchUrl = "https://www.youtube.com/results?search_query=" + encodeURIComponent(exName + " physiotherapy exercise");
      playerBox.innerHTML =
        '<div class="pt-vid-empty">' +
          '<div>' +
            '<p style="margin:0 0 10px">No custom demo video linked for <b>' + exName + '</b> yet.</p>' +
            '<a href="' + ytSearchUrl + '" target="_blank" rel="noopener" style="display:inline-block;padding:8px 14px;border-radius:10px;background:var(--teal);color:#042622;font-weight:700;text-decoration:none;font-size:.84rem">Search Demonstration on YouTube ↗</a>' +
          '</div>' +
        '</div>';
      return;
    }

    var embedUrl = toYouTubeEmbedUrl(vidUrl);
    if (embedUrl) {
      playerBox.innerHTML =
        '<iframe src="' + embedUrl + '" title="' + exName + ' Demo" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
    } else if (isDirectVideoFile(vidUrl)) {
      playerBox.innerHTML =
        '<video src="' + vidUrl + '" controls autoplay loop muted playsinline></video>';
    } else {
      playerBox.innerHTML =
        '<div class="pt-vid-empty">' +
          '<a href="' + vidUrl + '" target="_blank" rel="noopener" style="color:var(--teal);font-weight:700">Open Demonstration Video ↗</a>' +
        '</div>';
    }
  }

  toggleBtn.addEventListener("click", function () {
    isOpen = !isOpen;
    renderDemoPlayer();
  });

  if (exSel) {
    exSel.addEventListener("change", function () {
      renderDemoPlayer();
    });
  }

  // Stop demo playback automatically when the user starts the camera workout
  var startBtn = document.getElementById("startBtn");
  if (startBtn) {
    startBtn.addEventListener("click", function () {
      if (isOpen) {
        isOpen = false;
        renderDemoPlayer();
      }
    });
  }

  // Sync video library from Firestore (`demo_videos` collection)
  if (db) {
    onSnapshot(collection(db, "demo_videos"), function (snap) {
      snap.forEach(function (d) {
        var data = d.data() || {};
        var nameKey = (data.exercise || d.id || "").trim().toLowerCase();
        if (nameKey && data.url) {
          cloudVideoMap[nameKey] = data.url.trim();
        }
      });
      renderDemoPlayer();
    }, function () {});
  }

  // Show "+ Add / Update Demo Video Link" panel for signed-in Physiotherapists
  if (auth && db) {
    onAuthStateChanged(auth, async function (user) {
      var adminBox = document.getElementById("ptVidAdminBox");
      if (!adminBox) return;
      if (!user) {
        adminBox.style.display = "none";
        return;
      }
      var isPhysio = false;
      try {
        var rSnap = await getDoc(doc(db, "roles", user.uid));
        if (rSnap.exists() && (rSnap.data().role || "").toLowerCase() === "physio") isPhysio = true;
        if (!isPhysio) {
          var uSnap = await getDoc(doc(db, "users", user.uid));
          if (uSnap.exists() && (uSnap.data().role || "").toLowerCase() === "physio") isPhysio = true;
        }
      } catch (e) {}
      adminBox.style.display = isPhysio ? "block" : "none";
    });

    document.getElementById("ptSaveVidBtn").addEventListener("click", async function () {
      if (!auth.currentUser) return;
      var exName = getSelectedExerciseName();
      var urlVal = urlInput.value.trim();
      var msg = document.getElementById("ptVidSaveMsg");
      if (!exName) return;

      var docKey = exName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
      try {
        await setDoc(doc(db, "demo_videos", docKey), {
          exercise: exName,
          url: urlVal,
          updatedBy: auth.currentUser.uid,
          updatedAt: new Date().toISOString()
        });
        cloudVideoMap[exName.toLowerCase()] = urlVal;
        isOpen = Boolean(urlVal);
        renderDemoPlayer();
        msg.textContent = urlVal ? "Demo video saved for " + exName + "!" : "Demo video removed.";
        msg.style.color = "var(--teal)";
      } catch (err) {
        msg.textContent = "Error saving video: " + err.message;
        msg.style.color = "var(--red)";
      }
    });
  }

  setTimeout(renderDemoPlayer, 200);
})();
