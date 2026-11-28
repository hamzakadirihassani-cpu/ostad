import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { TABLES_SQLITE } from "@/lib/db";

describe("plage horaire par défaut", () => {
  it("06:00-22:00 ; anciens réglages par défaut migrés une seule fois", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = OFF;");
    db.exec(TABLES_SQLITE().replace(/UPDATE child_settings[\s\S]*?ON CONFLICT DO NOTHING;/g, "")); // base « ancienne »
    db.exec("INSERT INTO child_settings (child_id, allowed_start, allowed_end) VALUES ('a','08:00','20:00'), ('b','09:00','18:00')");
    db.exec("INSERT INTO child_settings (child_id) VALUES ('c')");
    db.exec(TABLES_SQLITE()); // démarrage avec la nouvelle version
    const get = (id: string) => db.prepare("SELECT allowed_start s, allowed_end e FROM child_settings WHERE child_id = ?").get(id) as { s: string; e: string };
    expect(get("a")).toEqual({ s: "06:00", e: "22:00" }); // défaut jamais modifié → élargi
    expect(get("b")).toEqual({ s: "09:00", e: "18:00" }); // choix du parent conservé
    expect(get("c")).toEqual({ s: "06:00", e: "22:00" });
    db.exec("UPDATE child_settings SET allowed_start='08:00', allowed_end='20:00' WHERE child_id='a'"); // le parent choisit 8h-20h
    db.exec(TABLES_SQLITE()); // redémarrage
    expect(get("a")).toEqual({ s: "08:00", e: "20:00" }); // pas de nouvelle migration
  });
});
