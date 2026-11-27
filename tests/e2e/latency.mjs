// Mesure de latence de /api/tutor (serveur local, mode déterministe). Usage : BASE=... node tests/e2e/latency.mjs
const BASE = process.env.BASE ?? "http://localhost:3000";
const j = (r) => r.json();
let cookie = "";
const post = async (path, body) => {
  const r = await fetch(BASE + path, { method: "POST", headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify(body) });
  const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
  return j(r);
};
await post("/api/auth/signup", { email: `lat${Date.now()}@example.org`, password: "motdepasse-solide", consent: true, isParent: true });
const { id } = await post("/api/children", { displayName: "L", grade: 3, lang: "fr" });
const times = [];
let limited = 0;
let s = await post("/api/tutor", { childId: id, action: { type: "start" } });
for (let i = 0; i < 60; i++) {
  const t0 = performance.now();
  const r = await post("/api/tutor", { childId: id, sessionId: s.sessionId, action: { type: i % 3 ? "message" : "hint", text: String(i) } });
  const dt = performance.now() - t0;
  if (r.error) { limited++; continue; } // 429 : limite de débit (40/min) atteinte — exclu des mesures
  times.push(dt); s = r;
}
times.sort((a, b) => a - b);
const p = (q) => times[Math.floor(q * (times.length - 1))].toFixed(1);
console.log(JSON.stringify({ rate_limited: limited, n: times.length, p50_ms: p(0.5), p95_ms: p(0.95), max_ms: p(1) }));
