import { Brand } from "@/components/Avatar";
export const metadata = { title: "Confidentialité — Ostad" };
export default function Privacy() {
  return (
    <main className="wrap" style={{ maxWidth: 760, lineHeight: 1.7, paddingBottom: 48 }}>
      <nav className="topbar"><Brand /></nav>
      <h1>Politique de confidentialité (projet)</h1>
      <p className="muted">Version 2026-11-27 — document à faire valider par un juriste avant commercialisation (loi marocaine 09-08, CNDP).</p>
      <h2>Ce que nous collectons</h2>
      <ul>
        <li>Parent : e-mail, mot de passe (haché), date et version du consentement.</li>
        <li>Enfant : prénom ou surnom, année scolaire, langue préférée, résultats et erreurs d&apos;apprentissage, durée des séances.</li>
        <li>Nous ne demandons ni nom de famille, ni date de naissance, ni photo, ni localisation de l&apos;enfant. Les numéros de téléphone, adresses ou e-mails écrits par l&apos;enfant sont masqués avant tout stockage.</li>
        <li>Photos de devoirs : analysées puis immédiatement oubliées (non conservées).</li>
      </ul>
      <h2>Ce que nous ne faisons jamais</h2>
      <ul><li>Publicité, ciblage, revente de données.</li><li>Mécanismes addictifs (séries à ne pas casser, notifications culpabilisantes, récompenses aléatoires).</li><li>Utilisation des conversations des enfants pour entraîner des modèles d&apos;IA.</li></ul>
      <h2>Intelligence artificielle</h2>
      <p>Les cours et corrections sont produits par un moteur pédagogique déterministe. Une IA générative (fournisseur : Anthropic) peut être utilisée, si vous l&apos;autorisez, pour répondre aux questions libres et lire des photos d&apos;exercices. Les messages envoyés sont filtrés (données personnelles masquées). Vous pouvez la désactiver dans les réglages de chaque enfant.</p>
      <h2>Vos droits</h2>
      <p>Export complet (JSON) et suppression définitive depuis l&apos;espace parents, à tout moment.</p>
      <h2>Situations préoccupantes</h2>
      <p>Si un enfant écrit des mots évoquant un danger (violence, mal-être), Ostad lui répond par un message fixe l&apos;invitant à parler à un adulte de confiance et une alerte apparaît dans l&apos;espace parents. Ostad n&apos;est pas un service d&apos;urgence.</p>
    </main>
  );
}
