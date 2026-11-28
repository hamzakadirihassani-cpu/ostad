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
import { Whiteboard } from "./Whiteboard";
import { TeacherVoice } from "@/lib/voice/teacherVoice";

type Lang = "fr" | "ar" | "darija";
type Mode = "lesson" | "placement" | "homework";
type Kind = "integer" | "qr" | "fraction" | "choice" | "pick" | null;
interface Progress { skillId: string; title: { fr: string; ar?: string }; mastery: number; done: number }

const TEACHERS: Record<TeacherId, { label: string }> = { salma: { label: "Prof. Salma" }, amine: { label: "Prof. Amine" } };
const VOICE_LANG: Record<Lang, string> = { fr: "fr-FR", ar: "ar-MA", darija: "ar-MA" };
const UI = {
  fr: { yourTurn: "À toi !", hint: "Un indice", again: "Explique autrement", ask: "Poser une question", askPh: "Ta question…", idk: "Je ne sais pas", end: "Terminer", start: "Commencer la séance", ok: "Valider", rem: "reste", mic: "Parler", listening: "Je t'écoute…", lesson: "Cours particulier", lessonD: "On apprend et on s'entraîne ensemble", placement: "Faisons connaissance", placementD: "Quelques questions pour savoir par où commencer", homework: "Aide aux devoirs", homeworkD: "On fait ton exercice ensemble, pas à ta place", choose: "Choisis ton professeur", newS: "Nouvelle séance", photo: "📷 Prendre en photo", manual: "Écrire l'exercice", skip: "Passer ⏭", mastery: "Maîtrise", bravo: "Bravo !", log: "Fil de la séance" },
  ar: { yourTurn: "دورك!", hint: "تلميح", again: "اشرح بطريقة أخرى", ask: "اطرح سؤالا", askPh: "سؤالك…", idk: "لا أعرف", end: "إنهاء", start: "ابدأ الحصة", ok: "تأكيد", rem: "الباقي", mic: "تكلم", listening: "أنا أسمعك…", lesson: "درس خصوصي", lessonD: "نتعلم ونتدرب معا", placement: "لنتعارف", placementD: "بعض الأسئلة لنعرف من أين نبدأ", homework: "مساعدة في الواجبات", homeworkD: "ننجز تمرينك معا، لا مكانك", choose: "اختر أستاذك", newS: "حصة جديدة", photo: "📷 التقط صورة", manual: "اكتب التمرين", skip: "تخطي ⏭", mastery: "الإتقان", bravo: "أحسنت!", log: "سير الحصة" },
  darija: { yourTurn: "دابا نتا!", hint: "شي تلميح", again: "شرح ليا بطريقة أخرى", ask: "سول شي سؤال", askPh: "السؤال ديالك…", idk: "ما عرفتش", end: "سالينا", start: "يالله نبداو", ok: "صافي", rem: "الباقي", mic: "هضر", listening: "كنسمع ليك…", lesson: "درس خصوصي", lessonD: "نتعلمو ونتدربو مع بعض", placement: "يالله نتعرفو", placementD: "شي أسئلة باش نعرفو منين نبداو", homework: "عاوني فالواجب", homeworkD: "نديرو التمرين مع بعض، ماشي بلاصتك", choose: "ختار الأستاذ ديالك", newS: "حصة جديدة", photo: "📷 صور التمرين", manual: "كتب التمرين", skip: "دوز ⏭", mastery: "الإتقان", bravo: "برافو!", log: "سير الحصة" },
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
      if (/^[0-9]$/.test(e.key)) set((cur + e.key).slice(0, 5));
      else if (e.key === "Backspace") set(cur.slice(0, -1));
      else if (e.key === "Enter") submit();
      else if (e.key === "Tab" && two) { e.preventDefault(); setField(field ? 0 : 1); }
    }}>
      <div className="ans-display">
        {kind === "fraction"
          ? <div className="frac">{box(0, a, "numérateur")}<span className="frac-bar" />{box(1, b, "dénominateur")}</div>
          : kind === "qr" ? <>{box(0, a, "quotient")}<span className="ans-sep">{t.rem}</span>{box(1, b, t.rem)}</> : box(0, a, "réponse")}
      </div>
      <div className="keys">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} className="key" disabled={disabled} onClick={() => set((cur + n).slice(0, 5))}>{n}</button>)}
        <button className="key key-muted" disabled={disabled} onClick={() => set(cur.slice(0, -1))} aria-label="effacer">⌫</button>
        <button className="key" disabled={disabled} onClick={() => set((cur + "0").slice(0, 5))}>0</button>
        <button className="key key-ok" disabled={disabled || !ready} onClick={submit}>{t.ok}</button>
      </div>
    </div>
  );
}

export function Classroom({ childId, childName, initialLang, initialMode }: { childId: string; childName: string; initialLang: Lang; initialMode: Mode }) {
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
  const avatarRef = useRef<TalkingAvatarHandle>(null);
  const voice = useRef<TeacherVoice | null>(null);
  const gen = useRef(0);
  const recRef = useRef<SR | null>(null);
  const t = UI[lang];
  const rtl = lang !== "fr";

  useEffect(() => { voice.current = new TeacherVoice(childId, () => avatarRef.current); void voice.current.init(); }, [childId]);
  useEffect(() => { try { const v = localStorage.getItem("ostad.teacher"); if (v === "amine" || v === "salma") setTeacher(v); } catch {} }, []);
  useEffect(() => { (window as unknown as { __ostadAvatar?: unknown }).__ostadAvatar = avatarRef.current; });

  /** Interrompt le professeur : la voix s'arrête, le reste s'affiche immédiatement. */
  const interrupt = useCallback(() => { gen.current++; voice.current?.stop(); setTalking(false); }, []);

  /** Joue les messages du professeur un par un, au rythme de la voix, puis attend l'enfant. */
  const play = useCallback(async (msgs: TutorMessage[], nextKind: Kind) => {
    const my = ++gen.current;
    setAwaiting(false);
    const tutor = msgs.filter((m) => m.role === "tutor");
    const child = msgs.filter((m) => m.role === "child");
    if (child.length) setHistory((h) => [...h, ...child]);
    if (tutor.some((m) => m.kind === "praise")) setCheer((c) => c + 1);
    tutor.forEach((m) => voice.current?.prefetch(m.text, teacher));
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
      if (m.scene) setScene(m.scene);
      if (m.steps?.length) { setSteps(m.steps); setActiveStep(0); } else if (m.kind === "exercise") setSteps([]);
      setHistory((h) => [...h, m]);
      const fast = typeof window !== "undefined" && (window as unknown as { __ostadFast?: boolean }).__ostadFast;
      if (voiceOn && !fast) {
        setTalking(true);
        await voice.current?.speak(m.text, lang, teacher);
        for (let j = 0; m.steps && j < m.steps.length && gen.current === my; j++) { setActiveStep(j); await voice.current?.speak(m.steps[j], lang, teacher); }
        setTalking(false);
      } else {
        if (m.steps?.length) setActiveStep(m.steps.length - 1);
        await new Promise((r) => setTimeout(r, fast ? 20 : Math.min(2600, 700 + m.text.length * 25)));
      }
      if (gen.current === my && !fast) await new Promise((r) => setTimeout(r, 250));
    }
    setKind(nextKind);
    setAwaiting(nextKind !== null);
  }, [voiceOn, lang, teacher]);

  const call = useCallback(async (act: Record<string, unknown>, fresh = false) => {
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ childId, sessionId: fresh ? undefined : sessionId, mode: mode === "homework" ? "lesson" : mode, lang, action: act }) });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Erreur"); return; }
      setSessionId(data.sessionId);
      if (data.progress) setProgress(data.progress);
      setOptions(data.options ?? undefined);
      setPhase(data.phase === "ended" ? "ended" : "running");
      setBusy(false);
      await play(data.messages, data.phase === "ended" ? null : data.exerciseKind);
    } catch { setError("Connexion perdue. Réessaie."); }
    finally { setBusy(false); }
  }, [childId, sessionId, mode, lang, play]);

  const start = () => {
    voice.current?.unlock();
    setHistory([]); setScene(null); setSteps([]); setSubtitle(null); setProgress(null); setKind(null);
    void call({ type: "start" }, true);
  };
  const answer = (v: string) => { interrupt(); setAwaiting(false); void call({ type: "message", text: v }); };
  const action = (type: "hint" | "explain_again" | "end") => { interrupt(); void call({ type }); };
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
    rec.onresult = (e) => { const txt = e.results[0][0].transcript; void call({ type: "message", text: awaiting ? txt : `${txt} ?` }); };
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

  /* ---------- Écran d'accueil ---------- */
  if (phase === "idle") {
    return (
      <div dir={rtl ? "rtl" : "ltr"} lang={lang === "fr" ? "fr" : "ar"} className="welcome">
        <div className="welcome-top">
          <h1 className="welcome-title">{lang === "fr" ? `Bonjour ${childName} 👋` : `مرحبا ${childName} 👋`}</h1>
          <select aria-label="Langue" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="btn">
            <option value="fr">Français</option><option value="ar">العربية</option><option value="darija">الدارجة</option>
          </select>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>{t.choose}</p>
        <div className="teacher-cards" role="radiogroup" aria-label={t.choose}>
          {(Object.keys(TEACHERS) as TeacherId[]).map((k) => (
            <button key={k} role="radio" aria-checked={teacher === k} aria-label={TEACHERS[k].label} className={`teacher-card ${teacher === k ? "on" : ""}`} onClick={() => pick(k)}>
              <TalkingAvatar name={k} label={TEACHERS[k].label} size={190} state={teacher === k ? "listening" : "idle"} />
            </button>
          ))}
        </div>
        <div className="mode-cards">
          {(["lesson", "placement", "homework"] as Mode[]).map((m) => (
            <button key={m} className={`mode-card ${mode === m ? "on" : ""}`} onClick={() => setMode(m)} aria-pressed={mode === m}>
              <span className="mode-icon">{{ lesson: "📚", placement: "🧭", homework: "📝" }[m]}</span>
              <strong>{t[m]}</strong>
              <span className="muted">{t[`${m}D` as "lessonD"]}</span>
            </button>
          ))}
        </div>
        {mode !== "homework" ? (
          <button className="btn btn-sun btn-xl" onClick={start} disabled={busy}>{t.start} ▶</button>
        ) : (
          <div className="card hw-card">
            <label className="btn btn-primary" style={{ cursor: "pointer" }}>
              {t.photo}
              <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} />
            </label>
            {hwItems.map((it, i) => <button key={i} className="btn" onClick={() => startHomework(it)} dir="ltr">{it.text}</button>)}
            <div className="hw-manual" dir="ltr">
              <input aria-label="Premier nombre" inputMode="numeric" value={hw.a} onChange={(e) => setHw({ ...hw, a: e.target.value.replace(/\D/g, "") })} />
              <select aria-label="Opération" value={hw.op} onChange={(e) => setHw({ ...hw, op: e.target.value })} className="btn"><option value="+">+</option><option value="-">−</option><option value="x">×</option><option value="/">÷</option></select>
              <input aria-label="Second nombre" inputMode="numeric" value={hw.b} onChange={(e) => setHw({ ...hw, b: e.target.value.replace(/\D/g, "") })} />
              <button className="btn btn-sun" disabled={!hw.a || !hw.b || busy} onClick={() => startHomework({ text: `${hw.a} ${hw.op} ${hw.b}`, operation: hw.op, a: Number(hw.a), b: Number(hw.b) })}>{t.manual} ▶</button>
            </div>
          </div>
        )}
        {error && <div className="err" role="alert">{error}</div>}
      </div>
    );
  }

  /* ---------- Séance ---------- */
  return (
    <div dir={rtl ? "rtl" : "ltr"} lang={lang === "fr" ? "fr" : "ar"} className="lesson">
      <aside className="lesson-teacher">
        <div className="teacher-frame">
          <TalkingAvatar ref={avatarRef} name={teacher} label={TEACHERS[teacher].label} size={300} state={avatarState} />
        </div>
        <div className={`subtitle ${subtitle?.kind ?? ""}`} aria-live="polite" dir="auto" data-testid="subtitle">
          {subtitle ? <MathText text={subtitle.text} /> : "…"}
          {talking && <button className="skip" onClick={interrupt}>{t.skip}</button>}
        </div>
        {progress && phase === "running" && mode !== "placement" && (
          <div className="mastery">
            <div className="mastery-head"><span>{lang === "fr" ? progress.title.fr : progress.title.ar ?? progress.title.fr}</span><span>{t.mastery} {progress.mastery}%</span></div>
            <div className="bar"><span style={{ width: `${progress.mastery}%` }} /></div>
          </div>
        )}
        <div className="lesson-tools">
          <select aria-label="Langue" value={lang} onChange={(e) => { interrupt(); setLang(e.target.value as Lang); }} className="btn btn-small">
            <option value="fr">FR</option><option value="ar">العربية</option><option value="darija">الدارجة</option>
          </select>
          <button className="btn btn-small" aria-pressed={voiceOn} aria-label="Voix" onClick={() => { interrupt(); setVoiceOn(!voiceOn); }}>{voiceOn ? "🔊" : "🔇"}</button>
          {phase === "running" && <button className="btn btn-small btn-ghost" onClick={() => action("end")}>{t.end}</button>}
        </div>
      </aside>

      <section className="lesson-main">
        <div className="board-wrap">
          <Whiteboard scene={scene} steps={steps} activeStep={activeStep} />
          {cheer > 0 && <div key={cheer} className="cheer" aria-hidden>✨ {t.bravo} ✨</div>}
        </div>

        {phase === "running" ? (
          <div className={`answer-zone ${awaiting ? "your-turn" : ""}`}>
            <div className="answer-head">
              <span className={`turn-badge ${awaiting ? "on" : ""}`} data-testid="turn">{listening ? t.listening : awaiting ? t.yourTurn : busy ? "…" : "🎧"}</span>
              <div className="chips">
                {mode !== "placement" && <button className="chip" disabled={busy} onClick={() => action("hint")}>💡 {t.hint}</button>}
                {mode !== "placement" && <button className="chip" disabled={busy} onClick={() => action("explain_again")}>🔄 {t.again}</button>}
                <button className="chip" disabled={busy} onClick={() => answer(lang === "fr" ? "je ne sais pas" : lang === "ar" ? "لا أعرف" : "ما عرفتش")}>🤔 {t.idk}</button>
                {mode !== "placement" && <button className="chip" onClick={() => { interrupt(); setAsking(!asking); }}>❓ {t.ask}</button>}
              </div>
            </div>
            {asking ? (
              <form className="ask" onSubmit={(e) => { e.preventDefault(); ask(); }}>
                <input autoFocus value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={t.askPh} aria-label={t.ask} />
                <button className="btn btn-primary" aria-label="Envoyer">➤</button>
              </form>
            ) : (
              <div className="answer-row">
                <AnswerPad kind={kind} options={options} disabled={busy || !awaiting} onSubmit={answer} t={t} />
                <button className={`mic ${listening ? "mic-on" : ""}`} onClick={toggleMic} aria-pressed={listening} aria-label={t.mic}>🎤<span>{t.mic}</span></button>
              </div>
            )}
          </div>
        ) : (
          <div className="answer-zone end-zone">
            <div className="subtitle summary" dir="auto" data-testid="summary"><MathText text={history.filter((m) => m.kind === "summary").at(-1)?.text ?? ""} /></div>
            <button className="btn btn-sun btn-xl" onClick={() => { setPhase("idle"); setScene(null); setSteps([]); }}>{t.newS} ▶</button>
          </div>
        )}
        {error && <div className="err" role="alert">{error}</div>}

        <details className="history">
          <summary>🗒️ {t.log} ({history.length})</summary>
          <div className="history-log">
            {history.map((m, i) => (
              <div key={i} className={`bubble ${m.role} ${m.kind ?? ""}`} dir="auto">
                <MathText text={m.text} />
                {m.steps?.length ? <ol>{m.steps.map((s, j) => <li key={j}><MathText text={s} /></li>)}</ol> : null}
              </div>
            ))}
          </div>
        </details>
      </section>
    </div>
  );
}
