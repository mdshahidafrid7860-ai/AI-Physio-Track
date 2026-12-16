// regional-motion.js - Regional Body-Part Motion, Peak ROM, Symmetry & Session Persistence
(function () {
  var HISTORY_KEY = "physiotrack:sessions";

  var css = document.createElement("style");
  css.textContent =
    ".pt-rm-card{margin-top:12px}" +
    ".pt-rm-top{display:flex;justify-content:space-between;align-items:center;gap:8px}" +
    ".pt-rm-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0}" +
    ".pt-rm-row select{flex:1;min-width:190px;min-height:42px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text)}" +
    ".pt-rm-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}" +
    ".pt-rm-box{background:var(--navy);border:1px solid var(--line);border-radius:12px;padding:10px;text-align:center}" +
    ".pt-rm-box b{display:block;font-size:1.1rem;color:var(--teal);font-variant-numeric:tabular-nums}" +
    ".pt-rm-box span{font-size:.72rem;color:var(--muted)}" +
    "@media(max-width:480px){.pt-rm-grid{grid-template-columns:1fr}}";
  document.head.appendChild(css);

  var card = document.createElement("div");
  card.className = "card pt-rm-card";
  card.innerHTML =
    '<div class="pt-rm-top">' +
      '<div>' +
        '<h3 style="margin:0;font-size:1rem;color:var(--teal)">Regional Body-Part Motion</h3>' +
        '<p class="small" style="margin:2px 0 0">Live angle, peak ROM &amp; left/right symmetry by body region</p>' +
      '</div>' +
      '<button type="button" id="ptRmResetBtn" style="min-height:34px;padding:0 10px;font-size:.78rem">Reset Peak</button>' +
    '</div>' +
    '<div class="pt-rm-row">' +
      '<label for="ptRmRegion" class="small" style="margin:0">Region:</label>' +
      '<select id="ptRmRegion">' +
        '<option value="shoulder">Shoulder Elevation</option>' +
        '<option value="elbow">Elbow Flexion</option>' +
        '<option value="knee">Knee Flexion</option>' +
        '<option value="trunk">Trunk / Spine Tilt</option>' +
        '<option value="neck">Head &amp; Neck Tilt</option>' +
      '</select>' +
    '</div>' +
    '<div class="pt-rm-grid">' +
      '<div class="pt-rm-box"><b id="ptRmCur">—</b><span>Current Measure</span></div>' +
      '<div class="pt-rm-box"><b id="ptRmPeak">—</b><span>Peak ROM</span></div>' +
      '<div class="pt-rm-box"><b id="ptRmSym">—</b><span>L / R Symmetry Diff</span></div>' +
    '</div>' +
    '<p class="small" id="ptRmCue" style="margin-top:8px">Waiting for pose landmarks...</p>';

  function mountCard() {
    var target = document.getElementById("exSec") || document.querySelector("#exerciseTab, .wrap");
    if (target && !target.contains(card)) {
      target.appendChild(card);
      return true;
    }
    return false;
  }

  if (!mountCard()) {
    var obs = new MutationObserver(function () {
      if (mountCard()) obs.disconnect();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  function angle3Pts(a, b, c) {
    if (!a || !b || !c) return null;
    var abx = a.x - b.x, aby = a.y - b.y;
    var cbx = c.x - b.x, cby = c.y - b.y;
    var dot = abx * cbx + aby * cby;
    var magA = Math.hypot(abx, aby);
    var magC = Math.hypot(cbx, cby);
    if (!magA || !magC) return null;
    var cosVal = Math.max(-1, Math.min(1, dot / (magA * magC)));
    return Math.round((Math.acos(cosVal) * 180) / Math.PI);
  }

  function tiltFromVerticalDeg(fromPt, toPt) {
    if (!fromPt || !toPt) return null;
    var dx = toPt.x - fromPt.x;
    var dy = fromPt.y - toPt.y;
    if (Math.hypot(dx, dy) < 0.001) return 0;
    return Math.round((Math.atan2(Math.abs(dx), Math.max(0.0001, Math.abs(dy))) * 180) / Math.PI);
  }

  var peakByRegion = {};
  window.PT_regionalState = {
    region: "shoulder",
    currentAngle: null,
    peakRom: null,
    symmetryDiff: null
  };

  var regionSelect = card.querySelector("#ptRmRegion");
  var resetBtn = card.querySelector("#ptRmResetBtn");
  var curEl = card.querySelector("#ptRmCur");
  var peakEl = card.querySelector("#ptRmPeak");
  var symEl = card.querySelector("#ptRmSym");
  var cueEl = card.querySelector("#ptRmCue");

  regionSelect.addEventListener("change", function () {
    var reg = this.value;
    var savedPeak = peakByRegion[reg];
    window.PT_regionalState = {
      region: reg,
      currentAngle: null,
      peakRom: (savedPeak === null || savedPeak === undefined) ? null : savedPeak,
      symmetryDiff: null
    };
    curEl.textContent = "—";
    symEl.textContent = "—";
    peakEl.textContent = (savedPeak === null || savedPeak === undefined) ? "—" : (savedPeak + "°");
  });

  resetBtn.addEventListener("click", function () {
    var reg = regionSelect.value;
    peakByRegion[reg] = null;
    window.PT_regionalState.peakRom = null;
    peakEl.textContent = "—";
  });

  function getLandmarks() {
    var candidates = [
      window.latestPoseLandmarks,
      window.poseLandmarks,
      window.ptLandmarks,
      window.lastLandmarks
    ];
    for (var i = 0; i < candidates.length; i++) {
      if (Array.isArray(candidates[i]) && candidates[i].length >= 29) {
        return candidates[i];
      }
    }
    return null;
  }

  function updateReadout() {
    mountCard();
    var lm = getLandmarks();
    if (!lm) return;

    var reg = regionSelect.value;
    var curVal = null;
    var symDiff = null;
    var cueText = "";

    if (reg === "shoulder") {
      var lSh = angle3Pts(lm[13], lm[11], lm[23]);
      var rSh = angle3Pts(lm[14], lm[12], lm[24]);
      if (lSh !== null && rSh !== null) {
        curVal = Math.max(lSh, rSh);
        symDiff = Math.abs(lSh - rSh);
        cueText = "Left: " + lSh + "° • Right: " + rSh + "°";
      }
    } else if (reg === "elbow") {
      var lElb = angle3Pts(lm[11], lm[13], lm[15]);
      var rElb = angle3Pts(lm[12], lm[14], lm[16]);
      if (lElb !== null && rElb !== null) {
        curVal = Math.min(lElb, rElb);
        symDiff = Math.abs(lElb - rElb);
        cueText = "Left: " + lElb + "° • Right: " + rElb + "°";
      }
    } else if (reg === "knee") {
      var lKn = angle3Pts(lm[23], lm[25], lm[27]);
      var rKn = angle3Pts(lm[24], lm[26], lm[28]);
      if (lKn !== null && rKn !== null) {
        curVal = Math.min(lKn, rKn);
        symDiff = Math.abs(lKn - rKn);
        cueText = "Left: " + lKn + "° • Right: " + rKn + "°";
      }
    } else if (reg === "trunk") {
      var midHip = { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 };
      var midSh = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 };
      curVal = tiltFromVerticalDeg(midHip, midSh);
      symDiff = Math.round((Math.atan2(Math.abs(lm[11].y - lm[12].y), Math.max(0.01, Math.abs(lm[11].x - lm[12].x))) * 180) / Math.PI);
      cueText = "Trunk tilt from vertical: " + curVal + "° • Shoulder level diff: " + symDiff + "°";
    } else if (reg === "neck") {
      var midSh2 = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 };
      var e7 = lm[7] || lm[2];
      var e8 = lm[8] || lm[5];
      var midEar = { x: (e7.x + e8.x) / 2, y: (e7.y + e8.y) / 2 };
      curVal = tiltFromVerticalDeg(midSh2, midEar);
      symDiff = Math.round((Math.atan2(Math.abs(e7.y - e8.y), Math.max(0.01, Math.abs(e7.x - e8.x))) * 180) / Math.PI);
      cueText = "Cervical shift from vertical: " + curVal + "° • Ear tilt diff: " + symDiff + "°";
    }

    if (curVal !== null) {
      var prev = peakByRegion[reg];
      var nextPeak = (prev === null || prev === undefined)
        ? curVal
        : ((reg === "elbow" || reg === "knee") ? Math.min(prev, curVal) : Math.max(prev, curVal));
      peakByRegion[reg] = nextPeak;

      window.PT_regionalState = {
        region: reg,
        currentAngle: curVal,
        peakRom: nextPeak,
        symmetryDiff: symDiff
      };

      curEl.textContent = curVal + "°";
      peakEl.textContent = nextPeak + "°";
      symEl.textContent = symDiff !== null ? (symDiff + "°") : "—";
      cueEl.textContent = cueText;
    }
  }

  setInterval(updateReadout, 120);

  // Attach regional ROM & symmetry data when a workout session is saved
  window.addEventListener("physiotrack:saved", function () {
    try {
      var st = window.PT_regionalState;
      if (!st || st.peakRom === null || st.peakRom === undefined) return;
      var list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      if (!list.length || list[0].regionalMotion) return;
      list[0].regionalMotion = {
        region: st.region,
        peakRom: st.peakRom,
        symmetryDiff: st.symmetryDiff
      };
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
    } catch (e) {}
  });
})();
