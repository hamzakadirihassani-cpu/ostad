import { redirect } from "next/navigation";
import { currentParentId } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";
import { Brand, Avatar } from "@/components/Avatar";

export default async function Home() {
  if (await currentParentId()) redirect("/famille");
  return (
    <main className="wrap">
      <nav className="topbar"><Brand /><a href="#parents" className="btn">Espace parents</a></nav>
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 32, alignItems: "center", padding: "32px 0 48px" }}>
        <div>
          <span className="tag">Primaire · Maroc · Mathématiques</span>
          <h1 style={{ fontSize: "clamp(32px, 5vw, 52px)", lineHeight: 1.05, margin: "14px 0" }}>Un professeur particulier qui fait <span style={{ color: "var(--accent)" }}>réfléchir</span>, pas recopier.</h1>
          <p className="muted" style={{ fontSize: 18, lineHeight: 1.6 }}>
            Ostad explique au tableau, pose des questions, repère la notion qui bloque vraiment — par exemple les tables derrière une division ratée — et revient sur les bases avant d&apos;avancer. En français, en arabe ou en darija.
          </p>
          <ul style={{ lineHeight: 2, paddingInlineStart: 18 }}>
            <li>Exercices générés et <strong>vérifiés par calcul</strong> avant d&apos;être montrés</li>
            <li>Indices progressifs : la réponse n&apos;est jamais donnée d&apos;emblée</li>
            <li>Révisions espacées et parcours personnalisé après une évaluation bienveillante</li>
            <li>Espace parents : progrès, difficultés, temps, horaires autorisés</li>
          </ul>
          <p className="muted" style={{ fontSize: 13 }}>Ostad est une intelligence artificielle. Il ne remplace ni l&apos;enseignant ni les parents. Contenus alignés sur le programme marocain, en cours de validation par des enseignants.</p>
        </div>
        <div id="parents" style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}><Avatar size={64} /><p style={{ margin: 0 }}><strong>« 42 ÷ 6 ? Cherchons ensemble dans la table de 6… »</strong></p></div>
          <form method="post" action="/api/demo" className="card" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <strong style={{ flex: 1, minWidth: 180 }}>Essayer tout de suite, sans compte</strong>
            <select name="grade" defaultValue="3" className="btn" aria-label="Année">{[1, 2, 3, 4, 5, 6].map((g) => <option key={g} value={g}>{g === 1 ? "1re" : `${g}e`} année</option>)}</select>
            <button type="submit" className="btn btn-primary">Ouvrir la classe ▶</button>
          </form>
          <AuthForm />
        </div>
      </section>
    </main>
  );
}
