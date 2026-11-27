"use client";
/**
 * Voix du professeur côté navigateur.
 * 1) Voix neuronale (serveur /api/tts, Gemini) : naturelle, mise en cache, préchargée, avec niveau
 *    sonore réel pour la bouche de l'avatar.
 * 2) Sinon : meilleure voix du navigateur (priorité aux voix « Natural / Neural / Online / Google »).
 */
import type { TalkingAvatarHandle } from "@/components/TalkingAvatar";

export type VoiceLang = "fr" | "ar" | "darija";
const BCP: Record<VoiceLang, string> = { fr: "fr-FR", ar: "ar-SA", darija: "ar-MA" };
const FEMALE = /female|femme|denise|eloise|vivienne|amelie|amélie|audrey|julie|hortense|salma|zariyah|amany|mouna|hoda|laila|google/i;
const MALE = /male|homme|henri|remy|rémy|paul|claude|thomas|hamed|jamal|naayf|shakir|tarik/i;

export function speakable(t: string) {
  return t.replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu, "").replace(/\s+/g, " ").trim();
}

/** Classe les voix du navigateur : les voix neuronales d'abord. */
export function pickBrowserVoice(voices: SpeechSynthesisVoice[], lang: VoiceLang, teacher: "amine" | "salma") {
  const want = BCP[lang];
  const score = (v: SpeechSynthesisVoice) => {
    let s = 0;
    if (v.lang === want) s += 3; else if (v.lang.toLowerCase().startsWith(want.slice(0, 2))) s += 2; else return -1;
    if (/natural|neural|online/i.test(v.name)) s += 6;
    if (/google/i.test(v.name)) s += 3;
    if ((teacher === "salma" ? FEMALE : MALE).test(v.name)) s += 2;
    if ((teacher === "salma" ? MALE : FEMALE).test(v.name) && !/google/i.test(v.name)) s -= 2;
    return s;
  };
  return voices.map((v) => [v, score(v)] as const).filter(([, s]) => s >= 0).sort((a, b) => b[1] - a[1])[0]?.[0];
}

export class TeacherVoice {
  neural: boolean | null = null;
  private cache = new Map<string, Promise<Blob | null>>();
  private audio: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private buf = new Uint8Array(1024);
  private stopped = false;
  private resolveCurrent: (() => void) | null = null;

  constructor(private childId: string, private avatar: () => TalkingAvatarHandle | null) {}

  async init() {
    if (this.neural !== null) return;
    try { this.neural = (await (await fetch("/api/tts")).json()).enabled === true; } catch { this.neural = false; }
  }
  /** À appeler lors d'un geste de l'utilisateur (autorisation audio du navigateur). */
  unlock() {
    if (!this.audio) this.audio = new Audio();
    try {
      if (!this.ctx) {
        const ctx = new AudioContext();
        this.ctx = ctx;
        // L'analyseur n'est branché que si le contexte audio tourne vraiment
        // (sinon le son passerait par un contexte suspendu et serait muet).
        void ctx.resume().then(() => {
          if (ctx.state !== "running" || this.analyser || !this.audio) return;
          const src = ctx.createMediaElementSource(this.audio);
          this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 1024;
          src.connect(this.analyser); this.analyser.connect(ctx.destination);
        }).catch(() => {});
      } else void this.ctx.resume();
    } catch { /* WebAudio absent : lecture directe, bouche pilotée par le texte */ }
  }

  private fetchAudio(text: string, teacher: string): Promise<Blob | null> {
    const k = `${teacher}|${text}`;
    if (!this.cache.has(k)) {
      this.cache.set(k, fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ childId: this.childId, text, teacher }) })
        .then((r) => (r.ok ? r.blob() : null)).catch(() => null));
    }
    return this.cache.get(k)!;
  }
  prefetch(text: string, teacher: string) { if (this.neural) void this.fetchAudio(speakable(text), teacher); }

  /** Niveau sonore (0..1), ou -1 si inconnu (la bouche suit alors le texte seul). */
  private level = () => {
    if (!this.analyser || this.ctx?.state !== "running") return -1;
    this.analyser.getByteTimeDomainData(this.buf);
    let sum = 0;
    for (let i = 0; i < this.buf.length; i++) { const v = (this.buf[i] - 128) / 128; sum += v * v; }
    return Math.sqrt(sum / this.buf.length);
  };

  stop() {
    this.stopped = true;
    this.audio?.pause();
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    this.avatar()?.speakEnd();
    this.resolveCurrent?.(); this.resolveCurrent = null;
  }

  /** Prononce un texte ; la promesse se résout à la fin (ou à l'interruption). */
  async speak(raw: string, lang: VoiceLang, teacher: "amine" | "salma"): Promise<void> {
    const text = speakable(raw);
    if (!text) return;
    this.stopped = false;
    await this.init();
    if (this.neural && this.audio) {
      const blob = await this.fetchAudio(text, teacher);
      if (!blob) this.neural = false; // quota atteint ou service indisponible : voix du navigateur pour la suite
      if (this.stopped) return;
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = this.audio;
        await new Promise<void>((resolve) => {
          this.resolveCurrent = resolve;
          a.onloadedmetadata = () => this.avatar()?.speakTimed(text, a.duration * 1000, this.level);
          a.onended = a.onerror = () => resolve();
          a.src = url;
          a.play().catch(() => resolve());
        });
        URL.revokeObjectURL(url);
        this.avatar()?.speakEnd();
        return;
      }
    }
    await this.speakBrowser(text, lang, teacher);
  }

  private speakBrowser(text: string, lang: VoiceLang, teacher: "amine" | "salma") {
    return new Promise<void>((resolve) => {
      const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
      // Aucune voix installée : pas de son possible, on n'attend pas inutilement.
      if (!synth || synth.getVoices().length === 0) return setTimeout(resolve, Math.min(2600, 700 + text.length * 25));
      this.resolveCurrent = resolve;
      const u = new SpeechSynthesisUtterance(text);
      const v = pickBrowserVoice(synth.getVoices(), lang, teacher);
      if (v) u.voice = v;
      u.lang = v?.lang ?? BCP[lang];
      u.rate = 0.98;
      u.pitch = teacher === "amine" ? 0.95 : 1.05;
      u.onstart = () => this.avatar()?.speakStart(text, u.rate);
      u.onboundary = (e) => this.avatar()?.boundary(e.charIndex);
      u.onend = u.onerror = () => { this.avatar()?.speakEnd(); resolve(); };
      synth.speak(u);
      // Sécurité : certains navigateurs n'émettent jamais « end ».
      setTimeout(() => resolve(), Math.max(2500, text.length * 120));
    });
  }
}
