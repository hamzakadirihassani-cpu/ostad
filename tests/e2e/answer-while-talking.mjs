// L'enfant peut répondre PENDANT que le professeur parle (dès que la question est affichée) ; sa réponse coupe la voix.
// Voix simulée (8 s par phrase), sans quota. Usage : BASE=… node tests/e2e/answer-while-talking.mjs
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const B = process.env.BASE ?? "http://localhost:3000";
const fail = (m) => { console.error("ÉCHEC:", m); process.exit(1); };
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await b.newContext({ ...devices["iPhone 13"] });
const p = await ctx.newPage(); p.setDefaultTimeout(60000);
const errors = []; p.on("pageerror", (e) => errors.push(e.message));
const pcm = Buffer.alloc(24000 * 2 * 8); for (let i = 0; i < pcm.length / 2; i++) pcm.writeInt16LE(Math.round(6000 * Math.sin(i / 9)), i * 2);
const wav = (() => { const h = Buffer.alloc(44); h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); })();
const spoken = [];
await p.route("**/api/tts", async (route) => {
  const r = route.request();
  if (r.method() === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ enabled: true }) });
  const body = JSON.parse(r.postData() || "{}"); spoken.push(body.text);
  if (body.stream) return route.fulfill({ status: 200, headers: { "content-type": "audio/L16; rate=24000; channels=1" }, body: pcm });
  return route.fulfill({ status: 200, headers: { "content-type": "audio/wav" }, body: wav });
});
await p.goto(B); await p.getByRole("button", { name: /Essayer maintenant/ }).click({ force: true });
await p.getByRole("button", { name: "1re année", exact: true }).click();
await p.getByRole("radio", { name: "Prof. Salma" }).click(); await p.getByTestId("child-mastery").waitFor();
await p.getByRole("button", { name: "Leçons par niveau" }).click(); await p.getByRole("tab", { name: /^1AP/ }).click();
await p.getByTestId("level-lesson").filter({ hasText: "Compter jusqu'à 10" }).getByRole("button", { name: /Apprendre/ }).click();
const crumb = async () => (await p.locator(".crumbs").textContent()).match(/Exercice (\d+)/)?.[1];
// La question apparaît pendant que le professeur parle encore : les boutons de réponse doivent être actifs.
await p.locator(".history-log .bubble.exercise").first().waitFor({ state: "attached" });
await p.waitForFunction(() => document.querySelector("[data-testid=skip]") && [...document.querySelectorAll(".pad-pick button")].some((x) => !x.disabled), null, { timeout: 40000 });
const talking = await p.locator("[data-testid=skip]").count();
const n = await p.locator(".board [data-obj]").count();
await p.locator(".pad-pick button", { hasText: new RegExp(`^${n}$`) }).click();
await p.waitForFunction(() => /Exercice 2/.test(document.querySelector(".crumbs")?.textContent ?? ""), null, { timeout: 40000 });
if (!talking) fail("le professeur ne parlait pas au moment de la réponse");
if (spoken.some((x) => /^📘|Compter jusqu'à 10$/.test(x))) fail("le titre de la leçon est encore lu à voix haute");
if (errors.length) fail(errors.join(" | "));
console.log(`réponse « ${n} » donnée pendant la lecture → acceptée, Exercice ${await crumb()} ; titre non relu`);
console.log("RÉPONDRE PENDANT LA LECTURE : SUCCÈS");
await b.close();
