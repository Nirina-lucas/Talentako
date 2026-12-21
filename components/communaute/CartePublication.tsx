import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Icone } from "@/components/Icone";
import { ar, categorie, ilYa } from "@/lib/format";
import { contacter } from "@/app/(site)/demandes/actions";
import { pluriel, sujetLabel } from "@/components/devis/outils";
import { Jaime } from "./Jaime";
import { Enregistrer } from "./Enregistrer";
import { MenuAuteur } from "./MenuAuteur";
import { supprimerPublication } from "@/app/(site)/communaute/actions";
import { BlocDevis } from "./BlocDevis";
import type { Contexte, Publication } from "./donnees";

type Role = "visiteur" | "artiste" | "client";

// Une publication du fil de la Communauté (4-Communaute)
export function CartePublication({ p, ctx, uid, role, retour }: { p: Publication; ctx: Contexte; uid: string | null; role: Role; retour: string }) {
  const a = ctx.auteurs.get(p.user_id);
  const s = ctx.stats.get(p.id);
  const q = p.quote_id ? ctx.demandes.get(p.quote_id) : undefined;
  const lien = `/communaute/${p.id}`;
  return (
    <article className={`sujet${p.topic === "devis" ? " devis" : ""}`}>
      <Link href={a?.role === "artiste" ? `/artistes/${a.id}` : lien} className="av-lien" aria-label={a?.full_name ?? "Membre"}><Avatar nom={a?.full_name ?? null} url={a?.avatar_url} taille={48} className="av" /></Link>
      <div>
        <div className="meta"><b>{a?.full_name ?? "Membre"}</b>{a?.city ? ` · ${a.city}` : ""} · {ilYa(p.created_at)}{p.edited_at ? " · modifiée" : ""}</div>
        <h3><Link href={lien}>{p.title || "Sans titre"}</Link></h3>
        <InfosPost p={p} />
        {p.body ? <p>{p.body}</p> : null}
        {p.images?.length ? <div className="photos">{p.images.slice(0, 4).map((u) => <Link key={u} href={lien} style={{ backgroundImage: `url(${u})` }} aria-label="Photo" />)}</div> : null}
        {q ? <BlocDevis q={q} role={role} uid={uid} offre={ctx.offres.get(q.id)} nbOffres={ctx.nbOffres.get(q.id) ?? 0} retour={retour} /> : null}
        <div className="reactions">
          <Jaime cible="post" id={p.id} aime={ctx.aimes.has(p.id)} nombre={s?.nb_jaime ?? 0} userId={uid} retour={retour} />
          <Link className="r" href={`${lien}#commentaires`}><Icone nom="i-bulle" />{pluriel(s?.nb_commentaires ?? 0, "commentaire", "commentaires")}</Link>
          <Enregistrer id={p.id} enregistre={ctx.enregistres.has(p.id)} userId={uid} retour={retour} />
          <Contact auteur={p.user_id} uid={uid} demande={p.quote_id} retour={retour} texte="Contacter par message" />
          {uid === p.user_id ? <MenuPublication p={p} q={q} /> : null}
        </div>
      </div>
      <span className={`cat t-${p.topic}`}>{sujetLabel(p.topic)}</span>
    </article>
  );
}

// Détails propres au sujet : type d'art et ville (Collaboration), vente ou recherche et prix (Matériel)
export function InfosPost({ p }: { p: Publication }) {
  const bouts: React.ReactNode[] = [];
  if (p.topic === "collaboration") {
    const c = categorie(p.category);
    if (c) bouts.push(<span key="c"><Icone nom={c.icon} />{c.label}</span>);
    if (p.city) bouts.push(<span key="v"><Icone nom="i-lieu" />{p.city}</span>);
  }
  if (p.topic === "materiel") {
    bouts.push(<span key="k" className={`sorte ${p.sale_kind === "recherche" ? "cherche" : "vend"}`}>{p.sale_kind === "recherche" ? "Recherché" : "À vendre"}</span>);
    if (p.price != null) bouts.push(<span key="p" className="prix-p">{p.sale_kind === "recherche" ? "Budget " : ""}{ar(p.price)}</span>);
  }
  return bouts.length ? <div className="infos-post">{bouts}</div> : null;
}

// Menu de l'auteur : une publication « devis » se modifie et se supprime comme demande
export function MenuPublication({ p, q }: { p: Publication; q?: { status: string; chosen_artist_id: string | null } }) {
  const bloque = q && (q.chosen_artist_id || q.status === "artiste_trouve") ? "Artiste choisi : la demande ne peut plus être supprimée" : null;
  const modifiable = !q || (q.status !== "artiste_trouve" && !q.chosen_artist_id);
  return (
    <MenuAuteur
      modifier={modifiable ? (p.quote_id ? `/demandes/${p.quote_id}/modifier` : `/communaute/${p.id}#modifier`) : null}
      action={supprimerPublication}
      champs={{ post: p.id }}
      quoi={p.quote_id ? "cette demande et sa publication" : "cette publication"}
      bloque={bloque}
    />
  );
}

// « Contacter par message » : ouvre la conversation avec l'auteur (connexion demandée aux visiteurs)
export function Contact({ auteur, uid, demande, retour, texte, className = "r contact" }: {
  auteur: string; uid: string | null; demande?: string | null; retour: string; texte: string; className?: string;
}) {
  if (uid === auteur) return null;
  if (!uid) return <Link className={className} href={`/connexion?suite=${encodeURIComponent(retour)}`}><Icone nom="i-envoi" />{texte}</Link>;
  return (
    <form action={contacter} className="contact-f">
      <input type="hidden" name="autre" value={auteur} />
      {demande ? <input type="hidden" name="demande" value={demande} /> : null}
      <input type="hidden" name="retour" value={retour} />
      <button type="submit" className={className}><Icone nom="i-envoi" />{texte}</button>
    </form>
  );
}
