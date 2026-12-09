// clinic-pro.js - Clinic PDF Letterhead Branding & Custom Exercise Creator for AI PhysioTrack
import { getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, getDocs, collection
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

(function () {
  var app = getApps().length ? getApps()[0] : null;
  if (!app) return;
  var auth = getAuth(app);
  var db = getFirestore(app);

  var css = document.createElement("style");
  css.textContent =
    ".pt-letterhead{border-bottom:2px solid var(--teal);padding-bottom:10px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px}" +
    ".pt-letterhead h3{margin:0;font-size:1.15rem;color:var(--teal)}" +
    ".pt-letterhead p{margin:2px 0 0;font-size:.82rem;color:var(--muted)}" +
    ".pt-clinic-card{margin-top:16px;border:1px solid var(--line)}" +
    ".pt-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}" +
    ".pt-clinic-card input,.pt-clinic-card select{width:100%;padding:10px;border-radius:8px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:.92rem}" +
    "@media print{.pt-clinic-card{display:none!important}.pt-letterhead h3{color:#0f766e!important}}";
  document.head.appendChild(css);

  var BRAND_KEY = "physiotrack:clinic_brand";
  var clinicCard = null;

  function uid() {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now());
  }

  // =========================================================================
  // 1. INJECT CLINIC LETTERHEAD INTO CLINICAL REPORT (.pt-rep-box)
  // =========================================================================
  function getBrand() {
    try {
      var raw = localStorage.getItem(BRAND_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function applyLetterheadToReport() {
    var repBox = document.querySelector(".pt-rep-box");
    var repBody = document.getElementById("ptRepBody");
    if (!repBox || !repBody) return;

    var brand = getBrand();
    var existing = repBox.querySelector(".pt-letterhead");
    if (existing) existing.remove();
    if (!brand || !brand.clinicName) return;

    var lh = document.createElement("div");
    lh.className = "pt-letterhead";
    lh.innerHTML =
      '<div>' +
        '<h3>' + brand.clinicName + '</h3>' +
        '<p>' + (brand.physioName || "") + (brand.regNo ? ' · Reg: ' + brand.regNo : '') + '</p>' +
      '</div>' +
      '<div style="text-align:right">' +
        '<p>' + (brand.contact || "") + '</p>' +
        '<p><b>Rehabilitation &amp; Movement Report</b></p>' +
      '</div>';
    repBody.insertBefore(lh, repBody.firstChild);
  }

  // Watch for report updates so letterhead stays pinned at top
  var bodyObs = new MutationObserver(applyLetterheadToReport);
  bodyObs.observe(document.body, { childList: true, subtree: true });

  // =========================================================================
  // 2. SYNC CUSTOM CLINIC EXERCISES FROM FIRESTORE INTO DROPDOWNS
  // =========================================================================
  async function loadCustomExercises() {
    try {
      var snap = await getDocs(collection(db, "custom_exercises"));
      if (snap.empty) return;

      var catSel = document.getElementById("category");
      if (!catSel) return;

      var customList = snap.docs.map(function (d) { return d.data(); });
      var customCatName = "Clinic Custom";
      var hasCat = Array.from(catSel.options).some(function (o) { return o.value === customCatName; });
      if (!hasCat) {
        var opt = document.createElement("option");
        opt.value = customCatName;
        opt.textContent = customCatName;
        catSel.appendChild(opt);
      }

      // Hook category change to display custom exercises when "Clinic Custom" is picked
      catSel.addEventListener("change", function () {
        if (catSel.value !== customCatName) return;
        var exSel = document.getElementById("exercise");
        var tipEl = document.getElementById("tip");
        if (!exSel) return;
        exSel.innerHTML = "";
        customList.forEach(function (cx, idx) {
          var o = document.createElement("option");
          o.value = "0"; // Uses baseline angle tracker
          o.textContent = cx.name + " (" + cx.startDeg + "°→" + cx.endDeg + "°)";
          o.setAttribute("data-custom-idx", String(idx));
          exSel.appendChild(o);
        });
        if (customList[0] && tipEl) {
          tipEl.textContent = customList[0].tip || "Follow your physiotherapist's instructions.";
        }
      });
    } catch (e) {
      console.warn("Custom exercises sync skipped:", e);
    }
  }

  // =========================================================================
  // 3. PHYSIOTHERAPIST SETTINGS UI (BRANDING + CUSTOM EXERCISE BUILDER)
  // =========================================================================
  function buildPhysioToolsUI(user) {
    if (clinicCard) clinicCard.remove();
    var brand = getBrand() || { clinicName: "", physioName: "", regNo: "", contact: "" };

    clinicCard = document.createElement("div");
    clinicCard.className = "card pt-clinic-card";
    clinicCard.innerHTML =
      '<h2>Clinic Branding &amp; Custom Exercises</h2>' +
      '<p class="small">Customize your PDF report letterhead and add custom exercises for your patients.</p>' +

      '<div class="pt-grid2">' +
        '<div><label>Clinic / Hospital Name</label><input id="ptBrClinic" value="' + (brand.clinicName || "") + '" placeholder="e.g., CarePlus Physiotherapy Clinic"></div>' +
        '<div><label>Physiotherapist Name</label><input id="ptBrName" value="' + (brand.physioName || "") + '" placeholder="e.g., Dr. A. Khan (BPT)"></div>' +
        '<div><label>Reg. / License Number</label><input id="ptBrReg" value="' + (brand.regNo || "") + '" placeholder="e.g., IAP-48291"></div>' +
        '<div><label>City / Phone</label><input id="ptBrContact" value="' + (brand.contact || "") + '" placeholder="e.g., Patna · +91 98XXX XXXXX"></div>' +
      '</div>' +
      '<div class="btns" style="margin-top:10px">' +
        '<button id="ptSaveBrandBtn" class="main full">Save PDF Letterhead</button>' +
      '</div>' +
      '<p id="ptBrandStatus" class="small" style="margin-top:6px"></p>' +

      '<div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--line)">' +
        '<h2>Add Custom Exercise to Library</h2>' +
        '<div class="pt-grid2">' +
          '<div style="grid-column:1/-1"><label>Exercise Name</label><input id="ptCxName" placeholder="e.g., Pendulum Codman Swing"></div>' +
          '<div><label>Start Angle (°)</label><input id="ptCxStart" type="number" value="20"></div>' +
          '<div><label>Target End Angle (°)</label><input id="ptCxEnd" type="number" value="90"></div>' +
          '<div style="grid-column:1/-1"><label>Patient Coaching Tip</label><input id="ptCxTip" placeholder="e.g., Stand side-on and swing gently without shrugging."></div>' +
        '</div>' +
        '<div class="btns" style="margin-top:10px">' +
          '<button id="ptAddCxBtn" class="full">+ Save Custom Exercise</button>' +
        '</div>' +
        '<p id="ptCxStatus" class="small" style="margin-top:6px"></p>' +
      '</div>';

    var wrap = document.querySelector(".wrap");
    if (wrap) wrap.appendChild(clinicCard);

    document.getElementById("ptSaveBrandBtn").addEventListener("click", async function () {
      var data = {
        clinicName: document.getElementById("ptBrClinic").value.trim(),
        physioName: document.getElementById("ptBrName").value.trim(),
        regNo: document.getElementById("ptBrReg").value.trim(),
        contact: document.getElementById("ptBrContact").value.trim()
      };
      try { localStorage.setItem(BRAND_KEY, JSON.stringify(data)); } catch (e) {}
      try {
        await setDoc(doc(db, "profiles", user.uid), { clinicBrand: data }, { merge: true });
      } catch (e) {}
      applyLetterheadToReport();
      var st = document.getElementById("ptBrandStatus");
      st.textContent = "Clinic letterhead saved! It will appear on all printed PDF reports.";
      st.style.color = "var(--teal)";
    });

    document.getElementById("ptAddCxBtn").addEventListener("click", async function () {
      var name = document.getElementById("ptCxName").value.trim();
      var startDeg = parseInt(document.getElementById("ptCxStart").value, 10) || 20;
      var endDeg = parseInt(document.getElementById("ptCxEnd").value, 10) || 90;
      var tip = document.getElementById("ptCxTip").value.trim();
      var st = document.getElementById("ptCxStatus");

      if (!name) {
        st.textContent = "Please enter an exercise name.";
        st.style.color = "var(--red)";
        return;
      }

      try {
        await setDoc(doc(db, "custom_exercises", uid()), {
          name: name,
          startDeg: startDeg,
          endDeg: endDeg,
          tip: tip,
          createdBy: user.uid,
          createdAt: new Date().toISOString()
        });
        document.getElementById("ptCxName").value = "";
        st.textContent = "Custom exercise added under 'Clinic Custom' category!";
        st.style.color = "var(--teal)";
        await loadCustomExercises();
      } catch (e) {
        st.textContent = "Error saving exercise: " + (e.code || e.message);
        st.style.color = "var(--red)";
      }
    });
  }

  onAuthStateChanged(auth, async function (u) {
    if (clinicCard) { clinicCard.remove(); clinicCard = null; }
    if (!u) return;

    await loadCustomExercises();

    try {
      var roleSnap = await getDoc(doc(db, "roles", u.uid));
      if (roleSnap.exists() && roleSnap.data().role === "physio") {
        // Sync saved branding from profile if present
        var pSnap = await getDoc(doc(db, "profiles", u.uid));
        if (pSnap.exists() && pSnap.data().clinicBrand) {
          try { localStorage.setItem(BRAND_KEY, JSON.stringify(pSnap.data().clinicBrand)); } catch (e) {}
        }
        buildPhysioToolsUI(u);
        applyLetterheadToReport();
      }
    } catch (e) {}
  });
})();
