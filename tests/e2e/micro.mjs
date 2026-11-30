// Micro (reconnaissance vocale simulée) : phrase floue → le professeur relance sur l'exercice ; réponse dite en lettres → acceptée.
// Usage : BASE=… OUT=… node tests/e2e/micro.mjs
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const B = process.env.BASE ?? "http://localhost:3000"; const OUT = process.env.OUT ?? "./shots";
const fail = (m) => { console.error("ÉCHEC:", m); process.exit(1); };
const b = await chromium.launch(); const ctx = await b.newContext({ ...devices["iPhone 13"] });
await ctx.addInitScript(() => {
  window.__ostadFast = true;
  const Fake = class { start() { setTimeout(() => { this.onresult?.({ results: [[{ transcript: window.__say }]] }); this.onend?.(); }, 200); } stop() { this.onend?.(); } };
  window.SpeechRecognition = Fake; window.webkitSpeechRecognition = Fake;
});
const p = await ctx.newPage(); p.setDefaultTimeout(40000); const errors = []; p.on("pageerror", (e) => errors.push(e.message));
await p.goto(B); await p.getByRole("button", { name: /Essayer maintenant/ }).click({ force: true });
await p.getByRole("button", { name: "1re année", exact: true }).click(); await p.waitForURL((u) => !u.search.includes("annee"));
await p.getByRole("radio", { name: "Prof. Salma" }).click(); await p.getByTestId("child-mastery").waitFor();
await p.getByRole("button", { name: "Leçons par niveau" }).click(); await p.getByRole("tab", { name: /^1AP/ }).click();
await p.getByTestId("level-lesson").filter({ hasText: "Compter jusqu'à 10" }).getByRole("button", { name: /Apprendre/ }).click();
const turn = () => p.waitForFunction(() => /À toi/.test(document.querySelector("[data-testid=turn]")?.textContent ?? ""), null, { timeout: 40000 });
const crumb = async () => (await p.locator(".crumbs").textContent()).match(/Exercice (\d+)/)?.[1];
const tutorLines = async () => (await p.locator(".history-log .bubble").allTextContents()).map((x) => x.trim());
const say = async (text) => { await p.evaluate((t) => { window.__say = t; }, text); await p.getByRole("button", { name: /Microphone/ }).click(); await p.waitForTimeout(800); await turn(); };
await turn();
const before = (await tutorLines()).length;
await say("euh attends c est quoi déjà qu il faut faire");
const after = await tutorLines();
const reply = after.slice(before).join(" | ");
if (after.length <= before + 1) fail("aucune réponse du professeur à la phrase");
if ((await crumb()) !== "1") fail("une phrase floue a fait changer d'exercice");
console.log("relance :", reply.slice(0, 300));
await p.screenshot({ path: `${OUT}/40-micro-relance.png` });
const n = await p.locator(".board [data-obj]").count();
const W = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];
await say(`je crois qu'il y en a ${W[n]}`);
if ((await crumb()) !== "2") fail(`« il y en a ${W[n]} » (${n}) refusé`);
if (errors.length) fail(errors.join(" | "));
console.log(`phrase floue → relance, même exercice ; « il y en a ${W[n]} » → accepté, Exercice 2`);
console.log("MICRO : SUCCÈS");
await b.close();
