// Correction guidée au tableau (multiplication posée) : colonne surlignée, petite question,
// chiffre écrit + retenue, « Exercice 1 » conservé. Usage : BASE=… OUT=… node tests/e2e/guided.mjs [phone]
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const B = process.env.BASE ?? "http://localhost:3000"; const OUT = process.env.OUT ?? "./shots";
const fail = (m) => { console.error("ÉCHEC:", m); process.exit(1); };
const b = await chromium.launch();
const ctx = await b.newContext(process.argv[2] === "phone" ? { ...devices["iPhone 13"] } : { viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(() => { window.__ostadFast = true; });
const p = await ctx.newPage(); p.setDefaultTimeout(40000); const errors = []; p.on("pageerror", (e) => errors.push(e.message));
await p.goto(B); await p.getByRole("button", { name: /Essayer maintenant/ }).click({ force: true });
await p.getByRole("heading", { name: "En quelle année es-tu ?" }).waitFor();
await p.screenshot({ path: `${OUT}/20-essai-annee.png` });
await p.getByRole("button", { name: "3e année", exact: true }).click(); await p.waitForURL((u) => !u.search.includes("annee"));
await p.getByRole("radio", { name: "Prof. Salma" }).click(); await p.getByTestId("child-mastery").waitFor();
await p.getByRole("button", { name: "Leçons par niveau" }).click(); await p.getByRole("tab", { name: /^3AP/ }).click();
await p.getByTestId("level-lesson").filter({ hasText: "Multiplication posée" }).getByRole("button", { name: /Apprendre/ }).click();
const turn = () => p.waitForFunction(() => /À toi/.test(document.querySelector("[data-testid=turn]")?.textContent ?? ""), null, { timeout: 40000 });
const crumb = async () => (await p.locator(".crumbs").textContent()).match(/Exercice (\d+)/)?.[1];
const sub = async () => (await p.getByTestId("subtitle").textContent()).trim();
const type = async (v) => { await p.getByTestId("pad").focus(); await p.keyboard.type(String(v)); await p.getByRole("button", { name: /Valider/ }).click(); };
await turn();
const prompt = (await p.locator(".history-log .bubble.exercise").last().textContent()) ?? "";
const [, A, Bn] = prompt.match(/(\d+)\s*×\s*(\d+)/).map(Number);
console.log("exercice :", `${A} × ${Bn}`, "| crumbs Exercice", await crumb());
await type(A * Bn + 10); await turn(); // bloqué : réponse fausse
let s = await sub();
if (!new RegExp(`Combien font ${A % 10} × ${Bn} \\?`).test(s)) fail(`pas de petite question sur les unités (« ${s} »)`);
if (!(await p.locator(".board [data-focus='0']").count())) fail("colonne des unités non surlignée");
await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/21-guide-unites.png` });
console.log("1)", s, "| colonne des unités surlignée");
await type((A % 10) * Bn); await turn();
const u = (A % 10) * Bn;
if ((await p.locator(".board [data-result='0']").textContent()) !== String(u % 10)) fail("chiffre des unités non écrit");
if (u >= 10 && (await p.locator(".board [data-carry='1']").textContent()) !== String(Math.floor(u / 10))) fail("retenue non placée");
await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/22-guide-retenue.png` });
console.log("2) écrit", u % 10, u >= 10 ? `+ retenue ${Math.floor(u / 10)}` : "(pas de retenue)", "| crumbs Exercice", await crumb());
for (let i = 0; i < 3; i++) {
  s = await sub(); let m;
  if ((m = s.match(/Combien font (\d+) × (\d+) \?/))) await type(+m[1] * +m[2]);
  else if ((m = s.match(/(\d+) \+ la retenue (\d+)/))) await type(+m[1] + +m[2]);
  else break;
  await turn();
}
s = await sub();
if (!/Lis le résultat/.test(s)) fail(`pas de question finale (« ${s} »)`);
if ((await crumb()) !== "1") fail(`le compteur a bougé pendant la correction (Exercice ${await crumb()})`);
await p.screenshot({ path: `${OUT}/23-guide-resultat.png` });
await type(A * Bn); await turn();
if ((await crumb()) !== "2") fail("pas d'exercice 2 après la bonne réponse");
if (errors.length) fail(errors.join(" | "));
console.log("3) résultat au tableau, « Exercice 1 » gardé pendant toute la correction, puis Exercice 2");
console.log("GUIDÉ : SUCCÈS");
await b.close();
