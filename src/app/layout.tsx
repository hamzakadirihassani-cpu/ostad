import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "@fontsource/tajawal/400.css";
import "@fontsource/tajawal/500.css";
import "@fontsource/tajawal/700.css";
import "@fontsource/tajawal/800.css";
import "./globals.css";
import { asLang, isRtl, LANG_COOKIE } from "@/lib/i18n";
import { ReadyFlag } from "@/components/ui/ReadyFlag";
import { SITE_URL } from "@/lib/site";

const DESC = "Un professeur particulier IA pour les maths du primaire marocain (1re à 6e) : il parle, écoute et s'adapte à l'enfant, en français, en arabe et en darija.";
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Ostad IA — professeur particulier pour le primaire",
  description: DESC,
  manifest: "/manifest.webmanifest",
  applicationName: "Ostad IA",
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: SITE_URL, siteName: "Ostad IA", locale: "fr_MA", alternateLocale: ["ar_MA"], title: "Ostad IA — professeur particulier pour le primaire", description: DESC, images: [{ url: "/img/hero-teachers.webp", width: 867, height: 476, alt: "Prof. Salma et Prof. Amine, professeurs IA d'Ostad" }] },
  twitter: { card: "summary_large_image", title: "Ostad IA — professeur particulier pour le primaire", description: DESC, images: ["/img/hero-teachers.webp"] },
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#142C40", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = asLang((await cookies()).get(LANG_COOKIE)?.value);
  return (
    <html lang={lang === "fr" ? "fr" : "ar"} dir={isRtl(lang) ? "rtl" : "ltr"} data-lang={lang}>
      <body>{children}<ReadyFlag /></body>
    </html>
  );
}
