import Link from "next/link";
import { SiteHeader, currentLang } from "@/components/ui/SiteHeader";
import { tr } from "@/lib/i18n";
import { WhyOstad } from "@/components/WhyOstad";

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
        <div className="card plan">
          <span className="plan-badge plan-badge-launch">{p.launchBadge}</span>
          <h3>{p.single}</h3>
          <div className="price">{p.priceS} <small className="per">{p.perMonth}</small></div>
          <p className="muted price-year">{p.yearS}</p>
          <div className="launch-box" aria-label={p.launch}>
            <span className="launch-tag">{p.launchBadge}</span>
            <div className="launch-price"><s>{p.launchOld}</s> <strong>{p.launchNew}</strong></div>
            <span className="launch-per">{p.launchPer}</span>
          </div>
          <ul>{p.s.map((x) => <li key={x}>{x}</li>)}</ul>
          <Link href="/connexion" className="btn btn-teal btn-block">{p.trial}</Link>
          <button className="btn btn-block" disabled>{p.soon}</button>
        </div>
        <div className="card plan featured">
          <span className="plan-badge">{p.popular}</span>
          <h3>{p.premium}</h3>
          <div className="price">{p.priceP} <small className="per">{p.perMonth}</small></div>
          <p className="muted price-year">{p.yearP}</p>
          <ul>{p.p.map((x) => <li key={x}>{x}</li>)}</ul>
          <Link href="/connexion" className="btn btn-gold btn-block">{p.trial}</Link>
          <button className="btn btn-block" disabled>{p.soon}</button>
        </div>
        <div className="card plan">
          <h3>{p.family}</h3>
          <div className="price">{p.priceF} <small className="per">{p.perMonth}</small></div>
          <p className="muted price-year">{p.yearF}</p>
          <ul>{p.f.map((x) => <li key={x}>{x}</li>)}</ul>
          <Link href="/connexion" className="btn btn-teal btn-block">{p.trial}</Link>
          <button className="btn btn-block" disabled>{p.soon}</button>
        </div>
      </div>
      <p className="foot-note">{p.note}</p>
      <WhyOstad lang={lang} />
    </main>
  );
}
