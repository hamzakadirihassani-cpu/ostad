/**
 * Évaluation initiale adaptative et bienveillante (pas un diagnostic médical ou psychologique).
 * Principe : réussite d'une compétence ⇒ ses prérequis sont inférés acquis ;
 * échec ⇒ on descend vers ses prérequis. 1 à 2 items par compétence, 14 items max.
 */
import type { Skill } from "@/curriculum/types";
import { emptyState, level, topoSort, type MasteryLevel, type Model } from "./learner";

export interface PlacementState {
  grade: number;
  answers: Record<string, boolean[]>;
  inferred: Record<string, MasteryLevel>;
  itemsAsked: number;
  maxItems: number;
}

export function startPlacement(grade: number, maxItems = 14): PlacementState {
  return { grade, answers: {}, inferred: {}, itemsAsked: 0, maxItems };
}

function ancestors(id: string, byId: Map<string, Skill>, acc = new Set<string>()): Set<string> {
  for (const p of byId.get(id)?.prerequisites ?? []) {
    if (!acc.has(p)) { acc.add(p); ancestors(p, byId, acc); }
  }
  return acc;
}
function descendants(id: string, skills: Skill[]): Set<string> {
  const out = new Set<string>();
  let frontier = [id];
  while (frontier.length) {
    const next: string[] = [];
    for (const f of frontier) for (const s of skills) if (s.prerequisites.includes(f) && !out.has(s.id)) { out.add(s.id); next.push(s.id); }
    frontier = next;
  }
  return out;
}

function statusOf(st: PlacementState, id: string): MasteryLevel | "pending" {
  if (st.inferred[id]) return st.inferred[id];
  const a = st.answers[id];
  if (!a?.length) return "unknown";
  if (a.length === 1) return "pending"; // un seul item : on confirme par un second
  const ok = a.filter(Boolean).length;
  return ok === 2 ? "mastered" : ok === 1 ? "fragile" : "gap";
}

export function nextPlacementSkill(st: PlacementState, skills: Skill[]): string | null {
  if (st.itemsAsked >= st.maxItems) return null;
  const pool = topoSort(skills).filter((s) => s.grade <= st.grade);
  const pending = pool.find((s) => statusOf(st, s.id) === "pending");
  if (pending) return pending.id;
  const unknown = pool.filter((s) => statusOf(st, s.id) === "unknown");
  if (!unknown.length) return null;
  // Priorité aux compétences de l'année visée (on commence « au niveau »), puis au milieu de l'ordre.
  const atGrade = unknown.filter((s) => s.grade === st.grade);
  const list = atGrade.length ? atGrade : unknown;
  return list[Math.floor((list.length - 1) / 2)].id;
}

export function recordPlacement(st: PlacementState, skillId: string, correct: boolean, skills: Skill[]): PlacementState {
  const byId = new Map(skills.map((s) => [s.id, s]));
  const answers = { ...st.answers, [skillId]: [...(st.answers[skillId] ?? []), correct] };
  const next: PlacementState = { ...st, answers, inferred: { ...st.inferred }, itemsAsked: st.itemsAsked + 1 };
  const status = statusOf(next, skillId);
  if (status === "mastered") {
    for (const a of ancestors(skillId, byId)) if (!next.answers[a]?.length) next.inferred[a] = "mastered";
  } else if (status === "gap") {
    for (const d of descendants(skillId, skills)) if (!next.answers[d]?.length) next.inferred[d] = "gap";
  }
  return next;
}

export interface PlacementReport {
  mastered: string[];
  fragile: string[];
  gaps: string[];
  model: Model;
}

export function finishPlacement(st: PlacementState, skills: Skill[], now: Date): PlacementReport {
  const model: Model = {};
  const rep: PlacementReport = { mastered: [], fragile: [], gaps: [], model };
  const P = { mastered: 0.92, fragile: 0.6, gap: 0.15 } as const;
  for (const s of skills.filter((k) => k.grade <= st.grade)) {
    let stt = statusOf(st, s.id);
    if (stt === "pending") stt = st.answers[s.id][0] ? "fragile" : "gap";
    if (stt === "unknown") continue;
    const state = { ...emptyState(s.id), pKnown: P[stt], source: "placement" as const, nextReview: now.toISOString() };
    model[s.id] = state;
    (stt === "mastered" ? rep.mastered : stt === "fragile" ? rep.fragile : rep.gaps).push(s.id);
  }
  return rep;
}

export interface PlanWeek { week: number; sessions: { skills: string[]; focus: string }[] }

/** Parcours personnalisé sur plusieurs semaines, dans l'ordre des prérequis. */
export function buildStudyPlan(skills: Skill[], model: Model, grade: number, weeks = 4, perWeek = 3): PlanWeek[] {
  const todo = topoSort(skills).filter((s) => s.grade <= grade && level(model[s.id]) !== "mastered");
  const slots: { skills: string[]; focus: string }[] = [];
  for (const s of todo) {
    const isGap = level(model[s.id]) !== "fragile";
    const label = s.grade < grade ? "Remise à niveau" : isGap ? "Nouvelle notion" : "Consolidation";
    slots.push({ skills: [s.id], focus: label });
    if (isGap) slots.push({ skills: [s.id], focus: "Entraînement + vérification" });
  }
  const plan: PlanWeek[] = [];
  for (let w = 0; w < weeks; w++) {
    const sessions = slots.slice(w * perWeek, (w + 1) * perWeek);
    // Chaque fin de semaine : révision espacée de ce qui a été vu.
    if (sessions.length) {
      const seen = slots.slice(0, (w + 1) * perWeek).flatMap((x) => x.skills);
      sessions.push({ skills: [...new Set(seen)].slice(-3), focus: "Révision de la semaine" });
    }
    plan.push({ week: w + 1, sessions });
  }
  return plan;
}
