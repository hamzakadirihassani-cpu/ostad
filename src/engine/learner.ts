/**
 * Modèle de l'apprenant, indépendant du LLM.
 * - Bayesian Knowledge Tracing (BKT) pour estimer la maîtrise de chaque compétence.
 * - Boîtes de Leitner pour la répétition espacée.
 * - Diagnostic des prérequis manquants en parcourant le graphe de compétences.
 */
import type { Skill } from "@/curriculum/types";

export interface SkillState {
  skillId: string;
  pKnown: number;
  attempts: number;
  correct: number;
  streak: number;
  errors: Record<string, number>;
  lastPracticed: string | null;
  box: number;
  nextReview: string | null;
  /** Origine de l'estimation : pratique réelle ou inférée (évaluation initiale). */
  source: "practice" | "placement" | "none";
}

export const BKT = { pInit: 0.2, pLearn: 0.15, pSlip: 0.1, pGuess: 0.2 } as const;
export const MASTERY = 0.9;
export const FRAGILE = 0.55;
/** Intervalles (jours) des boîtes de Leitner. */
export const BOX_INTERVALS = [0, 1, 2, 4, 7, 15, 30];

export function emptyState(skillId: string): SkillState {
  return { skillId, pKnown: BKT.pInit, attempts: 0, correct: 0, streak: 0, errors: {}, lastPracticed: null, box: 0, nextReview: null, source: "none" };
}

/** Mise à jour bayésienne après une tentative. `hintsUsed` réduit le crédit d'une bonne réponse. */
export function updateState(s: SkillState, correct: boolean, now: Date, opts: { hintsUsed?: number; misconception?: string } = {}): SkillState {
  const { pSlip, pGuess, pLearn } = BKT;
  const hints = opts.hintsUsed ?? 0;
  // Une réponse trouvée après des indices compte comme une observation plus faible.
  const effGuess = correct ? Math.min(0.9, pGuess + 0.25 * hints) : pGuess;
  const prior = s.pKnown;
  const posterior = correct
    ? (prior * (1 - pSlip)) / (prior * (1 - pSlip) + (1 - prior) * effGuess)
    : (prior * pSlip) / (prior * pSlip + (1 - prior) * (1 - effGuess));
  const pKnown = clamp(posterior + (1 - posterior) * pLearn, 0.01, 0.995);

  const fullCredit = correct && hints === 0;
  const box = fullCredit ? Math.min(s.box + 1, BOX_INTERVALS.length - 1) : correct ? s.box : Math.max(1, s.box - 2);
  const next = new Date(now.getTime() + BOX_INTERVALS[box] * 86400000);
  const errors = { ...s.errors };
  if (!correct && opts.misconception) errors[opts.misconception] = (errors[opts.misconception] ?? 0) + 1;

  return {
    ...s,
    pKnown,
    attempts: s.attempts + 1,
    correct: s.correct + (correct ? 1 : 0),
    streak: correct ? s.streak + 1 : 0,
    errors,
    lastPracticed: now.toISOString(),
    box,
    nextReview: next.toISOString(),
    source: "practice",
  };
}

export type MasteryLevel = "mastered" | "fragile" | "gap" | "unknown";
export function level(s: SkillState | undefined): MasteryLevel {
  if (!s || (s.attempts === 0 && s.source === "none")) return "unknown";
  if (s.pKnown >= MASTERY) return "mastered";
  if (s.pKnown >= FRAGILE) return "fragile";
  return "gap";
}

export function difficultyFor(s: SkillState): 1 | 2 | 3 {
  if (s.pKnown < 0.45) return 1;
  if (s.pKnown < 0.8) return 2;
  return 3;
}

export type Model = Record<string, SkillState>;

/** Tri topologique : prérequis avant compétences dépendantes. */
export function topoSort(skills: Skill[]): Skill[] {
  const byId = new Map(skills.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const out: Skill[] = [];
  const visit = (s: Skill, stack: Set<string>) => {
    if (seen.has(s.id)) return;
    if (stack.has(s.id)) throw new Error(`Cycle dans le graphe : ${s.id}`);
    stack.add(s.id);
    for (const p of s.prerequisites) { const ps = byId.get(p); if (ps) visit(ps, stack); }
    stack.delete(s.id);
    seen.add(s.id);
    out.push(s);
  };
  [...skills].sort((a, b) => a.grade - b.grade).forEach((s) => visit(s, new Set()));
  return out;
}

/**
 * Lorsqu'un enfant échoue, on cherche la compétence réellement manquante.
 * Comme un bon professeur, on vérifie d'abord les prérequis DIRECTS (la récursion
 * se fait naturellement : si un prérequis est enseigné et échoue à son tour, on
 * sonde ses propres prérequis). Une maîtrise seulement inférée (évaluation initiale)
 * ou fragile n'est pas une preuve : on la re-vérifie. Le suspect désigné par le
 * diagnostic d'erreur passe en tête, même s'il est estimé maîtrisé, à condition
 * d'être un ancêtre de la compétence.
 */
export function prerequisitesToProbe(skillId: string, skills: Skill[], model: Model, suspect?: string): string[] {
  const byId = new Map(skills.map((s) => [s.id, s]));
  const provenByPractice = (id: string) => level(model[id]) === "mastered" && model[id].source === "practice" && model[id].streak >= 2;
  const direct = (byId.get(skillId)?.prerequisites ?? []).filter((p) => byId.has(p) && !provenByPractice(p));
  const ancestors = new Set<string>();
  const walk = (id: string) => byId.get(id)?.prerequisites.forEach((p) => { if (!ancestors.has(p)) { ancestors.add(p); walk(p); } });
  walk(skillId);
  const out = [...direct];
  if (suspect && ancestors.has(suspect)) {
    const i = out.indexOf(suspect);
    if (i >= 0) out.splice(i, 1);
    out.unshift(suspect);
  }
  return out;
}

/** Règle de déclenchement du diagnostic : 2 échecs consécutifs ou maîtrise qui s'effondre. */
export function shouldDiagnose(s: SkillState, recentResults: boolean[]): boolean {
  const last2 = recentResults.slice(-2);
  return (last2.length === 2 && last2.every((r) => !r)) || (s.attempts >= 3 && s.pKnown < 0.3);
}

export interface NextActivity {
  skillId: string;
  reason: "review" | "frontier" | "remediation" | "consolidate";
}

/**
 * Choix de la prochaine compétence à travailler :
 * 1) révisions dues (répétition espacée), 2) frontière (prérequis maîtrisés),
 * jamais une compétence dont les bases ne sont pas acquises.
 */
export function pickNext(skills: Skill[], model: Model, now: Date, targetGrade: number, exclude: string[] = []): NextActivity | null {
  const ordered = topoSort(skills).filter((s) => s.grade <= targetGrade && !exclude.includes(s.id));
  const due = ordered
    .filter((s) => level(model[s.id]) === "mastered" && model[s.id].nextReview && new Date(model[s.id].nextReview!) <= now)
    .sort((a, b) => +new Date(model[a.id].nextReview!) - +new Date(model[b.id].nextReview!));
  if (due.length) return { skillId: due[0].id, reason: "review" };

  const ready = ordered.filter((s) => level(model[s.id]) !== "mastered" && s.prerequisites.every((p) => level(model[p]) === "mastered" || !skills.some((k) => k.id === p)));
  if (!ready.length) return null;
  // Priorité : remédiation des années antérieures, puis compétences fragiles, puis nouvelles.
  const below = ready.find((s) => s.grade < targetGrade);
  if (below) return { skillId: below.id, reason: "remediation" };
  const fragile = ready.find((s) => level(model[s.id]) === "fragile");
  if (fragile) return { skillId: fragile.id, reason: "consolidate" };
  return { skillId: ready[0].id, reason: "frontier" };
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
