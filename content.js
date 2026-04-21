chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === "showWarning") {
    showPhishingWarning(msg.url);
  }
});

function showPhishingWarning(url) {
  if (document.getElementById("phishguard-warning")) return;

  const overlay = document.createElement("div");
  overlay.id = "phishguard-warning";
  overlay.style.cssText = `
    position: fixed;
    top: 0; left: 0; right: 0;
    z-index: 2147483647;
    background: #0a0b0f;
    border-bottom: 2px solid #ff4f4f;
    padding: 12px 20px;
    display: flex;
    align-items: center;
    gap: 12px;
    font-family: 'Space Mono', monospace, sans-serif;
    font-size: 13px;
    color: #e8eaf0;
    box-shadow: 0 4px 20px rgba(255,79,79,0.25);
  `;

  overlay.innerHTML = `
    <div style="width:24px;height:24px;background:#ff4f4f;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:14px;flex-shrink:0;">!</div>
    <div style="flex:1;">
      <div style="color:#ff4f4f;font-weight:700;font-size:12px;letter-spacing:0.06em;">PHISHING DETECTED — PhishGuard</div>
      <div style="font-size:11px;color:#7a7d8a;margin-top:2px;">This page may be attempting to steal your credentials. Proceed with caution.</div>
    </div>
    <button id="phishguard-dismiss" style="background:rgba(255,79,79,0.12);border:1px solid rgba(255,79,79,0.3);border-radius:5px;padding:6px 12px;color:#ff4f4f;font-family:inherit;font-size:11px;font-weight:700;cursor:pointer;letter-spacing:0.05em;">DISMISS</button>
  `;

  document.body.insertBefore(overlay, document.body.firstChild);

  document.getElementById("phishguard-dismiss").addEventListener("click", () => {
    overlay.remove();
  });

  setTimeout(() => {
    if (document.getElementById("phishguard-warning")) {
      overlay.style.transition = "opacity 0.4s";
      overlay.style.opacity = "0";
      setTimeout(() => overlay.remove(), 400);
    }
  }, 10000);
}
