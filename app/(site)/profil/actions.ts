"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { moi } from "@/lib/supabase/server";
import { chargerCategories } from "@/lib/categories";

const RESEAUX = ["whatsapp", "contact_email", "facebook", "instagram", "tiktok"] as const;

const texte = (f: FormData, cle: string, max = 200) => {
  const v = String(f.get(cle) ?? "").trim().slice(0, max);
  return v || null;
};
const entier = (f: FormData, cle: string) => {
  const v = String(f.get(cle) ?? "").replace(/[^\d]/g, "");
  return v ? Math.min(Number(v), 2_000_000_000) : null;
};
const adresse = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);

// Enregistre « Mon profil »
export async function enregistrerProfil(formData: FormData) {
  const { sb, user, profil } = await moi();
  if (!user || !profil) redirect("/connexion?suite=/profil");

  const full_name = texte(formData, "full_name", 80);
  if (!full_name || full_name.length < 2) redirect(`/profil?toast=${encodeURIComponent("Indiquez votre prénom et votre nom")}`);

  // Photo : uniquement une image publique de notre seau, dans le dossier de l'utilisateur
  const avatar = texte(formData, "avatar_url", 500);
  const avatarSur = avatar && avatar.includes(`/storage/v1/object/public/avatars/${user.id}/`) ? avatar : profil.avatar_url;

  let links: { label: string; url: string }[] = [];
  try {
    const brut = JSON.parse(String(formData.get("links") ?? "[]")) as { label?: unknown; url?: unknown }[];
    links = (Array.isArray(brut) ? brut : [])
      .map((l) => ({ label: String(l.label ?? "").trim().slice(0, 40), url: String(l.url ?? "").trim().slice(0, 300) }))
      .filter((l) => l.url)
      .map((l) => ({ label: l.label || "Lien", url: adresse(l.url) }))
      .slice(0, 10);
  } catch {
    links = profil.links ?? [];
  }

  const contacts_visible = Object.fromEntries(RESEAUX.map((r) => [r, formData.get(`vis_${r}`) === "on"]));

  const maj: Record<string, unknown> = {
    full_name,
    city: texte(formData, "city", 60),
    bio: texte(formData, "bio", 1200),
    avatar_url: avatarSur,
    whatsapp: texte(formData, "whatsapp", 40),
    contact_email: texte(formData, "contact_email", 120),
    facebook: texte(formData, "facebook"),
    instagram: texte(formData, "instagram"),
    tiktok: texte(formData, "tiktok"),
    links,
    contacts_visible,
  };

  if (profil.role === "artiste") {
    const valides = new Set((await chargerCategories(true)).map((c) => c.slug));
    maj.specialties = formData.getAll("specialties").map(String).filter((s) => valides.has(s));
    maj.base_price = entier(formData, "base_price");
    const annees = entier(formData, "years_exp");
    maj.years_exp = annees == null ? null : Math.min(annees, 80);
    maj.available = formData.get("available") === "on";
    maj.available_from = maj.available ? null : texte(formData, "available_from", 10);
  }

  const { error } = await sb.from("profiles").update(maj).eq("id", user.id);
  if (error) redirect(`/profil?toast=${encodeURIComponent("Enregistrement impossible, réessayez")}`);
  revalidatePath("/", "layout");
  redirect(`/profil?toast=${encodeURIComponent("Profil enregistré")}`);
}
