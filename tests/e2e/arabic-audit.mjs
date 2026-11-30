// Audit : avec la langue arabe, relève tout texte visible encore en français (lettres latines).
// Usage : BASE=… node tests/e2e/arabic-audit.mjs   (code de sortie 1 s'il reste du français)
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const B = process.env.BASE ?? "http://localhost:3000";
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(() => { window.__ostadFast = true; });
await ctx.addCookies([{ name: "ostad_lang", value: process.env.LANG_UI ?? "ar", url: B }]);
const p = await ctx.newPage(); p.setDefaultTimeout(40000);
const found = new Map();
// Mots latins tolérés : noms propres, sigles, chiffres, unités.
const OK = /^(Ostad|IA|AI|FR|AR|Darija|AP|\dAP|[0-9]+AP|PDF|CSV|e-?mail|Email|OK|MAD|DH|Piper|MIT|CC|BY|SA|SIWIS|UPMC|MaryTTS|Natural|Microsoft|Denise|Netlify|Gemini|Google|x|×|JSON|scrypt|siwis|upmc|Pierre|BY-SA|Yasmine|parent@exemple\.ma|parent|exemple\.ma|WebP|JPEG|PNG)$/i;
async function scan(label) {
  await p.waitForTimeout(400);
  const texts = await p.evaluate(() => {
    const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { const el = n.parentElement; if (!el || el.closest("script,style,noscript")) continue; const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden") continue; const t = n.textContent.trim(); if (t) out.push(t); }
    for (const el of document.querySelectorAll("input[placeholder],textarea[placeholder]")) out.push(el.getAttribute("placeholder"));
    for (const el of document.querySelectorAll("[aria-label],[title]")) { const v = el.getAttribute("aria-label") || el.getAttribute("title"); if (v) out.push(v); }
    for (const el of document.querySelectorAll("option")) out.push(el.textContent.trim());
    return out;
  });
  for (const t of texts) {
    const words = (t.match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’.-]+/g) ?? []).filter((w) => !OK.test(w));
    if (words.length) { const k = t.slice(0, 120); if (!found.has(k)) found.set(k, label); }
  }
}
await p.goto(B + "/"); await scan("accueil");
await p.goto(B + "/abonnements"); await scan("abonnements");
await p.goto(B + "/confidentialite"); await scan("confidentialité");
await p.goto(B + "/connexion"); await scan("connexion");
await p.goto(B + "/connexion?mode=signup"); await scan("inscription");
await p.fill("input[type=email]", `a${Date.now()}@example.com`); await p.fill("input[type=password]", "Motdepasse123");
for (const cb of await p.locator("input[type=checkbox]").all()) await cb.check();
await p.locator("form button[type=submit]").first().click({ force: true }); await p.waitForURL(/famille/); await scan("famille (vide)");
await p.locator("form input").first().fill("Yasmine"); await p.locator("form button[type=submit], form button").last().click();
await p.waitForTimeout(1500); await scan("famille (avec enfant)");
const childId = await p.evaluate(async () => (await (await fetch("/api/children")).json()).children[0].id);
await p.goto(B + `/famille/${childId}`); await scan("tableau de bord parents");
await p.goto(B + `/classe/${childId}`); await scan("choix du professeur");
await p.locator(".choose-card button").first().click(); await p.waitForTimeout(800); await scan("espace enfant");
await p.locator(".mode-card2 button").last().click(); await p.waitForTimeout(600); await scan("leçons par niveau");
for (const g of [1, 2, 3, 4]) { await p.locator(".level-tab").nth(g - 1).click(); await scan(`leçons ${g}AP`); }
await p.locator(".level-tab").nth(2).click(); await p.locator("[data-testid=level-lesson] button").nth(3).click();
await p.waitForFunction(() => !!document.querySelector("[data-testid=turn]") && !document.querySelector("[data-testid=turn]").textContent.includes("…"), null, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(1500); await scan("cours (multiplication)");
const idk = p.locator(".answer-zone button").filter({ hasText: /أعرف|عرفت/ }); if (await idk.count()) { await idk.first().click(); await p.waitForTimeout(1500); await scan("correction guidée"); }
await p.goto(B + `/classe/${childId}?mode=homework`); await p.waitForTimeout(800); await scan("aide aux devoirs");
await p.goto(B + "/admin"); await scan("admin");
{ // essai sans compte, dans un contexte neuf
  const c2 = await b.newContext(); await c2.addCookies([{ name: "ostad_lang", value: process.env.LANG_UI ?? "ar", url: B }]);
  const q = await c2.newPage(); await q.goto(B + "/"); await q.locator("form[action='/api/demo'] button").click({ force: true }); await q.waitForURL(/classe/);
  const keep = p; globalThis.__p = q; await (async () => { const old = p; })();
  const texts = await q.evaluate(() => [...document.querySelectorAll("main *")].filter((e) => e.children.length === 0).map((e) => e.textContent.trim()).filter(Boolean));
  for (const t of texts) { const words = (t.match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’.-]+/g) ?? []).filter((w) => !OK.test(w)); if (words.length && !found.has(t.slice(0, 120))) found.set(t.slice(0, 120), "essai : choix de l'année"); }
}
console.log(`${found.size} texte(s) encore en français :`);
for (const [t, where] of found) console.log(`  [${where}] ${t}`);
await b.close();
process.exit(found.size ? 1 : 0);
