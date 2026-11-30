/**
 * Moteur d'exercices déterministe.
 * - Génération pseudo-aléatoire reproductible (seed) => tests et rejouabilité.
 * - Chaque exercice est VÉRIFIÉ par un calcul indépendant avant d'être présenté.
 * - Chaque générateur déclare les erreurs typiques (misconceptions) et la
 *   compétence prérequis probablement manquante.
 */
import type { Localized } from "@/curriculum/types";
import type { Scene } from "./whiteboard";
import { UPPER_GENERATORS, upperSolve, upperDiagnose } from "./upper";

export type Answer =
  | { kind: "integer"; value: number }
  | { kind: "qr"; quotient: number; remainder: number }
  | { kind: "fraction"; num: number; den: number }
  | { kind: "choice"; value: "<" | ">" | "=" }
  /** Petits : choisir le bon nombre parmi des propositions (grosses touches). */
  | { kind: "pick"; value: number; options: number[] }
  /** Nombre décimal (au centième près). */
  | { kind: "decimal"; value: number };

export interface Exercise {
  id: string;
  skillId: string;
  generator: string;
  difficulty: 1 | 2 | 3;
  prompt: Localized;
  answer: Answer;
  /** Données brutes, utilisées par le vérificateur et le diagnostic. */
  data: Record<string, number>;
  /** Échelle d'indices socratiques : question → visuel → étape résolue. */
  hints: Localized[];
  /** Correction pas à pas (affichée après les indices ou en bilan). */
  steps: Localized[];
  scene: Scene;
  /** Correction guidée au tableau (petites questions une colonne à la fois), si l'exercice s'y prête. */
  guide?: GuideStep[];
  /** Question finale de la correction guidée (sinon : « Lis le résultat au tableau : combien font … ? »). */
  guideFinal?: Localized;
}

/** Une petite question de la correction guidée, puis ce que le professeur écrit au tableau. */
export interface GuideStep { ask: Localized; answer: number; askScene: Scene; done: Localized; doneScene: Scene; calc: ["+" | "−" | "×", number, number] }

export interface Misconception {
  code: string;
  label: Localized;
  /** Compétence prérequis à sonder en priorité. */
  suspectSkill?: string;
}

/* ---------- RNG reproductible (mulberry32) ---------- */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min,
    pick: <T,>(arr: T[]) => arr[Math.floor(next() * arr.length)],
  };
}
type R = ReturnType<typeof rng>;

const digits = (n: number) => String(n).split("").map(Number);

/* ---------- Générateurs ---------- */
type Body = Omit<Exercise, "id" | "skillId" | "generator" | "difficulty">;
type Gen = (r: R, difficulty: 1 | 2 | 3) => Body;

const columnScene = (a: number, b: number, op: "+" | "−" | "×", title: string): Scene => ({
  title,
  items: [{ type: "column", a, b, op }],
});

const OBJECTS = [
  { e: "🍎", fr: ["pomme", "pommes"], ar: "تفاحة" },
  { e: "⭐", fr: ["étoile", "étoiles"], ar: "نجمة" },
  { e: "🎈", fr: ["ballon", "ballons"], ar: "بالونا" },
  { e: "🐟", fr: ["poisson", "poissons"], ar: "سمكة" },
  { e: "🌸", fr: ["fleur", "fleurs"], ar: "وردة" },
];
/** 3 propositions distinctes, dont la bonne, dans [lo, hi], ordre mélangé (reproductible). */
function pickOptions(r: R, value: number, lo: number, hi: number): number[] {
  const set = new Set([value]);
  const near = [value - 1, value + 1, value - 2, value + 2].filter((v) => v >= lo && v <= hi);
  while (set.size < 3 && near.length) set.add(near.splice(Math.floor(r.next() * near.length), 1)[0]);
  for (let v = lo; set.size < 3 && v <= hi; v++) set.add(v);
  return [...set].sort(() => r.next() - 0.5).sort((a, b) => a - b);
}
const plural = (o: (typeof OBJECTS)[number], n: number) => (n > 1 ? o.fr[1] : o.fr[0]);
/** « de pommes » / « d'étoiles » */
const deFr = (w: string) => (/^[aeiouyéèêh]/i.test(w) ? `d'${w}` : `de ${w}`);

const GENERATORS: Record<string, Gen> = {
  count_10: (r, d) => {
    const o = r.pick(OBJECTS);
    const n = d === 1 ? r.int(1, 5) : r.int(1, 10);
    return {
      prompt: { fr: `Combien ${deFr(o.fr[1])} ?`, ar: `كم ${o.ar}؟` },
      answer: { kind: "pick", value: n, options: pickOptions(r, n, 0, 10) },
      data: { n },
      hints: [
        { fr: "Touche chaque objet avec ton doigt, un par un, et compte à voix haute.", ar: "المس كل شيء بإصبعك واحدا واحدا وعد بصوت عال." },
        { fr: "Compte avec moi : 1, 2, 3… et arrête-toi au dernier objet.", ar: "عد معي: 1، 2، 3… وتوقف عند آخر شيء." },
      ],
      steps: [{ fr: `On compte : ${Array.from({ length: n }, (_, i) => i + 1).join(", ")}. Il y a ${n} ${plural(o, n)}.`, ar: `نعد: ${Array.from({ length: n }, (_, i) => i + 1).join("، ")}. يوجد ${n}.` }],
      scene: { title: "Compter", items: [{ type: "objects", count: n, emoji: o.e }] },
    };
  },

  count_20: (r) => {
    const o = r.pick(OBJECTS);
    const n = r.int(11, 20);
    return {
      prompt: { fr: `Combien ${deFr(o.fr[1])} ? (une rangée = 10)`, ar: `كم ${o.ar}؟ (الصف = 10)` },
      answer: { kind: "pick", value: n, options: pickOptions(r, n, 10, 20) },
      data: { n },
      hints: [
        { fr: "La première rangée est pleine : elle a 10 objets. Combien y en a-t-il dans la deuxième ?", ar: "الصف الأول ممتلئ: فيه 10. كم في الصف الثاني؟" },
        { fr: `10 et encore ${n - 10}. Compte à partir de 10 : 11, 12…`, ar: `10 و${n - 10}. عد انطلاقا من 10: 11، 12…` },
      ],
      steps: [{ fr: `10 + ${n - 10} = ${n}`, ar: `10 + ${n - 10} = ${n}` }],
      scene: { title: "Dizaine et unités", items: [{ type: "objects", count: n, emoji: o.e }] },
    };
  },

  add_10: (r, d) => {
    const o = r.pick(OBJECTS);
    const a = r.int(1, d === 1 ? 4 : 6);
    const b = r.int(1, 10 - a);
    return {
      prompt: { fr: `${a} ${plural(o, a)} et encore ${b}. Combien en tout ?`, ar: `${a} و${b}. كم المجموع؟` },
      answer: { kind: "pick", value: a + b, options: pickOptions(r, a + b, 0, 10) },
      data: { a, b },
      hints: [
        { fr: `Commence par ${a}, puis continue à compter les ${b} autres.`, ar: `ابدأ بـ ${a} ثم واصل العد ${b} أخرى.` },
        { fr: `${a}… ${Array.from({ length: b }, (_, i) => a + i + 1).join(", ")}`, ar: `${a}… ${Array.from({ length: b }, (_, i) => a + i + 1).join("، ")}` },
      ],
      steps: [{ fr: `${a} + ${b} = ${a + b}`, ar: `${a} + ${b} = ${a + b}` }],
      scene: { title: `${a} + ${b}`, items: [{ type: "objects", count: a, plus: b, emoji: o.e }] },
    };
  },

  sub_10: (r, d) => {
    const o = r.pick(OBJECTS);
    const a = r.int(d === 1 ? 2 : 3, 10);
    const b = r.int(1, a - 1);
    return {
      prompt: { fr: `Il y a ${a} ${plural(o, a)}. On en enlève ${b}. Combien en reste-t-il ?`, ar: `يوجد ${a}. نزيل ${b}. كم يبقى؟` },
      answer: { kind: "pick", value: a - b, options: pickOptions(r, a - b, 0, 10) },
      data: { a, b },
      hints: [
        { fr: "Ne compte que les objets qui ne sont pas barrés.", ar: "عد فقط الأشياء غير المشطوبة." },
        { fr: `Sur ${a}, ${b} sont barrés. Compte ceux qui restent.`, ar: `من ${a}، ${b} مشطوبة. عد الباقية.` },
      ],
      steps: [{ fr: `${a} − ${b} = ${a - b}`, ar: `${a} − ${b} = ${a - b}` }],
      scene: { title: `${a} − ${b}`, items: [{ type: "objects", count: a, crossed: b, emoji: o.e }] },
    };
  },

  compare: (r, d) => {
    const max = d === 1 ? 50 : 99;
    const a = r.int(10, max);
    let b = r.int(10, max);
    if (d >= 2 && r.next() < 0.5) b = Number(String(a).split("").reverse().join("")) || b; // piège 45/54
    if (r.next() < 0.1) b = a;
    const v = a < b ? "<" : a > b ? ">" : "=";
    return {
      prompt: { fr: `Complète avec <, > ou = :  ${a} … ${b}`, ar: `أكمل بـ < أو > أو = :  ${a} … ${b}` },
      answer: { kind: "choice", value: v },
      data: { a, b },
      hints: [
        { fr: `Combien de dizaines dans ${a} ? Et dans ${b} ?`, ar: `كم عشرة في ${a}؟ وفي ${b}؟` },
        { fr: `${a} a ${Math.floor(a / 10)} dizaines, ${b} en a ${Math.floor(b / 10)}.`, ar: `في ${a} ${Math.floor(a / 10)} عشرات، وفي ${b} ${Math.floor(b / 10)}.` },
      ],
      steps: [{ fr: `${a} ${v} ${b}`, ar: `${a} ${v} ${b}` }],
      scene: { title: "Comparer", items: [{ type: "blocks", value: a }, { type: "blocks", value: b }] },
    };
  },

  add_no_carry: (r) => {
    const a = r.int(1, 7) * 10 + r.int(0, 5);
    const b = r.int(1, 8 - Math.floor(a / 10)) * 10 + r.int(0, 9 - (a % 10));
    return addLike(a, b);
  },

  add_carry: (r, d) => {
    let a: number, b: number;
    do {
      a = d === 3 ? r.int(100, 899) : r.int(15, 79);
      b = d === 3 ? r.int(100, 899 - (a > 450 ? 400 : 0)) : r.int(15, 89 - Math.floor(a / 10) * 0);
    } while ((a % 10) + (b % 10) < 10 || a + b > 999);
    return addLike(a, b);
  },

  sub_no_borrow: (r) => {
    const a = r.int(3, 9) * 10 + r.int(3, 9);
    const b = r.int(1, Math.floor(a / 10) - 1) * 10 + r.int(0, a % 10);
    return subLike(a, b);
  },

  sub_borrow: (r, d) => {
    let a: number, b: number;
    do {
      a = d === 3 ? r.int(300, 999) : r.int(30, 99);
      b = d === 3 ? r.int(100, a - 50) : r.int(11, a - 5);
    } while (a % 10 >= b % 10 || b >= a);
    return subLike(a, b);
  },

  place_value: (r) => {
    const n = r.int(101, 999);
    const [c, dz, u] = digits(n);
    const ask = r.pick(["centaines", "dizaines", "unités"] as const);
    const val = ask === "centaines" ? c : ask === "dizaines" ? dz : u;
    const arAsk = { centaines: "المئات", dizaines: "العشرات", "unités": "الوحدات" }[ask];
    return {
      prompt: { fr: `Dans le nombre ${n}, quel est le chiffre des ${ask} ?`, ar: `في العدد ${n}، ما هو رقم ${arAsk}؟` },
      answer: { kind: "integer", value: val },
      data: { n, c, dz, u, pos: ask === "centaines" ? 2 : ask === "dizaines" ? 1 : 0 },
      hints: [
        { fr: "Les unités sont tout à droite. Puis viennent les dizaines, puis les centaines.", ar: "الوحدات في أقصى اليمين، ثم العشرات، ثم المئات." },
        { fr: `${n} = ${c * 100} + ${dz * 10} + ${u}`, ar: `${n} = ${c * 100} + ${dz * 10} + ${u}` },
      ],
      steps: [{ fr: `${n} = ${c} centaines, ${dz} dizaines, ${u} unités. Réponse : ${val}.`, ar: `${n} = ${c} مئات و${dz} عشرات و${u} وحدات. الجواب: ${val}.` }],
      scene: { title: "Tableau de numération", items: [{ type: "place_value", value: n }] },
    };
  },

  mul_meaning: (r) => {
    const a = r.int(2, 5);
    const b = r.int(2, 6);
    const sum = Array(a).fill(b).join(" + ");
    return {
      prompt: { fr: `${a} paquets de ${b} billes. Écris le résultat de ${sum}.`, ar: `${a} مجموعات في كل منها ${b} كريات. اكتب ناتج ${sum}.` },
      answer: { kind: "integer", value: a * b },
      data: { a, b },
      hints: [
        { fr: `Combien de fois vois-tu le nombre ${b} ?`, ar: `كم مرة ترى العدد ${b}؟` },
        { fr: `Compte les billes paquet par paquet : ${b}, ${b * 2}, …`, ar: `عد الكريات مجموعة مجموعة: ${b}، ${b * 2}، …` },
      ],
      steps: [{ fr: `${sum} = ${a * b}, donc ${a} × ${b} = ${a * b}.`, ar: `${sum} = ${a * b}، إذن ${a} × ${b} = ${a * b}.` }],
      scene: { title: `${a} × ${b}`, items: [{ type: "groups", groups: a, size: b }] },
    };
  },

  mul_tables: (r, d) => {
    const a = d === 1 ? r.int(2, 5) : r.int(2, 9);
    const b = d === 3 ? r.int(6, 9) : r.int(2, 9);
    return mulTablesFromData(a, b);
  },

  mul_1digit: (r, d) => {
    const a = d === 1 ? r.int(11, 34) : r.int(23, 98);
    const b = d === 1 ? r.int(2, 3) : r.int(3, 9);
    return mul1DigitFromData(a, b);
  },

  fair_share: (r) => {
    const people = r.int(2, 5);
    const each = r.int(2, 6);
    const total = people * each;
    const item = r.pick([
      { fr: "dattes", ar: "تمرات" },
      { fr: "bonbons", ar: "حلويات" },
      { fr: "crayons", ar: "أقلام" },
    ]);
    return {
      prompt: { fr: `On partage équitablement ${total} ${item.fr} entre ${people} enfants. Combien chacun en reçoit-il ?`, ar: `نوزع ${total} ${item.ar} بالتساوي على ${people} أطفال. كم يأخذ كل واحد؟` },
      answer: { kind: "integer", value: each },
      data: { total, people },
      hints: [
        { fr: `Donne 1 ${item.fr} à chaque enfant. Combien en as-tu distribué après un tour ?`, ar: `أعط كل طفل واحدة. كم وزعت بعد دورة واحدة؟` },
        { fr: `Après un tour : ${people}. Combien de tours peux-tu faire avec ${total} ?`, ar: `بعد دورة: ${people}. كم دورة يمكنك أن تقوم بها بـ ${total}؟` },
      ],
      steps: [{ fr: `${people} × ${each} = ${total}, donc chacun reçoit ${each}.`, ar: `${people} × ${each} = ${total}، إذن يأخذ كل واحد ${each}.` }],
      scene: { title: "Partage", items: [{ type: "share", total, people }] },
    };
  },

  div_exact: (r, d) => {
    const b = d === 1 ? r.int(2, 5) : r.int(2, 9);
    const q = r.int(2, 9);
    return divExactFromData(b * q, b);
  },

  div_remainder: (r, d) => {
    const b = d === 1 ? r.int(2, 5) : r.int(3, 9);
    const q = r.int(2, 9);
    const rem = r.int(1, b - 1);
    return divRemainderFromData(b * q + rem, b);
  },

  fraction_shape: (r) => {
    const den = r.pick([2, 3, 4, 6, 8]);
    const num = r.int(1, den - 1);
    return {
      prompt: { fr: "Quelle fraction de la figure est coloriée ? (écris sous la forme : haut/bas)", ar: "ما الكسر الملون من الشكل؟ (اكتب على الشكل: البسط/المقام)" },
      answer: { kind: "fraction", num, den },
      data: { num, den },
      hints: [
        { fr: "En combien de parts égales la figure est-elle coupée ? C'est le nombre du bas.", ar: "إلى كم جزءا متساويا قسم الشكل؟ هذا هو العدد في الأسفل." },
        { fr: `La figure a ${den} parts. Combien sont coloriées ?`, ar: `للشكل ${den} أجزاء. كم جزءا ملونا؟` },
      ],
      steps: [{ fr: `${num} part(s) coloriée(s) sur ${den} : ${num}/${den}.`, ar: `${num} من ${den} ملونة: ${num}/${den}.` }],
      scene: { title: "Fraction", items: [{ type: "fraction_bar", num, den }] },
    };
  },
};

function mulTablesFromData(a: number, b: number): Body {
  return {
    prompt: { fr: `Calcule : ${a} × ${b}`, ar: `احسب: ${a} × ${b}` },
    answer: { kind: "integer", value: a * b },
    data: { a, b },
    hints: [
      { fr: `${a} × ${b}, c'est ${b} ajouté ${a} fois. Tu connais un produit voisin ?`, ar: `${a} × ${b} هو ${b} مجموع ${a} مرات. هل تعرف ناتجا قريبا؟` },
      { fr: `${a - 1} × ${b} = ${(a - 1) * b}. Ajoute encore ${b}.`, ar: `${a - 1} × ${b} = ${(a - 1) * b}. أضف ${b} مرة أخرى.` },
    ],
    steps: [{ fr: `${a} × ${b} = ${a * b}`, ar: `${a} × ${b} = ${a * b}` }],
    scene: { title: `${a} × ${b}`, items: [{ type: "array", rows: a, cols: b }] },
  };
}
function mul1DigitFromData(a: number, b: number): Body {
  const u = (a % 10) * b;
  return {
    prompt: { fr: `Pose et calcule : ${a} × ${b}`, ar: `ضع واحسب: ${a} × ${b}` },
    answer: { kind: "integer", value: a * b },
    data: { a, b },
    hints: [
      { fr: `Commence par les unités : combien font ${a % 10} × ${b} ?`, ar: `ابدأ بالوحدات: كم يساوي ${a % 10} × ${b}؟` },
      { fr: `${a % 10} × ${b} = ${u}. J'écris ${u % 10} et je retiens ${Math.floor(u / 10)}. Maintenant ${Math.floor(a / 10)} × ${b}, plus la retenue.`, ar: `${a % 10} × ${b} = ${u}. أكتب ${u % 10} وأحتفظ بـ ${Math.floor(u / 10)}. الآن ${Math.floor(a / 10)} × ${b} زائد ما احتفظت به.` },
    ],
    steps: [
      { fr: `Unités : ${a % 10} × ${b} = ${u} → j'écris ${u % 10}, je retiens ${Math.floor(u / 10)}.`, ar: `الوحدات: ${a % 10} × ${b} = ${u} ← أكتب ${u % 10} وأحتفظ بـ ${Math.floor(u / 10)}.` },
      { fr: `Dizaines : ${Math.floor(a / 10)} × ${b} = ${Math.floor(a / 10) * b}, + ${Math.floor(u / 10)} = ${Math.floor(a / 10) * b + Math.floor(u / 10)}.`, ar: `العشرات: ${Math.floor(a / 10)} × ${b} = ${Math.floor(a / 10) * b}، + ${Math.floor(u / 10)} = ${Math.floor(a / 10) * b + Math.floor(u / 10)}.` },
      { fr: `Résultat : ${a} × ${b} = ${a * b}.`, ar: `النتيجة: ${a} × ${b} = ${a * b}.` },
    ],
    scene: columnScene(a, b, "×", "Multiplication posée"),
    guide: mulGuide(a, b),
  };
}

const COLS = { fr: ["unités", "dizaines", "centaines", "milliers"], ar: ["الوحدات", "العشرات", "المئات", "الآلاف"] };
const colScene = (title: string, a: number, b: number, op: "+" | "−", focus: number | undefined, result: (number | null)[], carries: (number | null)[]): Scene =>
  ({ title, items: [{ type: "column", a, b, op, focus, result: Array.from(result, (x) => x ?? null), carries: Array.from(carries, (x) => x ?? null) }] });

/** 47 + 38 : « 7 + 8 ? » → j'écris 5, je retiens 1 ; « 4 + 3 + 1 ? » → 8. */
function addGuide(a: number, b: number): GuideStep[] {
  const da = digits(a).reverse(), db = digits(b).reverse(), n = Math.max(da.length, db.length);
  const steps: GuideStep[] = [], result: (number | null)[] = [], carries: (number | null)[] = [];
  let carry = 0;
  for (let c = 0; c < n; c++) {
    const x = da[c] ?? 0, y = db[c] ?? 0, last = c === n - 1;
    const askScene = colScene("Addition posée", a, b, "+", c, result, carries);
    const p = x + y + carry;
    const ask = carry ? { fr: `Combien font ${x} + ${y} + la retenue ${carry} ?`, ar: `كم يساوي ${x} + ${y} + ${carry} المحتفظ بها؟` } : { fr: `Combien font ${x} + ${y} ?`, ar: `كم يساوي ${x} + ${y}؟` };
    const calc: GuideStep["calc"] = ["+", x + carry, y];
    carries[c] = null;
    if (last) String(p).split("").reverse().forEach((d, k) => (result[c + k] = Number(d)));
    else { result[c] = p % 10; if (p >= 10) carries[c + 1] = 1; }
    const done = last
      ? { fr: `${p}. Dernière colonne : j'écris ${p}.`, ar: `${p}. آخر عمود: أكتب ${p}.` }
      : p >= 10
        ? { fr: `${p} : j'écris ${p % 10} sous les ${COLS.fr[c]} et je retiens 1 au-dessus des ${COLS.fr[c + 1]}.`, ar: `${p}: أكتب ${p % 10} تحت ${COLS.ar[c]} وأحتفظ بـ 1 فوق ${COLS.ar[c + 1]}.` }
        : { fr: `${p} : j'écris ${p} sous les ${COLS.fr[c]}.`, ar: `${p}: أكتب ${p} تحت ${COLS.ar[c]}.` };
    steps.push({ ask, answer: p, askScene, calc, done, doneScene: colScene("Addition posée", a, b, "+", c, result, carries) });
    carry = last ? 0 : Math.floor(p / 10);
  }
  return steps;
}

/** 52 − 27 : « 2 − 7, impossible : je casse une dizaine. 12 − 7 ? » → 5 ; « 4 − 2 ? » → 2 (302 − 27 : on casse une centaine). */
function subGuide(a: number, b: number): GuideStep[] {
  const cur = digits(a).reverse(), db = digits(b).reverse(), n = cur.length;
  const steps: GuideStep[] = [], result: (number | null)[] = [], above: (number | null)[] = [];
  for (let c = 0; c < n; c++) {
    const y = db[c] ?? 0, last = c === n - 1, top = cur[c];
    const borrow = top < y;
    if (borrow) {
      let j = c + 1; while (cur[j] === 0) j++;
      cur[j]--; above[j] = cur[j];
      for (let k = c + 1; k < j; k++) { cur[k] = 9; above[k] = 9; }
      cur[c] = top + 10; above[c] = cur[c];
    }
    const x = cur[c];
    const askScene = colScene("Soustraction posée", a, b, "−", c, result, above);
    const ask = borrow
      ? { fr: `${top} − ${y}, c'est impossible : je casse une ${COLS.fr[c + 1].replace(/s$/, "")}. Combien font ${x} − ${y} ?`, ar: `${top} − ${y} غير ممكن: أفك واحدة من ${COLS.ar[c + 1]}. كم يساوي ${x} − ${y}؟` }
      : { fr: `Combien font ${x} − ${y} ?`, ar: `كم يساوي ${x} − ${y}؟` };
    const v = x - y;
    if (!(last && v === 0 && c > 0)) result[c] = v;
    const done = { fr: `${x} − ${y} = ${v} : j'écris ${v} sous les ${COLS.fr[c]}.`, ar: `${x} − ${y} = ${v}: أكتب ${v} تحت ${COLS.ar[c]}.` };
    steps.push({ ask, answer: v, askScene, calc: ["−", x, y], done, doneScene: colScene("Soustraction posée", a, b, "−", c, result, above) });
  }
  return steps;
}

/** 42 ÷ 6 : on cherche dans la table de 6 (6 × 5 = 30, pas assez ; 6 × 7 = 42). Avec reste : a − b × q. */
function divGuide(a: number, b: number): GuideStep[] {
  const q = Math.floor(a / b), rem = a % b;
  const lines: { text: string; ar?: string; tone?: "focus" | "no" | "ok" }[] = [];
  const sc = (extra?: { text: string; ar?: string; tone?: "focus" | "no" | "ok" }): Scene => ({ title: `${a} ÷ ${b} : table de ${b}`, items: [{ type: "lines", lines: extra ? [...lines, extra] : [...lines] }] });
  const steps: GuideStep[] = [];
  const tryK = q >= 3 ? q - 2 : null;
  if (tryK) {
    const askScene = sc({ text: `${b} × ${tryK} = ?`, tone: "focus" });
    lines.push({ text: `${b} × ${tryK} = ${b * tryK}  (moins que ${a})`, ar: `${b} × ${tryK} = ${b * tryK}  (أقل من ${a})`, tone: "no" });
    steps.push({ ask: { fr: `Cherchons dans la table de ${b}. Combien font ${b} × ${tryK} ?`, ar: `لنبحث في جدول ${b}. كم يساوي ${b} × ${tryK}؟` }, answer: b * tryK, askScene, calc: ["×", b, tryK],
      done: { fr: `${b * tryK} : c'est moins que ${a}, on peut aller plus loin.`, ar: `${b * tryK}: أقل من ${a}، يمكن أن نذهب أبعد.` }, doneScene: sc() });
  }
  {
    const askScene = sc({ text: `${b} × ${q} = ?`, tone: "focus" });
    lines.push({ text: `${b} × ${q} = ${b * q}${rem ? `  (≤ ${a})` : `  ✔`}`, tone: "ok" });
    steps.push({ ask: { fr: `${tryK ? "Et" : `Cherchons dans la table de ${b}.`} ${tryK ? "c" : "C"}ombien font ${b} × ${q} ?`, ar: `${tryK ? "و" : `لنبحث في جدول ${b}.`} كم يساوي ${b} × ${q}؟` }, answer: b * q, askScene, calc: ["×", b, q],
      done: rem ? { fr: `${b * q} : c'est le plus grand de la table qui ne dépasse pas ${a}. Le quotient est ${q}.`, ar: `${b * q}: أكبر عدد في الجدول لا يتجاوز ${a}. الخارج هو ${q}.` }
        : { fr: `${b} × ${q} = ${a} : on y est ! Donc ${a} ÷ ${b} = ${q}.`, ar: `${b} × ${q} = ${a}: وجدناه! إذن ${a} ÷ ${b} = ${q}.` }, doneScene: sc() });
  }
  if (rem) {
    const askScene = sc({ text: `${a} − ${b * q} = ?`, tone: "focus" });
    lines.push({ text: `reste : ${a} − ${b * q} = ${rem}  (${rem} < ${b} ✔)`, ar: `الباقي: ${a} − ${b * q} = ${rem}  (${rem} < ${b} ✔)`, tone: "ok" });
    steps.push({ ask: { fr: `Combien reste-t-il ? Combien font ${a} − ${b * q} ?`, ar: `كم يبقى؟ كم يساوي ${a} − ${b * q}؟` }, answer: rem, askScene, calc: ["−", a, b * q],
      done: { fr: `Il reste ${rem}, plus petit que ${b} ✔. Donc ${a} ÷ ${b} = ${q} reste ${rem}.`, ar: `يبقى ${rem}، أصغر من ${b} ✔. إذن ${a} ÷ ${b} = ${q} والباقي ${rem}.` }, doneScene: sc() });
  }
  return steps;
}

/** 96 × 4 : on surligne le 6, « Combien font 6 × 4 ? », on écrit 4 et on retient 2, etc. */
function mulGuide(a: number, b: number): GuideStep[] {
  const ds = digits(a).reverse(); // depuis les unités
  const COL_FR = ["unités", "dizaines", "centaines"], COL_AR = ["الوحدات", "العشرات", "المئات"];
  const steps: GuideStep[] = [];
  const result: (number | null)[] = [], carries: (number | null)[] = [];
  const scene = (focus?: number): Scene => ({ title: "Multiplication posée", items: [{ type: "column", a, b, op: "×", focus, result: Array.from(result, (x) => x ?? null), carries: Array.from(carries, (x) => x ?? null) }] });
  let carry = 0;
  ds.forEach((d, c) => {
    const p = d * b, last = c === ds.length - 1;
    const askScene = scene(c);
    if (carry === 0) {
      const v = p;
      if (last) { String(v).split("").reverse().forEach((x, k) => (result[c + k] = Number(x))); }
      else { result[c] = v % 10; if (v >= 10) carries[c + 1] = Math.floor(v / 10); }
      steps.push({
        ask: { fr: `Combien font ${d} × ${b} ?`, ar: `كم يساوي ${d} × ${b}؟` }, answer: p, askScene, calc: ["×", d, b],
        done: last
          ? { fr: `${d} × ${b} = ${p}. C'est la dernière colonne : j'écris ${p}.`, ar: `${d} × ${b} = ${p}. هذا آخر عمود: أكتب ${p}.` }
          : v >= 10
            ? { fr: `${d} × ${b} = ${p}. J'écris ${v % 10} sous les ${COL_FR[c]} et je retiens ${Math.floor(v / 10)} au-dessus des ${COL_FR[c + 1]}.`, ar: `${d} × ${b} = ${p}. أكتب ${v % 10} تحت ${COL_AR[c]} وأحتفظ بـ ${Math.floor(v / 10)} فوق ${COL_AR[c + 1]}.` }
            : { fr: `${d} × ${b} = ${p}. J'écris ${v} sous les ${COL_FR[c]}, pas de retenue.`, ar: `${d} × ${b} = ${p}. أكتب ${v} تحت ${COL_AR[c]}، لا احتفاظ.` },
        doneScene: scene(c),
      });
      carry = last ? 0 : Math.floor(v / 10);
    } else {
      steps.push({ ask: { fr: `Combien font ${d} × ${b} ?`, ar: `كم يساوي ${d} × ${b}؟` }, answer: p, askScene, calc: ["×", d, b], done: { fr: `${d} × ${b} = ${p}. N'oublie pas la retenue ${carry} !`, ar: `${d} × ${b} = ${p}. لا تنس ${carry} المحتفظ بها!` }, doneScene: askScene });
      const v = p + carry;
      const plusScene = scene(c);
      carries[c] = null;
      if (last) { String(v).split("").reverse().forEach((x, k) => (result[c + k] = Number(x))); }
      else { result[c] = v % 10; if (v >= 10) carries[c + 1] = Math.floor(v / 10); }
      steps.push({
        ask: { fr: `${p} + la retenue ${carry}, combien ?`, ar: `${p} + ${carry} المحتفظ بها، كم؟` }, answer: v, askScene: plusScene, calc: ["+", p, carry],
        done: last
          ? { fr: `${p} + ${carry} = ${v}. C'est la dernière colonne : j'écris ${v}.`, ar: `${p} + ${carry} = ${v}. هذا آخر عمود: أكتب ${v}.` }
          : { fr: `${p} + ${carry} = ${v}. J'écris ${v % 10} sous les ${COL_FR[c]}${v >= 10 ? ` et je retiens ${Math.floor(v / 10)}` : ""}.`, ar: `${p} + ${carry} = ${v}. أكتب ${v % 10} تحت ${COL_AR[c]}${v >= 10 ? ` وأحتفظ بـ ${Math.floor(v / 10)}` : ""}.` },
        doneScene: scene(c),
      });
      carry = last ? 0 : Math.floor(v / 10);
    }
  });
  return steps;
}
function divExactFromData(a: number, b: number): Body {
  const q = a / b;
  return {
    prompt: { fr: `Calcule : ${a} ÷ ${b}`, ar: `احسب: ${a} ÷ ${b}` },
    answer: { kind: "integer", value: q },
    data: { a, b },
    hints: [
      { fr: `Cherche dans la table de ${b} : ${b} × ? = ${a}`, ar: `ابحث في جدول ${b}: ${b} × ؟ = ${a}` },
      { fr: `${b} × ${q - 1} = ${b * (q - 1)}. Encore un peu…`, ar: `${b} × ${q - 1} = ${b * (q - 1)}. قليلا بعد…` },
    ],
    steps: [{ fr: `${b} × ${q} = ${a}, donc ${a} ÷ ${b} = ${q}.`, ar: `${b} × ${q} = ${a}، إذن ${a} ÷ ${b} = ${q}.` }],
    scene: { title: `${a} ÷ ${b}`, items: [{ type: "share", total: a, people: b }] },
    guide: divGuide(a, b),
    guideFinal: { fr: `Lis le tableau : combien font ${a} ÷ ${b} ?`, ar: `اقرأ السبورة: كم يساوي ${a} ÷ ${b}؟` },
  };
}
function divRemainderFromData(a: number, b: number): Body {
  const q = Math.floor(a / b);
  const rem = a % b;
  return {
    prompt: { fr: `Effectue la division de ${a} par ${b}. Écris le quotient puis le reste, sous la forme : … reste …`, ar: `أنجز قسمة ${a} على ${b}. اكتب الخارج ثم الباقي على الشكل: … والباقي …` },
    answer: { kind: "qr", quotient: q, remainder: rem },
    data: { a, b },
    hints: [
      { fr: `Quel est le plus grand nombre de la table de ${b} qui ne dépasse pas ${a} ?`, ar: `ما هو أكبر عدد في جدول ${b} لا يتجاوز ${a}؟` },
      { fr: `${b} × ${q} = ${b * q} et ${b} × ${q + 1} = ${b * (q + 1)} (trop grand). Combien reste-t-il entre ${b * q} et ${a} ?`, ar: `${b} × ${q} = ${b * q} و ${b} × ${q + 1} = ${b * (q + 1)} (أكبر). كم يبقى بين ${b * q} و ${a}؟` },
    ],
    steps: [
      { fr: `${b} × ${q} = ${b * q} ≤ ${a} < ${b * (q + 1)}`, ar: `${b} × ${q} = ${b * q} ≤ ${a} < ${b * (q + 1)}` },
      { fr: `${a} − ${b * q} = ${rem}. Le reste ${rem} est plus petit que ${b} ✔`, ar: `${a} − ${b * q} = ${rem}. الباقي ${rem} أصغر من ${b} ✔` },
      { fr: `${a} = (${b} × ${q}) + ${rem}`, ar: `${a} = (${b} × ${q}) + ${rem}` },
    ],
    scene: { title: `${a} ÷ ${b}`, items: [{ type: "share", total: a, people: b }] },
    guide: divGuide(a, b),
    guideFinal: { fr: `Lis le tableau : ${a} ÷ ${b}, quel est le quotient et le reste ?`, ar: `اقرأ السبورة: ${a} ÷ ${b}، ما الخارج وما الباقي؟` },
  };
}

function addLike(a: number, b: number): Body {
  const s = a + b;
  return {
    prompt: { fr: `Calcule : ${a} + ${b}`, ar: `احسب: ${a} + ${b}` },
    answer: { kind: "integer", value: s },
    data: { a, b },
    hints: [
      { fr: `Commence par les unités : ${a % 10} + ${b % 10} = ?`, ar: `ابدأ بالوحدات: ${a % 10} + ${b % 10} = ؟` },
      { fr: `${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}. ${(a % 10) + (b % 10) >= 10 ? "C'est 10 ou plus : je retiens 1 dizaine." : "Pas de retenue."}`, ar: `${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}. ${(a % 10) + (b % 10) >= 10 ? "10 أو أكثر: أحتفظ بعشرة." : "لا احتفاظ."}` },
    ],
    steps: [{ fr: `${a} + ${b} = ${s}`, ar: `${a} + ${b} = ${s}` }],
    scene: columnScene(a, b, "+", "Addition posée"),
    guide: addGuide(a, b),
  };
}
function subLike(a: number, b: number): Body {
  const s = a - b;
  return {
    prompt: { fr: `Calcule : ${a} − ${b}`, ar: `احسب: ${a} − ${b}` },
    answer: { kind: "integer", value: s },
    data: { a, b },
    hints: [
      { fr: `Unités : peux-tu enlever ${b % 10} à ${a % 10} ?`, ar: `الوحدات: هل يمكنك طرح ${b % 10} من ${a % 10}؟` },
      a % 10 < b % 10
        ? { fr: `Non : je casse une dizaine. ${a % 10} devient ${(a % 10) + 10}, et ${(a % 10) + 10} − ${b % 10} = ${(a % 10) + 10 - (b % 10)}.`, ar: `لا: أفك عشرة. ${a % 10} يصبح ${(a % 10) + 10}، و ${(a % 10) + 10} − ${b % 10} = ${(a % 10) + 10 - (b % 10)}.` }
        : { fr: `Oui : ${a % 10} − ${b % 10} = ${(a % 10) - (b % 10)}. Fais pareil avec les dizaines.`, ar: `نعم: ${a % 10} − ${b % 10} = ${(a % 10) - (b % 10)}. افعل نفس الشيء مع العشرات.` },
    ],
    steps: [{ fr: `${a} − ${b} = ${s}`, ar: `${a} − ${b} = ${s}` }],
    scene: columnScene(a, b, "−", "Soustraction posée"),
    guide: subGuide(a, b),
  };
}

/* ---------- Vérification indépendante ---------- */
/** Recalcule la réponse attendue à partir des données brutes, sans réutiliser le code du générateur. */
export function independentSolve(generator: string, d: Record<string, number>): Answer | null {
  switch (generator) {
    case "count_10":
    case "count_20": {
      let c = 0; for (let i = 0; i < d.n; i++) c++; // compter un par un
      return { kind: "pick", value: c, options: [] };
    }
    case "add_10": { let c = d.a; for (let i = 0; i < d.b; i++) c++; return { kind: "pick", value: c, options: [] }; }
    case "sub_10": { let c = d.a; for (let i = 0; i < d.b; i++) c--; return { kind: "pick", value: c, options: [] }; }
    case "compare":
      return { kind: "choice", value: Math.sign(d.a - d.b) === -1 ? "<" : Math.sign(d.a - d.b) === 1 ? ">" : "=" };
    case "add_no_carry":
    case "add_carry":
      return { kind: "integer", value: d.a + d.b };
    case "sub_no_borrow":
    case "sub_borrow":
      return { kind: "integer", value: d.a - d.b };
    case "place_value":
      return { kind: "integer", value: Math.floor(d.n / 10 ** d.pos) % 10 };
    case "mul_meaning":
    case "mul_tables":
    case "mul_1digit": {
      let s = 0;
      for (let i = 0; i < d.b; i++) s += d.a; // addition répétée : chemin de calcul différent
      return { kind: "integer", value: s };
    }
    case "fair_share":
      return { kind: "integer", value: d.total / d.people };
    case "div_exact":
      return { kind: "integer", value: d.a / d.b };
    case "div_remainder": {
      let q = 0, rest = d.a;
      while (rest >= d.b) { rest -= d.b; q++; } // soustractions successives
      return { kind: "qr", quotient: q, remainder: rest };
    }
    case "fraction_shape":
      return { kind: "fraction", num: d.num, den: d.den };
    default:
      return upperSolve(generator, d);
  }
}

export function answersEqual(x: Answer, y: Answer): boolean {
  if (x.kind !== y.kind) return false;
  switch (x.kind) {
    case "integer": return x.value === (y as typeof x).value;
    case "choice": return x.value === (y as typeof x).value;
    case "pick": return x.value === (y as typeof x).value;
    case "qr": return x.quotient === (y as typeof x).quotient && x.remainder === (y as typeof x).remainder;
    case "fraction": { const z = y as typeof x; return z.den > 0 && x.den > 0 && x.num * z.den === z.num * x.den; } // fractions égales (2/4 = 1/2)
    case "decimal": return Math.round(x.value * 100) === Math.round((y as typeof x).value * 100);
  }
}

export function validateExercise(ex: Exercise): { ok: boolean; reason?: string } {
  const expected = independentSolve(ex.generator, ex.data);
  if (!expected) return { ok: false, reason: "Aucun solveur indépendant" };
  if (!answersEqual(expected, ex.answer)) return { ok: false, reason: "Réponse incohérente" };
  const nums = Object.values(ex.data);
  if (nums.some((n) => !Number.isFinite(n) || n < 0 || !Number.isInteger(n))) return { ok: false, reason: "Données invalides" };
  if (ex.answer.kind === "integer" && (ex.answer.value < 0 || !Number.isInteger(ex.answer.value))) return { ok: false, reason: "Réponse hors primaire" };
  if (ex.answer.kind === "qr" && ex.answer.remainder >= ex.data.b) return { ok: false, reason: "Reste ≥ diviseur" };
  if (ex.guide) {
    // Chaque petite question est recalculée autrement (comptage / addition répétée).
    const calc = ([op, x, y]: GuideStep["calc"]) => { let r = x; if (op === "×") { r = 0; for (let i = 0; i < y; i++) for (let k = 0; k < x; k++) r++; } else for (let i = 0; i < y; i++) r += op === "+" ? 1 : -1; return r; };
    if (ex.guide.some((g) => calc(g.calc) !== g.answer || g.answer < 0)) return { ok: false, reason: "Correction guidée incohérente" };
    const lastItem = ex.guide.at(-1)!.doneScene.items[0];
    if (lastItem?.type === "column") {
      const written = Number([...(lastItem.result ?? [])].reverse().map((d) => d ?? 0).join(""));
      if (expected.kind !== "integer" || written !== expected.value) return { ok: false, reason: "Résultat guidé ≠ solveur" };
    } else if (expected.kind === "qr") {
      if (ex.guide.at(-1)!.answer !== expected.remainder || !ex.guide.some((g) => g.calc[0] === "×" && g.calc[2] === expected.quotient)) return { ok: false, reason: "Division guidée ≠ solveur" };
    } else if (expected.kind === "integer" && ex.generator.startsWith("div")) {
      if (!ex.guide.some((g) => g.calc[0] === "×" && g.calc[2] === expected.value && g.answer === ex.data.a)) return { ok: false, reason: "Division guidée ≠ solveur" };
    }
  }
  if (ex.answer.kind === "pick") {
    const o = ex.answer.options;
    if (o.length !== 3 || new Set(o).size !== 3 || !o.includes(ex.answer.value) || o.some((v) => v < 0)) return { ok: false, reason: "Propositions invalides" };
  }
  return { ok: true };
}

let counter = 0;
export function generateExercise(skillId: string, generator: string, difficulty: 1 | 2 | 3, seed: number): Exercise {
  const gen = GENERATORS[generator];
  if (!gen) throw new Error(`Générateur inconnu : ${generator}`);
  for (let attempt = 0; attempt < 20; attempt++) {
    const body = gen(rng(seed + attempt * 7919), difficulty);
    const ex: Exercise = { id: `${generator}-${seed}-${attempt}-${counter++}`, skillId, generator, difficulty, ...body };
    if (validateExercise(ex).ok) return ex;
  }
  throw new Error(`Impossible de générer un exercice valide pour ${generator}`);
}

Object.assign(GENERATORS, UPPER_GENERATORS);
export const GENERATOR_IDS = Object.keys(GENERATORS);

const FROM_DATA: Record<string, (a: number, b: number) => Body> = {
  add_no_carry: addLike, add_carry: addLike, sub_no_borrow: subLike, sub_borrow: subLike,
  mul_tables: mulTablesFromData, mul_1digit: mul1DigitFromData, div_exact: divExactFromData, div_remainder: divRemainderFromData,
};

/** Construit un exercice à partir de nombres donnés (ex. lus sur une photo de devoir), puis le vérifie. */
export function exerciseFromData(skillId: string, generator: string, a: number, b: number): Exercise | null {
  const f = FROM_DATA[generator];
  if (!f) return null;
  const ex: Exercise = { id: `hw-${generator}-${a}-${b}-${counter++}`, skillId, generator, difficulty: 2, ...f(a, b) };
  return validateExercise(ex).ok ? ex : null;
}

/* ---------- Analyse des réponses de l'enfant ---------- */
const AR_DIGITS: Record<string, string> = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" };

export function normalizeInput(raw: string): string {
  return raw
    .replace(/[٠-٩]/g, (c) => AR_DIGITS[c])
    .replace(/[‏‎]/g, "")
    .trim()
    .toLowerCase();
}

export function parseAnswer(raw: string, expectedKind: Answer["kind"]): Answer | null {
  const s = normalizeInput(raw);
  if (expectedKind === "pick") {
    const n = s.match(/\d+/g)?.map(Number) ?? [];
    return n.length === 1 ? { kind: "pick", value: n[0], options: [] } : null;
  }
  if (expectedKind === "choice") {
    if (/^(<|inf|plus petit|أصغر|صغر)/.test(s)) return { kind: "choice", value: "<" };
    if (/^(>|sup|plus grand|أكبر|كبر)/.test(s)) return { kind: "choice", value: ">" };
    if (/^(=|égal|egal|يساوي|بحال)/.test(s)) return { kind: "choice", value: "=" };
    return null;
  }
  if (expectedKind === "fraction") {
    const m = s.match(/^(\d+)\s*(\/|sur|على|من)\s*(\d+)$/);
    return m ? { kind: "fraction", num: Number(m[1]), den: Number(m[3]) } : null;
  }
  if (expectedKind === "decimal") {
    const m = s.replace(/\s/g, "").match(/^(\d+)(?:[,.٫](\d{1,3}))?$/);
    return m ? { kind: "decimal", value: Number(`${m[1]}.${m[2] ?? "0"}`) } : null;
  }
  const nums = s.match(/\d+/g)?.map(Number) ?? [];
  if (expectedKind === "qr") {
    if (nums.length >= 2) return { kind: "qr", quotient: nums[0], remainder: nums[1] };
    if (nums.length === 1) return { kind: "qr", quotient: nums[0], remainder: 0 };
    return null;
  }
  if (nums.length !== 1) return null;
  return { kind: "integer", value: nums[0] };
}

/** Détecte l'erreur typique derrière une mauvaise réponse. */
export function diagnoseError(ex: Exercise, given: Answer): Misconception | null {
  const up = upperDiagnose(ex, given);
  if (up !== undefined) return up;
  const { a, b } = ex.data;
  if (given.kind === "integer" && ex.answer.kind === "integer") {
    const v = given.value;
    switch (ex.generator) {
      case "add_carry": {
        const noCarry = Number(digits(a).reverse().map((x, i) => (x + (digits(b).reverse()[i] ?? 0)) % 10).reverse().join(""));
        if (v === noCarry) return { code: "forgot_carry", label: { fr: "Oubli de la retenue", ar: "نسيان الاحتفاظ" }, suspectSkill: "ma.math.add.no_carry" };
        if (Math.abs(v - (a + b)) === 10) return { code: "carry_misplaced", label: { fr: "Retenue mal placée", ar: "خطأ في موضع الاحتفاظ" } };
        break;
      }
      case "sub_borrow": {
        const da = digits(a).reverse(), db = digits(b).reverse();
        const smallerFromLarger = Number(da.map((x, i) => Math.abs(x - (db[i] ?? 0))).reverse().join(""));
        if (v === smallerFromLarger) return { code: "smaller_from_larger", label: { fr: "Soustrait le petit chiffre du grand dans chaque colonne", ar: "طرح الرقم الأصغر من الأكبر في كل عمود" }, suspectSkill: "ma.math.num.place_value_1000" };
        if (v === a - b + 10) return { code: "forgot_borrow", label: { fr: "Oubli de la retenue (dizaine cassée non retirée)", ar: "نسيان طرح العشرة المستلفة" } };
        break;
      }
      case "mul_tables":
      case "mul_1digit":
      case "mul_meaning":
        if (v === a + b) return { code: "added_instead", label: { fr: "A additionné au lieu de multiplier", ar: "جمع بدل أن يضرب" }, suspectSkill: "ma.math.mul.meaning" };
        if (v === a * (b + 1) || v === a * (b - 1) || v === (a + 1) * b || v === (a - 1) * b) return { code: "table_slip", label: { fr: "Erreur d'une ligne dans la table", ar: "خطأ بسطر في الجدول" }, suspectSkill: "ma.math.mul.tables" };
        if (ex.generator === "mul_1digit") {
          const noCarry = Math.floor(a / 10) * b * 10 + ((a % 10) * b) % 10;
          if (v === noCarry) return { code: "mul_forgot_carry", label: { fr: "Oubli de la retenue dans la multiplication", ar: "نسيان الاحتفاظ في الضرب" }, suspectSkill: "ma.math.add.carry" };
        }
        break;
      case "div_exact":
      case "fair_share": {
        const total = ex.data.a ?? ex.data.total;
        const div = ex.data.b ?? ex.data.people;
        if (v === total * div) return { code: "multiplied_instead", label: { fr: "A multiplié au lieu de diviser", ar: "ضرب بدل أن يقسم" }, suspectSkill: "ma.math.div.fair_share" };
        if (v === total - div) return { code: "subtracted_once", label: { fr: "A soustrait une seule fois", ar: "طرح مرة واحدة فقط" }, suspectSkill: "ma.math.div.fair_share" };
        if (v * div !== total) return { code: "table_unknown", label: { fr: "Lien avec la table de multiplication non fait", ar: "لم يربط بجدول الضرب" }, suspectSkill: "ma.math.mul.tables" };
        break;
      }
      case "place_value":
        if (v === digits(ex.data.n)[ex.data.pos]) return { code: "reversed_positions", label: { fr: "Lit les positions de gauche à droite", ar: "يقرأ المراتب من اليسار" } };
        break;
    }
  }
  if (given.kind === "pick" && ex.answer.kind === "pick") {
    const v = given.value, want = ex.answer.value;
    if (ex.generator === "add_10" && (v === a || v === b)) return { code: "counted_one_group", label: { fr: "N'a compté qu'un seul groupe", ar: "عد مجموعة واحدة فقط" }, suspectSkill: "ma.math.num.count_10" };
    if (ex.generator === "sub_10" && v === a + b) return { code: "added_instead_sub", label: { fr: "A ajouté au lieu d'enlever", ar: "أضاف بدل أن يزيل" } };
    if (ex.generator === "sub_10" && v === b) return { code: "gave_removed", label: { fr: "A compté les objets enlevés", ar: "عد الأشياء المزالة" } };
    if (ex.generator === "sub_10" && v === a) return { code: "ignored_removal", label: { fr: "N'a pas enlevé les objets barrés", ar: "لم يزل الأشياء المشطوبة" } };
    if (Math.abs(v - want) === 1) return { code: "counting_slip", label: { fr: "Erreur de comptage d'un objet", ar: "خطأ بشيء واحد في العد" }, suspectSkill: ex.generator === "count_20" ? "ma.math.num.count_10" : undefined };
  }
  if (given.kind === "qr" && ex.answer.kind === "qr") {
    if (given.remainder >= b) return { code: "remainder_too_big", label: { fr: "Le reste est plus grand que le diviseur", ar: "الباقي أكبر من القاسم" }, suspectSkill: "ma.math.mul.tables" };
    if (given.quotient === ex.answer.quotient && given.remainder === 0) return { code: "ignored_remainder", label: { fr: "A oublié le reste", ar: "نسي الباقي" } };
    if (given.quotient * b + given.remainder !== a) return { code: "qr_inconsistent", label: { fr: "Quotient × diviseur + reste ≠ dividende", ar: "الخارج × القاسم + الباقي ≠ المقسوم" }, suspectSkill: "ma.math.div.exact" };
  }
  if (given.kind === "fraction" && ex.answer.kind === "fraction") {
    if (given.num === ex.answer.den && given.den === ex.answer.num) return { code: "fraction_inverted", label: { fr: "Numérateur et dénominateur inversés", ar: "قلب البسط والمقام" } };
    if (given.num === ex.answer.num && given.den === ex.answer.den - ex.answer.num) return { code: "part_over_rest", label: { fr: "A comparé coloriées / non coloriées", ar: "قارن الملون بغير الملون" }, suspectSkill: "ma.math.div.fair_share" };
  }
  if (given.kind === "choice" && ex.answer.kind === "choice" && a !== undefined) {
    if (Math.floor(a / 10) !== Math.floor(b / 10) && (a % 10 > b % 10) !== (a > b)) return { code: "compared_units_first", label: { fr: "A comparé les unités avant les dizaines", ar: "قارن الوحدات قبل العشرات" } };
  }
  return null;
}
