import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { Icone } from "@/components/Icone";
import { SelectAuto } from "@/components/decouvrir/SelectAuto";
import { Annonce } from "@/components/decouvrir/Annonce";
import "../../styles/decouvrir.css";
import "../../styles/catalogue.css";

export const metadata: Metadata = { title: "Matériel" };

type Recherche = Promise<Record<string, string | string[] | undefined>>;
type Filtres = { q: string; etat: string; tri: string; n: string };
const PAR_PAGE = 24;
const TRIS = [
  { valeur: "", label: "Plus récents" },
  { valeur: "prix", label: "Prix croissant" },
  { valeur: "prix-desc", label: "Prix décroissant" },
];
const ETATS = [{ valeur: "", label: "Tout" }, { valeur: "neuf", label: "Neuf" }, { valeur: "occasion", label: "Occasion" }];
const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function adresse(f: Filtres, change: Partial<Filtres>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, ...change })) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `/materiel?${s}` : "/materiel";
}

// Onglet « Matériel » : le matériel mis en vente par les artistes (pinceaux, toiles, outils…)
export default function PageMateriel({ searchParams }: { searchParams: Recherche }) {
  return (
    <main className="cadre p-artistes p-catalogue">
      <section className="page-tete">
        <div>
          <span className="surtitre">Matériel</span>
          <h1 style={{ marginTop: 12 }}>Le matériel{" "}<br /><em>entre artistes</em></h1>
          <p>Pinceaux, toiles, chevalets, outils, fournitures : achetez directement aux artistes, neuf ou d&apos;occasion.</p>
        </div>
        <Suspense><BoutonVendre /></Suspense>
      </section>
      <Suspense fallback={<div className="grille-annonces">{Array.from({ length: 8 }, (_, i) => <div key={i} className="annonce"><div className="ph" /></div>)}</div>}>
        <Liste searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function BoutonVendre() {
  const { profil } = await moi();
  if (profil?.role !== "artiste") return null;
  return <div className="liens-tete"><a className="btn btn-accent" href="#publier-materiel"><Icone nom="i-plus" />Vendre du matériel</a></div>;
}

async function Liste({ searchParams }: { searchParams: Recherche }) {
  const sp = await searchParams;
  const f: Filtres = { q: un(sp.q).trim(), etat: un(sp.etat), tri: un(sp.tri), n: un(sp.n) };
  const etat = f.etat === "neuf" || f.etat === "occasion" ? f.etat : "";
  const n = Math.min(240, Math.max(PAR_PAGE, Number(f.n) || PAR_PAGE));
  const { sb } = await moi();

  let req = sb.from("materials")
    .select("id, title, price, images, stock, condition, city, vendeur:profiles!materials_user_id_fkey(full_name, city)", { count: "exact" })
    .eq("status", "disponible");
  if (etat) req = req.eq("condition", etat);
  if (f.q) req = req.ilike("title", `%${f.q.replace(/[%_,()]/g, " ")}%`);
  req = f.tri === "prix" ? req.order("price", { ascending: true, nullsFirst: false })
    : f.tri === "prix-desc" ? req.order("price", { ascending: false, nullsFirst: false })
    : req.order("created_at", { ascending: false });
  const { data, count } = await req.limit(n);
  const lots = (data ?? []) as unknown as {
    id: string; title: string; price: number | null; images: string[]; stock: number; condition: string; city: string | null;
    vendeur: { full_name: string | null; city: string | null } | null;
  }[];
  const total = count ?? lots.length;
  const filtre = Boolean(etat || f.q);

  return (
    <>
      <Form action="/materiel" className="filtres" scroll={false}>
        <label className="champ recherche">
          <Icone nom="i-loupe" />
          <input type="search" name="q" defaultValue={f.q} placeholder="Rechercher du matériel…" aria-label="Rechercher du matériel" enterKeyHint="search" />
        </label>
        {etat ? <input type="hidden" name="etat" value={etat} /> : null}
        {f.tri ? <input type="hidden" name="tri" value={f.tri} /> : null}
        <button className="btn btn-ligne" type="submit">Rechercher</button>
      </Form>
      <div className="puces" style={{ marginBottom: 24 }}>
        {ETATS.map((e) => <Link key={e.valeur} className={`puce${etat === e.valeur ? " on" : ""}`} href={adresse(f, { etat: e.valeur, n: "" })} scroll={false}>{e.label}</Link>)}
      </div>

      <div className="compte">
        <span>
          <b>{total} annonce{total > 1 ? "s" : ""}</b>
          {filtre ? <> · <Link href="/materiel" scroll={false}>Tout effacer</Link></> : null}
        </span>
        <Form action="/materiel" className="tri" scroll={false}>
          {etat ? <input type="hidden" name="etat" value={etat} /> : null}
          {f.q ? <input type="hidden" name="q" value={f.q} /> : null}
          <label>Trier par :&nbsp;<SelectAuto name="tri" defaut={f.tri} options={TRIS} libelle="Trier par" /></label>
        </Form>
      </div>

      {lots.length === 0 ? (
        <div className="vide-etat">
          <b>{filtre ? "Aucune annonce ne correspond" : "Pas encore de matériel en vente"}</b>
          {filtre ? "Essayez un autre mot, ou retirez le filtre." : "Les artistes peuvent vendre leur matériel ici : pinceaux, toiles, outils, fournitures."}
          <div><Link className="btn btn-ligne" href="/communaute?sujet=question">Poser une question à la communauté</Link></div>
        </div>
      ) : (
        <div className="grille-annonces">
          {lots.map((m) => (
            <Annonce key={m.id} href={`/materiel/${m.id}`} image={m.images[0] ?? null} titre={m.title}
              sous={[m.vendeur?.full_name, m.city ?? m.vendeur?.city].filter(Boolean).join(", ")}
              prix={m.price} etiquette={m.condition === "occasion" ? "Occasion" : "Neuf"} />
          ))}
        </div>
      )}
      {total > lots.length ? <div className="plus"><Link className="btn btn-ligne" href={adresse(f, { n: String(n + PAR_PAGE) })} scroll={false}>Voir plus d&apos;annonces</Link></div> : null}
    </>
  );
}
