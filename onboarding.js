// onboarding.js - First-Time Profile & Role Onboarding Modal
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, updateProfile } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  var auth = app ? getAuth(app) : null;
  var db = app ? getFirestore(app) : null;
  if (!auth || !db) return;

  var css = document.createElement("style");
  css.textContent =
    ".pt-onb-backdrop{position:fixed;inset:0;z-index:9999;background:rgba(4,10,22,.84);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:16px}" +
    ".pt-onb-card{width:100%;max-width:420px;background:var(--panel);border:1.5px solid var(--teal);border-radius:18px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.6)}" +
    ".pt-onb-card h2{margin:0 0 6px;font-size:1.25rem;color:var(--teal)}" +
    ".pt-onb-roles{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}" +
    ".pt-onb-role{background:var(--navy);border:1.5px solid var(--line);border-radius:12px;padding:12px 10px;text-align:center;cursor:pointer;color:var(--text)}" +
    ".pt-onb-role.active{border-color:var(--teal);background:rgba(45,212,191,.14)}" +
    ".pt-onb-role strong{display:block;font-size:.95rem;margin-top:4px}" +
    ".pt-onb-role span{display:block;font-size:.75rem;color:var(--muted);margin-top:2px}" +
    ".pt-onb-card input{width:100%;min-height:46px;padding:0 12px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:16px;margin:6px 0 12px;box-sizing:border-box}";
  document.head.appendChild(css);

  var modal = document.createElement("div");
  modal.className = "pt-onb-backdrop";
  modal.innerHTML =
    '<div class="pt-onb-card">' +
      '<h2>Welcome to AI PhysioTrack</h2>' +
      '<p class="small">Confirm your name and account type so your rehabilitation dashboard is set up properly.</p>' +

      '<label for="ptOnbName">Your Full Name</label>' +
      '<input id="ptOnbName" placeholder="e.g., Aarav Patel">' +

      '<label>I am using AI PhysioTrack as a:</label>' +
      '<div class="pt-onb-roles">' +
        '<div class="pt-onb-role active" data-role="patient">' +
          '<div style="font-size:1.4rem">🏃</div>' +
          '<strong>Patient</strong>' +
          '<span>Follow exercises &amp; track recovery</span>' +
        '</div>' +
        '<div class="pt-onb-role" data-role="physio">' +
          '<div style="font-size:1.4rem">🩺</div>' +
          '<strong>Physiotherapist</strong>' +
          '<span>Assign plans &amp; review progress</span>' +
        '</div>' +
      '</div>' +

      '<button type="button" id="ptOnbSaveBtn" class="main full" style="min-height:46px">Continue to App</button>' +
      '<p class="small" id="ptOnbMsg" style="margin-top:8px;text-align:center"></p>' +
    '</div>';
  document.body.appendChild(modal);

  var selectedRole = "patient";
  var nameInput = modal.querySelector("#ptOnbName");
  var msgEl = modal.querySelector("#ptOnbMsg");

  modal.querySelectorAll(".pt-onb-role").forEach(function (card) {
    card.addEventListener("click", function () {
      modal.querySelectorAll(".pt-onb-role").forEach(function (c) { c.classList.remove("active"); });
      card.classList.add("active");
      selectedRole = card.getAttribute("data-role") || "patient";
    });
  });

  onAuthStateChanged(auth, async function (user) {
    if (!user) {
      modal.style.display = "none";
      return;
    }

    try {
      var userSnap = await getDoc(doc(db, "users", user.uid));
      var roleSnap = await getDoc(doc(db, "roles", user.uid));
      var uData = userSnap.exists() ? userSnap.data() : {};
      var rData = roleSnap.exists() ? roleSnap.data() : {};

      var existingName = (uData.name || uData.fullName || user.displayName || "").trim();
      var existingRole = (rData.role || uData.role || "").trim();

      // Only show onboarding if name OR role is missing
      if (!existingName || !existingRole) {
        nameInput.value = existingName || (user.email ? user.email.split("@")[0].replace(/[._-]+/g, " ") : "");
        if (existingRole === "physio") {
          selectedRole = "physio";
          modal.querySelectorAll(".pt-onb-role").forEach(function (c) {
            c.classList.toggle("active", c.getAttribute("data-role") === "physio");
          });
        }
        modal.style.display = "flex";
      }
    } catch (e) {}
  });

  modal.querySelector("#ptOnbSaveBtn").addEventListener("click", async function () {
    var user = auth.currentUser;
    if (!user) return;
    var cleanName = nameInput.value.trim();
    if (!cleanName) {
      msgEl.textContent = "Please enter your full name.";
      msgEl.style.color = "var(--red)";
      return;
    }

    var btn = this;
    btn.disabled = true;
    msgEl.textContent = "Saving profile…";
    msgEl.style.color = "var(--muted)";

    try {
      await updateProfile(user, { displayName: cleanName }).catch(function () {});

      await setDoc(doc(db, "users", user.uid), {
        uid: user.uid,
        name: cleanName,
        email: user.email || "",
        role: selectedRole,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      await setDoc(doc(db, "roles", user.uid), {
        uid: user.uid,
        name: cleanName,
        role: selectedRole
      }, { merge: true });

      if (selectedRole === "patient") {
        await setDoc(doc(db, "patient_directory", user.uid), {
          uid: user.uid,
          name: cleanName,
          email: user.email || "",
          role: "patient",
          lastSeen: new Date().toISOString()
        }, { merge: true });
      }

      modal.style.display = "none";
      window.location.reload();
    } catch (err) {
      msgEl.textContent = "Error: " + err.message;
      msgEl.style.color = "var(--red)";
      btn.disabled = false;
    }
  });
})();
