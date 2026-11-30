// Nouvelles leçons 4AP–6AP sur téléphone : décimal avec la touche virgule, fraction, entier. Réponse juste → Exercice 2.
// Usage : BASE=… OUT=… node tests/e2e/upper.mjs
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const B = process.env.BASE ?? "http://localhost:3000"; const OUT = process.env.OUT ?? "./shots";
const fail = (m) => { console.error("ÉCHEC:", m); process.exit(1); };
const b = await chromium.launch();
const CASES = [
  [5, "Additionner des nombres décimaux", (q) => { const m = q.match(/([\d,]+) \+ ([\d,]+)/); const s = Math.round((+m[1].replace(",", ".") + +m[2].replace(",", ".")) * 100); return { dec: (s / 100).toFixed(2).replace(".", ",") }; }],
  [4, "Heures et minutes", (q) => { const m = q.match(/(\d+) h (\d+) min/); return { int: +m[1] * 60 + +m[2] }; }],
  [6, "Multiplier des fractions", (q) => { const m = q.match(/(\d+)\/(\d+) × (\d+)\/(\d+)/); return { frac: [+m[1] * +m[3], +m[2] * +m[4]] }; }],
];
for (const [GRADE, LESSON, solve] of CASES) {
  const ctx = await b.newContext({ ...devices["iPhone 13"] });
  await ctx.addInitScript(() => { window.__ostadFast = true; });
  const p = await ctx.newPage(); p.setDefaultTimeout(40000); const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(B); await p.getByRole("button", { name: /Essayer maintenant/ }).click({ force: true });
  await p.getByRole("button", { name: `${GRADE}e année`, exact: true }).click(); await p.waitForURL((u) => !u.search.includes("annee"));
  await p.getByRole("radio", { name: "Prof. Salma" }).click(); await p.getByTestId("child-mastery").waitFor();
  await p.getByRole("button", { name: "Leçons par niveau" }).click(); await p.getByRole("tab", { name: new RegExp(`^${GRADE}AP`) }).click();
  await p.getByTestId("level-lesson").filter({ hasText: LESSON }).getByRole("button", { name: /Apprendre/ }).click();
  const turn = () => p.waitForFunction(() => /À toi/.test(document.querySelector("[data-testid=turn]")?.textContent ?? ""), null, { timeout: 40000 });
  const crumb = async () => (await p.locator(".crumbs").textContent()).match(/Exercice (\d+)/)?.[1];
  await turn();
  const q = ((await p.locator(".history-log .bubble.exercise").last().textContent()) ?? "").trim();
  const a = solve(q);
  if (a.dec) {
    if (!(await p.getByTestId("key-comma").count())) fail("pas de touche virgule");
    const [i, f] = a.dec.split(",");
    for (const c of i) await p.getByRole("button", { name: c, exact: true }).click();
    await p.getByTestId("key-comma").click();
    for (const c of f) await p.getByRole("button", { name: c, exact: true }).click();
  } else if (a.frac) {
    await p.getByTestId("ans-0").click(); await p.keyboard.type(String(a.frac[0])); await p.getByTestId("ans-1").click(); await p.keyboard.type(String(a.frac[1]));
  } else { await p.getByTestId("pad").focus(); await p.keyboard.type(String(a.int)); }
  await p.screenshot({ path: `${OUT}/30-${GRADE}ap-${a.dec ? "decimal" : a.frac ? "fraction" : "entier"}.png` });
  await p.getByRole("button", { name: /Valider/ }).click(); await turn();
  if ((await crumb()) !== "2") fail(`${LESSON} : « ${q} » → ${JSON.stringify(a)} refusé (toujours Exercice ${await crumb()})`);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth); if (sw > 392) fail(`débordement ${sw}px`);
  if (errors.length) fail(errors.join(" | "));
  console.log(`${GRADE}AP « ${LESSON} » : ${q} → ${JSON.stringify(a)} accepté, Exercice 2`);
  await ctx.close();
}
console.log("NOUVELLES LEÇONS : SUCCÈS");
await b.close();
