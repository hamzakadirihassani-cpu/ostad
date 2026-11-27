/**
 * Accès au LLM (Anthropic, SDK officiel). Si aucune clé n'est configurée,
 * `isAiEnabled()` est faux et l'application fonctionne en mode déterministe :
 * le cours, les exercices, le diagnostic et le suivi ne dépendent pas du LLM.
 */
import Anthropic from "@anthropic-ai/sdk";
import { costUsd, modelFor, type AiTask } from "./models";

let client: Anthropic | null = null;
export function isAiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY) && process.env.OSTAD_AI_DISABLED !== "1";
}
function getClient() {
  if (!client) client = new Anthropic({ maxRetries: 2, timeout: 30_000 });
  return client;
}

export interface AiResult {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  refused: boolean;
}

type Content = Anthropic.Beta.BetaContentBlockParam[];

export async function callModel(task: AiTask, system: string, user: string | Content, opts: { maxTokens?: number; jsonSchema?: Record<string, unknown> } = {}): Promise<AiResult> {
  const model = modelFor(task);
  const t0 = Date.now();
  const hasFallback = model.startsWith("claude-opus-5") || model.startsWith("claude-sonnet-5-5") || model.startsWith("claude-fable");
  const res = await getClient().beta.messages.create({
    model,
    max_tokens: opts.maxTokens ?? 2000,
    // Prompt système stable et mis en cache (préfixe identique entre requêtes).
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: user }],
    output_config: { effort: "low", ...(opts.jsonSchema ? { format: { type: "json_schema", schema: opts.jsonSchema } } : {}) },
    ...(hasFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  });
  const text = res.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
  const input = res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) * 0.1 + (res.usage.cache_creation_input_tokens ?? 0) * 1.25;
  return {
    text,
    model: res.model,
    inputTokens: Math.round(input),
    outputTokens: res.usage.output_tokens,
    costUsd: costUsd(model, input, res.usage.output_tokens),
    latencyMs: Date.now() - t0,
    refused: res.stop_reason === "refusal",
  };
}
