"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { moi } from "@/lib/supabase/server";
import { chargerCategories } from "@/lib/categories";

const BIENVENUE = encodeURIComponent("Bienvenue sur Talentako !");

// Étape 2 : artiste ou client
export async function choisirRole(formData: FormData) {
  const { sb, user } = await moi();
  if (!user) redirect("/inscription");
  const role = formData.get("role") === "artiste" ? "artiste" : "client";
  const { error } = await sb.from("profiles").update({ role }).eq("id", user.id);
  if (error) redirect("/inscription/role?erreur=1");
  redirect("/inscription/profil");
}

// Étape 3 : nom et ville (un client termine ici)
export async function enregistrerIdentite(formData: FormData) {
  const { sb, user, profil } = await moi();
  if (!user) redirect("/inscription");
  const full_name = String(formData.get("full_name") ?? "").trim().slice(0, 80);
  const city = String(formData.get("city") ?? "").trim().slice(0, 60) || null;
  if (full_name.length < 2) redirect("/inscription/profil?erreur=nom");
  const artiste = profil?.role === "artiste";
  const { error } = await sb.from("profiles").update(artiste ? { full_name, city } : { full_name, city, onboarded: true }).eq("id", user.id);
  if (error) redirect("/inscription/profil?erreur=1");
  revalidatePath("/", "layout");
  redirect(artiste ? "/inscription/arts" : `/?toast=${BIENVENUE}`);
}

// Étape 4 (artistes) : catégories, puis fiche (avec la fenêtre de publication si demandé)
export async function enregistrerArts(formData: FormData) {
  const { sb, user } = await moi();
  if (!user) redirect("/inscription");
  const valides = new Set((await chargerCategories(true)).map((c) => c.slug));
  const specialties = formData.getAll("specialties").map(String).filter((s) => valides.has(s));
  if (specialties.length === 0) redirect("/inscription/arts?erreur=vide");
  const { error } = await sb.from("profiles").update({ specialties, onboarded: true }).eq("id", user.id);
  if (error) redirect("/inscription/arts?erreur=1");
  revalidatePath("/", "layout");
  const publier = formData.get("suite") === "publier";
  redirect(`/artistes/${user.id}?toast=${BIENVENUE}${publier ? "#publier-oeuvre" : ""}`);
}
