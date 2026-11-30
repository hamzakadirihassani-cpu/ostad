import { describe, it, expect, beforeAll } from "vitest";
process.env.OSTAD_DB_PATH = ":memory:";
delete process.env.ANTHROPIC_API_KEY;
import { q } from "@/lib/db";
import { createParent, verifyPassword, hashPassword } from "@/lib/auth";
import { tutorTurn, childReport, exportFamily, deleteFamily, startHomework, loadModel } from "@/lib/service";
import { independentSolve, type Answer } from "@/engine/exercises";

let parentId = "", childId = "c1", otherChild = "c2";
const fmt = (a: Answer) => a.kind === "integer" ? String(a.value) : a.kind === "qr" ? `${a.quotient} reste ${a.remainder}` : a.kind === "fraction" ? `${a.num}/${a.den}` : String(a.value);

beforeAll(async () => {
  const p = await createParent("parent@example.org", "motdepasse-solide");
  if ("error" in p) throw new Error(p.error);
  parentId = p.id;
  const p2 = (await createParent("autre@example.org", "motdepasse-solide")) as { id: string };
  await q.run("INSERT INTO children (id, parent_id, display_name, grade, lang, created_at) VALUES (?,?,?,?,?,?)", childId, parentId, "Yasmine", 3, "fr", new Date().toISOString());
  await q.run("INSERT INTO children (id, parent_id, display_name, grade, lang, created_at) VALUES (?,?,?,?,?,?)", otherChild, p2.id, "Adam", 2, "ar", new Date().toISOString());
});

describe("comptes", () => {
  it("mot de passe haché (scrypt), vérification", async () => {
    const h = hashPassword("abcdefghijk");
    expect(h).not.toContain("abcdefghijk");
    expect(verifyPassword("abcdefghijk", h)).toBe(true);
    expect(verifyPassword("mauvais-mdp", h)).toBe(false);
  });
  it("refuse mot de passe faible et doublon", async () => {
    expect(await createParent("x@y.fr", "court")).toHaveProperty("error");
    expect(await createParent("parent@example.org", "motdepasse-solide")).toHaveProperty("error");
  });
});

describe("séance persistée de bout en bout (sans IA)", () => {
  it("démarre, répond, persiste maîtrise et tentatives", async () => {
    const start = await tutorTurn({ childId, grade: 3, mode: "lesson", lang: "fr", action: { type: "start" } });
    expect(start.messages.at(-1)!.kind).toBe("exercise");
    let sid = start.sessionId;
    for (let i = 0; i < 6; i++) {
      const row = await q.get("SELECT state FROM tutor_sessions WHERE id = ?", sid)!;
      const ex = JSON.parse(String(row!.state)).exercise;
      const r = await tutorTurn({ childId, sessionId: sid, grade: 3, action: { type: "message", text: fmt(independentSolve(ex.generator, ex.data)!) } });
      sid = r.sessionId;
    }
    expect(Object.keys(await loadModel(childId)).length).toBeGreaterThan(0);
    const rep = await childReport(childId);
    expect(rep.results.total).toBe(6);
    expect(rep.results.correct).toBe(6);
  });

  it("question libre sans IA : réponse déterministe tirée de la base vérifiée", async () => {
    const s = await tutorTurn({ childId, grade: 3, action: { type: "start" } });
    const r = await tutorTurn({ childId, sessionId: s.sessionId, grade: 3, action: { type: "message", text: "pourquoi on commence par les dizaines ?" } });
    expect(r.aiUsed).toBe(false);
    expect(r.messages[1].text.length).toBeGreaterThan(20);
  });

  it("situation préoccupante : réponse fixe + alerte parent, pas d'IA", async () => {
    const s = await tutorTurn({ childId, grade: 3, action: { type: "start" } });
    const r = await tutorTurn({ childId, sessionId: s.sessionId, grade: 3, action: { type: "message", text: "on me frappe à la maison" } });
    expect(r.alert).toBe("abuse");
    expect(r.messages[1].text).toMatch(/adulte/);
    expect((await childReport(childId)).alerts.length).toBe(1);
  });

  it("donnée personnelle : masquée et non stockée en clair", async () => {
    const s = await tutorTurn({ childId, grade: 3, action: { type: "start" } });
    const r = await tutorTurn({ childId, sessionId: s.sessionId, grade: 3, action: { type: "message", text: "mon numéro est 0612345678" } });
    expect(r.messages[0].text).not.toContain("0612345678");
    const dump = JSON.stringify(await q.all("SELECT * FROM tutor_sessions")) + JSON.stringify(await q.all("SELECT * FROM alerts"));
    expect(dump).not.toContain("0612345678");
  });

  it("aide aux devoirs saisie : exercice vérifié, guidage sans donner la réponse", async () => {
    const r = await startHomework(childId, 3, "fr", { text: "38 ÷ 5", operation: "/", a: 38, b: 5 });
    expect("error" in r).toBe(false);
    const out = r as Exclude<typeof r, { error: string }>;
    expect(out.messages.map((m) => m.text).join(" ")).not.toMatch(/7 reste 3/);
    expect(out.exerciseKind).toBe("qr");
  });

  it("une session d'un autre enfant n'est pas accessible", async () => {
    const s = await tutorTurn({ childId, grade: 3, action: { type: "start" } });
    const r = await tutorTurn({ childId: otherChild, sessionId: s.sessionId, grade: 2, action: { type: "start" } });
    expect(r.sessionId).not.toBe(s.sessionId);
  });

  it("export puis suppression complète des données de la famille", async () => {
    const ex = await exportFamily(parentId);
    expect(ex.children[0].attempts.length).toBeGreaterThan(0);
    expect(JSON.stringify(ex)).not.toContain("pass_hash");
    await deleteFamily(parentId);
    for (const t of ["children", "attempts", "tutor_sessions", "skill_states", "alerts"]) {
      expect(await q.all(`SELECT * FROM ${t} WHERE ${t === "children" ? "id" : "child_id"} = ?`, childId)).toHaveLength(0);
    }
    expect(await q.all("SELECT * FROM children WHERE id = ?", otherChild)).toHaveLength(1);
  });
});

describe("micro : phrases et nombres en lettres", () => {
  const U = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
  const T = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"];
  const fr = (n: number): string => n < 17 ? U[n] : n < 20 ? `dix-${U[n - 10]}` : n < 70 ? `${T[Math.floor(n / 10)]}${n % 10 === 1 ? " et un" : n % 10 ? `-${U[n % 10]}` : ""}` : String(n);
  it("« je pense que c'est … » en lettres = bonne réponse ; phrase incompréhensible = l'enfant est ramené vers l'exercice", async () => {
    const p = (await createParent("micro@example.org", "motdepasse-solide")) as { id: string };
    const childId = "c-micro";
    await q.run("INSERT INTO children (id, parent_id, display_name, grade, lang, created_at) VALUES (?,?,?,?,?,?)", childId, p.id, "Nour", 3, "fr", new Date().toISOString());
    let ok = 0;
    for (let i = 0; i < 12 && ok < 3; i++) {
      const s = await tutorTurn({ childId, grade: 3, mode: "lesson", lang: "fr", action: { type: "start" } });
      const row = await q.get("SELECT state FROM tutor_sessions WHERE id = ?", s.sessionId);
      const ex = JSON.parse(String(row!.state)).exercise;
      const a = independentSolve(ex.generator, ex.data);
      if ((a?.kind !== "integer" && a?.kind !== "pick") || a.value >= 70) continue;
      const lost = await tutorTurn({ childId, sessionId: s.sessionId, grade: 3, action: { type: "message", text: "euh attends je regarde le tableau", voice: true } });
      expect(lost.messages.some((m) => m.role === "tutor" && /pas bien compris/.test(m.text))).toBe(true);
      expect(lost.exerciseKind).not.toBeNull(); // l'exercice continue
      const r = await tutorTurn({ childId, sessionId: s.sessionId, grade: 3, action: { type: "message", text: `je pense que c'est ${fr(a.value)}`, voice: true } });
      expect(r.messages.some((m) => /bravo|exact|bien|juste|correct/i.test(m.text)), `${fr(a.value)} → ${r.messages.map((m) => m.text).join(" | ")}`).toBe(true);
      ok++;
    }
    expect(ok).toBeGreaterThan(0);
  });
});
