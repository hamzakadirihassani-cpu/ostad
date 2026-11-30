/**
 * Réponses dites au micro : nombres en toutes lettres (français, arabe, darija) → chiffres,
 * puis extraction de la réponse dans une phrase (« je crois que c'est vingt-trois »).
 * Pur, sans I/O.
 */
import type { Answer } from "./exercises";
import { normalizeInput, parseAnswer } from "./exercises";

const UNITS: Record<string, number> = {
  // français
  zéro: 0, zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
  onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, vingts: 20, trente: 30, quarante: 40,
  cinquante: 50, soixante: 60, septante: 70, huitante: 80, nonante: 90,
  // arabe standard
  صفر: 0, واحد: 1, واحدة: 1, اثنان: 2, اثنين: 2, إثنان: 2, إثنين: 2, ثلاثة: 3, ثلاث: 3, أربعة: 4, اربعة: 4, أربع: 4, خمسة: 5, خمس: 5,
  ستة: 6, ست: 6, سبعة: 7, سبع: 7, ثمانية: 8, ثمان: 8, ثماني: 8, تسعة: 9, تسع: 9, عشرة: 10, عشر: 10,
  عشرون: 20, عشرين: 20, ثلاثون: 30, ثلاثين: 30, أربعون: 40, أربعين: 40, اربعين: 40, خمسون: 50, خمسين: 50, ستون: 60, ستين: 60,
  سبعون: 70, سبعين: 70, ثمانون: 80, ثمانين: 80, تسعون: 90, تسعين: 90,
  // darija
  جوج: 2, زوج: 2, تلاتة: 3, تلات: 3, ربعة: 4, ربع: 4, تمنية: 8, تمانية: 8, تسعود: 9,
  حداش: 11, طناش: 12, تلطاش: 13, ربعطاش: 14, خمسطاش: 15, سطاش: 16, سبعطاش: 17, تمنطاش: 18, تسعطاش: 19,
  تلاتين: 30, ربعين: 40, تمانين: 80, تمنين: 80,
};
const HUNDRED = new Set(["cent", "cents", "مئة", "مائة", "مية", "ميا", "مية"]);
const HUNDREDS: Record<string, number> = { مئتان: 200, مئتين: 200, ميتين: 200 };
const THOUSAND = new Set(["mille", "ألف", "الف", "آلاف", "الاف", "ألاف"]);
const AR_TEENS: Record<string, number> = { "أحد عشر": 11, "احد عشر": 11, "اثنا عشر": 12, "اثني عشر": 12, "إثنا عشر": 12 };

/** Convertit les suites de nombres en lettres en chiffres ; le reste du texte est gardé. */
export function wordsToDigits(raw: string): string {
  let s = normalizeInput(raw).replace(/[’']/g, " ").replace(/(\d)\s*[,.٫]\s*(\d)/g, "$1,$2");
  for (const [k, v] of Object.entries(AR_TEENS)) s = s.split(k).join(String(v));
  // « 3 عشر » (ثلاثة عشر) → 13
  s = s.replace(/(^|\s)([3-9])\s+عشر(?=\s|$)/g, (_, sp, d) => `${sp}${10 + Number(d)}`);
  const tokens = s.split(/[\s-]+/).filter(Boolean);
  const out: string[] = [];
  let cur: number | null = null, total = 0, pendingAnd = false;
  const flush = () => { if (cur !== null || total) { out.push(String(total + (cur ?? 0))); } cur = null; total = 0; pendingAnd = false; };
  for (let i = 0; i < tokens.length; i++) {
    let w = tokens[i];
    // arabe : préfixe و (« وعشرين » = « et vingt »)
    let andPrefix = false;
    if (/^و[؀-ۿ]{2,}/.test(w) && (UNITS[w.slice(1)] !== undefined || HUNDRED.has(w.slice(1)) || THOUSAND.has(w.slice(1)))) { w = w.slice(1); andPrefix = true; }
    const unit = UNITS[w];
    if (unit !== undefined) {
      const and = andPrefix || pendingAnd;
      const c0: number = cur ?? 0, high: number = c0 - (c0 % 100), low: number = c0 % 100;
      if (cur === null || cur === 0) cur = unit;
      else if ((w === "vingt" || w === "vingts") && low > 1 && low < 10) cur = high + low * 20; // quatre-vingt(s)
      else if (low === 0 && high > 0 && unit < 100) cur += unit; // cent vingt
      else if (low === 10 && unit < 10) cur += unit; // dix-sept
      else if (low >= 20 && low % 10 === 0 && unit < 10) cur += unit; // vingt-trois
      else if ((low === 60 || low === 80) && unit >= 10 && unit < 20) cur += unit; // soixante-douze, quatre-vingt-dix
      else if (and && low > 0 && low < 10 && unit % 10 === 0 && unit >= 20) cur += unit; // ثلاثة وعشرين
      else if (w === "عشر" && low > 0 && low < 10) cur += 10; // ثلاثة عشر
      else { flush(); cur = unit; }
      pendingAnd = false;
      continue;
    }
    if (/^\d+$/.test(w) && cur !== null && (andPrefix || pendingAnd) && cur % 100 > 0 && cur % 100 < 10 && Number(w) % 10 === 0 && Number(w) < 100) { cur += Number(w); pendingAnd = false; continue; }
    if (HUNDREDS[w] !== undefined) { cur = (cur ?? 0) + HUNDREDS[w]; continue; }
    if (HUNDRED.has(w)) { cur = (cur && cur < 10 ? cur : 1) * 100 + (cur && cur >= 10 ? cur : 0); continue; }
    if (THOUSAND.has(w)) { total += (cur || 1) * 1000; cur = 0; continue; }
    if ((w === "et" || w === "و") && (cur !== null || total)) { pendingAnd = true; continue; }
    flush();
    out.push(tokens[i]);
  }
  flush();
  return out.join(" ").replace(/(\d+) (virgule|فاصلة|فاصل) (\d+)/g, "$1,$3");
}

const PREFIX = /^(?:je (?:pense|crois) (?:que )?|c est |ça fait |ca fait |la réponse (?:c est |est )?|réponse |ça donne |égal |égale |=|يساوي |الجواب (?:هو )?|هو |هي |كيعطي |كتعطي |بحال )/;

/**
 * Cherche la réponse dans une phrase dite ou écrite. Renvoie null si la phrase n'est pas une réponse.
 * Plusieurs nombres (« huit fois sept, cinquante-six ») : on garde le dernier qui n'est pas une donnée de l'énoncé.
 */
export function extractSpokenAnswer(raw: string, kind: Answer["kind"], promptNumbers: number[] = []): Answer | null {
  const direct = parseAnswer(raw, kind);
  if (direct) return direct;
  let s = wordsToDigits(raw).replace(/[.!…]+$/, "").trim();
  for (let i = 0; i < 3; i++) s = s.replace(PREFIX, "");
  s = s.replace(/(^|\s)(reste|و ?الباقي|الباقي|والباقي|باقي)(?=\s|$)/g, " reste ").replace(/(^|\s)(sur|على)(?=\s|$)/g, " / ").replace(/\s*\/\s*/g, "/");
  const again = parseAnswer(s, kind);
  if (again) return again;
  if (kind === "integer" || kind === "pick" || kind === "decimal") {
    const nums = s.match(/\d+(?:,\d+)?/g) ?? [];
    if (!nums.length) return null;
    const pick = [...nums].reverse().find((n) => !promptNumbers.includes(Number(n.replace(",", ".")))) ?? nums.at(-1)!;
    return parseAnswer(pick, kind);
  }
  return null;
}
