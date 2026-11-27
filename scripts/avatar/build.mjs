// Construit le maillage animable d'un avatar à partir des points du visage (Face Mesh 478 pts).
// Usage : node scripts/avatar/build.mjs amine salma
// Entrée : scripts/avatar/<nom>.landmarks.json (produit par detect.html) ; sortie : public/avatars/<nom>.json
import fs from "node:fs";
import Delaunator from "delaunator";

const SIZE = Number(process.env.AVATAR_SIZE ?? 512);
const W = SIZE, H = SIZE;
const LIP_IN = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];
const UP_IN = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308];
const LOW_IN = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308];
const LOWER_LIP = [146, 91, 181, 84, 17, 314, 405, 321, 375, 95, 88, 178, 87, 14, 317, 402, 318, 324];
const UPPER_LIP = [185, 40, 39, 37, 0, 267, 269, 270, 409, 191, 80, 81, 82, 13, 312, 311, 310, 415];
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const LIDS = [[159, 145], [158, 153], [160, 144], [157, 154], [161, 163], [386, 374], [385, 380], [387, 373], [384, 381], [388, 390]];
const BROWS = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46, 300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
const IRIS_L = [468, 469, 470, 471, 472], IRIS_R = [473, 474, 475, 476, 477];

const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const r2 = (v) => Math.round(v * 100) / 100;

for (const name of process.argv.slice(2)) {
  const lm = JSON.parse(fs.readFileSync(`scripts/avatar/${name}.landmarks.json`, "utf8"));
  const face = lm.mesh.map(([x, y]) => [x, y]);
  const oval = OVAL.map((i) => face[i]);
  const xs = oval.map((p) => p[0]), ys = oval.map((p) => p[1]);
  const fw = Math.max(...xs) - Math.min(...xs), fh = Math.max(...ys) - Math.min(...ys);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  // Grille hors visage : la tête (cheveux, cou) bouge avec un poids qui décroît, le corps reste fixe.
  const pts = [...face];
  const step = Math.round(W / 22);
  for (let y = 0; y <= H; y += step) for (let x = 0; x <= W; x += step) {
    const nearFace = inPoly(x, y, oval) || oval.some((p) => Math.hypot(p[0] - x, p[1] - y) < step * 0.6);
    if (!nearFace) pts.push([Math.min(x, W), Math.min(y, H)]);
  }
  const d = Delaunator.from(pts);
  const inner = LIP_IN.map((i) => face[i]);
  const tri = [];
  for (let t = 0; t < d.triangles.length; t += 3) {
    const [a, b, c] = [d.triangles[t], d.triangles[t + 1], d.triangles[t + 2]];
    const mx = (pts[a][0] + pts[b][0] + pts[c][0]) / 3, my = (pts[a][1] + pts[b][1] + pts[c][1]) / 3;
    if (inPoly(mx, my, inner)) continue; // trou de la bouche (cavité + dents dessinées dessous)
    tri.push(a, b, c);
  }
  const mouthY = (face[13][1] + face[14][1]) / 2, chinY = face[152][1];
  const head = [], jaw = [], cornerL = [], cornerR = [], brow = [], upper = [];
  const hcx = cx, hcy = cy - 0.18 * fh, hrx = 0.85 * fw, hry = 1.0 * fh;
  pts.forEach(([x, y], i) => {
    const e = Math.hypot((x - hcx) / hrx, (y - hcy) / hry);
    let wh = 1 - ss(0.95, 1.55, e);
    wh *= 1 - ss(chinY + 0.05 * fh, chinY + 0.45 * fh, y); // cou : transition, épaules fixes
    head.push(r2(wh));
    // mâchoire : sous la bouche, dans le bas du visage, s'estompe sur le cou
    const ej = Math.hypot((x - cx) / (0.62 * fw), (y - (mouthY + chinY) / 2) / (0.42 * fh));
    let wj = ss(mouthY - 0.01 * fh, mouthY + 0.22 * (chinY - mouthY), y) * (1 - ss(0.85, 1.35, ej));
    if (UPPER_LIP.includes(i) || UP_IN.slice(1, -1).includes(i)) wj = 0;
    if (LOWER_LIP.includes(i)) wj = 1;
    jaw.push(r2(wj));
    const g = (px, py, s) => Math.exp(-((x - px) ** 2 + (y - py) ** 2) / (2 * s * s));
    cornerL.push(r2(i < 478 ? g(face[61][0], face[61][1], 0.09 * fw) : 0));
    cornerR.push(r2(i < 478 ? g(face[291][0], face[291][1], 0.09 * fw) : 0));
    brow.push(r2(BROWS.includes(i) ? 1 : i < 478 ? Math.max(g(face[105][0], face[105][1], 0.08 * fw), g(face[334][0], face[334][1], 0.08 * fw)) * 0.8 : 0));
    upper.push(r2(UPPER_LIP.includes(i) ? 1 : i < 478 ? g(face[0][0], face[0][1], 0.08 * fw) * 0.5 : 0));
  });
  const out = {
    name, w: W, h: H, fw: r2(fw), fh: r2(fh), pivot: [r2(cx), r2(chinY)],
    pos: pts.flat().map(r2), tri,
    weights: { head, jaw, cornerL, cornerR, brow, upper },
    lids: LIDS, irisL: IRIS_L, irisR: IRIS_R, inner: LIP_IN, bandUp: UP_IN, bandLow: LOW_IN,
  };
  fs.writeFileSync(`public/avatars/${name}.json`, JSON.stringify(out));
  console.log(name, { points: pts.length, triangles: tri.length / 3, kB: Math.round(JSON.stringify(out).length / 1024), fw: r2(fw), fh: r2(fh) });
}
