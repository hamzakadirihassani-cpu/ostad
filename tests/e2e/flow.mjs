// Parcours E2E réel (nouvelle interface) : accueil → inscription → enfant → évaluation initiale
// → cours (échange tour par tour, pavé de réponse, indice, correction) → arabe RTL → bilan
// → tableau de bord parents → mobile → essai sans compte.
// Usage : BASE=http://localhost:3000 OUT=./shots node tests/e2e/flow.mjs
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.env.OUT ?? "./shots";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log("•", ...a);
const fail = (m) => { console.error("ÉCHEC:", m); process.exitCode = 1; };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(() => { window.__ostadFast = true; });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(BASE);
await page.screenshot({ path: `${OUT}/01-accueil.png`, fullPage: true });
await page.goto(BASE + "/connexion");
const email = `parent${Date.now()}@example.org`;
await page.fill("input[type=email]", email);
await page.fill("input[type=password]", "motdepasse-solide");
await page.getByRole("button", { name: /Créer mon compte/ }).click({ force: true });
await page.waitForTimeout(400);
if (/famille/.test(page.url())) fail("inscription acceptée sans consentement");
for (const cb of await page.locator("input[type=checkbox]").all()) await cb.check();
await page.getByRole("button", { name: /Créer mon compte/ }).click({ force: true });
await page.waitForURL(/famille/);
log("inscription + consentement OK");

await page.fill('input[placeholder="ex. Yasmine"]', "Yasmine");
await page.getByRole("button", { name: "Ajouter un enfant" }).click();
await page.getByText("Lancer la séance").first().waitFor();
// Réglages par défaut gardés en journée (sinon un blocage horaire passerait inaperçu) ;
// la nuit seulement, on élargit la plage horaire autorisée (réglage parent).
const hourMa = parseInt(new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Casablanca", hour: "2-digit", hour12: false }).format(new Date()));
if (hourMa < 6 || hourMa >= 22) await page.evaluate(async () => {
  const { children } = await (await fetch("/api/children")).json();
  await fetch(`/api/children/${children[0].id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ allowedStart: "00:00", allowedEnd: "23:59", maxMinutes: 60 }) });
});
await page.getByText("Lancer la séance").first().click();
await page.waitForURL(/classe/);
// Premier passage : choix du professeur
await page.getByRole("radio", { name: "Prof. Salma" }).click();
await page.getByTestId("child-mastery").waitFor();
await page.screenshot({ path: `${OUT}/02-accueil-enfant.png` });

const turn = page.getByTestId("turn");
const waitTurn = () => page.waitForFunction(() => /À toi|دورك|نتا|Nouvelle/.test(document.body.innerText) && !!document.querySelector("[data-testid=turn]")?.textContent?.match(/À toi|دورك|نتا/) || !!document.querySelector("[data-testid=summary]"), null, { timeout: 30000 });
const prompt = async () => (await page.locator(".history-log .bubble.exercise").last().textContent()) ?? "";
async function answer(text) {
  // Exercices en images (1re année) : on compte les objets non barrés du tableau.
  if (await page.locator(".pad-pick").count()) {
    const n = await page.locator(".board [data-obj]").count();
    const opts = await page.locator(".pad-pick button").allTextContents();
    const pick = text === "1/9" ? opts.find((o) => Number(o) !== n) : String(n);
    return page.locator(".pad-pick button", { hasText: new RegExp(`^${pick}$`) }).click();
  }
  if (await page.locator(".pad-choice").count() && !/je ne sais pas/.test(text) && !["<", ">", "="].includes(text)) text = ">";
  if (["<", ">", "="].includes(text)) return page.getByRole("button", { name: text, exact: true }).click();
  if (/je ne sais pas/.test(text)) return page.getByRole("button", { name: /Je ne sais pas/ }).click();
  const pad = page.getByTestId("pad");
  const parts = text.match(/\d+/g);
  await pad.focus();
  if (parts.length === 2) { await page.getByTestId("ans-0").click(); await page.keyboard.type(parts[0]); await page.getByTestId("ans-1").click(); await pad.focus(); await page.keyboard.type(parts[1]); }
  else await page.keyboard.type(parts[0]);
  await page.getByRole("button", { name: /Valider/ }).click();
}

// Évaluation initiale
await page.locator(".mode-card2").getByRole("button", { name: "Découvrir mon niveau en maths", exact: true }).click();
let n = 0, last = "", stayed = 0;
while (n++ < 60) {
  await waitTurn();
  if (await page.getByTestId("summary").count()) break;
  // Réponse fausse : la même question revient ; après la solution, l'enfant écrit la bonne réponse.
  const pr = await prompt(); const again = pr === last; if (again) stayed++; last = pr;
  // Après la correction (écrite ou guidée au tableau), l'enfant donne la bonne réponse.
  const an = again && (await page.locator(".history-log ol li").count() || stayed > 1) ? solve(pr, true) : solve(pr);
  let an2 = an;
  if (again && stayed > 1 && /je ne sais pas/.test(an)) { // exercice illisible pour le test (figure) : recopier la correction affichée
    const fr = ((await page.locator(".history-log").textContent()) ?? "").match(/(\d+)\/(\d+)/g); if (fr) an2 = fr.at(-1);
  }
  if (process.env.DEBUG) console.log("  ", pr.slice(0, 60), "→", an2);
  await answer(an2);
  await page.waitForTimeout(150);
}
if (!(await page.getByText(/parcours personnalisé est prêt/).count())) fail("évaluation initiale non terminée"); else log(`évaluation initiale terminée (${n - 1} réponses)`);
if (!stayed) fail("après « je ne sais pas », la question suivante est arrivée"); else log("réponse fausse → même question jusqu'à la bonne réponse");

// Cours particulier
// « Retour » recharge la page (statistiques à jour) : attendre le rechargement avant de cliquer.
await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: /Retour à mon espace/ }).click()]);
await page.getByTestId("child-mastery").waitFor();
await page.getByRole("button", { name: "Cours particulier", exact: true }).click();
await waitTurn();
const hist = page.locator("details.history");
if (!/intelligence artificielle/.test(await hist.textContent())) fail("le professeur ne se présente pas comme IA");
await page.screenshot({ path: `${OUT}/03-cours.png` });
await answer(wrong(await prompt()));
await page.waitForFunction(() => document.querySelector("[data-testid=subtitle]")?.className.includes("hint") || document.querySelector("[data-testid=turn]")?.textContent?.includes("À toi"), null, { timeout: 15000 });
log("mauvaise réponse → indice, le prof attend à nouveau");
await waitTurn(); await answer(wrong(await prompt()));
await waitTurn(); await answer(wrong(await prompt()));
await waitTurn();
if (!(await page.locator(".history-log ol li").count())) fail("correction pas à pas absente du tableau"); else log("correction pas à pas au tableau");
await page.screenshot({ path: `${OUT}/04-correction.png` });
const lastLesson = await prompt();
await answer(wrong(lastLesson)); await waitTurn();
if ((await prompt()) !== lastLesson) fail("après la correction, nouvel exercice sans bonne réponse"); else log("après la correction, l'enfant doit écrire la bonne réponse");
for (let i = 0; i < 4; i++) { await waitTurn(); if (await page.getByTestId("summary").count()) break; await answer(solve(await prompt(), true)); await page.waitForTimeout(150); }
// question libre + donnée personnelle
await page.getByRole("button", { name: /Poser une question/ }).click();
await page.fill(".ask input", "pourquoi on commence par les unités");
await page.keyboard.press("Enter");
await waitTurn();
await page.getByRole("button", { name: /Poser une question/ }).click();
await page.fill(".ask input", "mon numéro est 0612345678");
await page.keyboard.press("Enter");
await waitTurn();
if (await page.getByText("0612345678").count()) fail("numéro affiché en clair"); else log("donnée personnelle masquée");
// arabe
await page.locator(".lesson-tools select").selectOption("ar");
if ((await page.evaluate(() => document.querySelector(".lesson")?.closest("[dir]")?.getAttribute("dir"))) !== "rtl") fail("pas de RTL"); else log("interface arabe RTL");
await page.getByRole("button", { name: /اشرح بطريقة أخرى/ }).click();
await waitTurn();
const order = await page.evaluate(() => {
  const bdi = [...document.querySelectorAll("[data-testid=subtitle] bdi")].pop();
  if (!bdi) return true;
  const tn = bdi.firstChild, n = tn.textContent.length;
  const x = (i) => { const r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + 1); return r.getBoundingClientRect().x; };
  return n < 2 || x(0) < x(n - 1);
});
if (!order) fail("calcul inversé en RTL"); else log("calculs en LTR dans l'arabe");
await page.screenshot({ path: `${OUT}/05-arabe.png` });
await page.getByRole("button", { name: /إنهاء/ }).click();
await page.getByTestId("summary").waitFor();
log("bilan affiché");

await page.goto(page.url().replace(/classe/, "famille"));
await page.getByText("Suivi des compétences").waitFor();
await page.getByTestId("kpis").waitFor();
await page.getByText("Parcours personnalisé").waitFor();
await page.screenshot({ path: `${OUT}/06-parents.png`, fullPage: true });
log("tableau de bord parents OK");

const m = await browser.newContext({ ...devices["iPhone 13"], storageState: await ctx.storageState() });
await m.addInitScript(() => { window.__ostadFast = true; });
const mp = await m.newPage();
await mp.goto(page.url().replace(/famille/, "classe"));
await mp.screenshot({ path: `${OUT}/07-mobile-accueil.png` });
await mp.getByRole("button", { name: "Cours particulier", exact: true }).click();
await mp.getByTestId("turn").filter({ hasText: /À toi/ }).waitFor({ timeout: 30000 });
await mp.screenshot({ path: `${OUT}/08-mobile-cours.png` });
if (await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1 || window.innerWidth > screen.width + 1)) fail("débordement horizontal mobile"); else log("mobile sans débordement (largeur réelle 390 px)");

const d = await (await browser.newContext()).newPage();
await d.addInitScript(() => { window.__ostadFast = true; });
await d.goto(BASE);
await d.getByRole("button", { name: /Essayer maintenant/ }).click({ force: true });
await d.waitForURL(/classe/);
await d.getByRole("heading", { name: "En quelle année es-tu ?" }).waitFor();
await d.getByRole("button", { name: "2e année", exact: true }).click();
await d.waitForURL((u) => !u.search.includes("annee"));
await d.getByRole("radio", { name: "Prof. Salma" }).click();
await d.getByTestId("child-mastery").waitFor();
if (!/2e année/.test(await d.locator("body").innerText())) fail("essai : l'année choisie n'est pas prise en compte");
log("essai sans compte OK (l'année est demandée avant le 1er exercice)");

if (errors.length) fail("erreurs JS : " + errors.join(" | "));
await browser.close();
console.log(process.exitCode ? "E2E : ÉCHEC" : "E2E : SUCCÈS");

function solve(p, ok = false) {
  let x;
  if ((x = p.match(/(\d+)\s*\+\s*(\d+)/))) return String(+x[1] + +x[2]);
  if ((x = p.match(/(\d+)\s*−\s*(\d+)/))) return String(+x[1] - +x[2]);
  if ((x = p.match(/(\d+)\s*×\s*(\d+)/))) return String(+x[1] * +x[2]);
  if ((x = p.match(/(\d+)\s*÷\s*(\d+)/))) return ok ? String(+x[1] / +x[2]) : "je ne sais pas";
  if ((x = p.match(/division de (\d+) par (\d+)/))) return ok ? `${Math.floor(+x[1] / +x[2])} reste ${+x[1] % +x[2]}` : "je ne sais pas";
  if ((x = p.match(/(\d+) paquets de (\d+)/))) return String(+x[1] * +x[2]);
  if ((x = p.match(/partage équitablement (\d+) \S+ entre (\d+)/))) return ok ? String(+x[1] / +x[2]) : "je ne sais pas";
  if ((x = p.match(/(\d+)\s*…\s*(\d+)/))) return +x[1] < +x[2] ? "<" : +x[1] > +x[2] ? ">" : "=";
  if ((x = p.match(/nombre ([\d ]+), quel est le chiffre des ([\wé ]+?) \?/))) {
    const PL = ["unités", "dizaines", "centaines", "unités de mille", "dizaines de mille", "centaines de mille", "unités de millions", "dizaines de millions", "centaines de millions"];
    const d = x[1].replace(/ /g, ""); return d[d.length - 1 - PL.indexOf(x[2])];
  }
  if ((x = p.match(/Combien de dizaines dans (\d+)/))) return String(Math.floor(+x[1] / 10));
  if ((x = p.match(/Combien d'unités dans (\d+)/))) return String(+x[1] % 10);
  if ((x = p.match(/(\d+) m (\d+) cm/))) return String(+x[1] * 100 + +x[2]);
  if ((x = p.match(/(\d+) billet\(s\) de 20 DH, (\d+) pièce\(s\) de 5 DH et (\d+)/))) return String(+x[1] * 20 + +x[2] * 5 + +x[3]);
  return "je ne sais pas";
}
function wrong(p) {
  const r = solve(p, true);
  if (r === "<") return ">";
  if (r === ">" || r === "=") return "<";
  const x = r.match(/^(\d+)( reste (\d+))?$/);
  if (x) return x[2] ? `${+x[1] + 1} reste 0` : String(+x[1] + 1);
  return "1/9";
}
