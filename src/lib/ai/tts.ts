/**
 * Voix neuronale (Gemini TTS). Le texte lu est TOUJOURS un texte déjà validé (moteur ou garde-fou),
 * jamais une génération libre. Cache disque par empreinte : une phrase n'est synthétisée qu'une fois.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const BASE = process.env.GEMINI_API_BASE ?? "https://generativelanguage.googleapis.com/v1beta";
export const TTS_MODEL = process.env.OSTAD_TTS_MODEL ?? "gemini-3.8-flash-tts";
const TTS_FALLBACK = process.env.OSTAD_TTS_FALLBACK_MODEL ?? "gemini-3.8-flash-lite-tts";
export const VOICES = { amine: process.env.OSTAD_VOICE_AMINE ?? "Puck", salma: process.env.OSTAD_VOICE_SALMA ?? "Kore" } as const;

/**
 * Voix neuronale : désactivée par défaut. Le quota gratuit s'épuise en quelques phrases ; la voix
 * changerait alors en cours de séance. À activer (OSTAD_TTS_NEURAL=1) seulement avec un quota payant.
 */
export function ttsEnabled() {
  return Boolean(process.env.GEMINI_API_KEY) && process.env.OSTAD_TTS_NEURAL === "1" && process.env.OSTAD_TTS_DISABLED !== "1" && process.env.OSTAD_AI_DISABLED !== "1";
}

// Sur un hébergement sans disque (Netlify), seul /tmp est inscriptible : cache par instance.
const cacheDir = () => process.env.OSTAD_TTS_CACHE ?? (process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME ? path.join(os.tmpdir(), "ostad-tts") : path.join(process.cwd(), "data", "tts-cache"));
/** Nettoie le texte pour la voix (émojis, puces) — même règle que l'affichage. */
export function speakable(text: string) {
  return text.replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu, "").replace(/\s+/g, " ").trim().slice(0, 500);
}

export interface TtsResult { wav: Buffer; cached: boolean; model: string; inputTokens: number; outputTokens: number; ms: number }

/** Après un refus de quota (429), on n'insiste pas pendant 10 minutes. */
let blockedUntil = 0;
export async function synthesize(text: string, teacher: keyof typeof VOICES): Promise<TtsResult> {
  const t = speakable(text);
  const key = crypto.createHash("sha256").update(`${VOICES[teacher]}|${t}`).digest("hex");
  const file = path.join(cacheDir(), `${key}.wav`);
  const t0 = Date.now();
  if (fs.existsSync(file)) return { wav: fs.readFileSync(file), cached: true, model: "cache", inputTokens: 0, outputTokens: 0, ms: Date.now() - t0 };
  if (Date.now() < blockedUntil) throw new Error("TTS : quota atteint, voix du navigateur utilisée");
  let lastErr: unknown;
  for (const model of [TTS_MODEL, TTS_FALLBACK]) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15_000);
    try {
      const res = await fetch(`${BASE}/models/${model}:generateContent`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: t }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICES[teacher] } } } },
        }),
      });
      const d = await res.json();
      if (res.status === 429) { blockedUntil = Date.now() + 10 * 60_000; throw new Error("TTS 429 : quota atteint"); }
      if (!res.ok) throw new Error(`TTS ${res.status}: ${d?.error?.message ?? ""}`.slice(0, 200));
      const part = d.candidates?.[0]?.content?.parts?.find((p: { inlineData?: unknown }) => p.inlineData);
      if (!part) throw new Error("TTS : pas d'audio");
      let wav = Buffer.from(part.inlineData.data, "base64");
      if (wav.subarray(0, 4).toString() !== "RIFF") wav = pcmToWav(wav, 24000); // L16 brut selon les modèles
      try { fs.mkdirSync(cacheDir(), { recursive: true }); fs.writeFileSync(file, wav); } catch { /* cache indisponible : on sert quand même l'audio */ }
      return { wav, cached: false, model, inputTokens: d.usageMetadata?.promptTokenCount ?? 0, outputTokens: d.usageMetadata?.candidatesTokenCount ?? 0, ms: Date.now() - t0 };
    } catch (e) { lastErr = e; } finally { clearTimeout(timer); }
  }
  throw lastErr;
}

export function pcmToWav(pcm: Buffer, rate: number) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
