import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { ilYa } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { Avatar } from "@/components/Avatar";
import { nomCourt, pluriel, sujetLabel } from "@/components/devis/outils";
import { Jaime } from "@/components/communaute/Jaime";
import { BlocDevis } from "@/components/communaute/BlocDevis";
import { Contact, InfosPost, MenuPublication } from "@/components/communaute/CartePublication";
import { Enregistrer } from "@/components/communaute/Enregistrer";
import { FenetreAncre } from "@/components/FenetreAncre";
import { FormulairePost, type SujetPost } from "@/components/publier/FormulairePost";
import { COLS_POST, type Publication, UUID, contextePublications } from "@/components/communaute/donnees";
import { commenter } from "../actions";
import "@/app/styles/communaute.css";

export const metadata: Metadata = { title: "Discussion" };

type Commentaire = { id: string; user_id: string; body: string; created_at: string };

export default function PageDiscussion({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="cadre p-discussion">
      <Link className="retour" href="/communaute"><Icone nom="i-retour" />Communauté</Link>
      <Suspense fallback={<div className="corps"><div><article className="sujet attente" /></div></div>}>
        <Discussion params={params} />
      </Suspense>
    </main>
  );
}

async function Discussion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { sb, user, profil } = await moi();
  const uid = user?.id ?? null;
  const artiste = profil?.role === "artiste";
  const role = !uid ? "visiteur" : artiste ? "artiste" : "client";
  const ici = `/communaute/${id}`;

  const { data: postBrut } = await sb.from("posts").select(COLS_POST).eq("id", id).maybeSingle();
  if (!postBrut) notFound();
  const p = postBrut as Publication;

  const [ctx, { data: repBrut }, { data: memeSujet }] = await Promise.all([
    contextePublications(sb, [p], uid, artiste),
    sb.from("replies").select("id,user_id,body,created_at").eq("post_id", id).order("created_at").limit(500),
    sb.from("posts").select("id,title,topic").eq("topic", p.topic).neq("id", id).order("created_at", { ascending: false }).limit(4),
  ]);
  const commentaires = (repBrut ?? []) as Commentaire[];
  const idsRep = commentaires.map((r) => r.id);
  const idsGens = [...new Set(commentaires.map((r) => r.user_id))];
  const idsAutres = (memeSujet ?? []).map((m) => m.id as string);
  const vide = Promise.resolve({ data: [] as never[] });
  const [{ data: gensBrut }, { data: likesBrut }, { data: statsAutres }] = await Promise.all([
    idsGens.length ? sb.from("profiles").select("id,full_name,avatar_url,role").in("id", idsGens) : vide,
    idsRep.length ? sb.from("reply_likes").select("reply_id,user_id").in("reply_id", idsRep) : vide,
    idsAutres.length ? sb.from("post_stats").select("post_id,nb_commentaires").in("post_id", idsAutres) : vide,
  ]);
  const gens = new Map(((gensBrut ?? []) as { id: string; full_name: string | null; avatar_url: string | null; role: string }[]).map((g) => [g.id, g]));
  const likes = (likesBrut ?? []) as { reply_id: string; user_id: string }[];
  const nbRep = new Map(((statsAutres ?? []) as { post_id: string; nb_commentaires: number }[]).map((s) => [s.post_id, s.nb_commentaires]));

  const a = ctx.auteurs.get(p.user_id);
  const s = ctx.stats.get(p.id);
  const q = p.quote_id ? ctx.demandes.get(p.quote_id) : undefined;
  const prenom = (a?.full_name || "l'auteur").split(/\s+/)[0];

  return (
    <>
      <div className="corps">
        <div>
          <article className="sujet">
            <div className="meta">
              <Avatar nom={a?.full_name ?? null} url={a?.avatar_url} taille={46} className="av" />
              <span><b>{a?.role === "artiste" ? <Link href={`/artistes/${a.id}`}>{a.full_name}</Link> : (a?.full_name ?? "Membre")}</b>{a?.city ? ` · ${a.city}` : ""} · {ilYa(p.created_at)}{p.edited_at ? " · modifiée" : ""}</span>
              <span className={`cat t-${p.topic}`}>{sujetLabel(p.topic)}</span>
            </div>
            <h1>{p.title || "Sans titre"}</h1>
            <InfosPost p={p} />
            {p.body ? <p>{p.body}</p> : null}
            {p.images?.length ? <div className="photos">{p.images.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" style={{ backgroundImage: `url(${u})` }} aria-label="Voir la photo" />)}</div> : null}
            {q ? <BlocDevis q={q} role={role} uid={uid} offre={ctx.offres.get(q.id)} nbOffres={ctx.nbOffres.get(q.id) ?? 0} retour={ici} /> : null}
            <div className="reactions">
              <Jaime cible="post" id={p.id} aime={ctx.aimes.has(p.id)} nombre={s?.nb_jaime ?? 0} userId={uid} retour={ici} suffixe=" J'aime" />
              <a className="r" href="#saisie"><Icone nom="i-bulle" />Commenter</a>
              <Enregistrer id={p.id} enregistre={ctx.enregistres.has(p.id)} userId={uid} retour={ici} />
              <Contact auteur={p.user_id} uid={uid} demande={p.quote_id} retour={ici} texte={`Contacter ${prenom} par message`} />
              {uid === p.user_id ? <MenuPublication p={p} q={q} /> : null}
            </div>
          </article>

          <div className="reponses" id="commentaires">
            <h2>{commentaires.length ? pluriel(commentaires.length, "commentaire", "commentaires") : "Aucun commentaire pour l'instant"}</h2>
            {commentaires.map((r) => {
              const g = gens.get(r.user_id);
              const ceux = likes.filter((l) => l.reply_id === r.id);
              return (
                <div className="rep" key={r.id} id={`c-${r.id}`}>
                  <Avatar nom={g?.full_name ?? null} url={g?.avatar_url} taille={46} className="av" />
                  <div>
                    <div className="meta"><span><b>{g?.full_name ?? "Membre"}</b> · {ilYa(r.created_at)}</span></div>
                    <p>{r.body}</p>
                    <div className="act">
                      <Jaime cible="reply" id={r.id} aime={!!uid && ceux.some((l) => l.user_id === uid)} nombre={ceux.length} userId={uid} retour={ici} className="j" />
                      <a href="#saisie">Répondre</a>
                      <Contact auteur={r.user_id} uid={uid} retour={ici} texte="Contacter par message" className="contact" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {uid ? (
            <form className="saisie" id="saisie" action={commenter}>
              <input type="hidden" name="post" value={p.id} />
              <textarea className="z" name="texte" required rows={3} placeholder={`Votre commentaire, ${nomCourt(profil?.full_name)}…`} />
              <div className="b"><span>Visible par tous les membres</span><button className="btn btn-accent" type="submit">Commenter</button></div>
            </form>
          ) : (
            <div className="saisie invite-c" id="saisie">
              <p>Connectez-vous pour commenter et aider la communauté.</p>
              <div className="b"><Link className="btn btn-ligne" href="/inscription">Créer un compte</Link><Link className="btn btn-accent" href={`/connexion?suite=${encodeURIComponent(ici)}`}>Se connecter</Link></div>
            </div>
          )}
        </div>

        <aside className="cote">
          <div className="encart"><h3>Une autre question ?</h3><p>Matériel, prix, collaboration : la communauté répond vite.</p><a className="btn btn-ligne" href="#publier"><Icone nom="i-plus" />Publier</a></div>
          {memeSujet?.length ? (
            <div className="encart"><h3>Dans la même catégorie</h3>
              <div className="liens">
                {memeSujet.map((m) => (
                  <Link key={m.id as string} href={`/communaute/${m.id}`}>{(m.title as string | null) || "Sans titre"}<small>{sujetLabel(m.topic as string)} · {pluriel(nbRep.get(m.id as string) ?? 0, "réponse", "réponses")}</small></Link>
                ))}
              </div>
            </div>
          ) : null}
        </aside>
      </div>
      {uid && uid === p.user_id && !p.quote_id ? (
        <FenetreAncre ancre="modifier">
          <div className="boite boite-simple">
            <FormulairePost sujet={(["collaboration", "materiel", "question"].includes(p.topic) ? p.topic : "question") as SujetPost} userId={uid} publication={p} />
          </div>
        </FenetreAncre>
      ) : null}
    </>
  );
}
