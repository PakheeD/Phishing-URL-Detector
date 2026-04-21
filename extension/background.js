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

const BACKEND_URL = "https://YOUR_RENDER_URL.onrender.com/analyze"; // Replace this after deploying to Render!

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const { autoAnalyze } = await chrome.storage.local.get(["autoAnalyze"]);
  if (!autoAnalyze) return;

  chrome.tabs.get(activeInfo.tabId, async (tab) => {
    const url = tab.url;
    if (!url || url.startsWith("chrome://") || url.startsWith("chrome-extension://")) return;
    await analyzeAndBadge(url, activeInfo.tabId);
  });
});

async function analyzeAndBadge(url, tabId) {
  try {
    const response = await fetch(BACKEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ url })
    });

    if (!response.ok) return;

    const result = await response.json();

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
