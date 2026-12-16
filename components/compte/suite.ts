// Adresse de retour sûre (chemin interne uniquement)
export function suiteSure(v: string | null | undefined, defaut = "/") {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : defaut;
}

// Ajoute ?toast=… à une adresse interne
export function avecToast(chemin: string, texte: string) {
  const [base, ancre] = chemin.split("#");
  const sep = base!.includes("?") ? "&" : "?";
  return `${base}${sep}toast=${encodeURIComponent(texte)}${ancre ? `#${ancre}` : ""}`;
}
