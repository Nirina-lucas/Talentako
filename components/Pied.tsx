import Link from "next/link";

export function Pied() {
  return (
    <footer>
      <span>TALENTAKO · Réseau indépendant des artistes de Madagascar</span>
      <nav>
        <Link href="/communaute?sujet=devis">Demandes de devis</Link>
        <Link href="/artistes">Artistes</Link>
        <Link href="/communaute">Communauté</Link>
      </nav>
    </footer>
  );
}
