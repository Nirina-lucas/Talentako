// Outils partagés par les pages Demandes de devis et Communauté
import { ar } from "@/lib/format";

export const STATUTS_OUVERTS = ["ouverte", "nouvelle"];

// Colonnes lisibles par tous ; les visiteurs n'ont pas le droit de lire desired_price
export const COLS_DEMANDE_PUB = "id,client_id,artist_id,title,project_type,category,brief,deadline,delay,city,delivery_mode,ref_images,is_public,status,chosen_artist_id,created_at,edited_at,format,features";
export const COLS_DEMANDE = `${COLS_DEMANDE_PUB},desired_price`;

export type Demande = {
  id: string;
  client_id: string;
  artist_id: string | null;
  title: string | null;
  project_type: string | null;
  category: string | null;
  brief: string | null;
  deadline: string | null;
  delay: string | null;
  city: string | null;
  delivery_mode: string | null;
  ref_images: string[] | null;
  is_public: boolean;
  status: string;
  chosen_artist_id: string | null;
  created_at: string;
  edited_at?: string | null;
  format?: string | null;
  features?: string | null;
  desired_price?: number | null;
};

export type Auteur = { id: string; full_name: string | null; city: string | null; avatar_url: string | null; role: string | null; specialties?: string[] | null };

export const titreDemande = (d: Pick<Demande, "title" | "project_type">) => d.title || d.project_type || "Demande de devis";

export const ouverte = (d: Pick<Demande, "status">) => STATUTS_OUVERTS.includes(d.status);

// Tranches de prix souhaité (filtre de la page Demandes)
export const TRANCHES: { cle: string; label: string; min: number; max: number }[] = [
  { cle: "0-50", label: "Moins de 50 000 Ar", min: 0, max: 50000 },
  { cle: "50-150", label: "50 000 à 150 000 Ar", min: 50000, max: 150000 },
  { cle: "150-300", label: "150 000 à 300 000 Ar", min: 150000, max: 300000 },
  { cle: "300+", label: "Plus de 300 000 Ar", min: 300000, max: Infinity },
];
export const dansTranche = (prix: number | null | undefined, cle: string) => {
  const t = TRANCHES.find((x) => x.cle === cle);
  return !!t && prix != null && prix >= t.min && prix < t.max;
};

// « 250 000 » et « Ar » séparés, pour les gros montants des cartes
export const montant = (n: number) => ar(n).replace(/ Ar$/, "");

export function echeance(d: Pick<Demande, "deadline" | "delay">) {
  if (d.deadline) return `Avant le ${new Date(d.deadline).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`;
  return d.delay || "Pas pressé";
}

export function remise(d: Pick<Demande, "delivery_mode" | "city">) {
  const ville = d.city ? `, ${d.city}` : "";
  if (d.delivery_mode === "envoi") return `Envoi possible${ville}`;
  if (d.delivery_mode === "numerique") return "Fichier numérique";
  if (d.delivery_mode === "main-propre") return `Remise en main propre${ville}`;
  return d.city || "Toute l'île";
}

export const remiseCourte = (d: Pick<Demande, "delivery_mode" | "city">) =>
  d.delivery_mode === "envoi" ? "Envoi" : d.delivery_mode === "numerique" ? "Fichier numérique" : `Main propre${d.city ? `, ${d.city}` : ""}`;

// Prénom + initiale du nom : « Rina A. »
export function nomCourt(nom: string | null | undefined) {
  const m = (nom || "Membre").trim().split(/\s+/);
  return m.length > 1 ? `${m[0]} ${m[m.length - 1]![0]!.toUpperCase()}.` : m[0]!;
}

export const estNouvelle = (date: string) => Date.now() - new Date(date).getTime() < 86400000;

// Construit une adresse en remplaçant ou retirant des paramètres
export function adresse(base: string, actuels: Record<string, string | undefined>, changes: Record<string, string | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...actuels, ...changes })) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

// Ajoute ou retire une valeur d'une liste « a,b,c »
export function basculer(liste: string[], valeur: string) {
  const n = liste.includes(valeur) ? liste.filter((x) => x !== valeur) : [...liste, valeur];
  return n.length ? n.join(",") : undefined;
}

// Les quatre sujets de la Communauté (un badge de couleur chacun : .cat.t-<cle>)
export const SUJETS: { cle: string; label: string }[] = [
  { cle: "devis", label: "Devis" },
  { cle: "collaboration", label: "Collaboration" },
  { cle: "question", label: "Question" },
];
export const sujetLabel = (cle: string) => (cle === "devis" ? "Demande de devis" : SUJETS.find((s) => s.cle === cle)?.label ?? "Question");

export const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;
