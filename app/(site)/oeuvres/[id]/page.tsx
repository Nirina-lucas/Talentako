import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { ar, ilYa } from "@/lib/format";
import { Icone, Etoile } from "@/components/Icone";
import { Avatar } from "@/components/Avatar";
import { Galerie } from "@/components/decouvrir/Galerie";
import { basculerJaime, contacter, retirerOeuvre } from "@/components/decouvrir/actions";
import { MenuAuteur } from "@/components/communaute/MenuAuteur";
import { FenetreAncre } from "@/components/FenetreAncre";
import { FormulaireOeuvre } from "@/components/publier/FormulaireOeuvre";
import { iconeCat, libelleCat, MODES_REMISE, noteFr, premiereImage, prenom, type Stats } from "@/components/decouvrir/outils";
import "../../../styles/decouvrir.css";

export const metadata: Metadata = { title: "Œuvre" };

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function FicheOeuvre({ params }: { params: Params }) {
  return (
    <main className="cadre p-oeuvre">
      <Link className="retour" href="/#oeuvres"><Icone nom="i-retour" />Retour aux œuvres</Link>
      <Suspense fallback={<div style={{ minHeight: 760 }} />}>
        <Oeuvre params={params} />
      </Suspense>
    </main>
  );
}

type OeuvreComplete = {
  id: string; user_id: string; title: string; category: string | null; description: string | null; price: number | null;
  image_url: string | null; images: string[] | null; dimensions: string | null; materials: string | null;
  availability: string | null; delay_days: number | null; delivery_modes: string[] | null; status: string; created_at: string; stock: number;
  artiste: { id: string; full_name: string | null; city: string | null; avatar_url: string | null } | null;
};

async function Oeuvre({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { sb, user } = await moi();

  const { data } = await sb.from("artworks")
    .select("id, user_id, title, category, description, price, image_url, images, dimensions, materials, availability, delay_days, delivery_modes, status, created_at, stock, artiste:profiles!artworks_user_id_fkey(id, full_name, city, avatar_url)")
    .eq("id", id).maybeSingle();
  const o = data as unknown as OeuvreComplete | null;
  if (!o) notFound();

  const [{ data: st }, { count: nbJaime }, { data: monJaime }, { data: autres }] = await Promise.all([
    sb.from("artist_stats").select("artist_id, note, nb_avis, nb_ventes").eq("artist_id", o.user_id).maybeSingle(),
    sb.from("artwork_likes").select("artwork_id", { count: "exact", head: true }).eq("artwork_id", o.id),
    user ? sb.from("artwork_likes").select("artwork_id").eq("artwork_id", o.id).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
    sb.from("artworks").select("id, title, price, image_url, images, status").eq("user_id", o.user_id).neq("id", o.id).neq("status", "retiree")
      .order("created_at", { ascending: false }).limit(4),
  ]);
  const s = st as Stats | null;
  const images = [o.image_url, ...(o.images ?? [])].filter((x, i, t): x is string => Boolean(x) && t.indexOf(x) === i);
  const art = o.artiste;
  const pn = prenom(art?.full_name);
  const aMoi = user?.id === o.user_id;
  const vendue = o.status !== "disponible";
  const aime = Boolean(monJaime);
  const modes = (o.delivery_modes?.length ? o.delivery_modes : ["main-propre"]).map((m) => (m === "main-propre" && art?.city ? `Main propre à ${art.city}` : MODES_REMISE[m]?.label ?? m));
  const delai = o.availability === "sur-commande" ? `Sur commande${o.delay_days ? `, ${o.delay_days} jour${o.delay_days > 1 ? "s" : ""}` : ""}` : "Prêt à partir";
  const nbVentes = s?.nb_ventes ?? 0;

  const caracs = [
    o.dimensions ? ["Dimensions", o.dimensions] : null,
    o.materials ? ["Matière", o.materials] : null,
    o.stock > 1 && !vendue ? ["Quantité", `${o.stock} disponibles`] : null,
    ["Délai", delai],
    ["Remise", modes.join(", ou ")],
    ["Mise en ligne", ilYa(o.created_at)],
  ].filter(Boolean) as [string, string][];

  const question = (classe: string, contenu: React.ReactNode, libelle?: string) => (
    <form action={contacter} className="en-ligne">
      <input type="hidden" name="artiste" value={o.user_id} />
      <input type="hidden" name="oeuvre" value={o.id} />
      <input type="hidden" name="retour" value={`/oeuvres/${o.id}`} />
      <button className={classe} type="submit" title={libelle} aria-label={libelle}>{contenu}</button>
    </form>
  );

  return (
    <>
      {aMoi && user ? (
        <FenetreAncre ancre="modifier-oeuvre">
          <FormulaireOeuvre userId={user.id} oeuvre={{ id: o.id, title: o.title, category: o.category, description: o.description, price: o.price, image_url: o.image_url, images: o.images, availability: o.availability, stock: o.stock }} />
        </FenetreAncre>
      ) : null}
      <section className="oeuvre">
        <Galerie images={images} titre={o.title} />
        <div className="infos">
          <div className="haut-o">
            <Link className="cat" href={o.category ? `/oeuvres?categorie=${o.category}` : "/oeuvres"}><Icone nom={iconeCat(o.category)} />{libelleCat(o.category)}</Link>
            {aMoi ? (
              <>
                <span className="jaime" title="Personnes qui aiment cette œuvre"><Icone nom="i-coeur" />{nbJaime ?? 0}</span>
                <MenuAuteur modifier="#modifier-oeuvre" action={retirerOeuvre} champs={{ oeuvre: o.id }} quoi="cette œuvre" />
              </>
            ) : (
              <form action={basculerJaime}>
                <input type="hidden" name="oeuvre" value={o.id} />
                <button className={`jaime${aime ? " on" : ""}`} type="submit" aria-pressed={aime} title={aime ? "Retirer de mes coups de cœur" : "J'aime cette œuvre"}>
                  <Icone nom="i-coeur" />{nbJaime ?? 0}
                </button>
              </form>
            )}
          </div>
          <h1>{o.title}</h1>
          <div className="prix">
            {o.price != null ? <>{o.price.toLocaleString("fr-FR").replace(/[  ]/g, " ")} <small>Ar</small></> : <small>Prix à discuter</small>}
            {vendue ? <span className="dispo non vendue-o">{o.status === "vendue" ? "Vendue" : "Retirée"}</span> : null}
          </div>
          {o.description ? <p className="desc">{o.description}</p> : null}
          <div className="carac">
            {caracs.map(([t, v]) => <div key={t}><span>{t}</span>{v}</div>)}
          </div>

          <div className="boutons">
            {aMoi ? (
              <Link className="btn btn-accent" href={`/artistes/${o.user_id}`}><Icone nom="i-oeil" />Voir ma fiche publique</Link>
            ) : vendue ? (
              <>
                <Link className="btn btn-accent" href={`/demandes/nouvelle?artiste=${o.user_id}`}><Icone nom="i-devis" />Commander une œuvre similaire</Link>
                {question("btn btn-ligne", <><Icone nom="i-bulle" />Poser une question à l&apos;artiste</>)}
              </>
            ) : (
              <>
                <Link className="btn btn-accent" href={`/oeuvres/${o.id}/commander`}><Icone nom="i-panier" />Commander cette œuvre</Link>
                {question("btn btn-ligne", <><Icone nom="i-bulle" />Poser une question à l&apos;artiste</>)}
              </>
            )}
          </div>

          {art ? (
            <div className="artiste">
              <Avatar nom={art.full_name} url={art.avatar_url} taille={52} />
              <div>
                <b>{art.full_name ?? "Artiste"}</b>
                <small>
                  {s?.note != null ? <span className="note"><Etoile />{noteFr(s.note)} <span>({s.nb_avis} avis)</span></span> : <span>{art.city ?? "Madagascar"}</span>}
                  <span className="ventes">{nbVentes} vente{nbVentes > 1 ? "s" : ""}</span>
                </small>
              </div>
              <Link href={`/artistes/${art.id}`}>Voir sa fiche</Link>
            </div>
          ) : null}
        </div>
      </section>

      {(autres ?? []).length ? (
        <>
          <h2 className="sec">Du même artiste</h2>
          <div className="autres">
            {(autres ?? []).map((x) => {
              const img = premiereImage(x);
              return (
                <Link key={x.id} href={`/oeuvres/${x.id}`}>
                  <div className="ph" style={img ? { backgroundImage: `url("${img}")` } : undefined} />
                  <h3>{x.title}</h3>
                  <p>{x.status === "vendue" ? "Vendue" : <b>{ar(x.price)}</b>}</p>
                </Link>
              );
            })}
          </div>
        </>
      ) : null}

      {/* Mobile : prix et action collés en bas, comme l'app */}
      <div className="action-bas">
        <div className="prix-a"><small>{vendue ? "Œuvre" : "Prix"}</small><b>{vendue ? (o.status === "vendue" ? "Vendue" : "Retirée") : ar(o.price)}</b></div>
        {aMoi ? (
          <Link className="btn btn-accent" href={`/artistes/${o.user_id}`}><Icone nom="i-oeil" />Ma fiche</Link>
        ) : vendue ? (
          question("btn btn-accent", <><Icone nom="i-bulle" />Écrire à {pn}</>)
        ) : (
          <>
            {question("btn btn-ligne carre", <Icone nom="i-bulle" />, "Poser une question à l'artiste")}
            <Link className="btn btn-accent" href={`/oeuvres/${o.id}/commander`}><Icone nom="i-panier" />Commander</Link>
          </>
        )}
      </div>
    </>
  );
}
