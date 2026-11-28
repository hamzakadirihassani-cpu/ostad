// Correction guidée au tableau (multiplication posée) : colonne surlignée, petite question,
// chiffre écrit + retenue, « Exercice 1 » conservé.
// Usage : BASE=… OUT=… [LESSON="Addition avec retenue" GRADE=1] node tests/e2e/guided.mjs [phone]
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
const GRADE = Number(process.env.GRADE ?? 3), LESSON = process.env.LESSON ?? "Multiplication posée";
await p.getByRole("button", { name: GRADE === 1 ? "1re année" : `${GRADE}e année`, exact: true }).click(); await p.waitForURL((u) => !u.search.includes("annee"));
await p.getByRole("radio", { name: "Prof. Salma" }).click(); await p.getByTestId("child-mastery").waitFor();
await p.getByRole("button", { name: "Leçons par niveau" }).click(); await p.getByRole("tab", { name: new RegExp(`^${GRADE}AP`) }).click();
await p.getByTestId("level-lesson").filter({ hasText: LESSON }).getByRole("button", { name: /Apprendre/ }).click();
const turn = () => p.waitForFunction(() => /À toi/.test(document.querySelector("[data-testid=turn]")?.textContent ?? ""), null, { timeout: 40000 });
const crumb = async () => (await p.locator(".crumbs").textContent()).match(/Exercice (\d+)/)?.[1];
const sub = async () => (await p.getByTestId("subtitle").textContent()).trim();
const type = async (v) => { await p.getByTestId("pad").focus(); await p.keyboard.type(String(v)); await p.getByRole("button", { name: /Valider/ }).click(); };
await turn();
const prompt = (await p.locator(".history-log .bubble.exercise").last().textContent()) ?? "";
let m = prompt.match(/(\d+)\s*([+−×÷])\s*(\d+)/) ?? prompt.match(/division de (\d+) par (\d+)/);
const [A, OP, Bn] = m.length === 4 ? [+m[1], m[2], +m[3]] : [+m[1], "r", +m[2]];
const full = OP === "+" ? String(A + Bn) : OP === "−" ? String(A - Bn) : OP === "×" ? String(A * Bn) : OP === "÷" ? String(A / Bn) : `${Math.floor(A / Bn)} reste ${A % Bn}`;
console.log("exercice :", prompt.trim(), "| crumbs Exercice", await crumb());
const typeAns = async (v) => { const x = String(v).match(/^(\d+) reste (\d+)$/); if (!x) return type(v); await p.getByTestId("ans-0").click(); await p.keyboard.type(x[1]); await p.getByTestId("ans-1").click(); await p.keyboard.type(x[2]); await p.getByRole("button", { name: /Valider/ }).click(); };
await p.getByRole("button", { name: /Je ne sais pas/ }).click(); await turn(); // bloqué
const micro = (q) => { let x; if (/Lis le/.test(q)) return null;
  if ((x = q.match(/(\d+) \+ (\d+) \+ la retenue (\d+)/))) return +x[1] + +x[2] + +x[3];
  if ((x = q.match(/(\d+) \+ la retenue (\d+)/))) return +x[1] + +x[2];
  if ((x = q.match(/font (\d+) ([+−×]) (\d+) \?/))) return x[2] === "+" ? +x[1] + +x[3] : x[2] === "−" ? +x[1] - +x[3] : +x[1] * +x[3];
  return null; };
let steps = 0, sawFocus = false, sawWritten = false;
for (let i = 0; i < 8; i++) {
  const q = await sub(); const v = micro(q);
  if (v === null) break;
  if (await p.locator(".board [data-focus]").count()) sawFocus = true;
  if (i === 0) { await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/24-guide-${OP === "r" ? "reste" : OP}-1.png` }); }
  console.log(` ${++steps}) ${q} → ${v}`);
  await type(v); await turn();
  if (await p.locator(".board [data-result], .board [data-line]").count()) sawWritten = true;
}
const fin = await sub();
if (!steps) fail("aucune petite question");
if (!sawFocus) fail("rien de surligné au tableau");
if (!sawWritten) fail("rien d'écrit au tableau");
if (!/Lis le (résultat|tableau)/.test(fin)) fail(`pas de question finale (« ${fin} »)`);
if ((await crumb()) !== "1") fail(`le compteur a bougé pendant la correction (Exercice ${await crumb()})`);
await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/25-guide-${OP === "r" ? "reste" : OP}-fin.png` });
await typeAns(full); await turn();
if ((await crumb()) !== "2") fail("pas d'exercice 2 après la bonne réponse");
if (errors.length) fail(errors.join(" | "));
console.log(`${steps} petites questions, tableau surligné et rempli, « Exercice 1 » gardé, puis Exercice 2`);
console.log("GUIDÉ : SUCCÈS");
await b.close();
