import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { moi, type supabaseServeur } from "@/lib/supabase/server";
import { categorie } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { Avatar } from "@/components/Avatar";
import { CarteDemande } from "@/components/devis/CarteDemande";
import {
  type Auteur, type Demande, COLS_DEMANDE, montant, ouverte, pluriel, titreDemande,
} from "@/components/devis/outils";
import { choisirArtiste, contacter, fermerDemande } from "./actions";
import "@/app/styles/devis.css";

export const metadata: Metadata = { title: "Demandes de devis" };

type Sb = Awaited<ReturnType<typeof supabaseServeur>>;
type Params = Record<string, string | string[] | undefined>;
const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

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
  // La liste de toutes les demandes vit maintenant dans la Communauté (filtre « Devis ») : plus de doublon
  redirect("/communaute?sujet=devis");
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
      <a className="btn btn-ligne" href="#publier-devis"><Icone nom="i-plus" />Publier une demande</a>
    </section>
  );
}

function Segment({ artiste, actif }: { artiste: boolean; actif: "toutes" | "miennes" }) {
  return (
    <div className="segment">
      <Link className={actif === "toutes" ? "on" : ""} href="/communaute?sujet=devis">Toutes les demandes</Link>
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
