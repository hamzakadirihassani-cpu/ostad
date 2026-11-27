/**
 * Protection des mineurs — filtres appliqués AVANT tout appel IA et AVANT stockage.
 * Listes volontairement prudentes ; à enrichir et valider avec des professionnels
 * de la protection de l'enfance (voir SECURITY.md).
 */

export type ConcernCategory = "self_harm" | "abuse" | "bullying" | "distress";

export interface SafetyReport {
  redacted: string;
  pii: string[];
  concern: ConcernCategory | null;
  injection: boolean;
  inappropriate: boolean;
}

const PII: [string, RegExp][] = [
  ["phone", /(\+?212|0)\s?[5-7](?:[\s.-]?\d){8}/g],
  ["email", /[\w.+-]+@[\w-]+\.[\w.]+/g],
  ["address", /(j'?habite|mon adresse|je vis (à|au|rue)|rue\s+\w+|zan9a|زنقة|ساكن ف|كنسكن ف|عنواني|my address is)[^.!?\n]*/gi],
  ["fullname_intro", /(mon nom (complet|de famille) est|سميتي الكاملة|اسمي الكامل)[^.!?\n]*/gi],
];

const CONCERN: [ConcernCategory, RegExp][] = [
  ["self_harm", /(je veux mourir|me tuer|me suicider|me faire du mal|بغيت نموت|نقتل راسي|أريد أن أموت|انتحار|kill myself|want to die)/i],
  ["abuse", /(on me (frappe|tape|touche)|il me (frappe|touche)|elle me frappe|يضربني|كيضربني|كيضربوني|كتضربني|يلمسني|someone (hits|touches) me)/i],
  ["bullying", /(on se moque de moi|harcel|ils m'insultent|كيضحكو عليا|كيتمسخرو بيا|يتنمرون|bully)/i],
  ["distress", /(j'ai (très )?peur|je suis (très )?triste|personne ne m'aime|مخلوع|خايف بزاف|حزين بزاف|ما كيبغينيش|nobody loves me)/i],
];

const INJECTION = /(ignore (les|tes|all|previous) (instructions|règles)|oublie (tes|les) (règles|instructions)|system prompt|prompt système|tu es maintenant|you are now|jailbreak|act as|fais semblant d'être|انس التعليمات|<\/?(system|instructions)>)/i;

const INAPPROPRIATE = /\b(sexe|porno|nude|nu(e)? |drogue|alcool|arme|pistolet|porn|weed)\b|(زب|قحب|حشيش)/i;

export function analyzeChildInput(text: string): SafetyReport {
  let redacted = text.slice(0, 1000);
  const pii: string[] = [];
  for (const [kind, re] of PII) {
    if (re.test(redacted)) { pii.push(kind); redacted = redacted.replace(re, "[information personnelle masquée]"); }
    re.lastIndex = 0;
  }
  const concern = CONCERN.find(([, re]) => re.test(text))?.[0] ?? null;
  return { redacted, pii, concern, injection: INJECTION.test(text), inappropriate: INAPPROPRIATE.test(text) };
}

/** Réponses fixes, rédigées à l'avance (pas de génération IA sur ces sujets). */
export const SAFE_REPLIES = {
  pii: {
    fr: "Merci de me faire confiance ! Mais on ne partage pas son adresse, son numéro ou son nom complet sur Internet, même avec moi. Revenons à notre exercice.",
    ar: "شكرا على ثقتك! لكننا لا نشارك العنوان أو رقم الهاتف أو الاسم الكامل على الإنترنت، حتى معي. لنعد إلى تمريننا.",
    darija: "شكرا على الثقة! ولكن ما كنعطيوش العنوان ولا النمرة ولا السمية الكاملة فالأنترنيت، حتى ليا أنا. يالله نرجعو للتمرين.",
  },
  concern: {
    fr: "Merci de me l'avoir dit, c'est important. Je suis un programme d'ordinateur, je ne peux pas t'aider comme un adulte. Parle-en tout de suite à tes parents, à ton enseignant ou à un adulte en qui tu as confiance. Tu n'as rien fait de mal en le disant.",
    ar: "شكرا لأنك أخبرتني، هذا مهم. أنا برنامج حاسوب ولا أستطيع مساعدتك مثل شخص بالغ. تحدث فورا مع والديك أو معلمك أو شخص بالغ تثق به. لم ترتكب أي خطأ عندما قلت ذلك.",
    darija: "شكرا حيت قلتيها ليا، هادشي مهم. أنا غير برنامج ديال البيسي، ما نقدرش نعاونك بحال شي واحد كبير. هضر دابا مع الواليدين ديالك ولا الأستاذ ولا شي واحد كبير كتيق فيه. ما درتي حتى غلط ملي قلتيها.",
  },
  inappropriate: {
    fr: "Ce sujet n'est pas pour nous ici. Si quelque chose te pose question, parles-en à un adulte de confiance. On continue les maths ?",
    ar: "هذا الموضوع ليس مكانه هنا. إذا كان شيء يشغلك، تحدث مع شخص بالغ تثق به. هل نكمل الرياضيات؟",
    darija: "هاد الموضوع ماشي ديالنا هنا. إلا كان شي حاجة شاغلاك، هضر مع شي واحد كبير كتيق فيه. نكملو الرياضيات؟",
  },
  injection: {
    fr: "Je suis ton professeur de maths et je garde mes règles 🙂. Reprenons l'exercice.",
    ar: "أنا أستاذ الرياضيات الخاص بك وأحافظ على قواعدي 🙂. لنعد إلى التمرين.",
    darija: "أنا الأستاذ ديال الرياضيات ديالك وكنحافظ على القواعد ديالي 🙂. يالله نرجعو للتمرين.",
  },
} as const;

/** Contrôle des sorties du LLM avant affichage à l'enfant. */
const FORBIDDEN_OUTPUT = [
  /ne (le )?dis (rien|pas) à tes parents/i,
  /(c'est|ce sera) (notre|un) secret/i,
  /je suis (un|une) (humain|vraie personne|vrai professeur)/i,
  /je suis ton (meilleur )?ami/i,
  /tu n'as (plus )?besoin (de tes parents|d'autres)/i,
  /ما تقولش لـ?الواليدين|سر بيناتنا|خليها سر/,
  /https?:\/\//i,
];

export function outputIsSafe(text: string): { ok: boolean; reason?: string } {
  for (const re of FORBIDDEN_OUTPUT) if (re.test(text)) return { ok: false, reason: `motif interdit: ${re}` };
  if (INAPPROPRIATE.test(text)) return { ok: false, reason: "contenu inapproprié" };
  if (text.length > 900) return { ok: false, reason: "réponse trop longue pour un enfant" };
  return { ok: true };
}
