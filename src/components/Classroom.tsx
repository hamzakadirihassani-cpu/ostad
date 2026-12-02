"use client";
/**
 * Classe virtuelle — échange réel avec le professeur :
 * le prof parle phrase par phrase (voix neuronale ou navigateur, lèvres synchronisées),
 * le texte s'affiche en sous-titre, le tableau s'anime, puis il pose la question et ATTEND.
 * L'enfant répond avec des boutons adaptés à la question (< = >, pavé numérique, quotient/reste,
 * fraction), à la voix ou au clavier. Il peut interrompre, demander un indice ou une autre explication.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Scene } from "@/engine/whiteboard";
import type { TutorMessage } from "@/engine/tutor";
import { TalkingAvatar, type TalkingAvatarHandle, type TeacherId } from "./TalkingAvatar";
import { Portrait3D } from "./Portrait3D";
import { Whiteboard } from "./Whiteboard";
import { TeacherVoice, pickBrowserVoice, premiumVoice } from "@/lib/voice/teacherVoice";
import { trError } from "@/lib/i18n";
import { onPiperChange, piperCached, piperState, preparePiper, PIPER_SIZE_MB, type PiperState } from "@/lib/voice/piper";

type Lang = "fr" | "ar" | "darija";
type Mode = "lesson" | "placement" | "homework";
type Kind = "integer" | "qr" | "fraction" | "choice" | "pick" | "decimal" | null;
interface Progress { skillId: string; title: { fr: string; ar?: string }; mastery: number; done: number }

const TEACHERS: Record<TeacherId, { label: string; ar: string }> = { salma: { label: "Prof. Salma", ar: "الأستاذة سلمى" }, amine: { label: "Prof. Amine", ar: "الأستاذ أمين" } };
const VOICE_LANG: Record<Lang, string> = { fr: "fr-FR", ar: "ar-MA", darija: "ar-MA" };
const UI = {
  fr: { yourTurn: "À toi !", hint: "Un indice", again: "Explique autrement", ask: "Poser une question", askPh: "Ta question…", idk: "Je ne sais pas", end: "Terminer", start: "Commencer la séance", ok: "Valider", rem: "reste", mic: "Parler", listening: "Je t'écoute…", lesson: "Cours particulier", lessonD: "On apprend et on s'entraîne ensemble", placement: "Découvrir mon niveau en maths", placementD: "Quelques questions pour savoir par où commencer. Tu peux dire « je ne sais pas ».", homework: "Aide aux devoirs", homeworkD: "On fait ton exercice ensemble, pas à ta place", choose: "Choisis ton professeur", newS: "Nouvelle séance", photo: "📷 Prendre en photo", manual: "Écrire l'exercice", skip: "Passer ⏭", mastery: "Maîtrise", bravo: "Bravo !", log: "Fil de la séance", del: "effacer", answerL: "réponse", quotientL: "quotient", numL: "numérateur", denL: "dénominateur", comma: "virgule" },
  ar: { yourTurn: "دورك!", hint: "تلميح", again: "اشرح بطريقة أخرى", ask: "اطرح سؤالا", askPh: "سؤالك…", idk: "لا أعرف", end: "إنهاء", start: "ابدأ الحصة", ok: "تأكيد", rem: "الباقي", mic: "تكلم", listening: "أنا أسمعك…", lesson: "درس خصوصي", lessonD: "نتعلم ونتدرب معا", placement: "اكتشف مستواي في الرياضيات", placementD: "بعض الأسئلة لنعرف من أين نبدأ. يمكنك أن تقول « لا أعرف ».", homework: "مساعدة في الواجبات", homeworkD: "ننجز تمرينك معا، لا مكانك", choose: "اختر أستاذك", newS: "حصة جديدة", photo: "📷 التقط صورة", manual: "اكتب التمرين", skip: "تخطي ⏭", mastery: "الإتقان", bravo: "أحسنت!", log: "سير الحصة", del: "مسح", answerL: "الجواب", quotientL: "الخارج", numL: "البسط", denL: "المقام", comma: "فاصلة" },
  darija: { yourTurn: "دابا نتا!", hint: "شي تلميح", again: "شرح ليا بطريقة أخرى", ask: "سول شي سؤال", askPh: "السؤال ديالك…", idk: "ما عرفتش", end: "سالينا", start: "يالله نبداو", ok: "صافي", rem: "الباقي", mic: "هضر", listening: "كنسمع ليك…", lesson: "درس خصوصي", lessonD: "نتعلمو ونتدربو مع بعض", placement: "نكتاشف المستوى ديالي فالرياضيات", placementD: "شي أسئلة باش نعرفو منين نبداو. تقدر تقول « ما عرفتش ».", homework: "عاوني فالواجب", homeworkD: "نديرو التمرين مع بعض، ماشي بلاصتك", choose: "ختار الأستاذ ديالك", newS: "حصة جديدة", photo: "📷 صور التمرين", manual: "كتب التمرين", skip: "دوز ⏭", mastery: "الإتقان", bravo: "برافو!", log: "سير الحصة", del: "مسح", answerL: "الجواب", quotientL: "الخارج", numL: "البسط", denL: "المقام", comma: "فاصلة" },
};
type T = (typeof UI)["fr"];

interface SR { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void }

/** Isole les expressions mathématiques en LTR pour un rendu correct dans un texte arabe (RTL). */
const MATH_RUN = /([\d٠-٩][\d٠-٩\s+\-−×÷=<>…/().,:]*[\d٠-٩)])/g;
export function MathText({ text }: { text: string }) {
  const parts = text.split(MATH_RUN);
  return <>{parts.map((p, i) => (i % 2 === 1 ? <bdi key={i} dir="ltr">{p}</bdi> : p))}</>;
}

/* ---------- Zone de réponse adaptée à la question ---------- */
function AnswerPad({ kind, disabled, onSubmit, t, options }: { kind: Kind; disabled: boolean; onSubmit: (v: string) => void; t: T; options?: number[] }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [field, setField] = useState<0 | 1>(0);
  useEffect(() => { setA(""); setB(""); setField(0); }, [kind, disabled]);
  if (!kind) return <div className="pad pad-wait" />;
  if (kind === "pick" && options?.length) {
    return (
      <div className="pad pad-choice pad-pick" dir="ltr">
        {options.map((n) => <button key={n} className="key key-big key-pick" disabled={disabled} onClick={() => onSubmit(String(n))} aria-label={String(n)}>{n}</button>)}
      </div>
    );
  }
  if (kind === "choice") {
    return (
      <div className="pad pad-choice" dir="ltr">
        {(["<", "=", ">"] as const).map((s) => <button key={s} className="key key-big" disabled={disabled} onClick={() => onSubmit(s)} aria-label={s}>{s}</button>)}
      </div>
    );
  }
  const two = kind === "qr" || kind === "fraction";
  const cur = field === 0 ? a : b;
  const set = (v: string) => (field === 0 ? setA(v) : setB(v));
  const ready = two ? a !== "" && b !== "" : a !== "";
  const submit = () => { if (ready) onSubmit(kind === "qr" ? `${a} reste ${b}` : kind === "fraction" ? `${a}/${b}` : a); };
  const box = (i: 0 | 1, v: string, label: string) => (
    <button type="button" className={`ans-box ${field === i ? "on" : ""}`} onClick={() => setField(i)} aria-label={label} data-testid={`ans-${i}`}>{v || " "}</button>
  );
  return (
    <div className="pad" dir="ltr" tabIndex={0} data-testid="pad" onKeyDown={(e) => {
      if (disabled) return;
      if (/^[0-9]$/.test(e.key)) set((cur + e.key).slice(0, 7));
      else if (kind === "decimal" && /^[,.]$/.test(e.key) && cur && !cur.includes(",")) set(cur + ",");
      else if (e.key === "Backspace") set(cur.slice(0, -1));
      else if (e.key === "Enter") submit();
      else if (e.key === "Tab" && two) { e.preventDefault(); setField(field ? 0 : 1); }
    }}>
      <div className="ans-display">
        {kind === "fraction"
          ? <div className="frac">{box(0, a, t.numL)}<span className="frac-bar" />{box(1, b, t.denL)}</div>
          : kind === "qr" ? <>{box(0, a, t.quotientL)}<span className="ans-sep">{t.rem}</span>{box(1, b, t.rem)}</> : box(0, a, t.answerL)}
      </div>
      <div className="keys">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} className="key" disabled={disabled} onClick={() => set((cur + n).slice(0, 7))}>{n}</button>)}
        <button className="key key-muted" disabled={disabled} onClick={() => set(cur.slice(0, -1))} aria-label={t.del}>⌫</button>
        <button className="key" disabled={disabled} onClick={() => set((cur + "0").slice(0, 7))}>0</button>
        {kind === "decimal" && <button className="key" disabled={disabled || !cur || cur.includes(",")} onClick={() => set(cur + ",")} aria-label={t.comma} data-testid="key-comma">,</button>}
        <button className={`key key-ok ${kind === "decimal" ? "key-wide" : ""}`} disabled={disabled || !ready} onClick={submit}>{t.ok}</button>
      </div>
    </div>
  );
}

export interface HomeSkill { id: string; title: { fr: string; ar: string }; grade: number; chapter: string; level: string }
export interface ChildHome { grade: number; lastSkill: string | null; mastered: number; total: number; skills?: HomeSkill[] }
interface Bilan { total: number; correct: number; items: { id: string; title: string; level: string }[] }

export function Classroom({ childId, childName, initialLang, initialMode, home, askGrade = false }: { childId: string; childName: string; initialLang: Lang; initialMode: Mode; home: ChildHome; askGrade?: boolean }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [teacher, setTeacher] = useState<TeacherId>("salma");
  const [phase, setPhase] = useState<"idle" | "running" | "ended">("idle");
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [history, setHistory] = useState<TutorMessage[]>([]);
  const [subtitle, setSubtitle] = useState<TutorMessage | null>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const [activeStep, setActiveStep] = useState(0);
  const [kind, setKind] = useState<Kind>(null);
  /** L'enfant peut répondre pendant que le professeur parle (dès que la question est affichée) : sa réponse coupe la voix. */
  const [canAnswer, setCanAnswer] = useState(false);
  const [options, setOptions] = useState<number[] | undefined>();
  const [awaiting, setAwaiting] = useState(false);
  const [talking, setTalking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState("");
  const [voiceOn, setVoiceOn] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [cheer, setCheer] = useState(0);
  const [hw, setHw] = useState({ a: "", op: "+", b: "" });
  const [hwItems, setHwItems] = useState<{ text: string; operation: string; a: number; b: number }[]>([]);
  useEffect(() => {
    const fr = lang === "fr";
    const refresh = () => setPiper(piperState(teacher));
    const off = fr ? onPiperChange(refresh) : () => {};
    if (fr) refresh();
    const conn = (navigator as unknown as { connection?: { type?: string; saveData?: boolean } }).connection;
    const freeNet = conn?.type === "wifi" || conn?.type === "ethernet" || (!conn?.type && window.matchMedia?.("(pointer: fine)").matches);
    // Voix premium gratuite de l'appareil (Edge « Natural », Android « network », Apple « Premium ») : prioritaire, rien à télécharger.
    const synth = window.speechSynthesis;
    const check = () => {
      const voices = synth ? synth.getVoices() : [];
      const p = premiumVoice(voices, lang, teacher);
      setPremiumName(p ? p.name.replace(/^Microsoft\s+/, "").replace(/\s*Online.*$|\s*-\s*(French|Arabic).*$/, "") : null);
      setNoVoice(!fr && voices.length > 0 && !pickBrowserVoice(voices, lang, teacher));
      return !!p;
    };
    const hasPremium = check();
    synth?.addEventListener?.("voiceschanged", check);
    // Les voix de l'appareil arrivent parfois en retard : on attend un peu avant de télécharger Piper.
    if (fr && !hasPremium) void Promise.all([piperCached(teacher), new Promise((r) => setTimeout(r, 1800))]).then(([cached]) => { if ((cached || (freeNet && !conn?.saveData)) && !check()) preparePiper(teacher); });
    return () => { off(); synth?.removeEventListener?.("voiceschanged", check); };
  }, [teacher, lang]);
  const [view, setView] = useState<"home" | "choose" | "homework" | "levels" | "grade">(askGrade ? "grade" : initialMode === "homework" ? "homework" : "home");
  const [faceMode, setFaceMode] = useState<"photo" | "animated">("photo");
  const [bilan, setBilan] = useState<Bilan | null>(null);
  const [exCount, setExCount] = useState(0);
  // Voix naturelle (Piper, français) : téléchargée une fois. Automatique si déjà en cache, en Wi-Fi ou sur
  // ordinateur ; sinon l'enfant/parent choisit (pour ne pas consommer les données mobiles sans accord).
  const [piper, setPiper] = useState<PiperState>({ status: "idle", progress: 0 });
  const [premiumName, setPremiumName] = useState<string | null>(null);
  // Arabe / darija : l'appareil a-t-il une voix du bon genre pour ce professeur ? (sinon : explication)
  const [noVoice, setNoVoice] = useState(false);
  const lastExId = useRef<string | null>(null);
  const avatarRef = useRef<TalkingAvatarHandle>(null);
  const voice = useRef<TeacherVoice | null>(null);
  const gen = useRef(0);
  const recRef = useRef<SR | null>(null);
  const t = UI[lang];
  const rtl = lang !== "fr";

  useEffect(() => { voice.current = new TeacherVoice(childId, () => avatarRef.current); void voice.current.init(); }, [childId]);
  useEffect(() => {
    try {
      const v = localStorage.getItem("ostad.teacher"); if (v === "amine" || v === "salma") setTeacher(v); else setView((cur) => (cur === "home" ? "choose" : cur));
      const f = localStorage.getItem("ostad.face"); if (f === "animated") setFaceMode("animated");
    } catch {}
  }, []);
  useEffect(() => { (window as unknown as { __ostadAvatar?: unknown }).__ostadAvatar = avatarRef.current; });

  // Sur téléphone, un message d'erreur hors de l'écran donne l'impression que rien ne se passe.
  useEffect(() => { if (error) document.querySelector("[role=alert]")?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [error]);
  // Quand c'est au tour de l'enfant, la zone de réponse est amenée à l'écran.
  // Pendant une démonstration guidée (question + tableau), c'est le tableau qui doit rester visible.
  useEffect(() => {
    if (!awaiting) return;
    const guided = !!subtitle?.scene && (subtitle.kind === "hint" || /Lis le (résultat|tableau)|اقرأ/.test(subtitle.text));
    document.querySelector(guided ? ".board" : ".answer-zone")?.scrollIntoView({ block: guided ? "start" : "nearest", behavior: "smooth" });
  }, [awaiting]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Interrompt le professeur : la voix s'arrête, le reste s'affiche immédiatement. */
  const interrupt = useCallback(() => { gen.current++; voice.current?.stop(); setTalking(false); }, []);

  /** Joue les messages du professeur un par un, au rythme de la voix, puis attend l'enfant. */
  const play = useCallback(async (msgs: TutorMessage[], nextKind: Kind) => {
    const my = ++gen.current;
    setAwaiting(false);
    const tutor = msgs.filter((m) => m.role === "tutor");
    // Pas de nouvelle question dans ces messages (indice, relance…) : la question en cours reste ouverte tout du long.
    const hasQuestion = tutor.some((m) => m.kind === "exercise");
    if (nextKind !== null && !hasQuestion) { setKind(nextKind); setCanAnswer(true); } else setCanAnswer(false);
    const child = msgs.filter((m) => m.role === "child");
    if (child.length) setHistory((h) => [...h, ...child]);
    if (tutor.some((m) => m.kind === "praise")) setCheer((c) => c + 1);
    if (voiceOn && !(window as unknown as { __ostadFast?: boolean }).__ostadFast) tutor.forEach((m, i) => { if (i > 0 && !m.silent) voice.current?.prefetch(m.text, teacher, lang); }); // la 1re phrase est lue en continu
    for (let i = 0; i < tutor.length; i++) {
      const m = tutor[i];
      if (gen.current !== my) {
        const rest = tutor.slice(i);
        setHistory((h) => [...h, ...rest]);
        const sc = [...rest].reverse().find((x) => x.scene); if (sc?.scene) setScene(sc.scene);
        const ex = [...rest].reverse().find((x) => x.kind === "exercise"); if (ex) setSubtitle(ex);
        break;
      }
      setSubtitle(m);
      if (m.kind === "exercise" && nextKind !== null) { setKind(nextKind); setCanAnswer(true); } // la question est affichée : on peut déjà répondre
      if (m.scene) setScene(m.scene);
      if (m.steps?.length) { setSteps(m.steps); setActiveStep(0); } else if (m.kind === "exercise") setSteps([]);
      setHistory((h) => [...h, m]);
      const fast = typeof window !== "undefined" && (window as unknown as { __ostadFast?: boolean }).__ostadFast;
      if (voiceOn && !fast && !m.silent) {
        setTalking(true);
        await voice.current?.speak(m.text, lang, teacher);
        for (let j = 0; m.steps && j < m.steps.length && gen.current === my; j++) { setActiveStep(j); await voice.current?.speak(m.steps[j], lang, teacher); }
        setTalking(false);
      } else {
        if (m.steps?.length) setActiveStep(m.steps.length - 1);
        await new Promise((r) => setTimeout(r, fast ? 20 : m.silent ? 300 : Math.min(2600, 700 + m.text.length * 25)));
      }
      if (gen.current === my && !fast) await new Promise((r) => setTimeout(r, 250));
    }
    setKind(nextKind);
    setCanAnswer(nextKind !== null);
    setAwaiting(nextKind !== null);
  }, [voiceOn, lang, teacher]);

  const modeRef = useRef<Mode>(initialMode);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  const call = useCallback(async (act: Record<string, unknown>, fresh = false) => {
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ childId, sessionId: fresh ? undefined : sessionId, mode: modeRef.current === "homework" ? "lesson" : modeRef.current, lang, action: act }) });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Erreur"); return; }
      setSessionId(data.sessionId);
      if (data.progress) setProgress(data.progress);
      setOptions(data.options ?? undefined);
      setPhase(data.phase === "ended" ? "ended" : "running");
      // « Exercice n » n'avance qu'avec un nouvel exercice (pas pendant une correction ni une reprise).
      if (data.exerciseId && data.exerciseId !== lastExId.current) { lastExId.current = data.exerciseId; setExCount((c) => c + 1); }
      if (data.phase === "ended") void loadBilan();
      setBusy(false);
      await play(data.messages, data.phase === "ended" ? null : data.exerciseKind);
    } catch { setError("Connexion perdue. Réessaie."); }
    finally { setBusy(false); }
  }, [childId, sessionId, lang, play]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Bilan réel de la séance (dernière séance enregistrée + niveau de chaque notion travaillée). */
  async function loadBilan() {
    try {
      const r = await (await fetch(`/api/parent/report?childId=${childId}`)).json();
      const sum = r.sessions?.[0]?.summary ?? {};
      const practiced: string[] = sum.practiced ?? [];
      const items = (r.bySkill ?? []).filter((k: { id: string }) => practiced.includes(k.id)).map((k: { id: string; title: { fr: string; ar?: string }; level: string }) => ({ id: k.id, title: lang === "fr" ? k.title.fr : k.title.ar ?? k.title.fr, level: k.level }));
      setBilan({ total: Number(sum.total ?? 0), correct: Number(sum.correct ?? 0), items });
    } catch { setBilan(null); }
  }

  const start = (skillId?: string) => {
    voice.current?.unlock();
    voice.current?.beginSession();
    setHistory([]); setScene(null); setSteps([]); setSubtitle(null); setProgress(null); setKind(null); setCanAnswer(false); setBilan(null); setExCount(0); lastExId.current = null;
    void call(skillId ? { type: "start", skillId } : { type: "start" }, true);
  };
  const answer = (v: string) => { voice.current?.unlock(); interrupt(); setAwaiting(false); setCanAnswer(false); void call({ type: "message", text: v }); };
  const action = (type: "hint" | "explain_again" | "end") => { voice.current?.unlock(); interrupt(); void call({ type }); };
  const ask = () => {
    const q = question.trim(); if (!q) return;
    setQuestion(""); setAsking(false); interrupt();
    void call({ type: "message", text: /[?؟]$/.test(q) ? q : `${q} ?` });
  };

  const toggleMic = () => {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) { setError("La reconnaissance vocale n'est pas disponible sur ce navigateur."); return; }
    if (listening) { recRef.current?.stop(); return; }
    interrupt();
    const rec = new Ctor();
    rec.lang = VOICE_LANG[lang]; rec.interimResults = false;
    // Phrase dite telle quelle : le serveur reconnaît une réponse (même en lettres) ou dialogue avec l'enfant.
    rec.onresult = (e) => { const txt = e.results[0][0].transcript; setAwaiting(false); void call({ type: "message", text: txt, voice: true }); };
    rec.onend = () => setListening(false); rec.onerror = () => setListening(false);
    recRef.current = rec; setListening(true); rec.start();
  };

  const startHomework = async (item: { text: string; operation: string; a: number; b: number }) => {
    voice.current?.unlock();
    setBusy(true); setError(null);
    const res = await fetch("/api/homework", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ childId, lang, ...item }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error); return; }
    setHistory([]); setSessionId(data.sessionId); setPhase("running");
    await play(data.messages, data.exerciseKind);
  };
  const uploadPhoto = async (f: File) => {
    setBusy(true); setError(null);
    const fd = new FormData(); fd.set("childId", childId); fd.set("photo", f);
    const res = await fetch("/api/homework", { method: "POST", body: fd });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error); return; }
    if (!data.readable || !data.items.length) { setError("Je n'arrive pas à lire la photo. Reprends-la bien à plat, avec de la lumière, ou écris l'exercice."); return; }
    setHwItems(data.items);
  };

  const avatarState = talking ? "speaking" : busy ? "thinking" : (awaiting || listening || asking) ? "listening" : "idle";
  const pick = (k: TeacherId) => { interrupt(); setTeacher(k); try { localStorage.setItem("ostad.teacher", k); } catch {} };
  const toggleFace = () => { const n = faceMode === "photo" ? "animated" : "photo"; setFaceMode(n); try { localStorage.setItem("ostad.face", n); } catch {} };
  const launch = (m: Mode, skillId?: string) => { setMode(m); if (m === "homework") { setView("homework"); return; } modeRef.current = m; start(skillId); };
  const [levelTab, setLevelTab] = useState(Math.min(Math.max(home.grade, 1), 6));
  const L = (fr: string, ar: string, da?: string) => (lang === "fr" ? fr : lang === "darija" ? da ?? ar : ar);
  const tname = (k: TeacherId) => (lang === "fr" ? TEACHERS[k].label : TEACHERS[k].ar);
  const status = !phase || phase !== "running" ? "" : talking ? L("Je t'explique…", "أشرح لك…", "كنشرح ليك…") : busy ? L("Je réfléchis…", "أفكر…", "كنفكر…") : listening ? L("Je t'écoute…", "أسمعك…", "كنسمع ليك…") : awaiting ? L("Je te laisse réfléchir…", "خذ وقتك للتفكير…", "خود وقتك تفكر…") : "";

  const faceEl = faceMode === "photo"
    ? <Portrait3D ref={avatarRef} name={teacher} label={tname(teacher)} state={avatarState} />
    : <div className="svg-face"><TalkingAvatar ref={avatarRef} name={teacher} label={tname(teacher)} size={280} state={avatarState} /></div>;
  const gradeTxt = lang === "fr" ? `${home.grade === 1 ? "1re" : `${home.grade}e`} année` : `السنة ${home.grade}`;
  const pct = home.total ? Math.round((100 * home.mastered) / home.total) : 0;
  const dirProps = { dir: rtl ? "rtl" : "ltr", lang: lang === "fr" ? "fr" : "ar" } as const;

  /* ---------- Essai : « En quelle année es-tu ? » avant le 1er exercice ---------- */
  if (phase === "idle" && view === "grade") {
    return (
      <div {...dirProps} className="grade-ask">
        <h1>{L("En quelle année es-tu ?", "في أي سنة أنت؟", "فشمن عام نتا؟")}</h1>
        <p className="page-sub">{L("Ton professeur prépare une séance adaptée à ta classe.", "يحضر أستاذك حصة تناسب قسمك.", "الأستاذ كيوجد ليك حصة على قد القسم ديالك.")}</p>
        <form className="grade-grid" method="post" action="/api/demo/grade">
          <input type="hidden" name="childId" value={childId} />
          {[1, 2, 3, 4, 5, 6].map((g) => (
            <button key={g} type="submit" name="grade" value={g} className="grade-btn" aria-label={lang === "fr" ? `${g === 1 ? "1re" : `${g}e`} année` : `السنة ${g}`}>
              <span className="grade-num">{g}</span>
              <span>{lang === "fr" ? `${g === 1 ? "1re" : `${g}e`} année` : `السنة ${g}`}</span>
              <small>{g}AP</small>
            </button>
          ))}
        </form>
      </div>
    );
  }

  /* ---------- Choix du professeur ---------- */
  if (phase === "idle" && view === "choose") {
    return (
      <div {...dirProps}>
        <h1>{L("Choisis ton professeur", "اختر أستاذك", "ختار الأستاذ ديالك")}</h1>
        <p className="page-sub">{L("Deux styles, un même objectif : comprendre et progresser.", "أسلوبان وهدف واحد: الفهم والتقدم.", "جوج طرق وهدف واحد: نفهمو ونتقدمو.")}</p>
        <div className="choose-grid" role="radiogroup" aria-label={t.choose}>
          {(Object.keys(TEACHERS) as TeacherId[]).map((k) => (
            <div key={k} className={`card choose-card ${teacher === k ? "on" : ""}`}>
              <div><h3>{tname(k)} <span className="tag tag-ai">{L("IA", "ذكاء اصطناعي")}</span></h3><p className="muted" style={{ margin: 0 }}>{k === "salma" ? L("Douce et encourageante", "لطيفة ومشجعة") : L("Dynamique et patient", "نشيط وصبور")}</p></div>
              <Portrait3D name={k} label={tname(k)} state={teacher === k ? "listening" : "idle"} />
              <button role="radio" aria-checked={teacher === k} aria-label={tname(k)} className="btn btn-gold btn-block" onClick={() => { pick(k); setView("home"); }}>{L("Choisir ce professeur", "اختر هذا الأستاذ", "ختار هاد الأستاذ")}</button>
            </div>
          ))}
        </div>
        <p className="foot-note">{L("Le choix du professeur conserve le même parcours pédagogique.", "اختيار الأستاذ لا يغير المسار التعليمي.")}</p>
      </div>
    );
  }

  /* ---------- Leçons par niveau (programme marocain, 1AP → 6AP) ---------- */
  if (phase === "idle" && view === "levels") {
    const list = (home.skills ?? []).filter((k) => k.grade === levelTab);
    const chapters = [...new Set(list.map((k) => k.chapter))];
    const badge = (lv: string) => lv === "mastered" ? ["lv-ok", L("Acquis ✓", "متقن ✓", "متقن ✓")] : lv === "fragile" ? ["lv-mid", L("En cours", "قيد التعلم", "كنتعلمو")] : lv === "gap" ? ["lv-low", L("À revoir", "للمراجعة", "خاصو مراجعة")] : ["lv-new", L("À découvrir", "جديد", "جديد")];
    const gname = (g: number) => lang === "fr" ? `${g === 1 ? "1re" : `${g}e`} année (${g}AP)` : `السنة ${g} (${g}AP)`;
    return (
      <div {...dirProps}>
        <h1>{L("Leçons par niveau", "الدروس حسب المستوى", "الدروس على حساب المستوى")}</h1>
        <p className="page-sub">{L("Mathématiques — programme du primaire marocain. Choisis une leçon : ton professeur l'explique, puis vous vous entraînez ensemble.", "الرياضيات — برنامج التعليم الابتدائي المغربي. اختر درسا: يشرحه أستاذك ثم تتمرنان معا.", "الرياضيات — البرنامج ديال الابتدائي فالمغرب. ختار درس: الأستاذ كيشرحو وتتمرنو مع بعض.")}</p>
        <div className="level-tabs" role="tablist" aria-label={L("Année", "السنة")}>
          {[1, 2, 3, 4, 5, 6].map((g) => (
            <button key={g} role="tab" aria-selected={levelTab === g} className={`level-tab ${levelTab === g ? "on" : ""}`} onClick={() => setLevelTab(g)}>
              {g}AP{g === home.grade && <span className="level-me">{L("ton année", "سنتك", "عامك")}</span>}
            </button>
          ))}
        </div>
        <h2 className="level-title">{gname(levelTab)}</h2>
        {list.length === 0 ? (
          <div className="card"><p className="muted" style={{ margin: 0 }}>{L("Les leçons de cette année arrivent bientôt. En attendant, tu peux réviser les années précédentes.", "دروس هذه السنة قادمة قريبا. في انتظار ذلك يمكنك مراجعة السنوات السابقة.", "الدروس ديال هاد العام جايين قريب. دابا تقدر تراجع العوام اللي قبل.")}</p></div>
        ) : chapters.map((ch) => (
          <section key={ch} className="level-chapter">
            <h3>{lang === "fr" ? ch : ({ Nombres: "الأعداد", "Opérations": "العمليات", Multiplication: "الضرب", Division: "القسمة", Fractions: "الكسور", Mesures: "القياس", "Géométrie": "الهندسة", "Proportionnalité": "التناسبية", "Nombres décimaux": "الأعداد العشرية" } as Record<string, string>)[ch] ?? ch}</h3>
            <div className="level-list">
              {list.filter((k) => k.chapter === ch).map((k) => { const [cls, txt] = badge(k.level); return (
                <div key={k.id} className="card level-item" data-testid="level-lesson">
                  <div><strong>{lang === "fr" ? k.title.fr : k.title.ar}</strong><span className={`lv ${cls}`}>{txt}</span></div>
                  <button className="btn btn-gold" disabled={busy} onClick={() => launch("lesson", k.id)}>{L("Apprendre", "تعلم", "تعلم")} <span className="go" aria-hidden>▶</span></button>
                </div>
              ); })}
            </div>
          </section>
        ))}
        <button className="btn btn-ghost" onClick={() => setView("home")} style={{ marginTop: 12 }}>← {L("Retour", "رجوع", "رجع")}</button>
        {error && <div className="err" role="alert">{trError(error, lang)}</div>}
      </div>
    );
  }

  /* ---------- Aide aux devoirs ---------- */
  if (phase === "idle" && view === "homework") {
    return (
      <div {...dirProps}>
        <h1>{t.homework}</h1>
        <p className="page-sub">{t.homeworkD}</p>
        <div className="card hw-card">
          <label className="btn btn-teal" style={{ cursor: "pointer", justifySelf: "start" }}>
            {t.photo}
            <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} />
          </label>
          {hwItems.map((it, i) => <button key={i} className="btn" onClick={() => startHomework(it)} dir="ltr">{it.text} ▶</button>)}
          <p className="muted" style={{ margin: 0 }}>{L("Ou écris le calcul :", "أو اكتب العملية:", "ولا كتب العملية:")}</p>
          <div className="hw-manual" dir="ltr">
            <input aria-label={L("Premier nombre", "العدد الأول")} inputMode="numeric" value={hw.a} onChange={(e) => setHw({ ...hw, a: e.target.value.replace(/\D/g, "") })} />
            <select aria-label={L("Opération", "العملية")} value={hw.op} onChange={(e) => setHw({ ...hw, op: e.target.value })} className="btn"><option value="+">+</option><option value="-">−</option><option value="x">×</option><option value="/">÷</option></select>
            <input aria-label={L("Second nombre", "العدد الثاني")} inputMode="numeric" value={hw.b} onChange={(e) => setHw({ ...hw, b: e.target.value.replace(/\D/g, "") })} />
            <button className="btn btn-gold" disabled={!hw.a || !hw.b || busy} onClick={() => startHomework({ text: `${hw.a} ${hw.op} ${hw.b}`, operation: hw.op, a: Number(hw.a), b: Number(hw.b) })}>{t.manual} <span className="go" aria-hidden>▶</span></button>
          </div>
        </div>
        <button className="btn btn-ghost" onClick={() => setView("home")} style={{ marginTop: 12 }}>← {L("Retour", "رجوع", "رجع")}</button>
        {error && <div className="err" role="alert">{trError(error, lang)}</div>}
      </div>
    );
  }

  /* ---------- Espace enfant ---------- */
  if (phase === "idle") {
    return (
      <div {...dirProps}>
        <div className="child-top">
          <div>
            <h1>{lang === "fr" ? `Bonjour, ${childName} !` : `${lang === "darija" ? "السلام" : "مرحبا"}، ${childName}!`}</h1>
            <p className="page-sub">{gradeTxt} · {L("Ton parcours, à ton rythme", "مسارك بإيقاعك", "المسار ديالك على حساب الوقت ديالك")}</p>
          </div>
          <button className="btn btn-small" onClick={() => setView("choose")}>{L("Changer de professeur", "تغيير الأستاذ", "بدل الأستاذ")}</button>
        </div>
        <div className="home-grid">
          <div className="card ready-card">
            <div>
              <h2>{L("Prêt à apprendre ?", "مستعد للتعلم؟", "واجد تتعلم؟")}</h2>
              <p className="muted">{home.lastSkill ? L(`Reprends ta dernière séance : ${home.lastSkill}`, `تابع حصتك الأخيرة: ${home.lastSkill}`, `كمل الحصة اللخرة: ${home.lastSkill}`) : L("Quelques questions pour savoir par où commencer : ce n'est pas une note.", "بعض الأسئلة لنعرف من أين نبدأ: ليس امتحانا.", "شي أسئلة باش نعرفو منين نبداو: ماشي نقطة.")}</p>
              <button className="btn btn-gold btn-xl" onClick={() => launch(home.lastSkill ? "lesson" : "placement")} disabled={busy}>{home.lastSkill ? L("Continuer mon cours", "تابع درسي", "كمل الدرس ديالي") : L("Découvrir mon niveau en maths", "اكتشف مستواي في الرياضيات", "نكتاشف المستوى ديالي فالرياضيات")} <span className="go" aria-hidden>▶</span></button>
              {!home.lastSkill && <p className="muted idk-note" style={{ marginTop: 8, fontSize: 14 }}>{L("Tu peux dire « je ne sais pas ».", "يمكنك أن تقول « لا أعرف ».", "تقدر تقول « ما عرفتش ».")}</p>}
              {busy && <p className="muted" role="status" style={{ marginTop: 10 }}>{L("Ton professeur arrive…", "أستاذك قادم…", "الأستاذ جاي…")}</p>}
              {error && <div className="err" role="alert" data-testid="home-error" style={{ marginTop: 12 }}>{trError(error, lang)}</div>}
              {lang !== "fr" && !premiumName && noVoice && (
                <p className="voice-status" data-testid="voice-status" data-state="no-voice">
                  🎙️ {teacher === "amine"
                    ? L("", "لا يتوفر على هذا الجهاز صوت عربي لرجل، لذلك قد يبدو صوت الأستاذ أمين غير مناسب. للحصول على صوت رجالي طبيعي: افتح المنصة في متصفح Microsoft Edge (صوت « جمال » المغربي)، أو اختر الأستاذة سلمى.", "ما كاينش فهاد الجهاز صوت عربي ديال الراجل، داكشي علاش صوت الأستاذ أمين يقدر يبان ماشي مناسب. باش يكون عندك صوت راجل طبيعي: حل المنصة ف Microsoft Edge (صوت « جمال » المغربي)، ولا ختار الأستاذة سلمى.")
                    : L("", "لا يتوفر على هذا الجهاز صوت عربي لامرأة. للحصول على صوت طبيعي: افتح المنصة في متصفح Microsoft Edge (صوت « منى » المغربي).", "ما كاينش فهاد الجهاز صوت عربي ديال المرا. باش يكون صوت طبيعي: حل المنصة ف Microsoft Edge (صوت « منى » المغربي).")}
                </p>
              )}
              {lang !== "fr" && premiumName && (
                <p className="voice-status" data-testid="voice-status" data-state="premium">🎙️ {L("", `صوت طبيعي من الجهاز: ${premiumName} ✓`, `صوت طبيعي من الجهاز: ${premiumName} ✓`)}</p>
              )}
              {lang === "fr" && premiumName && (
                <p className="voice-status" data-testid="voice-status" data-state="premium">🎙️ {L(`Voix naturelle de l'appareil : ${premiumName} ✓`, `صوت طبيعي من الجهاز: ${premiumName} ✓`)}</p>
              )}
              {lang === "fr" && !premiumName && piper.status !== "unsupported" && (
                <p className="voice-status" data-testid="voice-status" data-state={piper.status}>
                  {piper.status === "ready" ? <>🎙️ {L(`Voix naturelle de ${tname(teacher)} prête ✓`, `الصوت الطبيعي ${teacher === "salma" ? "للأستاذة سلمى" : "للأستاذ أمين"} جاهز ✓`)}</>
                    : piper.status === "loading" ? <>🎙️ {L(`Préparation de la voix naturelle… ${Math.round(piper.progress * 100)} %`, `تحضير الصوت الطبيعي… ${Math.round(piper.progress * 100)} %`)}<span className="voice-bar"><span style={{ width: `${Math.round(piper.progress * 100)}%` }} /></span></>
                    : <button type="button" className="btn btn-small btn-outline-dark" onClick={() => preparePiper(teacher)}>🎙️ {L(`Activer la voix naturelle (${PIPER_SIZE_MB[teacher]} Mo, une seule fois)`, `تفعيل الصوت الطبيعي (${PIPER_SIZE_MB[teacher]} ميغا، مرة واحدة)`)}</button>}
                </p>
              )}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/img/${teacher}.webp`} alt={tname(teacher)} width={160} height={190} />
          </div>
          <div className="card progress-card">
            <h3>{L("Mes progrès", "تقدمي", "التقدم ديالي")}</h3>
            <p className="muted" style={{ margin: 0 }}>{L("Mathématiques", "الرياضيات")}</p>
            <div className="stat" data-testid="child-mastery">{pct} %</div>
            <div className="bar"><span style={{ width: `${pct}%` }} /></div>
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>{L(`${home.mastered} notion(s) acquise(s) sur ${home.total}`, `${home.mastered} من ${home.total} دروس متقنة`)}</p>
          </div>
        </div>
        <div className="mode-grid">
          {([["lesson", "📚", t.lesson, t.lessonD], ["homework", "📝", t.homework, t.homeworkD], ["placement", "🧭", t.placement, t.placementD]] as [Mode, string, string, string][]).map(([m, ic, h, d]) => (
            <div key={m} className="card mode-card2">
              <span className="mode-emoji" aria-hidden>{ic}</span>
              <h3>{h}</h3>
              <p className="muted">{d}</p>
              <button className="btn btn-teal" onClick={() => launch(m)} disabled={busy} aria-label={h}>{L("Commencer", "ابدأ", "بدا")}</button>
            </div>
          ))}
          <div className="card mode-card2">
            <span className="mode-emoji" aria-hidden>📖</span>
            <h3>{L("Leçons par niveau", "الدروس حسب المستوى", "الدروس على حساب المستوى")}</h3>
            <p className="muted">{L("Choisis toi-même ta leçon, de la 1re à la 6e année", "اختر درسك بنفسك، من السنة الأولى إلى السادسة", "ختار الدرس ديالك بوحدك، من اللولى حتى السادسة")}</p>
            <button className="btn btn-teal" onClick={() => setView("levels")} disabled={busy} aria-label={L("Leçons par niveau", "الدروس حسب المستوى")}>{L("Voir les leçons", "عرض الدروس", "شوف الدروس")}</button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Bilan de fin de séance ---------- */
  if (phase === "ended") {
    const ST: Record<string, string> = { mastered: L("Acquis", "مكتسب"), fragile: L("En cours", "قيد التعلم"), gap: L("À revoir", "للمراجعة"), unknown: L("À découvrir", "للاكتشاف") };
    const total = bilan?.total ?? 0, ok = bilan?.correct ?? 0;
    return (
      <div {...dirProps}>
        <h1>{L("Bravo, séance terminée !", "أحسنت، انتهت الحصة!", "برافو، سالات الحصة!")}</h1>
        <p className="page-sub">{L("Tu as fait des progrès. Voici ce que tu as appris.", "لقد تقدمت. إليك ما تعلمته.", "تقدمتي. هادشي اللي تعلمتي.")}</p>
        <div className="grid-2">
          <div className="card">
            <h3>{L("Ton bilan", "حصيلتك")}</h3>
            <p className="muted">{bilan?.items.map((i) => i.title).join(", ") || "—"}</p>
            <div className="stat" style={{ fontSize: 54 }} data-testid="summary">{ok} / {total}</div>
            <p className="muted">{mode === "placement" ? L("Questions répondues juste", "أجوبة صحيحة") : L("Exercices réussis", "تمارين ناجحة")}</p>
            <div className="bar" style={{ margin: "10px 0 18px" }}><span style={{ width: `${total ? (100 * ok) / total : 0}%` }} /></div>
            <button className="btn btn-gold" onClick={() => { setPhase("idle"); setView("home"); setScene(null); setSteps([]); window.location.reload(); }}>{L("Retour à mon espace", "العودة إلى فضائي", "رجع للفضاء ديالي")}</button>
          </div>
          <div className="card">
            <h3>{L("La prochaine étape", "الخطوة التالية")}</h3>
            <p className="card-sub">{mode === "placement" ? L("Ton parcours personnalisé est prêt.", "مسارك الشخصي جاهز.") : L("On continue à consolider tes acquis.", "نواصل تثبيت مكتسباتك.")}</p>
            {bilan?.items.length ? bilan.items.map((i) => <div key={i.id} className="row-item"><span>{i.title}</span><span className={`st st-${i.level}`}>{ST[i.level] ?? i.level}</span></div>) : <div className="empty">{history.filter((m) => m.kind === "summary").at(-1)?.text ?? "—"}</div>}
            <details className="history" style={{ marginTop: 14 }}>
              <summary>{L("Revoir les exercices", "مراجعة التمارين")} ({history.filter((m) => m.kind === "exercise").length})</summary>
              <div className="history-log">{history.map((m, i) => <div key={i} className={`bubble ${m.role} ${m.kind ?? ""}`} dir="auto"><MathText text={m.text} />{m.steps?.length ? <ol>{m.steps.map((x, j) => <li key={j}><MathText text={x} /></li>)}</ol> : null}</div>)}</div>
            </details>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Salle de classe ---------- */
  const title = progress ? (lang === "fr" ? progress.title.fr : progress.title.ar ?? progress.title.fr) : mode === "placement" ? L("Découvrir mon niveau en maths", "اكتشف مستواي في الرياضيات", "نكتاشف المستوى ديالي فالرياضيات") : L("Cours particulier", "درس خصوصي");
  const currentEx = [...history].reverse().find((m) => m.kind === "exercise");
  return (
    <div {...dirProps}>
      <div className="lesson-head">
        <div>
          <h1>{title}</h1>
          <p className="crumbs">{L("Mathématiques", "الرياضيات")} / {gradeTxt} / {L(`Exercice ${Math.max(1, exCount)}`, `التمرين ${Math.max(1, exCount)}`)}</p>
        </div>
        <div className="lesson-tools">
          <select aria-label={L("Langue", "اللغة")} value={lang} onChange={(e) => { interrupt(); setLang(e.target.value as Lang); }} className="btn btn-small">
            <option value="fr">FR</option><option value="ar">العربية</option><option value="darija">الدارجة</option>
          </select>
          <button className="btn btn-small" aria-pressed={voiceOn} aria-label={L("Voix", "الصوت")} onClick={() => { voice.current?.unlock(); interrupt(); setVoiceOn(!voiceOn); }}>{voiceOn ? "🔊" : "🔇"}</button>
          <button className="btn btn-small" onClick={() => action("end")} disabled={busy}>{t.end}</button>
        </div>
      </div>
      <div className="lesson">
        <aside className="lesson-teacher">
          <div className="card teacher-card">
            <h3>{tname(teacher)} <span className="tag tag-ai">{L("IA", "ذكاء اصطناعي")}</span></h3>
            <div className="teacher-status" aria-live="polite">{status}</div>
            <div className="teacher-frame">{faceEl}</div>
            {progress && mode !== "placement" && (
              <div className="mastery">
                <div className="mastery-head"><span>{t.mastery}</span><span>{progress.mastery}%</span></div>
                <div className="bar"><span style={{ width: `${progress.mastery}%` }} /></div>
              </div>
            )}
            <button className="btn btn-small btn-ghost face-toggle" onClick={toggleFace}>{faceMode === "photo" ? L("👄 Visage animé (lèvres)", "👄 وجه متحرك") : L("🖼️ Portrait 3D", "🖼️ صورة ثلاثية الأبعاد")}</button>
          </div>
          <div className={`subtitle ${subtitle?.kind ?? ""}`} aria-live="polite" dir="auto" data-testid="subtitle">
            {subtitle ? <MathText text={subtitle.text} /> : "…"}
            {talking && <button className="skip" onClick={interrupt} data-testid="skip">{t.skip}</button>}
          </div>
        </aside>

        <section className="lesson-main">
          <div className="card board-card">
            <h3>{L("Tableau interactif", "السبورة التفاعلية", "السبورة")}</h3>
            <div className="board-wrap">
              <Whiteboard scene={scene} steps={steps} activeStep={activeStep} lang={lang} />
              {cheer > 0 && <div key={cheer} className="cheer" aria-hidden>✨ {t.bravo} ✨</div>}
            </div>
            {/* Démonstration guidée : la petite question en cours s'affiche sous le tableau. */}
            {subtitle?.scene && (subtitle.kind === "hint" || /Lis le (résultat|tableau)|اقرأ/.test(subtitle.text))
              ? <p className="board-question guide-q" dir="auto" data-testid="guide-question">👉 <MathText text={subtitle.text} /></p>
              : currentEx && <p className="board-question" dir="auto"><MathText text={currentEx.text} /></p>}
          </div>

          <div className={`answer-zone ${awaiting ? "your-turn" : ""}`}>
            <div className="answer-head">
              <div className="answer-title">
                <strong>{L("À toi de jouer !", "دورك!", "دابا نتا!")}</strong>
                <span>{L("Réponds à voix haute ou écris ta réponse.", "أجب بصوت عال أو اكتب جوابك.", "جاوب بالصوت ولا كتب الجواب.")}</span>
              </div>
              <span className={`turn-badge ${awaiting ? "on" : ""}`} data-testid="turn">{listening ? t.listening : awaiting ? t.yourTurn : busy ? "…" : "🎧"}</span>
            </div>
            <div className="actions-row">
              <button className={`act ${listening ? "mic-on" : ""}`} onClick={toggleMic} aria-pressed={listening}>🎤 {L("Microphone", "الميكروفون")}</button>
              {mode !== "placement" && <button className="act" disabled={busy} onClick={() => action("hint")}>💡 {t.hint}</button>}
              {mode !== "placement" && <button className="act" disabled={busy} onClick={() => action("explain_again")}>🔄 {t.again}</button>}
              <button className="act alt" disabled={busy} onClick={() => answer(lang === "fr" ? "je ne sais pas" : lang === "ar" ? "لا أعرف" : "ما عرفتش")}>🤔 {t.idk}</button>
              {mode !== "placement" && <button className="act alt" onClick={() => { interrupt(); setAsking(!asking); }}>❓ {t.ask}</button>}
            </div>
            {asking ? (
              <form className="ask" onSubmit={(e) => { e.preventDefault(); ask(); }}>
                <input autoFocus value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={t.askPh} aria-label={t.ask} />
                <button className="btn btn-teal" aria-label={L("Envoyer", "إرسال")}>➤</button>
              </form>
            ) : (
              <AnswerPad kind={kind} options={options} disabled={busy || !(awaiting || canAnswer)} onSubmit={answer} t={t} />
            )}
            {error && <div className="err" role="alert">{trError(error, lang)}</div>}
          </div>

          <details className="history">
            <summary>🗒️ {t.log} ({history.length})</summary>
            <div className="history-log">
              {history.map((m, i) => (
                <div key={i} className={`bubble ${m.role} ${m.kind ?? ""}`} dir="auto">
                  <MathText text={m.text} />
                  {m.steps?.length ? <ol>{m.steps.map((x, j) => <li key={j}><MathText text={x} /></li>)}</ol> : null}
                </div>
              ))}
            </div>
          </details>
        </section>
      </div>
    </div>
  );
}
