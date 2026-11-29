// Vérifie : une seule voix sur toute la séance ; sur téléphone (liste de voix vide), la voix parle quand même.
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
// Usage : BASE=… node tests/e2e/voice.mjs desktop|ios|phone|blocked
const B = process.env.BASE ?? "http://localhost:3000"; const MODE = process.argv[2] ?? "desktop";
const b = await chromium.launch();
const ctx = await b.newContext(MODE === "desktop" || MODE === "edge" ? {} : { ...devices["iPhone 13"] });
await ctx.addInitScript((mode) => {
  const mk = (name, lang) => ({ name, lang, voiceURI: name, default: false, localService: true });
  let voices = []; const listeners = [];
  // desktop : voix chargées en différé ; ios : liste type iPhone (Thomas en premier) ; phone/blocked : liste vide.
  if (mode === "desktop") setTimeout(() => { voices = [mk("Thomas", "fr-FR"), mk("Microsoft Henri Online (Natural)", "fr-FR"), mk("Google français", "fr-FR"), mk("Microsoft Denise Online (Natural)", "fr-FR")]; listeners.forEach((f) => f()); }, 400);
  if (mode === "edge") voices = [mk("Microsoft Henri Online (Natural) - French (France)", "fr-FR"), mk("Microsoft Denise Online (Natural) - French (France)", "fr-FR"), mk("Microsoft Hortense - French (France)", "fr-FR")];
  if (mode === "ios" || mode === "iosstuck") voices = [mk("Thomas", "fr-FR"), mk("Amélie", "fr-CA"), mk("Audrey (Enhanced)", "fr-FR")];
  window.__spoken = []; window.__inGesture = false;
  addEventListener("pointerdown", () => { window.__inGesture = true; setTimeout(() => (window.__inGesture = false), 0); }, true);
  addEventListener("click", () => { window.__inGesture = true; setTimeout(() => (window.__inGesture = false), 0); }, true);
  // File d'attente comme un vrai navigateur. iosstuck : la phrase vide de déblocage ne se termine jamais (bug iOS).
  const queue = []; let current = null;
  const next = () => { if (current || !queue.length) return; current = queue.shift();
    window.__spoken.push({ voice: current.voice ? current.voice.name : "(voix système)", text: current.text, vol: current.volume, pitch: current.pitch, gesture: window.__inGesture });
    if (mode === "blocked" || (mode === "iosstuck" && current.text === "")) return;
    const u = current; setTimeout(() => { u.onstart?.(); setTimeout(() => { current = null; u.onend?.(); next(); }, 30); }, 10); };
  const synth = { getVoices: () => voices, resume() {}, addEventListener: (e, f) => listeners.push(f), removeEventListener() {},
    get speaking() { return !!current; }, get pending() { return queue.length > 0; },
    cancel() { queue.length = 0; current = null; }, speak(u) { queue.push(u); next(); } };
  Object.defineProperty(window, "speechSynthesis", { value: synth });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.volume = 1; };
}, MODE);
const p = await ctx.newPage(); let ttsPosts = 0;
p.setDefaultTimeout(40000);
let onnx = 0; p.on("request", (r) => { if (r.url().endsWith("/api/tts") && r.method() === "POST") ttsPosts++; if (r.url().endsWith(".onnx")) onnx++; });
await p.goto(B + "/connexion?mode=signup");
await p.fill("input[type=email]", `v${Date.now()}@example.com`); await p.fill("input[type=password]", "Motdepasse123");
for (const cb of await p.locator("input[type=checkbox]").all()) await cb.check();
await p.getByRole("button", { name: /Créer mon compte/ }).click({ force: true }); await p.waitForURL(/famille/);
await p.fill('input[placeholder="ex. Yasmine"]', "Sami"); await p.getByRole("button", { name: "Ajouter un enfant" }).click();
await p.getByText("Lancer la séance").first().waitFor();
await p.evaluate(async () => { const { children } = await (await fetch("/api/children")).json(); await fetch(`/api/children/${children[0].id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ allowedStart: "00:00", allowedEnd: "23:59", maxMinutes: 60 }) }); });
await p.getByText("Lancer la séance").first().click(); await p.waitForURL(/classe/);
await p.getByRole("radio", { name: "Prof. Salma" }).click(); await p.getByTestId("child-mastery").waitFor();
const t0 = Date.now();
await p.getByRole("button", { name: /Découvrir mon niveau en maths/ }).first().click();
await p.waitForFunction(() => /À toi/.test(document.querySelector("[data-testid=turn]")?.textContent ?? ""), null, { timeout: 60000 });
console.log(MODE, "| « Découvrir mon niveau » → première question en", Math.round((Date.now() - t0) / 100) / 10, "s");
for (let i = 0; i < 3; i++) { await p.waitForFunction(() => /À toi/.test(document.querySelector("[data-testid=turn]")?.textContent ?? ""), null, { timeout: 60000 }); await p.getByRole("button", { name: /Je ne sais pas/ }).click(); await p.waitForTimeout(300); }
const sp = await p.evaluate(() => window.__spoken);
const real = sp.filter((x) => x.vol !== 0 && x.text !== "");
console.log(MODE, "| hauteur Salma:", [...new Set(real.map((x) => x.pitch))].join(","), "| 1re parole pendant le geste (déblocage iOS):", sp[0]?.gesture, sp[0]?.vol === 0 ? "(silencieuse)" : "", "| phrases dites:", real.length, "| voix distinctes:", [...new Set(real.map((x) => x.voice))], "| voix neuronale appelée:", ttsPosts, "| modèles Piper téléchargés:", onnx);
await b.close();
