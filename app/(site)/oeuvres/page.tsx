import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { categorie, CATEGORIES } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { RangeeCategories } from "@/components/decouvrir/RangeeCategories";
import { SelectAuto } from "@/components/decouvrir/SelectAuto";
import { Annonce } from "@/components/decouvrir/Annonce";
import { libelleCat, premiereImage } from "@/components/decouvrir/outils";
import "../../styles/decouvrir.css";
import "../../styles/catalogue.css";

export const metadata: Metadata = { title: "Œuvres" };

type Recherche = Promise<Record<string, string | string[] | undefined>>;
type Filtres = { categorie: string; q: string; tri: string; n: string };
const PAR_PAGE = 24;
const TRIS = [
  { valeur: "", label: "Plus récentes" },
  { valeur: "prix", label: "Prix croissant" },
  { valeur: "prix-desc", label: "Prix décroissant" },
];
const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function adresse(f: Filtres, change: Partial<Filtres>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, ...change })) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `/oeuvres?${s}` : "/oeuvres";
}

// Onglet « Œuvre » : toutes les œuvres en vente, par catégorie d'art ; chaque œuvre mène à son artiste
export default function PageOeuvres({ searchParams }: { searchParams: Recherche }) {
  return (
    <main className="cadre p-artistes p-catalogue">
      <section className="page-tete">
        <div>
          <span className="surtitre">Œuvres</span>
          <h1 style={{ marginTop: 12 }}>Des œuvres prêtes{" "}<br /><em>à commander</em></h1>
          <p>Peintures, sculptures, raphia, bijoux… publiées par les artistes de Madagascar. Commandez directement, ou demandez une création sur mesure à l&apos;artiste.</p>
        </div>
        <div className="liens-tete"><Link className="btn btn-ligne" href="/artistes"><Icone nom="i-gens" />Voir les artistes</Link></div>
      </section>
      <Suspense fallback={<div className="grille-annonces">{Array.from({ length: 8 }, (_, i) => <div key={i} className="annonce"><div className="ph" /></div>)}</div>}>
        <Liste searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Liste({ searchParams }: { searchParams: Recherche }) {
  const sp = await searchParams;
  const f: Filtres = { categorie: un(sp.categorie), q: un(sp.q).trim(), tri: un(sp.tri), n: un(sp.n) };
  const cat = categorie(f.categorie) ? f.categorie : "";
  const n = Math.min(240, Math.max(PAR_PAGE, Number(f.n) || PAR_PAGE));
  const { sb } = await moi();

  let req = sb.from("artworks")
    .select("id, title, category, price, image_url, images, stock, artiste:profiles!artworks_user_id_fkey(full_name, city)", { count: "exact" })
    .eq("status", "disponible");
  if (cat) req = req.eq("category", cat);
  if (f.q) req = req.ilike("title", `%${f.q.replace(/[%_,()]/g, " ")}%`);
  req = f.tri === "prix" ? req.order("price", { ascending: true, nullsFirst: false })
    : f.tri === "prix-desc" ? req.order("price", { ascending: false, nullsFirst: false })
    : req.order("created_at", { ascending: false });
  const { data, count } = await req.limit(n);
  const oeuvres = (data ?? []) as unknown as {
    id: string; title: string; category: string | null; price: number | null; image_url: string | null; images: string[] | null; stock: number;
    artiste: { full_name: string | null; city: string | null } | null;
  }[];
  const total = count ?? oeuvres.length;
  const liens: Record<string, string> = { "": adresse(f, { categorie: "", n: "" }) };
  CATEGORIES.forEach((c) => { liens[c.slug] = adresse(f, { categorie: c.slug, n: "" }); });
  const filtre = Boolean(cat || f.q);

  return (
    <>
      <Form action="/oeuvres" className="filtres" scroll={false}>
        <label className="champ recherche">
          <Icone nom="i-loupe" />
          <input type="search" name="q" defaultValue={f.q} placeholder="Rechercher une œuvre…" aria-label="Rechercher une œuvre" enterKeyHint="search" />
        </label>
        {cat ? <input type="hidden" name="categorie" value={cat} /> : null}
        {f.tri ? <input type="hidden" name="tri" value={f.tri} /> : null}
        <button className="btn btn-ligne" type="submit">Rechercher</button>
      </Form>

      <span className="etiquette" style={{ marginTop: 4 }}>Catégorie d&apos;art</span>
      <div style={{ marginBottom: 28 }}><RangeeCategories actuelle={cat || null} liens={liens} /></div>

      <div className="compte">
        <span>
          <b>{total} œuvre{total > 1 ? "s" : ""}</b>{cat ? <> en {libelleCat(cat).toLowerCase()}</> : null}
          {filtre ? <> · <Link href="/oeuvres" scroll={false}>Tout effacer</Link></> : null}
        </span>
        <Form action="/oeuvres" className="tri" scroll={false}>
          {cat ? <input type="hidden" name="categorie" value={cat} /> : null}
          {f.q ? <input type="hidden" name="q" value={f.q} /> : null}
          <label>Trier par :&nbsp;<SelectAuto name="tri" defaut={f.tri} options={TRIS} libelle="Trier par" /></label>
        </Form>
      </div>

      {oeuvres.length === 0 ? (
        <div className="vide-etat">
          <b>{filtre ? "Aucune œuvre ne correspond" : "Aucune œuvre en vente pour l'instant"}</b>
          {filtre ? "Essayez une autre catégorie, ou demandez une création sur mesure à un artiste." : "Les artistes publient leurs premières œuvres : parcourez leurs fiches en attendant."}
          <div><Link className="btn btn-accent" href="/artistes">Voir les artistes</Link></div>
        </div>
      ) : (
        <div className="grille-annonces">
          {oeuvres.map((o) => (
            <Annonce key={o.id} href={`/oeuvres/${o.id}`} image={premiereImage(o)} titre={o.title}
              sous={[o.artiste?.full_name, o.artiste?.city].filter(Boolean).join(", ") || libelleCat(o.category)}
              prix={o.price} etiquette={libelleCat(o.category)} />
          ))}
        </div>
      )}
      {total > oeuvres.length ? <div className="plus"><Link className="btn btn-ligne" href={adresse(f, { n: String(n + PAR_PAGE) })} scroll={false}>Voir plus d&apos;œuvres</Link></div> : null}
    </>
  );
}
