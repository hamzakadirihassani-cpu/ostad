/**
 * Mouvements procéduraux non répétitifs du visage : clignements à intervalles aléatoires,
 * saccades du regard, micro-mouvements de tête par bruit lissé, expressions par état
 * (écoute, réflexion, parole). Déterministe pour une graine donnée (testable).
 */
import type { Mouth } from "./visemes";

export type AvatarState = "idle" | "listening" | "thinking" | "speaking";

export interface FaceParams {
  jaw: number; wide: number; round: number; smile: number;
  blink: number; gazeX: number; gazeY: number; brow: number;
  rot: number; tx: number; ty: number;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Bruit 1D lissé (valeurs aléatoires interpolées) : jamais périodique. */
class Noise {
  private a: number; private b: number; private t = 0;
  constructor(private r: () => number, private period: number) { this.a = r() * 2 - 1; this.b = r() * 2 - 1; }
  step(dt: number) {
    this.t += dt / this.period;
    while (this.t >= 1) { this.t -= 1; this.a = this.b; this.b = this.r() * 2 - 1; this.period *= 0.7 + this.r() * 0.6; this.period = Math.min(Math.max(this.period, 0.4), 4); }
    const s = this.t * this.t * (3 - 2 * this.t);
    return this.a + (this.b - this.a) * s;
  }
}

/** Ressort critique amorti : transitions naturelles (coarticulation). */
const spring = (cur: number, target: number, speed: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-speed * dt));

export class FaceMotion {
  state: AvatarState = "idle";
  p: FaceParams = { jaw: 0, wide: 0, round: 0, smile: 0, blink: 0, gazeX: 0, gazeY: 0, brow: 0, rot: 0, tx: 0, ty: 0 };
  private r: () => number;
  private nRot: Noise; private nX: Noise; private nY: Noise; private nBrow: Noise;
  private nextBlink: number; private blinkT = -1; private doubleBlink = false;
  private nextSaccade = 0; private gaze = { x: 0, y: 0 };
  private nextNod = 3; private nod = 0;
  private time = 0;
  /** Journal des clignements (pour les tests de non-répétition). */
  blinks: number[] = [];

  constructor(seed = 1) {
    this.r = rng(seed);
    this.nRot = new Noise(this.r, 2.2); this.nX = new Noise(this.r, 2.9); this.nY = new Noise(this.r, 1.7); this.nBrow = new Noise(this.r, 1.3);
    this.nextBlink = 1 + this.r() * 3;
  }

  update(dt: number, mouth: Mouth): FaceParams {
    this.time += dt;
    const s = this.state, r = this.r, p = this.p;
    // Clignements : 2–6 s, parfois doubles, plus fréquents en parlant.
    if (this.blinkT < 0 && this.time >= this.nextBlink) {
      this.blinkT = 0; this.blinks.push(this.time);
      this.doubleBlink = r() < 0.15;
      this.nextBlink = this.time + (s === "speaking" ? 1.6 : 2) + r() * 4;
    }
    let blink = 0;
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const d = 0.14;
      blink = this.blinkT < d ? Math.sin((this.blinkT / d) * Math.PI) : 0;
      if (this.blinkT >= d) { if (this.doubleBlink) { this.doubleBlink = false; this.blinkT = 0; } else this.blinkT = -1; }
    }
    // Saccades du regard selon l'état.
    if (this.time >= this.nextSaccade) {
      const amp = s === "thinking" ? 0.35 : s === "listening" ? 0.15 : 0.3;
      const base = s === "thinking" ? { x: r() < 0.5 ? -0.7 : 0.7, y: -0.65 } : { x: 0, y: 0 };
      this.gaze = { x: base.x + (r() * 2 - 1) * amp, y: base.y + (r() * 2 - 1) * amp * 0.6 };
      this.nextSaccade = this.time + (s === "listening" ? 1.5 : 0.6) + r() * (s === "speaking" ? 1.5 : 2.5);
    }
    // Hochements de tête pendant l'écoute.
    if (s === "listening" && this.time >= this.nextNod) { this.nod = 1; this.nextNod = this.time + 2.5 + r() * 4; }
    this.nod = Math.max(0, this.nod - dt * 1.8);
    const nodY = Math.sin((1 - this.nod) * Math.PI * 2) * this.nod * 2.2;

    const energy = s === "speaking" ? 1 : s === "thinking" ? 0.5 : 0.35;
    const speakAccent = s === "speaking" ? Math.max(0, mouth.open) * 0.8 : 0;
    const targetRot = this.nRot.step(dt) * 0.035 * energy + (s === "thinking" ? 0.05 : s === "listening" ? -0.02 : 0);
    const targetX = this.nX.step(dt) * 2.2 * energy;
    const targetY = this.nY.step(dt) * 1.4 * energy + nodY + speakAccent * 0.8 + (s === "listening" ? 0.8 : 0);
    const browT = (s === "listening" ? 0.45 : s === "thinking" ? 0.6 : 0) + this.nBrow.step(dt) * 0.15 + (s === "speaking" ? Math.max(0, mouth.open) * 0.35 : 0);

    p.jaw = spring(p.jaw, mouth.open, 22, dt);
    p.wide = spring(p.wide, mouth.wide, 18, dt);
    p.round = spring(p.round, mouth.round, 18, dt);
    p.smile = spring(p.smile, s === "listening" ? 0.5 : s === "thinking" ? -0.2 : 0.15, 3, dt);
    p.blink = blink;
    p.gazeX = spring(p.gazeX, this.gaze.x, 30, dt);
    p.gazeY = spring(p.gazeY, this.gaze.y, 30, dt);
    p.brow = spring(p.brow, browT, 6, dt);
    p.rot = spring(p.rot, targetRot, 4, dt);
    p.tx = spring(p.tx, targetX, 4, dt);
    p.ty = spring(p.ty, targetY, 6, dt);
    return p;
  }
}
