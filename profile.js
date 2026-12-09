// profile.js - Patient/Physio Profile Tab, Sign Out, Terms & Conditions, About Us, Contact Us & Account Deletion
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut, deleteUser } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  var auth = app ? getAuth(app) : null;
  var db = app ? getFirestore(app) : null;

  var css = document.createElement("style");
  css.textContent =
    ".pt-prof-card{margin-top:14px}" +
    ".pt-prof-header{display:flex;align-items:center;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--line);margin-bottom:12px}" +
    ".pt-avatar{width:50px;height:50px;border-radius:50%;background:rgba(45,212,191,.18);border:2px solid var(--teal);color:var(--teal);display:grid;place-items:center;font-size:1.3rem;font-weight:800;flex-shrink:0}" +
    ".pt-role-pill{display:inline-block;padding:2px 9px;border-radius:99px;font-size:.75rem;font-weight:700;background:rgba(45,212,191,.15);color:var(--teal);margin-top:4px}" +
    ".pt-prof-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}" +
    ".pt-prof-card input{width:100%;min-height:44px;padding:0 11px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:.95rem}" +
    ".pt-menu-list{display:flex;flex-direction:column;gap:8px;margin-top:12px}" +
    ".pt-menu-btn{display:flex;justify-content:space-between;align-items:center;text-align:left;padding:0 14px;min-height:48px;border-radius:12px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-weight:600;font-size:.95rem}" +
    ".pt-menu-btn span.arrow{color:var(--muted);font-size:1.1rem}" +
    ".pt-legal-modal{position:fixed;inset:0;background:rgba(5,12,24,.86);z-index:9999;display:none;place-items:center;padding:16px}" +
    ".pt-legal-modal.on{display:grid}" +
    ".pt-legal-box{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px;max-width:520px;width:100%;max-height:80vh;overflow-y:auto;line-height:1.55;font-size:.92rem}" +
    ".pt-legal-box h3{margin:0 0 10px;color:var(--teal);font-size:1.15rem}" +
    ".pt-legal-box p{margin:0 0 10px;color:var(--text)}" +
    "@media(max-width:480px){.pt-prof-grid{grid-template-columns:1fr}}";
  document.head.appendChild(css);

  // =========================================================================
  // 1. BUILD PROFILE & SETTINGS CARD
  // =========================================================================
  var profCard = document.createElement("div");
  profCard.className = "card pt-prof-card";
  profCard.innerHTML =
    '<div class="pt-prof-header">' +
      '<div class="pt-avatar" id="ptProfAvatar">PT</div>' +
      '<div>' +
        '<div style="font-weight:700;font-size:1.08rem" id="ptProfTitle">Guest User</div>' +
        '<div class="small" id="ptProfEmail" style="margin:2px 0 0">Not signed in</div>' +
        '<span class="pt-role-pill" id="ptProfRole">Patient Account</span>' +
      '</div>' +
    '</div>' +

    '<div id="ptProfEditBox" style="display:none">' +
      '<div class="pt-prof-grid">' +
        '<div><label>Full Name</label><input id="ptProfNameInput" placeholder="Your full name"></div>' +
        '<div><label>Age / Focus Area</label><input id="ptProfFocusInput" placeholder="e.g., 28 · Knee Rehab"></div>' +
      '</div>' +
      '<button type="button" id="ptSaveProfBtn" class="main full" style="margin-bottom:10px">Save Profile Details</button>' +
      '<p id="ptProfMsg" class="small" style="margin:0 0 10px"></p>' +
    '</div>' +

    '<div class="pt-menu-list">' +
      '<button type="button" class="pt-menu-btn" data-doc="about"><span>ℹ️ About AI PhysioTrack</span><span class="arrow">&rsaquo;</span></button>' +
      '<button type="button" class="pt-menu-btn" data-doc="terms"><span>📜 Terms &amp; Conditions</span><span class="arrow">&rsaquo;</span></button>' +
      '<button type="button" class="pt-menu-btn" data-doc="privacy"><span>🔒 Privacy Policy</span><span class="arrow">&rsaquo;</span></button>' +
      '<button type="button" class="pt-menu-btn" data-doc="contact"><span>📞 Contact Us &amp; Support</span><span class="arrow">&rsaquo;</span></button>' +
    '</div>' +

    '<div class="btns" style="margin-top:16px">' +
      '<button type="button" id="ptSignOutBtn" class="danger full" style="display:none">Log Out</button>' +
      '<button type="button" id="ptDeleteAccBtn" class="danger full" style="display:none;font-size:.86rem;opacity:.85">Delete Account &amp; Cloud Data</button>' +
    '</div>';

  var wrap = document.querySelector(".wrap");
  if (wrap) wrap.appendChild(profCard);

  // =========================================================================
  // 2. LEGAL & INFO POPUP MODAL (ABOUT, TERMS, PRIVACY, CONTACT)
  // =========================================================================
  var LEGAL_DOCS = {
    about: {
      title: "About AI PhysioTrack",
      html:
        "<p><b>AI PhysioTrack – Your Movement Coach</b> is a digital physiotherapy and posture guidance companion designed to help patients perform prescribed rehabilitation exercises accurately at home.</p>" +
        "<p><b>Key Capabilities:</b> Real-time on-device 2D/3D joint angle tracking, automated postural deformity screening, multi-language spoken alignment coaching (English, Hindi, Urdu), pre/post pain monitoring, and clinical progress reporting.</p>" +
        "<p><b>Version:</b> 1.0.0 (Clinical Release)</p>"
    },
    terms: {
      title: "Terms & Conditions",
      html:
        "<p><b>1. Educational & Exercise Guidance Only:</b> AI PhysioTrack is a fitness and rehabilitation tracking tool. It is not a certified medical device and does not diagnose, treat, cure, or prevent any medical condition.</p>" +
        "<p><b>2. Medical Supervision:</b> Always consult a qualified physiotherapist or physician before starting any exercise program, especially after surgery, fracture, or acute injury.</p>" +
        "<p><b>3. Pain Safety Rule:</b> Stop any movement immediately if you experience sharp joint pain, dizziness, numbness, or tingling, and report your symptoms to your clinician.</p>" +
        "<p><b>4. User Responsibility:</b> Ensure you exercise in a clear, well-lit space with safe footing before starting camera tracking.</p>"
    },
    privacy: {
      title: "Privacy Policy",
      html:
        "<p><b>1. On-Device Camera Processing:</b> All live camera video and pose landmark detection run locally on your device. Video frames are never recorded, stored, or uploaded to any server.</p>" +
        "<p><b>2. Cloud Data Stored:</b> When signed in, only your profile details, exercise rep counts, joint range angles, posture scan summaries, VAS pain check-ins, and clinician messages are securely stored in Google Firebase.</p>" +
        "<p><b>3. Data Control & Deletion:</b> You can export your clinical history or permanently delete your account and cloud records anytime using the <b>Delete Account &amp; Cloud Data</b> button in your Profile tab.</p>"
    },
    contact: {
      title: "Contact Us & Clinical Support",
      html:
        "<p>Need help setting up your exercises, pairing with your physiotherapist, or managing your account?</p>" +
        "<p><b>Support Email:</b> support@aiphysiotrack.app</p>" +
        "<p><b>Clinical Inquiries &amp; Feedback:</b> Use the in-app message box inside the <b>Program</b> tab to message your assigned physiotherapist directly.</p>" +
        "<p><b>Response Time:</b> Within 24–48 business hours.</p>"
    }
  };

  var modal = document.createElement("div");
  modal.className = "pt-legal-modal";
  modal.innerHTML =
    '<div class="pt-legal-box">' +
      '<h3 id="ptLegalTitle"></h3>' +
      '<div id="ptLegalBody"></div>' +
      '<button type="button" id="ptLegalCloseBtn" class="main full" style="margin-top:10px">Close</button>' +
    '</div>';
  document.body.appendChild(modal);

  profCard.addEventListener("click", function (e) {
    var btn = e.target.closest(".pt-menu-btn");
    if (!btn) return;
    var key = btn.getAttribute("data-doc");
    var docData = LEGAL_DOCS[key];
    if (!docData) return;
    document.getElementById("ptLegalTitle").textContent = docData.title;
    document.getElementById("ptLegalBody").innerHTML = docData.html;
    modal.classList.add("on");
  });

  document.getElementById("ptLegalCloseBtn").addEventListener("click", function () {
    modal.classList.remove("on");
  });
  modal.addEventListener("click", function (e) {
    if (e.target === modal) modal.classList.remove("on");
  });

  // =========================================================================
  // 3. SYNC USER PROFILE, SAVE UPDATES, LOG OUT & DELETE ACCOUNT
  // =========================================================================
  onAuthStateChanged(auth, async function (user) {
    var avatarEl = document.getElementById("ptProfAvatar");
    var titleEl = document.getElementById("ptProfTitle");
    var emailEl = document.getElementById("ptProfEmail");
    var roleEl = document.getElementById("ptProfRole");
    var editBox = document.getElementById("ptProfEditBox");
    var signOutBtn = document.getElementById("ptSignOutBtn");
    var delBtn = document.getElementById("ptDeleteAccBtn");

    if (!user) {
      avatarEl.textContent = "PT";
      titleEl.textContent = "Guest Mode";
      emailEl.textContent = "Sign in above to sync sessions & programs";
      roleEl.textContent = "Local Device Mode";
      editBox.style.display = "none";
      signOutBtn.style.display = "none";
      delBtn.style.display = "none";
      return;
    }

    var displayName = user.displayName || (user.email ? user.email.split("@")[0] : "Patient");
    avatarEl.textContent = displayName.slice(0, 2).toUpperCase();
    titleEl.textContent = displayName;
    emailEl.textContent = user.email || "";
    editBox.style.display = "block";
    signOutBtn.style.display = "block";
    delBtn.style.display = "block";

    try {
      var roleSnap = await getDoc(doc(db, "roles", user.uid));
      var isPhysio = roleSnap.exists() && roleSnap.data().role === "physio";
      roleEl.textContent = isPhysio ? "Physiotherapist Account" : "Patient Account";

      var pSnap = await getDoc(doc(db, "profiles", user.uid));
      if (pSnap.exists()) {
        var pData = pSnap.data();
        if (pData.fullName) {
          titleEl.textContent = pData.fullName;
          avatarEl.textContent = pData.fullName.slice(0, 2).toUpperCase();
          document.getElementById("ptProfNameInput").value = pData.fullName;
        }
        if (pData.focusArea) {
          document.getElementById("ptProfFocusInput").value = pData.focusArea;
        }
      }
    } catch (e) {}
  });

  document.getElementById("ptSaveProfBtn").addEventListener("click", async function () {
    if (!auth || !db || !auth.currentUser) return;
    var fullName = document.getElementById("ptProfNameInput").value.trim();
    var focusArea = document.getElementById("ptProfFocusInput").value.trim();
    var msg = document.getElementById("ptProfMsg");

    try {
      await setDoc(doc(db, "profiles", auth.currentUser.uid), {
        fullName: fullName,
        focusArea: focusArea,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      if (fullName) {
        document.getElementById("ptProfTitle").textContent = fullName;
        document.getElementById("ptProfAvatar").textContent = fullName.slice(0, 2).toUpperCase();
      }
      msg.textContent = "Profile updated!";
      msg.style.color = "var(--teal)";
    } catch (e) {
      msg.textContent = "Could not save profile: " + e.message;
      msg.style.color = "var(--red)";
    }
  });

  document.getElementById("ptSignOutBtn").addEventListener("click", async function () {
    if (!auth) return;
    await signOut(auth);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document.getElementById("ptDeleteAccBtn").addEventListener("click", async function () {
    if (!auth || !auth.currentUser) return;
    var ok = confirm("Permanently delete your account and profile data? This cannot be undone.");
    if (!ok) return;
    var uid = auth.currentUser.uid;
    try {
      if (db) {
        await deleteDoc(doc(db, "profiles", uid)).catch(function () {});
        await deleteDoc(doc(db, "roles", uid)).catch(function () {});
      }
      await deleteUser(auth.currentUser);
      localStorage.removeItem("physiotrack:sessions");
      alert("Your account and local data have been deleted.");
      window.location.reload();
    } catch (e) {
      alert("For security, please log out and log back in before deleting your account (" + (e.code || e.message) + ").");
    }
  });
})();
