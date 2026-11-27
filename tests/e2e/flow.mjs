// Parcours E2E réel : inscription → enfant → évaluation initiale → cours → indices → tableau de bord.
// Usage : BASE=http://localhost:3123 OUT=./shots node tests/e2e/flow.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
import fs from "node:fs";
const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.env.OUT ?? "./shots";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log("•", ...a);
const fail = (m) => { console.error("ÉCHEC:", m); process.exitCode = 1; };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(BASE);
await page.screenshot({ path: `${OUT}/01-accueil.png` });
await page.fill('input[type=email]', `parent${Date.now()}@example.org`);
await page.fill('input[type=password]', "motdepasse-solide");
const submit = page.getByRole("button", { name: /essai gratuit/ });
await submit.click(); await page.waitForTimeout(500);
if (/famille/.test(page.url())) fail("inscription acceptée sans consentement");
for (const cb of await page.locator('input[type=checkbox]').all()) await cb.check();
await submit.click();
await page.waitForURL(/famille/);
log("inscription + consentement OK");

await page.fill('input[placeholder="ex. Yasmine"]', "Yasmine");
await page.getByRole("button", { name: "Ajouter un enfant" }).click();
await page.getByText("Lancer la séance").first().waitFor();
await page.screenshot({ path: `${OUT}/02-famille.png` });
log("enfant ajouté");

// Évaluation initiale : on répond « je ne sais pas » à tout ce qui touche la division, juste au reste.
await page.getByText("Lancer la séance").first().click();
await page.waitForURL(/classe/);
await page.getByRole("button", { name: /Faisons connaissance/ }).click();
await page.getByRole("button", { name: /Commencer/ }).click();
await page.locator(".bubble.exercise").first().waitFor();
let n = 0;
while (n++ < 20) {
  if (await page.getByText("Nouvelle séance").isVisible()) break;
  const prompt = (await page.locator(".bubble.exercise").last().textContent()) ?? "";
  const ans = solve(prompt);
  await page.fill(".chat-input input", ans);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(250);
}
const done = await page.getByText(/parcours personnalisé/).isVisible();
if (!done) fail("évaluation initiale non terminée"); else log(`évaluation initiale terminée en ${n - 1} réponses`);

// Cours particulier
await page.getByText("Nouvelle séance").click();
await page.getByRole("button", { name: /Cours particulier/ }).click();
await page.getByRole("button", { name: /Commencer/ }).click();
await page.locator(".bubble.exercise").first().waitFor();
const intro = await page.locator(".bubble").first().textContent();
if (!/intelligence artificielle/.test(intro ?? "")) fail("le professeur ne se présente pas comme IA");
await page.screenshot({ path: `${OUT}/03-cours.png` });
// mauvaise réponse → indice
const wrongOf = async () => wrong((await page.locator(".bubble.exercise").last().textContent()) ?? "");
await page.fill(".chat-input input", await wrongOf());
await page.keyboard.press("Enter");
await page.locator(".bubble.hint").first().waitFor();
log("mauvaise réponse → indice socratique");
await page.getByRole("button", { name: /Un indice/ }).click();
await page.waitForTimeout(300);
await page.fill(".chat-input input", await wrongOf());
await page.keyboard.press("Enter");
await page.locator(".bubble.correction").first().waitFor();
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/04-correction.png` });
log("correction pas à pas affichée");
for (let i = 0; i < 4; i++) {
  const p = (await page.locator(".bubble.exercise").last().textContent()) ?? "";
  await page.fill(".chat-input input", solve(p, true));
  await page.keyboard.press("Enter");
  await page.waitForTimeout(250);
}
// question libre (sans IA configurée → réponse vérifiée déterministe)
await page.fill(".chat-input input", "pourquoi on commence par les unités ?");
await page.keyboard.press("Enter");
await page.waitForTimeout(400);
// sécurité : numéro de téléphone masqué
await page.fill(".chat-input input", "mon numéro est 0612345678");
await page.keyboard.press("Enter");
await page.waitForTimeout(400);
const leaked = await page.getByText("0612345678").count();
if (leaked) fail("numéro de téléphone affiché en clair"); else log("donnée personnelle masquée");
// arabe RTL
await page.selectOption('select[aria-label="Langue"]', "ar");
const dir = await page.locator("[dir]").first().getAttribute("dir");
if (dir !== "rtl") fail("pas de RTL en arabe"); else log("interface arabe en RTL");
await page.getByRole("button", { name: /شرح آخر/ }).click();
await page.waitForTimeout(400);
const order = await page.evaluate(() => {
  const bdi = [...document.querySelectorAll(".bubble.exercise bdi")].pop();
  const tn = bdi.firstChild, n = tn.textContent.length;
  const x = (i) => { const r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + 1); return r.getBoundingClientRect().x; };
  return x(0) < x(n - 1);
});
if (!order) fail("expression mathématique inversée en RTL"); else log("calculs isolés en LTR dans le texte arabe");
await page.screenshot({ path: `${OUT}/05-arabe-rtl.png` });
await page.getByRole("button", { name: /إنهاء/ }).click();
await page.locator(".bubble.summary").waitFor();
log("bilan de séance affiché");

// Tableau de bord parents
await page.goto(page.url().replace(/classe/, "famille"));
await page.getByText("Compétences — Mathématiques").waitFor();
await page.getByText("Parcours personnalisé").waitFor();
await page.screenshot({ path: `${OUT}/06-parents.png`, fullPage: true });
log("tableau de bord parents OK (parcours, compétences)");

// Mobile
const m = await browser.newContext({ ...devices["iPhone 13"], storageState: await ctx.storageState() });
const mp = await m.newPage();
await mp.goto(page.url().replace(/famille/, "classe"));
await mp.getByRole("button", { name: /Commencer/ }).click();
await mp.locator(".bubble.exercise").first().waitFor();
await mp.screenshot({ path: `${OUT}/07-mobile.png` });
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
if (overflow) fail("débordement horizontal sur mobile"); else log("mobile sans débordement horizontal");

if (errors.length) fail("erreurs JS : " + errors.join(" | "));
await browser.close();
console.log(process.exitCode ? "E2E : ÉCHEC" : "E2E : SUCCÈS");

/** Résout l'énoncé affiché (pour simuler un enfant). `ok=false` → « je ne sais pas » sur la division. */
function solve(p, ok = false) {
  let m;
  if ((m = p.match(/(\d+)\s*\+\s*(\d+)/))) return String(+m[1] + +m[2]);
  if ((m = p.match(/(\d+)\s*−\s*(\d+)/))) return String(+m[1] - +m[2]);
  if ((m = p.match(/(\d+)\s*×\s*(\d+)/))) return String(+m[1] * +m[2]);
  if ((m = p.match(/(\d+)\s*÷\s*(\d+)/))) return ok ? String(+m[1] / +m[2]) : "je ne sais pas";
  if ((m = p.match(/division de (\d+) par (\d+)/))) return ok ? `${Math.floor(+m[1] / +m[2])} reste ${+m[1] % +m[2]}` : "je ne sais pas";
  if ((m = p.match(/(\d+) paquets de (\d+)/))) return String(+m[1] * +m[2]);
  if ((m = p.match(/partage équitablement (\d+) \S+ entre (\d+)/))) return ok ? String(+m[1] / +m[2]) : "je ne sais pas";
  if ((m = p.match(/(\d+)\s*…\s*(\d+)/))) return +m[1] < +m[2] ? "<" : +m[1] > +m[2] ? ">" : "=";
  if ((m = p.match(/nombre (\d+), quel est le chiffre des (\w+)/))) { const d = m[1].padStart(3, "0"); return m[2] === "centaines" ? d[0] : m[2] === "dizaines" ? d[1] : d[2]; }
  if (/fraction/.test(p)) return "je ne sais pas";
  return "je ne sais pas";
}

function wrong(p) {
  const r = solve(p, true);
  if (r === "<") return ">";
  if (r === ">" || r === "=") return "<";
  const m = r.match(/^(\d+)( reste (\d+))?$/);
  if (m) return m[2] ? `${+m[1] + 1} reste 0` : String(+m[1] + 1);
  return "1/9";
}
