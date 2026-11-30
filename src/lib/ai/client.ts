/**
 * Point d'appel unique vers un LLM, indépendant du fournisseur.
 * Fournisseur choisi par OSTAD_AI_PROVIDER = "gemini" | "anthropic"
 * (par défaut : gemini si GEMINI_API_KEY est défini, sinon anthropic si ANTHROPIC_API_KEY l'est).
 * Sans clé, `isAiEnabled()` est faux et l'application fonctionne en mode déterministe.
 */
import Anthropic from "@anthropic-ai/sdk";
import { costUsd, modelFor, type AiTask } from "./models";
import { callGemini } from "./gemini";

export type Provider = "anthropic" | "gemini";

export function activeProvider(): Provider | null {
  const env = process.env;
  if (env.OSTAD_AI_DISABLED === "1") return null;
  const wanted = env.OSTAD_AI_PROVIDER as Provider | undefined;
  if (wanted === "gemini") return env.GEMINI_API_KEY ? "gemini" : null;
  if (wanted === "anthropic") return env.ANTHROPIC_API_KEY ? "anthropic" : null;
  if (env.GEMINI_API_KEY) return "gemini";
  if (env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}
export function isAiEnabled() {
  return activeProvider() !== null;
}

export interface AiInput {
  text: string;
  image?: { base64: string; mediaType: "image/jpeg" | "image/png" | "image/webp" };
}

export interface AiResult {
  text: string;
  model: string;
  provider: Provider;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  refused: boolean;
}

export interface CallOpts { maxTokens?: number; jsonSchema?: Record<string, unknown> }

/** Modèles en dépassement de quota (429) → date de fin d'attente. */
const quotaUntil = new Map<string, number>();

export async function callModel(task: AiTask, system: string, input: AiInput, opts: CallOpts = {}): Promise<AiResult> {
  const provider = activeProvider();
  if (!provider) throw new Error("Aucun fournisseur IA configuré");
  const model = modelFor(task, provider);
  const t0 = Date.now();
  if (provider === "gemini") {
    // Modèle principal, puis modèle de secours si surcharge (429/503) ou délai dépassé.
    const fallback = process.env.OSTAD_GEMINI_FALLBACK_MODEL ?? "gemini-3.5-flash-lite";
    let lastErr: unknown;
    for (const m of fallback && fallback !== model ? [model, fallback] : [model]) {
      // Quota dépassé récemment sur ce modèle : on ne perd pas de temps à rappeler (réponse fixe immédiate).
      if ((quotaUntil.get(m) ?? 0) > Date.now()) { lastErr = new Error(`429 quota (attente) ${m}`); continue; }
      try {
        const r = await callGemini(m, system, input, opts);
        return { ...r, model: m, provider, costUsd: costUsd(m, r.inputTokens, r.outputTokens), latencyMs: Date.now() - t0 };
      } catch (e) {
        lastErr = e;
        const msg = String((e as Error).message);
        if (/429|RESOURCE_EXHAUSTED/.test(msg)) quotaUntil.set(m, Date.now() + Math.min(60, Number(msg.match(/retry in ([\d.]+)s/)?.[1] ?? 20)) * 1000);
        if (!/aborted|429|503|500|UNAVAILABLE|RESOURCE_EXHAUSTED/.test(msg)) throw e;
      }
    }
    throw lastErr;
  }
  return callAnthropic(model, system, input, opts, t0);
}

let client: Anthropic | null = null;
async function callAnthropic(model: string, system: string, input: AiInput, opts: CallOpts, t0: number): Promise<AiResult> {
  client ??= new Anthropic({ maxRetries: 2, timeout: 30_000 });
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (input.image) content.push({ type: "image", source: { type: "base64", media_type: input.image.mediaType, data: input.image.base64 } });
  content.push({ type: "text", text: input.text });
  const hasFallback = model.startsWith("claude-opus-5") || model.startsWith("claude-sonnet-5-5") || model.startsWith("claude-fable");
  const res = await client.beta.messages.create({
    model,
    max_tokens: opts.maxTokens ?? 2000,
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content }],
    output_config: { effort: "low", ...(opts.jsonSchema ? { format: { type: "json_schema", schema: opts.jsonSchema } } : {}) },
    ...(hasFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  });
  const text = res.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
  const inTok = res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) * 0.1 + (res.usage.cache_creation_input_tokens ?? 0) * 1.25;
  return {
    text, model: res.model, provider: "anthropic",
    inputTokens: Math.round(inTok), outputTokens: res.usage.output_tokens,
    costUsd: costUsd(model, inTok, res.usage.output_tokens), latencyMs: Date.now() - t0,
    refused: res.stop_reason === "refusal",
  };
}
