import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { moi, type supabaseServeur } from "@/lib/supabase/server";
import { ar, categorie } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { Avatar } from "@/components/Avatar";
import { CarteDemande, type Mode } from "@/components/devis/CarteDemande";
import {
  type Auteur, type Demande, COLS_DEMANDE, COLS_DEMANDE_PUB, STATUTS_OUVERTS, TRANCHES,
  adresse, basculer, dansTranche, montant, ouverte, pluriel, titreDemande,
} from "@/components/devis/outils";
import { choisirArtiste, contacter, fermerDemande } from "./actions";
import "@/app/styles/devis.css";

export const metadata: Metadata = { title: "Demandes de devis" };

type Sb = Awaited<ReturnType<typeof supabaseServeur>>;
type Params = Record<string, string | string[] | undefined>;
const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const PAR_PAGE = 10;

export default function PageDemandes({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <main className="cadre p-demandes">
      <Suspense fallback={<Attente />}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function Attente() {
  return (
    <>
      <section className="page-tete"><div><span className="surtitre">Demandes de devis</span><h1 style={{ marginTop: 12 }}>Des projets qui cherchent<br /><em>leur artiste</em></h1></div></section>
      <div className="corps"><div /><div className="liste">{[0, 1, 2].map((i) => <div key={i} className="dem attente" />)}</div></div>
    </>
  );
}

async function Contenu({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const { sb, user, profil } = await moi();
  const artiste = profil?.role === "artiste";
  const vue = un(sp.vue);

  if (vue === "miennes") {
    if (!user) redirect(`/connexion?suite=${encodeURIComponent("/demandes?vue=miennes")}`);
    return artiste ? <MesOffres sb={sb} uid={user.id} /> : <MesDemandes sb={sb} uid={user.id} />;
  }

  const actuels = { cat: un(sp.cat), prix: user ? un(sp.prix) : undefined, tri: un(sp.tri), page: undefined as string | undefined };
  const cats = (actuels.cat || "").split(",").filter(Boolean);
  const prix = (actuels.prix || "").split(",").filter(Boolean);
  const tri = actuels.tri || "recentes";
  const page = Math.max(1, Number(un(sp.page)) || 1);
  const ici = adresse("/demandes", actuels, { page: page > 1 ? String(page) : undefined });

  const [{ data: brut }, { data: comptes }, { data: offres }, { data: miennesBrut }] = await Promise.all([
    sb.from("quotes").select(user ? COLS_DEMANDE : COLS_DEMANDE_PUB).eq("is_public", true).in("status", STATUTS_OUVERTS)
      .order("created_at", { ascending: false }).limit(500),
    sb.from("quote_offer_counts").select("quote_id,nb_offres").limit(2000),
    artiste && user ? sb.from("quote_offers").select("quote_id,status").eq("artist_id", user.id) : Promise.resolve({ data: [] as { quote_id: string; status: string }[] }),
    user && !artiste ? sb.from("quotes").select(COLS_DEMANDE).eq("client_id", user.id).in("status", STATUTS_OUVERTS).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);
  const toutes = ((brut ?? []) as unknown as Demande[]).filter((d) => d.client_id !== user?.id);
  const miennes = (miennesBrut ?? []) as unknown as Demande[];
  const nbOffres = new Map((comptes ?? []).map((c) => [c.quote_id as string, c.nb_offres as number]));
  const mesOffres = new Map((offres ?? []).map((o) => [o.quote_id, o.status]));

  // Compteurs à facettes : chaque groupe compte en tenant compte des filtres de l'autre groupe
  const okCat = (d: Demande) => !cats.length || cats.includes(d.category || "autre");
  const okPrix = (d: Demande) => !prix.length || prix.some((t) => dansTranche(d.desired_price, t));
  const parCat = new Map<string, { n: number; somme: number; avecPrix: number }>();
  for (const d of toutes.filter(okPrix)) {
    const k = d.category || "autre";
    const c = parCat.get(k) ?? { n: 0, somme: 0, avecPrix: 0 };
    c.n++;
    if (d.desired_price != null) { c.somme += d.desired_price; c.avecPrix++; }
    parCat.set(k, c);
  }
  const listeCats = [...new Set([...parCat.keys(), ...cats])].sort((a, b) => (parCat.get(b)?.n ?? 0) - (parCat.get(a)?.n ?? 0));
  const sansFiltrePrix = toutes.filter(okCat);

  let liste = toutes.filter((d) => okCat(d) && okPrix(d));
  if (tri === "prix-haut" && user) liste = [...liste].sort((a, b) => (b.desired_price ?? -1) - (a.desired_price ?? -1));
  if (tri === "prix-bas" && user) liste = [...liste].sort((a, b) => (a.desired_price ?? Infinity) - (b.desired_price ?? Infinity));
  if (tri === "echeance") liste = [...liste].sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"));
  const nbPages = Math.max(1, Math.ceil(liste.length / PAR_PAGE));
  const visibles = liste.slice((page - 1) * PAR_PAGE, page * PAR_PAGE);

  const ids = [...new Set([...visibles, ...miennes].map((d) => d.client_id))];
  const { data: auteursBrut } = ids.length ? await sb.from("profiles").select("id,full_name,city,avatar_url,role").in("id", ids) : { data: [] };
  const auteurs = new Map(((auteursBrut ?? []) as Auteur[]).map((a) => [a.id, a]));
  const mode: Mode = !user ? "visiteur" : artiste ? "artiste" : "client";

  const tris = [
    { cle: "recentes", label: "Plus récentes" },
    ...(user ? [{ cle: "prix-haut", label: "Prix le plus haut" }, { cle: "prix-bas", label: "Prix le plus bas" }] : []),
    { cle: "echeance", label: "Échéance proche" },
  ];
  const actifs = [
    ...cats.map((c) => ({ label: categorie(c)?.label ?? c, href: adresse("/demandes", actuels, { cat: basculer(cats, c) }) })),
    ...prix.map((p) => ({ label: TRANCHES.find((t) => t.cle === p)?.label ?? p, href: adresse("/demandes", actuels, { prix: basculer(prix, p) }) })),
  ];

  return (
    <>
      <EnTete artiste={artiste} connecte={!!user} />
      {!user ? (
        <div className="bandeau">
          <Icone nom="i-cadenas" />
          <p><b>Les prix souhaités et les réponses sont réservés aux membres connectés.</b> Vous voyez les projets, connectez-vous pour confirmer une offre ou contacter le client.</p>
          <Link className="btn btn-accent" href={`/connexion?suite=${encodeURIComponent("/demandes")}`}>Se connecter</Link>
          <Link className="btn btn-ligne" href="/inscription">Créer un compte</Link>
        </div>
      ) : null}

      {/* Mobile : filtres en puces qui défilent, comme dans l'app */}
      <div className="filtres-m">
        {user ? <Segment artiste={artiste} actif="toutes" /> : null}
        <div className="puces defile-x">
          <Link className={`puce${!cats.length ? " on" : ""}`} href={adresse("/demandes", actuels, { cat: undefined })}>Toutes</Link>
          {user ? TRANCHES.map((t) => <Link key={t.cle} className={`puce${prix.includes(t.cle) ? " on" : ""}`} href={adresse("/demandes", actuels, { prix: basculer(prix, t.cle) })}>{t.label}</Link>) : null}
          {listeCats.map((c) => { const k = categorie(c); return (
            <Link key={c} className={`puce cat${cats.includes(c) ? " on" : ""}`} href={adresse("/demandes", actuels, { cat: basculer(cats, c) })}>{k ? <Icone nom={k.icon} /> : null}{k?.label ?? c}</Link>
          ); })}
        </div>
      </div>

      <div className="corps">
        <aside className="filtres">
          {user ? (
            <div className="groupe">
              <h3>Prix souhaité</h3>
              {TRANCHES.map((t) => (
                <Link key={t.cle} className={`opt${prix.includes(t.cle) ? " on" : ""}`} href={adresse("/demandes", actuels, { prix: basculer(prix, t.cle) })}>
                  <span className="case" /><span className="lbl">{t.label}</span><span className="n">{sansFiltrePrix.filter((d) => dansTranche(d.desired_price, t.cle)).length}</span>
                </Link>
              ))}
            </div>
          ) : null}
          <div className="groupe">
            <h3>Discipline</h3>
            {listeCats.length === 0 ? <p className="rien">Aucune demande ouverte pour l&apos;instant.</p> : null}
            {listeCats.map((c) => {
              const k = categorie(c);
              const s = parCat.get(c);
              return (
                <Link key={c} className={`opt${cats.includes(c) ? " on" : ""}`} href={adresse("/demandes", actuels, { cat: basculer(cats, c) })}>
                  <span className="case" />
                  <span className="lbl">{k?.label ?? c}{user && s?.avecPrix ? <span className="moy">prix moyen {ar(Math.round(s.somme / s.avecPrix / 1000) * 1000)}</span> : null}</span>
                  <span className="n">{s?.n ?? 0}</span>
                </Link>
              );
            })}
          </div>
          {!user ? (
            <div className="alerte"><b>Vous êtes artiste ?</b><p>Connectez-vous pour voir les prix souhaités, confirmer une offre ou contacter le client.</p><Link className="btn btn-accent" href={`/connexion?suite=${encodeURIComponent("/demandes")}`}>Se connecter</Link></div>
          ) : artiste ? (
            <div className="alerte"><b>Vos offres</b><p>Retrouvez les demandes dont vous avez confirmé l&apos;offre, et la réponse des clients.</p><Link className="btn btn-accent" href="/demandes?vue=miennes">Voir mes offres</Link></div>
          ) : (
            <div className="alerte"><b>Un projet en tête ?</b><p>Indiquez le prix que vous souhaitez : les artistes confirment l&apos;offre ou vous écrivent.</p><Link className="btn btn-accent" href="/demandes/nouvelle">Publier une demande</Link></div>
          )}
        </aside>

        <div>
          {user ? <div className="seg-web"><Segment artiste={artiste} actif="toutes" /></div> : null}
          {miennes.length ? (
            <section className="miennes">
              <h3 className="titre-bloc">Vos demandes en cours</h3>
              <div className="liste">
                {miennes.map((d) => <CarteDemande key={d.id} d={d} auteur={auteurs.get(d.client_id)} mode="proprio" nbOffres={nbOffres.get(d.id) ?? 0} retour={ici} />)}
              </div>
              <h3 className="titre-bloc">Les autres demandes</h3>
            </section>
          ) : null}
          <div className="barre">
            <div className="actifs">
              <b>{pluriel(liste.length, "demande", "demandes")}</b>&nbsp;{actifs.length ? (liste.length > 1 ? "correspondent" : "correspond") : (liste.length > 1 ? "ouvertes" : "ouverte")}
              {actifs.map((a) => <Link key={a.href} className="puce" href={a.href}>{a.label} <Icone nom="i-croix" /></Link>)}
            </div>
            <span className="tri">Trier par :{" "}
              {tris.map((t) => <Link key={t.cle} className={tri === t.cle ? "on" : ""} href={adresse("/demandes", actuels, { tri: t.cle === "recentes" ? undefined : t.cle })}>{t.label}</Link>)}
            </span>
          </div>
          {visibles.length === 0 ? (
            <div className="vide-etat">
              <b>{actifs.length ? "Aucune demande ne correspond à ces filtres" : "Aucune demande ouverte pour le moment"}</b>
              {actifs.length ? <Link href="/demandes">Retirer les filtres</Link> : <>Les nouveaux projets paraîtront ici. <Link href="/demandes/nouvelle">Publier une demande</Link></>}
            </div>
          ) : (
            <div className="liste">
              {visibles.map((d) => <CarteDemande key={d.id} d={d} auteur={auteurs.get(d.client_id)} mode={mode} offre={mesOffres.get(d.id)} nbOffres={nbOffres.get(d.id) ?? 0} retour={ici} />)}
            </div>
          )}
          {nbPages > 1 ? (
            <nav className="pages" aria-label="Pages">
              {Array.from({ length: nbPages }, (_, i) => i + 1).map((n) => (
                <Link key={n} className={n === page ? "on" : ""} href={adresse("/demandes", actuels, { page: n > 1 ? String(n) : undefined })}>{n}</Link>
              ))}
              {page < nbPages ? <Link href={adresse("/demandes", actuels, { page: String(page + 1) })} aria-label="Page suivante"><Icone nom="i-suite" /></Link> : null}
            </nav>
          ) : null}
        </div>
      </div>
      <Link className="fab-m" href="/demandes/nouvelle"><Icone nom="i-plus" />Publier une demande</Link>
    </>
  );
}

function EnTete({ artiste, connecte, titre }: { artiste: boolean; connecte: boolean; titre?: React.ReactNode }) {
  return (
    <section className="page-tete">
      <div>
        <span className="surtitre">Demandes de devis</span>
        <h1 style={{ marginTop: 12 }}>{titre ?? <>Des projets qui cherchent<br /><em>leur artiste</em></>}</h1>
        <p>{!connecte ? "Les clients publient leur projet et le prix qu'ils souhaitent. Les artistes confirment l'offre ou les contactent."
          : artiste ? "Les clients publient leur projet et le prix qu'ils souhaitent. Confirmez l'offre si le prix vous va, ou contactez-les pour en parler."
          : "Publiez votre projet et le prix que vous souhaitez : les artistes confirment l'offre ou vous écrivent."}</p>
      </div>
      <Link className="btn btn-ligne" href="/demandes/nouvelle"><Icone nom="i-plus" />Publier une demande</Link>
    </section>
  );
}

function Segment({ artiste, actif }: { artiste: boolean; actif: "toutes" | "miennes" }) {
  return (
    <div className="segment">
      <Link className={actif === "toutes" ? "on" : ""} href="/demandes">Toutes les demandes</Link>
      <Link className={actif === "miennes" ? "on" : ""} href="/demandes?vue=miennes">{artiste ? "Mes offres" : "Mes demandes"}</Link>
    </div>
  );
}

// ── Artiste : les demandes dont il a confirmé l'offre ──
async function MesOffres({ sb, uid }: { sb: Sb; uid: string }) {
  const { data } = await sb.from("quote_offers").select(`status,created_at,quotes(${COLS_DEMANDE})`).eq("artist_id", uid).order("created_at", { ascending: false });
  const lignes = ((data ?? []) as unknown as { status: string; quotes: Demande | null }[]).filter((l) => l.quotes);
  const ids = [...new Set(lignes.map((l) => l.quotes!.client_id))];
  const { data: auteursBrut } = ids.length ? await sb.from("profiles").select("id,full_name,city,avatar_url,role").in("id", ids) : { data: [] };
  const auteurs = new Map(((auteursBrut ?? []) as Auteur[]).map((a) => [a.id, a]));
  return (
    <>
      <EnTete artiste connecte titre={<>Mes <em>offres</em></>} />
      <div className="seg-seul"><Segment artiste actif="miennes" /></div>
      <div className="liste seule">
        {lignes.length === 0 ? (
          <div className="vide-etat"><b>Vous n&apos;avez confirmé aucune offre</b>Parcourez les demandes et confirmez celles dont le prix vous convient. <Link href="/demandes">Voir les demandes</Link></div>
        ) : lignes.map((l) => <CarteDemande key={l.quotes!.id} d={l.quotes!} auteur={auteurs.get(l.quotes!.client_id)} mode="artiste" offre={l.status} nbOffres={0} retour="/demandes?vue=miennes" />)}
      </div>
    </>
  );
}

// ── Client : ses demandes et les artistes qui ont confirmé ──
async function MesDemandes({ sb, uid }: { sb: Sb; uid: string }) {
  const { data } = await sb.from("quotes").select(COLS_DEMANDE).eq("client_id", uid).order("created_at", { ascending: false });
  const demandes = (data ?? []) as unknown as Demande[];
  const ids = demandes.map((d) => d.id);
  const { data: offresBrut } = ids.length
    ? await sb.from("quote_offers").select("quote_id,artist_id,status,message,created_at").in("quote_id", ids).order("created_at")
    : { data: [] };
  const offres = (offresBrut ?? []) as { quote_id: string; artist_id: string; status: string; message: string | null; created_at: string }[];
  const idsArt = [...new Set(offres.map((o) => o.artist_id))];
  const { data: posts } = ids.length ? await sb.from("posts").select("id,quote_id").in("quote_id", ids) : { data: [] };
  const postDe = new Map(((posts ?? []) as { id: string; quote_id: string }[]).map((p) => [p.quote_id, p.id]));
  const [{ data: artBrut }, { data: stats }] = idsArt.length
    ? await Promise.all([
        sb.from("profiles").select("id,full_name,city,avatar_url,role,specialties").in("id", idsArt),
        sb.from("artist_stats").select("artist_id,note,nb_avis").in("artist_id", idsArt),
      ])
    : [{ data: [] }, { data: [] }];
  const artistes = new Map(((artBrut ?? []) as Auteur[]).map((a) => [a.id, a]));
  const notes = new Map(((stats ?? []) as { artist_id: string; note: number | null; nb_avis: number }[]).map((s) => [s.artist_id, s]));
  const retour = "/demandes?vue=miennes";

  return (
    <>
      <EnTete artiste={false} connecte titre={<>Mes <em>demandes</em></>} />
      <div className="seg-seul"><Segment artiste={false} actif="miennes" /></div>
      <div className="liste seule">
        {demandes.length === 0 ? (
          <div className="vide-etat"><b>Vous n&apos;avez publié aucune demande</b>Décrivez votre projet et le prix souhaité : les artistes vous répondent. <Link href="/demandes/nouvelle">Publier une demande</Link></div>
        ) : demandes.map((d) => {
          const lesOffres = offres.filter((o) => o.quote_id === d.id);
          return (
            <article className="dem mienne" key={d.id} id={`d-${d.id}`}>
              <div>
                <div className="meta">
                  <span className={`cat${ouverte(d) ? " neuf" : ""}`}>{ouverte(d) ? "En ligne" : d.status === "artiste_trouve" ? "Artiste choisi" : "Fermée"}</span>
                  {categorie(d.category) ? <span className="cat">{categorie(d.category)!.label}</span> : null}
                  <span className="qui">Publiée le {new Date(d.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</span>
                </div>
                <h2>{titreDemande(d)}</h2>
                {d.brief ? <p>{d.brief}</p> : null}
                <div className="offres">
                  <h4>{lesOffres.length ? `${pluriel(lesOffres.length, "artiste a", "artistes ont")} confirmé l'offre` : "Aucun artiste n'a encore confirmé"}</h4>
                  {lesOffres.map((o) => {
                    const a = artistes.get(o.artist_id);
                    const n = notes.get(o.artist_id);
                    return (
                      <form className={`offre-l${o.status === "choisie" ? " choisie" : ""}`} key={o.artist_id}>
                        <input type="hidden" name="demande" value={d.id} /><input type="hidden" name="artiste" value={o.artist_id} /><input type="hidden" name="autre" value={o.artist_id} /><input type="hidden" name="retour" value={retour} />
                        <Link href={`/artistes/${o.artist_id}`} className="qui-a"><Avatar nom={a?.full_name ?? null} url={a?.avatar_url} taille={42} />
                          <span><b>{a?.full_name ?? "Artiste"}</b><small>{[a?.city, n?.nb_avis ? `${Number(n.note).toFixed(1)} ★ · ${pluriel(n.nb_avis, "avis", "avis")}` : null].filter(Boolean).join(" · ") || "Artiste"}</small></span>
                        </Link>
                        {o.status === "choisie" ? <span className="etat">Choisi</span> : o.status === "non-retenue" ? <span className="etat gris">Non retenu</span> : null}
                        <button className="btn btn-ligne" formAction={contacter}>Écrire</button>
                        {ouverte(d) ? <button className="btn btn-accent" formAction={choisirArtiste}>Choisir</button> : null}
                      </form>
                    );
                  })}
                </div>
              </div>
              <div className="droite">
                <small>Prix souhaité</small>
                {d.desired_price != null ? <span className="budget">{montant(d.desired_price)} <small>Ar</small></span> : <span className="budget petit">À discuter</span>}
                {ouverte(d) ? (
                  <form className="boutons-d" action={fermerDemande}>
                    <input type="hidden" name="demande" value={d.id} /><input type="hidden" name="retour" value={retour} />
                    {postDe.get(d.id) ? <Link className="btn btn-ligne" href={`/communaute/${postDe.get(d.id)}`}>Voir dans la Communauté</Link> : null}
                    <button className="btn btn-ligne" type="submit">Fermer la demande</button>
                  </form>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
      <Link className="fab-m" href="/demandes/nouvelle"><Icone nom="i-plus" />Publier une demande</Link>
    </>
  );
}
