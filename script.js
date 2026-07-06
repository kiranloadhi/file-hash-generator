/* ==========================================================================
   HashGuard — File Hash Generator & Integrity Checker
   script.js
   Pure Vanilla JavaScript. Uses the browser's native Web Crypto API
   (crypto.subtle.digest) to compute REAL SHA-256 / SHA-384 / SHA-512 hashes.
   No external libraries. No network requests. Works fully offline.
   ========================================================================== */

/* --------------------------------------------------------------------
   1. GLOBAL STATE
   -------------------------------------------------------------------- */
const state = {
  currentFile: null,      // The File object currently selected
  currentHash: "",        // The most recently generated hash string
  currentAlgorithm: "SHA-256",
  currentFileSize: 0,
  currentProcessingTime: 0
};

const HISTORY_KEY = "hashguard_history"; // localStorage key
const MAX_HISTORY = 5;

/* --------------------------------------------------------------------
   2. DOM REFERENCES
   -------------------------------------------------------------------- */
const loadingScreen = document.getElementById("loadingScreen");
const toastContainer = document.getElementById("toastContainer");
const alertArea = document.getElementById("alertArea");

const navLinks = document.querySelectorAll(".nav-link");
const pages = document.querySelectorAll(".page");
const startBtn = document.getElementById("startBtn");

const dropZone = document.getElementById("dropZone");
const browseBtn = document.getElementById("browseBtn");
const fileInput = document.getElementById("fileInput");
const fileInfo = document.getElementById("fileInfo");
const fileNameEl = document.getElementById("fileName");
const fileSizeEl = document.getElementById("fileSize");
const fileTypeEl = document.getElementById("fileType");
const fileModifiedEl = document.getElementById("fileModified");

const generateBtn = document.getElementById("generateBtn");
const resetBtn = document.getElementById("resetBtn");
const loadingHash = document.getElementById("loadingHash");

const hashOutput = document.getElementById("hashOutput");
const copyBtn = document.getElementById("copyBtn");
const downloadBtn = document.getElementById("downloadBtn");

const infoAlgo = document.getElementById("infoAlgo");
const infoLength = document.getElementById("infoLength");
const infoSize = document.getElementById("infoSize");
const infoTime = document.getElementById("infoTime");
const infoStatus = document.getElementById("infoStatus");

const compareGenerated = document.getElementById("compareGenerated");
const compareInput = document.getElementById("compareInput");
const compareBtn = document.getElementById("compareBtn");
const clearCompareBtn = document.getElementById("clearCompareBtn");
const compareResult = document.getElementById("compareResult");

const tipsList = document.getElementById("tipsList");

const historyList = document.getElementById("historyList");
const historyEmpty = document.getElementById("historyEmpty");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

/* --------------------------------------------------------------------
   3. PAGE NAVIGATION
   -------------------------------------------------------------------- */
function navigateTo(pageId) {
  pages.forEach((p) => p.classList.remove("page-active"));
  const target = document.getElementById(pageId);
  if (target) target.classList.add("page-active");

  navLinks.forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === pageId);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
}

navLinks.forEach((link) => {
  link.addEventListener("click", () => navigateTo(link.dataset.nav));
});

startBtn.addEventListener("click", () => navigateTo("app"));

/* --------------------------------------------------------------------
   4. LOADING SCREEN (initial page boot)
   -------------------------------------------------------------------- */
window.addEventListener("load", () => {
  setTimeout(() => {
    loadingScreen.classList.add("fade-out");
    setTimeout(() => loadingScreen.remove(), 500);
  }, 900);
});

/* --------------------------------------------------------------------
   5. TOAST NOTIFICATIONS
   -------------------------------------------------------------------- */
function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 2800);
}

/* --------------------------------------------------------------------
   6. ALERT CARDS (instead of browser alert())
   -------------------------------------------------------------------- */
function showAlert(message, type = "error") {
  alertArea.innerHTML = "";
  const alertBox = document.createElement("div");
  alertBox.className = `alert alert-${type}`;
  const icons = { error: "⛔", warning: "⚠️", success: "✅" };
  alertBox.textContent = `${icons[type] || ""} ${message}`;
  alertArea.appendChild(alertBox);
  setTimeout(() => alertBox.remove(), 4000);
}

/* --------------------------------------------------------------------
   7. FILE SIZE FORMATTER
   -------------------------------------------------------------------- */
function formatFileSize(bytes) {
  if (bytes === 0) return "0 Bytes";
  const units = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
}

/* --------------------------------------------------------------------
   8. FILE HANDLING (Drag & Drop + Browse)
   -------------------------------------------------------------------- */
browseBtn.addEventListener("click", () => fileInput.click());

dropZone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    fileInput.click();
  }
});

fileInput.addEventListener("change", (e) => {
  if (e.target.files.length > 0) handleFileSelect(e.target.files[0]);
});

["dragenter", "dragover"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropZone.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropZone.classList.remove("dragover");
  });
});

dropZone.addEventListener("drop", (e) => {
  const dt = e.dataTransfer;
  if (dt.files.length > 0) handleFileSelect(dt.files[0]);
});

function handleFileSelect(file) {
  if (!file) {
    showAlert("No file selected.", "error");
    return;
  }

  state.currentFile = file;
  state.currentFileSize = file.size;

  fileNameEl.textContent = file.name;
  fileSizeEl.textContent = formatFileSize(file.size);
  fileTypeEl.textContent = file.type || "Unknown";
  fileModifiedEl.textContent = file.lastModified
    ? new Date(file.lastModified).toLocaleString()
    : "Unknown";

  fileInfo.classList.remove("hidden");
  showToast("📂 File loaded successfully!");
}

/* --------------------------------------------------------------------
   9. ALGORITHM SELECTION
   -------------------------------------------------------------------- */
document.querySelectorAll('input[name="algorithm"]').forEach((radio) => {
  radio.addEventListener("change", (e) => {
    state.currentAlgorithm = e.target.value;
  });
});

/* --------------------------------------------------------------------
   10. REAL HASH GENERATION — Web Crypto API
   -------------------------------------------------------------------- */
async function generateFileHash(file, algorithm) {
  const arrayBuffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest(algorithm, arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  return hashHex;
}

generateBtn.addEventListener("click", async () => {
  if (!state.currentFile) {
    showAlert("No file selected. Please upload a file first.", "error");
    return;
  }

  const algorithm = document.querySelector('input[name="algorithm"]:checked').value;
  state.currentAlgorithm = algorithm;

  loadingHash.classList.remove("hidden");
  generateBtn.disabled = true;

  const startTime = performance.now();

  try {
    // Small delay so the loading animation is visible even for tiny files
    await new Promise((resolve) => setTimeout(resolve, 300));

    const hashHex = await generateFileHash(state.currentFile, algorithm);
    const endTime = performance.now();
    const processingTime = (endTime - startTime).toFixed(2);

    state.currentHash = hashHex;
    state.currentProcessingTime = processingTime;

    hashOutput.value = hashHex;
    compareGenerated.value = hashHex;

    infoAlgo.textContent = algorithm;
    infoLength.textContent = `${hashHex.length * 4} bits (${hashHex.length} hex chars)`;
    infoSize.textContent = formatFileSize(state.currentFileSize);
    infoTime.textContent = `${processingTime} ms`;
    infoStatus.textContent = "Hash Generated";

    copyBtn.disabled = false;
    downloadBtn.disabled = false;

    saveToHistory(state.currentFile.name, algorithm, hashHex);
    showAlert("Hash generated successfully!", "success");
    showToast("✅ Hash Generated Successfully!");
  } catch (err) {
    console.error(err);
    showAlert("Hash generation failed. Please try again.", "error");
  } finally {
    loadingHash.classList.add("hidden");
    generateBtn.disabled = false;
  }
});

/* --------------------------------------------------------------------
   11. COPY TO CLIPBOARD
   -------------------------------------------------------------------- */
copyBtn.addEventListener("click", async () => {
  if (!hashOutput.value) return;
  try {
    await navigator.clipboard.writeText(hashOutput.value);
    showToast("✅ Hash Copied Successfully!");
  } catch (err) {
    // Fallback for older browsers
    hashOutput.select();
    document.execCommand("copy");
    showToast("✅ Hash Copied Successfully!");
  }
});

/* --------------------------------------------------------------------
   12. DOWNLOAD HASH AS .txt
   -------------------------------------------------------------------- */
downloadBtn.addEventListener("click", () => {
  if (!hashOutput.value || !state.currentFile) return;

  const now = new Date();
  const content =
    `File Name: ${state.currentFile.name}\n` +
    `Algorithm: ${state.currentAlgorithm}\n` +
    `Generated Hash: ${hashOutput.value}\n` +
    `Date: ${now.toLocaleDateString()}\n` +
    `Time: ${now.toLocaleTimeString()}\n`;

  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${state.currentFile.name}_hash.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast("⬇️ Hash file downloaded!");
});

/* --------------------------------------------------------------------
   13. INTEGRITY COMPARISON
   -------------------------------------------------------------------- */
compareBtn.addEventListener("click", () => {
  const generated = compareGenerated.value.trim().toLowerCase();
  const compareValue = compareInput.value.trim().toLowerCase();

  if (!generated) {
    showAlert("Please generate a hash first before comparing.", "error");
    return;
  }
  if (!compareValue) {
    showAlert("Comparison field is empty.", "warning");
    return;
  }

  compareResult.classList.remove("hidden", "match", "mismatch");

  if (generated === compareValue) {
    compareResult.classList.add("match");
    compareResult.innerHTML =
      "✅ <strong>Hashes Match</strong><br>File Integrity Verified — this file has not been modified.";
    infoStatus.textContent = "✅ Verified — Integrity Intact";
  } else {
    compareResult.classList.add("mismatch");
    compareResult.innerHTML =
      "❌ <strong>Hashes Do Not Match</strong><br>Warning: the file may have been modified or corrupted.";
    infoStatus.textContent = "❌ Failed — Possible Tampering";
  }
});

clearCompareBtn.addEventListener("click", () => {
  compareInput.value = "";
  compareResult.classList.add("hidden");
  compareResult.classList.remove("match", "mismatch");
});

/* --------------------------------------------------------------------
   14. RESET FUNCTIONALITY (does NOT clear history)
   -------------------------------------------------------------------- */
resetBtn.addEventListener("click", () => {
  state.currentFile = null;
  state.currentHash = "";
  state.currentFileSize = 0;

  fileInput.value = "";
  fileInfo.classList.add("hidden");

  document.querySelector('input[name="algorithm"][value="SHA-256"]').checked = true;
  state.currentAlgorithm = "SHA-256";

  hashOutput.value = "";
  compareGenerated.value = "";
  compareInput.value = "";
  compareResult.classList.add("hidden");
  compareResult.classList.remove("match", "mismatch");

  infoAlgo.textContent = "—";
  infoLength.textContent = "—";
  infoSize.textContent = "—";
  infoTime.textContent = "—";
  infoStatus.textContent = "Not Verified";

  copyBtn.disabled = true;
  downloadBtn.disabled = true;

  alertArea.innerHTML = "";
  showToast("♻️ Reset complete!");
});

/* --------------------------------------------------------------------
   15. RECENT HISTORY (localStorage)
   -------------------------------------------------------------------- */
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

function saveToHistory(fileName, algorithm, hash) {
  const history = getHistory();
  const now = new Date();

  const entry = {
    id: Date.now(),
    fileName,
    algorithm,
    hash,
    date: now.toLocaleDateString(),
    time: now.toLocaleTimeString()
  };

  history.unshift(entry);
  if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;

  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  const history = getHistory();
  historyList.innerHTML = "";

  if (history.length === 0) {
    historyList.appendChild(historyEmpty);
    return;
  }

  history.forEach((entry) => {
    const card = document.createElement("div");
    card.className = "history-card";
    card.innerHTML = `
      <div class="h-meta">
        <span>📄 ${escapeHtml(entry.fileName)}</span>
        <span>⚙️ ${entry.algorithm}</span>
        <span>📅 ${entry.date} ${entry.time}</span>
      </div>
      <div class="h-hash">${entry.hash}</div>
      <div class="history-actions">
        <button type="button" class="hist-copy" data-hash="${entry.hash}">📋 Copy</button>
        <button type="button" class="hist-delete" data-id="${entry.id}">🗑️ Delete</button>
      </div>
    `;
    historyList.appendChild(card);
  });

  // Attach listeners for copy/delete buttons
  historyList.querySelectorAll(".hist-copy").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await navigator.clipboard.writeText(btn.dataset.hash);
      showToast("✅ Hash Copied Successfully!");
    });
  });

  historyList.querySelectorAll(".hist-delete").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteHistoryItem(Number(btn.dataset.id));
    });
  });
}

function deleteHistoryItem(id) {
  const history = getHistory().filter((entry) => entry.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
  showToast("🗑️ History item deleted.");
}

clearHistoryBtn.addEventListener("click", () => {
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
  showToast("🗑️ History cleared.");
});

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

/* --------------------------------------------------------------------
   16. DYNAMIC SECURITY TIPS (random subset on each load)
   -------------------------------------------------------------------- */
const SECURITY_TIPS = [
  "Verify downloaded software using its published hash before running it.",
  "Compare hashes before installing software from third-party sources.",
  "Never download software or files from unknown or untrusted websites.",
  "Use SHA-256 or SHA-512 whenever possible — avoid MD5 and SHA-1 for security.",
  "Check file integrity before sharing sensitive documents with others.",
  "Keep your operating system and antivirus software up to date.",
  "Be cautious of email attachments, even from senders you recognize.",
  "Use strong, unique passwords and enable multi-factor authentication."
];

function renderRandomTips(count = 5) {
  const shuffled = [...SECURITY_TIPS].sort(() => Math.random() - 0.5);
  const chosen = shuffled.slice(0, count);
  tipsList.innerHTML = chosen.map((tip) => `<li>${tip}</li>`).join("");
}

/* --------------------------------------------------------------------
   17. INITIALIZATION
   -------------------------------------------------------------------- */
function init() {
  renderHistory();
  renderRandomTips();
  navigateTo("landing");

  // Feature-detect Web Crypto API
  if (!window.crypto || !window.crypto.subtle) {
    showAlert(
      "Your browser does not support the Web Crypto API required for hashing.",
      "error"
    );
    generateBtn.disabled = true;
  }
}

document.addEventListener("DOMContentLoaded", init);