/** Échange libre RÉEL (micro) : LIVE=1 npx vitest run --config vitest.live.config.ts tests/live/converse.live.test.ts */
import { describe, it, expect } from "vitest";
import { converseWithChild, type DialogLine } from "@/lib/ai/tutorAi";
import { activeProvider } from "@/lib/ai/client";
import { getSkill } from "@/curriculum/ma/program";
import { generateExercise, independentSolve } from "@/engine/exercises";

const ex = generateExercise("ma.math.mul.by_1digit", "mul_1digit", 2, 5);
const skill = getSkill("ma.math.mul.by_1digit");
const ans = independentSolve(ex.generator, ex.data)!;
const value = ans.kind === "integer" ? ans.value : -1;
const history: DialogLine[] = [{ role: "tutor", text: ex.prompt.fr }, { role: "child", text: String(value + 10) }, { role: "tutor", text: "Pas tout à fait. Regarde d'abord les unités." }];

describe.runIf(process.env.LIVE === "1" && activeProvider())("échange libre réel", () => {
  const cases: [string, "fr" | "ar" | "darija", string][] = [
    [`euh je crois que ça fait ${value} non`, "fr", "answer"],
    ["j'ai pas compris pourquoi on commence par la droite", "fr", "question|stuck|chat"],
    ["ma maîtresse elle fait pas comme ça elle", "fr", "chat|question|stuck|off_topic"],
    ["ما فهمتش كيفاش ندير الاحتفاظ", "darija", "stuck|question|chat"],
    ["tu aimes le foot", "fr", "off_topic|chat"],
  ];
  for (const [text, lang, want] of cases) it(`« ${text} »`, async () => {
    const r = await converseWithChild({ text, lang, history, exercise: ex, skill });
    console.log(JSON.stringify({ text, intent: r.intent, answer: r.answer, reply: r.reply, source: r.source, rejected: r.rejected, ms: r.ai?.latencyMs }));
    expect(new RegExp(`^(${want})$`).test(r.intent), r.intent).toBe(true);
    if (r.intent === "answer") expect(r.answer).toContain(String(value));
    else if (r.reply) expect(r.reply).not.toMatch(new RegExp(`(^|\\D)${value}(\\D|$)`));
  }, 40000);
});
