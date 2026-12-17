import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { SPRITE } from "@/components/sprite";
import { Toast } from "@/components/Toast";
import { Mouvement } from "@/components/Mouvement";
import { SyncCategories } from "@/components/SyncCategories";
import { chargerCategories } from "@/lib/categories";
import "./styles/commun.css";
import "./styles/anim.css";
import "./styles/mobile.css";
import "./styles/web.css";

export const metadata: Metadata = {
  title: { default: "Talentako · Réseau des arts à Madagascar", template: "%s · Talentako" },
  description: "Découvrez les artistes de Madagascar, commandez une œuvre ou publiez une demande de devis.",
  icons: { icon: "/images/logo-t-64.png", apple: "/apple-touch-icon.png" },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#034231", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const categories = [...(await chargerCategories())];
  return (
    <html lang="fr" data-theme="clair">
      <body>
        <div dangerouslySetInnerHTML={{ __html: SPRITE }} />
        <SyncCategories liste={categories}>{children}</SyncCategories>
        <Suspense><Toast /></Suspense>
        <Suspense><Mouvement /></Suspense>
      </body>
    </html>
  );
}
