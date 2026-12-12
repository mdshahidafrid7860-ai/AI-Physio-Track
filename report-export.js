// report-export.js - Printable / Save-as-PDF Clinical Progress Summary in History Tab
(function () {
  var HISTORY_KEY = "physiotrack:sessions";

  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "main full";
  btn.style.marginTop = "12px";
  btn.textContent = "📄 Export Clinical Progress Report (PDF)";

  function mountButton() {
    var histCard = document.getElementById("hist") ? document.getElementById("hist").closest(".card") : null;
    if (histCard && !histCard.contains(btn)) {
      histCard.appendChild(btn);
    }
  }

  mountButton();
  setTimeout(mountButton, 400);

  btn.addEventListener("click", function () {
    var sessions = [];
    try { sessions = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch (e) {}

    if (!sessions.length) {
      alert("No sessions recorded yet to generate a report.");
      return;
    }

    var uniqueDays = new Set(sessions.map(function (s) { return s.date; }).filter(Boolean));
    var rowsHtml = sessions.slice(0, 50).map(function (s) {
      var painTxt = s.painScore !== undefined ? (s.painScore + "/10 (" + (s.effort || "-") + ")") : "—";
      return (
        "<tr>" +
          "<td>" + (s.date || "") + " " + (s.time || "") + "</td>" +
          "<td><strong>" + (s.exercise || "") + "</strong></td>" +
          "<td>" + (s.side || "Right") + "</td>" +
          "<td>" + (s.reps || 0) + "</td>" +
          "<td>" + (s.maxAngle || "—") + "</td>" +
          "<td>" + (s.quality || 100) + "%</td>" +
          "<td>" + painTxt + "</td>" +
        "</tr>"
      );
    }).join("");

    var reportWin = window.open("", "_blank");
    if (!reportWin) {
      alert("Please allow pop-ups to open the printable PDF report.");
      return;
    }

    reportWin.document.write(
      "<!doctype html><html><head><title>AI PhysioTrack Clinical Report</title>" +
      "<style>" +
        "body{font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:24px;max-width:860px;margin:auto}" +
        "h1{color:#0d9488;margin:0 0 4px;font-size:22px}" +
        ".meta{color:#475569;font-size:13px;margin-bottom:18px}" +
        ".kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:20px}" +
        ".kpi{border:1px solid #cbd5e1;border-radius:10px;padding:12px}" +
        ".kpi b{display:block;font-size:20px;color:#0f172a}" +
        "table{width:100%;border-collapse:collapse;font-size:12px}" +
        "th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}" +
        "th{background:#f1f5f9}" +
        "@media print{button{display:none}}" +
      "</style></head><body>" +
      "<div style='display:flex;justify-content:space-between;align-items:center'>" +
        "<div><h1>AI PhysioTrack — Rehabilitation Progress Report</h1>" +
        "<div class='meta'>Generated on " + new Date().toLocaleDateString() + "</div></div>" +
        "<button onclick='window.print()' style='padding:10px 16px;background:#0d9488;color:#fff;border:0;border-radius:8px;font-weight:700;cursor:pointer'>Save as PDF / Print</button>" +
      "</div>" +
      "<div class='kpis'>" +
        "<div class='kpi'><span>Total Sessions Logged</span><b>" + sessions.length + "</b></div>" +
        "<div class='kpi'><span>Active Rehab Days</span><b>" + uniqueDays.size + "</b></div>" +
        "<div class='kpi'><span>Latest Exercise</span><b>" + (sessions[0].exercise || "—") + "</b></div>" +
      "</div>" +
      "<table><thead><tr><th>Date &amp; Time</th><th>Exercise / Stretch</th><th>Side</th><th>Reps/Sets</th><th>Peak ROM / Hold</th><th>Form</th><th>Pain &amp; Effort</th></tr></thead>" +
      "<tbody>" + rowsHtml + "</tbody></table>" +
      "</body></html>"
    );
    reportWin.document.close();
  });
})();
