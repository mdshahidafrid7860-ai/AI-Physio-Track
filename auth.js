const video = document.getElementById("camera");
const statusText = document.getElementById("status");

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const switchBtn = document.getElementById("switchBtn");

let cameraStream = null;
let facingMode = "user";

// START CAMERA
async function startCamera() {
  try {
    if (!navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia) {
      throw new Error(
        "Camera API unavailable. Open this project using HTTPS."
      );
    }

    statusText.textContent = "Requesting camera permission...";

    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
    }

    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: facingMode,
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });

    video.srcObject = cameraStream;
    await video.play();

    statusText.textContent = "Camera is working!";
  } catch (error) {
    console.error(error);

    statusText.textContent =
      "Camera error: " + error.message;
  }
}

// STOP CAMERA
function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  video.srcObject = null;
  statusText.textContent = "Camera stopped.";
}

// SWITCH CAMERA
async function switchCamera() {
  facingMode = facingMode === "user" ? "environment" : "user";

  if (cameraStream) {
    await startCamera();
  }
}

// BUTTON EVENTS
startBtn.addEventListener("click", startCamera);
stopBtn.addEventListener("click", stopCamera);
switchBtn.addEventListener("click", switchCamera);
