import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config";
import { chargerCategories } from "../categories";

// Client Supabase côté serveur (Server Components, Server Actions, Route Handlers).
// La session vit dans les cookies ; proxy.ts la rafraîchit à chaque requête.
export async function supabaseServeur() {
  // Toute page qui lit la base a aussi la liste des catégories à jour (catégories des membres comprises)
  const [jar] = await Promise.all([cookies(), chargerCategories()]);
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (aPoser) => {
        try {
          aPoser.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Appelé depuis un Server Component : sans effet, proxy.ts s'en charge.
        }
      },
    },
  });
}

// Utilisateur connecté et son profil (ou null). Mis en cache le temps d'une requête :
// l'en-tête et la page le demandent tous les deux, sans refaire les allers-retours.
export const moi = cache(async function moi() {
  const sb = await supabaseServeur();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { sb, user: null, profil: null };
  const { data: profil } = await sb.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  return { sb, user: data.user, profil: profil as Profil | null };
});

export type Profil = {
  id: string;
  full_name: string | null;
  city: string | null;
  bio: string | null;
  role: "artiste" | "client";
  avatar_url: string | null;
  cover_url: string | null;
  specialties: string[] | null;
  years_exp: number | null;
  base_price: number | null;
  delivery: string | null;
  available: boolean | null;
  available_from: string | null;
  whatsapp: string | null;
  contact_email: string | null;
  facebook: string | null;
  instagram: string | null;
  tiktok: string | null;
  links: { label: string; url: string }[] | null;
  contacts_visible: Record<string, boolean> | null;
  onboarded: boolean | null;
  created_at: string;
};
