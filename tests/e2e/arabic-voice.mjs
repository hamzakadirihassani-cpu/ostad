// Arabe + Prof. Amine : voix d'homme si l'appareil en a une (Edge : Jamal), sinon message explicatif.
// Usage : BASE=… node tests/e2e/arabic-voice.mjs edge|femaleonly
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const B = process.env.BASE ?? "http://localhost:3000"; const MODE = process.argv[2] ?? "edge";
const fail = (m) => { console.error("ÉCHEC:", m); process.exit(1); };
const b = await chromium.launch(); const ctx = await b.newContext();
await ctx.addCookies([{ name: "ostad_lang", value: "ar", url: B }]);
await ctx.addInitScript((mode) => {
  const mk = (name, lang) => ({ name, lang, voiceURI: name, default: false, localService: false });
  const voices = mode === "edge" ? [mk("Microsoft Mouna Online (Natural) - Arabic (Morocco)", "ar-MA"), mk("Microsoft Jamal Online (Natural) - Arabic (Morocco)", "ar-MA"), mk("Microsoft Denise Online (Natural) - French (France)", "fr-FR")] : [mk("Laila", "ar-SA"), mk("Amélie", "fr-CA")];
  window.__spoken = [];
  Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => voices, speaking: false, pending: false, resume() {}, cancel() {}, addEventListener() {}, removeEventListener() {},
    speak(u) { window.__spoken.push({ voice: u.voice?.name ?? "(défaut)", text: u.text, pitch: u.pitch }); setTimeout(() => { u.onstart?.(); u.onend?.(); }, 20); } } });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.volume = 1; };
}, MODE);
const p = await ctx.newPage(); p.setDefaultTimeout(40000);
await p.goto(B); await p.locator("form[action='/api/demo'] button").click({ force: true }); await p.waitForURL(/classe/);
await p.locator(".grade-btn").nth(2).click(); await p.waitForURL((u) => !u.search.includes("annee"));
await p.locator(".choose-card button").nth(1).click(); // Prof. Amine
await p.getByTestId("child-mastery").waitFor(); await p.waitForTimeout(500);
const st = p.getByTestId("voice-status"); const state = await st.getAttribute("data-state"); const txt = (await st.textContent()).trim();
console.log(MODE, "| état:", state, "|", txt.slice(0, 110));
await p.locator(".mode-card2 button").first().click();
await p.waitForFunction(() => /دورك/.test(document.querySelector("[data-testid=turn]")?.textContent ?? ""), null, { timeout: 40000 });
const sp = (await p.evaluate(() => window.__spoken)).filter((x) => x.text);
console.log(MODE, "| voix utilisées:", [...new Set(sp.map((x) => x.voice))], "| phrases:", sp.length);
if (MODE === "edge" && (state !== "premium" || !sp.every((x) => /Jamal/.test(x.voice)))) fail("Edge : Amine doit parler avec Jamal");
if (MODE === "femaleonly" && state !== "no-voice") fail("pas de message alors qu'aucune voix d'homme n'existe");
if (MODE === "femaleonly" && sp.some((x) => /Laila/.test(x.voice))) fail("voix de femme choisie explicitement pour Amine");
console.log("VOIX ARABE : SUCCÈS");
await b.close();
