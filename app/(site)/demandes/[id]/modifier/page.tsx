import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { Icone } from "@/components/Icone";
import { FormulaireDemande } from "@/components/devis/FormulaireDemande";
import { COLS_DEMANDE, type Demande } from "@/components/devis/outils";
import { UUID } from "@/components/communaute/donnees";
import "@/app/styles/devis.css";

export const metadata: Metadata = { title: "Modifier ma demande" };

export default function PageModifierDemande({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="cadre p-publier">
      <Link className="retour" href="/demandes?vue=miennes"><Icone nom="i-retour" />Mes demandes</Link>
      <section className="page-tete">
        <h1>Modifier ma <em>demande</em></h1>
        <p>Les changements paraissent aussi dans la Communauté, avec la mention « modifiée ».</p>
      </section>
      <Suspense fallback={<div className="corps"><div className="vide-etat">Chargement du formulaire…</div></div>}>
        <Formulaire params={params} />
      </Suspense>
    </main>
  );
}

async function Formulaire({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const ici = `/demandes/${id}/modifier`;
  const { sb, user, profil } = await moi();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(ici)}`);
  const [{ data }, { count }] = await Promise.all([
    sb.from("quotes").select(COLS_DEMANDE).eq("id", id).eq("client_id", user.id).maybeSingle(),
    sb.from("quote_offers").select("quote_id", { count: "exact", head: true }).eq("quote_id", id),
  ]);
  if (!data) notFound();
  const d = data as unknown as Demande;
  if (d.chosen_artist_id || d.status === "artiste_trouve") {
    redirect(`/demandes?vue=miennes&toast=${encodeURIComponent("Un artiste a été choisi : la demande ne se modifie plus")}`);
  }
  return (
    <FormulaireDemande
      userId={user.id}
      nom={profil?.full_name ?? null}
      villeParDefaut={profil?.city ?? ""}
      artiste={null}
      moyennes={{}}
      initiale={d}
      prixFige={(count ?? 0) > 0}
    />
  );
}
