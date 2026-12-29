import Link from "next/link";
import { moi } from "@/lib/supabase/server";

type Colonne = { titre: string; liens: { href: string; label: string }[] };

// Les liens dépendent du compte : un visiteur voit « Se connecter », un membre ses raccourcis ;
// la vente d'œuvres et de matériel n'est proposée qu'aux artistes (et aux visiteurs, qui découvrent l'offre).
function colonnes(connecte: boolean, artiste: boolean, id: string | null): Colonne[] {
  return [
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
      ...(!connecte || artiste ? [
        { href: "#publier-oeuvre", label: "Vendre une œuvre" },
        { href: "#publier-materiel", label: "Vendre du matériel" },
      ] : [{ href: "#publier-question", label: "Poser une question" }]),
    ] },
    connecte
      ? { titre: "Mon compte", liens: [
          { href: "/profil", label: "Mon profil" },
          ...(artiste && id ? [{ href: `/artistes/${id}`, label: "Ma fiche publique" }] : []),
          { href: "/messages", label: "Messages" },
          { href: "/demandes?vue=miennes", label: artiste ? "Mes offres" : "Mes demandes" },
          { href: "/communaute?vue=enregistrees", label: "Enregistrées" },
        ] }
      : { titre: "Rejoindre", liens: [
          { href: "/connexion", label: "Se connecter" },
          { href: "/inscription", label: "Créer un compte" },
        ] },
  ];
}

// Pied de page commun : présentation courte, liens par rubrique, paiement
export async function Pied() {
  const { user, profil } = await moi();
  const connecte = !!user;
  const artiste = profil?.role === "artiste";
  const annee = new Date().getFullYear();
  return (
    <footer className="pied">
      <div className="pied-haut">
        <div className="pied-marque">
          <Link className="logo" href="/"><span className="m" /><span><b>Talentako</b><small>Réseau des arts à Madagascar</small></span></Link>
          <p>Les artistes de Madagascar vendent leurs œuvres et leur matériel, et réalisent des commandes sur mesure. Vous les contactez et les payez directement.</p>
          <p className="pied-paie">Paiement direct à l&apos;artiste : MVola, Orange Money, Airtel Money</p>
        </div>
        {colonnes(connecte, artiste, user?.id ?? null).map((c) => (
          <nav key={c.titre} aria-label={c.titre}>
            <b>{c.titre}</b>
            {c.liens.map((l) => (l.href.startsWith("#")
              ? <a key={l.href} href={l.href}>{l.label}</a>
              : <Link key={l.href} href={l.href}>{l.label}</Link>))}
            {connecte && c.titre === "Mon compte" ? (
              <form action="/deconnexion" method="post"><button type="submit" className="pied-sortie">Se déconnecter</button></form>
            ) : null}
          </nav>
        ))}
      </div>
      <div className="pied-bas">
        <span>© {annee} Talentako · Réseau indépendant des artistes de Madagascar</span>
      </div>
    </footer>
  );
}
