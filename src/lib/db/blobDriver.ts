/**
 * Moteur « SQLite persistant dans Netlify Blobs » : aucune configuration nécessaire sur Netlify.
 * - La base SQLite est un fichier dans /tmp ; sa copie de référence est un blob (« db »).
 * - Lecture : on recharge la copie de référence si son ETag a changé.
 * - Écriture : on applique la requête puis on publie le fichier avec une écriture conditionnelle
 *   (onlyIfMatch). En cas d'écriture concurrente d'une autre instance, on recharge et on rejoue
 *   la requête : aucune donnée n'est perdue.
 * Adapté au lancement (faible à moyen trafic) ; pour une forte charge, définir DATABASE_URL (PostgreSQL).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface BlobStoreLike {
  getMetadata(key: string): Promise<{ etag?: string } | null>;
  get(key: string, opts: { type: "arrayBuffer" }): Promise<ArrayBuffer | null>;
  set(key: string, data: ArrayBuffer, opts: { onlyIfMatch: string } | { onlyIfNew: boolean }): Promise<{ modified: boolean; etag?: string }>;
}

type Param = string | number | null;
type Row = Record<string, string | number | null>;
type Db = { prepare(s: string): { get(...p: Param[]): unknown; all(...p: Param[]): unknown[]; run(...p: Param[]): unknown }; exec(s: string): void; close(): void };

export async function blobDriver(store: BlobStoreLike, schema: string, file = path.join(os.tmpdir(), `ostad-${process.pid}-${Math.random().toString(36).slice(2)}.sqlite`)) {
  const { DatabaseSync } = await import("node:sqlite");
  let db: Db | null = null;
  let etag: string | undefined;
  let lock: Promise<unknown> = Promise.resolve();
  const KEY = "db";

  const open = () => {
    db?.close();
    db = new DatabaseSync(file) as unknown as Db;
    db.exec("PRAGMA journal_mode = DELETE; PRAGMA foreign_keys = ON;" + schema);
  };
  // NB : getWithMetadata ne répond pas sur une clé absente → on lit d'abord les métadonnées.
  const reload = async (meta: { etag?: string } | null) => {
    const data = meta ? await store.get(KEY, { type: "arrayBuffer" }) : null;
    db?.close(); db = null;
    if (data) fs.writeFileSync(file, Buffer.from(data)); else if (fs.existsSync(file)) fs.rmSync(file);
    etag = data ? meta?.etag : undefined;
    open();
  };
  const sync = async () => {
    const meta = await store.getMetadata(KEY);
    if (!db || (meta?.etag ?? undefined) !== etag) await reload(meta);
  };
  /** Exécution sérialisée dans cette instance (évite les entrelacements). */
  const serial = <T,>(fn: () => Promise<T>): Promise<T> => {
    const next = lock.then(fn, fn);
    lock = next.catch(() => {});
    return next;
  };

  return {
    kind: "sqlite" as const,
    get: (s: string, p: Param[]) => serial(async () => { await sync(); return db!.prepare(s).get(...p) as Row | undefined; }),
    all: (s: string, p: Param[]) => serial(async () => { await sync(); return db!.prepare(s).all(...p) as Row[]; }),
    run: (s: string, p: Param[]) => serial(async () => {
      for (let attempt = 0; attempt < 8; attempt++) {
        await sync();
        db!.prepare(s).run(...p);
        const bytes = fs.readFileSync(file);
        const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        const res = await store.set(KEY, ab, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
        if (res.modified) { etag = res.etag; return; }
        await reload(await store.getMetadata(KEY)); // une autre instance a écrit entre-temps : on rejoue sur la version à jour
        await new Promise((r) => setTimeout(r, 20 * (attempt + 1)));
      }
      throw new Error("Base occupée, réessayez");
    }),
    close: async () => { db?.close(); db = null; },
  };
}
