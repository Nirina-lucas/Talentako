import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { EcranCompte } from "@/components/compte/EcranCompte";
import { Etapes } from "@/components/compte/Etapes";
import { enregistrerArts } from "../actions";

type Recherche = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = { title: "Vos arts" };

export default function ArtsPage({ searchParams }: { searchParams: Recherche }) {
  return (
    <EcranCompte image="fondation-tete.jpg" position="center 30%" legende="Tojo R. sculpte et assemble des pièces uniques à Antananarivo." etape>
      <Etapes n={4} retour="/inscription/profil" />
      <h1>Quel est votre <em>art</em> ?</h1>
      <p className="sous">Choisissez une ou plusieurs catégories. Les clients vous trouveront par là.</p>
      <Suspense>
        <Formulaire searchParams={searchParams} />
      </Suspense>
    </EcranCompte>
  );
}

async function Formulaire({ searchParams }: { searchParams: Recherche }) {
  const { user, profil } = await moi();
  if (!user) redirect("/inscription");
  if (profil?.role !== "artiste") redirect("/inscription/profil");
  const { erreur } = await searchParams;
  const choisies = new Set(profil.specialties ?? []);
  return (
    <form action={enregistrerArts}>
      <div className="disc">
        {CATEGORIES.map((c) => (
          <label key={c.slug} className="puce cat">
            <input type="checkbox" name="specialties" value={c.slug} defaultChecked={choisies.has(c.slug)} />
            <Icone nom={c.icon} />{c.label}
          </label>
        ))}
      </div>
      {erreur ? <p className="erreur" role="alert">{erreur === "vide" ? "Choisissez au moins une catégorie." : "L'enregistrement a échoué. Réessayez."}</p> : null}
      <button className="btn btn-accent" type="submit" name="suite" value="publier">Terminer et publier ma première œuvre</button>
      <p className="bas-lien"><button type="submit" name="suite" value="fiche">Plus tard, voir ma fiche</button></p>
    </form>
  );
}
