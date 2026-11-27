/** Déformation du maillage de la photo selon les paramètres du visage (pur, testable). */
import type { FaceParams } from "./motion";

export interface AvatarMesh {
  name: string; w: number; h: number; fw: number; fh: number; pivot: [number, number];
  pos: number[]; tri: number[];
  weights: { head: number[]; jaw: number[]; cornerL: number[]; cornerR: number[]; brow: number[]; upper: number[] };
  lids: [number, number][]; irisL: number[]; irisR: number[]; inner: number[]; bandUp: number[]; bandLow: number[];
}

/** Écrit les positions déformées dans `out` (x,y entrelacés, même ordre que mesh.pos). */
export function deform(m: AvatarMesh, p: FaceParams, out: Float32Array): Float32Array {
  const { fw, fh, pos } = m;
  const W = m.weights;
  const n = pos.length / 2;
  const jawDy = p.jaw * 0.11 * fh;
  const upDy = -Math.max(0, p.jaw - 0.4) * 0.015 * fh;
  const cornerDx = (p.wide * 0.035 - p.round * 0.05 + p.smile * 0.01) * fw;
  const cornerDy = -p.smile * 0.02 * fh;
  const browDy = -p.brow * 0.03 * fh;
  for (let i = 0; i < n; i++) {
    let x = pos[2 * i], y = pos[2 * i + 1];
    y += jawDy * W.jaw[i] + upDy * W.upper[i] + browDy * W.brow[i] + cornerDy * (W.cornerL[i] + W.cornerR[i]);
    x += cornerDx * (W.cornerR[i] - W.cornerL[i]);
    out[2 * i] = x; out[2 * i + 1] = y;
  }
  // Paupières : la paupière supérieure descend vers l'inférieure.
  for (const [u, l] of m.lids) {
    out[2 * u] += (pos[2 * l] - pos[2 * u]) * p.blink * 0.92;
    out[2 * u + 1] += (pos[2 * l + 1] - pos[2 * u + 1]) * p.blink * 0.92;
  }
  // Regard : déplacement des iris (masqués pendant le clignement).
  const gx = p.gazeX * 0.022 * fw * (1 - p.blink), gy = p.gazeY * 0.014 * fh * (1 - p.blink);
  for (const i of [...m.irisL, ...m.irisR]) { out[2 * i] += gx; out[2 * i + 1] += gy; }
  // Tête : rotation autour du menton + translation, pondérées (le corps reste fixe).
  const [px, py] = m.pivot;
  for (let i = 0; i < n; i++) {
    const w = W.head[i];
    if (w === 0) continue;
    const a = p.rot * w, c = Math.cos(a), s = Math.sin(a);
    const dx = out[2 * i] - px, dy = out[2 * i + 1] - py;
    out[2 * i] = px + dx * c - dy * s + p.tx * w;
    out[2 * i + 1] = py + dx * s + dy * c + p.ty * w;
  }
  return out;
}
