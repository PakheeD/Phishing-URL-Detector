# PhishGuard — AI Phishing Detector Chrome Extension

A Claude-powered phishing URL detector that analyzes URLs in real-time using the Anthropic API.

---

## Features

- **Analyze current tab** — scan any page you're on with one click
- **Manual URL scanner** — paste any suspicious URL and scan it instantly
- **Auto-analyze** *(optional)* — automatically scan every new tab (enable in Settings)
- **Context menu** — right-click any link → "Check link for phishing"
- **Page overlay warning** — a banner appears on detected phishing pages
- **Scan history** — keeps last 10 scans with verdict badges
- **Risk score** — 0–100 score with detailed signal breakdown

---

## Installation (Developer Mode)

1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select this folder (`phishing-detector-extension/`)
5. The PhishGuard icon appears in your toolbar

---

## Setup

1. Click the extension icon → click the **settings gear**
2. Paste your **Anthropic API key** (get it at https://console.anthropic.com)
3. Click **Save API Key**
4. You're ready to scan!

---

## Files

```
phishing-detector-extension/
├── manifest.json       # Extension config (MV3)
├── popup.html          # Main popup UI
├── popup.js            # Popup logic + Claude API calls
├── options.html        # Settings page
├── background.js       # Service worker (auto-scan, context menu)
├── content.js          # Page overlay warning injection
└── icons/              # Extension icons (add your own 16/32/48/128px PNGs)
```

---

## Adding Icons

Create a folder `icons/` and add PNG images:
- `icon16.png` (16×16)
- `icon32.png` (32×32)
- `icon48.png` (48×48)
- `icon128.png` (128×128)

You can use any shield/security icon. Without icons, Chrome uses a default puzzle piece.

---

## How It Works

1. URL is sent to Claude (claude-sonnet-4) via the Anthropic API
2. Claude analyzes it for phishing signals (domain spoofing, suspicious patterns, etc.)
3. Returns a JSON verdict: `safe`, `warning`, or `danger`
4. The popup displays a verdict card with risk score and detailed signals

---

## API Usage

Each scan uses ~300-600 input tokens and ~150 output tokens.
At standard pricing, ~1000 scans ≈ $0.15–0.40.

---

## Privacy

- Your API key is stored **locally** in Chrome's storage
- URLs are sent **only** to `api.anthropic.com`
- No data is stored on any third-party server
