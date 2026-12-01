/**
 * Persistance, deux moteurs avec la même interface (asynchrone) :
 *  - PostgreSQL si DATABASE_URL (ou NETLIFY_DATABASE_URL) est défini → production (Netlify DB / Neon, etc.) ;
 *  - sinon SQLite intégré à Node (node:sqlite) → développement local, tests, sans service externe.
 * Les requêtes s'écrivent avec des « ? » ; ils sont convertis en $1, $2… pour PostgreSQL.
 * Toutes les requêtes métier filtrent par parent_id / child_id (séparation stricte des comptes).
 */
import fs from "node:fs";
import path from "node:path";

export type Param = string | number | null;
export type Row = Record<string, string | number | null>;

const TABLES = (pg: boolean) => {
  const id = pg ? "BIGSERIAL PRIMARY KEY" : "INTEGER PRIMARY KEY AUTOINCREMENT";
  const real = pg ? "DOUBLE PRECISION" : "REAL";
  return `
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
  max_minutes INTEGER NOT NULL DEFAULT 30, allowed_start TEXT NOT NULL DEFAULT '06:00', allowed_end TEXT NOT NULL DEFAULT '22:00',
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
  id ${id}, child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL, skill_id TEXT NOT NULL, correct INTEGER NOT NULL, hints INTEGER NOT NULL, misconception TEXT, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS alerts (
  id ${id}, child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  category TEXT NOT NULL, excerpt TEXT NOT NULL, at TEXT NOT NULL, acknowledged INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ai_usage (
  id ${id}, child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  task TEXT NOT NULL, model TEXT NOT NULL, input_tokens INTEGER NOT NULL, output_tokens INTEGER NOT NULL,
  cost_usd ${real} NOT NULL, latency_ms INTEGER NOT NULL, outcome TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS study_plans (
  child_id TEXT PRIMARY KEY REFERENCES children(id) ON DELETE CASCADE, plan TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts_child ON attempts(child_id, at);
CREATE INDEX IF NOT EXISTS idx_usage_child ON ai_usage(child_id, at);
CREATE INDEX IF NOT EXISTS idx_sessions_child ON tutor_sessions(child_id, started_at);
CREATE TABLE IF NOT EXISTS migrations (id TEXT PRIMARY KEY);
-- Quotas des services gratuits épuisés (ex. voix : 10 phrases/jour/modèle) → date de fin, partagée entre instances.
CREATE TABLE IF NOT EXISTS quotas (model TEXT PRIMARY KEY, until TEXT NOT NULL);
-- Ancienne plage par défaut 08:00-20:00 trop étroite (enfant bloqué le matin) : 06:00-22:00,
-- appliqué une seule fois et seulement aux réglages jamais modifiés par le parent.
UPDATE child_settings SET allowed_start = '06:00', allowed_end = '22:00'
  WHERE allowed_start = '08:00' AND allowed_end = '20:00' AND NOT EXISTS (SELECT 1 FROM migrations WHERE id = 'hours_0622');
INSERT INTO migrations (id) VALUES ('hours_0622') ON CONFLICT DO NOTHING;
-- Enfants créés juste après (la base existante gardait l'ancienne valeur par défaut de colonne).
UPDATE child_settings SET allowed_start = '06:00', allowed_end = '22:00'
  WHERE allowed_start = '08:00' AND allowed_end = '20:00' AND NOT EXISTS (SELECT 1 FROM migrations WHERE id = 'hours_0622b');
INSERT INTO migrations (id) VALUES ('hours_0622b') ON CONFLICT DO NOTHING;
`;
};

interface Driver {
  get(sql: string, p: Param[]): Promise<Row | undefined>;
  all(sql: string, p: Param[]): Promise<Row[]>;
  run(sql: string, p: Param[]): Promise<void>;
  close(): Promise<void>;
  kind: "postgres" | "sqlite";
}

export const TABLES_SQLITE = () => TABLES(false);
export const databaseUrl = () => process.env.DATABASE_URL ?? process.env.NETLIFY_DATABASE_URL ?? "";

/** « ? » → « $1, $2… » (aucune requête du projet ne contient de « ? » dans une chaîne littérale). */
export function toPg(sql: string) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

async function postgres(url: string): Promise<Driver> {
  const { Pool } = await import("pg");
  const local = /localhost|127\.0\.0\.1|\/var\/run/.test(url);
  const pool = new Pool({ connectionString: url, max: Number(process.env.OSTAD_DB_POOL ?? 5), ssl: local ? undefined : { rejectUnauthorized: false }, idleTimeoutMillis: 10_000 });
  await pool.query(TABLES(true));
  return {
    kind: "postgres",
    get: async (s, p) => (await pool.query(toPg(s), p)).rows[0],
    all: async (s, p) => (await pool.query(toPg(s), p)).rows,
    run: async (s, p) => { await pool.query(toPg(s), p); },
    close: () => pool.end(),
  };
}

async function sqlite(): Promise<Driver> {
  const { DatabaseSync } = await import("node:sqlite");
  const file = process.env.OSTAD_DB_PATH ?? path.join(process.cwd(), "data", "ostad.sqlite");
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;" + TABLES(false));
  return {
    kind: "sqlite",
    get: async (s, p) => db.prepare(s).get(...p) as Row | undefined,
    all: async (s, p) => db.prepare(s).all(...p) as Row[],
    run: async (s, p) => { db.prepare(s).run(...p); },
    close: async () => db.close(),
  };
}

async function netlifyBlobs(): Promise<Driver> {
  const { getStore } = await import("@netlify/blobs");
  const { blobDriver } = await import("./blobDriver");
  // Le jeton d'accès au stockage expire : on reprend le magasin (et le jeton courant) à chaque opération
  // au lieu de garder celui du démarrage de l'instance.
  const fresh = () => getStore({ name: "ostad-db", consistency: "strong" });
  const store = {
    getMetadata: (k: string) => fresh().getMetadata(k),
    get: (k: string, o: { type: "arrayBuffer" }) => fresh().get(k, o),
    set: (k: string, data: ArrayBuffer, o: object) => fresh().set(k, data, o as never),
  };
  const d = await blobDriver(store as never, TABLES(false));
  return { ...d, kind: "sqlite" };
}

let driver: Promise<Driver> | null = null;
export function getDb(): Promise<Driver> {
  if (!driver) {
    const url = databaseUrl();
    const serverless = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL);
    const onNetlify = Boolean(process.env.NETLIFY || process.env.NETLIFY_BLOBS_CONTEXT || process.env.NETLIFY_PURGE_API_TOKEN || (process.env.AWS_LAMBDA_FUNCTION_NAME && !process.env.VERCEL));
    if (!url && onNetlify) {
      // Netlify sans base configurée : SQLite persisté dans Netlify Blobs (aucune configuration).
      driver = netlifyBlobs();
    } else if (!url && serverless) {
      driver = Promise.reject(new Error("Base de données non configurée : définissez DATABASE_URL (PostgreSQL) dans les variables d'environnement."));
    } else driver = url ? postgres(url) : sqlite();
    driver.catch(() => { driver = null; });
  }
  return driver;
}

/** Réinitialise la connexion (tests). */
export async function resetDbForTests() {
  if (driver) await (await driver).close().catch(() => {});
  driver = null;
}

export const q = {
  get: async (sql: string, ...p: Param[]) => (await getDb()).get(sql, p),
  all: async (sql: string, ...p: Param[]) => (await getDb()).all(sql, p),
  run: async (sql: string, ...p: Param[]) => (await getDb()).run(sql, p),
};
