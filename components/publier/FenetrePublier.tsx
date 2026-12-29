"use client";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { Icone } from "@/components/Icone";
import { FormulaireDemande } from "@/components/devis/FormulaireDemande";
import { FormulairePost, type SujetPost } from "./FormulairePost";
import { FormulaireOeuvre } from "./FormulaireOeuvre";
import { FormulaireMateriel } from "./FormulaireMateriel";
import "@/app/styles/devis.css";

type Etape = "choix" | "devis" | SujetPost | "oeuvre" | "materiel";

const CARTES: { cle: Exclude<Etape, "choix">; titre: string; texte: string; icone: string; artiste?: boolean }[] = [
  { cle: "devis", titre: "Demande de devis", texte: "Un projet à confier, avec le prix que vous souhaitez.", icone: "i-devis" },
  { cle: "collaboration", titre: "Collaboration", texte: "Trouver un partenaire pour un projet ou une commande.", icone: "i-gens" },
  { cle: "question", titre: "Question", texte: "Demander conseil : prix, technique, fournisseur.", icone: "i-bulle" },
  { cle: "oeuvre", titre: "Œuvre", texte: "Mettre une de vos œuvres en vente.", icone: "i-image", artiste: true },
  { cle: "materiel", titre: "Matériel", texte: "Vendre votre matériel : pinceaux, toiles, outils…", icone: "i-pinceau", artiste: true },
];

const abonner = (f: () => void) => { window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); };
const lireAncre = () => window.location.hash;

// Fenêtre « + Publier », la même pour tous : on choisit d'abord la catégorie, puis le formulaire s'affiche.
// #publier ouvre le choix ; #publier-devis, #publier-question… ouvrent directement un formulaire.
export function FenetrePublier({ userId, artiste, nom, ville }: { userId: string | null; artiste: boolean; nom: string | null; ville: string | null }) {
  const ancre = useSyncExternalStore(abonner, lireAncre, () => "");
  const ouverte = ancre === "#publier" || ancre.startsWith("#publier-");
  const demandee = ancre.startsWith("#publier-") ? (ancre.slice(9) as Etape) : "choix";
  const [choisie, setChoisie] = useState<{ ancre: string; etape: Etape } | null>(null);
  // L'étape suit l'ancre, sauf si l'on a choisi une carte depuis cette même ancre
  const etapeBrute = choisie && choisie.ancre === ancre ? choisie.etape : demandee;
  const etape: Etape = CARTES.some((c) => c.cle === etapeBrute && (!c.artiste || artiste)) ? etapeBrute : "choix";
  const [moyennes, setMoyennes] = useState<Record<string, number>>({});

  // Prix souhaité moyen par catégorie (repère du formulaire de demande), chargé à la première ouverture
  useEffect(() => {
    if (etape !== "devis" || Object.keys(moyennes).length) return;
    supabaseNavigateur().from("quotes").select("category,desired_price").eq("is_public", true).in("status", ["ouverte", "nouvelle"]).not("desired_price", "is", null).limit(1000)
      .then(({ data }) => {
        const s: Record<string, { s: number; n: number }> = {};
        for (const q of (data ?? []) as { category: string | null; desired_price: number }[]) {
          const k = q.category || "autre";
          s[k] = { s: (s[k]?.s ?? 0) + q.desired_price, n: (s[k]?.n ?? 0) + 1 };
        }
        setMoyennes(Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Math.round(v.s / v.n / 1000) * 1000])));
      });
  }, [etape, moyennes]);

  const choisir = (e: Etape) => setChoisie({ ancre, etape: e });
  const retour = () => setChoisie({ ancre, etape: "choix" });
  const cartes = CARTES.filter((c) => !c.artiste || artiste);

  let boite: React.ReactNode;
  if (!userId) {
    boite = (
      <div className="boite boite-simple"><div className="form">
        <div className="haut"><h2>Publier</h2><a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a></div>
        <p className="sous">Connectez-vous pour publier une demande de devis, une collaboration ou une question.</p>
        <div className="actions">
          <Link className="btn btn-ligne" href="/inscription">Créer un compte</Link>
          <Link className="btn btn-accent" href="/connexion?suite=%2Fcommunaute">Se connecter</Link>
        </div>
      </div></div>
    );
  } else if (etape === "choix") {
    boite = (
      <div className="boite boite-simple"><div className="form">
        <div className="haut"><h2>Que voulez-vous publier ?</h2><a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a></div>
        <p className="sous">{artiste ? "Les demandes, collaborations et questions paraissent dans la Communauté ; vos œuvres et votre matériel, dans leurs onglets et sur votre fiche." : "Votre publication paraît dans la Communauté."}</p>
        <div className={`cartes-pub n${cartes.length}`}>
          {cartes.map((c) => (
            <button type="button" key={c.cle} className={`carte-pub t-${c.cle}`} onClick={() => choisir(c.cle)}>
              <span className="ic"><Icone nom={c.icone} /></span>
              <b>{c.titre}</b>
              <span>{c.texte}</span>
            </button>
          ))}
        </div>
      </div></div>
    );
  } else if (etape === "devis") {
    boite = (
      <div className="boite boite-large">
        <div className="haut-large">
          <button type="button" className="retour-p" onClick={retour}><Icone nom="i-retour" />Retour</button>
          <h2>Demande de devis</h2>
          <a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a>
        </div>
        <div className="p-publier"><FormulaireDemande userId={userId} nom={nom} villeParDefaut={ville ?? ""} artiste={null} moyennes={moyennes} /></div>
      </div>
    );
  } else if (etape === "materiel") {
    boite = <div className="boite boite-simple"><FormulaireMateriel key={ancre} userId={userId} villeParDefaut={ville} onRetour={retour} /></div>;
  } else if (etape === "oeuvre") {
    boite = <FormulaireOeuvre key={ancre} userId={userId} onRetour={retour} />;
  } else {
    boite = <div className="boite boite-simple"><FormulairePost key={etape} sujet={etape} userId={userId} onRetour={retour} /></div>;
  }

  return <div className={`modale${ouverte ? " ouverte" : ""}`} id="publier">{boite}</div>;
}
