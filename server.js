// Sakhi 2.0 optional AI backend. Keep OPENAI_API_KEY on the server only.
require("dotenv").config();
const express = require("express"), cors = require("cors"), OpenAI = require("openai"), path = require("path");
const app = express(), client = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;
app.disable("x-powered-by");
app.use((q, r, n) => { r.set({ "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" }); n(); });
app.use(cors({ origin: process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.split(",") : true }));
app.use(express.json({ limit: "1mb" }));

// Serve only the site files (never server.js, package files or .env).
["index.html", "app.js", "insights.js", "anatomy-3d.js", "style.css"].forEach(f => app.get(f === "index.html" ? ["/", "/index.html"] : "/" + f, (q, r) => r.sendFile(path.join(__dirname, f))));
app.use("/public", express.static(path.join(__dirname, "public"), { dotfiles: "deny" }));

// Simple per-IP rate limit: 20 API calls a minute.
const hits = new Map(); setInterval(() => hits.clear(), 36e5).unref();
app.use("/api/", (q, r, n) => {
  const t = Date.now(), a = (hits.get(q.ip) || []).filter(x => t - x < 6e4);
  if (a.length >= 20) return r.status(429).json({ error: "Too many requests. Please wait a minute and try again." });
  a.push(t); hits.set(q.ip, a); n();
});

// Safety first: urgent wording gets guidance immediately, before any AI call, even when AI is not configured.
const URGENT = /(soak(ing|ed)?\s+(through\s+)?(a\s+)?(pad|tampon)|faint(ed|ing)|collaps|severe\s+(abdominal|pelvic|stomach)\s+pain|suicid|kill\s+myself|self[\s-]?harm|want\s+to\s+die|pregnan\w*.*(bleed|severe pain))/i;
const URGENT_REPLY = "This sounds like it may need urgent attention. Please call 112 or go to the nearest emergency department now. If you are struggling emotionally, Tele-MANAS (14416) is free and confidential, and you can also tell someone you trust right now. You do not have to handle this alone.";

app.get("/api/health", (q, r) => r.json({ status: "Sakhi backend ready", aiConfigured: !!client }));
app.post("/api/assistant", async (req, res) => {
  try {
    const { mode, message, text } = req.body || {};
    if (mode === "health") return res.json({ status: "Sakhi backend reachable", aiConfigured: !!client });
    if (mode !== "report" && URGENT.test(String(message || ""))) return res.json({ answer: URGENT_REPLY });
    if (!client) return res.status(503).json({ error: "AI is not configured. Add OPENAI_API_KEY to your server environment." });
    let instructions, input;
    if (mode === "report") {
      instructions = `You are Sakhi, a cautious women's health education assistant. Explain the supplied medical document in plain, simple language. Do not diagnose, prescribe, or tell the user to start/stop medication. Do not infer values that are unclear. Flag possible OCR errors and ask the user to verify all values, units and reference ranges against the original report. Explain that reference ranges vary and a clinician must interpret results in context. Organize the response into: document overview; values and terms identified (only if clearly present); what the results may generally relate to; limitations/uncertainties; questions to ask a clinician. Do not repeat unnecessary identifiers.`;
      input = `Filename: ${req.body.filename || "Uploaded report"}\nExtracted text:\n${String(text || "").slice(0, 24000)}`;
    } else {
      instructions = `You are Sakhi, a warm, evidence-aware women's health education companion for users in India. Use short, simple sentences. Provide general information, not diagnosis. Encourage professional assessment for personal symptoms. Do not assume gender identity, sexual activity, pregnancy status, or anatomy. For urgent warning signs advise urgent medical care (112 in India). Be clear about uncertainty. Reply in the language the user writes in, including Hindi or Hinglish.`;
      input = String(message || "").slice(0, 5000);
    }
    const response = await client.responses.create({ model: process.env.OPENAI_MODEL || "gpt-4.1-mini", instructions, input, max_output_tokens: 1200 });
    res.json({ answer: response.output_text || "I couldn't generate a response." });
  } catch (err) { console.error(err); res.status(500).json({ error: "The AI service could not complete this request. Please try again later." }); }
});
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Sakhi server running at http://localhost:${port}`));
