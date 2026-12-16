"use server";
import { redirect } from "next/navigation";
import { moi } from "@/lib/supabase/server";

// Marque toutes mes notifications comme lues
export async function toutMarquerLu() {
  const { sb, user } = await moi();
  if (!user) redirect("/connexion");
  const { error } = await sb.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  redirect(`/notifications?toast=${encodeURIComponent(error ? "Impossible pour le moment, réessayez" : "Tout est marqué comme lu")}`);
}
