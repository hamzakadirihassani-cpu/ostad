import { redirect } from "next/navigation";
import { currentParentId } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";
import { Brand } from "@/components/Avatar";
import { TalkingAvatar } from "@/components/TalkingAvatar";

export default async function Home() {
  if (await currentParentId()) redirect("/famille");
  return (
    <main className="wrap">
      <nav className="topbar"><Brand /><a href="#parents" className="btn">Espace parents</a></nav>
      <section className="hero">
        <div className="hero-text">
          <span className="tag">Primaire · Maroc · Mathématiques</span>
          <h1 className="hero-title">Un vrai cours particulier, <span>avec un professeur qui te parle.</span></h1>
          <p className="hero-sub">Le professeur explique au tableau, te pose des questions et t&apos;écoute. Il repère ce qui bloque vraiment et t&apos;aide à trouver la réponse toi-même, en français, en arabe ou en darija.</p>
          <form method="post" action="/api/demo" className="hero-cta">
            <select name="grade" defaultValue="3" className="btn" aria-label="Année du primaire">{[1, 2, 3, 4, 5, 6].map((g) => <option key={g} value={g}>{g === 1 ? "1re" : `${g}e`} année primaire</option>)}</select>
            <button type="submit" className="btn btn-sun btn-xl">Essayer maintenant ▶</button>
          </form>
          <p className="muted" style={{ fontSize: 14 }}>Gratuit · sans inscription · sans publicité</p>
        </div>
        <div className="hero-teachers" aria-hidden>
          <div className="hero-t1"><TalkingAvatar name="salma" label="Prof. Salma" size={230} state="listening" /></div>
          <div className="hero-t2"><TalkingAvatar name="amine" label="Prof. Amine" size={200} state="idle" /></div>
          <div className="hero-bubble">« 42 ÷ 6 ? Cherchons ensemble dans la table de 6… »</div>
        </div>
      </section>

      <section className="features">
        {[
          ["🗣️", "Il parle, tu réponds", "Une vraie conversation : le professeur pose la question, attend ta réponse, te relance."],
          ["🔎", "Il trouve ce qui bloque", "Une division ratée ? Il vérifie les tables et le partage, puis revient sur la base qui manque."],
          ["✅", "Toujours juste", "Chaque exercice est vérifié par calcul avant d'être montré. Jamais de réponse inventée."],
          ["👨‍👩‍👧", "Les parents suivent tout", "Progrès, difficultés, temps passé, horaires autorisés, alertes."],
        ].map(([i, h, p]) => (
          <div key={h} className="feature"><span className="feature-icon">{i}</span><strong>{h}</strong><span className="muted">{p}</span></div>
        ))}
      </section>

      <section id="parents" className="parents">
        <div>
          <h2 style={{ marginTop: 0 }}>Espace parents</h2>
          <p className="muted">Créez le compte de la famille pour garder la progression de chaque enfant, fixer les horaires et recevoir les comptes rendus.</p>
          <p className="muted" style={{ fontSize: 13 }}>Les professeurs sont des intelligences artificielles. Ils ne remplacent ni l&apos;enseignant ni les parents. Contenus alignés sur le programme marocain, en cours de validation par des enseignants.</p>
        </div>
        <AuthForm />
      </section>
    </main>
  );
}
