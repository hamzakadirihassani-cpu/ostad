// Vérifie l'avatar dans l'application : rendu WebGL, bouche synchronisée, états, performance.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.BASE ?? "http://localhost:3000", OUT = process.env.OUT ?? "./shots";
const ok = (c, m) => { console.log(c ? "•" : "ÉCHEC:", m); if (!c) process.exitCode = 1; };
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 })).newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto(BASE);
await p.fill("input[type=email]", `av${Date.now()}@example.org`); await p.fill("input[type=password]", "motdepasse-solide");
for (const cb of await p.locator("input[type=checkbox]").all()) await cb.check();
await p.getByRole("button", { name: /essai gratuit/ }).click(); await p.waitForURL(/famille/);
await p.fill('input[placeholder="ex. Yasmine"]', "Yasmine"); await p.getByRole("button", { name: "Ajouter un enfant" }).click();
await p.getByText("Lancer la séance").first().click(); await p.waitForURL(/classe/);
const cv = p.getByTestId("talking-avatar");
await p.waitForFunction(() => document.querySelector("[data-testid=talking-avatar]")?.dataset.ready === "1");
ok(true, "avatar WebGL chargé");
const frames = async () => Number(await cv.getAttribute("data-frames"));
const f0 = await frames(); await p.waitForTimeout(2000); const fps = ((await frames()) - f0) / 2;
ok(fps > 20, `animation continue : ${fps.toFixed(0)} images/s (WebGL logiciel SwiftShader)`);
await cv.screenshot({ path: `${OUT}/av-salma-repos.png` });
// Parole : on pilote la synchronisation comme le ferait la synthèse vocale (le navigateur de test n'a pas de voix).
await p.evaluate(() => window.__ostadAvatar.speakStart("Bonjour Yasmine, aujourd'hui on apprend la division.", 1));
const jaws = [];
let best = 0;
for (let i = 0; i < 25; i++) { await p.waitForTimeout(60); const j = Number(await cv.getAttribute("data-jaw")); jaws.push(j); if (j > best) { best = j; await cv.screenshot({ path: `${OUT}/av-salma-parle.png` }); } }
ok(Math.max(...jaws) > 0.4 && Math.min(...jaws) < 0.15, `bouche qui s'ouvre et se ferme (min ${Math.min(...jaws).toFixed(2)}, max ${Math.max(...jaws).toFixed(2)})`);
ok((await cv.getAttribute("data-state")) === "speaking", "état parole");
await p.evaluate(() => window.__ostadAvatar.speakEnd()); await p.waitForTimeout(500);
ok(Number(await cv.getAttribute("data-jaw")) < 0.1, "bouche refermée à la fin");
await p.getByRole("button", { name: /Commencer/ }).click();
await p.locator(".chat-input input").focus(); await p.waitForTimeout(300);
ok((await cv.getAttribute("data-state")) === "listening", "état écoute quand l'enfant écrit");
await p.getByRole("radio", { name: "Prof. Amine" }).click();
await p.waitForFunction(() => document.querySelector("[data-testid=talking-avatar]")?.dataset.ready === "1");
await p.evaluate(() => window.__ostadAvatar.speakStart("مرحبا، سنتعلم القسمة اليوم", 1)); await p.waitForTimeout(400);
await cv.screenshot({ path: `${OUT}/av-amine-parle-ar.png` });
ok(Number(await cv.getAttribute("data-jaw")) !== 0, "synchronisation en arabe");
await p.screenshot({ path: `${OUT}/av-classe.png` });
// Coût CPU par image (déformation + rendu), mesuré dans la page
const ms = await p.evaluate(async () => { const t = performance.now(); let n = 0; await new Promise((r) => { const f = () => { n++; if (performance.now() - t < 1000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); return n; });
ok(ms > 20, `fluidité page complète : ${ms} images/s`);
ok(errs.length === 0, "aucune erreur JS " + errs.join("|"));
await b.close();
