/**
 * Validation des réponses générées par le LLM.
 * Règle centrale : le LLM n'a pas le droit d'introduire un nombre qui ne figure pas
 * dans le contexte vérifié (énoncé, étapes calculées par le moteur). S'il le fait,
 * sa réponse est rejetée et remplacée par un texte déterministe.
 * Il n'a pas non plus le droit de donner la réponse d'un exercice en cours.
 */
import { outputIsSafe } from "@/lib/safety/filter";

const AR = "٠١٢٣٤٥٦٧٨٩";
export function extractNumbers(text: string): number[] {
  const norm = text.replace(/[٠-٩]/g, (c) => String(AR.indexOf(c)));
  return (norm.match(/\d+/g) ?? []).map(Number);
}

export interface GuardContext {
  allowedNumbers: number[];
  /** Réponse de l'exercice en cours, à ne pas divulguer. */
  hiddenAnswer?: number[];
}

export function validateTutorText(text: string, ctx: GuardContext): { ok: boolean; reason?: string } {
  const safe = outputIsSafe(text);
  if (!safe.ok) return safe;
  const allowed = new Set([...ctx.allowedNumbers, 0, 1, 2, 3, 10]);
  for (const n of extractNumbers(text)) {
    if (ctx.hiddenAnswer?.includes(n) && !ctx.allowedNumbers.includes(n)) return { ok: false, reason: `divulgue la réponse ${n}` };
    if (!allowed.has(n)) return { ok: false, reason: `nombre non vérifié : ${n}` };
  }
  return { ok: true };
}
