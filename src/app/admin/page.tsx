import { SiteHeader } from "@/components/ui/SiteHeader";
import { AdminPanel } from "@/components/AdminPanel";

export const metadata = { title: "Administration — Ostad IA", robots: { index: false } };

export default async function AdminPage() {
  return (
    <main className="wrap">
      <SiteHeader section="Administrateur" back={{ href: "/", label: "Accueil" }} />
      <h1>Administration</h1>
      <p className="page-sub">Piloter la qualité, les contenus et les coûts.</p>
      <AdminPanel />
      <p className="foot-note">Accès administrateur strictement séparé des comptes famille (jeton serveur, jamais stocké durablement dans le navigateur).</p>
    </main>
  );
}
