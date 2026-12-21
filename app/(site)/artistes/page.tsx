import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { ar, categorie, CATEGORIES } from "@/lib/format";
import { Icone, Etoile } from "@/components/Icone";
import { Avatar } from "@/components/Avatar";
import { RangeeCategories } from "@/components/decouvrir/RangeeCategories";
import { SelectAuto } from "@/components/decouvrir/SelectAuto";
import { contacter } from "@/components/decouvrir/actions";
import { libelleCat, noteFr, premiereImage, type Stats } from "@/components/decouvrir/outils";
import "../../styles/decouvrir.css";

export const metadata: Metadata = { title: "Artistes" };

type Params = Promise<Record<string, string | string[] | undefined>>;
type Filtres = { categorie: string; q: string; dispo: string; tarif: string; note: string; tri: string; n: string };

const PAR_PAGE = 12;
const TARIFS = [
  { valeur: "", label: "Tarif : tous" },
  { valeur: "50000", label: "Jusqu'à 50 000 Ar" },
  { valeur: "150000", label: "Jusqu'à 150 000 Ar" },
  { valeur: "300000", label: "Jusqu'à 300 000 Ar" },
  { valeur: "plus", label: "Plus de 300 000 Ar" },
];
const NOTES = [
  { valeur: "", label: "Note : toutes" },
  { valeur: "4", label: "4 ★ et plus" },
  { valeur: "4.5", label: "4,5 ★ et plus" },
];
const TRIS = [
  { valeur: "", label: "Plus récents" },
  { valeur: "note", label: "Mieux notés" },
  { valeur: "ventes", label: "Plus de ventes" },
  { valeur: "prix", label: "Tarif croissant" },
];

const sans = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function lire(sp: Record<string, string | string[] | undefined>): Filtres {
  const v = (k: string) => { const x = sp[k]; return (Array.isArray(x) ? x[0] : x)?.trim() ?? ""; };
  return { categorie: v("categorie"), q: v("q"), dispo: v("dispo"), tarif: v("tarif"), note: v("note"), tri: v("tri"), n: v("n") };
}

function adresse(f: Filtres, changes: Partial<Filtres>) {
  const tout = { ...f, ...changes };
  const p = new URLSearchParams();
  (Object.keys(tout) as (keyof Filtres)[]).forEach((k) => { if (tout[k]) p.set(k, tout[k]); });
  const s = p.toString();
  return s ? `/artistes?${s}` : "/artistes";
}

export default function Artistes({ searchParams }: { searchParams: Params }) {
  return (
    <main className="cadre p-artistes">
      <section className="page-tete">
        <span className="surtitre">Artistes</span>
        <h1 style={{ marginTop: 12 }}>Trouvez l&apos;artiste<br /> qui <em>fera votre œuvre</em></h1>
        <p>Chaque fiche montre ses disciplines, son tarif de base et s&apos;il prend des commandes en ce moment. Vous le contactez directement.</p>
      </section>
      <Suspense fallback={<div style={{ minHeight: 600 }} />}>
        <Liste searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

type Artiste = {
  id: string; full_name: string | null; city: string | null; avatar_url: string | null; specialties: string[] | null;
  years_exp: number | null; base_price: number | null; available: boolean | null; available_from: string | null; created_at: string;
};
type OeuvreMini = { id: string; user_id: string; image_url: string | null; images: string[] | null };

async function Liste({ searchParams }: { searchParams: Params }) {
  const f = lire(await searchParams);
  const cat = categorie(f.categorie) ? f.categorie : "";
  const { sb, user, profil } = await moi();

  // ── Artistes correspondant aux filtres ──
  let req = sb.from("profiles")
    .select("id, full_name, city, avatar_url, specialties, years_exp, base_price, available, available_from, created_at", { count: "exact" })
    .eq("role", "artiste");
  if (cat) req = req.contains("specialties", [cat]);
  if (f.dispo) req = req.eq("available", true);
  if (f.tarif === "plus") req = req.gt("base_price", 300000);
  else if (Number(f.tarif) > 0) req = req.lte("base_price", Number(f.tarif));
  if (f.q) {
    const propre = f.q.replace(/[,()%*\\"]/g, " ").replace(/\s+/g, " ").trim();
    const slugs = CATEGORIES.filter((c) => sans(c.label).includes(sans(propre)) || c.slug.includes(sans(propre).replace(/\s+/g, "-"))).map((c) => c.slug);
    const ou = [`full_name.ilike.%${propre}%`, `city.ilike.%${propre}%`, `bio.ilike.%${propre}%`];
    if (slugs.length) ou.push(`specialties.ov.{${slugs.join(",")}}`);
    if (propre) req = req.or(ou.join(","));
  }
  const { data: trouves } = await req.order("created_at", { ascending: false }).limit(200);
  const tous = (trouves ?? []) as Artiste[];

  const { data: statsBrutes } = tous.length
    ? await sb.from("artist_stats").select("artist_id, note, nb_avis, nb_ventes").in("artist_id", tous.map((a) => a.id))
    : { data: [] as Stats[] };
  const stats = new Map(((statsBrutes ?? []) as Stats[]).map((s) => [s.artist_id, s]));

  // Note minimale et tri (les chiffres viennent de la vue artist_stats)
  let liste = tous;
  const noteMin = Number(f.note) || 0;
  if (noteMin) liste = liste.filter((a) => (stats.get(a.id)?.note ?? 0) >= noteMin);
  if (f.tri === "note") liste = [...liste].sort((a, b) => (stats.get(b.id)?.note ?? 0) - (stats.get(a.id)?.note ?? 0) || (stats.get(b.id)?.nb_avis ?? 0) - (stats.get(a.id)?.nb_avis ?? 0));
  if (f.tri === "ventes") liste = [...liste].sort((a, b) => (stats.get(b.id)?.nb_ventes ?? 0) - (stats.get(a.id)?.nb_ventes ?? 0));
  if (f.tri === "prix") liste = [...liste].sort((a, b) => (a.base_price ?? Infinity) - (b.base_price ?? Infinity));

  const nb = Math.max(PAR_PAGE, Number(f.n) || PAR_PAGE);
  const affiches = liste.slice(0, nb);
  const total = liste.length;
  const disponibles = liste.filter((a) => a.available).length;

  // Trois œuvres par fiche
  const { data: oeuvresBrutes } = affiches.length
    ? await sb.from("artworks").select("id, user_id, image_url, images").in("user_id", affiches.map((a) => a.id))
        .neq("status", "retiree").order("created_at", { ascending: false }).limit(600)
    : { data: [] as OeuvreMini[] };
  const oeuvres = new Map<string, OeuvreMini[]>();
  for (const o of (oeuvresBrutes ?? []) as OeuvreMini[]) {
    const l = oeuvres.get(o.user_id) ?? [];
    if (l.length < 3 && premiereImage(o)) l.push(o);
    oeuvres.set(o.user_id, l);
  }

  const liens: Record<string, string> = { "": adresse(f, { categorie: "", n: "" }) };
  CATEGORIES.forEach((c) => { liens[c.slug] = adresse(f, { categorie: c.slug, n: "" }); });
  const filtreActif = Boolean(cat || f.q || f.dispo || f.tarif || f.note);
  const reprise = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

  return (
    <>
      <Form className="filtres" action="/artistes" scroll={false}>
        {cat ? <input type="hidden" name="categorie" value={cat} /> : null}
        {f.dispo ? <input type="hidden" name="dispo" value="1" /> : null}
        <label className="champ recherche">
          <Icone nom="i-loupe" />
          <input type="search" name="q" defaultValue={f.q} placeholder="Rechercher un art, un nom, une ville…" aria-label="Rechercher un artiste" enterKeyHint="search" />
        </label>
        <div className="champ sel"><SelectAuto name="tarif" defaut={f.tarif} options={TARIFS} libelle="Tarif" /><Icone nom="i-bas" /></div>
        <div className="champ sel"><SelectAuto name="note" defaut={f.note} options={NOTES} libelle="Note" /><Icone nom="i-bas" /></div>
        <button className="btn btn-ligne" type="submit">Rechercher</button>
        <Link className={`bascule${f.dispo ? "" : " off"}`} href={adresse(f, { dispo: f.dispo ? "" : "1", n: "" })} scroll={false} role="switch" aria-checked={Boolean(f.dispo)}>
          Disponibles seulement <i />
        </Link>
        {f.tri ? <input type="hidden" name="tri" value={f.tri} /> : null}
      </Form>

      <span className="etiquette" style={{ marginTop: 4 }}>Catégorie d&apos;art</span>
      <div style={{ marginBottom: 28 }}>
        <RangeeCategories actuelle={cat || null} liens={liens} />
      </div>

      <div className="compte">
        <span>
          <b>{total} artiste{total > 1 ? "s" : ""}</b>
          {cat ? <> en {libelleCat(cat).toLowerCase()}</> : null}
          {f.dispo ? " disponibles" : disponibles ? `, dont ${disponibles} disponible${disponibles > 1 ? "s" : ""}` : ""}
          {filtreActif ? <> · <Link href="/artistes" scroll={false}>Tout effacer</Link></> : null}
        </span>
        <Form action="/artistes" className="tri" scroll={false}>
          {(Object.keys(f) as (keyof Filtres)[]).filter((k) => k !== "tri" && k !== "n" && f[k]).map((k) => <input key={k} type="hidden" name={k} value={f[k]} />)}
          <label>Trier par :&nbsp;<SelectAuto name="tri" defaut={f.tri} options={TRIS} libelle="Trier par" /></label>
        </Form>
      </div>

      {affiches.length === 0 ? (
        <div className="vide-etat">
          <b>{filtreActif ? "Aucun artiste ne correspond à ces critères" : "Aucun artiste inscrit pour l'instant"}</b>
          {filtreActif ? "Essayez une autre catégorie ou retirez un filtre." : "Les premiers artistes créent leur fiche en ce moment."}
          <div>
            {filtreActif ? <Link className="btn btn-ligne" href="/artistes">Voir tous les artistes</Link>
              : <Link className="btn btn-accent" href="/demandes/nouvelle">Publier une demande de devis</Link>}
          </div>
        </div>
      ) : (
        <>
          <div className="grille">
            {affiches.map((a) => {
              const s = stats.get(a.id);
              const imgs = oeuvres.get(a.id) ?? [];
              const moiMeme = user?.id === a.id;
              const second = !a.available && a.available_from
                ? { t: "Reprend les commandes", v: reprise(a.available_from) }
                : a.years_exp ? { t: "Expérience", v: `${a.years_exp} an${a.years_exp > 1 ? "s" : ""}` }
                : { t: "Ventes", v: String(s?.nb_ventes ?? 0) };
              return (
                <article key={a.id} className="fiche">
                  {imgs.length ? (
                    <div className={`oeuvres${imgs.length < 3 ? ` n${imgs.length}` : ""}`}>
                      {imgs.map((o) => <Link key={o.id} href={`/oeuvres/${o.id}`} style={{ backgroundImage: `url("${premiereImage(o)}")` }} aria-label="Voir l'œuvre" />)}
                    </div>
                  ) : (
                    <div className="vide"><div><Icone nom="i-image" />Cet artiste n&apos;a pas encore présenté son travail.</div></div>
                  )}
                  <div className="corps">
                    <div className="qui">
                      <Link href={`/artistes/${a.id}`}><Avatar nom={a.full_name} url={a.avatar_url} taille={48} /></Link>
                      <div>
                        <Link href={`/artistes/${a.id}`}><b>{a.full_name ?? "Artiste"}</b></Link>
                        <span className="ligne-note">
                          {s?.note != null ? <Link className="note" href={`/artistes/${a.id}#avis-clients`}><Etoile />{noteFr(s.note)} <span>({s.nb_avis})</span></Link> : <span className="ventes">Pas encore d&apos;avis</span>}
                          <span className="ventes">· {s?.nb_ventes ?? 0} vente{(s?.nb_ventes ?? 0) > 1 ? "s" : ""}</span>
                        </span>
                        <span>{[a.city, a.years_exp ? `${a.years_exp} ans d'expérience` : null].filter(Boolean).join(" · ") || "Madagascar"}</span>
                      </div>
                      <span className={`dispo${a.available ? "" : " non"}`}>{a.available ? "Disponible" : "Complet"}</span>
                    </div>
                    {a.specialties?.length ? <div className="disc">{a.specialties.slice(0, 4).map((sp) => <span key={sp}>{libelleCat(sp)}</span>)}</div> : null}
                    <div className="chiffres">
                      <div><small>Tarif de base</small><b>{ar(a.base_price)}</b></div>
                      <div><small>{second.t}</small><b>{second.v}</b></div>
                    </div>
                    <div className="actions">
                      {moiMeme ? (
                        <Link className="btn btn-accent" href="/profil">Modifier ma fiche</Link>
                      ) : (
                        <form action={contacter}>
                          <input type="hidden" name="artiste" value={a.id} />
                          <input type="hidden" name="retour" value={`/artistes/${a.id}`} />
                          <button className={`btn ${a.available ? "btn-accent" : "btn-ligne"}`} type="submit">Contacter</button>
                        </form>
                      )}
                      <Link className="btn btn-ligne" href={`/artistes/${a.id}`}>Voir la fiche</Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Mobile : liste compacte, comme l'app */}
          <div className="liste-app mobile-seul">
            {affiches.map((a) => {
              const s = stats.get(a.id);
              return (
                <Link key={a.id} className="rangee" href={`/artistes/${a.id}`}>
                  <Avatar className={`avatar av-m${a.available ? " dispo-on" : ""}`} nom={a.full_name} url={a.avatar_url} taille={48} />
                  <span className="txt">
                    <b>{a.full_name ?? "Artiste"}</b>
                    <span>{[a.specialties?.[0] ? libelleCat(a.specialties[0]) : null, a.city].filter(Boolean).join(" · ") || "Madagascar"}</span>
                    {s?.note != null ? <span className="mini-note"><Etoile taille={13} />{noteFr(s.note)} <span>({s.nb_avis})</span></span> : null}
                  </span>
                  <span className="droite-r">{a.base_price != null ? <><small>dès</small><b>{ar(a.base_price)}</b></> : <small>{a.available ? "Disponible" : "Complet"}</small>}</span>
                </Link>
              );
            })}
          </div>

          {total > affiches.length ? (
            <div className="plus"><Link className="btn btn-ligne" href={adresse(f, { n: String(nb + PAR_PAGE) })} scroll={false}>Afficher plus d&apos;artistes</Link></div>
          ) : null}
        </>
      )}

      {profil?.role === "client" ? null : (
        <section className="invite">
          <div className="txt">
            <span className="surtitre">Vous êtes artiste ?</span>
            <h2 style={{ marginTop: 12 }}>Montrez votre travail à ceux qui le cherchent.</h2>
            <p>Publiez vos œuvres, fixez votre tarif de base, indiquez si vous êtes disponible. Les clients vous écrivent directement.</p>
            {profil?.role === "artiste"
              ? <a className="btn btn-accent" href="#publier-oeuvre"><Icone nom="i-plus" />Publier une œuvre</a>
              : <Link className="btn btn-accent" href="/inscription"><Icone nom="i-plus" />Créer ma fiche d&apos;artiste</Link>}
          </div>
          <div className="ph" />
        </section>
      )}
    </>
  );
}
