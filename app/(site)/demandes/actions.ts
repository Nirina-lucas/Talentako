"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServeur } from "@/lib/supabase/server";

const avecToast = (chemin: string, texte: string) => `${chemin}${chemin.includes("?") ? "&" : "?"}toast=${encodeURIComponent(texte)}`;
const retourSur = (form: FormData) => {
  const r = String(form.get("retour") || "/demandes");
  return r.startsWith("/") ? r : "/demandes";
};
const connexion = (retour: string) => `/connexion?suite=${encodeURIComponent(retour)}`;

// L'artiste accepte le prix souhaité : l'offre est postée dans la conversation avec le client
export async function confirmerOffre(form: FormData) {
  const demande = String(form.get("demande"));
  const retour = retourSur(form);
  const sb = await supabaseServeur();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) redirect(connexion(retour));
  const { data: conv, error } = await sb.rpc("confirmer_offre", { demande });
  if (error || !conv) redirect(avecToast(retour, error?.message || "La confirmation a échoué"));
  revalidatePath("/demandes");
  revalidatePath("/communaute");
  redirect(avecToast(`/messages/${conv}`, "Offre confirmée : le client est prévenu"));
}

// Ouvre (ou retrouve) la conversation avec un membre, éventuellement à propos d'une demande
export async function contacter(form: FormData) {
  const autre = String(form.get("autre"));
  const demande = form.get("demande") ? String(form.get("demande")) : null;
  const retour = retourSur(form);
  const sb = await supabaseServeur();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) redirect(connexion(retour));
  const { data: conv, error } = await sb.rpc("ouvrir_conversation", demande ? { autre, demande } : { autre });
  if (error || !conv) redirect(avecToast(retour, error?.message || "Impossible d'ouvrir la conversation"));
  redirect(`/messages/${conv}`);
}

// Le client choisit un des artistes qui ont confirmé : une commande est créée
export async function choisirArtiste(form: FormData) {
  const demande = String(form.get("demande"));
  const artiste = String(form.get("artiste"));
  const retour = retourSur(form);
  const sb = await supabaseServeur();
  const { error } = await sb.rpc("choisir_artiste", { demande, artiste });
  if (error) redirect(avecToast(retour, error.message));
  const { data: conv } = await sb.rpc("ouvrir_conversation", { autre: artiste, demande });
  revalidatePath("/demandes");
  redirect(avecToast(conv ? `/messages/${conv}` : retour, "Artiste choisi : la commande est créée"));
}

// Le client ferme sa demande
export async function fermerDemande(form: FormData) {
  const demande = String(form.get("demande"));
  const retour = retourSur(form);
  const sb = await supabaseServeur();
  const { error } = await sb.from("quotes").update({ status: "fermee", closed_at: new Date().toISOString() }).eq("id", demande);
  if (error) redirect(avecToast(retour, error.message));
  revalidatePath("/demandes");
  redirect(avecToast(retour, "Votre demande est fermée"));
}
