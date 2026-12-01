// Lecture en continu de la voix neuronale (côté navigateur), avec un flux PCM simulé (pas de quota consommé) :
// le son démarre dès le 1er morceau, la séance continue, une seule voix.
// Usage : BASE=… node tests/e2e/voice-stream.mjs
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const B = process.env.BASE ?? "http://localhost:3000";
const fail = (m) => { console.error("ÉCHEC:", m); process.exit(1); };
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await b.newContext({ ...devices["iPhone 13"] });
const p = await ctx.newPage(); p.setDefaultTimeout(60000);
const errors = []; p.on("pageerror", (e) => errors.push(e.message));
// 0,6 s de son (24 kHz, 16 bits) par phrase
const pcm = Buffer.alloc(24000 * 2 * 0.6); for (let i = 0; i < pcm.length / 2; i++) pcm.writeInt16LE(Math.round(8000 * Math.sin(i / 8)), i * 2);
let streamed = 0, full = 0;
await p.route("**/api/tts", async (route) => {
  const r = route.request();
  if (r.method() === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ enabled: true }) });
  const body = JSON.parse(r.postData() || "{}");
  if (body.stream) { streamed++; return route.fulfill({ status: 200, headers: { "content-type": "audio/L16; rate=24000; channels=1", "x-tts-cached": "false" }, body: pcm }); }
  full++;
  const h = Buffer.alloc(44); h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return route.fulfill({ status: 200, headers: { "content-type": "audio/wav" }, body: Buffer.concat([h, pcm]) });
});
await p.addInitScript(() => {
  window.__starts = 0;
  const orig = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { window.__starts++; if (!window.__first) window.__first = performance.now() - (window.__t0 ?? 0); return orig.apply(this, a); };
});
await p.goto(B); await p.getByRole("button", { name: /Essayer maintenant/ }).click({ force: true });
await p.getByRole("button", { name: "1re année", exact: true }).click();
await p.getByRole("radio", { name: "Prof. Salma" }).click(); await p.getByTestId("child-mastery").waitFor();
await p.evaluate(() => { window.__t0 = performance.now(); window.__first = 0; });
const t0 = Date.now();
await p.getByRole("button", { name: "Cours particulier", exact: true }).click();
await p.waitForFunction(() => /À toi/.test(document.querySelector("[data-testid=turn]")?.textContent ?? ""), null, { timeout: 60000 });
const secs = (Date.now() - t0) / 1000;
const st = await p.evaluate(() => ({ starts: window.__starts, first: window.__first, engine: document.body.dataset.voiceEngine }));
console.log(`moteur ${st.engine} ; 1er son après ${(st.first / 1000).toFixed(2)} s ; ${st.starts} morceaux joués en continu ; requêtes : ${streamed} en continu, ${full} complètes ; 1re question après ${secs.toFixed(1)} s`);
if (st.engine !== "gemini") fail(`moteur ${st.engine}`);
if (!st.starts || !streamed) fail("aucune lecture en continu");
if (st.first > 3000) fail("1er son trop tardif");
if (errors.length) fail(errors.join(" | "));
console.log("LECTURE EN CONTINU : SUCCÈS");
await b.close();
