import Link from "next/link";
import { Suspense } from "react";
import { Entete } from "@/components/Entete";
import { Pied } from "@/components/Pied";
import { Icone } from "@/components/Icone";
import { Avatar } from "@/components/Avatar";
import { moi } from "@/lib/supabase/server";
import { ar, CATEGORIES } from "@/lib/format";
import { VitrineVie } from "@/components/decouvrir/VitrineVie";
import { libelleCat, milliers, noteFr, premiereImage, type Stats } from "@/components/decouvrir/outils";
import "../styles/vitrine.css";

// Titre qui monte mot à mot : chaque mot reçoit son délai
function titre() {
  let n = 0;
  const mots = (t: string) =>
    t.split(" ").flatMap((m, i) => [
      i ? " " : null,
      <span key={`${m}-${n}`} className="mot"><span style={{ animationDelay: `${120 + n++ * 90}ms` }}>{m}</span></span>,
    ]);
  return (
    <h1 className="serif titre-mots">
      {mots("Les talents des arts")}
      <br />
      {mots("à")} <em>{mots("Madagascar")}</em>
    </h1>
  );
}

export default function Accueil() {
  return (
    <div data-theme="sombre" className="page-sombre vitrine">
      <noscript>
        <style>{`.vitrine [data-revele], .vitrine [data-cascade] > * { opacity: 1 !important; }`}</style>
      </noscript>
      <section className="hero sombre">
        <div className="hero-fond" />
        <Suspense fallback={<header><Link className="logo" href="/"><span className="m" /><span><b>Talentako</b><small>Réseau des arts à Madagascar</small></span></Link></header>}>
          <Entete />
        </Suspense>
        <div className="hero-texte">
          {titre()}
          <svg className="trait-pinceau" viewBox="0 0 230 18" aria-hidden="true">
            <path d="M4 12c40-6 90-9 140-8 30 1 55 3 82 6" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            <path d="M30 15c50-4 110-5 160-2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".6" />
          </svg>
          <p>Dessin, peinture murale, portrait, raphia, poterie, caricature, BD. Voyez les prix en Ariary et commandez directement à l&apos;artiste.</p>
          <div className="actions">
            <a className="btn btn-accent" href="#oeuvres">Voir les œuvres</a>
            <Link className="btn btn-ligne" href="/demandes/nouvelle"><Icone nom="i-devis" />Demander un devis</Link>
          </div>
        </div>
      </section>

      <Suspense fallback={<div className="cadre" style={{ minHeight: 900 }} />}>
        <Contenu />
      </Suspense>

      <Pied />
    </div>
  );
}

type OeuvreMoment = {
  id: string; title: string; category: string | null; price: number | null; image_url: string | null; images: string[] | null;
  profiles: { full_name: string | null; city: string | null } | null;
};

async function Contenu() {
  const { sb, profil } = await moi();

  const [{ data: meilleurs }, { data: oeuvres }, { data: artistes, count: nbArtistes }, { data: prix, count: nbOeuvres }] = await Promise.all([
    sb.from("artist_stats").select("artist_id, note, nb_avis, nb_ventes").not("note", "is", null)
      .order("note", { ascending: false }).order("nb_avis", { ascending: false }).limit(1),
    sb.from("artworks").select("id, title, category, price, image_url, images, profiles!artworks_user_id_fkey(full_name, city)")
      .eq("status", "disponible").order("created_at", { ascending: false }).limit(3),
    sb.from("profiles").select("id, specialties", { count: "exact" }).eq("role", "artiste").order("created_at", { ascending: false }).limit(500),
    sb.from("artworks").select("category, price", { count: "exact" }).eq("status", "disponible").limit(1000),
  ]);

  // ── Artiste à la une : la meilleure note, sinon le plus récent ──
  const idUne = (meilleurs?.[0] as Stats | undefined)?.artist_id ?? artistes?.[0]?.id ?? null;
  const [{ data: une }, { data: statsUne }, { data: oeuvreUne }] = idUne
    ? await Promise.all([
        sb.from("profiles").select("id, full_name, city, bio, avatar_url, cover_url, specialties, years_exp, base_price, available").eq("id", idUne).maybeSingle(),
        sb.from("artist_stats").select("artist_id, note, nb_avis, nb_ventes").eq("artist_id", idUne).maybeSingle(),
        sb.from("artworks").select("image_url, images").eq("user_id", idUne).neq("status", "retiree").order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ])
    : [{ data: null }, { data: null }, { data: null }];
  const su = statsUne as Stats | null;
  const photoUne = une?.cover_url || (oeuvreUne ? premiereImage(oeuvreUne) : null) || une?.avatar_url || null;
  const specUne = ((une?.specialties ?? []) as string[]).map(libelleCat);

  // ── Repères : vrais prix moyens par catégorie ──
  const parCat = new Map<string, { somme: number; n: number }>();
  for (const o of prix ?? []) {
    if (o.price == null || !o.category) continue;
    const c = parCat.get(o.category) ?? { somme: 0, n: 0 };
    c.somme += o.price; c.n += 1;
    parCat.set(o.category, c);
  }
  const reperesPrix = [...parCat.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 3)
    .map(([cat, c]) => ({ valeur: milliers(Math.round(c.somme / c.n / 1000) * 1000), ar: true, texte: `Prix moyen en ${libelleCat(cat).toLowerCase()}, ${c.n} œuvre${c.n > 1 ? "s" : ""}` }));
  const complements = [
    { valeur: String(nbArtistes ?? 0), ar: false, texte: `artiste${(nbArtistes ?? 0) > 1 ? "s" : ""} dans le réseau` },
    { valeur: String(nbOeuvres ?? 0), ar: false, texte: `œuvre${(nbOeuvres ?? 0) > 1 ? "s" : ""} en vente` },
    { valeur: String(CATEGORIES.length), ar: false, texte: "catégories d'art" },
  ];
  const reperes = [...reperesPrix, ...complements].slice(0, 3);

  // ── Disciplines représentées (spécialités des artistes et catégories des œuvres) ──
  const disciplines = new Set<string>();
  (artistes ?? []).forEach((a) => ((a.specialties ?? []) as string[]).forEach((s) => disciplines.add(s)));
  parCat.forEach((_, c) => disciplines.add(c));

  const liste = (oeuvres ?? []) as unknown as OeuvreMoment[];
  // Trois œuvres : la plus récente au milieu, mise en avant
  const ordre = liste.length === 3 ? [liste[1], liste[0], liste[2]] : liste;
  const artiste = profil?.role === "artiste";

  return (
    <>
      <div className="cadre">
        {une ? (
          <section className="une" data-tilt="4" data-revele>
            <div className="txt">
              <span className="surtitre">Artiste à la une</span>
              <h2 className="serif"><Link href={`/artistes/${une.id}`}>{specUne.length ? specUne.slice(0, 2).join(" et ") : "Artiste du réseau"}{une.city ? `, à ${une.city}` : ""}</Link></h2>
              <p>{une.bio || `${une.full_name ?? "Cet artiste"} présente son travail sur Talentako${une.years_exp ? `, ${une.years_exp} ans d'expérience` : ""}.`}</p>
              <div className="qui">
                <Avatar nom={une.full_name} url={une.avatar_url} taille={48} />
                <div>
                  <Link href={`/artistes/${une.id}`}><b>{une.full_name}</b></Link>
                  <span>
                    {[une.city, specUne[0], su?.note != null ? `★ ${noteFr(su.note)}` : null, su?.nb_ventes ? `${su.nb_ventes} vente${su.nb_ventes > 1 ? "s" : ""}` : null].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <div className="prix"><span>Tarif de base</span><b className="serif">{ar(une.base_price)}</b></div>
              </div>
            </div>
            <div className="ph sombre" style={photoUne ? { backgroundImage: `url("${photoUne}")`, backgroundPosition: "center" } : undefined}>
              <span className="pastille" style={{ left: 40, top: 44 }}><i><Icone nom="i-coche" /></i>{une.available ? "Disponible" : "Complet en ce moment"}</span>
              <span className="pastille" style={{ right: 32, top: 150 }}><i><Icone nom="i-coche" /></i>Paiement mobile</span>
              <span className="pastille" style={{ left: 110, bottom: 40 }}><i><Icone nom="i-coche" /></i>Devis gratuit</span>
            </div>
            <span className="reflet" />
          </section>
        ) : (
          <section className="une" data-tilt="4" data-revele>
            <div className="txt">
              <span className="surtitre">Artiste à la une</span>
              <h2 className="serif">Les premiers artistes arrivent sur Talentako</h2>
              <p>Peintres, sculpteurs, vanniers, photographes : créez votre fiche, publiez vos œuvres et vos tarifs, les clients vous écrivent directement.</p>
              <div className="qui"><Link className="btn btn-accent" href="/inscription"><Icone nom="i-plus" />Rejoindre le réseau</Link></div>
            </div>
            <div className="ph sombre">
              <span className="pastille" style={{ left: 40, top: 44 }}><i><Icone nom="i-coche" /></i>Inscription gratuite</span>
              <span className="pastille" style={{ right: 32, top: 150 }}><i><Icone nom="i-coche" /></i>Paiement mobile</span>
            </div>
            <span className="reflet" />
          </section>
        )}

        <section className="rencontre" data-revele>
          <div className="ph">
            <span className="lieu"><Icone nom="i-lieu" style={{ width: 16, height: 16 }} />Ambalavao</span>
            <div className="badge">
              <b>{disciplines.size || CATEGORIES.length}</b>
              <span>{disciplines.size ? `discipline${disciplines.size > 1 ? "s" : ""} représentée${disciplines.size > 1 ? "s" : ""}` : "catégories d'art sur Talentako"}</span>
            </div>
          </div>
          <div>
            <h2 className="grand serif">Là où les œuvres trouvent leur public.</h2>
            <p>TALENTAKO est un réseau indépendant. Les artistes publient leurs œuvres et leurs tarifs, vous les contactez sans intermédiaire, et vous payez par MVola, Orange Money ou Airtel Money.</p>
            <Link className="btn btn-accent" href="/artistes">Découvrir les artistes</Link>
          </div>
        </section>

        <section className="moment" id="oeuvres" data-revele>
          <h2 className="grand serif">Œuvres du moment</h2>
          <p>Les dernières publiées par les artistes du réseau. Le prix affiché est celui de l&apos;artiste.</p>
          {ordre.length === 0 ? (
            <div className="vide-etat">
              <b>Aucune œuvre en vente pour l&apos;instant</b>
              Les artistes publient leurs premières œuvres : revenez bientôt, ou parcourez leurs fiches.
              <div><Link className="btn btn-accent" href="/artistes">Voir les artistes</Link></div>
            </div>
          ) : (
            <div className={`trio${ordre.length < 3 ? ` n${ordre.length}` : ""}`} data-cascade>
              {ordre.map((o, i) => {
                const img = premiereImage(o);
                const qui = [o.profiles?.full_name, o.profiles?.city].filter(Boolean).join(" · ");
                if (ordre.length === 3 && i === 1) {
                  return (
                    <Link key={o.id} className="carte milieu sombre" data-tilt="7" href={`/oeuvres/${o.id}`}>
                      <div className="fond" style={img ? { backgroundImage: `url("${img}")` } : undefined} />
                      <div className="haut"><span className="tag">{libelleCat(o.category)}</span><span className="plus"><Icone nom="i-coeur" style={{ width: 16, height: 16 }} /></span></div>
                      <div className="plaque"><h3>{o.title}</h3><p>{[qui, ar(o.price)].filter(Boolean).join(" · ")}</p><span className="btn btn-accent">Commander</span></div>
                      <span className="reflet" />
                    </Link>
                  );
                }
                return (
                  <Link key={o.id} className="carte sombre" data-tilt="9" href={`/oeuvres/${o.id}`} style={img ? { backgroundImage: `url("${img}")` } : undefined}>
                    <div className="haut"><span className="tag">{libelleCat(o.category)}</span><span className="plus"><Icone nom="i-coeur" style={{ width: 16, height: 16 }} /></span></div>
                    <div className="bas"><h3>{o.title}</h3><div className="ligne"><span>{qui}</span><b>{ar(o.price)}</b></div></div>
                    <span className="reflet" />
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="bande">
        <div className="defilant">
          {[0, 1].map((k) => (
            <div key={k} className="piste" aria-hidden={k === 1 ? true : undefined}>
              {CATEGORIES.filter((c) => c.slug !== "autre").map((c) => (
                <Link key={c.slug} href={`/artistes?categorie=${c.slug}`} tabIndex={k === 1 ? -1 : undefined}><Icone nom={c.icon} />{c.label}</Link>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="cadre">
        <section className="services" data-revele>
          <h2 className="grand serif">Ce que vous pouvez faire</h2>
          <p>Acheter une œuvre qui existe, en commander une sur mesure, ou rejoindre le réseau si vous êtes artiste.</p>
          <div className="quatre" data-cascade>
            <div data-tilt="8" className="service on"><div className="ic"><Icone nom="i-image" /></div><h3>Commander une œuvre</h3><p>Le prix est affiché, l&apos;artiste confirme et vous payez par mobile money.</p><a href="#oeuvres">Voir les œuvres<Icone nom="i-fleche" /></a><span className="reflet" /></div>
            <div data-tilt="8" className="service"><div className="ic"><Icone nom="i-devis" /></div><h3>Demander un devis</h3><p>Votre brief part vers les artistes disponibles, qui répondent directement.</p><Link href="/demandes/nouvelle">Décrire mon projet<Icone nom="i-fleche" /></Link><span className="reflet" /></div>
            <div data-tilt="8" className="service"><div className="ic"><Icone nom="c-toile" /></div><h3>Publier ses œuvres</h3><p>Vous êtes artiste : montrez votre travail, fixez votre tarif de base.</p>
              {artiste ? <a href="#publier-oeuvre">Publier une œuvre<Icone nom="i-fleche" /></a>
                : profil ? <Link href="/profil">Mon profil<Icone nom="i-fleche" /></Link>
                : <Link href="/inscription">Créer ma fiche d&apos;artiste<Icone nom="i-fleche" /></Link>}
              <span className="reflet" /></div>
            <div data-tilt="8" className="service"><div className="ic"><Icone nom="i-gens" /></div><h3>Échanger entre artistes</h3><p>Collaborations, bons plans matériel, conseils tarifaires.</p><Link href="/communaute">La communauté<Icone nom="i-fleche" /></Link><span className="reflet" /></div>
          </div>
        </section>

        <section className="reperes" data-revele>
          <h2 className="serif">Des repères de prix, avant même de demander.</h2>
          {reperes.map((r) => (
            <div key={r.texte}><b>{r.valeur}{r.ar ? <> <small>Ar</small></> : null}</b><span>{r.texte}</span></div>
          ))}
          <div><b>3</b><span>paiements mobiles acceptés</span></div>
        </section>
      </div>
      <VitrineVie />
    </>
  );
}
