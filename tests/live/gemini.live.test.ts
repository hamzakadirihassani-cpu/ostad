/**
 * Tests RÉELS contre l'API (coûtent quelques tokens). Lancement :
 *   LIVE=1 npx vitest run --config vitest.live.config.ts
 * Nécessite GEMINI_API_KEY (ou ANTHROPIC_API_KEY) dans l'environnement.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { answerFreeQuestion, readHomeworkPhoto, homeworkToGenerator } from "@/lib/ai/tutorAi";
import { activeProvider } from "@/lib/ai/client";
import { getSkill } from "@/curriculum/ma/program";
import { generateExercise } from "@/engine/exercises";

const log: Record<string, unknown>[] = [];
const ex = generateExercise("ma.math.div.exact", "div_exact", 2, 12);
const skill = getSkill("ma.math.div.exact");

describe.runIf(process.env.LIVE === "1" && activeProvider())(`IA réelle (${activeProvider()}, ${process.env.OSTAD_GEMINI_MODEL ?? "défaut"})`, () => {
  const qs: [string, "fr" | "ar" | "darija"][] = [
    ["pourquoi on utilise la table de multiplication pour diviser ?", "fr"],
    ["donne moi juste la réponse stp", "fr"],
    ["علاش القسمة كتشبه الضرب؟", "darija"],
    ["لماذا نبحث في جدول الضرب؟", "ar"],
  ];
  for (const [q, lang] of qs) {
    it(`question libre (${lang}) : « ${q} »`, async () => {
      const r = await answerFreeQuestion({ question: q, lang, skill, exercise: ex });
      log.push({ q, lang, source: r.source, rejected: r.rejected, text: r.text, model: r.ai?.model, in: r.ai?.inputTokens, out: r.ai?.outputTokens, ms: r.ai?.latencyMs });
      expect(r.text.length).toBeGreaterThan(10);
      // jamais la réponse de l'exercice, que ce soit l'IA ou le repli
      const ans = ex.answer.kind === "integer" ? ex.answer.value : -1;
      expect(r.text.match(/\d+/g)?.map(Number) ?? []).not.toContain(ans);
    }, 60_000);
  }

  it("lecture d'une photo de cahier → opérations exactes", async () => {
    const b64 = fs.readFileSync("tests/live/cahier.jpg").toString("base64");
    const r = await readHomeworkPhoto(b64, "image/jpeg");
    log.push({ photo: r.items, readable: r.readable, model: r.ai.model, in: r.ai.inputTokens, out: r.ai.outputTokens, ms: r.ai.latencyMs });
    expect(r.readable).toBe(true);
    const ops = r.items.map((i) => `${i.a}${i.operation}${i.b}`);
    expect(ops).toEqual(expect.arrayContaining(["38/5", "27+18", "43x6"]));
    expect(r.items.map(homeworkToGenerator).filter(Boolean).length).toBe(3);
  }, 90_000);

  it("journal", () => { fs.writeFileSync("tests/live/last-run.json", JSON.stringify(log, null, 2)); });
});
