"use client";
/**
 * Voix naturelle Piper (open source) calculée dans le navigateur, sans service externe ni coût.
 * Fichiers servis par le site (`public/piper/`), téléchargés une fois puis gardés en cache.
 * Français uniquement : Salma = modèle « siwis » (CC BY 4.0), Amine = voix « pierre » du modèle upmc (CC BY-SA 4.0).
 */
export type PiperState = { status: "idle" | "loading" | "ready" | "error" | "unsupported"; progress: number; error?: string };
type Teacher = "salma" | "amine";
const SPEAKER: Record<Teacher, string> = { salma: "salma", amine: "amine" };
export const PIPER_SIZE_MB: Record<Teacher, number> = { salma: 93, amine: 106 }; // modèle + phonétiseur + moteur

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (b: Blob) => void; reject: (e: Error) => void }>();
const states: Record<Teacher, PiperState> = { salma: { status: "idle", progress: 0 }, amine: { status: "idle", progress: 0 } };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

export function piperSupported() {
  return typeof window !== "undefined" && typeof Worker !== "undefined" && typeof WebAssembly === "object" && typeof BigInt64Array !== "undefined" && "caches" in window;
}
export function piperState(t: Teacher): PiperState { return piperSupported() ? states[t] : { status: "unsupported", progress: 0 }; }
export function onPiperChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

function wav(pcm: Float32Array, rate: number) {
  const dv = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const s = (o: number, t: string) => { for (let i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); };
  s(0, "RIFF"); dv.setUint32(4, 36 + pcm.length * 2, true); s(8, "WAVE"); s(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); s(36, "data"); dv.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
  return new Blob([dv.buffer], { type: "audio/wav" });
}

function getWorker() {
  if (worker) return worker;
  worker = new Worker("/piper/worker.mjs", { type: "module" });
  worker.onmessage = (e) => {
    const d = e.data as { id?: number; type: string; speaker?: string; loaded?: number; total?: number; pcm?: Float32Array; rate?: number; error?: string };
    const t = (Object.keys(SPEAKER) as Teacher[]).find((k) => SPEAKER[k] === d.speaker);
    if (d.type === "progress" && t) { states[t] = { status: "loading", progress: d.total ? d.loaded! / d.total : 0 }; emit(); return; }
    if (d.type === "ready" && t) { states[t] = { status: "ready", progress: 1 }; emit(); return; }
    if (d.type === "error" && t && d.id === undefined) { states[t] = { status: "error", progress: 0, error: d.error }; emit(); return; }
    const p = d.id !== undefined ? pending.get(d.id) : undefined;
    if (!p) return;
    pending.delete(d.id!);
    if (d.type === "audio") p.resolve(wav(d.pcm!, d.rate!)); else p.reject(new Error(d.error ?? "piper"));
  };
  worker.onerror = () => { (Object.keys(states) as Teacher[]).forEach((k) => { if (states[k].status === "loading") states[k] = { status: "error", progress: 0 }; }); emit(); };
  return worker;
}

/** Lance le téléchargement (une seule fois) de la voix de ce professeur. */
export function preparePiper(t: Teacher) {
  if (!piperSupported() || states[t].status === "loading" || states[t].status === "ready") return;
  states[t] = { status: "loading", progress: 0 }; emit();
  getWorker().postMessage({ type: "load", speaker: SPEAKER[t] });
}

/** Le modèle est-il déjà dans le cache du navigateur (téléchargé lors d'une visite précédente) ? */
export async function piperCached(t: Teacher) {
  if (!piperSupported()) return false;
  try { const c = await caches.open("ostad-piper-v2"); return !!(await c.match(new URL(t === "salma" ? "/piper/fr_FR-siwis-medium.onnx" : "/piper/fr_FR-upmc-medium.onnx", location.href).href)); } catch { return false; }
}

/** Lecture à voix haute des écritures mathématiques (espeak lit mal « × », « ÷ », « − »). */
export function speakFr(text: string) {
  const ORD: Record<string, string> = { "1": "première", "2": "deuxième", "3": "troisième", "4": "quatrième", "5": "cinquième", "6": "sixième" };
  return text
    .replace(/\b([1-6])(?:re|e|ème)\s+année/g, (_, d) => `${ORD[d]} année`)
    .replace(/\b([1-6])AP\b/g, (_, d) => `${ORD[d]} année`)
    .replace(/(\d)\s*×\s*(\d)/g, "$1 fois $2").replace(/×/g, " fois ")
    .replace(/(\d)\s*÷\s*(\d)/g, "$1 divisé par $2").replace(/÷/g, " divisé par ")
    .replace(/(\d)\s*[−-]\s*(\d)/g, "$1 moins $2").replace(/−/g, " moins ")
    .replace(/(\d)\s*\+\s*(\d)/g, "$1 plus $2").replace(/\s\+\s/g, " plus ")
    .replace(/(\d)\s*=\s*(\d)/g, "$1 égale $2").replace(/\s=\s/g, " égale ")
    .replace(/(\d)\s*<\s*(\d)/g, "$1 est plus petit que $2").replace(/(\d)\s*>\s*(\d)/g, "$1 est plus grand que $2")
    .replace(/(\d+)\/(\d+)/g, "$1 sur $2")
    .replace(/…/g, ", ").replace(/[«»"]/g, "").replace(/\bProf\./g, "Professeur")
    .replace(/\s+/g, " ").trim();
}

export function piperSynth(text: string, t: Teacher): Promise<Blob> {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, type: "synth", text: speakFr(text), speaker: SPEAKER[t] });
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error("timeout")); } }, 30000);
  });
}
