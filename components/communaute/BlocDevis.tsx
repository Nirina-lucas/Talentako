import Link from "next/link";
import { Icone } from "@/components/Icone";
import { ar, categorie } from "@/lib/format";
import { confirmerOffre, contacter } from "@/app/(site)/demandes/actions";
import { type Demande, echeance, ouverte, pluriel, remiseCourte } from "@/components/devis/outils";

// Bloc « prix souhaité » d'une publication de type devis, avec les actions selon le rôle
export function BlocDevis({ q, role, uid, offre, nbOffres, retour }: {
  q: Demande; role: "visiteur" | "artiste" | "client"; uid: string | null; offre?: string | null; nbOffres: number; retour: string;
}) {
  const proprio = uid === q.client_id;
  return (
    <div className="offre">
      <div><small>Prix souhaité</small>
        {role === "visiteur" ? <span className="verrou"><Icone nom="i-cadenas" />Visible une fois connecté</span> : <b>{ar(q.desired_price)}</b>}
      </div>
      <div><small>Catégorie</small><span>{categorie(q.category)?.label ?? "Autre"}</span></div>
      <div><small>{q.deadline ? "Quand" : "Remise"}</small><span>{q.deadline ? echeance(q) : remiseCourte(q)}</span></div>
      <Actions q={q} role={role} proprio={proprio} offre={offre} nbOffres={nbOffres} retour={retour} />
    </div>
  );
}

function Actions({ q, role, proprio, offre, nbOffres, retour }: { q: Demande; role: string; proprio: boolean; offre?: string | null; nbOffres: number; retour: string }) {
  const caches = <><input type="hidden" name="demande" value={q.id} /><input type="hidden" name="autre" value={q.client_id} /><input type="hidden" name="retour" value={retour} /></>;
  if (role === "visiteur") {
    return <div className="boutons"><Link className="btn btn-accent" href={`/connexion?suite=${encodeURIComponent(retour)}`}><Icone nom="i-cadenas" />Se connecter</Link></div>;
  }
  if (proprio) {
    return (
      <div className="boutons">
        <span className="note">{nbOffres ? `${pluriel(nbOffres, "artiste a", "artistes ont")} confirmé l'offre` : "Votre demande : aucune offre pour l'instant"}</span>
        <Link className="btn btn-ligne" href={`/demandes?vue=miennes#d-${q.id}`}>{nbOffres ? "Voir les offres" : "Gérer ma demande"}</Link>
      </div>
    );
  }
  if (role !== "artiste") return null;
  if (offre) {
    return (
      <form className="boutons" action={contacter}>
        {caches}
        <span className="note"><Icone nom="i-coche" />{offre === "choisie" ? "Le client vous a choisi" : offre === "non-retenue" ? "Offre non retenue" : "Vous avez confirmé l'offre"}</span>
        <button className="btn btn-ligne" type="submit">Voir la conversation</button>
      </form>
    );
  }
  if (!ouverte(q)) return <div className="boutons"><span className="note">{q.status === "artiste_trouve" ? "Un artiste a été choisi" : "Demande fermée"}</span></div>;
  return (
    <form className="boutons">
      {caches}
      <button className="btn btn-accent" formAction={confirmerOffre}>Confirmer l&apos;offre</button>
      <button className="btn btn-ligne" formAction={contacter}>Contacter</button>
    </form>
  );
}
