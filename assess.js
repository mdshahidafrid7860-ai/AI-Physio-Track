// assess.js - Assessment mode: posture, spine, pelvis, head and neck, knee (screening only)
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  var canvas = $("overlay"), cam = $("cam"), wrap = document.querySelector(".wrap"), startBtn = $("startBtn");
  if (!canvas || !cam || !wrap || !startBtn) return;
  var ctx = canvas.getContext("2d");
  var DEG = 180 / Math.PI, MIN_V = 0.5, EDGE = 0.02, STORE = "physiotrack:assessments";

  function h(tag, props, kids) {
    var e = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === "class") e.className = props[k];
      else if (k === "text") e.textContent = props[k];
      else e.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }
  function seen(p) { return p && (p.visibility === undefined || p.visibility >= MIN_V); }
  function mid2(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  function median(a) {
    if (!a.length) return null;
    var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  }
  function P(C, i) { var p = C.l[i]; return seen(p) ? { x: p.x * C.W, y: p.y * C.H } : null; }
  function angleAt(a, b, c) {
    var v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
    var m = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
    if (!m) return null;
    return Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / m))) * DEG;
  }
  // a = the person's left point, b = right point. Positive when the LEFT point is higher.
  function levelTilt(a, b) { return (a && b) ? Math.atan2(b.y - a.y, Math.abs(a.x - b.x)) * DEG : null; }
  function facing(C) {
    var s = C.s, nose = P(C, 0), ear = P(C, 7 + s);
    if (nose && ear && Math.abs(nose.x - ear.x) > 2) return nose.x > ear.x ? 1 : -1;
    var f = P(C, 31 + s), a = P(C, 27 + s);
    if (f && a && Math.abs(f.x - a.x) > 2) return f.x > a.x ? 1 : -1;
    return 0;
  }
  function valgus(C, leg) {
    var hip = P(C, 23 + leg), kn = P(C, 25 + leg), an = P(C, 27 + leg), hl = P(C, 23), hr = P(C, 24);
    if (!hip || !kn || !an || !hl || !hr) return null;
    var a = angleAt(hip, kn, an);
    if (a === null || Math.abs(an.y - hip.y) < 10) return null;
    var dev = 180 - a, dir = hip.x >= (hl.x + hr.x) / 2 ? 1 : -1;
    var xl = hip.x + (an.x - hip.x) * ((kn.y - hip.y) / (an.y - hip.y));
    return (kn.x - xl) * dir < 0 ? dev : -dev;      // positive = knock-knee (valgus) pattern
  }

  // ---------- Measurements (instant values from one frame) ----------
  var F = {
    shoulderTilt: function (C) { return levelTilt(P(C, 11), P(C, 12)); },
    hipTilt: function (C) { return levelTilt(P(C, 23), P(C, 24)); },
    headTilt: function (C) { return levelTilt(P(C, 7), P(C, 8)); },
    neckTilt: function (C) {
      var a = levelTilt(P(C, 7), P(C, 8)), b = levelTilt(P(C, 11), P(C, 12));
      return (a === null || b === null) ? null : a - b;
    },
    trunkLat: function (C) {
      var sl = P(C, 11), sr = P(C, 12), hl = P(C, 23), hr = P(C, 24);
      if (!sl || !sr || !hl || !hr) return null;
      var s = mid2(sl, sr), hh = mid2(hl, hr);
      return Math.atan2(s.x - hh.x, hh.y - s.y) * DEG;
    },
    headShift: function (C) {
      var el = P(C, 7), er = P(C, 8), sl = P(C, 11), sr = P(C, 12);
      if (!el || !er || !sl || !sr) return null;
      var w = Math.abs(sl.x - sr.x);
      if (w < 5) return null;
      return (mid2(el, er).x - mid2(sl, sr).x) / w * 100;
    },
    headFwd: function (C) {
      var ear = P(C, 7 + C.s), sh = P(C, 11 + C.s), f = facing(C);
      if (!ear || !sh || !f || sh.y <= ear.y) return null;
      return Math.atan2((ear.x - sh.x) * f, sh.y - ear.y) * DEG;
    },
    trunkFwd: function (C) {
      var sh = P(C, 11 + C.s), hp = P(C, 23 + C.s), f = facing(C);
      if (!sh || !hp || !f) return null;
      return Math.atan2((sh.x - hp.x) * f, hp.y - sh.y) * DEG;
    },
    kneeSide: function (C) {
      var a = P(C, 23 + C.s), b = P(C, 25 + C.s), c = P(C, 27 + C.s);
      return (a && b && c) ? angleAt(a, b, c) : null;
    },
    kneeBend: function (C) { var v = F.kneeSide(C); return v === null ? null : 180 - v; },
    valgusL: function (C) { return valgus(C, 0); },
    valgusR: function (C) { return valgus(C, 1); }
  };

  // ---------- How each result is judged (rough screening ranges) ----------
  function lr(a, b) { return function (v) { return v > 0 ? a : b; }; }
  var M = {
    shoulderTilt: { label: "Shoulder level", kind: "abs", ok: 2, mild: 4, dir: lr("left shoulder higher", "right shoulder higher") },
    hipTilt: { label: "Pelvic level (hip line)", kind: "abs", ok: 2, mild: 4, dir: lr("left hip higher", "right hip higher") },
    headTilt: { label: "Head tilt (ear line)", kind: "abs", ok: 3, mild: 6, dir: lr("left ear higher", "right ear higher") },
    headShift: { label: "Head shift over shoulders", unit: "%", kind: "abs", ok: 8, mild: 15, dir: lr("head shifted to the left", "head shifted to the right") },
    trunkLat: { label: "Trunk lean (sideways)", kind: "abs", ok: 2, mild: 4, dir: lr("leaning to the left", "leaning to the right") },
    headFwd: { label: "Head forward angle", kind: "abs", ok: 12, mild: 22, dir: lr("head forward of shoulder", "head behind shoulder") },
    trunkFwd: { label: "Trunk forward lean", kind: "abs", ok: 5, mild: 10, dir: lr("leaning forward", "leaning backward") },
    kneeSide: { label: "Knee angle (side view)", kind: "min", ok: 170, mild: 160 },
    valgusL: { label: "Left knee alignment", kind: "abs", ok: 4, mild: 8, dir: lr("knock-knee (valgus) pattern", "bow-leg (varus) pattern") },
    valgusR: { label: "Right knee alignment", kind: "abs", ok: 4, mild: 8, dir: lr("knock-knee (valgus) pattern", "bow-leg (varus) pattern") },
    trunkFwdMax: { f: "trunkFwd", agg: "max", label: "Forward bend (trunk angle)", kind: "min", ok: 60, mild: 40 },
    trunkLeftMax: { f: "trunkLat", agg: "max", post: function (v) { return Math.max(0, v); }, label: "Side bend to the left", kind: "min", ok: 20, mild: 12 },
    trunkRightMax: { f: "trunkLat", agg: "min", post: function (v) { return Math.max(0, -v); }, label: "Side bend to the right", kind: "min", ok: 20, mild: 12 },
    neckLeftMax: { f: "neckTilt", agg: "min", post: function (v) { return Math.max(0, -v); }, label: "Neck tilt to the left", kind: "min", ok: 35, mild: 25 },
    neckRightMax: { f: "neckTilt", agg: "max", post: function (v) { return Math.max(0, v); }, label: "Neck tilt to the right", kind: "min", ok: 35, mild: 25 },
    kneeBendMax: { f: "kneeBend", agg: "max", label: "Knee bend (flexion)", kind: "min", ok: 120, mild: 90 }
  };
  function grade(m, v) {
    if (m.kind === "min") return v >= m.ok ? "ok" : v >= m.mild ? "mild" : "check";
    var a = Math.abs(v);
    return a <= m.ok ? "ok" : a <= m.mild ? "mild" : "check";
  }
  function mkRow(key, m, v) {
    var unit = m.unit === undefined ? "\u00B0" : m.unit;
    var dec = m.dec !== undefined ? m.dec : (m.kind === "min" ? 0 : 1);
    var text = (m.kind === "min" ? v.toFixed(dec) : Math.abs(v).toFixed(dec)) + unit;
    if (m.kind === "abs" && m.dir && Math.abs(v) >= 0.5) text += " - " + m.dir(v);
    var range = m.kind === "min" ? "Normal: " + m.ok + unit + " or more" : "Normal: within " + m.ok + unit;
    return { key: key, label: m.label, value: Math.round(v * 10) / 10, unit: unit, status: grade(m, v), text: text, range: range };
  }

  // ---------- The assessments ----------
  var FRONT = [11, 12, 23, 24, 25, 26, 27, 28];
  function sideNeed(s) { return [7 + s, 11 + s, 23 + s, 25 + s, 27 + s]; }
  var TESTS = [
    { id: "post_f", area: "Posture", name: "Posture - front view", view: "front", kind: "static", metrics: ["shoulderTilt", "hipTilt", "headTilt", "trunkLat", "headShift"], need: function () { return FRONT.concat([7, 8]); }, guides: ["plumb", "sh", "hip", "ear"], how: "Stand relaxed, feet hip-width apart, arms by your sides, facing the camera. Keep your whole body in view." },
    { id: "post_s", area: "Posture", name: "Posture - side view", view: "side", kind: "static", metrics: ["headFwd", "trunkFwd", "kneeSide"], need: sideNeed, guides: ["plumb", "side"], how: "Stand relaxed with one side to the camera, arms by your sides, looking straight ahead." },
    { id: "spine_f", area: "Spine", name: "Spine alignment - front view", view: "front", kind: "static", metrics: ["trunkLat", "shoulderTilt", "hipTilt"], need: function () { return FRONT; }, guides: ["plumb", "sh", "hip"], how: "Stand tall and relaxed, facing the camera, arms by your sides." },
    { id: "spine_s", area: "Spine", name: "Spine alignment - side view", view: "side", kind: "static", metrics: ["trunkFwd", "headFwd"], need: sideNeed, guides: ["plumb", "side"], how: "Stand tall and relaxed with one side to the camera, looking straight ahead." },
    { id: "spine_fb", area: "Spine", name: "Forward bend (range)", view: "side", kind: "dynamic", secs: 8, metrics: ["trunkFwdMax"], need: function (s) { return [11 + s, 23 + s]; }, guides: ["side"], cue: "Bend forward as far as is comfortable, then come back up", how: "Stand side-on to the camera. After the countdown, bend forward slowly as far as is comfortable, then stand up." },
    { id: "spine_sb", area: "Spine", name: "Side bend (range)", view: "front", kind: "dynamic", secs: 12, metrics: ["trunkLeftMax", "trunkRightMax"], need: function () { return [11, 12, 23, 24]; }, guides: ["sh"], cue: "Bend to one side, return, then bend to the other side", how: "Face the camera, feet apart. After the countdown, slide one hand down your leg to bend to one side, come back, then do the other side." },
    { id: "pel_lvl", area: "Pelvis", name: "Pelvic level - front view", view: "front", kind: "static", metrics: ["hipTilt", "trunkLat"], need: function () { return FRONT; }, guides: ["plumb", "hip"], how: "Stand relaxed, feet hip-width apart, facing the camera, in fitted clothing so your hips are visible." },
    { id: "pel_slst", area: "Pelvis", name: "Single-leg stance (pelvic control)", view: "front", kind: "slst", secs: 12, need: function () { return FRONT; }, guides: ["plumb", "hip"], cue: "Stand on both feet for 2 seconds, then lift one foot and hold", how: "Face the camera, near a wall or chair for safety. Stand on both feet for 2 seconds, then lift one foot and hold it up." },
    { id: "hn_f", area: "Head & neck", name: "Head position - front view", view: "front", kind: "static", metrics: ["headTilt", "headShift", "shoulderTilt"], need: function () { return [7, 8, 11, 12]; }, guides: ["sh", "ear"], how: "Sit or stand relaxed, facing the camera, looking straight ahead. Hair away from your ears if possible." },
    { id: "hn_s", area: "Head & neck", name: "Forward head posture - side view", view: "side", kind: "static", metrics: ["headFwd"], need: sideNeed, guides: ["plumb", "side"], how: "Stand relaxed with one side to the camera, looking straight ahead. Do not push your chin forward or back." },
    { id: "hn_tilt", area: "Head & neck", name: "Neck side tilt (range)", view: "front", kind: "dynamic", secs: 12, metrics: ["neckLeftMax", "neckRightMax"], need: function () { return [7, 8, 11, 12]; }, guides: ["sh", "ear"], cue: "Tilt your ear toward one shoulder, return, then the other side", how: "Face the camera. After the countdown, tilt your ear toward your shoulder without lifting the shoulder, return, then do the other side." },
    { id: "knee_f", area: "Knee", name: "Knee alignment - front view", view: "front", kind: "static", metrics: ["valgusL", "valgusR"], need: function () { return FRONT; }, guides: ["plumb", "legs"], how: "Stand relaxed, feet hip-width apart, toes pointing forward, facing the camera. Wear fitted clothing so your knees are visible." },
    { id: "knee_s", area: "Knee", name: "Knee position - side view", view: "side", kind: "static", metrics: ["kneeSide"], need: sideNeed, guides: ["side"], how: "Stand relaxed with one side to the camera, knees soft but not bent." },
    { id: "knee_b", area: "Knee", name: "Knee bend (range)", view: "side", kind: "dynamic", secs: 10, metrics: ["kneeBendMax"], need: function (s) { return [23 + s, 25 + s, 27 + s]; }, guides: ["side"], cue: "Bend your knee as far as you can, then straighten", how: "Stand side-on, holding a wall or chair. After the countdown, bend the knee nearest the camera, bringing your heel toward your buttock, then lower it." }
  ];

  // ---------- State ----------
  var A = { active: false, test: null, phase: "idle", setupN: 0, t0: 0, dur: 3, samples: {}, slst: null, side: 0, last: 0, lastT: 0, result: null };

  // ---------- Look ----------
  var css = document.createElement("style");
  css.textContent =
    ".as-tabs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 14px}" +
    ".as-st{font-size:1.1rem;font-weight:700;margin-bottom:8px;color:var(--muted)}" +
    ".as-st.ok{color:var(--teal)}.as-st.warn{color:var(--amber)}.as-st.bad{color:var(--red)}" +
    ".as-row{display:grid;grid-template-columns:1fr auto;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}" +
    ".as-val{text-align:right;font-size:.95rem}" +
    ".as-chip{display:inline-block;margin-top:4px;padding:2px 10px;border-radius:999px;font-size:.8rem;font-weight:700;color:#0a1628}" +
    ".as-chip.ok{background:var(--teal)}.as-chip.mild{background:var(--amber)}.as-chip.check{background:var(--red)}";
  document.head.appendChild(css);

  function field(label, control) { return h("div", {}, [h("label", { text: label }), control]); }
  var areaSel = h("select"), testSel = h("select"), sideSel2 = h("select");
  [["auto", "Auto (best seen)"], ["0", "Left side to camera"], ["1", "Right side to camera"]].forEach(function (o) { sideSel2.appendChild(h("option", { value: o[0], text: o[1] })); });
  var howP = h("p", { class: "tip" });
  var goBtn = h("button", { class: "main", text: "Start assessment" });
  var stopA = h("button", { text: "Cancel" });
  var pick = h("div", { class: "card" }, [
    h("div", { class: "pick" }, [field("Area", areaSel), field("Test", testSel), field("Side facing camera (side tests)", sideSel2)]),
    howP,
    h("div", { class: "btns", style: "margin-top:10px" }, [goBtn, stopA])
  ]);
  var stText = h("div", { class: "as-st" }), barFill = h("div");
  var statusCard = h("div", { class: "card", style: "margin-top:12px" }, [stText, h("div", { class: "bar" }, [barFill])]);
  var resCard = h("div", { class: "card section" });
  var tabEx = h("button", { class: "main", text: "Exercise" }), tabAs = h("button", { text: "Assessment" });
  var tabs = h("div", { class: "as-tabs" }, [tabEx, tabAs]);

  var sub = wrap.querySelector(".sub");
  if (sub) sub.after(tabs); else wrap.insertBefore(tabs, wrap.firstChild);
  cam.before(pick);
  cam.after(statusCard);
  startBtn.parentElement.after(resCard);

  function setStatus(text, cls, frac) {
    stText.textContent = text;
    stText.className = "as-st " + (cls || "");
    barFill.style.width = Math.round((frac || 0) * 100) + "%";
  }

  // Areas and tests
  var areas = [];
  TESTS.forEach(function (t) { if (areas.indexOf(t.area) < 0) areas.push(t.area); });
  areas.forEach(function (a) { areaSel.appendChild(h("option", { value: a, text: a })); });
  function fillTests() {
    testSel.textContent = "";
    TESTS.forEach(function (t) { if (t.area === areaSel.value) testSel.appendChild(h("option", { value: t.id, text: t.name })); });
    onTest();
  }
  function onTest() {
    A.test = TESTS.filter(function (t) { return t.id === testSel.value; })[0] || null;
    A.phase = "idle"; A.result = null;
    if (A.test) howP.textContent = A.test.how + (A.test.view === "front" ? " (Face the camera.)" : " (Turn side-on to the camera.)");
    setStatus("Choose a test, then tap Start assessment.", "", 0);
    cam.className = "cam";
    renderResults();
  }

  // ---------- Switching between Exercise and Assessment ----------
  function exEls() {
    return [$("category") && $("category").closest(".card"), $("angVal") && $("angVal").parentElement, $("feedback"),
      $("styleBtn"), $("methodBtn"), $("calBtn"), $("calClearBtn"), document.querySelector(".card.dash"),
      $("recBtn") && $("recBtn").closest(".card"), $("hist") && $("hist").closest(".card")];
  }
  function setMode(m) {
    var on = m === "as";
    A.active = on; window.PT_assess.active = on;
    exEls().forEach(function (e) { if (e) e.style.display = on ? "none" : ""; });
    pick.style.display = on ? "" : "none"; statusCard.style.display = on ? "" : "none"; resCard.style.display = on ? "" : "none";
    tabEx.className = on ? "" : "main"; tabAs.className = on ? "main" : "";
    if (on) fillTests(); else cam.className = "cam";
  }

  // ---------- Position check ----------
  function pickSide(fl) {
    if (sideSel2.value !== "auto") return parseInt(sideSel2.value, 10);
    function sc(s) { var t = 0; [7 + s, 11 + s, 23 + s, 25 + s, 27 + s].forEach(function (i) { t += (fl[i] && fl[i].visibility) || 0; }); return t; }
    return sc(1) >= sc(0) ? 1 : 0;
  }
  function setupCheck(T, C, fw) {
    var need = T.need(C.s), i;
    for (i = 0; i < need.length; i++) {
      var p = C.l[need[i]];
      if (!seen(p) || p.x < EDGE || p.x > 1 - EDGE || p.y < EDGE || p.y > 1 - EDGE) return { ok: false, text: "Step back so your whole body is in view" };
    }
    if (!fw || !fw[11] || !fw[12]) return { ok: false, text: "Step into the camera view" };
    var turn = Math.atan2(Math.abs(fw[11].z - fw[12].z), Math.abs(fw[11].x - fw[12].x)) * DEG;
    if (T.view === "front" && turn > 40) return { ok: false, text: "Face the camera" };
    if (T.view === "side" && turn < 50) return { ok: false, text: "Turn side-on to the camera" };
    return { ok: true, text: "" };
  }

  // ---------- Guides drawn on the video ----------
  function drawText(x, y, text, size, col) {
    ctx.save();
    ctx.translate(x, y);
    if (canvas.classList.contains("mirror")) ctx.scale(-1, 1);
    ctx.font = "700 " + size + "px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.lineWidth = size / 3; ctx.strokeStyle = "#0a1628"; ctx.strokeText(text, 0, 0);
    ctx.fillStyle = col; ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  function drawGuides(C, T) {
    var W = C.W, H = C.H, lw = Math.max(2, W / 300), size = Math.max(16, Math.round(W / 34)), g = T.guides || [];
    ctx.save();
    ctx.lineWidth = lw; ctx.lineCap = "round";
    function pairLine(i, j, val) {
      var a = P(C, i), b = P(C, j);
      if (!a || !b) return;
      ctx.strokeStyle = "#fbbf24"; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      if (val !== null && val !== undefined) drawText((a.x + b.x) / 2, Math.min(a.y, b.y) - size, Math.abs(val).toFixed(1) + "\u00B0", size, "#fbbf24");
    }
    if (g.indexOf("plumb") >= 0) {
      var x = null, a1 = P(C, 27), a2 = P(C, 28);
      if (T.view === "front" && a1 && a2) x = (a1.x + a2.x) / 2;
      else if (T.view === "side") { var a = P(C, 27 + C.s); if (a) x = a.x; }
      if (x !== null) { ctx.setLineDash([lw * 4, lw * 3]); ctx.strokeStyle = "rgba(45,212,191,0.85)"; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); ctx.setLineDash([]); }
    }
    if (g.indexOf("sh") >= 0) pairLine(11, 12, F.shoulderTilt(C));
    if (g.indexOf("hip") >= 0) pairLine(23, 24, F.hipTilt(C));
    if (g.indexOf("ear") >= 0) pairLine(7, 8, F.headTilt(C));
    if (g.indexOf("legs") >= 0) {
      [0, 1].forEach(function (leg) {
        var hp = P(C, 23 + leg), kn = P(C, 25 + leg), an = P(C, 27 + leg);
        if (!hp || !kn || !an) return;
        ctx.strokeStyle = "#2dd4bf"; ctx.beginPath(); ctx.moveTo(hp.x, hp.y); ctx.lineTo(kn.x, kn.y); ctx.lineTo(an.x, an.y); ctx.stroke();
        var v = valgus(C, leg);
        if (v !== null) drawText(kn.x, kn.y - size, Math.abs(v).toFixed(1) + "\u00B0", size, "#2dd4bf");
      });
    }
    if (g.indexOf("side") >= 0) {
      var pts = [7, 11, 23, 25, 27].map(function (i) { return P(C, i + (i === 7 ? C.s : C.s)); }).filter(function (p) { return p; });
      if (pts.length > 1) {
        ctx.strokeStyle = "#2dd4bf"; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
        pts.slice(1).forEach(function (p) { ctx.lineTo(p.x, p.y); });
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------- Running a test ----------
  function startAssessment() {
    if (!A.test) return;
    A.phase = "setup"; A.setupN = 0; A.result = null; A.last = performance.now();
    renderResults();
    if (!startBtn.disabled) { startBtn.click(); setStatus("Starting the camera...", "", 0); }
    else setStatus("Move into position...", "", 0);
  }
  function cancelAssessment() { A.phase = "idle"; A.result = null; cam.className = "cam"; setStatus("Choose a test, then tap Start assessment.", "", 0); renderResults(); }
  function startMeasure() {
    var T = A.test;
    A.phase = "measuring"; A.t0 = performance.now(); A.dur = T.kind === "static" ? 3 : T.secs;
    A.samples = {};
    A.slst = { baseT: [], baseL: [], everLifted: false, leg: "", bT: null, bL: null, hold: 0, maxT: 0, maxL: 0 };
  }
  function slstFrame(C, dt) {
    var al = P(C, 27), ar = P(C, 28), hl = P(C, 23), hr = P(C, 24), tilt = levelTilt(hl, hr), lat = F.trunkLat(C), S = A.slst;
    if (!al || !ar || !hl || !hr || tilt === null) return;
    var legLen = Math.max(al.y, ar.y) - (hl.y + hr.y) / 2;
    if (legLen < 20) return;
    var lifted = Math.abs(al.y - ar.y) > 0.12 * legLen;
    if (!lifted) {
      if (!S.everLifted) { S.baseT.push(tilt); if (lat !== null) S.baseL.push(lat); }
      return;
    }
    if (!S.everLifted) { S.everLifted = true; S.leg = al.y < ar.y ? "left" : "right"; S.bT = median(S.baseT); S.bL = median(S.baseL); }
    S.hold += dt;
    if (S.bT !== null) { var d = tilt - S.bT; if (Math.abs(d) > Math.abs(S.maxT)) S.maxT = d; }
    if (S.bL !== null && lat !== null) { var e = lat - S.bL; if (Math.abs(e) > Math.abs(S.maxL)) S.maxL = e; }
  }
  function metricRows(T) {
    var rows = [], need = T.kind === "static" ? 8 : 15;
    T.metrics.forEach(function (key) {
      var m = M[key], arr = A.samples[key] || [];
      if (arr.length < need) return;
      var v = T.kind === "static" ? median(arr) : (m.agg === "min" ? Math.min.apply(null, arr) : Math.max.apply(null, arr));
      if (m.post) v = m.post(v);
      rows.push(mkRow(key, m, v));
    });
    return rows;
  }
  function slstRows() {
    var S = A.slst, rows = [];
    if (!S.everLifted) return rows;
    rows.push(mkRow("hold", { label: "Time held on one leg", unit: " s", kind: "min", ok: 8, mild: 4, dec: 1 }, S.hold));
    if (S.bT !== null) rows.push(mkRow("pelvis", { label: "Pelvic level change when lifting", kind: "abs", ok: 4, mild: 8, dir: function (v) { return v < 0 ? "left hip dropped" : "right hip dropped"; } }, S.maxT));
    if (S.bL !== null) rows.push(mkRow("lean", { label: "Trunk lean change when lifting", kind: "abs", ok: 5, mild: 10, dir: lr("leaning to the left", "leaning to the right") }, S.maxL));
    return rows;
  }
  function finish() {
    var T = A.test, rows = T.kind === "slst" ? slstRows() : metricRows(T);
    A.phase = "done";
    if (!rows.length) {
      A.result = null;
      setStatus(T.kind === "slst" ? "I did not see a foot lifted. Try again." : "I could not see you clearly enough. Check your position and try again.", "bad", 0);
      cam.className = "cam bad"; renderResults(); return;
    }
    var okN = rows.filter(function (r) { return r.status === "ok"; }).length;
    var name = T.name + (T.kind === "slst" ? " (" + A.slst.leg + " foot lifted)" : "");
    A.result = {
      rows: rows, okN: okN, saved: false,
      record: { area: T.area, test: name, view: T.view, side: T.view === "side" ? (A.side === 1 ? "right" : "left") : "", date: new Date().toISOString(),
        results: rows.map(function (r) { return { key: r.key, label: r.label, value: r.value, unit: r.unit, status: r.status }; }) }
    };
    setStatus("Done: " + okN + " of " + rows.length + " measures in the normal range.", okN === rows.length ? "ok" : "warn", 1);
    cam.className = "cam " + (okN === rows.length ? "ok" : "warn");
    renderResults();
  }

  // Called by the main app for every camera frame while Assessment is open
  function frame(fl, fw) {
    var now = performance.now(), T = A.test;
    var dt = A.lastT ? Math.min(0.2, (now - A.lastT) / 1000) : 0;
    A.lastT = now; A.last = now;
    if (!T) return;
    if (A.phase !== "measuring") A.side = pickSide(fl);
    var C = { l: fl, W: canvas.width, H: canvas.height, s: A.side };
    drawGuides(C, T);
    if (A.phase === "idle" || A.phase === "done") return;

    if (A.phase === "setup") {
      var chk = setupCheck(T, C, fw);
      if (!chk.ok) { A.setupN = 0; setStatus(chk.text, "warn", 0); cam.className = "cam warn"; return; }
      A.setupN++;
      setStatus("Position good. Hold still...", "ok", A.setupN / 15); cam.className = "cam ok";
      if (A.setupN >= 15) { A.phase = "countdown"; A.t0 = now; }
      return;
    }
    if (A.phase === "countdown") {
      var chk2 = setupCheck(T, C, fw);
      if (!chk2.ok) { A.phase = "setup"; A.setupN = 0; return; }
      var left = 3 - (now - A.t0) / 1000;
      if (left <= 0) startMeasure(); else setStatus("Get ready... " + Math.ceil(left), "ok", 0);
      return;
    }
    var el = (now - A.t0) / 1000;
    setStatus((T.kind === "static" ? "Hold still" : T.cue) + " (" + Math.max(0, Math.ceil(A.dur - el)) + " s)", "ok", Math.min(1, el / A.dur));
    if (T.kind === "slst") slstFrame(C, dt);
    else T.metrics.forEach(function (key) {
      var m = M[key], v = F[m.f || key](C);
      if (v !== null && isFinite(v)) (A.samples[key] = A.samples[key] || []).push(v);
    });
    if (el >= A.dur) finish();
  }

  // ---------- Results ----------
  function loadSaved() { try { var l = JSON.parse(localStorage.getItem(STORE) || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function saveResult() {
    var R = A.result;
    if (!R || R.saved) return;
    var list = loadSaved();
    list.push(R.record);
    try { localStorage.setItem(STORE, JSON.stringify(list.slice(-50))); } catch (e) {}
    R.saved = true;
    window.dispatchEvent(new CustomEvent("physiotrack:assessment", { detail: R.record }));
    setStatus("Assessment saved.", "ok", 1);
    renderResults();
  }
  function renderResults() {
    resCard.textContent = "";
    var R = A.result;
    resCard.appendChild(h("h2", { text: R ? "Result: " + R.record.test : "Result" }));
    if (R) {
      resCard.appendChild(h("p", { class: "small", text: R.okN + " of " + R.rows.length + " measures are in the normal range." }));
      R.rows.forEach(function (r) {
        var chip = h("span", { class: "as-chip " + r.status, text: r.status === "ok" ? "OK" : r.status === "mild" ? "Mild" : "Review" });
        resCard.appendChild(h("div", { class: "as-row" }, [
          h("div", {}, [h("b", { text: r.label }), h("div", { class: "small", text: r.range })]),
          h("div", { class: "as-val" }, [h("div", { text: r.text }), chip])
        ]));
      });
      var save = h("button", { class: "main", text: R.saved ? "Saved" : "Save assessment" });
      if (R.saved) save.disabled = true;
      save.addEventListener("click", saveResult);
      var again = h("button", { text: "Run again" });
      again.addEventListener("click", startAssessment);
      resCard.appendChild(h("div", { class: "btns section" }, [save, again]));
    } else {
      resCard.appendChild(h("p", { class: "small", text: "Results appear here after the assessment." }));
    }
    resCard.appendChild(h("p", { class: "small", text: "This is a camera-based screening, not a diagnosis. One camera cannot measure spinal curves or front-to-back pelvic tilt, and results can be off by several degrees. Please confirm anything important with your physiotherapist." }));
    var saved = loadSaved().slice(-5).reverse();
    if (saved.length) {
      resCard.appendChild(h("h2", { class: "section", text: "Recently saved" }));
      var ul = h("ul", { class: "hist" });
      saved.forEach(function (r) {
        var ok = r.results.filter(function (x) { return x.status === "ok"; }).length;
        ul.appendChild(h("li", { text: r.test + " - " + ok + " of " + r.results.length + " in range - " + new Date(r.date).toLocaleDateString() }));
      });
      resCard.appendChild(ul);
    }
  }

  // ---------- Safety nets ----------
  setInterval(function () {
    if (!A.active || A.phase === "idle" || A.phase === "done") return;
    var quiet = performance.now() - A.last;
    if (!startBtn.disabled) {
      if (quiet > 20000) { A.phase = "idle"; setStatus("The camera is off. Tap Start Camera, then Start assessment.", "bad", 0); }
      return;
    }
    if (quiet > 900) {
      setStatus("Step into the camera view", "bad", 0); cam.className = "cam bad";
      if (A.phase !== "measuring") { A.phase = "setup"; A.setupN = 0; }
    }
  }, 500);

  window.PT_assess = { active: false, frame: frame };
  tabEx.addEventListener("click", function () { setMode("ex"); });
  tabAs.addEventListener("click", function () { setMode("as"); });
  areaSel.addEventListener("change", fillTests);
  testSel.addEventListener("change", onTest);
  sideSel2.addEventListener("change", onTest);
  goBtn.addEventListener("click", startAssessment);
  stopA.addEventListener("click", cancelAssessment);
  setMode("ex");
})();
