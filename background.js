chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "phishguard-check",
    title: "Check link for phishing (PhishGuard)",
    contexts: ["link"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "phishguard-check") {
    const url = info.linkUrl;
    chrome.storage.local.set({ pendingContextUrl: url }, () => {
      chrome.action.openPopup();
    });
  }
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const { autoAnalyze, apiKey } = await chrome.storage.local.get(["autoAnalyze", "apiKey"]);
  if (!autoAnalyze || !apiKey) return;

  chrome.tabs.get(activeInfo.tabId, async (tab) => {
    const url = tab.url;
    if (!url || url.startsWith("chrome://") || url.startsWith("chrome-extension://")) return;
    await analyzeAndBadge(url, activeInfo.tabId, apiKey);
  });
});

async function analyzeAndBadge(url, tabId, apiKey) {
  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 100,
        system: "Respond only with a JSON object: {\"verdict\": \"safe\"|\"warning\"|\"danger\"}. Analyze if the given URL is a phishing attempt.",
        messages: [{ role: "user", content: `URL: ${url}` }]
      })
    });

    if (!response.ok) return;

    const data = await response.json();
    const text = data.content?.[0]?.text || "{}";
    const clean = text.replace(/```json|```/g, "").trim();
    const result = JSON.parse(clean);

    if (result.verdict === "danger") {
      chrome.action.setBadgeText({ text: "!", tabId });
      chrome.action.setBadgeBackgroundColor({ color: "#ff4f4f", tabId });

      const { showBadge } = await chrome.storage.local.get("showBadge");
      if (showBadge !== false) {
        chrome.tabs.sendMessage(tabId, { action: "showWarning", url });
      }
    } else if (result.verdict === "warning") {
      chrome.action.setBadgeText({ text: "?", tabId });
      chrome.action.setBadgeBackgroundColor({ color: "#f5a623", tabId });
    } else {
      chrome.action.setBadgeText({ text: "", tabId });
    }
  } catch (e) {
    console.error("PhishGuard background analysis error:", e);
  }
}
