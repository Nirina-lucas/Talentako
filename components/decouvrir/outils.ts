// Petits outils partagés par les pages « découvrir et commander » (accueil, artistes, œuvres, commande)
import { categorie } from "@/lib/format";

export type Stats = { artist_id: string; note: number | null; nb_avis: number; nb_ventes: number };

export type OeuvreCourte = {
  id: string;
  user_id: string;
  title: string;
  category: string | null;
  price: number | null;
  image_url: string | null;
  images: string[] | null;
  status: string;
  dimensions: string | null;
  materials: string | null;
  created_at: string;
};

// « 4,9 »
export const noteFr = (n: number | null | undefined) => (n == null ? null : Number(n).toFixed(1).replace(".", ","));

export const libelleCat = (slug: string | null | undefined) => categorie(slug)?.label ?? (slug ? slug : "Autre");
export const iconeCat = (slug: string | null | undefined) => categorie(slug)?.icon ?? "c-autre";

export const premiereImage = (o: { image_url: string | null; images?: string[] | null }) => o.image_url || o.images?.[0] || null;

export const prenom = (nom: string | null | undefined) => (nom || "l'artiste").split(/\s+/)[0];

export const MODES_REMISE: Record<string, { label: string; detail: string; icone: string }> = {
  "main-propre": { label: "En main propre", detail: "Rendez-vous avec l'artiste", icone: "i-gens" },
  envoi: { label: "Envoi", detail: "Par taxi-brousse ou colis, frais en plus", icone: "i-colis" },
  numerique: { label: "Fichier numérique", detail: "Envoyé dans la messagerie", icone: "i-image" },
};

export const PAIEMENTS = [
  { valeur: "mvola", label: "MVola", detail: "Telma" },
  { valeur: "orange-money", label: "Orange Money", detail: "Orange" },
  { valeur: "airtel-money", label: "Airtel Money", detail: "Airtel" },
];

// Contacts et réseaux d'un artiste, seulement ceux qu'il a rendus visibles
export function contactsVisibles(p: {
  whatsapp: string | null; contact_email: string | null; facebook: string | null; instagram: string | null; tiktok: string | null;
  links: { label: string; url: string }[] | null; contacts_visible: Record<string, boolean> | null;
}) {
  const vis = p.contacts_visible ?? { whatsapp: true, contact_email: true, facebook: true, instagram: true, tiktok: false };
  const lien = (v: string, base: string) => (/^https?:\/\//i.test(v) ? v : `${base}${v.replace(/^@/, "")}`);
  const sortie: { titre: string; href: string; icone: string; couleur: string }[] = [];
  if (p.whatsapp && vis.whatsapp) {
    let n = p.whatsapp.replace(/\D/g, "");
    if (n.startsWith("0")) n = `261${n.slice(1)}`;
    sortie.push({ titre: `WhatsApp ${p.whatsapp}`, href: `https://wa.me/${n}`, icone: "r-whatsapp", couleur: "#25A35A" });
  }
  if (p.contact_email && vis.contact_email) sortie.push({ titre: p.contact_email, href: `mailto:${p.contact_email}`, icone: "r-mail", couleur: "#56605A" });
  if (p.facebook && vis.facebook) sortie.push({ titre: "Facebook", href: lien(p.facebook, "https://facebook.com/"), icone: "r-facebook", couleur: "#1877F2" });
  if (p.instagram && vis.instagram) sortie.push({ titre: "Instagram", href: lien(p.instagram, "https://instagram.com/"), icone: "r-instagram", couleur: "#C13584" });
  if (p.tiktok && vis.tiktok) sortie.push({ titre: "TikTok", href: lien(p.tiktok, "https://www.tiktok.com/@"), icone: "r-tiktok", couleur: "#121815" });
  for (const l of p.links ?? []) if (l?.url) sortie.push({ titre: l.label || "Lien", href: lien(l.url, "https://"), icone: "r-lien", couleur: "#034231" });
  return sortie;
}

// Prix arrondi pour les repères (« 85 000 »)
export const milliers = (n: number) => Math.round(n).toLocaleString("fr-FR").replace(/[  ]/g, " ");
