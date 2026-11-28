import { describe, it, expect } from "vitest";
import os from "node:os";
import path from "node:path";
import { blobDriver, type BlobStoreLike } from "@/lib/db/blobDriver";
import { TABLES_SQLITE } from "@/lib/db";

/** Faux magasin Netlify Blobs fidèle aux écritures conditionnelles (ETag). */
function memoryStore(): BlobStoreLike & { writes: number } {
  let data: ArrayBuffer | null = null, etag: string | undefined, n = 0;
  return {
    writes: 0,
    async getMetadata() { return data ? { etag } : null; },
    async getWithMetadata() { return data ? { data: data.slice(0), etag } : null; },
    async set(_k, d, o) {
      if ("onlyIfNew" in o && data) return { modified: false };
      if ("onlyIfMatch" in o && o.onlyIfMatch !== etag) return { modified: false };
      data = d.slice(0); etag = `e${++n}`; this.writes++;
      return { modified: true, etag };
    },
  };
}
const tmp = (n: string) => path.join(os.tmpdir(), `blobtest-${Date.now()}-${n}.sqlite`);

describe("stockage SQLite dans Netlify Blobs", () => {
  it("les données survivent à un redémarrage (nouvelle instance)", async () => {
    const store = memoryStore();
    const a = await blobDriver(store, TABLES_SQLITE(), tmp("a"));
    await a.run("INSERT INTO parents (id, email, pass_hash, consent_at, consent_version, created_at) VALUES (?,?,?,?,?,?)", ["p1", "x@y.z", "h", "t", "v", "t"]);
    const b = await blobDriver(store, TABLES_SQLITE(), tmp("b"));
    expect((await b.get("SELECT email FROM parents WHERE id = ?", ["p1"]))?.email).toBe("x@y.z");
  });

  it("écritures concurrentes de deux instances : rien n'est perdu", async () => {
    const store = memoryStore();
    const a = await blobDriver(store, TABLES_SQLITE(), tmp("c"));
    const b = await blobDriver(store, TABLES_SQLITE(), tmp("d"));
    await a.run("INSERT INTO parents (id, email, pass_hash, consent_at, consent_version, created_at) VALUES (?,?,?,?,?,?)", ["p0", "init@y.z", "h", "t", "v", "t"]);
    await Promise.all(Array.from({ length: 10 }, (_, i) => (i % 2 ? a : b).run("INSERT INTO parents (id, email, pass_hash, consent_at, consent_version, created_at) VALUES (?,?,?,?,?,?)", [`p${i + 1}`, `${i}@y.z`, "h", "t", "v", "t"])));
    const c = await blobDriver(store, TABLES_SQLITE(), tmp("e"));
    expect(Number((await c.get("SELECT COUNT(*) AS n FROM parents", []))?.n)).toBe(11);
  });
});
