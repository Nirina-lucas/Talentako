import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { categorie } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { Avatar } from "@/components/Avatar";
import { SUJETS, adresse } from "@/components/devis/outils";
import { CartePublication } from "@/components/communaute/CartePublication";
import { FenetreDiscussion } from "@/components/communaute/FenetreDiscussion";
import { COLS_POST, type Publication, contextePublications } from "@/components/communaute/donnees";
import "@/app/styles/communaute.css";

export const metadata: Metadata = { title: "Communauté" };

type Params = Record<string, string | string[] | undefined>;
const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const PAR_PAGE = 20;

export default function PageCommunaute({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <main className="cadre p-communaute">
      <section className="page-tete">
        <div>
          <span className="surtitre">Communauté</span>
          <h1 style={{ marginTop: 12 }}>Communauté<br /><em>&amp; entraide</em></h1>
          <p>Les demandes de devis des clients, et les échanges entre artistes : collaborations, bons plans matériel, conseils de prix.</p>
        </div>
        <a className="btn btn-accent" href="#discussion"><Icone nom="i-bulle" />Lancer une discussion</a>
      </section>
      <Suspense fallback={<div className="corps"><div className="fil">{[0, 1, 2].map((i) => <div key={i} className="sujet attente" />)}</div></div>}>
        <Fil searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Fil({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const { sb, user, profil } = await moi();
  const uid = user?.id ?? null;
  const artiste = profil?.role === "artiste";
  const role = !uid ? "visiteur" : artiste ? "artiste" : "client";
  const actuels = { sujet: un(sp.sujet), tri: un(sp.tri), n: un(sp.n), vue: un(sp.vue) };
  const enregistrees = actuels.vue === "enregistrees";
  const sujet = SUJETS.some((s) => s.cle === actuels.sujet) ? actuels.sujet : undefined;
  const tri = actuels.tri === "aimes" ? "aimes" : "recents";
  const n = Math.min(200, Math.max(PAR_PAGE, Number(actuels.n) || PAR_PAGE));
  const ici = adresse("/communaute", actuels, {});

  // Vue « Enregistrées » : les publications que j'ai gardées, de la plus récemment enregistrée à la plus ancienne
  let ordreEnreg: string[] | null = null;
  if (enregistrees) {
    const { data: s } = uid ? await sb.from("post_saves").select("post_id").eq("user_id", uid).order("created_at", { ascending: false }).limit(200) : { data: [] };
    ordreEnreg = ((s ?? []) as { post_id: string }[]).map((x) => x.post_id);
  }
  let requete = sb.from("posts").select(COLS_POST).order("created_at", { ascending: false }).limit(tri === "aimes" || ordreEnreg ? 200 : n + 1);
  if (sujet) requete = requete.eq("topic", sujet);
  if (ordreEnreg) requete = requete.in("id", ordreEnreg.length ? ordreEnreg : ["00000000-0000-0000-0000-000000000000"]);
  const debutMois = new Date(); debutMois.setDate(1); debutMois.setHours(0, 0, 0, 0);
  const [{ data: brut }, { data: pMois }, { data: rMois }] = await Promise.all([
    requete,
    sb.from("posts").select("user_id").gte("created_at", debutMois.toISOString()).limit(1000),
    sb.from("replies").select("user_id").gte("created_at", debutMois.toISOString()).limit(2000),
  ]);
  let posts = (brut ?? []) as Publication[];
  if (ordreEnreg && tri !== "aimes") {
    const rang = new Map(ordreEnreg.map((id, i) => [id, i]));
    posts = [...posts].sort((a, b) => (rang.get(a.id) ?? 0) - (rang.get(b.id) ?? 0));
  }

  // Tri par j'aime : on récupère les compteurs des 200 dernières publications
  if (tri === "aimes" && posts.length) {
    const { data: st } = await sb.from("post_stats").select("post_id,nb_jaime").in("post_id", posts.map((p) => p.id));
    const nb = new Map((st ?? []).map((s) => [s.post_id as string, s.nb_jaime as number]));
    posts = [...posts].sort((a, b) => (nb.get(b.id) ?? 0) - (nb.get(a.id) ?? 0));
  }
  const encore = posts.length > n;
  posts = posts.slice(0, n);
  const ctx = await contextePublications(sb, posts, uid, artiste);

  // Les plus actifs ce mois-ci : publications + commentaires
  const activite = new Map<string, number>();
  for (const r of [...(pMois ?? []), ...(rMois ?? [])] as { user_id: string }[]) activite.set(r.user_id, (activite.get(r.user_id) ?? 0) + 1);
  const top = [...activite.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const { data: actifsBrut } = top.length ? await sb.from("profiles").select("id,full_name,avatar_url,role,specialties").in("id", top.map((t) => t[0])) : { data: [] };
  const actifs = new Map(((actifsBrut ?? []) as { id: string; full_name: string | null; avatar_url: string | null; role: string; specialties: string[] | null }[]).map((a) => [a.id, a]));

  return (
    <>
      <div className="corps">
        <div>
          <div className="barre">
            <div className="puces">
              <Link className={`puce${!sujet && !enregistrees ? " on" : ""}`} href={adresse("/communaute", actuels, { sujet: undefined, n: undefined, vue: undefined })}>Tous</Link>
              {SUJETS.map((s) => <Link key={s.cle} className={`puce${sujet === s.cle && !enregistrees ? " on" : ""}`} href={adresse("/communaute", actuels, { sujet: s.cle, n: undefined, vue: undefined })}>{s.label}</Link>)}
              <Link className={`puce enreg${enregistrees ? " on" : ""}`} href={uid ? adresse("/communaute", actuels, { sujet: undefined, n: undefined, vue: enregistrees ? undefined : "enregistrees" }) : `/connexion?suite=${encodeURIComponent("/communaute?vue=enregistrees")}`}><Icone nom="i-signet" />Enregistrées</Link>
            </div>
            <span className="tri">Trier par :{" "}
              <Link className={tri === "recents" ? "on" : ""} href={adresse("/communaute", actuels, { tri: undefined })}>Plus récents</Link>
              <Link className={tri === "aimes" ? "on" : ""} href={adresse("/communaute", actuels, { tri: "aimes" })}>Plus aimés</Link>
            </span>
          </div>
          {posts.length === 0 && enregistrees ? (
            <div className="vide-etat">
              <b>Aucune publication enregistrée</b>
              Touchez « Enregistrer » sous une publication ou une demande pour la retrouver ici. <Link href="/communaute">Parcourir la communauté</Link>
            </div>
          ) : posts.length === 0 ? (
            <div className="vide-etat">
              <b>{sujet ? "Rien dans cette catégorie pour l'instant" : "La communauté démarre"}</b>
              Lancez la première discussion : une question de prix, un bon fournisseur, une collaboration. <a href="#discussion">Lancer une discussion</a>
            </div>
          ) : (
            <div className="fil">
              {posts.map((p) => <CartePublication key={p.id} p={p} ctx={ctx} uid={uid} role={role} retour={ici} />)}
            </div>
          )}
          {encore ? <div className="plus"><Link className="btn btn-ligne" href={adresse("/communaute", actuels, { n: String(n + PAR_PAGE) })} scroll={false}>Voir plus de publications</Link></div> : null}
        </div>

        <aside className="cote">
          <div className="encart vert">
            <h3>Une question, une idée ?</h3>
            <p>Demandez conseil sur vos prix, cherchez un partenaire pour une grosse commande, partagez un bon fournisseur.</p>
            <a className="btn btn-accent" href="#discussion"><Icone nom="i-bulle" />Lancer une discussion</a>
          </div>
          {!artiste ? (
            <div className="encart">
              <h3>Un projet à confier ?</h3>
              <p>Publiez une demande avec le prix souhaité : elle paraît ici, et les artistes confirment l&apos;offre ou vous écrivent.</p>
              <Link className="btn btn-ligne" href="/demandes/nouvelle"><Icone nom="i-devis" />Publier une demande</Link>
            </div>
          ) : null}
          {top.length ? (
            <div className="encart">
              <h3>Les plus actifs ce mois-ci</h3>
              <div className="liste">
                {top.map(([id, nb]) => {
                  const a = actifs.get(id);
                  const spe = categorie(a?.specialties?.[0])?.label ?? (a?.role === "artiste" ? "Artiste" : "Membre");
                  return (
                    <Link key={id} href={a?.role === "artiste" ? `/artistes/${id}` : "/communaute"}>
                      <Avatar nom={a?.full_name ?? null} url={a?.avatar_url} taille={34} className="av" />
                      <span>{a?.full_name ?? "Membre"}<small>{spe}</small></span>
                      <span className="n">{nb}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}
          <div className="encart">
            <h3>Règles de la communauté</h3>
            <div className="regles">
              <div><Icone nom="i-coche" />Restez bienveillant, même en désaccord.</div>
              <div><Icone nom="i-coche" />Pas de vente ici : les œuvres se publient dans Découvrir.</div>
              <div><Icone nom="i-coche" />Partagez vos prix réels, ça aide tout le monde.</div>
            </div>
          </div>
        </aside>
      </div>
      <a className="fab-m" href="#discussion"><Icone nom="i-bulle" />Lancer une discussion</a>
      <FenetreDiscussion userId={uid} retour={`${ici}#discussion`} />
    </>
  );
}
