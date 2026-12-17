"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServeur } from "@/lib/supabase/server";

// Ajoute un commentaire sous une publication
export async function commenter(form: FormData) {
  const post = String(form.get("post"));
  const texte = String(form.get("texte") || "").trim();
  const ici = `/communaute/${post}`;
  const sb = await supabaseServeur();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) redirect(`/connexion?suite=${encodeURIComponent(ici)}`);
  if (!texte) redirect(`${ici}?toast=${encodeURIComponent("Écrivez votre commentaire avant de l'envoyer")}#saisie`);
  const { data, error } = await sb.from("replies").insert({ post_id: post, user_id: u.user.id, body: texte }).select("id").single();
  if (error) redirect(`${ici}?toast=${encodeURIComponent(error.message)}#saisie`);
  revalidatePath(ici);
  revalidatePath("/communaute");
  redirect(`${ici}?toast=${encodeURIComponent("Commentaire publié")}#c-${data.id}`);
}

// Retire du dépôt les photos d'une publication (dans le dossier de l'auteur), sans bloquer en cas d'échec
async function retirerPhotos(sb: Awaited<ReturnType<typeof supabaseServeur>>, urls: string[] | null | undefined) {
  const chemins = (urls ?? []).map((u) => u.split("/storage/v1/object/public/messages/")[1]).filter((c): c is string => !!c);
  if (chemins.length) await sb.storage.from("messages").remove(chemins.map(decodeURIComponent)).catch(() => null);
}

// L'auteur supprime sa publication. Une publication « demande de devis » supprime la demande elle-même.
export async function supprimerPublication(form: FormData) {
  const id = String(form.get("post"));
  const sb = await supabaseServeur();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) redirect(`/connexion?suite=${encodeURIComponent(`/communaute/${id}`)}`);
  const { data: p } = await sb.from("posts").select("id,user_id,quote_id,images").eq("id", id).maybeSingle();
  if (!p || p.user_id !== u.user.id) redirect(`/communaute?toast=${encodeURIComponent("Publication introuvable")}`);

  if (p.quote_id) {
    const { data: q } = await sb.from("quotes").select("ref_images").eq("id", p.quote_id).maybeSingle();
    const { data: sup, error } = await sb.from("quotes").delete().eq("id", p.quote_id).select("id");
    if (error || !sup?.length) redirect(`/communaute/${id}?toast=${encodeURIComponent("Un artiste a déjà été choisi : fermez la demande plutôt que de la supprimer")}`);
    await retirerPhotos(sb, q?.ref_images as string[] | null);
  } else {
    const { data: sup, error } = await sb.from("posts").delete().eq("id", id).select("id");
    if (error || !sup?.length) redirect(`/communaute/${id}?toast=${encodeURIComponent(error?.message || "La suppression a échoué")}`);
  }
  await retirerPhotos(sb, p.images as string[] | null);
  revalidatePath("/communaute");
  revalidatePath("/demandes");
  redirect(`/communaute?toast=${encodeURIComponent(p.quote_id ? "Votre demande est supprimée" : "Votre publication est supprimée")}`);
}
