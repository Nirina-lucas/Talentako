import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { Icone } from "@/components/Icone";
import { EcranCompte } from "@/components/compte/EcranCompte";
import { Etapes } from "@/components/compte/Etapes";
import { choisirRole } from "../actions";

type Recherche = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = { title: "Artiste ou client ?" };

export default function RolePage({ searchParams }: { searchParams: Recherche }) {
  return (
    <EcranCompte image="raphia-panier.jpg" position="center 30%" legende="Voahangy R. vend ses paniers en raphia dans toute l'île depuis Antsirabe." etape>
      <Etapes n={2} retour="/inscription" />
      <h1>Bienvenue sur <em>Talentako</em></h1>
      <p className="sous">Votre compte est créé. Dites-nous ce que vous venez faire : touchez votre réponse.</p>
      <Suspense>
        <Choix searchParams={searchParams} />
      </Suspense>
    </EcranCompte>
  );
}

async function Choix({ searchParams }: { searchParams: Recherche }) {
  const { user } = await moi();
  if (!user) redirect("/inscription");
  const { erreur } = await searchParams;
  return (
    <form action={choisirRole} className="choix-role">
      <button type="submit" name="role" value="artiste"><span className="ic"><Icone nom="c-toile" /></span><span><b>Je suis artiste</b><small>Je publie mes œuvres et je réponds aux demandes</small></span></button>
      <button type="submit" name="role" value="client"><span className="ic"><Icone nom="i-loupe" /></span><span><b>Je cherche un artiste</b><small>Je commande une œuvre ou je publie une demande de devis</small></span></button>
      {erreur ? <p className="erreur" role="alert">L&apos;enregistrement a échoué. Réessayez.</p> : null}
    </form>
  );
}
