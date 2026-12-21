import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Icone } from "@/components/Icone";
import { grouper, type LigneConversation } from "./donnees";
import { quand } from "./outils";

export type Filtre = "tous" | "nonlus" | "confirmees" | "archivees";

export const lireFiltre = (v: string | string[] | undefined): Filtre => (v === "nonlus" || v === "confirmees" || v === "archivees" ? v : "tous");

// Colonne de gauche : onglets, conversations groupées (vos demandes, autres échanges)
export function ListeConversations({ lignes, actif, filtre, chemin }: { lignes: LigneConversation[]; actif: string | null; filtre: Filtre; chemin: string }) {
  const actives = lignes.filter((l) => !l.archivee);
  const nbNonLues = actives.filter((l) => l.nonLus > 0).length;
  const nbArchivees = lignes.length - actives.length;
  const visibles = filtre === "archivees"
    ? lignes.filter((l) => l.archivee)
    : actives.filter((l) => (filtre === "nonlus" ? l.nonLus > 0 || l.id === actif : filtre === "confirmees" ? l.confirmee : true));
  const groupes = grouper(visibles);
  const lien = (f: Filtre) => (f === "tous" ? chemin : `${chemin}?filtre=${f}`);
  const suffixe = filtre === "tous" ? "" : `?filtre=${filtre}`;

  return (
    <aside className="convs">
      <div className="haut">
        <h1>Messages</h1>
        <nav className="onglets" aria-label="Filtrer les conversations">
          <Link className={`puce${filtre === "tous" ? " on" : ""}`} href={lien("tous")} replace scroll={false}>Tous</Link>
          <Link className={`puce${filtre === "nonlus" ? " on" : ""}`} href={lien("nonlus")} replace scroll={false}>Non lus{nbNonLues ? <b className="nb">{nbNonLues}</b> : null}</Link>
          <Link className={`puce${filtre === "confirmees" ? " on" : ""}`} href={lien("confirmees")} replace scroll={false}>Confirmées</Link>
          <Link className={`puce${filtre === "archivees" ? " on" : ""}`} href={lien("archivees")} replace scroll={false}>Archivées{nbArchivees ? <b className="nb gris">{nbArchivees}</b> : null}</Link>
        </nav>
      </div>

      <div className="defile-convs">
        {groupes.length === 0 ? (
          <div className="vide-liste">
            <Icone nom={filtre === "tous" ? "i-bulle" : filtre === "nonlus" ? "i-coche" : filtre === "archivees" ? "i-colis" : "i-devis"} />
            <b>{filtre === "tous" ? "Aucune conversation" : filtre === "nonlus" ? "Tout est lu" : filtre === "archivees" ? "Aucune conversation archivée" : "Aucune offre confirmée"}</b>
            <span>
              {filtre === "tous"
                ? "Écrivez à un artiste depuis sa fiche, ou publiez une demande de devis : les échanges arrivent ici."
                : filtre === "nonlus"
                  ? "Vous avez lu tous vos messages."
                  : filtre === "archivees"
                    ? "Archivez une conversation depuis son menu « ⋯ » : elle revient d'elle-même au prochain message."
                    : "Les conversations avec une offre confirmée ou une commande apparaissent ici."}
            </span>
            {filtre === "tous" ? <Link className="btn btn-accent" href="/artistes">Voir les artistes</Link> : <Link className="btn btn-ligne" href={chemin}>Voir tous les messages</Link>}
          </div>
        ) : (
          groupes.map((g, i) => (
            <div key={`${g.titre}-${g.sousTitre ?? i}`} className="groupe">
              <div className="groupe-t">{g.titre}{g.sousTitre ? <b>{g.sousTitre}</b> : null}</div>
              {g.lignes.map((l) => (
                <Link key={l.id} className={`conv${l.id === actif ? " on" : ""}${l.nonLus ? " non-lue" : ""}`} href={`/messages/${l.id}${suffixe}`} aria-current={l.id === actif ? "page" : undefined}>
                  <Avatar nom={l.autre?.full_name ?? null} url={l.autre?.avatar_url} taille={46} className="av" />
                  <div className="txt">
                    <b>{l.autre?.full_name ?? "Compte supprimé"}</b>
                    <span>{l.apercu}</span>
                  </div>
                  <div className="d">
                    <span className="h-c">{quand(l.quand)}</span>
                    {l.nonLus ? <span className="nonlu">{l.nonLus > 9 ? "9+" : l.nonLus}</span> : l.etiquette ? <span className="prixp">{l.etiquette}</span> : null}
                  </div>
                </Link>
              ))}
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
