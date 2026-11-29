import { NextResponse } from "next/server";
import { currentParentId, ownsChild } from "./auth";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const fail = (error: string, status = 400) => json({ error }, status);

export async function requireParent() {
  const id = await currentParentId();
  return id;
}
export async function requireChild(childId: string | null | undefined) {
  const parentId = await currentParentId();
  if (!parentId) return { error: fail("Non connecté", 401) } as const;
  if (!childId) return { error: fail("Enfant manquant") } as const;
  const child = await ownsChild(parentId, childId);
  if (!child) return { error: fail("Accès refusé", 403) } as const;
  return { parentId, child: { id: String(child.id), name: String(child.display_name), grade: Number(child.grade), lang: String(child.lang) } } as const;
}

/** Limitation de débit simple en mémoire (par clé). À remplacer par Redis en multi-instance. */
const buckets = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) { buckets.set(key, { n: 1, reset: now + windowMs }); return true; }
  b.n++;
  return b.n <= max;
}

/** URL absolue de redirection, à partir de l'adresse réellement demandée (Host), pas de l'adresse d'écoute du serveur. */
export function absUrl(req: Request, path: string): URL {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
  return new URL(path, host ? `${proto}://${host}` : req.url);
}
