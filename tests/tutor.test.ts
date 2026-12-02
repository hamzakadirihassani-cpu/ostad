import { describe, it, expect } from "vitest";
import { MA_PRIMARY } from "@/curriculum/ma/program";
import { createSession, tutorStep, type Session } from "@/engine/tutor";
import { emptyState, type Model } from "@/engine/learner";
import { exerciseFromData, independentSolve, type Answer } from "@/engine/exercises";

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
/** Réponse juste à la petite question de la correction guidée en cours. */
const micro = (s: Session) => String(s.exercise!.guide![s.guide!.step].answer);
const all = (except: string[] = []): Model => Object.fromEntries(skills.filter((s) => !except.includes(s.id)).map((s) => [s.id, { ...emptyState(s.id), pKnown: 0.95, attempts: 4, source: "placement" as const, nextReview: "2099-01-01T00:00:00Z" }]));

function run(session: Session, model: Model, policy: (s: Session) => string, steps: number, minuteStep = 0.2) {
  let s = session, m = model; const events: string[] = []; const texts: string[] = [];
  let now = new Date(t0);
  let r = tutorStep(s, m, { type: "start" }, skills, now);
  s = r.session; m = r.model; r.events.forEach((e) => events.push(e.type)); r.messages.forEach((x) => texts.push(x.text));
  for (let i = 0; i < steps && s.phase === "running"; i++) {
    now = new Date(now.getTime() + minuteStep * 60000);
    // Une fois la solution affichée au tableau, l'enfant réécrit la bonne réponse (sinon on reste dessus).
    const solutionShown = !!s.retry && !!s.exercise && s.hintIndex >= s.exercise.hints.length;
    r = tutorStep(s, m, { type: "answer", text: s.guide ? micro(s) : solutionShown ? right(s) : policy(s) }, skills, now);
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

  it("échelle d'indices : 2 indices, puis correction détaillée ; nouvel exercice seulement après la bonne réponse", () => {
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
    expect(r.session.exercise!.id).toBe(firstEx); // réponse fausse : on ne passe pas à la suite
    expect(r.messages.at(-1)!.kind).toBe("exercise");
    r = tutorStep(r.session, r.model, { type: "answer", text: wrong(r.session) }, skills, t0);
    expect(r.session.exercise!.id).toBe(firstEx);
    expect(r.messages.some((x) => /Regarde bien la solution/.test(x.text))).toBe(true);
    r = tutorStep(r.session, r.model, { type: "answer", text: right(r.session) }, skills, t0);
    expect(r.session.exercise!.id).not.toBe(firstEx);
    expect(r.session.retry).toBeNull();
  });

  it("une réponse fausse ne crédite jamais la maîtrise, même corrigée ensuite", () => {
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "fr", grade: 1, maxMinutes: 60, now: t0, seed: 5 });
    let r = tutorStep(s, {}, { type: "start" }, skills, t0);
    const sk = r.session.exercise!.skillId;
    r = tutorStep(r.session, r.model, { type: "answer", text: "je ne sais pas" }, skills, t0);
    const pAfterFail = r.model[sk].pKnown;
    r = tutorStep(r.session, r.model, { type: "answer", text: right(r.session) }, skills, t0);
    expect(r.model[sk].pKnown).toBe(pAfterFail);
    expect(r.session.attempts.filter((a) => a.skillId === sk)).toHaveLength(1);
  });

  it("scénario division : l'enfant ne connaît pas ses tables → le tuteur trouve la vraie lacune et l'enseigne", () => {
    // Le modèle croit les tables acquises (ex. évaluation trop optimiste) ; il reste la division à apprendre.
    const model = all(["ma.math.div.exact", "ma.math.div.remainder", "ma.math.mul.by_1digit", "ma.math.frac.unit"]);
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "fr", grade: 3, maxMinutes: 60, now: t0, seed: 11 });
    const knowsTables = (sess: Session) => (sess.skillId === "ma.math.mul.tables" || sess.skillId === "ma.math.div.exact") ? wrong(sess) : right(sess);
    // Forcer le démarrage sur la division : on exclut fractions/multiplication posée en les marquant acquis
    model["ma.math.frac.unit"] = { ...emptyState("ma.math.frac.unit"), pKnown: 0.95, attempts: 4, source: "placement", nextReview: "2099-01-01T00:00:00Z" };
    model["ma.math.mul.by_1digit"] = { ...model["ma.math.frac.unit"], skillId: "ma.math.mul.by_1digit" };
    const { events, s: end } = run(s, model, knowsTables, 30);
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
    const { events, texts } = run(s, model, policy, 30);
    expect(events.some((e) => e.includes("diagnosis_started"))).toBe(true);
    expect(texts.some((t) => t.includes("Cette base est solide"))).toBe(true);
    expect(events.some((e) => e.includes("gap_found"))).toBe(false);
  });

  it("leçon choisie dans « Leçons par niveau » : le cours commence sur cette notion", () => {
    const s = createSession({ id: "1", childId: "c", mode: "lesson", lang: "fr", grade: 1, maxMinutes: 30, now: t0, seed: 1 });
    const r = tutorStep(s, {}, { type: "start", skillId: "ma.math.div.exact" }, skills, t0);
    expect(r.session.skillId).toBe("ma.math.div.exact");
    expect(r.session.exercise!.skillId).toBe("ma.math.div.exact");
    expect(r.messages.some((x) => x.kind === "explain")).toBe(true);
    const bad = tutorStep(s, {}, { type: "start", skillId: "inexistante" }, skills, t0);
    expect(bad.session.skillId).not.toBe("inexistante"); // identifiant inconnu : parcours normal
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
    expect(r.messages[0].text).toContain("الأستاذ ديالك");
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

describe("correction guidée au tableau (multiplication posée)", () => {
  it("96 × 4 : surligne 6, demande 6 × 4, écrit 4 et retient 2, puis 9 × 4 + 2, puis le résultat", () => {
    const ex = exerciseFromData("ma.math.mul.by_1digit", "mul_1digit", 96, 4)!;
    let s: Session = { ...createSession({ id: "g", childId: "c", mode: "lesson", lang: "fr", grade: 3, maxMinutes: 30, now: t0, seed: 1 }), skillId: ex.skillId, exercise: ex };
    let r = tutorStep(s, {}, { type: "answer", text: "300" }, skills, t0);
    expect(r.session.exercise!.id).toBe(ex.id);
    const q = r.messages.at(-1)!;
    expect(q.text).toBe("Combien font 6 × 4 ?");
    expect(q.scene!.items[0]).toMatchObject({ type: "column", focus: 0 });
    r = tutorStep(r.session, r.model, { type: "answer", text: "20" }, skills, t0); // petite question ratée
    expect(r.messages.some((x) => /6 × 4 = 24/.test(x.text))).toBe(true);
    expect(r.session.guide!.step).toBe(0);
    r = tutorStep(r.session, r.model, { type: "answer", text: "24" }, skills, t0);
    const written = r.messages.find((x) => /J'écris 4 sous les unités et je retiens 2/.test(x.text))!;
    expect(written.scene!.items[0]).toMatchObject({ result: [4], carries: [null, 2] });
    expect(r.messages.at(-1)!.text).toBe("Combien font 9 × 4 ?");
    r = tutorStep(r.session, r.model, { type: "answer", text: "36" }, skills, t0);
    expect(r.messages.at(-1)!.text).toBe("36 + la retenue 2, combien ?");
    r = tutorStep(r.session, r.model, { type: "answer", text: "38" }, skills, t0);
    expect(r.messages.at(-1)!.text).toMatch(/Lis le résultat .*96 × 4 \?/);
    expect(r.messages.at(-1)!.scene!.items[0]).toMatchObject({ result: [4, 8, 3] });
    expect(r.session.exercise!.id).toBe(ex.id); // toujours « Exercice 1 »
    r = tutorStep(r.session, r.model, { type: "answer", text: "384" }, skills, t0);
    expect(r.messages.some((x) => x.kind === "praise")).toBe(true);
    expect(r.session.exercise!.id).not.toBe(ex.id);
    s = r.session; expect(s.guide ?? null).toBeNull();
  });
});

describe("correction guidée : addition, soustraction, division", () => {
  /** Joue la correction guidée jusqu'au bout (bonnes réponses) et renvoie les questions posées. */
  const play = (gen: string, skill: string, a: number, b: number, finalAnswer: string) => {
    const ex = exerciseFromData(skill, gen, a, b)!;
    const s0: Session = { ...createSession({ id: "g", childId: "c", mode: "lesson", lang: "fr", grade: 3, maxMinutes: 30, now: t0, seed: 1 }), skillId: skill, exercise: ex };
    let r = tutorStep(s0, {}, { type: "answer", text: "je ne sais pas" }, skills, t0);
    const asks: string[] = [r.messages.at(-1)!.text];
    while (r.session.guide) { r = tutorStep(r.session, r.model, { type: "answer", text: String(ex.guide![r.session.guide.step].answer) }, skills, t0); asks.push(r.messages.at(-1)!.text); }
    expect(r.session.exercise!.id).toBe(ex.id);
    const last = r.messages.at(-1)!;
    r = tutorStep(r.session, r.model, { type: "answer", text: finalAnswer }, skills, t0);
    expect(r.session.exercise!.id).not.toBe(ex.id);
    return { asks, last, ex };
  };
  it("addition 47 + 38 : 7 + 8, retenue, 4 + 3 + 1", () => {
    const { asks, last } = play("add_carry", "ma.math.add.carry", 47, 38, "85");
    expect(asks.slice(0, 2)).toEqual(["Combien font 7 + 8 ?", "Combien font 4 + 3 + la retenue 1 ?"]);
    expect(last.scene!.items[0]).toMatchObject({ result: [5, 8] });
  });
  it("soustraction 302 − 27 : on casse une centaine (0 → 9)", () => {
    const { asks, last } = play("sub_borrow", "ma.math.sub.borrow", 302, 27, "275");
    expect(asks[0]).toBe("2 − 7, c'est impossible : je casse une dizaine. Combien font 12 − 7 ?");
    expect(asks[1]).toBe("Combien font 9 − 2 ?");
    expect(asks[2]).toBe("Combien font 2 − 0 ?");
    expect(last.scene!.items[0]).toMatchObject({ result: [5, 7, 2], carries: [12, 9, 2] });
  });
  it("division 42 ÷ 6 : table de 6, puis 6 × 7 = 42", () => {
    const { asks } = play("div_exact", "ma.math.div.exact", 42, 6, "7");
    expect(asks[0]).toMatch(/Combien font 6 × 5 \?/);
    expect(asks[1]).toMatch(/ombien font 6 × 7 \?/);
    expect(asks.at(-1)).toMatch(/42 ÷ 6/);
  });
  it("division 38 ÷ 5 : 5 × 7 = 35, reste 38 − 35 = 3", () => {
    const { asks } = play("div_remainder", "ma.math.div.remainder", 38, 5, "7 reste 3");
    expect(asks.some((x) => /5 × 7/.test(x))).toBe(true);
    expect(asks.some((x) => /38 − 35/.test(x))).toBe(true);
    expect(asks.at(-1)).toMatch(/quotient et le reste/);
  });
});

describe("évaluation initiale", () => {
  it("se termine, produit le bilan et un modèle", () => {
    const s = createSession({ id: "p", childId: "c", mode: "placement", lang: "fr", grade: 3, maxMinutes: 30, now: t0, seed: 4 });
    const { s: end, events, m } = run(s, {}, (x) => (x.skillId?.includes("div") ? "je ne sais pas" : right(x)), 60);
    expect(end.phase).toBe("ended");
    const done = events.find((e) => e.includes("placement_done"))!;
    expect(done).toContain("gaps");
    expect(Object.keys(m).length).toBeGreaterThan(5);
    expect(end.attempts.length).toBeLessThanOrEqual(14); // la mesure ne compte que la 1re réponse
  });

  it("réponse fausse : indice puis même question jusqu'à la bonne réponse", () => {
    const s = createSession({ id: "p", childId: "c", mode: "placement", lang: "fr", grade: 3, maxMinutes: 30, now: t0, seed: 4 });
    let r = tutorStep(s, {}, { type: "start" }, skills, t0);
    const q1 = r.session.exercise!.id;
    r = tutorStep(r.session, r.model, { type: "answer", text: wrong(r.session) }, skills, t0);
    expect(r.session.exercise!.id).toBe(q1);
    expect(r.messages.some((x) => x.kind === "hint")).toBe(true);
    expect(r.messages.some((x) => /Question suivante/.test(x.text))).toBe(false);
    expect(r.session.attempts).toHaveLength(1);
    expect(r.session.attempts[0].correct).toBe(false);
    let shown = false;
    for (let i = 0; i < 12 && !shown; i++) {
      r = tutorStep(r.session, r.model, { type: "answer", text: r.session.guide ? micro(r.session) : wrong(r.session) }, skills, t0);
      expect(r.session.exercise!.id).toBe(q1);
      shown = r.messages.some((x) => x.steps?.length) || (!r.session.guide && r.messages.some((x) => /Lis le résultat/.test(x.text)));
    }
    expect(shown).toBe(true); // solution au tableau (écrite ou guidée)
    r = tutorStep(r.session, r.model, { type: "hint" }, skills, t0);
    expect(r.session.exercise!.id).toBe(q1);
    r = tutorStep(r.session, r.model, { type: "answer", text: right(r.session) }, skills, t0);
    expect(r.session.exercise!.id).not.toBe(q1);
    expect(r.messages.some((x) => /Question suivante/.test(x.text))).toBe(true);
    expect(r.session.attempts).toHaveLength(1); // la mesure garde la 1re réponse (fausse)
  });

  it("dernière question fausse : la séance ne se termine qu'après la bonne réponse", () => {
    const s = createSession({ id: "p", childId: "c", mode: "placement", lang: "fr", grade: 3, maxMinutes: 30, now: t0, seed: 4 });
    let r = tutorStep(s, {}, { type: "start" }, skills, t0);
    let guard = 0;
    while (r.session.phase === "running" && guard++ < 80) {
      const before = r.session.exercise!.id;
      r = tutorStep(r.session, r.model, { type: "answer", text: r.session.guide ? micro(r.session) : r.session.retry ? right(r.session) : wrong(r.session) }, skills, t0);
      if (r.session.phase === "running" && r.session.retry) expect(r.session.exercise!.id).toBe(before);
    }
    expect(r.session.phase).toBe("ended");
    expect(r.messages.some((x) => /parcours personnalisé/.test(x.text))).toBe(true);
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

describe("correction guidée : le résultat final direct est accepté", () => {
  it("pendant le guidage, la bonne réponse de l'exercice entier fait passer à la suite", () => {
    let done = 0;
    for (let seed = 1; seed <= 40 && done < 5; seed++) {
      const s = createSession({ id: "g", childId: "c", mode: "lesson", lang: "fr", grade: 3, maxMinutes: 30, now: t0, seed });
      let r = tutorStep(s, {}, { type: "start", skillId: "ma.math.div.exact" }, skills, t0);
      if (!r.session.exercise?.guide?.length) continue;
      const id = r.session.exercise.id;
      r = tutorStep(r.session, r.model, { type: "hint" }, skills, t0);
      if (!r.session.guide) continue;
      const ans = r.session.exercise!.answer; if (ans.kind !== "integer" || r.session.exercise!.guide![0].answer === ans.value) continue;
      r = tutorStep(r.session, r.model, { type: "answer", text: String(ans.value) }, skills, t0);
      expect(r.session.guide).toBeFalsy();
      expect(r.session.exercise?.id).not.toBe(id);
      done++;
    }
    expect(done).toBeGreaterThan(0);
  });
});

describe("début de leçon : la question d'abord, l'explication lue si besoin", () => {
  it("explication affichée sans être lue, puis lue (une fois) à la 1re erreur", () => {
    const s = createSession({ id: "q", childId: "c", mode: "lesson", lang: "fr", grade: 3, maxMinutes: 30, now: t0, seed: 7 });
    let r = tutorStep(s, {}, { type: "start", skillId: "ma.math.mul.tables" }, skills, t0);
    const expl = r.messages.find((m) => m.kind === "explain");
    expect(expl?.silent).toBe(true);
    expect(r.messages.at(-1)?.kind).toBe("exercise");
    const ans = r.session.exercise!.answer as { value: number };
    r = tutorStep(r.session, r.model, { type: "answer", text: String(ans.value + 1) }, skills, t0);
    const reminders = r.messages.filter((m) => /^Rappelle-toi :/.test(m.text));
    expect(reminders).toHaveLength(1);
    expect(reminders[0].silent).toBeFalsy();
    r = tutorStep(r.session, r.model, { type: "answer", text: String(ans.value + 2) }, skills, t0);
    expect(r.messages.some((m) => /^Rappelle-toi :/.test(m.text))).toBe(false);
  });
});
