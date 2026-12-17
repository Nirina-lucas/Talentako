import Link from "next/link";
import { Icone } from "@/components/Icone";
import { categorie, ilYa } from "@/lib/format";
import { confirmerOffre, contacter, supprimerDemande } from "@/app/(site)/demandes/actions";
import { MenuAuteur } from "@/components/communaute/MenuAuteur";
import { type Auteur, type Demande, echeance, estNouvelle, montant, nomCourt, ouverte, pluriel, remise, titreDemande } from "./outils";

export type Mode = "visiteur" | "artiste" | "client" | "proprio";

// Une demande de devis en carte (page Demandes)
export function CarteDemande({ d, auteur, mode, offre, nbOffres, retour }: {
  d: Demande; auteur: Auteur | undefined; mode: Mode; offre?: string | null; nbOffres: number; retour: string;
}) {
  const cat = categorie(d.category);
  const qui = nomCourt(auteur?.full_name);
  return (
    <article className="dem" id={`d-${d.id}`}>
      <div>
        <div className="meta">
          {estNouvelle(d.created_at) && ouverte(d) ? <span className="cat neuf">Nouveau</span> : null}
          {!ouverte(d) ? <span className="cat">{d.status === "artiste_trouve" ? "Artiste trouvé" : "Fermée"}</span> : null}
          {cat ? <span className="cat">{cat.label}</span> : null}
          <span className="qui">Publié {ilYa(d.created_at)} · {mode === "proprio" ? "par vous" : `${qui}${d.city ? `, ${d.city}` : ""}`}{d.edited_at ? " · modifiée" : ""}</span>
          {mode === "proprio" ? (
            <MenuAuteur
              modifier={d.chosen_artist_id || d.status === "artiste_trouve" ? null : `/demandes/${d.id}/modifier`}
              action={supprimerDemande}
              champs={{ demande: d.id, retour }}
              quoi="cette demande et sa publication dans la Communauté"
              bloque={d.chosen_artist_id || d.status === "artiste_trouve" ? "Artiste choisi : la demande ne peut plus être supprimée" : null}
            />
          ) : null}
        </div>
        <h2>{titreDemande(d)}</h2>
        {d.brief ? <p>{d.brief}</p> : null}
        {d.ref_images?.length ? (
          <div className="refs">{d.ref_images.slice(0, 4).map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" style={{ backgroundImage: `url(${u})` }} aria-label="Image de référence" />)}</div>
        ) : null}
        <div className="infos">
          <span><Icone nom="i-colis" />{echeance(d)}</span>
          <span><Icone nom="i-lieu" />{remise(d)}</span>
        </div>
      </div>
      <div className="droite">
        <small>Prix souhaité</small>
        {mode === "visiteur" ? (
          <>
            <span className="verrou"><Icone nom="i-cadenas" />Prix visible une fois connecté</span>
            <Link className="btn btn-accent" href={`/connexion?suite=${encodeURIComponent(retour)}`}><Icone nom="i-cadenas" />Se connecter</Link>
          </>
        ) : (
          <>
            {d.desired_price != null ? <span className="budget">{montant(d.desired_price)} <small>Ar</small></span> : <span className="budget petit">À discuter</span>}
            <ActionsDemande d={d} mode={mode} offre={offre} nbOffres={nbOffres} retour={retour} qui={qui} />
          </>
        )}
      </div>
    </article>
  );
}

function ActionsDemande({ d, mode, offre, nbOffres, retour, qui }: { d: Demande; mode: Mode; offre?: string | null; nbOffres: number; retour: string; qui: string }) {
  if (mode === "proprio") {
    return (
      <>
        <span className="prop"><Icone nom="i-gens" />{nbOffres ? `${pluriel(nbOffres, "artiste a", "artistes ont")} confirmé l'offre` : "Aucune offre pour l'instant"}</span>
        <div className="boutons-d"><Link className="btn btn-ligne" href={`/demandes?vue=miennes#d-${d.id}`}>{nbOffres ? "Voir les offres" : "Gérer ma demande"}</Link></div>
      </>
    );
  }
  if (mode === "client") {
    return <span className="prop"><Icone nom="i-gens" />{nbOffres ? `${pluriel(nbOffres, "artiste a", "artistes ont")} confirmé` : "Les artistes peuvent confirmer"}</span>;
  }
  // Artiste
  if (offre) {
    return (
      <form className="deja" action={contacter}>
        <input type="hidden" name="autre" value={d.client_id} /><input type="hidden" name="demande" value={d.id} /><input type="hidden" name="retour" value={retour} />
        <b>{offre === "choisie" ? "Le client vous a choisi" : offre === "non-retenue" ? "Offre non retenue" : "Vous avez confirmé l'offre"}</b>
        {offre === "confirmee" ? `${qui} a été prévenu.` : null}
        <button type="submit" className="lien"><Icone nom="i-bulle" />Voir la conversation</button>
      </form>
    );
  }
  if (!ouverte(d)) return <div className="deja"><b>{d.status === "artiste_trouve" ? "Un artiste a été choisi" : "Demande fermée"}</b>Elle ne reçoit plus d&apos;offres.</div>;
  return (
    <form className="boutons-d">
      <input type="hidden" name="demande" value={d.id} /><input type="hidden" name="autre" value={d.client_id} /><input type="hidden" name="retour" value={retour} />
      <button className="btn btn-accent" formAction={confirmerOffre}>Confirmer l&apos;offre</button>
      <button className="btn btn-ligne" formAction={contacter}>Contacter</button>
    </form>
  );
}
