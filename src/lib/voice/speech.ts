/**
 * Texte prononcé : les écritures mathématiques sont lues en mots (la voix lisait « × », « / », « cm² »…
 * de travers, surtout en arabe). Le texte affiché ne change pas.
 */
import { speakFr } from "./piper";

const sp = (s: string) => s.replace(/\s+/g, " ").trim();

/** Français : opérations (speakFr) + décimaux, unités, pourcentages, degrés, durées. */
export function speechFr(text: string): string {
  return sp(speakFr(
    text
      .replace(/(\d),(\d)/g, "$1 virgule $2")
      .replace(/cm²/g, " centimètres carrés").replace(/m²/g, " mètres carrés").replace(/cm³/g, " centimètres cubes")
      .replace(/km\/h/g, " kilomètres par heure").replace(/(\d)\s*%/g, "$1 pour cent").replace(/(\d)\s*°/g, "$1 degrés")
      .replace(/(\d)\s*DH\b/g, "$1 dirhams").replace(/(\d)\s*h\s+(\d+)\s*min\b/g, "$1 heures $2 minutes")
      .replace(/(\d)\s*min\b/g, "$1 minutes").replace(/(\d)\s*cm\b/g, "$1 centimètres").replace(/(\d)\s*km\b/g, "$1 kilomètres")
      .replace(/(\d)²/g, "$1 au carré").replace(/(\d)³/g, "$1 au cube"),
  ));
}

/** Arabe (et darija) : opérations, fractions, décimaux, unités et durées en mots arabes. */
export function speechAr(text: string): string {
  const B = "(?=\\s|$|[.,،؟!:)])"; // fin de mot (les lettres arabes ne sont pas des \\w)
  const r = (re: string, to: string) => (s: string) => s.replace(new RegExp(re, "g"), to);
  const steps = [
    r("(\\d)[,٫](\\d)", "$1 فاصلة $2"),
    r("(\\d+)\\s*/\\s*(\\d+)", "$1 على $2"),
    r("(\\d)\\s*×\\s*(\\d)", "$1 ضرب $2"), r("×", " ضرب "),
    r("(\\d)\\s*÷\\s*(\\d)", "$1 قسمة على $2"), r("÷", " قسمة على "),
    r("(\\d)\\s*[−-]\\s*(\\d)", "$1 ناقص $2"), r("−", " ناقص "),
    r("(\\d)\\s*\\+\\s*(\\d)", "$1 زائد $2"), r("\\s\\+\\s", " زائد "),
    r("(\\d)\\s*=\\s*(\\d)", "$1 يساوي $2"), r("\\s=\\s", " يساوي "),
    r("(\\d)\\s*<\\s*(\\d)", "$1 أصغر من $2"), r("(\\d)\\s*>\\s*(\\d)", "$1 أكبر من $2"),
    r("(\\d)²", "$1 مربع"), r("(\\d)³", "$1 مكعب"),
    r("سم²", "سنتيمتر مربع"), r("م²", "متر مربع"), r("سم³", "سنتيمتر مكعب"),
    r("كم/س", "كيلومتر في الساعة"), r("(\\d)\\s*%", "$1 في المئة"), r("(\\d)\\s*°", "$1 درجة"),
    r(`(\\d+)\\s*س\\s+(\\d+)\\s*د${B}`, "$1 ساعة و$2 دقيقة"), r(`(\\d+)\\s*س${B}`, "$1 ساعة"), r(`(\\d+)\\s*د${B}`, "$1 دقيقة"),
    r(`(\\d+)\\s*سم${B}`, "$1 سنتيمتر"), r(`(\\d+)\\s*م${B}`, "$1 متر"), r(`(\\d+)\\s*كم${B}`, "$1 كيلومتر"),
    r("…", "، "), r("[«»\"]", ""), r("\\bProf\\.", "الأستاذ"),
  ];
  return sp(steps.reduce((s, f) => f(s), text));
}

export function speechText(text: string, lang: "fr" | "ar" | "darija" | string): string {
  return lang === "fr" ? speechFr(text) : speechAr(text);
}
