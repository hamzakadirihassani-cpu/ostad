import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ostad — professeur particulier IA",
  description: "Soutien scolaire personnalisé pour le primaire marocain, avec un professeur virtuel (IA) qui fait réfléchir l'enfant.",
  manifest: "/manifest.webmanifest",
  applicationName: "Ostad",
};
export const viewport: Viewport = { themeColor: "#0f766e", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
