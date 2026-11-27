import { describe, it, expect } from "vitest";
import { textToVisemes, LipSync } from "@/lib/avatar/visemes";
import { FaceMotion } from "@/lib/avatar/motion";


describe("visèmes multilingues", () => {
  it("FR / AR / darija / EN produisent des bouches ouvertes et fermées", () => {
    for (const t of ["Bonjour, maman a mangé", "مرحبا بك في القسم", "كنضربو الوحدات", "Hello, my name is Amine"]) {
      const v = textToVisemes(t);
      expect(v.some((x) => x.m.open >= 0.5)).toBe(true);
      expect(v.some((x) => x.m.open < 0)).toBe(true); // m / b / p / م / ب ferment les lèvres
    }
  });
  it("recalage sur les mots prononcés", () => {
    const l = new LipSync();
    l.start("ma papa", 0);
    expect(l.sample(10).open).toBeLessThan(0); // « m »
    l.boundary(3, 1000); // le moteur vocal annonce le mot « papa »
    expect(l.sample(1001).open).toBeLessThan(0); // « p »
    l.end();
    expect(l.sample(1100)).toEqual({ open: 0, wide: 0, round: 0 });
  });
});

describe("mouvements naturels non répétitifs", () => {
  it("clignements irréguliers (2–7 s) et regard qui bouge", () => {
    const f = new FaceMotion(7);
    const gaze = new Set<string>();
    for (let t = 0; t < 120; t += 1 / 60) { const p = f.update(1 / 60, { open: 0, wide: 0, round: 0 }); gaze.add(p.gazeX.toFixed(2)); }
    const gaps = f.blinks.slice(1).map((b, i) => b - f.blinks[i]);
    expect(f.blinks.length).toBeGreaterThan(15);
    expect(Math.min(...gaps)).toBeGreaterThan(1.5);
    expect(new Set(gaps.map((g) => g.toFixed(2))).size).toBeGreaterThan(gaps.length * 0.8); // pas d'intervalle fixe
    expect(gaze.size).toBeGreaterThan(30);
  });
  it("trajectoire de tête sans période (pas de boucle)", () => {
    const f = new FaceMotion(3);
    const xs: number[] = [];
    for (let t = 0; t < 60; t += 1 / 30) xs.push(f.update(1 / 30, { open: 0, wide: 0, round: 0 }).tx);
    const a = xs.slice(0, 300), b = xs.slice(900, 1200), c = xs.slice(1500, 1800);
    const dist = (u: number[], v: number[]) => u.reduce((s, x, i) => s + Math.abs(x - v[i]), 0);
    expect(dist(a, b)).toBeGreaterThan(5);
    expect(dist(b, c)).toBeGreaterThan(5);
  });
  it("états : réflexion = regard vers le haut, écoute = sourcils levés", () => {
    const f = new FaceMotion(5); f.state = "thinking";
    let gy = 0; for (let i = 0; i < 300; i++) gy += f.update(1 / 60, { open: 0, wide: 0, round: 0 }).gazeY;
    expect(gy / 300).toBeLessThan(-0.2);
    const g = new FaceMotion(5); g.state = "listening";
    let br = 0; for (let i = 0; i < 300; i++) br = g.update(1 / 60, { open: 0, wide: 0, round: 0 }).brow;
    expect(br).toBeGreaterThan(0.2);
  });
});

describe("bouche de l'avatar illustré", () => {
  it("fermée au repos, ouverte sur une voyelle, arrondie sur « o/ou », pincée sur m/b/p", async () => {
    const { mouthGeometry } = await import("@/components/TalkingAvatar");
    const rest = mouthGeometry({ jaw: 0, wide: 0, round: 0, smile: 0.15 });
    const a = mouthGeometry({ jaw: 1, wide: 0.25, round: 0, smile: 0 });
    const o = mouthGeometry({ jaw: 0.65, wide: 0, round: 0.8, smile: 0 });
    const m = mouthGeometry({ jaw: -0.35, wide: 0, round: 0, smile: 0 });
    expect(rest.closed).toBe(true);
    expect(a.h).toBeGreaterThan(12);
    expect(o.half).toBeLessThan(a.half);
    expect(m.closed).toBe(true);
  });
});
