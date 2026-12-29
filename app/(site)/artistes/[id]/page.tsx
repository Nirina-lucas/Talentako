import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { moi, type Profil } from "@/lib/supabase/server";
import { ar } from "@/lib/format";
import { Icone, Etoile } from "@/components/Icone";
import { Avatar } from "@/components/Avatar";
import { contacter, repondreAvis } from "@/components/decouvrir/actions";
import { OngletsFiche } from "@/components/decouvrir/OngletsFiche";
import { contactsVisibles, iconeCat, libelleCat, noteFr, premiereImage, prenom, type OeuvreCourte, type Stats } from "@/components/decouvrir/outils";
import "../../../styles/decouvrir.css";
import "../../../styles/catalogue.css";

export const metadata: Metadata = { title: "Fiche artiste" };

type Params = Promise<{ id: string }>;

export default function FicheArtiste({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <main className="cadre p-artiste">
      <Link className="retour" href="/oeuvres"><Icone nom="i-retour" />Œuvres</Link>
      <Suspense fallback={<div style={{ minHeight: 700 }} />}>
        <Fiche params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

type Avis = {
  id: string; rating: number; tags: string[] | null; comment: string | null; photo_url: string | null;
  artist_reply: string | null; replied_at: string | null; created_at: string;
  client: { full_name: string | null; avatar_url: string | null } | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dateCourte = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

async function Fiche({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const onglet = (await searchParams).onglet === "materiels" ? "materiels" : "oeuvres";
  if (!UUID.test(id)) notFound();
  const { sb, user } = await moi();

  const [{ data: p }, { data: st }, { data: oeuvresBrutes }, { data: avisBruts }, { data: materielsBruts }] = await Promise.all([
    sb.from("profiles").select("*").eq("id", id).maybeSingle(),
    sb.from("artist_stats").select("artist_id, note, nb_avis, nb_ventes").eq("artist_id", id).maybeSingle(),
    sb.from("artworks").select("id, user_id, title, category, price, image_url, images, status, dimensions, materials, created_at")
      .eq("user_id", id).neq("status", "retiree").order("created_at", { ascending: false }).limit(60),
    sb.from("reviews").select("id, rating, tags, comment, photo_url, artist_reply, replied_at, created_at, client:profiles!reviews_client_id_fkey(full_name, avatar_url)")
      .eq("artist_id", id).order("created_at", { ascending: false }).limit(50),
    sb.from("materials").select("id, title, price, images, stock, condition, status").eq("user_id", id).neq("status", "retire").order("created_at", { ascending: false }).limit(60),
  ]);
  const materiels = (materielsBruts ?? []) as { id: string; title: string; price: number | null; images: string[]; stock: number; condition: string; status: string }[];
  const a = p as Profil | null;
  if (!a || a.role !== "artiste") notFound();

  const s = st as Stats | null;
  const oeuvres = (oeuvresBrutes ?? []) as OeuvreCourte[];
  const avis = (avisBruts ?? []) as unknown as Avis[];
  const contacts = contactsVisibles(a);
  const moiMeme = user?.id === a.id;
  const nom = a.full_name ?? "Artiste";
  const pn = prenom(a.full_name);
  const couverture = a.cover_url || (oeuvres[0] ? premiereImage(oeuvres[0]) : null);
  const reprise = a.available_from ? new Date(a.available_from).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : null;
  const nbVentes = s?.nb_ventes ?? 0;

  const boutonContacter = (classe: string, texte: string) => (
    <form action={contacter} className="en-ligne">
      <input type="hidden" name="artiste" value={a.id} />
      <input type="hidden" name="retour" value={`/artistes/${a.id}`} />
      <button className={classe} type="submit"><Icone nom="i-bulle" />{texte}</button>
    </form>
  );

  return (
    <>
      <div className="couv" style={couverture ? { backgroundImage: `url("${couverture}")` } : undefined} />
      <section className="profil">
        <div>
          <div className="qui">
            <Avatar className="avatar av" nom={a.full_name} url={a.avatar_url} taille={112} />
            <div>
              <h1>{nom}</h1>
              <div className="meta">
                <span>{[a.city, a.years_exp ? `${a.years_exp} an${a.years_exp > 1 ? "s" : ""} d'expérience` : null].filter(Boolean).join(" · ") || "Madagascar"}</span>
                {s?.note != null ? <a className="note" href="#avis-clients"><Etoile />{noteFr(s.note)} <span>({s.nb_avis} avis)</span></a> : null}
                <span className="ventes">{nbVentes} vente{nbVentes > 1 ? "s" : ""}</span>
                <span className={`dispo${a.available ? "" : " non"}`}>{a.available ? "Disponible" : reprise ? `Complet jusqu'au ${reprise}` : "Complet"}</span>
              </div>
            </div>
          </div>
          {a.bio ? <p className="bio">{a.bio}</p> : <p className="bio">{nom} n&apos;a pas encore écrit sa présentation.</p>}
          {a.specialties?.length ? (
            <div className="disc">
              {a.specialties.map((sp) => <Link key={sp} href={`/artistes?categorie=${sp}`}><Icone nom={iconeCat(sp)} />{libelleCat(sp)}</Link>)}
            </div>
          ) : null}
          {contacts.length ? (
            <div className="contacts">
              {contacts.map((c) => (
                <a key={c.href} href={c.href} title={c.titre} aria-label={c.titre} style={{ color: c.couleur }} target={c.href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer">
                  <Icone nom={c.icone} />
                </a>
              ))}
            </div>
          ) : null}
        </div>
        <aside className="cote">
          <div className="chiffres">
            <div><small>Tarif de base</small><b>{ar(a.base_price)}</b></div>
            <div><small>Expérience</small><b>{a.years_exp ? `${a.years_exp} an${a.years_exp > 1 ? "s" : ""}` : "—"}</b></div>
            <div><small>Ventes</small><b>{nbVentes}</b></div>
            <div><small>Note des clients</small><b>{s?.note != null ? `${noteFr(s.note)} ★` : "—"}</b></div>
          </div>
          <div className="boutons">
            {moiMeme ? (
              <>
                <Link className="btn btn-accent" href="/profil"><Icone nom="i-crayon" />Modifier ma fiche</Link>
                <a className="btn btn-ligne" href="#publier-oeuvre"><Icone nom="i-plus" />Publier une œuvre</a>
              </>
            ) : (
              <>
                {boutonContacter("btn btn-accent", `Contacter ${pn}`)}
                <Link className="btn btn-ligne" href={`/demandes/nouvelle?artiste=${a.id}`}>Commande personnalisée</Link>
              </>
            )}
          </div>
          <p className="paie">Paiement direct par MVola, Orange Money ou Airtel Money</p>
        </aside>
      </section>

      <OngletsFiche
        initial={onglet}
        nbOeuvres={oeuvres.length}
        nbMateriels={materiels.length}
        oeuvres={
        oeuvres.length === 0 ? (
          <div className="vide-etat">
            <b>Pas encore d&apos;œuvre publiée</b>
            {moiMeme ? "Montrez votre travail : vos œuvres apparaissent ici et dans l'onglet Œuvre." : `${pn} peut réaliser une œuvre sur mesure : proposez-lui votre projet.`}
            <div>
              {moiMeme ? <a className="btn btn-accent" href="#publier-oeuvre"><Icone nom="i-plus" />Publier une œuvre</a>
                : <Link className="btn btn-accent" href={`/demandes/nouvelle?artiste=${a.id}`}>Commande personnalisée</Link>}
            </div>
          </div>
        ) : (
          <div className="galerie">
            {oeuvres.map((o) => {
              const img = premiereImage(o);
              const detail = [o.materials, o.dimensions].filter(Boolean).join(", ") || libelleCat(o.category);
              return (
                <Link key={o.id} className="oeuvre-c" href={`/oeuvres/${o.id}`}>
                  <div className="ph" style={img ? { backgroundImage: `url("${img}")` } : undefined} />
                  <h3>{o.title}</h3>
                  <div className="l"><span>{detail}</span>{o.status === "vendue" ? <span className="vendue">Vendue</span> : <b>{ar(o.price)}</b>}</div>
                </Link>
              );
            })}
          </div>
        )
        }
        materiels={
          materiels.length === 0 ? (
            <div className="vide-etat">
              <b>Pas de matériel en vente</b>
              {moiMeme ? "Vendez votre matériel (pinceaux, toiles, outils) : il paraît ici et dans l'onglet Matériel." : `${pn} ne vend pas de matériel pour l'instant.`}
              {moiMeme ? <div><a className="btn btn-accent" href="#publier-materiel"><Icone nom="i-plus" />Vendre du matériel</a></div> : null}
            </div>
          ) : (
            <div className="galerie">
              {materiels.map((m) => (
                <Link key={m.id} className="oeuvre-c" href={`/materiel/${m.id}`}>
                  <div className="ph" style={m.images[0] ? { backgroundImage: `url("${m.images[0]}")` } : undefined} />
                  <h3>{m.title}</h3>
                  <div className="l"><span>{m.condition === "occasion" ? "Occasion" : "Neuf"}{m.stock > 1 ? ` · ${m.stock} disponibles` : ""}</span>{m.status === "vendu" ? <span className="vendue">Vendu</span> : <b>{ar(m.price)}</b>}</div>
                </Link>
              ))}
            </div>
          )
        }
      />

      <section className="avis" id="avis-clients">
        <h2>
          Ce qu&apos;en disent ses clients
          <small>
            {s?.note != null ? <><span className="note" style={{ fontSize: 16 }}><Etoile />{noteFr(s.note)} <span>({s.nb_avis} avis)</span></span> · </> : null}
            {nbVentes} vente{nbVentes > 1 ? "s" : ""}
          </small>
        </h2>
        {avis.length === 0 ? (
          <div className="vide-etat">
            <b>Pas encore d&apos;avis</b>
            Les avis sont laissés par les clients après une commande terminée : chacun porte la mention « Achat vérifié ».
          </div>
        ) : (
          <div className="av-l">
            {avis.map((v) => (
              <div key={v.id}>
                <div className="tete-avis">
                  <b>{v.client?.full_name ?? "Client"}</b>
                  <span><span className="etoiles-l" aria-label={`${v.rating} sur 5`}>{"★".repeat(v.rating)}{"☆".repeat(5 - v.rating)}</span> · {dateCourte(v.created_at)}</span>
                  <span className="verifie"><Icone nom="i-coche" />Achat vérifié</span>
                </div>
                {v.comment ? <p>{v.comment}</p> : null}
                {v.tags?.length ? <div className="tags-avis">{v.tags.map((t) => <span key={t}>{t}</span>)}</div> : null}
                {v.photo_url ? <a className="photo-avis" href={v.photo_url} target="_blank" rel="noopener noreferrer" style={{ backgroundImage: `url("${v.photo_url}")` }} aria-label="Photo de l'œuvre reçue" /> : null}
                {v.artist_reply ? (
                  <div className="reponse"><b>Réponse de {pn}</b><p>{v.artist_reply}</p></div>
                ) : moiMeme ? (
                  <a className="repondre" href={`#repondre-${v.id}`}><Icone nom="i-bulle" />Répondre à cet avis</a>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Fenêtres de réponse (artiste sur sa propre fiche) */}
      {moiMeme ? avis.filter((v) => !v.artist_reply).map((v) => (
        <div key={v.id} className="modale" id={`repondre-${v.id}`}>
          <div className="boite boite-simple">
            <form className="form" action={repondreAvis}>
              <input type="hidden" name="avis" value={v.id} />
              <div className="haut"><h2>Répondre à {v.client?.full_name ?? "ce client"}</h2><a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a></div>
              <div className="avis-objet" style={{ display: "block" }}>
                <b>{"★".repeat(v.rating)}{"☆".repeat(5 - v.rating)} · {dateCourte(v.created_at)}</b>
                {v.comment ? <small style={{ display: "block", marginTop: 4 }}>{v.comment}</small> : null}
              </div>
              <div>
                <label className="etiquette" htmlFor={`rep-${v.id}`}>Votre réponse, visible sur votre fiche</label>
                <textarea id={`rep-${v.id}`} className="champ" style={{ height: 120 }} name="reponse" required maxLength={1000} placeholder="Merci pour votre confiance…" />
              </div>
              <div className="actions">
                <a className="btn btn-ligne" href="#ferme">Annuler</a>
                <button className="btn btn-accent" type="submit"><Icone nom="i-envoi" />Publier ma réponse</button>
              </div>
            </form>
          </div>
        </div>
      )) : null}

      {/* Mobile : action collée en bas, comme l'app */}
      {moiMeme ? (
        <div className="action-bas">
          <a className="btn btn-ligne carre" href="#publier-oeuvre" title="Publier une œuvre" aria-label="Publier une œuvre"><Icone nom="i-plus" /></a>
          <Link className="btn btn-accent" href="/profil"><Icone nom="i-crayon" />Modifier ma fiche</Link>
        </div>
      ) : (
        <div className="action-bas">
          <Link className="btn btn-ligne carre" href={`/demandes/nouvelle?artiste=${a.id}`} title="Commande personnalisée" aria-label="Commande personnalisée"><Icone nom="i-devis" /></Link>
          {boutonContacter("btn btn-accent", `Contacter ${pn}`)}
        </div>
      )}
    </>
  );
}
