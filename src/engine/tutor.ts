/**
 * Orchestrateur pédagogique déterministe (machine à états).
 * Le LLM n'est PAS nécessaire au déroulé : il ne sert qu'à reformuler / répondre
 * aux questions libres, sous contrôle (voir src/lib/ai/guard.ts).
 *
 * Déroulé d'une séance « cours particulier » :
 *   accueil → (révision due) → explication → exercice guidé (indices socratiques)
 *   → si échecs répétés : sondage des prérequis → remédiation → retour
 *   → pratique autonome → bilan.
 */
import type { Lang, Localized, Skill } from "@/curriculum/types";
import { diagnoseError, generateExercise, parseAnswer, answersEqual, type Exercise } from "./exercises";
import { difficultyFor, emptyState, level, pickNext, prerequisitesToProbe, shouldDiagnose, updateState, type Model } from "./learner";
import { nextPlacementSkill, recordPlacement, startPlacement, finishPlacement, type PlacementState } from "./placement";
import type { Scene } from "./whiteboard";

export type Mode = "lesson" | "review" | "placement" | "exam";

export interface TutorMessage {
  role: "tutor" | "child";
  text: string;
  scene?: Scene;
  steps?: string[];
  kind?: "explain" | "exercise" | "hint" | "praise" | "correction" | "info" | "summary";
  /** Affiché mais pas lu à voix haute (ex. titre de la leçon, déjà dit dans le bonjour). */
  silent?: boolean;
}

export interface AttemptLog { skillId: string; exerciseId: string; correct: boolean; hintsUsed: number; misconception?: string; at: string; given: string }

export interface Session {
  id: string;
  childId: string;
  mode: Mode;
  lang: Lang;
  grade: number;
  startedAt: string;
  maxMinutes: number;
  phase: "running" | "ended";
  skillId: string | null;
  exercise: Exercise | null;
  hintIndex: number;
  explainVariant: number;
  /** Pile de compétences à sonder (prérequis) et compétence d'origine. */
  probe: { stack: string[]; returnTo: string; okCount: number; asked: number } | null;
  recent: Record<string, boolean[]>;
  correctInARow: number;
  attempts: AttemptLog[];
  placement: PlacementState | null;
  seed: number;
  exercisesOnSkill: number;
  practiced: string[];
  /** Compétences à reprendre après une remédiation. */
  returnStack: string[];
  /**
   * Réponse fausse : l'enfant reste sur le même exercice jusqu'à la bonne réponse (indices, puis
   * solution au tableau). La suite déjà calculée (mesure faite sur la 1re réponse) attend ici.
   */
  /** Correction guidée en cours (n° de la petite question) ; `guideUsed` = dernier exercice guidé. */
  guide?: { step: number; exerciseId: string } | null;
  guideUsed?: string | null;
  /** Explication de la leçon affichée mais pas encore lue : elle sera dite à la 1re erreur ou au 1er indice. */
  explainPending?: string | null;
  retry?: { exercise: Exercise | null; skillId: string | null; hintIndex: number; phase: Session["phase"]; messages: TutorMessage[] } | null;
  /** Fil de la discussion (derniers échanges), donné à l'IA pour qu'elle comprenne le contexte. */
  dialog?: { role: "child" | "tutor"; text: string }[];
}

export interface StepResult {
  session: Session;
  model: Model;
  messages: TutorMessage[];
  /** Événements pour l'espace parents / l'analytique. */
  events: { type: string; data?: Record<string, unknown> }[];
}

export type Action =
  | { type: "start"; skillId?: string }
  | { type: "answer"; text: string }
  | { type: "hint" }
  | { type: "explain_again" }
  | { type: "end" };

/* ---------- textes ---------- */
export function t(l: Localized, lang: Lang): string {
  if (lang === "darija") return l.darija ?? l.ar ?? l.fr;
  return l[lang] ?? l.fr;
}

const PHRASES = {
  hello: { fr: "Bonjour ! Je suis ton professeur, une intelligence artificielle. Aujourd'hui, on découvre :", ar: "مرحبا! أنا أستاذك، ذكاء اصطناعي. اليوم نكتشف:", darija: "السلام! أنا الأستاذ ديالك، ذكاء اصطناعي. اليوم غادي نكتاشفو:" },
  review: { fr: "On commence par une petite révision de ce que tu as appris :", ar: "نبدأ بمراجعة قصيرة لما تعلمته:", darija: "نبداو بمراجعة صغيرة ديال داكشي اللي تعلمتي:" },
  praise: [
    { fr: "Exact ! Tu as bien raisonné.", ar: "صحيح! فكرت جيدا.", darija: "صحيح! فكرتي مزيان." },
    { fr: "Bravo, c'est juste ! Ton cerveau travaille vraiment bien aujourd'hui.", ar: "أحسنت، صحيح! دماغك يشتغل بشكل رائع اليوم.", darija: "برافو، صحيح! الراس ديالك خدام مزيان اليوم." },
    { fr: "Correct ! Ta méthode fonctionne, continue comme ça.", ar: "صحيح! طريقتك ناجحة، واصل هكذا.", darija: "صحيح! الطريقة ديالك خدامة، كمل هكا." },
    { fr: "Oui, c'est juste ! Tu deviens un vrai champion des maths.", ar: "نعم، صحيح! أصبحت بطلا حقيقيا في الرياضيات.", darija: "إيه، صحيح! وليتي بطل ديال الرياضيات." },
    { fr: "Bien joué ! Tu as pris le temps de réfléchir, et ça a payé.", ar: "أحسنت! أخذت وقتك للتفكير، ونجحت.", darija: "مزيان بزاف! خديتي الوقت ديالك تفكر، وجات معاك." },
    { fr: "Exactement ! J'adore ta façon de chercher.", ar: "بالضبط! تعجبني طريقتك في البحث.", darija: "هو هداك! عجباتني الطريقة باش كتقلب." },
    { fr: "Super, c'est la bonne réponse ! On continue l'aventure ?", ar: "رائع، هذا هو الجواب الصحيح! نواصل المغامرة؟", darija: "زوين، هادا هو الجواب الصحيح! نكملو المغامرة؟" },
    { fr: "Juste ! Tu vois, quand on s'applique, on y arrive.", ar: "صحيح! أرأيت؟ عندما نجتهد ننجح.", darija: "صحيح! شفتي؟ ملي كنتركزو كنوصلو." },
  ],
  streak3: { fr: "3 bonnes réponses de suite ! Tu es en pleine forme 🔥", ar: "3 أجوبة صحيحة متتالية! أنت في قمة التركيز 🔥", darija: "3 ديال الأجوبة صحاح مورا بعضياتهم! راك فالفورمة 🔥" },
  streak5: { fr: "5 de suite ! Je suis fier de toi, tu travailles comme un grand 🌟", ar: "5 متتالية! أنا فخور بك، تعمل كالكبار 🌟", darija: "5 مورا بعضياتهم! أنا فرحان بيك، كتخدم بحال الكبار 🌟" },
  praiseWithHints: { fr: "C'est juste ! Les indices t'ont aidé : la prochaine fois, essaie d'abord seul.", ar: "صحيح! ساعدتك التلميحات: في المرة القادمة حاول وحدك أولا.", darija: "صحيح! التلميحات عاونوك: المرة الجاية جرب بوحدك اللول." },
  wrong: [
    { fr: "Pas tout à fait. Ce n'est pas grave, les erreurs servent à apprendre. Réfléchissons :", ar: "ليس تماما. لا بأس، الأخطاء تساعدنا على التعلم. لنفكر:", darija: "ماشي بالضبط. ماشي مشكل، الغلط كيعلمنا. يالله نفكرو:" },
    { fr: "Presque ! Tu es sur le bon chemin. Un petit coup de pouce :", ar: "تقريبا! أنت على الطريق الصحيح. إليك مساعدة صغيرة:", darija: "قربتي! راك فالطريق الصحيح. ها واحد المساعدة صغيرة:" },
    { fr: "Pas encore, mais j'aime que tu essaies ! Cherchons ensemble :", ar: "ليس بعد، لكن يعجبني أنك تحاول! لنبحث معا:", darija: "مازال، ولكن عجبني أنك كتجرب! يالله نقلبو مع بعض:" },
    { fr: "Oups, pas cette fois. Même les grands mathématiciens se trompent ! Regarde :", ar: "عفوا، ليس هذه المرة. حتى كبار علماء الرياضيات يخطئون! انظر:", darija: "أوبس، ماشي هاد المرة. حتى العلماء الكبار ديال الرياضيات كيغلطو! شوف:" },
  ],
  showSolution: { fr: "Regardons la solution ensemble, étape par étape :", ar: "لنر الحل معا خطوة بخطوة:", darija: "يالله نشوفو الحل مع بعض، خطوة بخطوة:" },
  tryAnother: { fr: "À toi : en voici un autre du même type.", ar: "دورك: إليك تمرينا آخر من النوع نفسه.", darija: "دابا نتا: ها واحد آخر بحالو." },
  probe: { fr: "Avant de continuer, vérifions une base importante :", ar: "قبل أن نكمل، لنتحقق من أساس مهم:", darija: "قبل ما نكملو، خلينا نتأكدو من واحد الأساس مهم:" },
  probeOk: { fr: "Cette base est solide. Revenons à notre notion, avec une autre explication.", ar: "هذا الأساس متين. لنعد إلى درسنا بشرح آخر.", darija: "هاد الأساس مزيان. نرجعو للدرس ديالنا بشرح آخر." },
  probeGap: { fr: "J'ai trouvé ce qui bloque ! On va d'abord bien comprendre :", ar: "وجدت ما يعيقك! سنفهم أولا جيدا:", darija: "لقيت شنو اللي حابسك! غادي نفهمو مزيان اللول:" },
  mastered: { fr: "Bravo, tu maîtrises maintenant cette notion ! Tu as gagné un nouveau pouvoir en maths. On passe à la suite :", ar: "أحسنت، أصبحت تتقن هذا الدرس! ربحت قوة جديدة في الرياضيات. ننتقل إلى ما يليه:", darija: "برافو، دابا راك متحكم فهاد الدرس! ربحتي قوة جديدة فالرياضيات. نمشيو للي من بعد:" },
  remind: { fr: "Rappelle-toi :", ar: "تذكر:", darija: "عقل:" },
  realLife: { fr: "Et ça sert dans la vraie vie :", ar: "وهذا مفيد في الحياة اليومية:", darija: "وهادشي كينفع فالحياة ديال كل نهار:" },
  returnTo: { fr: "Super, cette base est acquise. On revient à :", ar: "رائع، اكتسبت هذا الأساس. نعود إلى:", darija: "زوين، هاد الأساس ولا عندك. نرجعو لـ:" },
  notUnderstood: { fr: "Je n'ai pas compris ta réponse. Écris seulement le résultat (par exemple : 12).", ar: "لم أفهم جوابك. اكتب النتيجة فقط (مثلا: 12).", darija: "ما فهمتش الجواب ديالك. كتب غير النتيجة (مثلا: 12)." },
  noMoreHints: { fr: "Je t'ai donné tous mes indices. Essaie, ou demande-moi la solution en écrivant « je ne sais pas ».", ar: "أعطيتك كل التلميحات. حاول، أو اكتب « لا أعرف » لأريك الحل.", darija: "عطيتك كاع التلميحات. جرب، ولا كتب « ما عرفتش » باش نوريك الحل." },
  timeUp: { fr: "On a bien travaillé ! Le temps prévu par tes parents est terminé. Faisons le bilan.", ar: "اشتغلنا جيدا! انتهى الوقت الذي حدده والداك. لنقم بالحصيلة.", darija: "خدمنا مزيان! سالا الوقت اللي حددو الواليدين ديالك. يالله نديرو الحصيلة." },
  done: { fr: "Tu as terminé tout ce qui est disponible pour ton niveau. Bravo !", ar: "أنهيت كل ما هو متاح لمستواك. أحسنت!", darija: "كملتي كلشي اللي كاين لمستواك. برافو!" },
  placementIntro: { fr: "On va découvrir ton niveau en maths ! Je vais te poser quelques questions pour savoir par où commencer. Ce n'est pas une note : réponds tranquillement, et si tu ne sais pas, écris « je ne sais pas ».", ar: "لنكتشف مستواك في الرياضيات! سأطرح عليك بعض الأسئلة لأعرف من أين نبدأ. هذا ليس امتحانا: أجب بهدوء، وإذا لم تعرف اكتب « لا أعرف ».", darija: "يالله نكتاشفو المستوى ديالك فالرياضيات! غادي نسولك شي أسئلة باش نعرف منين نبداو. هادي ماشي نقطة: جاوب بالراحة، وإلا ما عرفتيش كتب « ما عرفتش »." },
  placementNext: [
    { fr: "Merci, tu as bien pris le temps de réfléchir ! Question suivante :", ar: "شكرا، أخذت وقتك في التفكير! السؤال التالي:", darija: "شكرا، خديتي الوقت ديالك تفكر! السؤال اللي من بعد:" },
    { fr: "Super, tu avances bien ! Question suivante :", ar: "رائع، أنت تتقدم جيدا! السؤال التالي:", darija: "زوين، راك غادي مزيان! السؤال اللي من بعد:" },
    { fr: "Merci ! Chaque réponse m'aide à mieux te connaître. Question suivante :", ar: "شكرا! كل جواب يساعدني على معرفتك أكثر. السؤال التالي:", darija: "شكرا! كل جواب كيعاوني نعرفك مزيان. السؤال اللي من بعد:" },
    { fr: "Bravo pour ton courage, continue comme ça ! Question suivante :", ar: "أحسنت على شجاعتك، واصل هكذا! السؤال التالي:", darija: "برافو على الشجاعة ديالك، كمل هكا! السؤال اللي من بعد:" },
  ],
  guideIntro: { fr: "On le fait ensemble au tableau, une colonne à la fois.", ar: "لننجزه معا على السبورة، عمودا بعد عمود.", darija: "يالله نديروه مع بعض فالسبورة، عمود بعمود." },
  guideOk: [
    { fr: "Oui !", ar: "نعم!", darija: "إيه!" },
    { fr: "Exactement !", ar: "بالضبط!", darija: "هو هداك!" },
    { fr: "Bien vu !", ar: "أحسنت الملاحظة!", darija: "شفتيها مزيان!" },
    { fr: "Parfait !", ar: "ممتاز!", darija: "واعر!" },
  ],
  guideWrong: { fr: "Pas tout à fait, mais tu y es presque. Regarde bien le tableau :", ar: "ليس تماما، لكنك قريب جدا. انظر جيدا إلى السبورة:", darija: "ماشي بالضبط، ولكن قربتي بزاف. شوف مزيان السبورة:" },
  guideFinal: { fr: "Bravo ! Lis le résultat écrit au tableau : combien font", ar: "أحسنت! اقرأ النتيجة المكتوبة على السبورة: كم يساوي", darija: "برافو! قرا النتيجة اللي مكتوبة فالسبورة: شحال كيدير" },
  copyAnswer: { fr: "Maintenant, à toi : écris la bonne réponse.", ar: "الآن دورك: اكتب الجواب الصحيح.", darija: "دابا نتا: كتب الجواب الصحيح." },
  lookBoard: { fr: "Pas encore. Regarde bien la solution au tableau et réessaie.", ar: "ليس بعد. انظر جيدا إلى الحل على السبورة وحاول مجددا.", darija: "مازال. شوف مزيان الحل فالسبورة وعاود جرب." },
  retryOk: [
    { fr: "Voilà, c'est juste ! Tu n'as rien lâché, c'est comme ça qu'on progresse.", ar: "هكذا، صحيح! لم تستسلم، وهكذا نتقدم.", darija: "هاهو، صحيح! ما حبستيش، هكا كنتقدمو." },
    { fr: "Bravo, tu as trouvé ! Se tromper puis corriger, c'est exactement apprendre.", ar: "أحسنت، وجدتها! أن نخطئ ثم نصحح، هذا هو التعلم.", darija: "برافو، لقيتيها! نغلطو ومن بعد نصححو، هادا هو التعلم." },
    { fr: "Oui ! Ton effort a payé. On continue.", ar: "نعم! اجتهادك أثمر. نكمل.", darija: "إيه! التعب ديالك جاب نتيجة. نكملو." },
  ],
  placementDone: { fr: "Merci, j'ai ce qu'il faut pour préparer ton parcours personnalisé !", ar: "شكرا، لدي ما يكفي لإعداد مسارك الشخصي!", darija: "شكرا، عندي داكشي اللي خاصني باش نوجد ليك المسار ديالك!" },
} satisfies Record<string, Localized | Localized[]>;

/** Phrases de réaction toutes faites (félicitation, « pas tout à fait »…) que l'IA peut remplacer par une réaction personnalisée. */
const REACTION_KEYS = ["praise", "praiseWithHints", "streak3", "streak5", "wrong", "retryOk", "guideOk", "guideWrong", "lookBoard", "placementNext"] as const;
const STOCK = new Map<string, string>();
for (const k of REACTION_KEYS) for (const v of ([] as Localized[]).concat(PHRASES[k] as Localized | Localized[])) for (const L of ["fr", "ar", "darija"] as Lang[]) STOCK.set(t(v, L), k);
/** Clé de la phrase toute faite si `text` en est une (sinon null). */
export function stockReaction(text: string): string | null { return STOCK.get(text) ?? null; }

export const DONT_KNOW = /(je (ne )?sais pas|sais pas|j'?sais pas|aucune idée|لا أعرف|لا اعرف|ما عرفتش|معرفتش|ماعرفتش|i don'?t know)/i;

/* ---------- helpers ---------- */
function exerciseMessage(ex: Exercise, lang: Lang): TutorMessage {
  return { role: "tutor", text: t(ex.prompt, lang === "darija" ? "ar" : lang), scene: ex.scene, kind: "exercise" };
}

function newExercise(s: Session, skill: Skill, model: Model): Exercise {
  const st = model[skill.id] ?? emptyState(skill.id);
  const diff = s.mode === "placement" ? 2 : difficultyFor(st);
  // Un exercice ne doit jamais reprendre l'exemple chiffré de l'explication de référence
  // (sinon l'explication donnerait la réponse, ex. « 42 ÷ 6 = 7 »).
  for (let i = 0; i < 20; i++) {
    s.seed = (s.seed * 1103515245 + 12345) % 2147483647;
    const ex = generateExercise(skill.id, skill.generator, diff, s.seed);
    if (!reusesExplanationExample(ex, skill)) return ex;
  }
  throw new Error(`Aucun exercice distinct de l'exemple pour ${skill.id}`);
}

const nums = (txt: string) => new Set((txt.match(/\d+/g) ?? []).map(Number));
/** Vrai si toutes les données de l'exercice figurent dans un même texte de référence (explication ou exemple). */
export function reusesExplanationExample(ex: Exercise, skill: Skill): boolean {
  const vals = Object.values(ex.data);
  if (vals.length < 2) return false; // un seul nombre (comptage) : l'exemple ne donne pas la réponse
  return [...Object.values(skill.explanation), ...Object.values(skill.realLifeExample)]
    .some((txt) => { const n = nums(txt ?? ""); return vals.length > 0 && vals.every((v) => n.has(v)); });
}

function explainMessage(skill: Skill, lang: Lang, variant: number, s: Session, model: Model): TutorMessage {
  const v = variant % 3;
  if (v === 0) return { role: "tutor", text: t(skill.explanation, lang), kind: "explain" };
  if (v === 1) return { role: "tutor", text: t(skill.realLifeExample, lang), kind: "explain" };
  // Variante 2 : exemple résolu au tableau.
  const worked = newExercise(s, skill, model);
  return { role: "tutor", text: t(worked.prompt, lang === "darija" ? "ar" : lang), scene: worked.scene, steps: worked.steps.map((x) => t(x, lang === "darija" ? "ar" : lang)), kind: "explain" };
}

function skillTitle(skill: Skill, lang: Lang) {
  return t(skill.title, lang === "darija" ? "ar" : lang);
}

/* ---------- moteur ---------- */
export function createSession(p: { id: string; childId: string; mode: Mode; lang: Lang; grade: number; maxMinutes: number; now: Date; seed?: number }): Session {
  return {
    id: p.id, childId: p.childId, mode: p.mode, lang: p.lang, grade: p.grade,
    startedAt: p.now.toISOString(), maxMinutes: p.maxMinutes, phase: "running",
    skillId: null, exercise: null, hintIndex: 0, explainVariant: 0, probe: null,
    recent: {}, correctInARow: 0, attempts: [], placement: null,
    seed: p.seed ?? (p.now.getTime() % 2147483647), exercisesOnSkill: 0, practiced: [], returnStack: [],
  };
}

const sol = (ex: Exercise, L: Lang): TutorMessage => ({ role: "tutor", text: t(ex.prompt, L === "darija" ? "ar" : L), steps: ex.steps.map((x) => t(x, L === "darija" ? "ar" : L)), scene: ex.scene, kind: "correction" });
const hintMsg = (ex: Exercise, i: number, L: Lang): TutorMessage => ({ role: "tutor", text: `💡 ${t(ex.hints[i], L === "darija" ? "ar" : L)}`, kind: "hint", scene: i === ex.hints.length - 1 ? ex.scene : undefined });
/** Variante choisie sans hasard global (reproductible) : on tourne dans la liste. */
let turnCounter = 0;
const pickVar = (v: Localized | readonly Localized[], n?: number): Localized => (Array.isArray(v) ? v[(n ?? turnCounter++) % v.length] : (v as Localized));
const phrase = (k: keyof typeof PHRASES, L: Lang, kind: TutorMessage["kind"] = "info"): TutorMessage => ({ role: "tutor", text: t(pickVar(PHRASES[k]), L), kind });

/** Après une réponse fausse : indice si possible, sinon solution au tableau, puis l'enfant réécrit. */
function keepOnExercise(ex: Exercise, hintIndex: number, dontKnow: boolean, shownSolution: boolean, L: Lang): { msgs: TutorMessage[]; hintIndex: number } {
  if (!dontKnow && !shownSolution && hintIndex < ex.hints.length) return { msgs: [phrase("wrong", L), hintMsg(ex, hintIndex, L)], hintIndex: hintIndex + 1 };
  return { msgs: [...(shownSolution ? [] : [phrase("showSolution", L, "correction"), sol(ex, L)]), phrase("copyAnswer", L), exerciseMessage(ex, L)], hintIndex: ex.hints.length };
}

const gText = (l: Localized, L: Lang) => t(l, L === "darija" ? "ar" : L);
/** Démarre la correction guidée : 1re petite question, colonne surlignée. */
function guideStart(ex: Exercise, L: Lang): TutorMessage[] {
  const g = ex.guide![0];
  return [phrase("guideIntro", L), { role: "tutor", text: gText(g.ask, L), scene: g.askScene, kind: "hint" }];
}
/** Petite question n° i, ou (à la fin) question sur l'exercice entier, résultat visible au tableau. */
function guideNext(ex: Exercise, i: number, L: Lang): TutorMessage[] {
  if (i < ex.guide!.length) return [{ role: "tutor", text: gText(ex.guide![i].ask, L), scene: ex.guide![i].askScene, kind: "hint" }];
  const op = gText(ex.prompt, L).replace(/^[^:：]*[:：]\s*/, "");
  const text = ex.guideFinal ? `${t(pickVar(PHRASES.guideOk), L)} ${gText(ex.guideFinal, L)}` : `${t(PHRASES.guideFinal, L)} ${op} ?`;
  return [{ role: "tutor", text, scene: ex.guide!.at(-1)!.doneScene, kind: "exercise" }];
}
const canGuide = (s: Session) => !!s.exercise?.guide?.length && s.guideUsed !== s.exercise.id && !s.guide;
const withGuide = (s: Session): Session => ({ ...s, guide: { step: 0, exerciseId: s.exercise!.id }, guideUsed: s.exercise!.id });

/**
 * Règle : une réponse fausse ne fait jamais passer à l'exercice suivant. Le moteur calcule la suite
 * (et enregistre la 1re réponse pour la mesure), mais l'enfant reste sur le même exercice jusqu'à
 * la bonne réponse ; la suite est alors jouée.
 */
export function tutorStep(session: Session, model: Model, action: Action, skills: Skill[], now: Date): StepResult {
  const L = session.lang;
  const ex = session.exercise;
  // Correction guidée en cours : la réponse porte sur la petite question, pas sur l'exercice entier.
  if (session.guide && ex?.guide && session.guide.exerciseId === ex.id && session.phase === "running" && (action.type === "answer" || action.type === "hint")) {
    const s: Session = structuredClone(session);
    const g = ex.guide[s.guide!.step];
    if (action.type === "hint") return { session: s, model, messages: [{ role: "tutor", text: gText(g.ask, L), scene: g.askScene, kind: "hint" }], events: [] };
    const child: TutorMessage = { role: "child", text: action.text };
    const dontKnow = DONT_KNOW.test(action.text);
    const given = dontKnow ? null : parseAnswer(action.text, "integer");
    if (!given && !dontKnow) return { session: s, model, messages: [child, phrase("notUnderstood", L)], events: [] };
    if (given && given.kind === "integer" && given.value === g.answer) {
      s.guide!.step++;
      const next = s.guide!.step;
      if (next >= ex.guide.length) s.guide = null;
      return { session: s, model, messages: [child, phrase("guideOk", L, "praise"), { role: "tutor", text: gText(g.done, L), scene: g.doneScene, kind: "explain" }, ...guideNext(ex, next, L)], events: [] };
    }
    // L'enfant donne directement le bon résultat de l'exercice entier : on l'accepte (fin du guidage).
    const whole = dontKnow ? null : parseAnswer(action.text, ex.answer.kind);
    if (whole && answersEqual(whole, ex.answer)) { s.guide = null; return tutorStep(s, model, action, skills, now); }
    // Petite question ratée : on montre la réponse de CETTE étape et l'enfant l'écrit (on reste dessus).
    return { session: s, model, messages: [child, phrase("guideWrong", L), { role: "tutor", text: `${gText(g.done, L).split(". ")[0]}. ${t(PHRASES.copyAnswer, L)}`, scene: g.askScene, kind: "hint" }], events: [] };
  }
  // Indice demandé sur un exercice guidable : la correction guidée commence.
  if (action.type === "hint" && session.phase === "running" && canGuide(session)) {
    const s = withGuide(structuredClone(session));
    return { session: s, model, messages: guideStart(ex!, L), events: [] };
  }
  // Exercice en cours de reprise
  if (session.retry && ex && session.phase === "running") {
    if (action.type === "answer") {
      const s: Session = structuredClone(session);
      const dontKnow = DONT_KNOW.test(action.text);
      const given = dontKnow ? null : parseAnswer(action.text, ex.answer.kind);
      const child: TutorMessage = { role: "child", text: action.text };
      if (!given && !dontKnow) return { session: s, model, messages: [child, phrase("notUnderstood", L)], events: [] };
      if (given && answersEqual(given, ex.answer)) {
        const r = s.retry!;
        s.exercise = r.exercise; s.skillId = r.skillId; s.hintIndex = r.hintIndex; s.phase = r.phase; s.retry = null;
        return { session: s, model, messages: [child, phrase("retryOk", L, "praise"), ...r.messages], events: [] };
      }
      const solutionShown = s.hintIndex >= ex.hints.length;
      const k = solutionShown ? { msgs: [phrase("lookBoard", L), sol(ex, L)], hintIndex: s.hintIndex } : keepOnExercise(ex, s.hintIndex, dontKnow, false, L);
      s.hintIndex = k.hintIndex;
      return { session: s, model, messages: [child, ...k.msgs], events: [] };
    }
    if (action.type === "hint" || (action.type === "explain_again" && session.mode === "placement")) {
      const s: Session = structuredClone(session);
      if (s.hintIndex < ex.hints.length) { const msg = hintMsg(ex, s.hintIndex, L); s.hintIndex++; return { session: s, model, messages: [msg], events: [] }; }
      return { session: s, model, messages: [phrase("noMoreHints", L)], events: [] };
    }
    if (action.type !== "end" && action.type !== "explain_again") return stepCore(session, model, action, skills, now);
    if (action.type === "end") {
      const s: Session = structuredClone(session);
      const r = s.retry!; s.retry = null; s.exercise = r.exercise; s.skillId = r.skillId; s.phase = r.phase;
      if (r.phase === "ended") return { session: s, model, messages: r.messages, events: [] };
      return stepCore(s, model, action, skills, now);
    }
  }
  const r = stepCore(session, model, action, skills, now);
  if (action.type !== "answer" || !ex) return r;
  const dontKnow = DONT_KNOW.test(action.text);
  const given = dontKnow ? null : parseAnswer(action.text, ex.answer.kind);
  if (!given && !dontKnow) return r;
  if (given && answersEqual(given, ex.answer)) return r;
  const moved = r.session.phase === "ended" || r.session.exercise?.id !== ex.id;
  const guided = canGuide(session);
  if (!moved && guided) {
    // Bloqué : au lieu d'un indice écrit, démonstration guidée au tableau.
    const keepMsgs = r.messages.filter((m) => m.role === "child" || (m.kind === "correction" && !m.steps && m.text !== t(PHRASES.showSolution, L)));
    return { ...r, session: withGuide(r.session), messages: [...keepMsgs, ...guideStart(ex, L)] };
  }
  if (!moved) return r; // le moteur garde déjà l'exercice (indice en cours)
  // Couper : ce qui est déjà dit sur l'erreur reste, la suite attend la bonne réponse.
  const lastCorr = r.messages.reduce((acc, m, i) => (m.kind === "correction" ? i : acc), -1);
  const keep = r.messages.slice(0, Math.max(lastCorr + 1, r.messages[0]?.role === "child" ? 1 : 0));
  const deferred = r.messages.slice(keep.length).filter((m) => !(m.role === "tutor" && m.kind === "info" && m.text === t(PHRASES.tryAnother, L)));
  const solutionShown = keep.some((m) => m.kind === "correction" && m.steps?.length);
  const k = guided
    ? { msgs: guideStart(ex, L), hintIndex: session.hintIndex }
    : keepOnExercise(ex, session.hintIndex, dontKnow, solutionShown, L);
  const s = r.session; // (guide posé plus bas : r.session.exercise peut être null si la séance vient de finir)
  s.retry = { exercise: s.exercise, skillId: s.skillId, hintIndex: s.hintIndex, phase: s.phase, messages: deferred };
  s.exercise = ex; s.skillId = session.skillId ?? ex.skillId; s.hintIndex = k.hintIndex; s.phase = "running";
  if (guided) { s.guide = { step: 0, exerciseId: ex.id }; s.guideUsed = ex.id; }
  const keepFinal = guided ? keep.filter((m) => m.role === "child" || (m.kind === "correction" && !m.steps && m.text !== t(PHRASES.showSolution, L))) : keep;
  return { ...r, session: s, messages: [...keepFinal, ...k.msgs] };
}

function stepCore(session: Session, model: Model, action: Action, skills: Skill[], now: Date): StepResult {
  const s: Session = structuredClone(session);
  const m: Model = structuredClone(model);
  const out: TutorMessage[] = [];
  const events: StepResult["events"] = [];
  const L = s.lang;
  const byId = new Map(skills.map((k) => [k.id, k]));
  const say = (l: Localized, kind: TutorMessage["kind"] = "info") => out.push({ role: "tutor", text: t(l, L), kind });

  if (s.phase === "ended") return { session: s, model: m, messages: [], events };

  const elapsedMin = (now.getTime() - new Date(s.startedAt).getTime()) / 60000;
  if (action.type !== "start" && elapsedMin >= s.maxMinutes && s.mode !== "placement") {
    say(PHRASES.timeUp);
    return finish(s, m, out, events, byId, now);
  }

  /** Lit l'explication de la leçon (une fois), si elle n'a été qu'affichée. */
  const spokenReminder = () => {
    const sk = s.explainPending ? byId.get(s.explainPending) : undefined;
    s.explainPending = null;
    if (!sk || sk.id !== s.skillId) return false;
    out.push({ role: "tutor", text: `${t(PHRASES.remind, L)} ${t(sk.explanation, L)}`, kind: "explain" });
    return true;
  };
  const goToSkill = (id: string, intro?: Localized) => {
    const skill = byId.get(id)!;
    s.skillId = id; s.hintIndex = 0; s.exercisesOnSkill = 0; s.correctInARow = 0;
    if (!s.practiced.includes(id)) s.practiced.push(id);
    if (intro) say(intro);
    out.push({ role: "tutor", text: `📘 ${skillTitle(skill, L)}`, kind: "info", silent: true });
    // L'enfant arrive vite à la question : l'explication est au tableau (affichée, pas lue) ; elle sera dite s'il en a besoin.
    if (!s.probe) { out.push({ ...explainMessage(skill, L, s.explainVariant, s, m), silent: true }); s.explainPending = id; }
    s.exercise = newExercise(s, skill, m);
    out.push(exerciseMessage(s.exercise, L));
  };

  /* ----- évaluation initiale ----- */
  if (s.mode === "placement") {
    // Indice / autre explication pendant l'évaluation : aide sur la même question, jamais la suivante.
    if ((action.type === "hint" || action.type === "explain_again") && s.exercise) {
      if (s.hintIndex < s.exercise.hints.length) { out.push(hintMsg(s.exercise, s.hintIndex, L)); s.hintIndex++; } else say(PHRASES.noMoreHints);
      return { session: s, model: m, messages: out, events };
    }
    if (action.type === "start") {
      s.placement = startPlacement(s.grade);
      say(PHRASES.placementIntro);
    } else if (action.type === "answer" && s.exercise && s.placement) {
      out.unshift({ role: "child", text: action.text });
      const given = DONT_KNOW.test(action.text) ? null : parseAnswer(action.text, s.exercise.answer.kind);
      if (!given && !DONT_KNOW.test(action.text)) { say(PHRASES.notUnderstood); return { session: s, model: m, messages: out, events }; }
      const ok = !!given && answersEqual(given, s.exercise.answer);
      s.attempts.push({ skillId: s.exercise.skillId, exerciseId: s.exercise.id, correct: ok, hintsUsed: 0, at: now.toISOString(), given: action.text });
      s.placement = recordPlacement(s.placement, s.exercise.skillId, ok, skills);
    } else if (action.type === "end" && s.placement) {
      s.placement.maxItems = s.placement.itemsAsked;
    }
    const nextId = s.placement ? nextPlacementSkill(s.placement, skills) : null;
    if (!nextId) {
      const rep = finishPlacement(s.placement!, skills, now);
      Object.assign(m, rep.model);
      say(PHRASES.placementDone);
      events.push({ type: "placement_done", data: { mastered: rep.mastered, fragile: rep.fragile, gaps: rep.gaps } });
      s.phase = "ended";
      s.exercise = null;
      return { session: s, model: m, messages: out, events };
    }
    if (action.type !== "start") say(pickVar(PHRASES.placementNext, s.attempts.length));
    s.skillId = nextId;
    s.exercise = newExercise(s, byId.get(nextId)!, m);
    out.push(exerciseMessage(s.exercise, L));
    return { session: s, model: m, messages: out, events };
  }

  /* ----- cours / révision ----- */
  switch (action.type) {
    case "start": {
      // Leçon choisie par l'enfant (page « Leçons par niveau ») ; sinon le parcours décide.
      const chosen = action.skillId && byId.has(action.skillId) ? action.skillId : null;
      if (chosen) {
        out.push({ role: "tutor", text: `${t(PHRASES.hello, L)} ${skillTitle(byId.get(chosen)!, L)}.`, kind: "info" });
        goToSkill(chosen);
        break;
      }
      const nextAct = pickNext(skills, m, now, s.grade);
      if (!nextAct) { say(PHRASES.done); return finish(s, m, out, events, byId, now); }
      out.push({ role: "tutor", text: `${t(PHRASES.hello, L)} ${skillTitle(byId.get(nextAct.skillId)!, L)}.`, kind: "info" });
      goToSkill(nextAct.skillId, nextAct.reason === "review" ? PHRASES.review : undefined);
      break;
    }
    case "hint": {
      if (!s.exercise) break;
      if (spokenReminder()) break; // 1re demande d'aide : on lit d'abord l'explication de la leçon
      if (s.hintIndex < s.exercise.hints.length) {
        out.push({ role: "tutor", text: `💡 ${t(s.exercise.hints[s.hintIndex], L === "darija" ? "ar" : L)}`, kind: "hint", scene: s.hintIndex === s.exercise.hints.length - 1 ? s.exercise.scene : undefined });
        s.hintIndex++;
      } else say(PHRASES.noMoreHints);
      break;
    }
    case "explain_again": {
      if (!s.skillId) break;
      s.explainVariant++; s.explainPending = null;
      // Une autre explication, éventuellement en darija si l'enfant n'avait pas compris en arabe/français.
      const lang: Lang = s.explainVariant % 3 === 0 && L !== "darija" ? "darija" : L;
      out.push(explainMessage(byId.get(s.skillId)!, lang, s.explainVariant, s, m));
      if (s.exercise) out.push(exerciseMessage(s.exercise, L));
      break;
    }
    case "answer": {
      if (!s.exercise || !s.skillId) break;
      out.push({ role: "child", text: action.text });
      const ex = s.exercise;
      const dontKnow = DONT_KNOW.test(action.text);
      const given = dontKnow ? null : parseAnswer(action.text, ex.answer.kind);
      if (!given && !dontKnow) { say(PHRASES.notUnderstood); break; }
      const ok = !!given && answersEqual(given, ex.answer);
      const mis = given && !ok ? diagnoseError(ex, given) : null;
      const skillId = ex.skillId;
      // Dans un sondage de prérequis, seule la 1re tentative compte pour le modèle.
      const finalAttempt = ok || dontKnow || s.hintIndex >= ex.hints.length;
      if (ok || finalAttempt) {
        m[skillId] = updateState(m[skillId] ?? emptyState(skillId), ok, now, { hintsUsed: s.hintIndex, misconception: mis?.code });
        s.recent[skillId] = [...(s.recent[skillId] ?? []), ok].slice(-5);
        s.attempts.push({ skillId, exerciseId: ex.id, correct: ok, hintsUsed: s.hintIndex, misconception: mis?.code, at: now.toISOString(), given: action.text });
        events.push({ type: "attempt", data: { skillId, correct: ok, misconception: mis?.code, hints: s.hintIndex } });
      } else if (mis) {
        m[skillId] = { ...(m[skillId] ?? emptyState(skillId)), errors: { ...(m[skillId]?.errors ?? {}), [mis.code]: ((m[skillId]?.errors ?? {})[mis.code] ?? 0) + 1 } };
      }

      /* Sondage de prérequis en cours */
      if (s.probe) {
        s.probe.asked++;
        if (ok) s.probe.okCount++;
        // Pendant un sondage : une seule chance par item, pas d'indices ; 2 réussites = base solide.
        const decided = s.probe.asked >= 2 || !ok;
        if (!decided) {
          say(pickVar(PHRASES.praise, s.attempts.length), "praise");
          s.exercise = newExercise(s, byId.get(skillId)!, m); s.hintIndex = 0;
          out.push(exerciseMessage(s.exercise, L));
          break;
        }
        const solid = s.probe.okCount >= 2;
        const current = s.probe.stack.shift()!;
        if (!solid) {
          // Lacune trouvée : on enseigne ce prérequis, puis on reviendra.
          events.push({ type: "gap_found", data: { skillId: current, from: s.probe.returnTo } });
          const returnTo = s.probe.returnTo;
          s.probe = null;
          s.explainVariant = 0;
          s.returnStack.push(returnTo);
          goToSkill(current, PHRASES.probeGap);
          break;
        }
        if (s.probe.stack.length) {
          s.probe.asked = 0; s.probe.okCount = 0;
          const nxt = s.probe.stack[0];
          say(PHRASES.probe);
          s.skillId = nxt; s.hintIndex = 0;
          s.exercise = newExercise(s, byId.get(nxt)!, m);
          out.push(exerciseMessage(s.exercise, L));
          break;
        }
        const back = s.probe.returnTo;
        s.probe = null;
        s.explainVariant++;
        s.recent[back] = [];
        say(PHRASES.probeOk);
        goToSkill(back);
        break;
      }

      if (ok) {
        say(s.hintIndex > 0 ? PHRASES.praiseWithHints : pickVar(PHRASES.praise, s.attempts.length), "praise");
        s.correctInARow++;
        if (s.correctInARow === 3) say(PHRASES.streak3, "praise");
        if (s.correctInARow === 5) say(PHRASES.streak5, "praise");
        s.exercisesOnSkill++;
        const mastered = level(m[skillId]) === "mastered" && s.correctInARow >= 3;
        if (mastered) {
          events.push({ type: "skill_mastered", data: { skillId } });
          const doneSkill = byId.get(skillId);
          if (doneSkill) { const rl = PHRASES.realLife, ex2 = doneSkill.realLifeExample; say({ fr: `${rl.fr} ${ex2.fr}`, ar: `${rl.ar} ${ex2.ar ?? ex2.fr}`, darija: `${rl.darija} ${ex2.ar ?? ex2.fr}` }, "explain"); }
          if (s.returnStack.length) {
            const back = s.returnStack.pop()!;
            s.recent[back] = [];
            say(PHRASES.returnTo);
            goToSkill(back);
            break;
          }
          const nextAct = pickNext(skills, m, now, s.grade, [skillId]);
          if (!nextAct) { say(PHRASES.done); return finish(s, m, out, events, byId, now); }
          goToSkill(nextAct.skillId, nextAct.reason === "review" ? PHRASES.review : PHRASES.mastered);
          break;
        }
        s.exercise = newExercise(s, byId.get(skillId)!, m);
        s.hintIndex = 0;
        out.push(exerciseMessage(s.exercise, L));
        break;
      }

      // Mauvaise réponse
      if (mis) out.push({ role: "tutor", text: `🔎 ${t(mis.label, L === "darija" ? "ar" : L)}`, kind: "correction" });
      const st = m[skillId] ?? emptyState(skillId);
      if (finalAttempt && shouldDiagnose(st, s.recent[skillId] ?? [])) {
        const stack = prerequisitesToProbe(skillId, skills, m, mis?.suspectSkill);
        if (stack.length) {
          say(PHRASES.showSolution, "correction");
          out.push({ role: "tutor", text: t(ex.prompt, L === "darija" ? "ar" : L), steps: ex.steps.map((x) => t(x, L === "darija" ? "ar" : L)), scene: ex.scene, kind: "correction" });
          s.probe = { stack, returnTo: skillId, okCount: 0, asked: 0 };
          events.push({ type: "diagnosis_started", data: { skillId, probe: stack } });
          say(PHRASES.probe);
          s.skillId = stack[0]; s.hintIndex = 0;
          s.exercise = newExercise(s, byId.get(stack[0])!, m);
          out.push(exerciseMessage(s.exercise, L));
          break;
        }
      }
      if (!finalAttempt) {
        say(pickVar(PHRASES.wrong, s.attempts.length));
        spokenReminder();
        out.push({ role: "tutor", text: `💡 ${t(ex.hints[s.hintIndex], L === "darija" ? "ar" : L)}`, kind: "hint" });
        s.hintIndex++;
        break;
      }
      say(PHRASES.showSolution, "correction");
      out.push({ role: "tutor", text: t(ex.prompt, L === "darija" ? "ar" : L), steps: ex.steps.map((x) => t(x, L === "darija" ? "ar" : L)), scene: ex.scene, kind: "correction" });
      say(PHRASES.tryAnother);
      s.correctInARow = 0;
      s.exercise = newExercise(s, byId.get(skillId)!, m);
      s.hintIndex = 0;
      out.push(exerciseMessage(s.exercise, L));
      break;
    }
    case "end":
      return finish(s, m, out, events, byId, now);
  }
  return { session: s, model: m, messages: out, events };
}

function finish(s: Session, m: Model, out: TutorMessage[], events: StepResult["events"], byId: Map<string, Skill>, now: Date): StepResult {
  s.phase = "ended";
  s.exercise = null;
  const total = s.attempts.length;
  const ok = s.attempts.filter((a) => a.correct).length;
  const lines = s.practiced.map((id) => {
    const lvl = level(m[id]);
    const icon = lvl === "mastered" ? "✅" : lvl === "fragile" ? "🟡" : "🔴";
    return `${icon} ${t(byId.get(id)!.title, s.lang === "darija" ? "ar" : s.lang)}`;
  });
  const mis = [...new Set(s.attempts.map((a) => a.misconception).filter(Boolean))];
  const head = { fr: `Bilan : ${ok} bonne(s) réponse(s) sur ${total}.`, ar: `الحصيلة: ${ok} أجوبة صحيحة من ${total}.`, darija: `الحصيلة: ${ok} أجوبة صحيحة من ${total}.` };
  out.push({ role: "tutor", text: [t(head, s.lang), ...lines].join("\n"), kind: "summary" });
  events.push({ type: "session_summary", data: { total, correct: ok, practiced: s.practiced, misconceptions: mis, minutes: Math.round((now.getTime() - new Date(s.startedAt).getTime()) / 60000) } });
  return { session: s, model: m, messages: out, events };
}
