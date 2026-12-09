// cloud-videos.js - Syncs Demo Videos Across Devices & Restricts Editing to Physiotherapists
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, deleteDoc, getDocs, collection
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  if (!app) return;
  var auth = getAuth(app);
  var db = getFirestore(app);
  var VIDEO_PREFIX = "physiotrack:video:";

  // Hide "Set video link" by default until physiotherapist role is confirmed
  var setBtn = document.getElementById("demoSetBtn");
  var demoBtn = document.getElementById("demoBtn");
  if (setBtn) setBtn.style.display = "none";
  if (demoBtn) demoBtn.classList.add("full");

  function setButtonVisibility(isPhysio) {
    var btn = document.getElementById("demoSetBtn");
    var watchBtn = document.getElementById("demoBtn");
    if (!btn) return;

    if (isPhysio) {
      btn.style.display = "";
      if (watchBtn) watchBtn.classList.remove("full");
    } else {
      btn.style.display = "none";
      if (watchBtn) watchBtn.classList.add("full");
    }
  }

  // 1. Pull all shared demo videos from Firestore onto this device
  async function syncVideosFromCloud() {
    try {
      var snap = await getDocs(collection(db, "videos"));
      snap.forEach(function (d) {
        var data = d.data();
        if (data && data.url) {
          try { localStorage.setItem(VIDEO_PREFIX + d.id, data.url); } catch (e) {}
        }
      });
    } catch (e) {
      console.warn("Could not sync cloud demo videos:", e);
    }
  }

  // 2. Intercept "Set video link" so only physiotherapists can update links
  if (setBtn) {
    var newBtn = setBtn.cloneNode(true);
    setBtn.parentNode.replaceChild(newBtn, setBtn);

    newBtn.addEventListener("click", async function () {
      var exSel = document.getElementById("exercise");
      var exName = exSel && exSel.options[exSel.selectedIndex] ? exSel.options[exSel.selectedIndex].textContent : "";
      if (!exName) return;

      var cur = "";
      try { cur = localStorage.getItem(VIDEO_PREFIX + exName) || ""; } catch (e) {}

      var entered = prompt("Paste a YouTube or https:// video link for \"" + exName + "\" (syncs to all patients). Leave empty to remove:", cur);
      if (entered === null) return;
      entered = entered.trim();

      var msg = document.getElementById("msg");
      if (entered && !/^https:\/\//.test(entered)) {
        if (msg) { msg.textContent = "Link must start with https:// so all devices can play it."; msg.className = "error"; }
        return;
      }

      try {
        if (entered) {
          localStorage.setItem(VIDEO_PREFIX + exName, entered);
          await setDoc(doc(db, "videos", exName), {
            url: entered,
            updatedAt: new Date().toISOString()
          });
          if (msg) { msg.textContent = "Video link saved and synced to all devices."; msg.className = "ok"; }
        } else {
          localStorage.removeItem(VIDEO_PREFIX + exName);
          await deleteDoc(doc(db, "videos", exName));
          if (msg) { msg.textContent = "Video link removed from all devices."; msg.className = "ok"; }
        }
      } catch (e) {
        if (msg) { msg.textContent = "Only approved physiotherapists can update video links."; msg.className = "error"; }
      }
    });
  }

  // 3. Check user role on sign-in
  onAuthStateChanged(auth, async function (user) {
    if (!user) {
      setButtonVisibility(false);
      return;
    }

    await syncVideosFromCloud();

    var isPhysio = false;
    try {
      var roleSnap = await getDoc(doc(db, "roles", user.uid));
      if (roleSnap.exists() && roleSnap.data().role === "physio") {
        isPhysio = true;
      }
    } catch (e) {}

    setButtonVisibility(isPhysio);
  });
})();
