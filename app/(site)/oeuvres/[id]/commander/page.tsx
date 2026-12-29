import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { FormCommande } from "@/components/decouvrir/FormCommande";
import { premiereImage } from "@/components/decouvrir/outils";
import "../../../../styles/decouvrir.css";

export const metadata: Metadata = { title: "Commander" };

type Params = Promise<{ id: string }>;
type Recherche = Promise<Record<string, string | string[] | undefined>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function Commande({ params, searchParams }: { params: Params; searchParams: Recherche }) {
  return (
    <main className="cadre p-commande">
      <Suspense fallback={<div style={{ minHeight: 700 }} />}>
        <Formulaire params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

type OeuvreCommande = {
  id: string; user_id: string; title: string; price: number | null; image_url: string | null; images: string[] | null;
  delivery_modes: string[] | null; status: string; stock: number;
  artiste: { full_name: string | null; city: string | null } | null;
};

async function Formulaire({ params, searchParams }: { params: Params; searchParams: Recherche }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const sp = await searchParams;
  const erreur = typeof sp.erreur === "string" ? sp.erreur : null;
  const { sb, user, profil } = await moi();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(`/oeuvres/${id}/commander`)}`);

  const { data } = await sb.from("artworks")
    .select("id, user_id, title, price, image_url, images, delivery_modes, status, stock, artiste:profiles!artworks_user_id_fkey(full_name, city)")
    .eq("id", id).maybeSingle();
  const o = data as unknown as OeuvreCommande | null;
  if (!o) notFound();
  if (o.user_id === user.id) redirect(`/oeuvres/${id}?toast=${encodeURIComponent("C'est votre œuvre : elle ne peut pas être commandée par vous")}`);
  if (o.status !== "disponible") redirect(`/oeuvres/${id}?toast=${encodeURIComponent("Cette œuvre n'est plus disponible")}`);

  return (
    <FormCommande objet="oeuvre" id={o.id} titre={o.title} prix={o.price} image={premiereImage(o)} stock={o.stock}
      vendeur={o.artiste?.full_name ?? null} villeVendeur={o.artiste?.city ?? null} modes={o.delivery_modes} retour={`/oeuvres/${o.id}`}
      erreur={erreur} ville={profil?.city ?? ""} telephone={profil?.whatsapp ?? ""} />
  );
}
