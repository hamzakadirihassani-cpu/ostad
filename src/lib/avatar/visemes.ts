/**
 * Synchronisation labiale à partir du texte (FR / AR / EN / darija en écriture arabe).
 * Le texte est découpé en visèmes (forme de bouche) ; la chronologie est recalée en temps réel
 * sur les événements `boundary` de la synthèse vocale (début de chaque mot réellement prononcé).
 */
export interface Mouth { open: number; wide: number; round: number }
export interface Viseme { i: number; dur: number; m: Mouth }

const REST: Mouth = { open: 0, wide: 0, round: 0 };
const V = {
  A: { open: 1, wide: 0.25, round: 0 },
  E: { open: 0.5, wide: 0.75, round: 0 },
  I: { open: 0.3, wide: 1, round: 0 },
  O: { open: 0.65, wide: 0, round: 0.8 },
  U: { open: 0.3, wide: 0, round: 1 },
  MBP: { open: -0.35, wide: 0, round: 0 },
  FV: { open: 0.1, wide: 0.3, round: 0 },
  C: { open: 0.3, wide: 0.35, round: 0 },
  L: { open: 0.45, wide: 0.3, round: 0 },
} satisfies Record<string, Mouth>;

function classify(ch: string, next: string): [Mouth, number] | null {
  const c = ch.toLowerCase();
  // voyelles (durée relative plus longue)
  if ("aàâáä".includes(c) || "اآأإعهحى".includes(c)) return [V.A, 1.25];
  if ("eéèêë".includes(c)) return [V.E, 1.1];
  if ("iîïy".includes(c) || "يئ".includes(c)) return [V.I, 1.1];
  if ("oôö".includes(c)) return [c === "o" && next === "u" ? V.U : V.O, 1.2];
  if ("uùûü".includes(c) || "وؤ".includes(c)) return [V.U, 1.15];
  // consonnes
  if ("mbp".includes(c) || "مب".includes(c)) return [V.MBP, 0.9];
  if ("fv".includes(c) || "ف".includes(c)) return [V.FV, 0.8];
  if ("lrn".includes(c) || "لرن".includes(c)) return [V.L, 0.7];
  if (/\p{L}/u.test(c)) return [V.C, 0.7];
  if (/\p{N}/u.test(c)) return [V.E, 1.6]; // un chiffre se prononce comme une syllabe ou plus
  return null;
}

/** Durée moyenne d'un caractère à débit 1 (ms) : ≈ 13 caractères/s. */
export const MS_PER_CHAR = 75;

export function textToVisemes(text: string): Viseme[] {
  const out: Viseme[] = [];
  const s = text.normalize("NFC");
  for (let i = 0; i < s.length; i++) {
    const k = classify(s[i], s[i + 1] ?? "");
    if (k) out.push({ i, dur: MS_PER_CHAR * k[1], m: k[0] });
    else if (/[.,;:!?؟،\n]/.test(s[i])) out.push({ i, dur: 220, m: REST });
    else out.push({ i, dur: 40, m: REST }); // espace
  }
  return out;
}

/** Lecteur de visèmes recalé sur les mots prononcés. */
export class LipSync {
  private seq: Viseme[] = [];
  private k = 0;
  private segStart = 0;
  private active = false;
  private rate = 1;

  start(text: string, now: number, rate = 1) {
    this.seq = textToVisemes(text);
    this.k = 0; this.segStart = now; this.active = true; this.rate = rate;
  }
  /** Audio de durée connue (voix neuronale) : la séquence est étirée sur la durée réelle. */
  startTimed(text: string, durationMs: number, now: number) {
    this.seq = textToVisemes(text);
    const total = this.seq.reduce((s, v) => s + v.dur, 0) || 1;
    this.k = 0; this.segStart = now; this.active = true; this.rate = total / Math.max(300, durationMs);
  }
  /** Événement boundary (mot) : saute au visème correspondant au caractère prononcé. */
  boundary(charIndex: number, now: number) {
    if (!this.active) return;
    const j = this.seq.findIndex((v) => v.i >= charIndex);
    if (j >= 0) { this.k = j; this.segStart = now; }
  }
  end() { this.active = false; }
  get speaking() { return this.active; }

  sample(now: number): Mouth {
    if (!this.active || !this.seq.length) return REST;
    while (this.k < this.seq.length && now - this.segStart >= this.seq[this.k].dur / this.rate) {
      this.segStart += this.seq[this.k].dur / this.rate;
      this.k++;
    }
    if (this.k >= this.seq.length) return REST; // attend la fin réelle de l'audio
    return this.seq[this.k].m;
  }
}
