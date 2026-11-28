// « Leçons par niveau » sur téléphone : onglets 1AP→6AP, choix d'une leçon, le cours démarre dessus.
// Usage : BASE=… OUT=… node tests/e2e/levels.mjs
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const B = process.env.BASE ?? "http://localhost:3000"; const OUT = process.env.OUT ?? "./shots";
const fail = (m) => { console.error("ÉCHEC:", m); process.exit(1); };
const b = await chromium.launch(); const ctx = await b.newContext({ ...devices["iPhone 13"] });
await ctx.addInitScript(() => { window.__ostadFast = true; });
const p = await ctx.newPage(); p.setDefaultTimeout(40000); const errors = []; p.on("pageerror", (e) => errors.push(e.message));
await p.goto(B + "/connexion?mode=signup");
await p.fill("input[type=email]", `l${Date.now()}@example.com`); await p.fill("input[type=password]", "Motdepasse123");
for (const cb of await p.locator("input[type=checkbox]").all()) await cb.check();
await p.getByRole("button", { name: /Créer mon compte/ }).click({ force: true }); await p.waitForURL(/famille/);
await p.fill('input[placeholder="ex. Yasmine"]', "Nour"); await p.locator("select").first().selectOption("2"); await p.getByRole("button", { name: "Ajouter un enfant" }).click();
await p.getByText("Lancer la séance").first().waitFor();
await p.getByText("Lancer la séance").first().click(); await p.waitForURL(/classe/);
await p.getByRole("radio", { name: "Prof. Salma" }).click(); await p.getByTestId("child-mastery").waitFor();
await p.getByRole("button", { name: "Leçons par niveau" }).click();
await p.getByRole("tab", { name: /2AP/ }).waitFor();
if (!(await p.getByRole("tab", { name: /2AP/ }).getAttribute("aria-selected"))?.includes("true")) fail("l'onglet de l'année de l'enfant n'est pas ouvert");
await p.screenshot({ path: `${OUT}/10-niveaux-2ap.png` });
for (const g of [1, 2, 3, 4, 5, 6]) { await p.getByRole("tab", { name: new RegExp(`^${g}AP`) }).click(); console.log(`${g}AP :`, await p.getByTestId("level-lesson").count(), "leçon(s)"); }
await p.screenshot({ path: `${OUT}/11-niveaux-6ap.png` });
const sw = await p.evaluate(() => document.documentElement.scrollWidth); if (sw > 392) fail(`débordement horizontal ${sw}px`);
await p.getByRole("tab", { name: /^3AP/ }).click();
const first = p.getByTestId("level-lesson").first(); const title = (await first.locator("strong").textContent()).trim();
await first.getByRole("button", { name: /Apprendre/ }).click();
await p.waitForFunction(() => /À toi/.test(document.querySelector("[data-testid=turn]")?.textContent ?? ""), null, { timeout: 40000 });
const h1 = (await p.locator("h1").first().textContent()).trim();
await p.screenshot({ path: `${OUT}/12-niveaux-cours.png` });
if (!h1.includes(title)) fail(`cours démarré sur « ${h1} » au lieu de « ${title} »`);
if (errors.length) fail(errors.join(" | "));
console.log(`leçon choisie « ${title} » → cours démarré dessus ; pas de débordement (${sw}px) ; aucune erreur JS`);
console.log("NIVEAUX : SUCCÈS");
await b.close();
