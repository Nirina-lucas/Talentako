"use server";
// Actions des pages « découvrir et commander » : contacter, j'aime, répondre à un avis, commander
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { moi } from "@/lib/supabase/server";
import { prenom } from "./outils";

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();
const avecToast = (chemin: string, message: string) => `${chemin}${chemin.includes("?") ? "&" : "?"}toast=${encodeURIComponent(message)}`;

// Ouvre (ou retrouve) la conversation avec un artiste, éventuellement à propos d'une œuvre
export async function contacter(f: FormData) {
  const artiste = texte(f, "artiste");
  const oeuvre = texte(f, "oeuvre") || null;
  const retour = texte(f, "retour") || `/artistes/${artiste}`;
  const { sb, user } = await moi();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(retour)}`);
  if (user.id === artiste) redirect(avecToast(retour, "C'est votre propre fiche"));
  const { data, error } = await sb.rpc("ouvrir_conversation", { autre: artiste, demande: null, oeuvre });
  if (error || !data) redirect(avecToast(retour, "La conversation n'a pas pu s'ouvrir, réessayez"));
  redirect(`/messages/${data}`);
}

// Ajoute ou retire l'œuvre de mes coups de cœur
export async function basculerJaime(f: FormData) {
  const oeuvre = texte(f, "oeuvre");
  const chemin = `/oeuvres/${oeuvre}`;
  const { sb, user } = await moi();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(chemin)}`);
  const { data: deja } = await sb.from("artwork_likes").select("artwork_id").eq("artwork_id", oeuvre).eq("user_id", user.id).maybeSingle();
  if (deja) await sb.from("artwork_likes").delete().eq("artwork_id", oeuvre).eq("user_id", user.id);
  else await sb.from("artwork_likes").insert({ artwork_id: oeuvre, user_id: user.id });
  revalidatePath(chemin);
  redirect(avecToast(chemin, deja ? "Retirée de vos coups de cœur" : "Ajoutée à vos coups de cœur"));
}

// L'artiste répond à un avis laissé sur sa fiche
export async function repondreAvis(f: FormData) {
  const avis = texte(f, "avis");
  const reponse = texte(f, "reponse");
  const { sb, user } = await moi();
  if (!user) redirect("/connexion");
  const chemin = `/artistes/${user.id}`;
  if (!reponse) redirect(avecToast(chemin, "Écrivez votre réponse avant de l'envoyer"));
  const { error } = await sb.rpc("repondre_avis", { avis, texte: reponse });
  revalidatePath(chemin);
  redirect(`${avecToast(chemin, error ? "La réponse n'a pas pu être publiée" : "Votre réponse est publiée")}#avis-clients`);
}

// Commande d'une œuvre : la commande part dans la conversation avec l'artiste
export async function commander(f: FormData) {
  const objet = texte(f, "objet") === "materiel" ? "materiel" : "oeuvre";
  const cible = texte(f, "cible") || texte(f, "oeuvre");
  const page = objet === "materiel" ? `/materiel/${cible}/commander` : `/oeuvres/${cible}/commander`;
  const { sb, user } = await moi();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(page)}`);
  const mode = texte(f, "mode") || "main-propre";
  const ville = texte(f, "ville");
  const paiement = texte(f, "paiement") || "mvola";
  const telephone = texte(f, "telephone");
  const quantite = Math.max(1, Math.round(Number(texte(f, "quantite"))) || 1);
  const pourLe = /^\d{4}-\d{2}-\d{2}$/.test(texte(f, "pour_le"))
    ? new Date(`${texte(f, "pour_le")}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";
  const mot = [pourLe ? `Pour le ${pourLe}` : "", texte(f, "mot"), telephone ? `Téléphone : ${telephone}` : ""].filter(Boolean).join("\n");
  if (mode === "envoi" && !ville) redirect(`${page}?erreur=${encodeURIComponent("Indiquez la ville de livraison.")}`);

  const { data: commande, error } = await sb.rpc("commander", { objet, cible, quantite, mode, ville: ville || null, mot: mot || null, paiement });
  if (error || !commande) redirect(`${page}?erreur=${encodeURIComponent(error?.message || "La commande n'a pas pu être envoyée.")}`);

  const { data: ligne } = await sb.from("orders").select("conversation_id, artist:profiles!orders_artist_id_fkey(full_name)").eq("id", commande).maybeSingle();
  const artiste = (ligne?.artist as unknown as { full_name: string | null } | null)?.full_name;
  const message = `Commande envoyée à ${prenom(artiste)}, qui confirme sous 24 h.`;
  if (!ligne?.conversation_id) redirect(avecToast("/messages", message));
  redirect(avecToast(`/messages/${ligne.conversation_id}`, message));
}

// L'artiste retire son œuvre : elle disparaît du site (les commandes passées restent intactes)
export async function retirerOeuvre(f: FormData) {
  const oeuvre = texte(f, "oeuvre");
  const { sb, user } = await moi();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(`/oeuvres/${oeuvre}`)}`);
  const { data, error } = await sb.from("artworks").update({ status: "retiree" }).eq("id", oeuvre).eq("user_id", user.id).select("id");
  if (error || !data?.length) redirect(avecToast(`/oeuvres/${oeuvre}`, error?.message || "Suppression impossible"));
  revalidatePath("/");
  revalidatePath("/artistes");
  redirect(avecToast(`/artistes/${user.id}`, "Votre œuvre est supprimée"));
}

// L'artiste retire son annonce de matériel (les commandes passées restent intactes)
export async function retirerMateriel(f: FormData) {
  const materiel = texte(f, "materiel");
  const { sb, user } = await moi();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(`/materiel/${materiel}`)}`);
  const { data, error } = await sb.from("materials").update({ status: "retire" }).eq("id", materiel).eq("user_id", user.id).select("id");
  if (error || !data?.length) redirect(avecToast(`/materiel/${materiel}`, error?.message || "Suppression impossible"));
  revalidatePath("/materiel");
  redirect(avecToast(`/artistes/${user.id}?onglet=materiels`, "Votre annonce est supprimée"));
}
