import type { SupabaseClient } from "@supabase/supabase-js";
import { apercu, type Message } from "./outils";

export type Personne = { id: string; full_name: string | null; avatar_url: string | null; role: "artiste" | "client"; city: string | null; available: boolean | null };

export type LigneConversation = {
  id: string;
  autre: Personne | null;
  quand: string;            // date du dernier message
  apercu: string;
  nonLus: number;
  confirmee: boolean;       // une offre confirmée ou une commande en cours
  archivee: boolean;        // archivée par moi
  etiquette: string | null; // « Confirmé », « En cours »…
  demande: { id: string; title: string; mienne: boolean } | null;
};

export type Groupe = { titre: string; sousTitre: string | null; lignes: LigneConversation[] };

const ETIQUETTES: Record<string, string> = {
  envoyee: "Commande", confirmee: "Confirmé", acompte_paye: "En cours", remise: "Remise", terminee: "Terminée",
};

// Toutes mes conversations, du plus récent au plus ancien, avec l'autre personne, le dernier message et les non-lus
export async function chargerConversations(sb: SupabaseClient, moiId: string): Promise<LigneConversation[]> {
  const { data: mes } = await sb
    .from("conversation_members")
    .select("conversation_id,last_read_at,archived_at,hidden,conversations(id,quote_id,artwork_id,last_message_at)")
    .eq("user_id", moiId)
    .eq("hidden", false); // supprimées pour moi : absentes jusqu'au prochain message
  const lignes = (mes ?? [])
    .map((m) => ({ lu: m.last_read_at as string, archivee: !!m.archived_at, c: m.conversations as unknown as { id: string; quote_id: string | null; artwork_id: string | null; last_message_at: string } | null }))
    .filter((m): m is { lu: string; archivee: boolean; c: { id: string; quote_id: string | null; artwork_id: string | null; last_message_at: string } } => !!m.c);
  if (!lignes.length) return [];
  const ids = lignes.map((l) => l.c.id);
  const demandesIds = [...new Set(lignes.map((l) => l.c.quote_id).filter(Boolean))] as string[];

  const [{ data: autres }, { data: demandes }, { data: commandes }, { data: offres }, derniers] = await Promise.all([
    sb.from("conversation_members").select("conversation_id,profiles(id,full_name,avatar_url,role,city,available)").in("conversation_id", ids).neq("user_id", moiId),
    demandesIds.length ? sb.from("quotes").select("id,title,client_id").in("id", demandesIds) : Promise.resolve({ data: [] as { id: string; title: string; client_id: string }[] }),
    sb.from("orders").select("conversation_id,status,created_at").in("conversation_id", ids).neq("status", "annulee").order("created_at", { ascending: false }),
    sb.from("messages").select("conversation_id").in("conversation_id", ids).eq("kind", "offre"),
    Promise.all(
      lignes.map(async (l) => {
        const nonLu = new Date(l.c.last_message_at) > new Date(l.lu);
        const [{ data: dernier }, compte] = await Promise.all([
          sb.from("messages").select("*").eq("conversation_id", l.c.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
          nonLu
            ? sb.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", l.c.id).gt("created_at", l.lu).neq("sender_id", moiId)
            : Promise.resolve({ count: 0 }),
        ]);
        return { id: l.c.id, dernier: dernier as Message | null, nonLus: nonLu ? Math.max(compte.count ?? 0, 1) : 0 };
      }),
    ),
  ]);

  const autreDe = new Map((autres ?? []).map((a) => [a.conversation_id as string, a.profiles as unknown as Personne | null]));
  const demandeDe = new Map((demandes ?? []).map((d) => [d.id as string, d as { id: string; title: string; client_id: string }]));
  const statutDe = new Map<string, string>();
  for (const c of commandes ?? []) if (!statutDe.has(c.conversation_id as string)) statutDe.set(c.conversation_id as string, c.status as string);
  const avecOffre = new Set((offres ?? []).map((o) => o.conversation_id as string));
  const infos = new Map(derniers.map((d) => [d.id, d]));

  return lignes
    .sort((a, b) => +new Date(b.c.last_message_at) - +new Date(a.c.last_message_at))
    .map((l) => {
      const autre = autreDe.get(l.c.id) ?? null;
      const info = infos.get(l.c.id);
      const statut = statutDe.get(l.c.id);
      const d = l.c.quote_id ? demandeDe.get(l.c.quote_id) : undefined;
      return {
        id: l.c.id,
        autre,
        quand: info?.dernier?.created_at ?? l.c.last_message_at,
        apercu: apercu(info?.dernier ?? null, moiId, autre?.full_name ?? null),
        nonLus: info?.nonLus ?? 0,
        confirmee: !!statut || avecOffre.has(l.c.id),
        archivee: l.archivee,
        etiquette: statut ? ETIQUETTES[statut] ?? null : avecOffre.has(l.c.id) ? "Confirmé" : null,
        demande: d ? { id: d.id, title: d.title, mienne: d.client_id === moiId } : null,
      };
    });
}

// « Vos demandes » (une rubrique par demande que j'ai publiée) puis « Autres échanges »
export function grouper(lignes: LigneConversation[]): Groupe[] {
  const parDemande = new Map<string, Groupe>();
  const autres: LigneConversation[] = [];
  for (const l of lignes) {
    if (l.demande?.mienne) {
      const g = parDemande.get(l.demande.id) ?? { titre: "Votre demande", sousTitre: l.demande.title, lignes: [] };
      g.lignes.push(l);
      parDemande.set(l.demande.id, g);
    } else autres.push(l);
  }
  const groupes = [...parDemande.values()];
  if (autres.length) groupes.push({ titre: groupes.length ? "Autres échanges" : "Vos échanges", sousTitre: null, lignes: autres });
  return groupes;
}
