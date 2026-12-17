import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase/config";
import { CATEGORIES, remplacerCategories, type Categorie } from "./format";

// Catégories de la base (celles des membres comprises), gardées 30 s en mémoire du serveur.
let derniere = 0;
let enCours: Promise<void> | null = null;

export async function chargerCategories(forcer = false): Promise<Categorie[]> {
  if (forcer || Date.now() - derniere > 30_000) {
    enCours ??= (async () => {
      try {
        const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
        const { data } = await sb.from("categories").select("slug,label,icon").order("position").order("label");
        if (data?.length) remplacerCategories(data as Categorie[]);
        derniere = Date.now();
      } catch {
        // Base injoignable : on garde la liste connue
      } finally {
        enCours = null;
      }
    })();
    await enCours;
  }
  return CATEGORIES;
}
