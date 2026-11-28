// Voix neuronale Piper (open source, MIT) exécutée dans le navigateur : aucun service externe.
// Modèle fr_FR-upmc-medium (CC BY-SA 4.0) : voix « jessica » (Salma) et « pierre » (Amine).
import * as ort from "./ort/ort.wasm.min.mjs";
import { createPiperPhonemize } from "./phonemize.mjs";

const BASE = new URL("./", import.meta.url).href;
// Salma : modèle quantifié (22 Mo, fidèle à 0,99 pour cette voix) ; Amine : modèle complet (77 Mo).
const MODELS = { jessica: BASE + "fr_FR-upmc-medium-int8.onnx", pierre: BASE + "fr_FR-upmc-medium.onnx" };
const CONFIG = BASE + "fr_FR-upmc-medium.onnx.json";
const CACHE = "ostad-piper-v1";
ort.env.wasm.wasmPaths = BASE + "ort/";
ort.env.wasm.numThreads = 1;

const sessions = {}, loading = {};
let cfg = null;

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

function load(speaker) {
  loading[speaker] ??= (async () => {
    cfg ??= await (await fetch(CONFIG)).json();
    const buf = await fetchCached(MODELS[speaker], (loaded, total) => postMessage({ type: "progress", speaker, loaded, total }));
    sessions[speaker] = await ort.InferenceSession.create(buf, { executionProviders: ["wasm"] });
    postMessage({ type: "ready", speaker });
  })().catch((e) => { loading[speaker] = null; postMessage({ type: "error", speaker, error: String(e?.message ?? e) }); throw e; });
  return loading[speaker];
}

function phonemize(text) {
  return new Promise((resolve, reject) => {
    createPiperPhonemize({
      print: (line) => { try { resolve(JSON.parse(line).phoneme_ids); } catch (e) { reject(e); } },
      printErr: () => {},
      locateFile: (f) => BASE + (f.endsWith(".wasm") ? "piper_phonemize.wasm" : f.endsWith(".data") ? "piper_phonemize.data" : f),
    }).then((m) => m.callMain(["-l", cfg.espeak.voice, "--input", JSON.stringify([{ text }]), "--espeak_data", "/espeak-ng-data"])).catch(reject);
  });
}

async function synth(text, speaker) {
  await load(speaker);
  const session = sessions[speaker];
  const ids = await phonemize(text);
  const sid = cfg.speaker_id_map?.[speaker] ?? 0;
  const { noise_scale, length_scale, noise_w } = cfg.inference;
  const out = await session.run({
    input: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
    input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
    scales: new ort.Tensor("float32", Float32Array.from([noise_scale, length_scale * 1.05, noise_w]), [3]),
    sid: new ort.Tensor("int64", BigInt64Array.from([BigInt(sid)]), [1]),
  });
  return { pcm: out.output.data, rate: cfg.audio.sample_rate };
}

// Une seule inférence à la fois (même session ONNX) : les phrases préchargées passent en file.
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
