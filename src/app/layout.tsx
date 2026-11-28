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

export const metadata: Metadata = {
  title: "Ostad IA — professeur particulier pour le primaire",
  description: "Soutien scolaire personnalisé pour le primaire marocain, avec un professeur virtuel (IA) qui parle, écoute et s'adapte à l'enfant.",
  manifest: "/manifest.webmanifest",
  applicationName: "Ostad IA",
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
