// Voix naturelle Piper sur le vrai site : téléchargement, prête, séance entière avec la même voix.
// Usage : BASE=… node tests/e2e/natural-voice.mjs
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const B = process.env.BASE ?? "http://localhost:3000"; const OUT = process.env.OUT ?? "./shots";
const fail = (m) => { console.error("ÉCHEC:", m); process.exit(1); };
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const p = await ctx.newPage(); p.setDefaultTimeout(60000);
const errors = []; p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/status of 50[23]/.test(m.text())) errors.push(m.text()); }); // 502/503 = quota de voix épuisé (repli prévu)
const big = []; p.on("response", (r) => { if (/\/piper\//.test(r.url())) big.push(`${r.status()} ${r.url().split("/piper/")[1]}`); });
await p.goto(B); await p.getByRole("button", { name: /Essayer maintenant/ }).click({ force: true });
await p.getByRole("button", { name: "3e année", exact: true }).click(); await p.waitForURL((u) => !u.search.includes("annee"));
await p.getByRole("radio", { name: "Prof. Salma" }).click(); await p.getByTestId("child-mastery").waitFor();
const t0 = Date.now();
await p.waitForFunction(() => document.querySelector("[data-testid=voice-status]")?.getAttribute("data-state") === "ready", null, { timeout: 240000 });
console.log(`voix prête en ${((Date.now() - t0) / 1000).toFixed(1)} s ; fichiers : ${big.join(", ")}`);
await p.screenshot({ path: `${OUT}/30-voix-prete.png` });
const t1 = Date.now();
await p.getByRole("button", { name: "Cours particulier", exact: true }).click();
await p.waitForFunction(() => /À toi/.test(document.querySelector("[data-testid=turn]")?.textContent ?? ""), null, { timeout: 120000 });
console.log(`1re question posée (après les phrases dites) en ${((Date.now() - t1) / 1000).toFixed(1)} s`);
const engines = new Set([await p.evaluate(() => document.body.dataset.voiceEngine)]);
await p.getByRole("button", { name: /Je ne sais pas/ }).click();
await p.waitForFunction(() => /À toi/.test(document.querySelector("[data-testid=turn]")?.textContent ?? ""), null, { timeout: 120000 });
engines.add(await p.evaluate(() => document.body.dataset.voiceEngine));
console.log("moteur de voix :", [...engines].join(","));
if (engines.size !== 1 || !(engines.has("piper") || engines.has("gemini"))) fail(`moteur(s) de voix : ${[...engines]}`);
const real = errors.filter((e) => !/favicon/.test(e));
if (real.length) fail(real.join(" | "));
console.log("même voix naturelle pendant toute la séance ; aucune erreur (CSP comprise)");
console.log("VOIX NATURELLE : SUCCÈS");
await b.close();
