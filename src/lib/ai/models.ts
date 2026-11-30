/**
 * Routage des modèles et tarifs (USD / million de tokens).
 * Tarifs Anthropic relevés le 2026-11-27. Tarifs Gemini NON vérifiés : à renseigner
 * via OSTAD_PRICE_IN / OSTAD_PRICE_OUT (sinon coût enregistré = 0, tokens conservés).
 */
import type { Provider } from "./client";

export type AiTask = "free_question" | "converse" | "rephrase" | "homework_vision";

export const PRICES: Record<string, { in: number; out: number }> = {
  "claude-opus-5-5": { in: 4, out: 20 },
  "claude-sonnet-5-5": { in: 2, out: 10 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5 },
};

export function modelFor(task: AiTask, provider: Provider = "anthropic"): string {
  const env = process.env;
  if (provider === "gemini") {
    return task === "homework_vision" ? (env.OSTAD_GEMINI_MODEL_VISION ?? env.OSTAD_GEMINI_MODEL ?? "gemini-3.5-flash") : (env.OSTAD_GEMINI_MODEL ?? "gemini-3.5-flash");
  }
  return task === "homework_vision" ? (env.OSTAD_MODEL_VISION ?? "claude-opus-5-5") : (env.OSTAD_MODEL_CHAT ?? "claude-opus-5-5");
}

export function costUsd(model: string, input: number, output: number): number {
  const envIn = Number(process.env.OSTAD_PRICE_IN), envOut = Number(process.env.OSTAD_PRICE_OUT);
  const p = PRICES[model] ?? (envIn >= 0 && envOut >= 0 && process.env.OSTAD_PRICE_IN ? { in: envIn, out: envOut } : null);
  if (!p) return 0;
  return (input * p.in + output * p.out) / 1_000_000;
}

/** Budget IA journalier par enfant (USD). Au-delà, le tuteur passe en mode 100 % déterministe. */
export const DAILY_BUDGET_USD = Number(process.env.OSTAD_DAILY_BUDGET_USD ?? "0.05");
