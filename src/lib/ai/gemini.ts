/**
 * Fournisseur Google Gemini via l'API REST generateContent (aucune dépendance).
 * Clé : GEMINI_API_KEY (en-tête x-goog-api-key). Jamais journalisée.
 */
import type { AiInput, CallOpts } from "./client";

const BASE = process.env.GEMINI_API_BASE ?? "https://generativelanguage.googleapis.com/v1beta";

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
  error?: { code: number; message: string; status: string };
}

export async function callGemini(model: string, system: string, input: AiInput, opts: CallOpts) {
  const parts: Record<string, unknown>[] = [];
  if (input.image) parts.push({ inline_data: { mime_type: input.image.mediaType, data: input.image.base64 } });
  parts.push({ text: input.text });
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts }],
    generationConfig: {
      maxOutputTokens: opts.maxTokens ?? 2000,
      // Réflexion interne réduite : réponses courtes pour enfants, latence et coût plus bas.
      ...(model.startsWith("gemini-3") ? { thinkingConfig: { thinkingLevel: process.env.OSTAD_GEMINI_THINKING ?? "low" } } : {}),
      ...(opts.jsonSchema ? { responseMimeType: "application/json", responseJsonSchema: opts.jsonSchema } : {}),
    },
    // Seuil moyen : le seuil bas bloquait des félicitations anodines ; notre filtre (guard + safety) contrôle ensuite chaque texte.
    safetySettings: ["HARM_CATEGORY_HARASSMENT", "HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_DANGEROUS_CONTENT"].map((category) => ({ category, threshold: "BLOCK_MEDIUM_AND_ABOVE" })),
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Number(process.env.OSTAD_AI_TIMEOUT_MS ?? 10_000));
  try {
    const res = await fetch(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const data = (await res.json().catch(() => ({}))) as GeminiResponse;
    if (!res.ok) {
      const retry = data.error?.message?.match(/retry in ([\d.]+)s/)?.[0] ?? "";
      throw new Error(`Gemini ${res.status} ${data.error?.status ?? ""} ${retry}: ${data.error?.message ?? "erreur"}`.slice(0, 300));
    }
    const cand = data.candidates?.[0];
    if (process.env.DEBUG_GEMINI) console.log("GEMINI", model, cand?.finishReason, JSON.stringify(data.promptFeedback), JSON.stringify(cand?.content)?.slice(0, 200));
    const text = (cand?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim();
    const u = data.usageMetadata ?? {};
    return {
      text,
      inputTokens: u.promptTokenCount ?? 0,
      outputTokens: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
      refused: Boolean(data.promptFeedback?.blockReason) || cand?.finishReason === "SAFETY" || cand?.finishReason === "PROHIBITED_CONTENT",
    };
  } finally {
    clearTimeout(timer);
  }
}
