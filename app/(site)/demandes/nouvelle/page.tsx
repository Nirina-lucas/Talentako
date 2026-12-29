import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { Icone } from "@/components/Icone";
import { FormulaireDemande } from "@/components/devis/FormulaireDemande";
import { STATUTS_OUVERTS } from "@/components/devis/outils";
import "@/app/styles/devis.css";

export const metadata: Metadata = { title: "Publier une demande" };

type Params = Record<string, string | string[] | undefined>;

export default function PagePublierDemande({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <main className="cadre p-publier">
      <Link className="retour" href="/communaute?sujet=devis"><Icone nom="i-retour" />Communauté</Link>
      <Suspense fallback={<div className="corps"><div className="vide-etat">Chargement du formulaire…</div></div>}>
        <Formulaire searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Formulaire({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const { sb, user, profil } = await moi();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent("/demandes/nouvelle")}`);
  const idArtiste = typeof sp.artiste === "string" ? sp.artiste : undefined;

  const [{ data: artiste }, { data: prix }] = await Promise.all([
    idArtiste && idArtiste !== user.id
      ? sb.from("profiles").select("id,full_name,specialties,role").eq("id", idArtiste).eq("role", "artiste").maybeSingle()
      : Promise.resolve({ data: null }),
    sb.from("quotes").select("category,desired_price").eq("is_public", true).in("status", STATUTS_OUVERTS).not("desired_price", "is", null).limit(1000),
  ]);

  // Prix souhaité moyen par catégorie, pour le repère sous le champ prix
  const sommes: Record<string, { s: number; n: number }> = {};
  for (const q of (prix ?? []) as { category: string | null; desired_price: number }[]) {
    const k = q.category || "autre";
    sommes[k] = { s: (sommes[k]?.s ?? 0) + q.desired_price, n: (sommes[k]?.n ?? 0) + 1 };
  }
  const moyennes = Object.fromEntries(Object.entries(sommes).map(([k, v]) => [k, Math.round(v.s / v.n / 1000) * 1000]));

  const tete = artiste ? (
    <section className="page-tete">
      <h1>Commande <em>personnalisée</em></h1>
      <p>Décrivez ce que vous voulez à {(artiste.full_name as string | null) ?? "l'artiste"} : format, contenu, caractéristiques, prix souhaité. La commande lui arrive en message privé.</p>
    </section>
  ) : (
    <section className="page-tete">
      <h1>Publier une <em>demande</em></h1>
      <p>Décrivez votre projet et le prix que vous souhaitez. Votre demande paraît dans la Communauté : les artistes confirment l&apos;offre ou vous contactent.</p>
    </section>
  );
  return (
    <>
    {tete}
    <FormulaireDemande
      userId={user.id}
      nom={profil?.full_name ?? null}
      villeParDefaut={profil?.city ?? ""}
      artiste={artiste ? { id: artiste.id as string, nom: (artiste.full_name as string | null) ?? "cet artiste", specialite: ((artiste.specialties as string[] | null) ?? [])[0] ?? null } : null}
      moyennes={moyennes}
    />
    </>
  );
}
