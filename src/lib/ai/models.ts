/**
 * Routage des modèles et tarifs (USD / million de tokens, tarifs publics Anthropic
 * relevés le 2026-11-27 — à re-vérifier avant toute facturation).
 * Les modèles sont configurables par variables d'environnement : aucun fournisseur n'est imposé.
 */
export type AiTask = "free_question" | "rephrase" | "homework_vision";

export const PRICES: Record<string, { in: number; out: number }> = {
  "claude-opus-5-5": { in: 4, out: 20 },
  "claude-sonnet-5-5": { in: 2, out: 10 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5 },
};

export function modelFor(task: AiTask): string {
  const env = process.env;
  switch (task) {
    case "homework_vision":
      return env.OSTAD_MODEL_VISION ?? "claude-opus-5-5";
    case "free_question":
    case "rephrase":
      return env.OSTAD_MODEL_CHAT ?? "claude-opus-5-5";
  }
}

export function costUsd(model: string, input: number, output: number): number {
  const p = PRICES[model];
  if (!p) return 0;
  return (input * p.in + output * p.out) / 1_000_000;
}

/** Budget IA journalier par enfant (USD). Au-delà, le tuteur passe en mode 100 % déterministe. */
export const DAILY_BUDGET_USD = Number(process.env.OSTAD_DAILY_BUDGET_USD ?? "0.05");
