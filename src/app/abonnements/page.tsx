import Link from "next/link";
import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { tr } from "@/lib/i18n";

export const metadata = { title: "Abonnements — Ostad IA" };

export default async function Abonnements() {
  const lang = await currentLang();
  const t = tr(lang);
  const p = t.plans;
  return (
    <main className="wrap">
      <SiteHeader section={t.nav.plans} back={{ href: "/", label: t.nav.home }} />
      <h1>{p.title}</h1>
      <p className="page-sub">{p.sub}</p>
      <div className="plans">
        <div className="card plan">
          <h3>{p.discovery}</h3>
          <div className="price">{p.free}</div>
          <ul>{p.d.map((x) => <li key={x}>{x}</li>)}</ul>
          <form method="post" action="/api/demo"><button className="btn btn-teal btn-block">{p.choose}</button></form>
        </div>
        <div className="card plan featured">
          <h3>{p.single}</h3>
          <div className="price">{p.tbd}</div>
          <ul>{p.s.map((x) => <li key={x}>{x}</li>)}</ul>
          <Link href="/connexion" className="btn btn-gold btn-block">{p.trial}</Link>
          <button className="btn btn-block" disabled>{p.soon}</button>
        </div>
        <div className="card plan">
          <h3>{p.family}</h3>
          <div className="price">{p.tbd}</div>
          <ul>{p.f.map((x) => <li key={x}>{x}</li>)}</ul>
          <Link href="/connexion" className="btn btn-teal btn-block">{p.trial}</Link>
          <button className="btn btn-block" disabled>{p.soon}</button>
        </div>
      </div>
      <p className="foot-note">{p.note}</p>
    </main>
  );
}
