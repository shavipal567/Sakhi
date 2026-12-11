# Sakhi 2.0: Know your body. Be heard.

A private, browser-based women's health companion that turns everyday tracking into patterns you can take to a doctor.

## The problem
Women's symptoms are often dismissed or normalised, and many wait years for answers. In India, anaemia alone affects over half of women aged 15–49 (NFHS-5). Stigma, limited health literacy and short consultations make it hard to explain what you have noticed.

## What Sakhi does
- **Sakhi Insights (new):** cycle forecast, how energy, mood, pain and stress change across your cycle phases, transparent rule-based "worth discussing with a clinician" prompts, and a printable **doctor visit summary**.
- **Warning signs and helplines:** urgent-symptom guidance with 112, Women Helpline 181, Tele-MANAS 14416 and CHILDLINE 1098. The server answers urgent wording with safety guidance before any AI call.
- **Track:** physical and mental check-ins, symptoms, sleep, hydration, period calendar, analytics.
- **Learn:** interactive 3D anatomy explorer (27 structures), health library.
- **Understand:** PDF/image report reader with an optional plain-language AI explanation, voice input and read-aloud, Hindi-capable assistant.
- **Private by design:** data stays in the browser, no accounts, export and delete controls.

## Try it in 60 seconds
1. `npm install && cp _env.example .env && npm start`, then open http://localhost:3000 (add `OPENAI_API_KEY` to `.env` only for AI features).
2. Open **Sakhi Insights** and click **Load sample data**.
3. Show the forecast, the phase patterns and the flags, then click **Doctor visit summary**.
4. Open **Anatomy explorer**, then **Ask Sakhi** and type a symptom question.

## Demo video outline (about 2 minutes)
1. Problem and one real story (15s). 2. Log a check-in (20s). 3. Insights and summary (40s). 4. 3D anatomy and report explainer (30s). 5. Privacy and safety, and what is next (15s).

## Technical notes
Vanilla JS front end (`app.js`, `insights.js`, `anatomy-3d.js`), Three.js, Chart.js, pdf.js and Tesseract.js from CDNs, and a small Express backend. The server serves only whitelisted site files, rate-limits API calls and keeps the API key server-side.

## Privacy and limits
Tracker data lives in browser `localStorage`, which is not encrypted. Avoid shared devices. Report text goes to the AI backend only after the user selects **Explain with AI**. Sakhi is educational, not a medical device, and does not diagnose. Before production use add authentication, HTTPS, a privacy policy and set `ALLOWED_ORIGIN`.

## Anatomy model and attribution
The viewer uses `public/models/reproductive.glb` from [OrganUI Female Reproductive](https://github.com/organui/uterus-3d) (application code MIT). The model is adapted from the HuBMAP Human Reference Atlas 3D Reference Object Library (Visible Human Female), licensed **CC BY 4.0**; attribution is kept in the interface and `public/models/ATTRIBUTION.md`. It has 27 selectable structures and does not include pelvic bones, vulva or pelvic floor. The source notes that expert anatomical review is pending, so treat it as educational only. Three.js loads from jsDelivr, so 3D needs an internet connection.
