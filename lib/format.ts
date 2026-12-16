// Petits utilitaires d'affichage
export const ar = (n: number | null | undefined) =>
  n == null ? "à discuter" : `${n.toLocaleString("fr-FR").replace(/ | /g, " ")} Ar`;

export const initiales = (nom: string | null | undefined) =>
  (nom || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0]!.toUpperCase()).join("");

export function ilYa(date: string) {
  const s = (Date.now() - new Date(date).getTime()) / 1000;
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 172800) return "hier";
  if (s < 604800) return `il y a ${Math.floor(s / 86400)} jours`;
  return new Date(date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export const CATEGORIES: { slug: string; label: string; icon: string }[] = [
  { slug: "dessin", label: "Dessin", icon: "c-dessin" },
  { slug: "portrait", label: "Portrait", icon: "c-portrait" },
  { slug: "peinture-toile", label: "Peinture sur toile", icon: "c-toile" },
  { slug: "peinture-murale", label: "Peinture murale", icon: "c-murale" },
  { slug: "caricature", label: "Caricature", icon: "c-caricature" },
  { slug: "bande-dessinee", label: "Bande dessinée", icon: "c-bd" },
  { slug: "illustration", label: "Illustration", icon: "c-illustration" },
  { slug: "calligraphie", label: "Calligraphie", icon: "c-calligraphie" },
  { slug: "graphisme", label: "Graphisme & logo", icon: "c-graphisme" },
  { slug: "photographie", label: "Photographie", icon: "c-photo" },
  { slug: "art-numerique", label: "Art numérique", icon: "c-numerique" },
  { slug: "sculpture", label: "Sculpture", icon: "c-sculpture" },
  { slug: "sculpture-bois", label: "Sculpture sur bois", icon: "c-bois" },
  { slug: "poterie", label: "Poterie & céramique", icon: "c-poterie" },
  { slug: "raphia", label: "Raphia & vannerie", icon: "c-raphia" },
  { slug: "broderie", label: "Broderie & textile", icon: "c-broderie" },
  { slug: "papier-antemoro", label: "Papier antemoro", icon: "c-antemoro" },
  { slug: "bijoux", label: "Bijoux", icon: "c-bijoux" },
  { slug: "tatouage", label: "Tatouage", icon: "c-tatouage" },
  { slug: "autre", label: "Autre", icon: "c-autre" },
];
export const categorie = (slug: string | null | undefined) => CATEGORIES.find((c) => c.slug === slug);
