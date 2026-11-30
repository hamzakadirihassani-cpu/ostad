import { describe, it, expect } from "vitest";
import { MA_PRIMARY } from "@/curriculum/ma/program";
import { generateExercise, validateExercise, independentSolve, answersEqual, parseAnswer, diagnoseError, GENERATOR_IDS, exerciseFromData, type Exercise } from "@/engine/exercises";

describe("générateurs d'exercices", () => {
  it("chaque compétence a un générateur existant", () => {
    for (const s of MA_PRIMARY.skills) expect(GENERATOR_IDS).toContain(s.generator);
  });

  it("2000 exercices par générateur et difficulté : tous vérifiés par le solveur indépendant", () => {
    for (const s of MA_PRIMARY.skills) for (const d of [1, 2, 3] as const) for (let seed = 1; seed <= 2000; seed++) {
      const ex = generateExercise(s.id, s.generator, d, seed);
      const v = validateExercise(ex);
      expect(v.ok, `${s.generator} d${d} seed ${seed}: ${v.reason}`).toBe(true);
    }
  });

  it("contraintes pédagogiques respectées", () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const c = generateExercise("x", "add_carry", 2, seed);
      expect((c.data.a % 10) + (c.data.b % 10)).toBeGreaterThanOrEqual(10);
      const nc = generateExercise("x", "add_no_carry", 1, seed);
      expect((nc.data.a % 10) + (nc.data.b % 10)).toBeLessThan(10);
      const sb = generateExercise("x", "sub_borrow", 2, seed);
      expect(sb.data.a % 10).toBeLessThan(sb.data.b % 10);
      const snb = generateExercise("x", "sub_no_borrow", 1, seed);
      expect(snb.data.a % 10).toBeGreaterThanOrEqual(snb.data.b % 10);
      expect(snb.data.a - snb.data.b).toBeGreaterThanOrEqual(0);
      const dr = generateExercise("x", "div_remainder", 2, seed);
      expect(dr.answer.kind === "qr" && dr.answer.remainder > 0 && dr.answer.remainder < dr.data.b).toBe(true);
      const f = generateExercise("x", "fraction_shape", 1, seed);
      expect(f.data.num).toBeLessThan(f.data.den);
    }
  });

  it("reproductible avec la même graine", () => {
    const a = generateExercise("x", "mul_1digit", 2, 42);
    const b = generateExercise("x", "mul_1digit", 2, 42);
    expect(a.data).toEqual(b.data);
  });

  it("un exercice falsifié est rejeté", () => {
    const ex = generateExercise("x", "mul_tables", 2, 7);
    expect(validateExercise({ ...ex, answer: { kind: "integer", value: (ex.answer as { value: number }).value + 1 } }).ok).toBe(false);
  });

  it("solveur indépendant : cas connus", () => {
    expect(independentSolve("div_remainder", { a: 38, b: 5 })).toEqual({ kind: "qr", quotient: 7, remainder: 3 });
    expect(independentSolve("place_value", { n: 347, pos: 1 })).toEqual({ kind: "integer", value: 4 });
    expect(independentSolve("compare", { a: 45, b: 54 })).toEqual({ kind: "choice", value: "<" });
  });
});

describe("lecture des réponses de l'enfant", () => {
  it("chiffres arabes orientaux, reste, fractions, comparaisons", () => {
    expect(parseAnswer("٥٦", "integer")).toEqual({ kind: "integer", value: 56 });
    expect(parseAnswer(" 7 reste 3", "qr")).toEqual({ kind: "qr", quotient: 7, remainder: 3 });
    expect(parseAnswer("7 والباقي 3", "qr")).toEqual({ kind: "qr", quotient: 7, remainder: 3 });
    expect(parseAnswer("3/4", "fraction")).toEqual({ kind: "fraction", num: 3, den: 4 });
    expect(parseAnswer("3 sur 4", "fraction")).toEqual({ kind: "fraction", num: 3, den: 4 });
    expect(parseAnswer("<", "choice")).toEqual({ kind: "choice", value: "<" });
    expect(parseAnswer("12 13", "integer")).toBeNull();
    expect(parseAnswer("bonjour", "integer")).toBeNull();
  });
  it("égalité des réponses", () => {
    expect(answersEqual({ kind: "integer", value: 3 }, { kind: "integer", value: 3 })).toBe(true);
    expect(answersEqual({ kind: "fraction", num: 2, den: 4 }, { kind: "fraction", num: 1, den: 2 })).toBe(true); // fractions égales acceptées
    expect(answersEqual({ kind: "fraction", num: 3, den: 4 }, { kind: "fraction", num: 1, den: 2 })).toBe(false);
  });
});

describe("diagnostic des erreurs typiques", () => {
  const mk = (generator: string, data: Record<string, number>, answer: never): Exercise =>
    ({ id: "t", skillId: "s", generator, difficulty: 2 as const, prompt: { fr: "" }, answer, data, hints: [], steps: [], scene: { title: "", items: [] } });
  it("oubli de retenue (27 + 18 → 35)", () => {
    expect(diagnoseError(mk("add_carry", { a: 27, b: 18 }, { kind: "integer", value: 45 } as never), { kind: "integer", value: 35 })?.code).toBe("forgot_carry");
  });
  it("petit du grand (52 − 27 → 35)", () => {
    expect(diagnoseError(mk("sub_borrow", { a: 52, b: 27 }, { kind: "integer", value: 25 } as never), { kind: "integer", value: 35 })?.code).toBe("smaller_from_larger");
  });
  it("addition au lieu de multiplication (6 × 7 → 13)", () => {
    const m = diagnoseError(mk("mul_tables", { a: 6, b: 7 }, { kind: "integer", value: 42 } as never), { kind: "integer", value: 13 });
    expect(m?.code).toBe("added_instead");
    expect(m?.suspectSkill).toBe("ma.math.mul.meaning");
  });
  it("division : multiplié au lieu de diviser, lien table absent", () => {
    const ex = mk("div_exact", { a: 42, b: 6 }, { kind: "integer", value: 7 } as never);
    expect(diagnoseError(ex, { kind: "integer", value: 252 })?.code).toBe("multiplied_instead");
    expect(diagnoseError(ex, { kind: "integer", value: 8 })?.suspectSkill).toBe("ma.math.mul.tables");
  });
  it("reste trop grand / fraction inversée / unités comparées d'abord", () => {
    expect(diagnoseError(mk("div_remainder", { a: 38, b: 5 }, { kind: "qr", quotient: 7, remainder: 3 } as never), { kind: "qr", quotient: 6, remainder: 8 })?.code).toBe("remainder_too_big");
    expect(diagnoseError(mk("fraction_shape", { num: 1, den: 4 }, { kind: "fraction", num: 1, den: 4 } as never), { kind: "fraction", num: 4, den: 1 })?.code).toBe("fraction_inverted");
    expect(diagnoseError(mk("compare", { a: 45, b: 54 }, { kind: "choice", value: "<" } as never), { kind: "choice", value: ">" })?.code).toBe("compared_units_first");
  });
});

describe("exercices construits depuis des données (photo de devoir)", () => {
  it("vérifiés, avec indices et étapes", () => {
    const ex = exerciseFromData("s", "div_remainder", 38, 5)!;
    expect(ex.answer).toEqual({ kind: "qr", quotient: 7, remainder: 3 });
    expect(ex.hints.length).toBeGreaterThan(0);
    expect(exerciseFromData("s", "mul_1digit", 43, 6)!.answer).toEqual({ kind: "integer", value: 258 });
    expect(exerciseFromData("s", "sub_borrow", 52, 27)!.answer).toEqual({ kind: "integer", value: 25 });
    expect(exerciseFromData("s", "fraction_shape", 1, 2)).toBeNull();
  });
});

describe("l'énoncé ne trahit jamais la réponse", () => {
  it("fractions et divisions avec reste", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const f = generateExercise("x", "fraction_shape", 2, seed);
      const a = f.answer as { num: number; den: number };
      expect(f.prompt.fr).not.toContain(`${a.num}/${a.den}`);
      const d = generateExercise("x", "div_remainder", 2, seed);
      const qr = d.answer as { quotient: number; remainder: number };
      expect(d.prompt.fr).not.toContain(`${qr.quotient} reste ${qr.remainder}`);
      expect(d.prompt.fr.match(/\d+/g)!.map(Number)).toEqual([d.data.a, d.data.b]);
    }
  });
});

describe("1re année : comptage et calcul en images", () => {
  it("propositions valides, réponse vérifiée, erreurs typiques", () => {
    for (let seed = 1; seed <= 500; seed++) for (const g of ["count_10", "count_20", "add_10", "sub_10"]) {
      const ex = generateExercise("x", g, 2, seed);
      const a = ex.answer as { kind: "pick"; value: number; options: number[] };
      expect(a.options).toContain(a.value);
      expect(new Set(a.options).size).toBe(3);
      if (g === "add_10") expect(a.value).toBeLessThanOrEqual(10);
      if (g === "sub_10") expect(a.value).toBeGreaterThanOrEqual(1);
      if (g === "count_20") expect(a.value).toBeGreaterThanOrEqual(11);
    }
    const mk = (generator: string, data: Record<string, number>, value: number): Exercise => ({ id: "t", skillId: "s", generator, difficulty: 2, prompt: { fr: "" }, answer: { kind: "pick", value, options: [] }, data, hints: [], steps: [], scene: { title: "", items: [] } });
    expect(diagnoseError(mk("add_10", { a: 3, b: 2 }, 5), { kind: "pick", value: 3, options: [] })?.code).toBe("counted_one_group");
    expect(diagnoseError(mk("sub_10", { a: 7, b: 2 }, 5), { kind: "pick", value: 9, options: [] })?.code).toBe("added_instead_sub");
    expect(diagnoseError(mk("sub_10", { a: 7, b: 2 }, 5), { kind: "pick", value: 7, options: [] })?.code).toBe("ignored_removal");
    expect(diagnoseError(mk("count_10", { n: 6 }, 6), { kind: "pick", value: 7, options: [] })?.code).toBe("counting_slip");
    expect(parseAnswer("٧", "pick")).toEqual({ kind: "pick", value: 7, options: [] });
  });
});
