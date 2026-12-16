import type { Metadata } from "next";
import { Suspense } from "react";
import { EcranCompte } from "@/components/compte/EcranCompte";
import { FormConnexion } from "@/components/compte/FormConnexion";

export const metadata: Metadata = { title: "Connexion" };

export default function ConnexionPage() {
  return (
    <EcranCompte image="raphia-atelier.jpg" position="40% center" legende="Tiana A., artiste raphia à Antsirabe. Ses lamba tressés sont sur Talentako.">
      <Suspense>
        <FormConnexion />
      </Suspense>
    </EcranCompte>
  );
}
