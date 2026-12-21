import type { supabaseServeur } from "@/lib/supabase/server";
import { type Auteur, type Demande, COLS_DEMANDE, COLS_DEMANDE_PUB } from "@/components/devis/outils";

export type Sb = Awaited<ReturnType<typeof supabaseServeur>>;
export type Publication = { id: string; user_id: string; topic: string; title: string | null; body: string | null; images: string[] | null; quote_id: string | null; created_at: string; edited_at: string | null;
  category: string | null; city: string | null; price: number | null; sale_kind: string | null };
export const COLS_POST = "id,user_id,topic,title,body,images,quote_id,created_at,edited_at,category,city,price,sale_kind";

export type Contexte = {
  auteurs: Map<string, Auteur>;
  stats: Map<string, { nb_jaime: number; nb_commentaires: number }>;
  aimes: Set<string>;
  enregistres: Set<string>;
  demandes: Map<string, Demande>;
  offres: Map<string, string>;
  nbOffres: Map<string, number>;
};

// Tout ce qu'il faut pour afficher une liste de publications : auteurs, compteurs, mes j'aime, demandes liées
export async function contextePublications(sb: Sb, posts: Publication[], uid: string | null, artiste: boolean): Promise<Contexte> {
  const ids = posts.map((p) => p.id);
  const idsAuteurs = [...new Set(posts.map((p) => p.user_id))];
  const idsDemandes = [...new Set(posts.map((p) => p.quote_id).filter((x): x is string => !!x))];
  const vide = Promise.resolve({ data: [] as never[] });

  const [auteurs, stats, aimes, demandes, offres, comptes, enregs] = await Promise.all([
    idsAuteurs.length ? sb.from("profiles").select("id,full_name,city,avatar_url,role,specialties").in("id", idsAuteurs) : vide,
    ids.length ? sb.from("post_stats").select("post_id,nb_jaime,nb_commentaires").in("post_id", ids) : vide,
    uid && ids.length ? sb.from("post_likes").select("post_id").eq("user_id", uid).in("post_id", ids) : vide,
    idsDemandes.length ? sb.from("quotes").select(uid ? COLS_DEMANDE : COLS_DEMANDE_PUB).in("id", idsDemandes) : vide,
    uid && artiste && idsDemandes.length ? sb.from("quote_offers").select("quote_id,status").eq("artist_id", uid).in("quote_id", idsDemandes) : vide,
    idsDemandes.length ? sb.from("quote_offer_counts").select("quote_id,nb_offres").in("quote_id", idsDemandes) : vide,
    uid && ids.length ? sb.from("post_saves").select("post_id").eq("user_id", uid).in("post_id", ids) : vide,
  ]);

  return {
    auteurs: new Map(((auteurs.data ?? []) as Auteur[]).map((a) => [a.id, a])),
    stats: new Map(((stats.data ?? []) as { post_id: string; nb_jaime: number; nb_commentaires: number }[]).map((s) => [s.post_id, s])),
    aimes: new Set(((aimes.data ?? []) as { post_id: string }[]).map((l) => l.post_id)),
    enregistres: new Set(((enregs.data ?? []) as { post_id: string }[]).map((l) => l.post_id)),
    demandes: new Map(((demandes.data ?? []) as unknown as Demande[]).map((d) => [d.id, d])),
    offres: new Map(((offres.data ?? []) as { quote_id: string; status: string }[]).map((o) => [o.quote_id, o.status])),
    nbOffres: new Map(((comptes.data ?? []) as { quote_id: string; nb_offres: number }[]).map((c) => [c.quote_id, c.nb_offres])),
  };
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
