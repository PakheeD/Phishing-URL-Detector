const SYSTEM_PROMPT = `You are a cybersecurity expert specializing in phishing detection. Analyze URLs for phishing indicators and respond ONLY with valid JSON (no markdown, no explanation outside JSON).

Return this exact JSON structure:
{
  "verdict": "safe" | "danger" | "warning",
  "risk_score": 0-100,
  "summary": "One or two sentence summary of why this URL is or isn't suspicious.",
  "signals": [
    { "type": "red" | "green" | "amber", "text": "Signal description" }
  ]
}

Analyze for:
- Domain spoofing (paypa1.com, misspelled brands)
- Suspicious TLDs combined with brand names
- Excessive subdomains or hyphens
- URL shorteners hiding destination
- IP addresses in URL
- Homograph attacks (using similar-looking characters)
- Unusual port numbers
- Suspicious paths (/login, /verify, /update-account, /confirm)
- Mismatched SSL certificate indicators
- Known phishing patterns

verdict meanings:
- "safe": Low risk, appears legitimate
- "warning": Moderate risk, some suspicious elements
- "danger": High risk, likely phishing

Provide 3-5 signals. Be concise and specific.`;

async function analyzeURL(url, apiKey) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 600,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: `Analyze this URL for phishing: ${url}` }]
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `API error ${response.status}`);
  }

  const data = await response.json();
  const text = data.content?.[0]?.text || "";
  const clean = text.replace(/```json|```/g, "").trim();
  return JSON.parse(clean);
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
  const { apiKey } = await chrome.storage.local.get("apiKey");
  if (!apiKey) return;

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
    const result = await analyzeURL(url, apiKey);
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
  const { apiKey, history } = await chrome.storage.local.get(["apiKey", "history"]);

  if (!apiKey) {
    document.getElementById("noKeySection").classList.remove("hidden");
    document.getElementById("mainContent").style.display = "none";
  }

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
