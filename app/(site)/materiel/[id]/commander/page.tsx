import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { FormCommande } from "@/components/decouvrir/FormCommande";
import "../../../../styles/decouvrir.css";

export const metadata: Metadata = { title: "Commander du matériel" };

type Params = Promise<{ id: string }>;
type Recherche = Promise<Record<string, string | string[] | undefined>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function CommandeMateriel({ params, searchParams }: { params: Params; searchParams: Recherche }) {
  return (
    <main className="cadre p-commande">
      <Suspense fallback={<div style={{ minHeight: 700 }} />}>
        <Formulaire params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Formulaire({ params, searchParams }: { params: Params; searchParams: Recherche }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const sp = await searchParams;
  const erreur = typeof sp.erreur === "string" ? sp.erreur : null;
  const { sb, user, profil } = await moi();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(`/materiel/${id}/commander`)}`);
  const { data } = await sb.from("materials")
    .select("id, user_id, title, price, images, stock, city, delivery_modes, status, vendeur:profiles!materials_user_id_fkey(full_name, city)")
    .eq("id", id).maybeSingle();
  const m = data as unknown as { id: string; user_id: string; title: string; price: number | null; images: string[]; stock: number; city: string | null; delivery_modes: string[]; status: string; vendeur: { full_name: string | null; city: string | null } | null } | null;
  if (!m) notFound();
  if (m.user_id === user.id) redirect(`/materiel/${id}?toast=${encodeURIComponent("C'est votre annonce : vous ne pouvez pas la commander")}`);
  if (m.status !== "disponible") redirect(`/materiel/${id}?toast=${encodeURIComponent("Ce matériel n'est plus disponible")}`);
  return (
    <FormCommande objet="materiel" id={m.id} titre={m.title} prix={m.price} image={m.images[0] ?? null} stock={m.stock}
      vendeur={m.vendeur?.full_name ?? null} villeVendeur={m.city ?? m.vendeur?.city ?? null} modes={m.delivery_modes} retour={`/materiel/${m.id}`}
      erreur={erreur} ville={profil?.city ?? ""} telephone={profil?.whatsapp ?? ""} />
  );
}
