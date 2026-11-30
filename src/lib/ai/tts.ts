/**
 * Voix neuronale (Gemini TTS). Le texte lu est TOUJOURS un texte déjà validé (moteur ou garde-fou),
 * jamais une génération libre. Cache disque par empreinte : une phrase n'est synthétisée qu'une fois.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { q } from "@/lib/db";

const BASE = process.env.GEMINI_API_BASE ?? "https://generativelanguage.googleapis.com/v1beta";
export const TTS_MODEL = process.env.OSTAD_TTS_MODEL ?? "gemini-3.8-flash-lite-tts";
/** Modèles de voix (quotas gratuits séparés), testés le 2026-11-30 : même voix (même nom) sur chacun. */
const TTS_POOL = [...new Set([TTS_MODEL, ...(process.env.OSTAD_TTS_MODELS ?? "gemini-3.8-flash-lite-tts,gemini-2.5-flash-preview-tts,gemini-3.8-flash-tts,gemini-3.1-flash-tts-preview").split(",").map((x) => x.trim())])];
const ttsWait = new Map<string, number>();
let waitsLoadedAt = 0;
/** Recharge les quotas épuisés connus des autres instances (au plus toutes les 30 s). */
async function loadWaits() {
  if (Date.now() - waitsLoadedAt < 30_000) return;
  waitsLoadedAt = Date.now();
  try { for (const r of await q.all("SELECT model, until FROM quotas")) ttsWait.set(String(r.model), Math.max(ttsWait.get(String(r.model)) ?? 0, Date.parse(String(r.until)))); } catch { /* base indisponible : mémoire seule */ }
}
/** Voix neuronale utilisable maintenant (activée ET au moins un modèle avec du quota). Sinon la séance démarre sur la voix de secours. */
export async function ttsAvailable() {
  if (!ttsEnabled()) return false;
  await loadWaits();
  return TTS_POOL.some((m) => (ttsWait.get(m) ?? 0) <= Date.now());
}
export const VOICES = { amine: process.env.OSTAD_VOICE_AMINE ?? "Puck", salma: process.env.OSTAD_VOICE_SALMA ?? "Kore" } as const;

/**
 * Voix neuronale : active dès qu'une clé Gemini est présente (quota gratuit réparti sur plusieurs modèles).
 * Si tous les quotas sont épuisés, le navigateur bascule une fois, pour toute la séance, sur la voix de secours.
 * OSTAD_TTS_NEURAL=0 la désactive.
 */
export function ttsEnabled() {
  return Boolean(process.env.GEMINI_API_KEY) && process.env.OSTAD_TTS_NEURAL !== "0" && process.env.OSTAD_TTS_DISABLED !== "1" && process.env.OSTAD_AI_DISABLED !== "1";
}

// Sur un hébergement sans disque (Netlify), seul /tmp est inscriptible : cache par instance.
const cacheDir = () => process.env.OSTAD_TTS_CACHE ?? (process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME ? path.join(os.tmpdir(), "ostad-tts") : path.join(process.cwd(), "data", "tts-cache"));
/** Nettoie le texte pour la voix (émojis, puces) — même règle que l'affichage. */
export function speakable(text: string) {
  return text.replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu, "").replace(/\s+/g, " ").trim().slice(0, 500);
}

export interface TtsResult { wav: Buffer; cached: boolean; model: string; inputTokens: number; outputTokens: number; ms: number }

export async function synthesize(text: string, teacher: keyof typeof VOICES): Promise<TtsResult> {
  const t = speakable(text);
  const key = crypto.createHash("sha256").update(`${VOICES[teacher]}|${t}`).digest("hex");
  const file = path.join(cacheDir(), `${key}.wav`);
  const t0 = Date.now();
  if (fs.existsSync(file)) return { wav: fs.readFileSync(file), cached: true, model: "cache", inputTokens: 0, outputTokens: 0, ms: Date.now() - t0 };
  await loadWaits();
  let lastErr: unknown = new Error("TTS : tous les quotas sont épuisés");
  const deadline = Date.now() + 12_000;
  for (const model of TTS_POOL) {
    if ((ttsWait.get(model) ?? 0) > Date.now()) continue;
    if (Date.now() > deadline) break;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7_000);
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
      if (res.status === 429) {
        const msg = String(d?.error?.message ?? "");
        const m = msg.match(/retry in (?:(\d+)h)?(?:(\d+)m)?([\d.]+)s/);
        const sec = m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3]) : 0;
        const until = Date.now() + (sec > 0 ? sec * 1000 : (/per day/i.test(msg) ? 6 * 3600_000 : 60_000));
        ttsWait.set(model, until);
        if (until - Date.now() > 120_000) await q.run("INSERT INTO quotas (model, until) VALUES (?, ?) ON CONFLICT(model) DO UPDATE SET until = excluded.until", model, new Date(until).toISOString()).catch(() => {});
        throw new Error("TTS 429 : quota atteint");
      }
      if (res.status === 503 || res.status === 404) ttsWait.set(model, Date.now() + (res.status === 404 ? 86_400_000 : 30_000));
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
