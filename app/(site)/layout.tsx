import { Entete } from "@/components/Entete";
import { Pied } from "@/components/Pied";

// Pages de l'app (en clair) : en-tête, contenu, pied
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Entete />
      {children}
      <Pied />
    </>
  );
}
