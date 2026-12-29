"use server";
import { redirect } from "next/navigation";
import { moi } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();
const vers = (conv: string, message: string) => `/messages/${UUID.test(conv) ? conv : ""}?toast=${encodeURIComponent(message)}`;
const montantDe = (v: string) => {
  const n = Number(v.replace(/[^\d]/g, ""));
  return v && Number.isFinite(n) && n > 0 ? Math.round(n) : null;
};

async function connecte() {
  const { sb, user } = await moi();
  if (!user) redirect("/connexion");
  return sb;
}

// Le client choisit l'artiste qui a confirmé son offre
export async function choisirArtiste(f: FormData) {
  const conv = texte(f, "conversation");
  const sb = await connecte();
  const { error } = await sb.rpc("choisir_artiste", { demande: texte(f, "demande"), artiste: texte(f, "artiste") });
  redirect(vers(conv, error ? error.message : `${texte(f, "prenom") || "L'artiste"} est prévenu, vous pouvez commencer`));
}

const MESSAGES_ETAPE: Record<string, string> = {
  confirmee: "Commande confirmée, le client est prévenu",
  acompte_paye: "Acompte signalé à l'artiste",
  remise: "Le client est prévenu de la remise",
  terminee: "Réception confirmée, la commande est terminée",
  annulee: "Commande annulée",
};

// Faire avancer une commande (chacun ses étapes, vérifié par la base)
export async function avancerCommande(f: FormData) {
  const conv = texte(f, "conversation");
  const etape = texte(f, "etape");
  if (!MESSAGES_ETAPE[etape]) redirect(vers(conv, "Étape inconnue"));
  const sb = await connecte();
  const { error } = await sb.rpc("avancer_commande", { commande: texte(f, "commande"), etape, montant: montantDe(texte(f, "montant")) });
  redirect(vers(conv, error ? error.message : MESSAGES_ETAPE[etape]));
}

// Avis après réception confirmée
export async function donnerAvis(f: FormData) {
  const conv = texte(f, "conversation");
  const note = Math.min(5, Math.max(1, Number(texte(f, "note")) || 5));
  const points = f.getAll("points").map(String).filter(Boolean).slice(0, 8);
  const photo = texte(f, "photo");
  const sb = await connecte();
  const { error } = await sb.rpc("donner_avis", {
    commande: texte(f, "commande"),
    note,
    points,
    texte: texte(f, "commentaire").slice(0, 2000) || null,
    photo: photo.startsWith("http") ? photo : null,
  });
  redirect(vers(conv, error ? error.message : "Merci ! Votre avis est publié sur sa fiche"));
}

// Archiver, désarchiver ou supprimer (pour moi seulement) une conversation
export async function rangerConversation(f: FormData) {
  const conv = texte(f, "conversation");
  const action = texte(f, "action");
  if (!UUID.test(conv) || !["archiver", "desarchiver", "supprimer"].includes(action)) redirect("/messages");
  const sb = await connecte();
  const { error } = await sb.rpc("ranger_conversation", { conv, action });
  if (error) redirect(vers(conv, error.message));
  if (action === "desarchiver") redirect(vers(conv, "Conversation désarchivée"));
  redirect(`/messages?toast=${encodeURIComponent(action === "archiver" ? "Conversation archivée : retrouvez-la dans « Archivées »" : "Conversation supprimée de votre messagerie")}`);
}

// Commande simple passée depuis la conversation (prix convenu ensemble) ; l'artiste la confirme ensuite
export async function commanderParMessage(f: FormData) {
  const conv = texte(f, "conversation");
  if (!UUID.test(conv)) redirect("/messages");
  const prix = montantDe(texte(f, "prix"));
  if (prix == null) redirect(vers(conv, "Indiquez le prix convenu"));
  const quantite = Math.max(1, Math.round(Number(texte(f, "quantite"))) || 1);
  const sb = await connecte();
  const { error } = await sb.rpc("commander_par_message", { conv, titre: texte(f, "titre"), prix, quantite, mot: texte(f, "mot") || null });
  redirect(vers(conv, error ? error.message : "Commande envoyée : l'artiste la confirme dans la conversation"));
}
