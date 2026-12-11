// Sakhi Insights: cycle-aware patterns, warning signs, doctor summary, demo data. Reads the same localStorage as app.js.
(() => {
"use strict";
const $ = s => document.querySelector(s), K = "sakhi2_v1", DAY = 864e5;
const S = () => { try { return { logs: [], mental: [], periods: [], settings: {}, ...JSON.parse(localStorage.getItem(K) || "{}") }; } catch { return { logs: [], mental: [], periods: [], settings: {} }; } };
const D = s => new Date(s + "T12:00:00"), iso = d => d.toISOString().slice(0, 10), fmt = d => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ORDER = ["Menstrual", "Follicular", "Ovulation window", "Luteal"];
const METRICS = [["Energy", "logs", "energy", 1], ["Mood", "mental", "mood", 1], ["Pain", "logs", "pain", 0], ["Fatigue", "logs", "fatigue", 0], ["Stress", "mental", "stress", 0]];
const phase = (d, L) => d <= 5 ? "Menstrual" : d < L - 16 ? "Follicular" : d <= L - 12 ? "Ovulation window" : "Luteal";

function analyze() {
  const s = S(), starts = s.periods.map(p => D(p.start)).sort((a, b) => a - b);
  const gaps = starts.slice(1).map((d, i) => Math.round((d - starts[i]) / DAY));
  const len = gaps.length ? Math.round(avg(gaps)) : null, last = starts.at(-1);
  const day = last ? Math.floor((Date.now() - last) / DAY) + 1 : null;
  const next = last && len ? new Date(+last + len * DAY) : null;
  const sorted = s.periods.map(p => p.start).sort().reverse(), P = {};
  METRICS.forEach(([name, src, key, good]) => {
    const by = {};
    (s[src] || []).forEach(r => {
      const v = r.ratings?.[key], st = sorted.find(x => x <= r.date);
      if (v == null || !st) return;
      const d = Math.round((D(r.date) - D(st)) / DAY) + 1;
      if (d <= 45) (by[phase(d, len || 28)] ??= []).push(v);
    });
    P[name] = { good, by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { n: v.length, avg: avg(v) }])) };
  });
  const notes = [];
  Object.entries(P).forEach(([m, { good, by }]) => {
    const e = Object.entries(by).filter(([, x]) => x.n >= 3).sort((a, b) => a[1].avg - b[1].avg);
    if (e.length < 2) return;
    const lo = e[0], hi = e.at(-1);
    if (hi[1].avg - lo[1].avg < 1) return;
    const [a, b] = good ? [lo, hi] : [hi, lo];
    notes.push(`Your ${m.toLowerCase()} tends to be ${good ? "lowest" : "highest"} in the ${a[0].toLowerCase()} phase (average ${a[1].avg.toFixed(1)}, versus ${b[1].avg.toFixed(1)} in the ${b[0].toLowerCase()} phase).`);
  });
  const flags = [], per = s.periods.slice(-3), ml = s.mental.slice(-14);
  if (len && (len < 21 || len > 35)) flags.push(["Cycle length", `Your average cycle is ${len} days. Cycles much shorter than 21 or longer than 35 days are worth mentioning to a clinician.`]);
  if (gaps.length >= 3 && Math.max(...gaps) - Math.min(...gaps) > 9) flags.push(["Irregular cycles", `Your cycles have ranged from ${Math.min(...gaps)} to ${Math.max(...gaps)} days.`]);
  if (last && Date.now() - last > 90 * DAY) flags.push(["Missed periods", "Your last logged period was over 90 days ago. Many things can cause this, so it is worth checking in with a clinician."]);
  if (per.some(p => p.end && (D(p.end) - D(p.start)) / DAY + 1 > 7)) flags.push(["Long periods", "A recent period lasted more than 7 days."]);
  if (per.filter(p => p.flow === "Heavy").length >= 2) flags.push(["Heavy bleeding", "You logged heavy flow in 2 of your last 3 periods. Heavy bleeding is common and treatable, and it can lead to low iron, so ask about a blood test."]);
  if (s.logs.filter(l => (l.ratings?.pain >= 7 || l.ratings?.bleedingPain >= 7)).length >= 3) flags.push(["Significant pain", "You logged pain of 7/10 or more on 3 or more days. Pain that disrupts daily life is a valid reason to seek care and is never something to just put up with."]);
  if (ml.length >= 7 && ml.filter(m => m.ratings?.mood <= 2).length >= 7) flags.push(["Low mood", "Your mood has been low on most recent check-ins. Talking to someone can help. Tele-MANAS (14416) offers free, confidential support."]);
  return { s, len, last, day, next, gaps, P, notes, flags };
}

function demo() {
  const s = S();
  if ((s.logs.length || s.periods.length) && !confirm("Replace your current data with sample data? Export first if you want to keep it.")) return;
  let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const lens = [29, 31, 28, 30], now = Date.now(), at = n => iso(new Date(now - n * DAY));
  const starts = [9]; lens.slice().reverse().forEach(l => starts.unshift(starts[0] + l));
  const periods = starts.map((n, i) => ({ start: at(n), end: at(n - 4), flow: i >= 3 ? "Heavy" : "Moderate" }));
  const logs = [], mental = [], total = starts[0], pick = (a, n) => a.filter(() => r() < n);
  for (let n = total; n >= 0; n--) {
    const st = [...starts].reverse().find(x => x >= n), c = st - n + 1, ph = phase(c, 29), m = ph === "Menstrual", lu = ph === "Luteal";
    const j = () => Math.round(r() * 2 - 1);
    logs.push({ date: at(n), ratings: { energy: Math.max(1, (m ? 4 : lu ? 5 : 8) + j()), pain: Math.max(0, (m ? 6 : 1) + j()), fatigue: Math.max(0, (m ? 6 : lu ? 5 : 2) + j()), bloating: Math.max(0, (lu ? 6 : 2) + j()), bleedingPain: m ? 6 + j() : 0 },
      symptoms: m ? pick(["Cramps", "Back pain", "Fatigue", "Headache"], .6) : lu ? pick(["Bloating", "Breast tenderness", "Acne", "Fatigue"], .5) : pick(["Headache"], .1),
      sleep: +(7 + r() * 1.5 - (m ? 1 : 0)).toFixed(1), water: 5 + Math.round(r() * 4), activity: m ? "Rest day" : "Moderate activity", flow: m ? "Heavy" : "", notes: "" });
    mental.push({ date: at(n), ratings: { mood: Math.min(5, Math.max(1, (lu ? 2 : m ? 3 : 4) + j())), stress: Math.min(5, Math.max(1, (lu ? 4 : 2) + j())) }, tags: [], journal: "", support: "" });
  }
  localStorage.setItem(K, JSON.stringify({ ...s, logs, mental, periods, demo: true }));
  location.reload();
}

function render() {
  const a = analyze(), el = $("#insightsBody"); if (!el) return;
  const has = a.s.periods.length || a.s.logs.length;
  const banner = a.s.demo ? '<div class="ins-banner">You are viewing sample data. Use Settings → Delete all local data to start fresh.</div>' : "";
  if (!has) { el.innerHTML = '<div class="panel ins-empty"><h3>Your insights appear as you log</h3><p class="muted">Add a few period dates and daily check-ins, or load sample data to see how Sakhi turns logs into patterns you can take to a doctor.</p></div>' + pitch(); return; }
  const bars = METRICS.map(([m]) => {
    const by = a.P[m].by, mx = Math.max(...ORDER.map(p => by[p]?.avg || 0), 1);
    if (!ORDER.some(p => by[p]?.n >= 3)) return "";
    return `<div class="ins-metric"><b>${m}</b>${ORDER.map(p => by[p] ? `<div class="ins-row"><span>${p}</span><i style="width:${Math.round(by[p].avg / mx * 100)}%"></i><em>${by[p].avg.toFixed(1)}</em></div>` : "").join("")}</div>`;
  }).join("");
  el.innerHTML = banner + `<div class="analytics-grid">
  <article class="panel"><span class="eyebrow">CYCLE FORECAST</span><h3>${a.next ? "Next period around " + fmt(a.next) : "Log 2+ periods for a forecast"}</h3>
   <div class="ins-stats"><div><b>${a.len ? a.len + " days" : "—"}</b><small>average cycle</small></div><div><b>${a.day ? "Day " + a.day : "—"}</b><small>${a.day ? phase(a.day, a.len || 28).toLowerCase() + " phase (est.)" : "current day"}</small></div><div><b>${a.gaps.length > 1 ? Math.min(...a.gaps) + "–" + Math.max(...a.gaps) : "—"}</b><small>range of cycles</small></div></div>
   <p class="muted small-copy">Estimates from your own history. Not a method of contraception or fertility advice.</p></article>
  <article class="panel"><span class="eyebrow">WORTH DISCUSSING WITH A CLINICIAN</span><h3>${a.flags.length ? "Patterns to mention" : "No concerning patterns found"}</h3>
   ${a.flags.map(f => `<div class="ins-flag"><b>${esc(f[0])}</b><p>${esc(f[1])}</p></div>`).join("") || '<p class="muted">Based on simple, transparent rules, nothing in your logs stands out. Keep logging for better insight.</p>'}
   <p class="muted small-copy">Rule-based prompts, not a diagnosis.</p></article>
  <article class="panel ins-wide"><span class="eyebrow">YOUR BODY ACROSS YOUR CYCLE</span><h3>${a.notes[0] ? "What your logs suggest" : "Phase patterns need a few more logs"}</h3>
   ${a.notes.map(n => `<p class="ins-note">✦ ${esc(n)}</p>`).join("")}<div class="ins-bars">${bars}</div></article>
  </div>` + help() + pitch();
}
const help = () => `<article class="panel ins-help"><span class="eyebrow">WHEN TO GET HELP NOW</span><h3>Do not wait for a pattern</h3><p>Seek urgent care for sudden severe pain, bleeding that soaks a pad or tampon every hour for several hours, fainting, or pain or bleeding during pregnancy.</p>
 <div class="ins-nums"><span><b>112</b>Emergency</span><span><b>181</b>Women Helpline</span><span><b>14416</b>Tele-MANAS mental health</span><span><b>1098</b>CHILDLINE</span></div></article>`;
const pitch = () => `<article class="panel ins-pitch"><span class="eyebrow">WHY SAKHI</span><div class="ins-cols">
 <div><h4>The problem</h4><p>Women's symptoms are often dismissed or normalised, and many wait years for answers. Anaemia alone affects over half of Indian women aged 15–49 (NFHS-5). Stigma and short consultations make it hard to explain what you have noticed.</p></div>
 <div><h4>The Sakhi way</h4><p>Track privately, see how your body changes across your cycle, learn your anatomy in 3D, understand reports in plain language, and walk into the clinic with a one-page summary.</p></div>
 <div><h4>Built on trust</h4><p>Data stays in your browser. No accounts and no diagnosis. Clear warning-sign guidance and helplines. Open-licensed anatomy model with attribution.</p></div></div></article>`;

function summary() {
  const a = analyze(), t = {}; a.s.logs.slice(-90).forEach(l => l.symptoms.forEach(x => t[x] = (t[x] || 0) + 1));
  const top = Object.entries(t).sort((x, y) => y[1] - x[1]).slice(0, 6), li = x => x.map(i => `<li>${esc(i)}</li>`).join("");
  const w = open("", "_blank"); if (!w) return alert("Please allow pop-ups to open the summary.");
  w.document.write(`<title>Sakhi health summary</title><style>body{font:14px/1.6 sans-serif;max-width:720px;margin:30px auto;color:#222}h1{color:#742b52}h2{font-size:15px;border-bottom:1px solid #ddd;padding-bottom:4px;margin-top:22px}small{color:#777}</style>
<h1>Health summary${a.s.settings.name ? " for " + esc(a.s.settings.name) : ""}</h1><small>Generated ${new Date().toLocaleDateString()} by Sakhi from self-tracked data. Not a medical record or diagnosis.</small>
<h2>Cycle</h2><p>Average cycle: ${a.len ? a.len + " days" : "not enough data"}${a.gaps.length > 1 ? " (range " + Math.min(...a.gaps) + "–" + Math.max(...a.gaps) + ")" : ""}. Last period: ${a.last ? a.last.toLocaleDateString() : "not recorded"}.</p>
<ul>${li(a.s.periods.slice(-4).map(p => `${p.start}${p.end ? " to " + p.end : ""} · flow: ${p.flow || "n/a"}`))}</ul>
<h2>Most frequent symptoms (last 90 days)</h2><ul>${li(top.map(x => x[0] + " (" + x[1] + " days)")) || "<li>None logged</li>"}</ul>
<h2>Patterns noticed</h2><ul>${li(a.notes) || "<li>Not enough data yet</li>"}</ul>
<h2>Points I would like to discuss</h2><ul>${li(a.flags.map(f => f[0] + ": " + f[1])) || "<li>—</li>"}</ul>
<h2>Questions to ask</h2><ul><li>What could explain these patterns?</li><li>Which tests, if any, would help?</li><li>What can I change, and when should I come back?</li></ul>`);
  w.document.close(); w.print();
}

// UI wiring
$(".content").insertAdjacentHTML("beforeend", `<section class="view" id="view-insights"><div class="intro-row"><div><span class="eyebrow">FROM TRACKING TO BEING HEARD</span><h2>Sakhi Insights</h2><p>See how your body changes across your cycle and get a one-page summary for your next appointment.</p></div>
 <div class="ins-actions"><button class="btn btn-primary" id="insSummary">Doctor visit summary</button><button class="btn btn-outline" id="insDemo">Load sample data</button></div></div><div id="insightsBody"></div></section>`);
$('[data-view="analytics"]').insertAdjacentHTML("afterend", '<button class="nav-item" data-view="insights"><span>❖</span> Sakhi Insights</button>');
$(".start-here-panel")?.insertAdjacentHTML("afterend", '<article class="panel ins-teaser" id="insTeaser"></article>');
$("#insSummary").onclick = summary; $("#insDemo").onclick = demo;
function teaser() {
  const a = analyze(), t = $("#insTeaser"); if (!t) return;
  t.innerHTML = `<div><span class="eyebrow">SAKHI INSIGHTS</span><h3>${a.next ? "Next period around " + fmt(a.next) : "Turn your logs into patterns"}</h3><p class="muted">${esc(a.notes[0] || "See how your energy, mood and pain change across your cycle, and share a summary with your doctor.")}</p></div><button class="btn btn-primary" data-go="insights">Open insights →</button>`;
}
document.addEventListener("click", e => {
  if (e.target.closest('[data-view="insights"],[data-go="insights"]')) setTimeout(() => { $("#pageTitle").textContent = "Sakhi Insights"; render(); }, 30);
  setTimeout(teaser, 60);
});
teaser();
})();
