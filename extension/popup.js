5 const BACKEND_URL = "https://YOUR_RENDER_URL.onrender.com/analyze"; // Replace this after deploying to Render!

async function analyzeURL(url) {
  const response = await fetch(BACKEND_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ url })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `API error ${response.status}`);
  }

  return await response.json();
}

function renderVerdict(result, card) {
  const { verdict, risk_score, summary, signals } = result;
  card.className = `verdict-card ${verdict}`;

  const icon = document.getElementById("verdictIcon");
  const label = document.getElementById("verdictLabel");
  const score = document.getElementById("verdictScore");
  const summaryEl = document.getElementById("verdictSummary");
  const signalsList = document.getElementById("signalsList");

  icon.className = `verdict-icon ${verdict}`;
  label.className = `verdict-label ${verdict}`;

  const icons = { safe: "✓", danger: "✕", warning: "!" };
  icon.textContent = icons[verdict] || "?";

  const labels = { safe: "SAFE", danger: "PHISHING DETECTED", warning: "SUSPICIOUS" };
  label.textContent = labels[verdict] || verdict.toUpperCase();

  score.textContent = `Risk: ${risk_score}/100`;
  summaryEl.textContent = summary;

  signalsList.innerHTML = "";
  (signals || []).forEach(sig => {
    const div = document.createElement("div");
    div.className = "signal";
    div.innerHTML = `<div class="signal-dot ${sig.type}"></div><span>${sig.text}</span>`;
    signalsList.appendChild(div);
  });
}

function saveToHistory(url, verdict) {
  chrome.storage.local.get({ history: [] }, data => {
    const history = data.history;
    history.unshift({ url, verdict, ts: Date.now() });
    if (history.length > 10) history.pop();
    chrome.storage.local.set({ history });
    renderHistory(history.slice(0, 5));
  });
}

function renderHistory(items) {
  const list = document.getElementById("historyList");
  if (!items || items.length === 0) {
    list.innerHTML = `<div style="font-size:11px;color:var(--muted);padding:4px 0">No recent scans</div>`;
    return;
  }
  list.innerHTML = items.map(item => {
    const short = item.url.replace(/^https?:\/\//, "").substring(0, 40);
    return `<div class="history-item">
      <div class="history-dot" style="background:${item.verdict === 'safe' ? 'var(--accent)' : item.verdict === 'danger' ? 'var(--danger)' : 'var(--warn)'}"></div>
      <div class="history-url" title="${item.url}">${short}</div>
      <div class="history-badge ${item.verdict}">${item.verdict.toUpperCase()}</div>
    </div>`;
  }).join("");
}

async function runAnalysis(url) {

  const resultSection = document.getElementById("resultSection");
  const card = document.getElementById("verdictCard");
  const loadingBar = document.getElementById("loadingBar");
  const loadingBarInner = document.getElementById("loadingBarInner");

  resultSection.style.display = "block";
  card.className = "verdict-card loading";
  document.getElementById("verdictIcon").className = "verdict-icon";
  document.getElementById("verdictIcon").textContent = "…";
  document.getElementById("verdictLabel").className = "verdict-label";
  document.getElementById("verdictLabel").textContent = "Analyzing...";
  document.getElementById("verdictScore").textContent = "";
  document.getElementById("verdictSummary").textContent = "Sending URL to Claude AI for analysis...";
  document.getElementById("signalsList").innerHTML = "";

  loadingBar.style.display = "block";
  loadingBarInner.style.width = "30%";
  setTimeout(() => { loadingBarInner.style.width = "70%"; }, 400);

  try {
    const result = await analyzeURL(url);
    loadingBarInner.style.width = "100%";
    setTimeout(() => { loadingBar.style.display = "none"; }, 300);
    renderVerdict(result, card);
    saveToHistory(url, result.verdict);
  } catch (err) {
    loadingBar.style.display = "none";
    card.className = "verdict-card warning";
    document.getElementById("verdictIcon").className = "verdict-icon warning";
    document.getElementById("verdictIcon").textContent = "!";
    document.getElementById("verdictLabel").className = "verdict-label warning";
    document.getElementById("verdictLabel").textContent = "ERROR";
    document.getElementById("verdictSummary").textContent = `Analysis failed: ${err.message}`;
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  const { history } = await chrome.storage.local.get(["history"]);

  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    const url = tabs[0]?.url || "";
    document.getElementById("currentUrl").textContent = url || "No URL";

    document.getElementById("analyzeBtn").addEventListener("click", () => {
      if (url) runAnalysis(url);
    });
  });

  renderHistory((history || []).slice(0, 5));

  document.getElementById("scanBtn").addEventListener("click", () => {
    const url = document.getElementById("manualUrl").value.trim();
    if (url) runAnalysis(url.startsWith("http") ? url : "https://" + url);
  });

  document.getElementById("manualUrl").addEventListener("keydown", e => {
    if (e.key === "Enter") document.getElementById("scanBtn").click();
  });

  document.getElementById("settingsBtn")?.addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });

  document.getElementById("openSettingsBtn")?.addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });
});
