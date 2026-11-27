/**
 * Persistance. Implémentation par défaut : SQLite intégré à Node (node:sqlite), zéro service externe.
 * Le schéma est volontairement compatible PostgreSQL (types simples, JSON en TEXT) :
 * la migration vers PostgreSQL/pgvector est prévue dans ARCHITECTURE.md.
 * Toutes les requêtes métier filtrent par parent_id (séparation stricte des comptes).
 */
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

let db: DatabaseSync | null = null;

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS parents (
  id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL,
  consent_at TEXT NOT NULL, consent_version TEXT NOT NULL, created_at TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'trial', trial_ends_at TEXT
);
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY, parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE, expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS children (
  id TEXT PRIMARY KEY, parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL, grade INTEGER NOT NULL, lang TEXT NOT NULL DEFAULT 'fr', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS child_settings (
  child_id TEXT PRIMARY KEY REFERENCES children(id) ON DELETE CASCADE,
  max_minutes INTEGER NOT NULL DEFAULT 30, allowed_start TEXT NOT NULL DEFAULT '08:00', allowed_end TEXT NOT NULL DEFAULT '20:00',
  weekly_goal_minutes INTEGER NOT NULL DEFAULT 90, priority_subjects TEXT NOT NULL DEFAULT '["math"]', ai_enabled INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS skill_states (
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE, skill_id TEXT NOT NULL, state TEXT NOT NULL,
  PRIMARY KEY (child_id, skill_id)
);
CREATE TABLE IF NOT EXISTS tutor_sessions (
  id TEXT PRIMARY KEY, child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE, mode TEXT NOT NULL,
  state TEXT NOT NULL, started_at TEXT NOT NULL, ended_at TEXT, summary TEXT
);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL, skill_id TEXT NOT NULL, correct INTEGER NOT NULL, hints INTEGER NOT NULL, misconception TEXT, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  category TEXT NOT NULL, excerpt TEXT NOT NULL, at TEXT NOT NULL, acknowledged INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ai_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT, child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  task TEXT NOT NULL, model TEXT NOT NULL, input_tokens INTEGER NOT NULL, output_tokens INTEGER NOT NULL,
  cost_usd REAL NOT NULL, latency_ms INTEGER NOT NULL, outcome TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS study_plans (
  child_id TEXT PRIMARY KEY REFERENCES children(id) ON DELETE CASCADE, plan TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts_child ON attempts(child_id, at);
CREATE INDEX IF NOT EXISTS idx_usage_child ON ai_usage(child_id, at);
`;

export function getDb(): DatabaseSync {
  if (db) return db;
  const file = process.env.OSTAD_DB_PATH ?? path.join(process.cwd(), "data", "ostad.sqlite");
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec(SCHEMA);
  return db;
}

/** Réinitialise la connexion (tests). */
export function resetDbForTests() {
  db?.close();
  db = null;
}

export type Row = Record<string, string | number | null>;
export const q = {
  get: (sql: string, ...p: (string | number | null)[]) => getDb().prepare(sql).get(...p) as Row | undefined,
  all: (sql: string, ...p: (string | number | null)[]) => getDb().prepare(sql).all(...p) as Row[],
  run: (sql: string, ...p: (string | number | null)[]) => getDb().prepare(sql).run(...p),
};
