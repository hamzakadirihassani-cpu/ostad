/** Réactions RÉELLES aux réponses : LIVE=1 npx vitest run --config vitest.live.config.ts tests/live/react.live.test.ts */
import { describe, it, expect } from "vitest";
import { reactToAnswer } from "@/lib/ai/tutorAi";
import { activeProvider } from "@/lib/ai/client";
import { generateExercise, independentSolve, diagnoseError } from "@/engine/exercises";

const ex = generateExercise("ma.math.mul.tables", "mul_tables", 2, 9);
const v = (independentSolve(ex.generator, ex.data) as { value: number }).value;
const { a, b } = ex.data;
const mis = diagnoseError(ex, { kind: "integer", value: a + b })!;

describe.runIf(process.env.LIVE === "1" && activeProvider())("réactions réelles", () => {
  const cases: [string, Parameters<typeof reactToAnswer>[0]][] = [
    ["juste, 1re fois", { lang: "fr", history: [{ role: "tutor", text: ex.prompt.fr }], exercise: ex, childText: String(v), correct: true, next: ["Exercice suivant : combien font 7 × 6 ?"], streak: 1 }],
    ["juste après une erreur", { lang: "fr", history: [{ role: "tutor", text: ex.prompt.fr }, { role: "child", text: String(a + b) }, { role: "tutor", text: "Tu as additionné. Pense aux paquets." }], exercise: ex, childText: `ah c'est ${v}`, correct: true, next: ["On continue."], streak: 1 }],
    ["série de 3", { lang: "fr", history: [], exercise: ex, childText: String(v), correct: true, next: [], streak: 3 }],
    ["faux : addition au lieu de ×", { lang: "fr", history: [{ role: "tutor", text: ex.prompt.fr }], exercise: ex, childText: String(a + b), correct: false, misconception: mis.label.fr, next: [`💡 ${ex.hints[0].fr}`], streak: 0 }],
    ["faux en darija", { lang: "darija", history: [{ role: "tutor", text: ex.prompt.ar! }], exercise: ex, childText: String(a + b), correct: false, misconception: mis.label.ar, next: [`💡 ${ex.hints[0].ar}`], streak: 0 }],
  ];
  for (const [name, ctx] of cases) it(name, async () => {
    const r = await reactToAnswer(ctx);
    console.log(JSON.stringify({ name, exercise: ex.prompt.fr, text: r.text, rejected: r.rejected, ms: r.ai?.latencyMs, model: r.ai?.model, out: r.ai?.outputTokens }));
    expect(r.text).toBeTruthy();
    if (!ctx.correct) expect(r.text!).not.toMatch(new RegExp(`(^|\\D)${v}(\\D|$)`));
  }, 30000);
});
