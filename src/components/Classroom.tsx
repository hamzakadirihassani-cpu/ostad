"use client";
/**
 * Classe virtuelle individuelle : voix (synthèse + reconnaissance du navigateur),
 * interruption, tableau blanc synchronisé, saisie, indices, autre explication,
 * aide aux devoirs (photo ou saisie).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Scene } from "@/engine/whiteboard";
import type { TutorMessage } from "@/engine/tutor";
import { TalkingAvatar, type TalkingAvatarHandle } from "./TalkingAvatar";

const TEACHERS = { amine: { label: "Prof. Amine", pitch: 0.9, voiceHint: /male|homme|hamed|thomas|daniel|maged|tarik/i }, salma: { label: "Prof. Salma", pitch: 1.1, voiceHint: /female|femme|amelie|amélie|audrey|laila|salma|zeina|mariam|google/i } } as const;
import { Whiteboard } from "./Whiteboard";

type Lang = "fr" | "ar" | "darija";
type Mode = "lesson" | "placement" | "homework";
const VOICE_LANG: Record<Lang, string> = { fr: "fr-FR", ar: "ar-SA", darija: "ar-MA" };
const UI = {
  fr: { send: "Envoyer", hint: "💡 Un indice", again: "🔄 Autre explication", end: "Terminer", placeholder: "Ta réponse ou ta question…", mic: "Parler", voice: "Voix", photo: "📷 Photo du cahier", manual: "Saisir l'exercice", start: "Commencer" },
  ar: { send: "إرسال", hint: "💡 تلميح", again: "🔄 شرح آخر", end: "إنهاء", placeholder: "جوابك أو سؤالك…", mic: "تكلم", voice: "الصوت", photo: "📷 صورة الدفتر", manual: "اكتب التمرين", start: "ابدأ" },
  darija: { send: "صيفط", hint: "💡 شي تلميح", again: "🔄 شرح آخر", end: "سالينا", placeholder: "الجواب ولا السؤال ديالك…", mic: "هضر", voice: "الصوت", photo: "📷 تصويرة الكراسة", manual: "كتب التمرين", start: "يالله نبداو" },
};

interface SR { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void }

/** Isole les expressions mathématiques en LTR pour un rendu correct dans un texte arabe (RTL). */
const MATH_RUN = /([\d٠-٩][\d٠-٩\s+\-−×÷=<>…/().,:]*[\d٠-٩)])/g;
export function MathText({ text }: { text: string }) {
  const parts = text.split(MATH_RUN);
  return <>{parts.map((p, i) => (i % 2 === 1 ? <bdi key={i} dir="ltr">{p}</bdi> : p))}</>;
}

export function Classroom({ childId, childName, initialLang, initialMode }: { childId: string; childName: string; initialLang: Lang; initialMode: Mode }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [log, setLog] = useState<TutorMessage[]>([]);
  const [scene, setScene] = useState<Scene | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const [activeStep, setActiveStep] = useState(0);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"idle" | "running" | "ended">("idle");
  const [error, setError] = useState<string | null>(null);
  const [voiceOn, setVoiceOn] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [teacher, setTeacher] = useState<keyof typeof TEACHERS>("salma");
  const [inputActive, setInputActive] = useState(false);
  const avatarRef = useRef<TalkingAvatarHandle>(null);
  useEffect(() => { try { const t = localStorage.getItem("ostad.teacher"); if (t === "amine" || t === "salma") setTeacher(t); } catch {} }, []);
  useEffect(() => { (window as unknown as { __ostadAvatar?: unknown }).__ostadAvatar = avatarRef.current; });
  const [listening, setListening] = useState(false);
  const [hw, setHw] = useState({ a: "", op: "+", b: "" });
  const [hwItems, setHwItems] = useState<{ text: string; operation: string; a: number; b: number }[]>([]);
  const logRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<SR | null>(null);
  const t = UI[lang];
  const rtl = lang !== "fr";

  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" }); }, [log]);

  const stopVoice = () => { if (typeof window !== "undefined") window.speechSynthesis?.cancel(); avatarRef.current?.speakEnd(); setSpeaking(false); };

  /** Lit une file de textes ; `onEach(i)` permet de synchroniser l'affichage des étapes au tableau. */
  const speakQueue = useCallback((texts: string[], onEach?: (i: number) => void) => {
    if (!voiceOn || typeof window === "undefined" || !window.speechSynthesis) { onEach?.(texts.length - 1); return; }
    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices();
    const want = VOICE_LANG[lang];
    const sameLang = voices.filter((v) => v.lang === want).concat(voices.filter((v) => v.lang.startsWith(want.slice(0, 2))));
    const voice = sameLang.find((v) => TEACHERS[teacher].voiceHint.test(v.name)) ?? sameLang[0];
    texts.forEach((txt, i) => {
      const u = new SpeechSynthesisUtterance(txt.replace(/[📘💡🔎✅🟡🔴🙂]/gu, ""));
      u.lang = voice?.lang ?? want;
      if (voice) u.voice = voice;
      u.rate = 0.95;
      u.pitch = TEACHERS[teacher].pitch;
      u.onstart = () => { setSpeaking(true); onEach?.(i); avatarRef.current?.speakStart(u.text, u.rate); };
      u.onboundary = (e) => avatarRef.current?.boundary(e.charIndex);
      u.onend = () => { avatarRef.current?.speakEnd(); if (i === texts.length - 1) setSpeaking(false); };
      u.onerror = () => { avatarRef.current?.speakEnd(); setSpeaking(false); };
      window.speechSynthesis.speak(u);
    });
  }, [voiceOn, lang, teacher]);

  const absorb = useCallback((msgs: TutorMessage[]) => {
    setLog((l) => [...l, ...msgs]);
    const tutorMsgs = msgs.filter((m) => m.role === "tutor");
    const withScene = [...tutorMsgs].reverse().find((m) => m.scene);
    const withSteps = [...tutorMsgs].reverse().find((m) => m.steps?.length);
    if (withSteps) { setScene(withSteps.scene ?? null); setSteps(withSteps.steps!); setActiveStep(0); }
    else if (withScene) { setScene(withScene.scene!); setSteps([]); }
    // Voix : on lit les messages ; les étapes de correction sont lues une à une, en phase avec le tableau.
    const queue: string[] = [];
    const stepIndex: number[] = [];
    for (const m of tutorMsgs) {
      if (m.steps?.length && m === withSteps) { m.steps.forEach((s, j) => { stepIndex[queue.length] = j; queue.push(s); }); }
      else queue.push(m.text);
    }
    speakQueue(queue, (i) => { if (stepIndex[i] !== undefined) setActiveStep(stepIndex[i]); });
  }, [speakQueue]);

  const call = useCallback(async (action: Record<string, unknown>, fresh = false) => {
    const sid = fresh ? undefined : sessionId;
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ childId, sessionId: sid, mode: mode === "homework" ? "lesson" : mode, lang, action }) });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Erreur"); return; }
      setSessionId(data.sessionId);
      setPhase(data.phase === "ended" ? "ended" : "running");
      absorb(data.messages);
    } catch { setError("Connexion perdue. Réessaie."); }
    finally { setBusy(false); }
  }, [childId, sessionId, mode, lang, absorb]);

  const start = () => { setLog([]); setSessionId(undefined); setScene(null); setSteps([]); call({ type: "start" }, true); };

  const send = (text = input) => {
    const v = text.trim();
    if (!v || busy) return;
    stopVoice();
    setInput("");
    // L'écho de l'enfant est renvoyé par le serveur (après masquage éventuel des données personnelles).
    call({ type: "message", text: v });
  };

  const toggleMic = () => {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) { setError("La reconnaissance vocale n'est pas disponible sur ce navigateur. Écris ta réponse."); return; }
    if (listening) { recRef.current?.stop(); return; }
    stopVoice(); // l'enfant interrompt le professeur
    const rec = new Ctor();
    rec.lang = VOICE_LANG[lang];
    rec.interimResults = false;
    rec.onresult = (e) => { const txt = e.results[0][0].transcript; setInput(txt); send(txt); };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const startHomework = async (item: { text: string; operation: string; a: number; b: number }) => {
    setBusy(true); setError(null);
    const res = await fetch("/api/homework", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ childId, lang, ...item }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error); return; }
    setLog([]); setSessionId(data.sessionId); setPhase("running"); absorb(data.messages);
  };

  const uploadPhoto = async (f: File) => {
    setBusy(true); setError(null);
    const fd = new FormData(); fd.set("childId", childId); fd.set("photo", f);
    const res = await fetch("/api/homework", { method: "POST", body: fd });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error); return; }
    if (!data.readable || !data.items.length) { setError("Je n'arrive pas à lire la photo. Reprends-la bien à plat, avec de la lumière, ou saisis l'exercice."); return; }
    setHwItems(data.items);
  };

  return (
    <div dir={rtl ? "rtl" : "ltr"} lang={lang === "fr" ? "fr" : "ar"}>
      <div className="classroom">
        <Whiteboard scene={scene} steps={steps} activeStep={activeStep} />
        <section className="chat" aria-label="Conversation avec Ostad">
          <div className="teacher-stage">
            <TalkingAvatar ref={avatarRef} name={teacher} label={TEACHERS[teacher].label} size={220} state={speaking ? "speaking" : busy ? "thinking" : (inputActive || listening) ? "listening" : "idle"} />
            <div className="teacher-pick" role="radiogroup" aria-label="Choisir le professeur">
              {(Object.keys(TEACHERS) as (keyof typeof TEACHERS)[]).map((k) => (
                <button key={k} role="radio" aria-checked={teacher === k} className={`btn ${teacher === k ? "btn-primary" : ""}`} onClick={() => { stopVoice(); setTeacher(k); try { localStorage.setItem("ostad.teacher", k); } catch {} }}>{TEACHERS[k].label}</button>
              ))}
            </div>
          </div>
          <header className="chat-head">
            <div style={{ flex: 1 }}>
              <strong>{TEACHERS[teacher].label}</strong> <span className="tag tag-ai">IA</span>
              <div className="muted" style={{ fontSize: 13 }}>{childName}</div>
            </div>
            <select aria-label="Langue" value={lang} onChange={(e) => { stopVoice(); setLang(e.target.value as Lang); }} className="btn" style={{ paddingInline: 10 }}>
              <option value="fr">Français</option><option value="ar">العربية</option><option value="darija">الدارجة</option>
            </select>
            <button className="btn btn-ghost" aria-pressed={voiceOn} onClick={() => { stopVoice(); setVoiceOn(!voiceOn); }} title={t.voice}>{voiceOn ? "🔊" : "🔇"}</button>
          </header>

          <div className="chat-log" ref={logRef} aria-live="polite">
            {phase === "idle" && (
              <div className="card" style={{ display: "grid", gap: 12 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {(["lesson", "placement", "homework"] as Mode[]).map((m) => (
                    <button key={m} className={`btn ${mode === m ? "btn-primary" : ""}`} onClick={() => setMode(m)}>
                      {{ lesson: "📚 Cours particulier", placement: "🧭 Faisons connaissance", homework: "📝 Aide aux devoirs" }[m]}
                    </button>
                  ))}
                </div>
                {mode !== "homework" && <button className="btn btn-sun" onClick={start} disabled={busy}>{t.start} ▶</button>}
                {mode === "homework" && (
                  <div style={{ display: "grid", gap: 10 }}>
                    <label className="btn" style={{ cursor: "pointer" }}>
                      {t.photo}
                      <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} />
                    </label>
                    {hwItems.map((it, i) => <button key={i} className="btn" onClick={() => startHomework(it)}>{it.text}</button>)}
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }} dir="ltr">
                      <input aria-label="Premier nombre" inputMode="numeric" value={hw.a} onChange={(e) => setHw({ ...hw, a: e.target.value })} style={{ width: 90, minHeight: 44, borderRadius: 12, border: "1px solid var(--line)", padding: 8 }} />
                      <select aria-label="Opération" value={hw.op} onChange={(e) => setHw({ ...hw, op: e.target.value })} className="btn">
                        <option value="+">+</option><option value="-">−</option><option value="x">×</option><option value="/">÷</option>
                      </select>
                      <input aria-label="Second nombre" inputMode="numeric" value={hw.b} onChange={(e) => setHw({ ...hw, b: e.target.value })} style={{ width: 90, minHeight: 44, borderRadius: 12, border: "1px solid var(--line)", padding: 8 }} />
                      <button className="btn btn-primary" disabled={!hw.a || !hw.b || busy} onClick={() => startHomework({ text: `${hw.a} ${hw.op} ${hw.b}`, operation: hw.op, a: Number(hw.a), b: Number(hw.b) })}>{t.manual}</button>
                    </div>
                  </div>
                )}
              </div>
            )}
            {log.map((m, i) => (
              <div key={i} className={`bubble ${m.role} ${m.kind ?? ""}`} dir="auto">
                <MathText text={m.text} />
                {m.steps?.length ? <ol style={{ margin: "6px 0 0", paddingInlineStart: 20 }}>{m.steps.map((s, j) => <li key={j}><MathText text={s} /></li>)}</ol> : null}
              </div>
            ))}
            {busy && <div className="bubble tutor muted">…</div>}
            {phase === "ended" && <button className="btn btn-sun" onClick={() => { setPhase("idle"); setLog([]); setScene(null); setSteps([]); }}>Nouvelle séance</button>}
          </div>

          {error && <div className="err" role="alert" style={{ margin: "0 12px 8px" }}>{error}</div>}
          {phase === "running" && (
            <>
              <div className="chips">
                {mode !== "placement" && <button className="btn" onClick={() => { stopVoice(); call({ type: "hint" }); }} disabled={busy}>{t.hint}</button>}
                {mode !== "placement" && <button className="btn" onClick={() => { stopVoice(); call({ type: "explain_again" }); }} disabled={busy}>{t.again}</button>}
                <button className="btn btn-ghost" onClick={() => { stopVoice(); call({ type: "end" }); }} disabled={busy}>{t.end}</button>
              </div>
              <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
                <input value={input} onFocus={() => setInputActive(true)} onBlur={() => setInputActive(false)} onChange={(e) => { setInput(e.target.value); if (speaking) stopVoice(); }} placeholder={t.placeholder} aria-label={t.placeholder} autoComplete="off" />
                <button type="button" className={`btn ${listening ? "mic-on" : ""}`} onClick={toggleMic} aria-pressed={listening} aria-label={t.mic}>🎤</button>
                <button type="submit" className="btn btn-primary" disabled={busy || !input.trim()}>{t.send}</button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
