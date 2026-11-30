"use client";
/**
 * Voix du professeur côté navigateur.
 * 1) Voix neuronale (serveur /api/tts, Gemini) : naturelle, mise en cache, préchargée, avec niveau
 *    sonore réel pour la bouche de l'avatar.
 * 2) Sinon : meilleure voix du navigateur (priorité aux voix « Natural / Neural / Online / Google »).
 * Le moteur est choisi une fois et ne change jamais en cours de séance ; la voix du navigateur est
 * verrouillée par professeur et par langue (mémorisée) : c'est la même voix sur tout le cursus.
 */
import { speechText } from "./speech";
import type { TalkingAvatarHandle } from "@/components/TalkingAvatar";
import { piperState, piperSynth } from "./piper";

type Engine = "gemini" | "piper" | "browser";

export type VoiceLang = "fr" | "ar" | "darija";
const BCP: Record<VoiceLang, string> = { fr: "fr-FR", ar: "ar-SA", darija: "ar-MA" };
// Voix connues par genre (Windows, macOS/iOS, Android, Chrome). Salma = toujours une voix de femme.
const FEMALE = /female|femme|woman|denise|eloise|vivienne|ariane|brigitte|celine|céline|julie|hortense|amelie|amélie|aurelie|aurélie|audrey|marie|chantal|virginie|sylvie|lea|léa|charlotte|josephine|joséphine|coralie|jacqueline|yvette|salma|zariyah|amany|mouna|hoda|laila|leila|mariam|amira|fatima|sana|zeina|layla|hala|noura|fr-fr-x-fra|fr-fr-x-frc|ar-xa-x-arc|google français|google arabic|samantha/i;
const MALE = /\bmale\b|homme|\bman\b|henri|remy|rémy|paul|claude|thomas|nicolas|daniel|jacques|yannick|antoine|jerome|jérôme|alain|gerard|gérard|maged|majed|hamed|jamal|naayf|shakir|tarik|tariq|omar|hamdan|fr-fr-x-frb|fr-fr-x-frd|ar-xa-x-ard|ar-xa-x-are/i;
export type TeacherName = "amine" | "salma";
/** Genre d'une voix d'après son nom : "f", "m" ou null (inconnu). */
export function voiceGender(name: string): "f" | "m" | null {
  const f = FEMALE.test(name), m = MALE.test(name.replace(FEMALE, ""));
  return f && !m ? "f" : m && !f ? "m" : null;
}
const wanted = (t: TeacherName) => (t === "salma" ? "f" : "m");

export function speakable(t: string) {
  return t.replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu, "").replace(/\s+/g, " ").trim();
}

/** Classe les voix du navigateur : les voix neuronales d'abord. */
export function pickBrowserVoice(voices: SpeechSynthesisVoice[], lang: VoiceLang, teacher: "amine" | "salma") {
  const want = BCP[lang];
  const score = (v: SpeechSynthesisVoice) => {
    let s = 0;
    if (v.lang.replace("_", "-") === want) s += 3; else if (v.lang.toLowerCase().startsWith(want.slice(0, 2))) s += 2; else return -1;
    const g = voiceGender(v.name);
    if (g && g !== wanted(teacher)) return -1; // jamais une voix d'homme pour Salma (ni de femme pour Amine)
    if (g === wanted(teacher)) s += 20; // le genre passe avant la qualité
    if (/natural|neural|online|enhanced|premium|améliorée/i.test(v.name)) s += 6;
    if (/google/i.test(v.name)) s += 3;
    return s;
  };
  return voices.map((v) => [v, score(v)] as const).filter(([, s]) => s >= 0).sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** Voix verrouillée : celle déjà mémorisée si elle existe encore, sinon la meilleure. */
/**
 * Voix « premium » fournie gratuitement par l'appareil ou le navigateur, plus humaine que Piper :
 * Microsoft « Online (Natural) » (Edge), voix réseau neuronales Google (Android), Apple « Premium ».
 */
export const PREMIUM_VOICE = /online \(natural\)|\(natural\)|natural|neural|premium|-network\b/i;
export function premiumVoice(voices: SpeechSynthesisVoice[], lang: VoiceLang, teacher: "amine" | "salma") {
  const v = pickBrowserVoice(voices.filter((x) => PREMIUM_VOICE.test(x.name) || PREMIUM_VOICE.test(x.voiceURI)), lang, teacher);
  return v && voiceGender(v.name) === (teacher === "salma" ? "f" : "m") ? v : undefined;
}

export function lockedVoice(voices: SpeechSynthesisVoice[], lang: VoiceLang, teacher: "amine" | "salma", storedURI: string | null) {
  const kept = storedURI ? voices.find((v) => v.voiceURI === storedURI && (voiceGender(v.name) ?? wanted(teacher)) === wanted(teacher)) : undefined;
  return kept ?? pickBrowserVoice(voices, lang, teacher);
}

const storeKey = (lang: VoiceLang, teacher: string) => `ostad_voice2_${teacher}_${lang}`;
function readStore(k: string) { try { return localStorage.getItem(k); } catch { return null; } }
function writeStore(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* stockage indisponible */ } }

/** Les voix du navigateur se chargent en différé : sans attente, la 1re phrase prendrait la voix par défaut. */
function loadVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => { synth.removeEventListener?.("voiceschanged", done); resolve(synth.getVoices()); };
    synth.addEventListener?.("voiceschanged", done);
    setTimeout(done, 1500);
  });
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
  private primed = false;
  private locked = new Map<string, SpeechSynthesisVoice | null>();
  /** Moteur de voix choisi pour la séance, par langue : il ne change jamais en cours de séance. */
  private engines = new Map<VoiceLang, Engine>();
  private premium = new Map<string, SpeechSynthesisVoice>();

  constructor(private childId: string, private avatar: () => TalkingAvatarHandle | null) {}

  private voices: SpeechSynthesisVoice[] = [];
  async init() {
    if (this.neural !== null) return;
    try { if (typeof window !== "undefined" && window.speechSynthesis) this.voices = await loadVoices(window.speechSynthesis); } catch { /* pas de synthèse */ }
    try { this.neural = (await (await fetch("/api/tts")).json()).enabled === true; } catch { this.neural = false; }
  }
  /** À appeler lors d'un geste de l'utilisateur (autorisation audio du navigateur). */
  unlock() {
    // Téléphones (iOS surtout) : la synthèse vocale n'est autorisée qu'après une première phrase
    // prononcée pendant un geste de l'enfant. On en dit une silencieuse tout de suite.
    try {
      const synth = window.speechSynthesis;
      if (synth && !this.primed) {
        const u = new SpeechSynthesisUtterance("");
        u.volume = 0;
        synth.speak(u);
        this.primed = true;
      }
      synth?.resume();
    } catch { /* synthèse absente */ }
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

  /** Nouvelle séance : on oublie les moteurs choisis, ils seront fixés à la 1re phrase de chaque langue. */
  beginSession() { this.engines.clear(); }
  /** Voix neuronale Gemini (si activée, quota payant) > voix naturelle Piper (français, si téléchargée) > navigateur. */
  engineFor(lang: VoiceLang, teacher: "amine" | "salma"): Engine {
    const cur = this.engines.get(lang);
    if (cur) return cur;
    // Gemini (payant, si activé) > voix premium de l'appareil (gratuite, la plus humaine) > Piper > voix standard.
    const premium = premiumVoice(this.voices, lang, teacher);
    const e: Engine = this.neural ? "gemini" : premium ? "browser" : lang === "fr" && piperState(teacher).status === "ready" ? "piper" : "browser";
    if (premium) this.premium.set(`${teacher}_${lang}`, premium);
    this.engines.set(lang, e);
    return e;
  }

  private fetchAudio(text: string, teacher: "amine" | "salma", engine: Engine): Promise<Blob | null> {
    const k = `${engine}|${teacher}|${text}`;
    if (!this.cache.has(k)) {
      this.cache.set(k, engine === "piper"
        ? piperSynth(text, teacher).catch(() => null)
        : fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ childId: this.childId, text, teacher }) })
          .then((r) => (r.ok ? r.blob() : null)).catch(() => null));
    }
    return this.cache.get(k)!;
  }
  prefetch(text: string, teacher: "amine" | "salma", lang: VoiceLang = "fr") {
    const e = this.neural === null ? null : this.engineFor(lang, teacher);
    if (e === "gemini" || e === "piper") void this.fetchAudio(speechText(speakable(text), lang), teacher, e);
  }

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
    const text = speechText(speakable(raw), lang); // maths lues en mots (× → fois / ضرب, 3/4 → 3 sur 4 / 3 على 4…)
    if (!text) return;
    this.stopped = false;
    await this.init();
    const engine = this.engineFor(lang, teacher);
    if (typeof document !== "undefined") document.body.dataset.voiceEngine = engine; // visible pour les tests
    if (engine !== "browser" && this.audio) {
      let blob = await this.fetchAudio(text, teacher, engine);
      if (!blob && !this.stopped) { this.cache.delete(`${engine}|${teacher}|${text}`); blob = await this.fetchAudio(text, teacher, engine); } // une nouvelle tentative, on garde la même voix
      if (!blob && engine === "gemini") {
        // Quota de la voix neuronale épuisé : on change UNE fois, et on garde la voix de secours jusqu'à la fin de la séance.
        const premium = premiumVoice(this.voices, lang, teacher);
        const next: Engine = premium ? "browser" : lang === "fr" && piperState(teacher).status === "ready" ? "piper" : "browser";
        if (premium) this.premium.set(`${teacher}_${lang}`, premium);
        this.engines.set(lang, next);
        if (typeof document !== "undefined") document.body.dataset.voiceEngine = next;
        if (next === "piper" && !this.stopped) blob = await this.fetchAudio(text, teacher, "piper");
      }
      if (this.stopped) return;
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = this.audio;
        await new Promise<void>((resolve) => {
          this.resolveCurrent = resolve;
          a.onloadedmetadata = () => this.avatar()?.speakTimed(text, a.duration * 1000, this.level);
          a.onended = a.onerror = () => resolve();
          a.src = url;
          a.playbackRate = engine === "gemini" ? 1.1 : 1; // voix neuronale un peu lente : légèrement accélérée (hauteur conservée)
          a.play().catch(() => resolve());
        });
        URL.revokeObjectURL(url);
        this.avatar()?.speakEnd();
        return;
      }
    }
    await this.speakBrowser(text, lang, teacher);
  }

  /** Toujours la même voix pour ce professeur et cette langue (choisie une fois, mémorisée). */
  private async voiceFor(synth: SpeechSynthesis, lang: VoiceLang, teacher: "amine" | "salma") {
    const k = storeKey(lang, teacher);
    if (this.locked.has(k)) return this.locked.get(k) ?? null;
    const v = this.premium.get(`${teacher}_${lang}`) ?? lockedVoice(await loadVoices(synth), lang, teacher, readStore(k)) ?? null;
    if (v) writeStore(k, v.voiceURI);
    this.locked.set(k, v);
    return v;
  }

  private async speakBrowser(text: string, lang: VoiceLang, teacher: "amine" | "salma") {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    const v = synth ? await this.voiceFor(synth, lang, teacher) : null;
    if (this.stopped) return;
    return new Promise<void>((resolve) => {
      // Pas de synthèse vocale : pas de son possible, on n'attend pas inutilement.
      // (Liste de voix vide ≠ muet : sur téléphone, la voix par défaut du système parle quand même.)
      if (!synth) return setTimeout(resolve, Math.min(2600, 700 + text.length * 25));
      let finished = false, started = false;
      const done = () => { if (finished) return; finished = true; this.avatar()?.speakEnd(); resolve(); };
      this.resolveCurrent = done;
      const u = new SpeechSynthesisUtterance(text);
      if (v) u.voice = v;
      u.lang = v?.lang ?? BCP[lang];
      u.rate = 0.98;
      // Voix de genre inconnu (ou voix système par défaut) : on l'oriente vers celui du professeur.
      const known = v ? voiceGender(v.name) === wanted(teacher) : false;
      u.pitch = teacher === "amine" ? (known ? 0.95 : 0.8) : (known ? 1.05 : 1.3);
      u.onstart = () => { started = true; this.avatar()?.speakStart(text, u.rate); };
      u.onboundary = (e) => this.avatar()?.boundary(e.charIndex);
      u.onend = u.onerror = done;
      // iOS : la phrase silencieuse de déblocage peut rester « en cours » et bloquer toute la file.
      if (synth.speaking || synth.pending) synth.cancel();
      synth.resume(); // Chrome Android peut rester en pause après une mise en veille
      synth.speak(u);
      // Téléphone qui refuse de parler sans prévenir : on n'attend pas, la séance continue (sous-titres).
      setTimeout(() => { if (!started && !finished) { synth.cancel(); setTimeout(done, Math.max(0, Math.min(2600, 700 + text.length * 25) - 1500)); } }, 1500);
      // Sécurité : certains navigateurs n'émettent jamais « end ».
      setTimeout(done, 3000 + text.length * 90);
    });
  }
}
