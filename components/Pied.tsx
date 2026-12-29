import Link from "next/link";

const COLONNES: { titre: string; liens: { href: string; label: string }[] }[] = [
  { titre: "Explorer", liens: [
    { href: "/oeuvres", label: "Œuvres" },
    { href: "/materiel", label: "Matériel" },
    { href: "/artistes", label: "Artistes" },
    { href: "/communaute", label: "Communauté" },
    { href: "/", label: "Découvrir" },
  ] },
  { titre: "Publier", liens: [
    { href: "#publier", label: "Publier" },
    { href: "#publier-devis", label: "Demander un devis" },
    { href: "#publier-oeuvre", label: "Vendre une œuvre" },
    { href: "#publier-materiel", label: "Vendre du matériel" },
  ] },
  { titre: "Mon compte", liens: [
    { href: "/connexion", label: "Se connecter" },
    { href: "/inscription", label: "Créer un compte" },
    { href: "/messages", label: "Messages" },
    { href: "/demandes?vue=miennes", label: "Mes demandes et offres" },
    { href: "/profil", label: "Mon profil" },
  ] },
];

// Pied de page commun : présentation courte, liens par rubrique, paiement
export function Pied() {
  const annee = new Date().getFullYear();
  return (
    <footer className="pied">
      <div className="pied-haut">
        <div className="pied-marque">
          <Link className="logo" href="/"><span className="m" /><span><b>Talentako</b><small>Réseau des arts à Madagascar</small></span></Link>
          <p>Les artistes de Madagascar vendent leurs œuvres et leur matériel, et réalisent des commandes sur mesure. Vous les contactez et les payez directement.</p>
          <p className="pied-paie">Paiement direct à l&apos;artiste : MVola, Orange Money, Airtel Money</p>
        </div>
        {COLONNES.map((c) => (
          <nav key={c.titre} aria-label={c.titre}>
            <b>{c.titre}</b>
            {c.liens.map((l) => (l.href.startsWith("#")
              ? <a key={l.href} href={l.href}>{l.label}</a>
              : <Link key={l.href} href={l.href}>{l.label}</Link>))}
          </nav>
        ))}
      </div>
      <div className="pied-bas">
        <span>© {annee} Talentako · Réseau indépendant des artistes de Madagascar</span>
      </div>
    </footer>
  );
}
