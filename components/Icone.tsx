// Icône du jeu commun (sprite injecté dans le layout)
// Un « nom » qui est une adresse d'image (logo de catégorie importé par un membre) s'affiche en image.
export function Icone({ nom, className = "i", style }: { nom: string; className?: string; style?: React.CSSProperties }) {
  if (/^(https?:)?\/\//.test(nom) || nom.startsWith("/")) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={`${className} i-img`} style={style} src={nom} alt="" aria-hidden="true" />;
  }
  return (
    <svg className={className} style={style} aria-hidden="true">
      <use href={`#${nom}`} />
    </svg>
  );
}

export function Etoile({ taille = 15 }: { taille?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={taille} height={taille} aria-hidden="true">
      <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" />
    </svg>
  );
}
