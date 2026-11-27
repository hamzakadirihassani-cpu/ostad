import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { q } from "./db";

const COOKIE = "ostad_session";
export const CONSENT_VERSION = "2026-11-27";

export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [, saltHex, hashHex] = stored.split("$");
  const hash = crypto.scryptSync(pw, Buffer.from(saltHex, "hex"), 64, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, "hex"));
}
const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export const newId = () => crypto.randomUUID();

export async function createParent(email: string, password: string): Promise<{ id: string } | { error: string }> {
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { error: "E-mail invalide" };
  if (password.length < 10) return { error: "Mot de passe : 10 caractères minimum" };
  if (await q.get("SELECT id FROM parents WHERE email = ?", e)) return { error: "Compte déjà existant" };
  const id = newId();
  const now = new Date();
  const trial = new Date(now.getTime() + 14 * 86400000).toISOString();
  await q.run("INSERT INTO parents (id, email, pass_hash, consent_at, consent_version, created_at, trial_ends_at) VALUES (?,?,?,?,?,?,?)", id, e, hashPassword(password), now.toISOString(), CONSENT_VERSION, now.toISOString(), trial);
  return { id };
}

export async function login(email: string, password: string): Promise<string | null> {
  const row = await q.get("SELECT id, pass_hash FROM parents WHERE email = ?", email.trim().toLowerCase());
  if (!row || !verifyPassword(password, String(row.pass_hash))) return null;
  return String(row.id);
}

export async function startAuthSession(parentId: string) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + 30 * 86400000);
  await q.run("INSERT INTO auth_sessions (token_hash, parent_id, expires_at) VALUES (?,?,?)", sha(token), parentId, expires.toISOString());
  // Cookie « Secure » seulement en HTTPS (sinon refusé en http://192.168.x.x et la connexion boucle).
  const h = await headers();
  const secure = (h.get("x-forwarded-proto") ?? "").split(",")[0].trim() === "https";
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure, path: "/", expires });
}

export async function endAuthSession() {
  const jar = await cookies();
  const tok = jar.get(COOKIE)?.value;
  if (tok) await q.run("DELETE FROM auth_sessions WHERE token_hash = ?", sha(tok));
  jar.delete(COOKIE);
}

export async function currentParentId(): Promise<string | null> {
  const tok = (await cookies()).get(COOKIE)?.value;
  if (!tok) return null;
  const row = await q.get("SELECT parent_id, expires_at FROM auth_sessions WHERE token_hash = ?", sha(tok));
  if (!row || new Date(String(row.expires_at)) < new Date()) return null;
  return String(row.parent_id);
}

/** Vérifie que l'enfant appartient bien au parent connecté. */
export async function ownsChild(parentId: string, childId: string) {
  return q.get("SELECT id, display_name, grade, lang FROM children WHERE id = ? AND parent_id = ?", childId, parentId);
}
