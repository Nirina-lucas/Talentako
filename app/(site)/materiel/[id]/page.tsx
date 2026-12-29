import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { ar, ilYa } from "@/lib/format";
import { Icone, Etoile } from "@/components/Icone";
import { Avatar } from "@/components/Avatar";
import { Galerie } from "@/components/decouvrir/Galerie";
import { contacter, retirerMateriel } from "@/components/decouvrir/actions";
import { MODES_REMISE, noteFr, prenom, type Stats } from "@/components/decouvrir/outils";
import { MenuAuteur } from "@/components/communaute/MenuAuteur";
import { FenetreAncre } from "@/components/FenetreAncre";
import { FormulaireMateriel, type MaterielModifiable } from "@/components/publier/FormulaireMateriel";
import "../../../styles/decouvrir.css";

export const metadata: Metadata = { title: "Matériel" };

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PageUnMateriel({ params }: { params: Params }) {
  return (
    <main className="cadre p-oeuvre">
      <Link className="retour" href="/materiel"><Icone nom="i-retour" />Matériel</Link>
      <Suspense fallback={<section className="oeuvre" style={{ minHeight: 600 }} />}>
        <Fiche params={params} />
      </Suspense>
    </main>
  );
}

type Materiel = MaterielModifiable & {
  user_id: string; status: string; created_at: string; edited_at: string | null;
  vendeur: { id: string; full_name: string | null; city: string | null; avatar_url: string | null } | null;
};

async function Fiche({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { sb, user, profil } = await moi();
  const { data } = await sb.from("materials")
    .select("id, user_id, title, description, price, images, stock, condition, city, delivery_modes, status, created_at, edited_at, vendeur:profiles!materials_user_id_fkey(id, full_name, city, avatar_url)")
    .eq("id", id).maybeSingle();
  const m = data as unknown as Materiel | null;
  if (!m) notFound();
  const { data: st } = await sb.from("artist_stats").select("artist_id, note, nb_avis, nb_ventes").eq("artist_id", m.user_id).maybeSingle();
  const s = st as Stats | null;
  const v = m.vendeur;
  const pn = prenom(v?.full_name);
  const aMoi = user?.id === m.user_id;
  const vendu = m.status !== "disponible";
  const nbVentes = s?.nb_ventes ?? 0;
  const ville = m.city ?? v?.city;
  const modes = (m.delivery_modes?.length ? m.delivery_modes : ["main-propre"]).map((x) => (x === "main-propre" && ville ? `Main propre à ${ville}` : MODES_REMISE[x]?.label ?? x));
  const caracs: [string, string][] = [
    ["État", m.condition === "occasion" ? "Occasion" : "Neuf"],
    ["Quantité", vendu ? "Épuisé" : `${m.stock} disponible${m.stock > 1 ? "s" : ""}`],
    ["Remise", modes.join(", ou ")],
    ["Mise en ligne", ilYa(m.created_at) + (m.edited_at ? " · modifiée" : "")],
  ];
  const question = (classe: string, contenu: React.ReactNode, libelle?: string) => (
    <form action={contacter} className="en-ligne">
      <input type="hidden" name="artiste" value={m.user_id} />
      <input type="hidden" name="retour" value={`/materiel/${m.id}`} />
      <button className={classe} type="submit" title={libelle} aria-label={libelle}>{contenu}</button>
    </form>
  );

  return (
    <>
      {aMoi && user ? (
        <FenetreAncre ancre="modifier-materiel">
          <div className="boite boite-simple"><FormulaireMateriel userId={user.id} materiel={m} villeParDefaut={profil?.city} /></div>
        </FenetreAncre>
      ) : null}
      <section className="oeuvre">
        <Galerie images={m.images} titre={m.title} />
        <div className="infos">
          <div className="haut-o">
            <span className="cat"><Icone nom="i-pinceau" />Matériel · {m.condition === "occasion" ? "occasion" : "neuf"}</span>
            {aMoi ? <MenuAuteur modifier="#modifier-materiel" action={retirerMateriel} champs={{ materiel: m.id }} quoi="cette annonce" /> : null}
          </div>
          <h1>{m.title}</h1>
          <div className="prix">
            {m.price != null ? <>{m.price.toLocaleString("fr-FR").replace(/[  ]/g, " ")} <small>Ar</small></> : <small>Prix à discuter</small>}
            {vendu ? <span className="dispo non vendue-o">{m.status === "vendu" ? "Vendu" : "Retiré"}</span> : null}
          </div>
          {m.description ? <p className="desc">{m.description}</p> : null}
          <div className="carac">{caracs.map(([t, x]) => <div key={t}><span>{t}</span>{x}</div>)}</div>
          <div className="boutons">
            {aMoi ? (
              <a className="btn btn-accent" href="#modifier-materiel"><Icone nom="i-crayon" />Modifier l&apos;annonce</a>
            ) : vendu ? (
              question("btn btn-accent", <><Icone nom="i-bulle" />Écrire à {pn}</>)
            ) : (
              <>
                <Link className="btn btn-accent" href={`/materiel/${m.id}/commander`}><Icone nom="i-panier" />Commander</Link>
                {question("btn btn-ligne", <><Icone nom="i-bulle" />Poser une question</>)}
              </>
            )}
          </div>
          {v ? (
            <div className="artiste">
              <Avatar nom={v.full_name} url={v.avatar_url} taille={52} />
              <div>
                <b>{v.full_name ?? "Artiste"}</b>
                <small>
                  {s?.note != null ? <span className="note"><Etoile />{noteFr(s.note)} <span>({s.nb_avis} avis)</span></span> : <span>{v.city ?? "Madagascar"}</span>}
                  <span className="ventes">{nbVentes} vente{nbVentes > 1 ? "s" : ""}</span>
                </small>
              </div>
              <Link href={`/artistes/${v.id}?onglet=materiels`}>Voir sa fiche</Link>
            </div>
          ) : null}
        </div>
      </section>

      <div className="action-bas">
        <div className="prix-a"><small>{vendu ? "Matériel" : "Prix"}</small><b>{vendu ? "Épuisé" : ar(m.price)}</b></div>
        {aMoi ? (
          <a className="btn btn-accent" href="#modifier-materiel"><Icone nom="i-crayon" />Modifier</a>
        ) : vendu ? (
          question("btn btn-accent", <><Icone nom="i-bulle" />Écrire à {pn}</>)
        ) : (
          <>
            {question("btn btn-ligne carre", <Icone nom="i-bulle" />, "Poser une question")}
            <Link className="btn btn-accent" href={`/materiel/${m.id}/commander`}><Icone nom="i-panier" />Commander</Link>
          </>
        )}
      </div>
    </>
  );
}
