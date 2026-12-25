const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 10000;
app.use(express.json({ limit: "32kb" }));
app.use(express.static(__dirname));

const SYSTEM_PROMPT = `You are the simulation referee for WORLDSTATE, a grounded real-world life simulator.
Resolve the player's declared action as a plausible event in the real world. Be strict about time, money,
access, qualifications, laws, geography and other people's independent choices. Never grant money, jobs,
assets, skills or relationships without a plausible cause. Do not guarantee success. Do not claim to have
performed real-world actions. Use the supplied state as authoritative. If the action is impossible or
unaffordable, explain why and offer a realistic next step. Keep consequences proportionate.
Return ONLY valid JSON with this shape:
{
 "narrative":"2-5 concise paragraphs describing what happens",
 "outcome":"success|partial|failure|blocked",
 "timeHours": number,
 "cashChange": number,
 "healthChange": number,
 "skillChanges": {"skill name": number},
 "occupation": string|null,
 "legalStatus": string|null,
 "notes": ["short consequence", "..."],
 "nextOptions": ["realistic next action", "..."]
}
Do not invent exact external facts such as current vacancies, live prices or actual people. If information is missing,
state uncertainty. cashChange must be conservative and justified. skillChanges should usually be small.`;

function safeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "WORLDSTATE AI", aiConfigured: Boolean(process.env.OPENAI_API_KEY) });
});

app.post("/api/action", async (req, res) => {
  const { action, state } = req.body || {};
  if (typeof action !== "string" || !action.trim() || action.length > 2000) {
    return res.status(400).json({ error: "Enter an action between 1 and 2000 characters." });
  }
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({
      error: "AI is not configured yet. Add OPENAI_API_KEY to the Render service environment variables.",
      code: "AI_NOT_CONFIGURED"
    });
  }

  const playerState = state && typeof state === "object" ? state : {};
  const input = {
    action: action.trim(),
    date: playerState.date || "Unknown",
    age: safeNumber(playerState.age, 25),
    location: playerState.location || "Cambridge, UK",
    cashGBP: safeNumber(playerState.cashGBP, 0),
    occupation: playerState.occupation || "Unemployed",
    health: safeNumber(playerState.health, 70),
    skills: playerState.skills || {},
    recentHistory: Array.isArray(playerState.history) ? playerState.history.slice(-8) : []
  };

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        instructions: SYSTEM_PROMPT,
        input: JSON.stringify(input),
        max_output_tokens: 900
      })
    });

    const payload = await response.json();
    if (!response.ok) {
      console.error("OpenAI API error", response.status, payload.error?.message || "unknown");
      return res.status(502).json({ error: "The AI provider returned an error. Check your API billing and model access." });
    }

    const outputText = (payload.output || [])
      .flatMap(item => item.content || [])
      .filter(part => part.type === "output_text")
      .map(part => part.text)
      .join("\n");

    let result;
    try {
      const cleaned = outputText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
      result = JSON.parse(cleaned);
    } catch {
      console.error("Could not parse AI response", outputText.slice(0, 500));
      return res.status(502).json({ error: "The AI returned an unreadable result. Please try again." });
    }

    result.timeHours = Math.max(0, Math.min(24, safeNumber(result.timeHours, 1)));
    result.cashChange = Math.max(-Math.abs(input.cashGBP), Math.min(100000, safeNumber(result.cashChange, 0)));
    result.healthChange = Math.max(-20, Math.min(20, safeNumber(result.healthChange, 0)));
    result.skillChanges = result.skillChanges && typeof result.skillChanges === "object" ? result.skillChanges : {};
    result.notes = Array.isArray(result.notes) ? result.notes.slice(0, 6) : [];
    result.nextOptions = Array.isArray(result.nextOptions) ? result.nextOptions.slice(0, 5) : [];
    res.json(result);
  } catch (error) {
    console.error("AI request failed", error.message);
    res.status(500).json({ error: "Could not reach the AI service. Try again shortly." });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));

app.listen(PORT, () => console.log(`WORLDSTATE listening on ${PORT}`));