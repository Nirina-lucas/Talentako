// Petits outils de la messagerie, utilisables côté serveur et côté navigateur.
// Les heures sont toujours affichées à l'heure de Madagascar : le serveur et le navigateur écrivent la même chose.

export const FUSEAU = "Indian/Antananarivo";

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  kind: "texte" | "evenement" | "offre" | "commande" | string;
  body: string | null;
  image_url: string | null;
  meta: { order_id?: string; etape?: string; quote_id?: string; prix?: number | null } | null;
  created_at: string;
};

export type Commande = {
  id: string;
  kind: "oeuvre" | "devis" | "materiel" | "message";
  artwork_id: string | null;
  material_id: string | null;
  title: string | null;
  quantity: number;
  quote_id: string | null;
  client_id: string;
  artist_id: string;
  conversation_id: string | null;
  price: number;
  shipping_fee: number | null;
  deposit_amount: number | null;
  delivery_mode: string | null;
  city: string | null;
  note: string | null;
  payment_method: string | null;
  status: "envoyee" | "confirmee" | "acompte_paye" | "remise" | "terminee" | "annulee";
  confirmed_at: string | null;
  deposit_paid_at: string | null;
  delivered_at: string | null;
  received_at: string | null;
  created_at: string;
};

const jourCle = (d: Date) => d.toLocaleDateString("fr-CA", { timeZone: FUSEAU }); // 2026-12-16

export const heure = (date: string) =>
  new Date(date).toLocaleTimeString("fr-FR", { timeZone: FUSEAU, hour: "2-digit", minute: "2-digit" });

// « Aujourd'hui », « Hier », « Vendredi 26 décembre »
export function jour(date: string) {
  const d = new Date(date);
  const maintenant = new Date();
  if (jourCle(d) === jourCle(maintenant)) return "Aujourd'hui";
  if (jourCle(d) === jourCle(new Date(maintenant.getTime() - 86400000))) return "Hier";
  const t = d.toLocaleDateString("fr-FR", { timeZone: FUSEAU, weekday: "long", day: "numeric", month: "long" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const estAujourdhui = (date: string) => jourCle(new Date(date)) === jourCle(new Date());

// Pour la liste : « 11:42 », « Hier », « 12 déc. »
export function quand(date: string) {
  const j = jour(date);
  if (j === "Aujourd'hui") return heure(date);
  if (j === "Hier") return "Hier";
  return new Date(date).toLocaleDateString("fr-FR", { timeZone: FUSEAU, day: "numeric", month: "short" });
}

export const dateCourte = (date: string) =>
  new Date(date).toLocaleDateString("fr-FR", { timeZone: FUSEAU, day: "numeric", month: "long" });

// 250000 → « 250 000 » (sans « Ar », pour les gros chiffres)
export const nombre = (n: number | null | undefined) => (n ?? 0).toLocaleString("fr-FR").replace(/[  ]/g, " ");

export const prenom = (nom: string | null | undefined) => (nom || "Quelqu'un").split(/\s+/)[0];

export const PAIEMENTS: Record<string, string> = { mvola: "MVola", "orange-money": "Orange Money", "airtel-money": "Airtel Money" };

// Badge d'état en haut du fil
export function etatCommande(c: Pick<Commande, "status" | "kind"> | null) {
  if (!c) return null;
  switch (c.status) {
    case "envoyee": return { texte: "Commande envoyée", icone: "i-envoi" };
    case "confirmee": return { texte: c.kind === "devis" ? "Artiste choisi" : "Confirmée", icone: "i-coche" };
    case "acompte_paye": return { texte: "En cours", icone: "i-pinceau" };
    case "remise": return { texte: "Remise", icone: "i-colis" };
    case "terminee": return { texte: "Terminée", icone: "i-coche" };
    default: return null;
  }
}

const ICONES_ETAPE: Record<string, string> = {
  envoyee: "i-envoi", confirmee: "i-coche", acompte_paye: "i-mobile", remise: "i-colis", terminee: "i-coche", annulee: "i-croix",
};
export const iconeEtape = (etape: string | undefined) => ICONES_ETAPE[etape ?? ""] ?? "i-coche";

// Texte d'une étape de commande dans le fil : « Vous avez choisi Miharintsoa · 250 000 Ar »
export function texteEtape(m: Message, moiId: string, autreNom: string | null, clientId: string | null) {
  const moi = m.sender_id === moiId;
  const qui = moi ? "Vous avez" : `${prenom(autreNom)} a`;
  const suite = (m.body ?? "").includes(" · ") ? ` · ${(m.body ?? "").split(" · ").slice(1).join(" · ")}` : "";
  switch (m.meta?.etape) {
    case "envoyee": {
      const objet = (m.body ?? "").replace(/^Commande envoyée : /, "");
      return `${qui} envoyé une commande${objet ? ` : ${objet}` : ""}`;
    }
    case "confirmee":
      if ((m.sender_id && m.sender_id === clientId) || (m.body ?? "").startsWith("Artiste choisi")) return moi ? `Vous avez choisi ${prenom(autreNom)}${suite}` : `${prenom(autreNom)} vous a choisi${suite}`;
      return `${qui} confirmé la commande${suite}`;
    case "acompte_paye": return `${qui} indiqué : acompte payé${suite}`;
    case "remise": return `${qui} indiqué : œuvre remise`;
    case "terminee": return `${qui} confirmé la réception`;
    case "annulee": return `${qui} annulé la commande`;
    default: return m.body ?? "Commande mise à jour";
  }
}

// Aperçu du dernier message dans la liste
export function apercu(m: Message | null, moiId: string, autreNom: string | null) {
  if (!m) return "Nouvelle conversation";
  const moi = m.sender_id === moiId;
  if (m.kind === "offre") return moi ? "Vous avez confirmé l'offre" : `A confirmé votre offre${m.meta?.prix ? ` à ${nombre(m.meta.prix)} Ar` : ""}`;
  if (m.kind === "texte") {
    const t = m.body?.trim() || (m.image_url ? "Photo" : "");
    return moi ? `Vous : ${t}` : t;
  }
  return texteEtape(m, moiId, autreNom, null);
}
