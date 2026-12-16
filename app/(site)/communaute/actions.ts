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
