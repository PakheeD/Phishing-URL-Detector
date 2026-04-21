const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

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

app.post('/analyze', async (req, res) => {
  const { url } = req.body;
  if (!url) {
    return res.status(400).json({ error: "URL is required" });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("ANTHROPIC_API_KEY is missing in environment variables.");
    return res.status(500).json({ error: "Server configuration error" });
  }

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
        max_tokens: 600,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: `Analyze this URL for phishing: ${url}` }]
      })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      console.error("Anthropic API Error:", err);
      return res.status(response.status).json({ error: err.error?.message || `API error ${response.status}` });
    }

    const data = await response.json();
    const text = data.content?.[0]?.text || "";
    const clean = text.replace(/```json|```/g, "").trim();
    
    let result;
    try {
      result = JSON.parse(clean);
    } catch (parseError) {
      console.error("JSON Parsing Error:", parseError, "Raw text:", text);
      return res.status(502).json({ error: "Invalid JSON response from AI" });
    }

    return res.json(result);
  } catch (err) {
    console.error("Analysis Error:", err);
    return res.status(500).json({ error: "Internal server error during analysis" });
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
