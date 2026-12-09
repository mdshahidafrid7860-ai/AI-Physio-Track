// cloud-videos.js - Syncs Physiotherapist Demo Video Links Across All Devices via Firestore
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, setDoc, deleteDoc, getDocs, collection
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  if (!app) return;
  var auth = getAuth(app);
  var db = getFirestore(app);
  var VIDEO_PREFIX = "physiotrack:video:";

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

  // 2. Intercept "Set video link" so saved links also upload to Firestore
  var oldBtn = document.getElementById("demoSetBtn");
  if (oldBtn) {
    var newBtn = oldBtn.cloneNode(true);
    oldBtn.parentNode.replaceChild(newBtn, oldBtn);

    newBtn.addEventListener("click", async function () {
      var exSel = document.getElementById("exercise");
      var exName = exSel && exSel.options[exSel.selectedIndex] ? exSel.options[exSel.selectedIndex].textContent : "";
      if (!exName) return;

      var cur = "";
      try { cur = localStorage.getItem(VIDEO_PREFIX + exName) || ""; } catch (e) {}

      var entered = prompt("Paste a YouTube or https:// video link for \"" + exName + "\" (syncs to all devices). Leave empty to remove:", cur);
      if (entered === null) return;
      entered = entered.trim();

      var msg = document.getElementById("msg");
      if (entered && !/^https:\/\//.test(entered)) {
        if (msg) { msg.textContent = "Link must start with https:// so other devices can play it."; msg.className = "error"; }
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
        if (msg) { msg.textContent = "Saved locally, but cloud sync failed (Physiotherapist approval required)."; msg.className = "error"; }
      }
    });
  }

  onAuthStateChanged(auth, function (user) {
    if (user) syncVideosFromCloud();
  });
})();
