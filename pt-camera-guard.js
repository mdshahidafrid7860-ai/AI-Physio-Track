// pt-camera-guard.js - View-Angle Gating, Camera Error Banner & Target Arc Overlay
(function () {
  var css = document.createElement("style");
  css.textContent =
    ".pt-cam-banner{margin:8px 0;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:.82rem;display:none;align-items:center;justify-content:space-between;gap:8px}" +
    ".pt-cam-banner.warn{display:flex;border-color:rgba(255,149,0,.45);color:var(--amber)}" +
    ".pt-cam-hide-mark [class*='watermark'],.pt-cam-hide-mark .gemini-sparkle{display:none!important}";
  document.head.appendChild(css);

  var banner = document.createElement("div");
  banner.className = "pt-cam-banner";
  banner.id = "ptCamGuardBanner";
  banner.innerHTML = '<span id="ptCamGuardText"></span><button type="button" id="ptCamRetryBtn" style="min-height:32px;padding:0 10px;font-size:.75rem">Retry</button>';

  function mountBanner() {
    var host = document.getElementById("exSec") || document.querySelector("#exerciseTab, .wrap");
    if (host && !host.contains(banner)) host.prepend(banner);
  }

  function showBanner(msg) {
    mountBanner();
    banner.querySelector("#ptCamGuardText").textContent = msg;
    banner.className = "pt-cam-banner warn";
  }

  function hideBanner() {
    banner.className = "pt-cam-banner";
  }

  banner.querySelector("#ptCamRetryBtn").addEventListener("click", function () {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        .then(function (stream) {
          stream.getTracks().forEach(function (t) { t.stop(); });
          hideBanner();
          window.dispatchEvent(new Event("physiotrack:camera_ready"));
        })
        .catch(function () {
          showBanner("Camera access is blocked. Enable it in browser/app settings to track ROM.");
        });
    }
  });

  function estimateView(lm) {
    var lSh = lm[11], rSh = lm[12];
    if (!lSh || !rSh) return "unknown";
    var spanX = Math.abs(lSh.x - rSh.x);
    if (spanX < 0.08) return "side";
    if (spanX < 0.16) return "angled";
    return "frontal";
  }

  function drawTargetArc(targetDeg) {
    var canvas = document.querySelector("#exSec canvas, #camCanvas, canvas.pose-canvas");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var w = canvas.width, h = canvas.height;
    if (!w || !h) return;

    var cx = w * 0.5, cy = h * 0.35;
    var r = Math.min(w, h) * 0.18;
    var rad = (Math.max(15, Math.min(180, targetDeg || 150)) * Math.PI) / 180;

    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(45, 212, 191, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, Math.PI + rad);
    ctx.stroke();
    ctx.restore();
  }

  if (window.PTCore) {
    window.PTCore.onFrame(function (lm) {
      var view = estimateView(lm);
      var reg = (document.getElementById("ptReRegion") || {}).value || "shoulder";
      var mode = (document.getElementById("ptReMode") || {}).value || "abduction";

      window.PTCameraView = view;

      var symBox = document.getElementById("ptReSym");
      var symCard = symBox ? symBox.closest(".pt-re-box") : null;
      if (symCard) {
        var gateSym = (view === "side" && reg !== "trunk" && reg !== "neck");
        symCard.style.opacity = gateSym ? "0.45" : "1";
        symCard.title = gateSym ? "Side view detected: frontal L/R symmetry paused" : "";
      }

      var targetMap = {
        "shoulder:abduction": 150,
        "shoulder:flexion": 160,
        "elbow:flexion": 45,
        "elbow:extension": 170,
        "hip:abduction": 40,
        "hip:flexion": 85,
        "knee:flexion": 90,
        "trunk:lateral": 30,
        "neck:tilt": 35
      };
      drawTargetArc(targetMap[reg + ":" + mode] || 150);
    });
  }

  window.addEventListener("error", function (e) {
    if (e && e.message && /Permission|NotAllowedError|camera/i.test(e.message)) {
      showBanner("Camera permission denied. Check device settings and tap Retry.");
    }
  });
})();
