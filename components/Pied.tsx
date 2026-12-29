import Link from "next/link";

export function Pied() {
  return (
    <footer>
      <span>TALENTAKO · Réseau indépendant des artistes de Madagascar</span>
      <nav>
        <Link href="/oeuvres">Œuvres</Link>
        <Link href="/materiel">Matériel</Link>
        <Link href="/communaute">Communauté</Link>
        <Link href="/artistes">Artistes</Link>
        <Link href="/">Découvrir</Link>
      </nav>
    </footer>
  );
}
