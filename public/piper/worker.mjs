// Voix naturelle Piper (open source, MIT) exécutée dans le navigateur : aucun service externe.
// Salma : modèle fr_FR-siwis-medium (CC BY 4.0). Amine : fr_FR-upmc-medium, voix « pierre » (CC BY-SA 4.0).
// Lecture « humaine » : une phrase à la fois, réglages selon le type de phrase, vraies pauses, volume régulier.
import * as ort from "./ort/ort.wasm.min.mjs";
import { createPiperPhonemize } from "./phonemize.mjs";

const BASE = new URL("./", import.meta.url).href;
const VOICES = {
  salma: { model: BASE + "fr_FR-siwis-medium.onnx", config: BASE + "fr_FR-siwis-medium.onnx.json", sid: null },
  amine: { model: BASE + "fr_FR-upmc-medium.onnx", config: BASE + "fr_FR-upmc-medium.onnx.json", sid: 1 },
};
const CACHE = "ostad-piper-v2";
ort.env.wasm.wasmPaths = BASE + "ort/";
ort.env.wasm.numThreads = 1;
caches.delete("ostad-piper-v1").catch(() => {}); // ancienne voix : libère la place

const sessions = {}, configs = {}, loading = {};

async function fetchCached(url, onProgress) {
  let cache = null;
  try { cache = await caches.open(CACHE); const hit = await cache.match(url); if (hit) return await hit.arrayBuffer(); } catch { /* Cache Storage indisponible */ }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  const total = Number(res.headers.get("Content-Length") ?? 0);
  const reader = res.body.getReader(); const parts = []; let loaded = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); loaded += value.length; onProgress?.(loaded, total); }
  const blob = new Blob(parts);
  try { await cache?.put(url, new Response(blob, { headers: { "Content-Type": "application/octet-stream" } })); } catch { /* quota */ }
  return await blob.arrayBuffer();
}

function load(teacher) {
  const v = VOICES[teacher];
  loading[teacher] ??= (async () => {
    configs[teacher] ??= await (await fetch(v.config)).json();
    const buf = await fetchCached(v.model, (loaded, total) => postMessage({ type: "progress", speaker: teacher, loaded, total }));
    sessions[teacher] = await ort.InferenceSession.create(buf, { executionProviders: ["wasm"] });
    postMessage({ type: "ready", speaker: teacher });
  })().catch((e) => { loading[teacher] = null; postMessage({ type: "error", speaker: teacher, error: String(e?.message ?? e) }); throw e; });
  return loading[teacher];
}

function phonemize(text, voice) {
  return new Promise((resolve, reject) => {
    createPiperPhonemize({
      print: (line) => { try { resolve(JSON.parse(line).phoneme_ids); } catch (e) { reject(e); } },
      printErr: () => {},
      locateFile: (f) => BASE + (f.endsWith(".wasm") ? "piper_phonemize.wasm" : f.endsWith(".data") ? "piper_phonemize.data" : f),
    }).then((m) => m.callMain(["-l", voice, "--input", JSON.stringify([{ text }]), "--espeak_data", "/espeak-ng-data"])).catch(reject);
  });
}

/** Découpe en phrases (et en propositions longues après « : » / « ; »), ponctuation conservée. */
export function sentences(text) {
  const out = (text.match(/[^.!?:;]+(?:[.!?:;]+|$)/g) ?? [text]).map((s) => s.trim()).filter(Boolean);
  return out.length ? out : [text];
}
/** Réglages par type de phrase : questions posées plus lentement, exclamations plus vivantes. */
function style(s) {
  if (/\?$/.test(s)) return { ns: 0.7, ls: 1.12, nw: 0.85, pause: 0.5 };
  if (/!$/.test(s)) return { ns: 0.78, ls: 1.02, nw: 0.9, pause: 0.38 };
  if (/[:;]$/.test(s)) return { ns: 0.667, ls: 1.08, nw: 0.8, pause: 0.28 };
  return { ns: 0.667, ls: 1.08, nw: 0.8, pause: 0.38 };
}
function trim(a, rate) {
  const th = 0.012, keep = Math.round(rate * 0.035);
  let s = 0, e = a.length - 1;
  while (s < a.length && Math.abs(a[s]) < th) s++;
  while (e > s && Math.abs(a[e]) < th) e--;
  return a.subarray(Math.max(0, s - keep), Math.min(a.length, e + keep));
}

async function synth(text, teacher) {
  await load(teacher);
  const v = VOICES[teacher], cfg = configs[teacher], session = sessions[teacher], rate = cfg.audio.sample_rate;
  const parts = [];
  const list = sentences(text);
  for (const [i, s] of list.entries()) {
    const st = style(s);
    const ids = await phonemize(s, cfg.espeak.voice);
    const feeds = {
      input: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
      input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
      scales: new ort.Tensor("float32", Float32Array.from([st.ns, st.ls, st.nw]), [3]),
    };
    if (v.sid !== null) feeds.sid = new ort.Tensor("int64", BigInt64Array.from([BigInt(v.sid)]), [1]);
    const out = await session.run(feeds);
    parts.push(trim(out.output.data, rate));
    if (i < list.length - 1) parts.push(new Float32Array(Math.round(rate * st.pause)));
  }
  const n = parts.reduce((x, p) => x + p.length, 0), pcm = new Float32Array(n);
  let o = 0; for (const p of parts) { pcm.set(p, o); o += p.length; }
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  const g = 0.85 / (peak || 1), fade = Math.min(n >> 1, Math.round(rate * 0.012));
  for (let i = 0; i < n; i++) pcm[i] *= g * (i < fade ? i / fade : i > n - fade ? (n - i) / fade : 1);
  return { pcm, rate };
}

// Une seule inférence à la fois : les phrases préchargées passent en file.
let chain = Promise.resolve();
self.onmessage = async (e) => {
  const { id, type, text, speaker } = e.data;
  try {
    if (type === "load") { await load(speaker); return; }
    if (type === "synth") {
      const job = chain.then(async () => { const t0 = performance.now(); const { pcm, rate } = await synth(text, speaker); postMessage({ id, type: "audio", pcm, rate, ms: performance.now() - t0 }, [pcm.buffer]); });
      chain = job.catch(() => {});
      await job;
    }
  } catch (err) { postMessage({ id, type: "error", error: String(err?.message ?? err) }); }
};
