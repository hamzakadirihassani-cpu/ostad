import { describe, it, expect } from "vitest";
import { MA_PRIMARY } from "@/curriculum/ma/program";
import { createSession, tutorStep, type Session } from "@/engine/tutor";
import { emptyState, type Model } from "@/engine/learner";
import { independentSolve, type Answer } from "@/engine/exercises";

const skills = MA_PRIMARY.skills;
const t0 = new Date("2026-11-27T10:00:00Z");
const fmt = (a: Answer) => a.kind === "integer" ? String(a.value) : a.kind === "qr" ? `${a.quotient} reste ${a.remainder}` : a.kind === "fraction" ? `${a.num}/${a.den}` : String(a.value);
const right = (s: Session) => fmt(independentSolve(s.exercise!.generator, s.exercise!.data)!);
const wrong = (s: Session) => {
  const a = independentSolve(s.exercise!.generator, s.exercise!.data)!;
  if (a.kind === "integer") return String(a.value + 1);
  if (a.kind === "qr") return `${a.quotient + 1} reste 0`;
  if (a.kind === "fraction") return `${a.den}/${a.num}`;
  if (a.kind === "pick") return String(a.value + 1);
  return a.value === "<" ? ">" : "<";
};
const all = (except: string[] = []): Model => Object.fromEntries(skills.filter((s) => !except.includes(s.id)).map((s) => [s.id, { ...emptyState(s.id), pKnown: 0.95, attempts: 4, source: "placement" as const, nextReview: "2099-01-01T00:00:00Z" }]));

function run(session: Session, model: Model, policy: (s: Session) => string, steps: number, minuteStep = 0.2) {
  let s = session, m = model; const events: string[] = []; const texts: string[] = [];
  let now = new Date(t0);
  let r = tutorStep(s, m, { type: "start" }, skills, now);
  s = r.session; m = r.model; r.events.forEach((e) => events.push(e.type)); r.messages.forEach((x) => texts.push(x.text));
  for (let i = 0; i < steps && s.phase === "running"; i++) {
    now = new Date(now.getTime() + minuteStep * 60000);
    r = tutorStep(s, m, { type: "answer", text: policy(s) }, skills, now);
    s = r.session; m = r.model; r.events.forEach((e) => events.push(JSON.stringify(e))); r.messages.forEach((x) => texts.push(x.text));
  }
  return { s, m, events, texts };
}

describe("séance de cours", () => {
  it("se présente comme IA, explique, puis propose un exercice vérifié", () => {
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "fr", grade: 3, maxMinutes: 30, now: t0, seed: 1 });
    const r = tutorStep(s, {}, { type: "start" }, skills, t0);
    expect(r.messages[0].text).toMatch(/intelligence artificielle/);
    expect(r.messages.some((x) => x.kind === "explain")).toBe(true);
    expect(r.messages.at(-1)!.kind).toBe("exercise");
    expect(r.session.exercise).not.toBeNull();
  });

  it("enfant qui réussit : maîtrise puis passage à la notion suivante, sans sauter les prérequis", () => {
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "fr", grade: 3, maxMinutes: 60, now: t0, seed: 3 });
    const { s: end, events } = run(s, {}, right, 60);
    expect(events.filter((e) => e.includes("skill_mastered")).length).toBeGreaterThanOrEqual(3);
    const order = end.practiced;
    const idx = (id: string) => order.indexOf(id);
    for (const id of order) for (const p of skills.find((k) => k.id === id)!.prerequisites) if (idx(p) >= 0) expect(idx(p)).toBeLessThan(idx(id));
  });

  it("échelle d'indices : 2 indices, puis correction détaillée et nouvel exercice (jamais la réponse d'emblée)", () => {
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "fr", grade: 1, maxMinutes: 60, now: t0, seed: 5 });
    let r = tutorStep(s, {}, { type: "start" }, skills, t0);
    const firstEx = r.session.exercise!.id;
    r = tutorStep(r.session, r.model, { type: "answer", text: wrong(r.session) }, skills, t0);
    expect(r.messages.some((x) => x.kind === "hint")).toBe(true);
    expect(r.messages.some((x) => x.steps)).toBe(false);
    expect(r.session.exercise!.id).toBe(firstEx);
    r = tutorStep(r.session, r.model, { type: "answer", text: wrong(r.session) }, skills, t0);
    expect(r.session.exercise!.id).toBe(firstEx);
    r = tutorStep(r.session, r.model, { type: "answer", text: wrong(r.session) }, skills, t0);
    expect(r.messages.some((x) => x.steps && x.steps.length > 0)).toBe(true);
    expect(r.session.exercise!.id).not.toBe(firstEx);
  });

  it("scénario division : l'enfant ne connaît pas ses tables → le tuteur trouve la vraie lacune et l'enseigne", () => {
    // Le modèle croit les tables acquises (ex. évaluation trop optimiste) ; il reste la division à apprendre.
    const model = all(["ma.math.div.exact", "ma.math.div.remainder", "ma.math.mul.by_1digit", "ma.math.frac.unit"]);
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "fr", grade: 3, maxMinutes: 60, now: t0, seed: 11 });
    const knowsTables = (sess: Session) => (sess.skillId === "ma.math.mul.tables" || sess.skillId === "ma.math.div.exact") ? wrong(sess) : right(sess);
    // Forcer le démarrage sur la division : on exclut fractions/multiplication posée en les marquant acquis
    model["ma.math.frac.unit"] = { ...emptyState("ma.math.frac.unit"), pKnown: 0.95, attempts: 4, source: "placement", nextReview: "2099-01-01T00:00:00Z" };
    model["ma.math.mul.by_1digit"] = { ...model["ma.math.frac.unit"], skillId: "ma.math.mul.by_1digit" };
    const { events, s: end } = run(s, model, knowsTables, 12);
    const diag = events.find((e) => e.includes("diagnosis_started"));
    expect(diag).toBeDefined();
    expect(diag).toContain("ma.math.mul.tables");
    const gap = events.find((e) => e.includes("gap_found"));
    expect(gap).toContain("ma.math.mul.tables");
    expect(end.skillId).toBe("ma.math.mul.tables");
    expect(end.returnStack).toContain("ma.math.div.exact");
  });

  it("base solide au sondage : retour à la notion avec une autre explication", () => {
    const model = all(["ma.math.div.exact", "ma.math.div.remainder", "ma.math.frac.unit", "ma.math.mul.by_1digit"]);
    model["ma.math.frac.unit"] = { ...model["ma.math.add.carry"], skillId: "ma.math.frac.unit" };
    model["ma.math.mul.by_1digit"] = { ...model["ma.math.add.carry"], skillId: "ma.math.mul.by_1digit" };
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "fr", grade: 3, maxMinutes: 60, now: t0, seed: 13 });
    let failures = 0;
    const policy = (sess: Session) => (sess.skillId === "ma.math.div.exact" && failures++ < 6 ? wrong(sess) : right(sess));
    const { events, texts } = run(s, model, policy, 14);
    expect(events.some((e) => e.includes("diagnosis_started"))).toBe(true);
    expect(texts.some((t) => t.includes("Cette base est solide"))).toBe(true);
    expect(events.some((e) => e.includes("gap_found"))).toBe(false);
  });

  it("respecte la durée maximale fixée par les parents", () => {
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "fr", grade: 3, maxMinutes: 2, now: t0, seed: 2 });
    const { s: end, texts } = run(s, {}, right, 50, 0.5);
    expect(end.phase).toBe("ended");
    expect(texts.some((t) => t.includes("temps prévu"))).toBe(true);
    expect(texts.at(-1)).toMatch(/Bilan/);
  });

  it("darija : explications en darija (écriture arabe), énoncés dans la langue officielle (arabe)", () => {
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "darija", grade: 3, maxMinutes: 30, now: t0, seed: 1 });
    const r = tutorStep(s, {}, { type: "start" }, skills, t0);
    expect(r.messages[0].text).toContain("غادي نخدمو");
    expect(r.messages.at(-1)!.text).toMatch(/[؀-ۿ]/);
  });

  it("« je ne sais pas » déclenche la correction sans pénaliser plus qu'un échec", () => {
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "fr", grade: 1, maxMinutes: 30, now: t0, seed: 9 });
    let r = tutorStep(s, {}, { type: "start" }, skills, t0);
    r = tutorStep(r.session, r.model, { type: "answer", text: "je sais pas" }, skills, t0);
    expect(r.messages.some((x) => x.steps)).toBe(true);
  });

  it("réponse illisible : redemande sans compter d'erreur", () => {
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "fr", grade: 1, maxMinutes: 30, now: t0, seed: 9 });
    let r = tutorStep(s, {}, { type: "start" }, skills, t0);
    r = tutorStep(r.session, r.model, { type: "answer", text: "banane" }, skills, t0);
    expect(r.session.attempts).toHaveLength(0);
    expect(r.messages.at(-1)!.text).toMatch(/pas compris/);
  });
});

describe("évaluation initiale", () => {
  it("se termine, produit le bilan et un modèle", () => {
    const s = createSession({ id: "p", childId: "c", mode: "placement", lang: "fr", grade: 3, maxMinutes: 30, now: t0, seed: 4 });
    const { s: end, events, m } = run(s, {}, (x) => (x.skillId?.includes("div") ? "je ne sais pas" : right(x)), 30);
    expect(end.phase).toBe("ended");
    const done = events.find((e) => e.includes("placement_done"))!;
    expect(done).toContain("gaps");
    expect(Object.keys(m).length).toBeGreaterThan(5);
    expect(end.attempts.length).toBeLessThanOrEqual(14);
  });
});

describe("l'explication ne donne jamais la réponse de l'exercice", () => {
  it("aucun exercice proposé ne reprend l'exemple chiffré de l'explication (toutes compétences, 300 séances)", async () => {
    const { reusesExplanationExample } = await import("@/engine/tutor");
    for (let seed = 1; seed <= 300; seed++) for (const g of [1, 3, 4]) {
      const s = createSession({ id: "x", childId: "c", mode: "lesson", lang: "fr", grade: g, maxMinutes: 30, now: t0, seed });
      const r = tutorStep(s, {}, { type: "start" }, skills, t0);
      const skill = skills.find((k) => k.id === r.session.skillId)!;
      expect(reusesExplanationExample(r.session.exercise!, skill)).toBe(false);
    }
    // le cas qui a révélé le défaut : 42 ÷ 6 est bien reconnu comme l'exemple
    const div = skills.find((k) => k.id === "ma.math.div.exact")!;
    expect(reusesExplanationExample({ data: { a: 42, b: 6 } } as never, div)).toBe(true);
  });
});
