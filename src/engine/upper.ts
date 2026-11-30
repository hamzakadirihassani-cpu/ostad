/**
 * Générateurs des notions de la 1re à la 6e année ajoutées d'après le programme marocain 2021
 * (compétences de fin d'année, pp. 289–291 ; programmes 5e et 6e, pp. 319–331).
 * Chaque générateur a : un solveur indépendant (calcul fait AUTREMENT : boucles, comptage,
 * recherche exhaustive) et des erreurs typiques. Module sans import de valeurs (pas de cycle).
 */
import type { Localized } from "@/curriculum/types";
import type { Answer, Exercise, Misconception } from "./exercises";
import type { Scene } from "./whiteboard";

type R = { int: (min: number, max: number) => number; pick: <T>(arr: T[]) => T };
type Body = Omit<Exercise, "id" | "skillId" | "generator" | "difficulty">;
type Gen = (r: R, d: 1 | 2 | 3) => Body;

const L = (fr: string, ar: string): Localized => ({ fr, ar });
const lines = (title: string, ls: [string, string][]): Scene => ({ title, items: [{ type: "lines", lines: ls.map(([text, ar]) => ({ text, ar })) }] });
/** Nombre décimal (en centièmes) écrit à la française : 345 → « 3,45 ». */
export const dec = (v100: number, places = 2) => {
  const s = (v100 / 100).toFixed(places);
  return s.replace(".", ",");
};
const PLACES_FR = ["unités", "dizaines", "centaines", "unités de mille", "dizaines de mille", "centaines de mille", "unités de millions", "dizaines de millions", "centaines de millions"];
const PLACES_AR = ["الوحدات", "العشرات", "المئات", "وحدات الآلاف", "عشرات الآلاف", "مئات الآلاف", "وحدات الملايين", "عشرات الملايين", "مئات الملايين"];
const spaced = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

/* ---------- Générateurs ---------- */
function placeValue(min: number, max: number, title: string): Gen {
  return (r) => {
    const n = r.int(min, max);
    const len = String(n).length;
    const pos = r.int(0, len - 1); // depuis les unités
    const digit = Number(String(n)[len - 1 - pos]);
    return {
      prompt: L(`Dans le nombre ${spaced(n)}, quel est le chiffre des ${PLACES_FR[pos]} ?`, `في العدد ${spaced(n)}، ما هو رقم ${PLACES_AR[pos]}؟`),
      answer: { kind: "integer", value: digit },
      data: { n, pos },
      hints: [L("Range le nombre dans un tableau de numération, en partant des unités à droite.", "ضع العدد في جدول العد، ابتداء من الوحدات على اليمين."), L(`Compte les colonnes depuis la droite : unités, dizaines, centaines…`, `عد الأعمدة من اليمين: الوحدات، العشرات، المئات…`)],
      steps: [L(`${spaced(n)} : le chiffre des ${PLACES_FR[pos]} est ${digit}.`, `${spaced(n)}: رقم ${PLACES_AR[pos]} هو ${digit}.`)],
      scene: lines(title, [[spaced(n), spaced(n)], [`${PLACES_FR[pos]} → ?`, `${PLACES_AR[pos]} ← ؟`]]),
    };
  };
}

export const UPPER_GENERATORS: Record<string, Gen> = {
  tens_units: (r) => {
    const n = r.int(21, 99), ask = r.int(0, 1); // 0 = dizaines, 1 = unités
    const v = ask === 0 ? Math.floor(n / 10) : n % 10;
    return {
      prompt: ask === 0 ? L(`Combien de dizaines dans ${n} ?`, `كم عشرة في ${n}؟`) : L(`Combien d'unités dans ${n} ?`, `كم وحدة في ${n}؟`),
      answer: { kind: "integer", value: v }, data: { n, ask },
      hints: [L("Un paquet de 10, c'est une dizaine. Le chiffre de gauche compte les paquets.", "حزمة من 10 هي عشرة. الرقم على اليسار يعد الحزم."), L(`${n} = ${Math.floor(n / 10)} paquets de 10 et ${n % 10} en plus.`, `${n} = ${Math.floor(n / 10)} حزم من 10 و${n % 10} زيادة.`)],
      steps: [L(`${n} = ${Math.floor(n / 10)} dizaines et ${n % 10} unités.`, `${n} = ${Math.floor(n / 10)} عشرات و${n % 10} وحدات.`)],
      scene: { title: "Dizaine et unités", items: [{ type: "blocks", value: n }] },
    };
  },
  length_m_cm: (r) => {
    const m = r.int(1, 9), cm = r.int(1, 99);
    return {
      prompt: L(`${m} m ${cm} cm = combien de centimètres ?`, `${m} م ${cm} سم = كم سنتيمترا؟`),
      answer: { kind: "integer", value: m * 100 + cm }, data: { m, cm },
      hints: [L("1 mètre = 100 centimètres.", "1 متر = 100 سنتيمتر."), L(`${m} m = ${m} × 100 cm. Ajoute ensuite ${cm} cm.`, `${m} م = ${m} × 100 سم. ثم أضف ${cm} سم.`)],
      steps: [L(`${m} × 100 = ${m * 100} ; ${m * 100} + ${cm} = ${m * 100 + cm} cm.`, `${m} × 100 = ${m * 100}؛ ${m * 100} + ${cm} = ${m * 100 + cm} سم.`)],
      scene: lines("Mesures", [["1 m = 100 cm", "1 م = 100 سم"], [`${m} m ${cm} cm = ? cm`, `${m} م ${cm} سم = ؟ سم`]]),
    };
  },
  money: (r) => {
    const b20 = r.int(1, 4), c5 = r.int(1, 5), c1 = r.int(0, 4);
    const total = b20 * 20 + c5 * 5 + c1;
    return {
      prompt: L(`Tu as ${b20} billet(s) de 20 DH, ${c5} pièce(s) de 5 DH et ${c1} pièce(s) de 1 DH. Combien de dirhams en tout ?`, `لديك ${b20} ورقة من فئة 20 درهما و${c5} قطعة من فئة 5 دراهم و${c1} قطعة من فئة درهم واحد. كم درهما في المجموع؟`),
      answer: { kind: "integer", value: total }, data: { b20, c5, c1 },
      hints: [L("Compte d'abord les billets de 20, puis les pièces de 5, puis les pièces de 1.", "احسب أولا أوراق 20 ثم قطع 5 ثم قطع الدرهم."), L(`${b20} × 20 = ${b20 * 20} ; ${c5} × 5 = ${c5 * 5}.`, `${b20} × 20 = ${b20 * 20}؛ ${c5} × 5 = ${c5 * 5}.`)],
      steps: [L(`${b20 * 20} + ${c5 * 5} + ${c1} = ${total} DH.`, `${b20 * 20} + ${c5 * 5} + ${c1} = ${total} درهما.`)],
      scene: lines("Mesures", [[`20 DH × ${b20}`, `20 درهما × ${b20}`], [`5 DH × ${c5}`, `5 دراهم × ${c5}`], [`1 DH × ${c1}`, `1 درهم × ${c1}`]]),
    };
  },
  place_value_4: placeValue(1000, 9999, "Tableau de numération"),
  place_value_6: placeValue(100000, 999999, "Tableau de numération"),
  place_value_9: placeValue(1000000, 999999999, "Tableau de numération"),
  mul_2digit: (r, d) => {
    const a = d === 1 ? r.int(12, 29) : r.int(21, 49), b = d === 1 ? r.int(11, 19) : r.int(12, 29);
    const u = a * (b % 10), t = a * Math.floor(b / 10) * 10;
    return {
      prompt: L(`Pose et calcule : ${a} × ${b}`, `ضع واحسب: ${a} × ${b}`),
      answer: { kind: "integer", value: a * b }, data: { a, b },
      hints: [L(`D'abord ${a} × ${b % 10} (les unités de ${b}).`, `أولا ${a} × ${b % 10} (وحدات ${b}).`), L(`Puis ${a} × ${Math.floor(b / 10)} dizaine(s) : on décale d'un rang (on écrit un 0).`, `ثم ${a} × ${Math.floor(b / 10)} عشرات: نزيح بمرتبة (نكتب 0).`)],
      steps: [L(`${a} × ${b % 10} = ${u}`, `${a} × ${b % 10} = ${u}`), L(`${a} × ${Math.floor(b / 10) * 10} = ${t}`, `${a} × ${Math.floor(b / 10) * 10} = ${t}`), L(`${u} + ${t} = ${a * b}`, `${u} + ${t} = ${a * b}`)],
      scene: { title: "Multiplication posée", items: [{ type: "column", a, b, op: "×" }] },
    };
  },
  divisibility: (r) => {
    const dv = r.pick([2, 3, 5, 9]);
    const yes = dv * r.int(4, 30);
    const notDiv = () => { let x: number; do x = r.int(12, 270); while (x % dv === 0 || x === yes); return x; };
    const o1 = notDiv(); let o2 = notDiv(); while (o2 === o1) o2 = notDiv();
    const opts = [yes, o1, o2].sort((x, y) => (x * 7919) % 13 - (y * 7919) % 13);
    return {
      prompt: L(`Lequel de ces nombres est divisible par ${dv} ?`, `أي عدد من هذه الأعداد يقبل القسمة على ${dv}؟`),
      answer: { kind: "pick", value: yes, options: opts }, data: { dv, o1: opts[0], o2: opts[1], o3: opts[2] },
      hints: [dv === 2 ? L("Divisible par 2 : le chiffre des unités est pair (0, 2, 4, 6, 8).", "يقبل القسمة على 2: رقم الوحدات زوجي.") : dv === 5 ? L("Divisible par 5 : il se termine par 0 ou 5.", "يقبل القسمة على 5: ينتهي بـ 0 أو 5.") : L(`Divisible par ${dv} : la somme de ses chiffres est divisible par ${dv}.`, `يقبل القسمة على ${dv}: مجموع أرقامه يقبل القسمة على ${dv}.`), L("Essaie la règle sur chacun des trois nombres.", "جرب القاعدة على كل عدد من الأعداد الثلاثة.")],
      steps: [L(`${yes} = ${dv} × ${yes / dv}.`, `${yes} = ${dv} × ${yes / dv}.`)],
      scene: lines("Nombres", opts.map((x) => [`${x}`, `${x}`])),
    };
  },
  frac_add_same: (r) => {
    const den = r.int(4, 10), a = r.int(1, den - 2), b = r.int(1, den - 1 - a);
    return {
      prompt: L(`Calcule : ${a}/${den} + ${b}/${den}`, `احسب: ${a}/${den} + ${b}/${den}`),
      answer: { kind: "fraction", num: a + b, den }, data: { a, b, den },
      hints: [L("Même dénominateur : on garde le dénominateur.", "المقام نفسه: نحتفظ بالمقام."), L("On ajoute seulement les numérateurs.", "نجمع البسوط فقط.")],
      steps: [L(`${a}/${den} + ${b}/${den} = ${a + b}/${den}`, `${a}/${den} + ${b}/${den} = ${a + b}/${den}`)],
      scene: { title: "Fraction", items: [{ type: "fraction_bar", num: a + b, den }] },
    };
  },
  dec_compare: (r) => {
    // Piège classique : 3,5 et 3,45 (le plus long n'est pas le plus grand).
    const u = r.int(1, 9), tenth = r.int(1, 9), hund = r.int(10, 99);
    const a100 = u * 100 + tenth * 10, b100 = u * 100 + hund;
    const swap = r.int(0, 1) === 1;
    const [x, y, px, py] = swap ? [b100, a100, 2, 1] : [a100, b100, 1, 2];
    const v: "<" | ">" | "=" = x < y ? "<" : x > y ? ">" : "=";
    return {
      prompt: L(`Compare : ${dec(x, px)} … ${dec(y, py)}`, `قارن: ${dec(x, px)} … ${dec(y, py)}`),
      answer: { kind: "choice", value: v }, data: { a100: x, b100: y, px, py },
      hints: [L("Compare d'abord la partie entière, puis les dixièmes.", "قارن أولا الجزء الصحيح ثم الأعشار."), L(`Écris-les avec autant de chiffres après la virgule : ${dec(x, 2)} et ${dec(y, 2)}.`, `اكتبهما بنفس عدد الأرقام بعد الفاصلة: ${dec(x, 2)} و${dec(y, 2)}.`)],
      steps: [L(`${dec(x, 2)} ${v} ${dec(y, 2)}`, `${dec(x, 2)} ${v} ${dec(y, 2)}`)],
      scene: lines("Nombres décimaux", [[dec(x, 2), dec(x, 2)], [dec(y, 2), dec(y, 2)]]),
    };
  },
  perimeter_rect: (r) => {
    const Lg = r.int(5, 20), l = r.int(2, Lg - 1);
    return {
      prompt: L(`Un rectangle mesure ${Lg} cm de long et ${l} cm de large. Quel est son périmètre (en cm) ?`, `مستطيل طوله ${Lg} سم وعرضه ${l} سم. ما محيطه (بالسنتيمتر)؟`),
      answer: { kind: "integer", value: 2 * (Lg + l) }, data: { L: Lg, l },
      hints: [L("Le périmètre, c'est le tour de la figure : on additionne les 4 côtés.", "المحيط هو طول الدورة حول الشكل: نجمع الأضلاع الأربعة."), L(`(${Lg} + ${l}) × 2`, `(${Lg} + ${l}) × 2`)],
      steps: [L(`${Lg} + ${l} + ${Lg} + ${l} = ${2 * (Lg + l)} cm`, `${Lg} + ${l} + ${Lg} + ${l} = ${2 * (Lg + l)} سم`)],
      scene: { title: "Géométrie", items: [{ type: "array", rows: Math.min(l, 8), cols: Math.min(Lg, 14) }] },
    };
  },
  area_rect: (r) => {
    const Lg = r.int(3, 15), l = r.int(2, 12);
    return {
      prompt: L(`Un rectangle mesure ${Lg} cm sur ${l} cm. Quelle est son aire (en cm²) ?`, `مستطيل بعداه ${Lg} سم و${l} سم. ما مساحته (بالسنتيمتر المربع)؟`),
      answer: { kind: "integer", value: Lg * l }, data: { L: Lg, l },
      hints: [L("L'aire compte les petits carrés de 1 cm² à l'intérieur.", "المساحة تعد المربعات الصغيرة من 1 سم² داخل الشكل."), L(`Longueur × largeur : ${Lg} × ${l}.`, `الطول × العرض: ${Lg} × ${l}.`)],
      steps: [L(`${Lg} × ${l} = ${Lg * l} cm²`, `${Lg} × ${l} = ${Lg * l} سم²`)],
      scene: { title: "Géométrie", items: [{ type: "array", rows: Math.min(l, 8), cols: Math.min(Lg, 14) }] },
    };
  },
  prop_simple: (r) => {
    const p = r.int(2, 9), n1 = r.int(2, 5), n2 = r.int(n1 + 1, 10);
    return {
      prompt: L(`${n1} cahiers coûtent ${n1 * p} DH. Combien coûtent ${n2} cahiers ?`, `${n1} دفاتر ثمنها ${n1 * p} درهما. كم ثمن ${n2} دفاتر؟`),
      answer: { kind: "integer", value: n2 * p }, data: { p, n1, n2 },
      hints: [L("Cherche d'abord le prix d'un seul cahier.", "ابحث أولا عن ثمن دفتر واحد."), L(`1 cahier : ${n1 * p} ÷ ${n1} = ${p} DH.`, `دفتر واحد: ${n1 * p} ÷ ${n1} = ${p} دراهم.`)],
      steps: [L(`1 cahier = ${p} DH ; ${n2} × ${p} = ${n2 * p} DH.`, `دفتر واحد = ${p} دراهم؛ ${n2} × ${p} = ${n2 * p} درهما.`)],
      scene: lines("Proportionnalité", [[`${n1} → ${n1 * p} DH`, `${n1} ← ${n1 * p} درهما`], [`1 → ?`, `1 ← ؟`], [`${n2} → ?`, `${n2} ← ؟`]]),
    };
  },
  time_conv: (r) => {
    const h = r.int(1, 5), m = r.int(1, 11) * 5;
    return {
      prompt: L(`${h} h ${m} min = combien de minutes ?`, `${h} س ${m} د = كم دقيقة؟`),
      answer: { kind: "integer", value: h * 60 + m }, data: { h, m },
      hints: [L("Attention : 1 heure = 60 minutes (pas 100).", "انتبه: الساعة = 60 دقيقة (وليس 100)."), L(`${h} h = ${h} × 60 min.`, `${h} س = ${h} × 60 د.`)],
      steps: [L(`${h} × 60 = ${h * 60} ; ${h * 60} + ${m} = ${h * 60 + m} min.`, `${h} × 60 = ${h * 60}؛ ${h * 60} + ${m} = ${h * 60 + m} د.`)],
      scene: lines("Mesures", [["1 h = 60 min", "1 س = 60 د"], [`${h} h ${m} min = ? min`, `${h} س ${m} د = ؟ د`]]),
    };
  },
  dec_add: (r, d) => {
    const a100 = d === 1 ? r.int(11, 99) * 10 : r.int(101, 4999), b100 = r.int(101, 999);
    const pa = a100 % 10 === 0 ? 1 : 2;
    return {
      prompt: L(`Calcule : ${dec(a100, pa)} + ${dec(b100, 2)}`, `احسب: ${dec(a100, pa)} + ${dec(b100, 2)}`),
      answer: { kind: "decimal", value: (a100 + b100) / 100 }, data: { a100, b100, pa },
      hints: [L("Aligne les virgules : unités sous unités, dixièmes sous dixièmes.", "ضع الفواصل تحت بعضها: الوحدات تحت الوحدات والأعشار تحت الأعشار."), L(`Écris ${dec(a100, pa)} comme ${dec(a100, 2)}.`, `اكتب ${dec(a100, pa)} على شكل ${dec(a100, 2)}.`)],
      steps: [L(`${dec(a100, 2)} + ${dec(b100, 2)} = ${dec(a100 + b100, 2)}`, `${dec(a100, 2)} + ${dec(b100, 2)} = ${dec(a100 + b100, 2)}`)],
      scene: lines("Nombres décimaux", [[dec(a100, 2), dec(a100, 2)], [`+ ${dec(b100, 2)}`, `+ ${dec(b100, 2)}`]]),
    };
  },
  percent: (r) => {
    const p = r.pick([10, 20, 25, 50, 5, 30]);
    const unit = p === 25 ? 4 : p === 30 ? 10 : p === 5 ? 20 : 10;
    const N = unit * r.int(2, 30);
    return {
      prompt: L(`Combien font ${p} % de ${N} DH ?`, `كم يساوي ${p} % من ${N} درهما؟`),
      answer: { kind: "integer", value: (N * p) / 100 }, data: { p, N },
      hints: [L(`${p} %, c'est ${p} pour 100.`, `${p} % تعني ${p} من كل 100.`), L(`Calcule ${N} × ${p} ÷ 100.`, `احسب ${N} × ${p} ÷ 100.`)],
      steps: [L(`${N} × ${p} ÷ 100 = ${(N * p) / 100} DH`, `${N} × ${p} ÷ 100 = ${(N * p) / 100} درهما`)],
      scene: lines("Proportionnalité", [[`100 → ${p}`, `100 ← ${p}`], [`${N} → ?`, `${N} ← ؟`]]),
    };
  },
  square_cube: (r) => {
    const e = r.pick([2, 2, 3]), n = e === 2 ? r.int(2, 12) : r.int(2, 6);
    const v = e === 2 ? n * n : n * n * n;
    const sup = e === 2 ? "²" : "³";
    return {
      prompt: L(`Calcule : ${n}${sup}`, `احسب: ${n}${sup}`),
      answer: { kind: "integer", value: v }, data: { n, e },
      hints: [L(e === 2 ? `${n}² = ${n} × ${n} (le carré).` : `${n}³ = ${n} × ${n} × ${n} (le cube).`, e === 2 ? `${n}² = ${n} × ${n} (المربع).` : `${n}³ = ${n} × ${n} × ${n} (المكعب).`), L("Ce n'est pas " + n + " × " + e + " !", "ليس " + n + " × " + e + "!")],
      steps: [L(e === 2 ? `${n} × ${n} = ${v}` : `${n} × ${n} = ${n * n} ; ${n * n} × ${n} = ${v}`, e === 2 ? `${n} × ${n} = ${v}` : `${n} × ${n} = ${n * n}؛ ${n * n} × ${n} = ${v}`)],
      scene: lines("Nombres", [[`${n}${sup}`, `${n}${sup}`]]),
    };
  },
  frac_add_diff: (r) => {
    const d1 = r.int(2, 6); let d2 = r.int(2, 6); while (d2 === d1) d2 = r.int(2, 6);
    const n1 = r.int(1, d1 - 1), n2 = r.int(1, d2 - 1);
    return {
      prompt: L(`Calcule : ${n1}/${d1} + ${n2}/${d2}`, `احسب: ${n1}/${d1} + ${n2}/${d2}`),
      answer: { kind: "fraction", num: n1 * d2 + n2 * d1, den: d1 * d2 }, data: { n1, d1, n2, d2 },
      hints: [L("On ne peut pas ajouter des parts de tailles différentes : il faut le même dénominateur.", "لا يمكن جمع أجزاء مختلفة الحجم: يلزم نفس المقام."), L(`Dénominateur commun : ${d1} × ${d2} = ${d1 * d2}.`, `المقام المشترك: ${d1} × ${d2} = ${d1 * d2}.`)],
      steps: [L(`${n1}/${d1} = ${n1 * d2}/${d1 * d2} ; ${n2}/${d2} = ${n2 * d1}/${d1 * d2}`, `${n1}/${d1} = ${n1 * d2}/${d1 * d2}؛ ${n2}/${d2} = ${n2 * d1}/${d1 * d2}`), L(`${n1 * d2}/${d1 * d2} + ${n2 * d1}/${d1 * d2} = ${n1 * d2 + n2 * d1}/${d1 * d2}`, `${n1 * d2}/${d1 * d2} + ${n2 * d1}/${d1 * d2} = ${n1 * d2 + n2 * d1}/${d1 * d2}`)],
      scene: lines("Fraction", [[`${n1}/${d1} + ${n2}/${d2}`, `${n1}/${d1} + ${n2}/${d2}`]]),
    };
  },
  lcm_gcd: (r) => {
    const g = r.int(2, 6), x = r.int(2, 5); let y = r.int(2, 5); while (y === x) y = r.int(2, 5);
    const a = g * x, b = g * y, ask = r.int(0, 1); // 0 = PGCD, 1 = PPCM
    const gcd = (p: number, q: number): number => (q ? gcd(q, p % q) : p);
    const v = ask === 0 ? gcd(a, b) : (a * b) / gcd(a, b);
    return {
      prompt: ask === 0 ? L(`Quel est le plus grand diviseur commun (PGCD) de ${a} et ${b} ?`, `ما هو القاسم المشترك الأكبر للعددين ${a} و${b}؟`) : L(`Quel est le plus petit multiple commun (PPCM) de ${a} et ${b} ?`, `ما هو المضاعف المشترك الأصغر للعددين ${a} و${b}؟`),
      answer: { kind: "integer", value: v }, data: { a, b, ask },
      hints: ask === 0 ? [L(`Liste les diviseurs de ${a}, puis ceux de ${b}.`, `اكتب قواسم ${a} ثم قواسم ${b}.`), L("Garde le plus grand qui est dans les deux listes.", "احتفظ بأكبر قاسم موجود في اللائحتين.")] : [L(`Liste les multiples de ${Math.max(a, b)} : ${Math.max(a, b)}, ${2 * Math.max(a, b)}, ${3 * Math.max(a, b)}…`, `اكتب مضاعفات ${Math.max(a, b)}: ${Math.max(a, b)}، ${2 * Math.max(a, b)}، ${3 * Math.max(a, b)}…`), L(`Le premier qui est aussi un multiple de ${Math.min(a, b)}.`, `أول مضاعف يكون أيضا مضاعفا لـ ${Math.min(a, b)}.`)],
      steps: [L(ask === 0 ? `PGCD(${a}, ${b}) = ${v}` : `PPCM(${a}, ${b}) = ${v}`, ask === 0 ? `ق.م.أ(${a}، ${b}) = ${v}` : `م.م.أ(${a}، ${b}) = ${v}`)],
      scene: lines("Nombres", [[`${a} ; ${b}`, `${a} ؛ ${b}`]]),
    };
  },
  area_triangle: (r) => {
    let b: number, h: number; do { b = r.int(3, 16); h = r.int(2, 12); } while ((b * h) % 2);
    return {
      prompt: L(`Un triangle a une base de ${b} cm et une hauteur de ${h} cm. Quelle est son aire (en cm²) ?`, `مثلث قاعدته ${b} سم وارتفاعه ${h} سم. ما مساحته (بالسنتيمتر المربع)؟`),
      answer: { kind: "integer", value: (b * h) / 2 }, data: { b, h },
      hints: [L("Un triangle, c'est la moitié d'un rectangle de même base et même hauteur.", "المثلث هو نصف مستطيل له نفس القاعدة ونفس الارتفاع."), L(`(base × hauteur) ÷ 2 = (${b} × ${h}) ÷ 2.`, `(القاعدة × الارتفاع) ÷ 2 = (${b} × ${h}) ÷ 2.`)],
      steps: [L(`${b} × ${h} = ${b * h} ; ${b * h} ÷ 2 = ${(b * h) / 2} cm²`, `${b} × ${h} = ${b * h}؛ ${b * h} ÷ 2 = ${(b * h) / 2} سم²`)],
      scene: lines("Géométrie", [[`base ${b} cm, hauteur ${h} cm`, `القاعدة ${b} سم، الارتفاع ${h} سم`]]),
    };
  },
  dec_mul: (r, d) => {
    const a10 = r.int(11, 99), k = d === 1 ? r.int(2, 9) : r.int(11, 19);
    return {
      prompt: L(`Calcule : ${dec(a10 * 10, 1)} × ${k}`, `احسب: ${dec(a10 * 10, 1)} × ${k}`),
      answer: { kind: "decimal", value: (a10 * k) / 10 }, data: { a10, k },
      hints: [L(`Calcule d'abord ${a10} × ${k} sans la virgule.`, `احسب أولا ${a10} × ${k} بدون الفاصلة.`), L("Il y avait 1 chiffre après la virgule : remets 1 chiffre après la virgule.", "كان هناك رقم واحد بعد الفاصلة: أرجع رقما واحدا بعد الفاصلة.")],
      steps: [L(`${a10} × ${k} = ${a10 * k} → ${dec(a10 * k * 10, 1)}`, `${a10} × ${k} = ${a10 * k} ← ${dec(a10 * k * 10, 1)}`)],
      scene: lines("Nombres décimaux", [[`${dec(a10 * 10, 1)} × ${k}`, `${dec(a10 * 10, 1)} × ${k}`]]),
    };
  },
  speed: (r) => {
    const t = r.int(2, 5), v = r.int(8, 18) * 5;
    return {
      prompt: L(`Une voiture parcourt ${v * t} km en ${t} heures. Quelle est sa vitesse moyenne (en km/h) ?`, `قطعت سيارة ${v * t} كم في ${t} ساعات. ما سرعتها المتوسطة (بالكيلومتر في الساعة)؟`),
      answer: { kind: "integer", value: v }, data: { t, v },
      hints: [L("La vitesse moyenne, c'est la distance parcourue en 1 heure.", "السرعة المتوسطة هي المسافة المقطوعة في ساعة واحدة."), L(`distance ÷ durée = ${v * t} ÷ ${t}.`, `المسافة ÷ المدة = ${v * t} ÷ ${t}.`)],
      steps: [L(`${v * t} ÷ ${t} = ${v} km/h`, `${v * t} ÷ ${t} = ${v} كم/س`)],
      scene: lines("Proportionnalité", [[`${t} h → ${v * t} km`, `${t} س ← ${v * t} كم`], ["1 h → ?", "1 س ← ؟"]]),
    };
  },
  volume_cuboid: (r) => {
    const a = r.int(2, 12), b = r.int(2, 10), c = r.int(2, 8);
    return {
      prompt: L(`Un pavé droit mesure ${a} cm × ${b} cm × ${c} cm. Quel est son volume (en cm³) ?`, `متوازي مستطيلات أبعاده ${a} سم و${b} سم و${c} سم. ما حجمه (بالسنتيمتر المكعب)؟`),
      answer: { kind: "integer", value: a * b * c }, data: { a, b, c },
      hints: [L("Volume = longueur × largeur × hauteur.", "الحجم = الطول × العرض × الارتفاع."), L(`D'abord ${a} × ${b} = ${a * b} (une couche), puis × ${c} couches.`, `أولا ${a} × ${b} = ${a * b} (طبقة واحدة)، ثم × ${c} طبقات.`)],
      steps: [L(`${a} × ${b} = ${a * b} ; ${a * b} × ${c} = ${a * b * c} cm³`, `${a} × ${b} = ${a * b}؛ ${a * b} × ${c} = ${a * b * c} سم³`)],
      scene: lines("Géométrie", [[`${a} × ${b} × ${c}`, `${a} × ${b} × ${c}`]]),
    };
  },
  frac_mul: (r) => {
    const d1 = r.int(2, 6), d2 = r.int(2, 6), n1 = r.int(1, d1 - 1), n2 = r.int(1, d2 - 1);
    return {
      prompt: L(`Calcule : ${n1}/${d1} × ${n2}/${d2}`, `احسب: ${n1}/${d1} × ${n2}/${d2}`),
      answer: { kind: "fraction", num: n1 * n2, den: d1 * d2 }, data: { n1, d1, n2, d2 },
      hints: [L("On multiplie les numérateurs entre eux.", "نضرب البسطين فيما بينهما."), L("Et les dénominateurs entre eux.", "ونضرب المقامين فيما بينهما.")],
      steps: [L(`${n1}/${d1} × ${n2}/${d2} = ${n1 * n2}/${d1 * d2}`, `${n1}/${d1} × ${n2}/${d2} = ${n1 * n2}/${d1 * d2}`)],
      scene: lines("Fraction", [[`${n1}/${d1} × ${n2}/${d2}`, `${n1}/${d1} × ${n2}/${d2}`]]),
    };
  },
  primes: (r) => {
    const PR = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
    const ODD_COMPOSITE = [9, 15, 21, 25, 27, 33, 35, 39, 45, 49, 51, 55, 57, 63, 65, 69, 75, 77, 81, 85, 87, 91, 93, 95];
    const p = r.pick(PR.slice(3)), c1 = r.pick(ODD_COMPOSITE); let c2 = r.pick(ODD_COMPOSITE); while (c2 === c1) c2 = r.pick(ODD_COMPOSITE);
    const opts = [p, c1, c2].sort((x, y) => (x * 31) % 7 - (y * 31) % 7 || x - y);
    return {
      prompt: L("Lequel de ces nombres est un nombre premier ?", "أي عدد من هذه الأعداد عدد أولي؟"),
      answer: { kind: "pick", value: p, options: opts }, data: { o1: opts[0], o2: opts[1], o3: opts[2] },
      hints: [L("Un nombre premier n'a que deux diviseurs : 1 et lui-même.", "العدد الأولي له قاسمان فقط: 1 ونفسه."), L("Essaie de diviser chaque nombre par 3, 5 et 7.", "جرب قسمة كل عدد على 3 و5 و7.")],
      steps: [L(`${p} n'est divisible que par 1 et ${p}.`, `${p} لا يقبل القسمة إلا على 1 و${p}.`)],
      scene: lines("Nombres", opts.map((x) => [`${x}`, `${x}`])),
    };
  },
  angle_sum: (r) => {
    const x = r.int(20, 100), y = r.int(20, 160 - x);
    return {
      prompt: L(`Dans un triangle, deux angles mesurent ${x}° et ${y}°. Combien mesure le troisième angle (en degrés) ?`, `في مثلث، قياس زاويتين ${x}° و${y}°. ما قياس الزاوية الثالثة (بالدرجات)؟`),
      answer: { kind: "integer", value: 180 - x - y }, data: { x, y },
      hints: [L("La somme des trois angles d'un triangle fait toujours 180°.", "مجموع زوايا المثلث يساوي دائما 180°."), L(`180 − ${x} − ${y}`, `180 − ${x} − ${y}`)],
      steps: [L(`${x} + ${y} = ${x + y} ; 180 − ${x + y} = ${180 - x - y}°`, `${x} + ${y} = ${x + y}؛ 180 − ${x + y} = ${180 - x - y}°`)],
      scene: lines("Géométrie", [[`${x}° + ${y}° + ? = 180°`, `${x}° + ${y}° + ؟ = 180°`]]),
    };
  },
};

/* ---------- Solveurs indépendants (méthode différente du générateur) ---------- */
const addRepeat = (x: number, n: number) => { let s = 0; for (let i = 0; i < n; i++) s += x; return s; };
const divRepeat = (x: number, y: number) => { let q = 0, rest = x; while (rest >= y) { rest -= y; q++; } return { q, rest }; };
/** Chiffre de rang pos par l'arithmétique (le générateur, lui, lit la chaîne de caractères). */
const digitAt = (n: number, pos: number) => Math.floor(n / 10 ** pos) % 10;
const isDivisible = (x: number, y: number) => divRepeat(x, y).rest === 0;
const isPrime = (n: number) => { if (n < 2) return false; for (let k = 2; k < n; k++) if (isDivisible(n, k)) return false; return true; };

export function upperSolve(g: string, d: Record<string, number>): Answer | null {
  switch (g) {
    case "tens_units": { const { q, rest } = divRepeat(d.n, 10); return { kind: "integer", value: d.ask === 0 ? q : rest }; }
    case "length_m_cm": return { kind: "integer", value: addRepeat(100, d.m) + d.cm };
    case "money": return { kind: "integer", value: addRepeat(20, d.b20) + addRepeat(5, d.c5) + d.c1 };
    case "place_value_4": case "place_value_6": case "place_value_9": return { kind: "integer", value: digitAt(d.n, d.pos) };
    case "mul_2digit": return { kind: "integer", value: addRepeat(d.a, d.b) };
    case "divisibility": { const ok = [d.o1, d.o2, d.o3].filter((x) => isDivisible(x, d.dv)); return ok.length === 1 ? { kind: "pick", value: ok[0], options: [] } : null; }
    case "frac_add_same": { let n = 0; for (let i = 0; i < d.a; i++) n++; for (let i = 0; i < d.b; i++) n++; return { kind: "fraction", num: n, den: d.den }; }
    case "dec_compare": return { kind: "choice", value: d.a100 === d.b100 ? "=" : d.a100 - d.b100 > 0 ? ">" : "<" };
    case "perimeter_rect": return { kind: "integer", value: d.L + d.l + d.L + d.l };
    case "area_rect": return { kind: "integer", value: addRepeat(d.l, d.L) };
    case "prop_simple": { const unit = divRepeat(addRepeat(d.p, d.n1), d.n1).q; return { kind: "integer", value: addRepeat(unit, d.n2) }; }
    case "time_conv": return { kind: "integer", value: addRepeat(60, d.h) + d.m };
    case "dec_add": { const s = d.a100 + d.b100; return { kind: "decimal", value: divRepeat(s, 100).q + divRepeat(s, 100).rest / 100 }; }
    case "percent": { const part = divRepeat(addRepeat(d.N, d.p), 100); return part.rest === 0 ? { kind: "integer", value: part.q } : null; }
    case "square_cube": { let v = d.n; for (let i = 1; i < d.e; i++) v = addRepeat(v, d.n); return { kind: "integer", value: v }; }
    case "frac_add_diff": { // dénominateur commun le plus petit trouvé par recherche, résultat comparé par équivalence
      let m = Math.max(d.d1, d.d2); while (!isDivisible(m, d.d1) || !isDivisible(m, d.d2)) m++;
      return { kind: "fraction", num: d.n1 * (m / d.d1) + d.n2 * (m / d.d2), den: m };
    }
    case "lcm_gcd": {
      if (d.ask === 0) { for (let k = Math.min(d.a, d.b); k >= 1; k--) if (isDivisible(d.a, k) && isDivisible(d.b, k)) return { kind: "integer", value: k }; return null; }
      for (let k = Math.max(d.a, d.b); ; k++) if (isDivisible(k, d.a) && isDivisible(k, d.b)) return { kind: "integer", value: k };
    }
    case "area_triangle": { const { q, rest } = divRepeat(addRepeat(d.b, d.h), 2); return rest === 0 ? { kind: "integer", value: q } : null; }
    case "dec_mul": { const p = addRepeat(d.a10, d.k); return { kind: "decimal", value: divRepeat(p, 10).q + divRepeat(p, 10).rest / 10 }; }
    case "speed": { const { q, rest } = divRepeat(addRepeat(d.v, d.t), d.t); return rest === 0 ? { kind: "integer", value: q } : null; }
    case "volume_cuboid": return { kind: "integer", value: addRepeat(addRepeat(d.a, d.b), d.c) };
    case "frac_mul": return { kind: "fraction", num: addRepeat(d.n1, d.n2), den: addRepeat(d.d1, d.d2) };
    case "primes": { const ok = [d.o1, d.o2, d.o3].filter(isPrime); return ok.length === 1 ? { kind: "pick", value: ok[0], options: [] } : null; }
    case "angle_sum": { let v = 180; for (let i = 0; i < d.x + d.y; i++) v--; return { kind: "integer", value: v }; }
    default: return null;
  }
}

/* ---------- Erreurs typiques ---------- */
export const UPPER_MISCONCEPTIONS: Record<string, Localized> = {
  tens_units_swapped: { fr: "Confond dizaines et unités", ar: "يخلط بين العشرات والوحدات" },
  m_as_10cm: { fr: "Compte 1 m = 10 cm (au lieu de 100)", ar: "يعتبر 1 م = 10 سم (بدل 100)" },
  mixed_units: { fr: "Additionne des mètres et des centimètres", ar: "يجمع الأمتار مع السنتيمترات" },
  counted_items: { fr: "Compte les billets et pièces au lieu de leur valeur", ar: "يعد الأوراق والقطع بدل قيمتها" },
  neighbour_place: { fr: "Se trompe de colonne dans le tableau de numération", ar: "يخطئ في عمود جدول العد" },
  forgot_tens_row: { fr: "N'a multiplié que par les unités", ar: "ضرب في الوحدات فقط" },
  no_shift: { fr: "N'a pas décalé la deuxième ligne (oubli du 0)", ar: "لم يزح السطر الثاني (نسي 0)" },
  area_instead: { fr: "A calculé l'aire au lieu du périmètre", ar: "حسب المساحة بدل المحيط" },
  half_perimeter: { fr: "N'a compté que deux côtés", ar: "حسب ضلعين فقط" },
  perimeter_instead: { fr: "A calculé le périmètre au lieu de l'aire", ar: "حسب المحيط بدل المساحة" },
  added_sides: { fr: "A additionné les côtés au lieu de multiplier", ar: "جمع الأضلاع بدل أن يضرب" },
  added_difference: { fr: "A ajouté la différence au lieu de raisonner par unité", ar: "أضاف الفرق بدل التفكير في الوحدة" },
  multiplied_total: { fr: "A multiplié le prix total au lieu du prix d'un cahier", ar: "ضرب الثمن الإجمالي بدل ثمن الوحدة" },
  hour_100: { fr: "Compte 1 h = 100 min", ar: "يعتبر الساعة = 100 دقيقة" },
  subtracted_percent: { fr: "A retiré le pourcentage comme un nombre", ar: "طرح النسبة كعدد" },
  gave_percent: { fr: "A donné le pourcentage lui-même", ar: "أعطى النسبة نفسها" },
  power_as_product: { fr: "Multiplie par l'exposant au lieu de calculer la puissance", ar: "يضرب في الأس بدل حساب القوة" },
  product_not_lcm: { fr: "Donne le produit (multiple commun, mais pas le plus petit)", ar: "أعطى الجداء (مضاعف مشترك لكنه ليس الأصغر)" },
  gcd_one: { fr: "S'arrête au diviseur 1", ar: "توقف عند القاسم 1" },
  forgot_half: { fr: "A oublié de diviser par 2", ar: "نسي القسمة على 2" },
  multiplied_time: { fr: "A multiplié par la durée au lieu de diviser", ar: "ضرب في المدة بدل أن يقسم" },
  base_only: { fr: "N'a calculé que l'aire de la base", ar: "حسب مساحة القاعدة فقط" },
  added_dims: { fr: "A additionné les dimensions", ar: "جمع الأبعاد" },
  used_360: { fr: "Utilise 360° au lieu de 180°", ar: "استعمل 360° بدل 180°" },
  gave_sum: { fr: "A donné la somme des deux angles", ar: "أعطى مجموع الزاويتين" },
  misaligned_comma: { fr: "N'a pas aligné les virgules", ar: "لم يضع الفواصل تحت بعضها" },
  decimal_places: { fr: "Mauvais nombre de chiffres après la virgule", ar: "خطأ في عدد الأرقام بعد الفاصلة" },
  added_denominators: { fr: "A aussi additionné les dénominateurs", ar: "جمع المقامين أيضا" },
  added_nums_dens: { fr: "A additionné numérateurs et dénominateurs", ar: "جمع البسطين والمقامين" },
  divided_instead: { fr: "A divisé au lieu de multiplier", ar: "قسم بدل أن يضرب" },
  longer_is_bigger: { fr: "Croit que le nombre le plus long est le plus grand", ar: "يظن أن العدد الأطول هو الأكبر" },
  odd_not_prime: { fr: "Confond nombre impair et nombre premier", ar: "يخلط بين العدد الفردي والعدد الأولي" },
  confused_divisor: { fr: "Applique la règle de divisibilité par 2", ar: "يطبق قاعدة القسمة على 2" },
};
const M = (code: string, suspectSkill?: string): Misconception => ({ code, label: UPPER_MISCONCEPTIONS[code], suspectSkill });

export function upperDiagnose(ex: Exercise, given: Answer): Misconception | null | undefined {
  const d = ex.data;
  if (!(ex.generator in UPPER_GENERATORS)) return undefined; // pas un générateur de ce module
  if (given.kind === "integer") {
    const v = given.value;
    switch (ex.generator) {
      case "tens_units": if (v === (d.ask === 0 ? d.n % 10 : Math.floor(d.n / 10))) return M("tens_units_swapped"); break;
      case "length_m_cm": if (v === d.m * 10 + d.cm) return M("m_as_10cm"); if (v === d.m + d.cm) return M("mixed_units"); break;
      case "money": if (v === d.b20 + d.c5 + d.c1) return M("counted_items"); break;
      case "place_value_4": case "place_value_6": case "place_value_9": if ((d.pos > 0 && v === digitAt(d.n, d.pos - 1)) || v === digitAt(d.n, d.pos + 1)) return M("neighbour_place"); break;
      case "mul_2digit": if (v === d.a * (d.b % 10)) return M("forgot_tens_row", "ma.math.mul.by_1digit"); if (v === d.a * (d.b % 10) + d.a * Math.floor(d.b / 10)) return M("no_shift"); break;
      case "perimeter_rect": if (v === d.L * d.l) return M("area_instead"); if (v === d.L + d.l) return M("half_perimeter"); break;
      case "area_rect": if (v === 2 * (d.L + d.l)) return M("perimeter_instead"); if (v === d.L + d.l) return M("added_sides", "ma.math.mul.meaning"); break;
      case "prop_simple": if (v === d.n1 * d.p + (d.n2 - d.n1)) return M("added_difference"); if (v === d.n1 * d.p * d.n2) return M("multiplied_total"); break;
      case "time_conv": if (v === d.h * 100 + d.m) return M("hour_100"); break;
      case "percent": if (v === d.N - d.p) return M("subtracted_percent"); if (v === d.p) return M("gave_percent"); break;
      case "square_cube": if (v === d.n * d.e) return M("power_as_product", "ma.math.mul.tables"); break;
      case "lcm_gcd": if (d.ask === 1 && v === d.a * d.b) return M("product_not_lcm"); if (d.ask === 0 && v === 1) return M("gcd_one"); break;
      case "area_triangle": if (v === d.b * d.h) return M("forgot_half", "ma.math.geo.area_rect"); break;
      case "speed": if (v === d.v * d.t * d.t) return M("multiplied_time"); break;
      case "volume_cuboid": if (v === d.a * d.b) return M("base_only", "ma.math.geo.area_rect"); if (v === d.a + d.b + d.c) return M("added_dims"); break;
      case "angle_sum": if (v === 360 - d.x - d.y) return M("used_360"); if (v === d.x + d.y) return M("gave_sum"); break;
    }
  }
  if (given.kind === "decimal") {
    const v = Math.round(given.value * 100);
    if (ex.generator === "dec_add" && d.pa === 1) { // 3,5 lu comme 3,05
      const misread = Math.floor(d.a100 / 100) * 100 + (d.a100 % 100) / 10;
      if (v === misread + d.b100) return M("misaligned_comma");
    }
    if (ex.generator === "dec_mul") { const right = d.a10 * d.k; if (v === right * 100 || v === right) return M("decimal_places"); }
  }
  if (given.kind === "fraction" && ex.answer.kind === "fraction") {
    if (ex.generator === "frac_add_same" && given.den === 2 * d.den && given.num === d.a + d.b) return M("added_denominators");
    if (ex.generator === "frac_add_diff" && given.num === d.n1 + d.n2 && given.den === d.d1 + d.d2) return M("added_nums_dens", "ma.math.frac.add_same");
    if (ex.generator === "frac_mul" && given.num === d.n1 * d.d2 && given.den === d.d1 * d.n2) return M("divided_instead");
  }
  if (given.kind === "choice" && ex.generator === "dec_compare") {
    const longer = d.px === 2 ? "a" : "b"; // le nombre écrit avec plus de chiffres
    if ((longer === "a" && given.value === ">") || (longer === "b" && given.value === "<")) return M("longer_is_bigger");
  }
  if (given.kind === "pick") {
    if (ex.generator === "primes") return M("odd_not_prime");
    if (ex.generator === "divisibility" && given.value % 2 === 0 && d.dv !== 2) return M("confused_divisor");
  }
  return null;
}
