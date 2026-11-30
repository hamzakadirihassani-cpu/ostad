import { describe, it, expect } from "vitest";
import { MA_PRIMARY } from "@/curriculum/ma/program";
import { generateExercise, parseAnswer, answersEqual, diagnoseError } from "@/engine/exercises";
import { UPPER_GENERATORS, UPPER_MISCONCEPTIONS } from "@/engine/upper";

const ex = (g: string, seed = 3) => generateExercise("x", g, 2, seed);

describe("programme 1re–6e", () => {
  it("chaque année a des compétences, prérequis existants, sources déclarées", () => {
    const ids = new Set(MA_PRIMARY.skills.map((s) => s.id));
    const src = new Set(MA_PRIMARY.sources.map((s) => s.id));
    for (const g of [1, 2, 3, 4, 5, 6]) expect(MA_PRIMARY.skills.filter((s) => s.grade === g).length, `année ${g}`).toBeGreaterThanOrEqual(4);
    for (const s of MA_PRIMARY.skills) {
      for (const p of s.prerequisites) expect(ids.has(p), `${s.id} → ${p}`).toBe(true);
      for (const x of s.sources) expect(src.has(x), `${s.id} source ${x}`).toBe(true);
      expect(s.verification).not.toBe("verified_official");
      expect(s.title.ar && s.explanation.ar && s.explanation.darija).toBeTruthy();
    }
  });
  it("chaque générateur ajouté est utilisé par une compétence", () => {
    const used = new Set(MA_PRIMARY.skills.map((s) => s.generator));
    for (const g of Object.keys(UPPER_GENERATORS)) expect(used.has(g), g).toBe(true);
  });
});

describe("réponses décimales et fractions", () => {
  it("lit 12,5 / 12.5 / ١٢٫٥", () => {
    for (const raw of ["12,5", "12.5", "١٢٫٥", "12,50"]) expect(parseAnswer(raw, "decimal")).toEqual({ kind: "decimal", value: 12.5 });
    expect(parseAnswer("abc", "decimal")).toBeNull();
  });
  it("accepte les fractions égales, refuse les autres", () => {
    expect(answersEqual({ kind: "fraction", num: 2, den: 4 }, { kind: "fraction", num: 1, den: 2 })).toBe(true);
    expect(answersEqual({ kind: "fraction", num: 2, den: 5 }, { kind: "fraction", num: 1, den: 2 })).toBe(false);
  });
});

describe("erreurs typiques des nouvelles notions", () => {
  const I = (value: number) => ({ kind: "integer" as const, value });
  const cases: [string, (d: Record<string, number>) => Parameters<typeof diagnoseError>[1], string][] = [
    ["time_conv", (d) => I(d.h * 100 + d.m), "hour_100"],
    ["length_m_cm", (d) => I(d.m * 10 + d.cm), "m_as_10cm"],
    ["perimeter_rect", (d) => I(d.L * d.l), "area_instead"],
    ["area_rect", (d) => I(2 * (d.L + d.l)), "perimeter_instead"],
    ["area_triangle", (d) => I(d.b * d.h), "forgot_half"],
    ["square_cube", (d) => I(d.n * d.e), "power_as_product"],
    ["angle_sum", (d) => I(360 - d.x - d.y), "used_360"],
    ["volume_cuboid", (d) => I(d.a * d.b), "base_only"],
    ["mul_2digit", (d) => I(d.a * (d.b % 10)), "forgot_tens_row"],
    ["frac_add_same", (d) => ({ kind: "fraction", num: d.a + d.b, den: 2 * d.den }), "added_denominators"],
    ["frac_add_diff", (d) => ({ kind: "fraction", num: d.n1 + d.n2, den: d.d1 + d.d2 }), "added_nums_dens"],
    ["dec_mul", (d) => ({ kind: "decimal", value: d.a10 * d.k }), "decimal_places"],
  ];
  for (const [g, wrong, code] of cases) it(`${g} → ${code}`, () => {
    for (let seed = 1; seed <= 50; seed++) {
      const e = ex(g, seed);
      const m = diagnoseError(e, wrong(e.data));
      expect(m?.code, `seed ${seed}`).toBe(code);
      expect(UPPER_MISCONCEPTIONS[code]?.ar).toBeTruthy();
    }
  });
  it("décimaux : « le plus long est le plus grand »", () => {
    let seen = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const e = ex("dec_compare", seed);
      if (e.data.a100 === e.data.b100) continue;
      const wrong = e.data.px === 2 ? ">" : "<";
      if (e.answer.kind === "choice" && e.answer.value === wrong) continue;
      expect(diagnoseError(e, { kind: "choice", value: wrong })?.code).toBe("longer_is_bigger");
      seen++;
    }
    expect(seen).toBeGreaterThan(20);
  });
});
