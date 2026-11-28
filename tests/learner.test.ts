import { describe, it, expect } from "vitest";
import { MA_PRIMARY } from "@/curriculum/ma/program";
import { emptyState, updateState, level, topoSort, prerequisitesToProbe, pickNext, MASTERY, type Model } from "@/engine/learner";
import { startPlacement, nextPlacementSkill, recordPlacement, finishPlacement, buildStudyPlan } from "@/engine/placement";

const skills = MA_PRIMARY.skills;
const now = new Date("2026-11-27T10:00:00Z");
const mastered = (id: string) => ({ ...emptyState(id), pKnown: 0.95, attempts: 5, source: "practice" as const, nextReview: "2099-01-01T00:00:00Z" });

describe("BKT et répétition espacée", () => {
  it("la maîtrise monte avec les réussites, baisse avec les échecs", () => {
    let s = emptyState("k");
    for (let i = 0; i < 6; i++) s = updateState(s, true, now);
    expect(s.pKnown).toBeGreaterThan(MASTERY);
    const after = updateState(s, false, now);
    expect(after.pKnown).toBeLessThan(s.pKnown);
  });
  it("une réussite avec indices vaut moins qu'une réussite seule", () => {
    const a = updateState(emptyState("k"), true, now, { hintsUsed: 0 });
    const b = updateState(emptyState("k"), true, now, { hintsUsed: 2 });
    expect(a.pKnown).toBeGreaterThan(b.pKnown);
  });
  it("intervalles de révision croissants, recul en cas d'échec, erreurs mémorisées", () => {
    let s = emptyState("k");
    const gaps: number[] = [];
    for (let i = 0; i < 5; i++) { s = updateState(s, true, now); gaps.push(+new Date(s.nextReview!) - +now); }
    expect(gaps).toEqual([...gaps].sort((x, y) => x - y));
    const f = updateState(s, false, now, { misconception: "forgot_carry" });
    expect(f.box).toBeLessThan(s.box);
    expect(f.errors.forgot_carry).toBe(1);
  });
});

describe("graphe de compétences", () => {
  it("pas de cycle, prérequis existants, ordre respecté", () => {
    const ids = new Set(skills.map((s) => s.id));
    for (const s of skills) for (const p of s.prerequisites) expect(ids.has(p), `${s.id} -> ${p}`).toBe(true);
    const order = topoSort(skills).map((s) => s.id);
    for (const s of skills) for (const p of s.prerequisites) expect(order.indexOf(p)).toBeLessThan(order.indexOf(s.id));
  });
  it("division échouée : on sonde d'abord les prérequis directs (partage équitable, tables)", () => {
    expect(prerequisitesToProbe("ma.math.div.exact", skills, {})).toEqual(["ma.math.div.fair_share", "ma.math.mul.tables"]);
    // le partage équitable dépend lui-même de la multiplication et de la soustraction
    expect(prerequisitesToProbe("ma.math.div.fair_share", skills, {})).toEqual(["ma.math.mul.meaning", "ma.math.sub.no_borrow"]);
  });
  it("une maîtrise inférée est re-vérifiée ; une maîtrise prouvée par la pratique ne l'est pas", () => {
    const inferred: Model = { "ma.math.mul.tables": { ...mastered("ma.math.mul.tables"), source: "placement" } };
    expect(prerequisitesToProbe("ma.math.div.exact", skills, inferred)).toContain("ma.math.mul.tables");
    const proven: Model = { "ma.math.mul.tables": { ...mastered("ma.math.mul.tables"), streak: 4 } };
    expect(prerequisitesToProbe("ma.math.div.exact", skills, proven)).not.toContain("ma.math.mul.tables");
  });
  it("le suspect issu du diagnostic passe en premier, s'il est un ancêtre", () => {
    expect(prerequisitesToProbe("ma.math.div.exact", skills, {}, "ma.math.mul.meaning")[0]).toBe("ma.math.mul.meaning");
    expect(prerequisitesToProbe("ma.math.div.exact", skills, {}, "ma.math.frac.unit")).not.toContain("ma.math.frac.unit");
  });
  it("pickNext ne propose jamais une notion dont les bases ne sont pas acquises", () => {
    const n = pickNext(skills, {}, now, 3)!;
    expect(skills.find((s) => s.id === n.skillId)!.prerequisites).toEqual([]);
    expect(n.reason).toBe("remediation");
  });
  it("pickNext privilégie la révision due", () => {
    const model: Model = { "ma.math.add.no_carry": { ...mastered("ma.math.add.no_carry"), nextReview: "2026-11-01T00:00:00Z" } };
    expect(pickNext(skills, model, now, 3)).toEqual({ skillId: "ma.math.add.no_carry", reason: "review" });
  });
});

describe("évaluation initiale adaptative", () => {
  const simulate = (knows: (id: string) => boolean, grade = 3) => {
    let st = startPlacement(grade);
    let id: string | null;
    let n = 0;
    while ((id = nextPlacementSkill(st, skills)) && n++ < 50) st = recordPlacement(st, id, knows(id), skills);
    return { st, rep: finishPlacement(st, skills, now) };
  };
  it("élève fort : peu de questions, tout maîtrisé", () => {
    const { st, rep } = simulate(() => true);
    expect(st.itemsAsked).toBeLessThanOrEqual(14);
    expect(rep.gaps).toEqual([]);
    expect(rep.mastered.length).toBeGreaterThan(5);
  });
  it("lacune en tables : détectée, et ses dépendances marquées à travailler", () => {
    const { rep } = simulate((id) => !id.includes("mul.tables") && !id.includes("div") && !id.includes("mul.by_1digit"));
    expect(rep.gaps).toContain("ma.math.mul.tables");
    expect(rep.mastered).toContain("ma.math.add.no_carry");
  });
  it("le parcours suit l'ordre des prérequis et contient des révisions", () => {
    const { rep } = simulate((id) => id.includes("add") || id.includes("compare"));
    const plan = buildStudyPlan(skills, rep.model, 3, 10, 3);
    expect(plan).toHaveLength(10);
    const flat = plan.flatMap((w) => w.sessions.filter((x) => x.focus !== "Révision de la semaine").flatMap((x) => x.skills));
    expect(flat.indexOf("ma.math.mul.meaning")).toBeLessThan(flat.indexOf("ma.math.mul.tables"));
    expect(plan[0].sessions.some((x) => x.focus === "Révision de la semaine")).toBe(true);
    expect(level(rep.model["ma.math.add.no_carry"])).toBe("mastered");
  });
});
