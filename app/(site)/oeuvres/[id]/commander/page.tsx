import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { ar } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { commander } from "@/components/decouvrir/actions";
import { MODES_REMISE, PAIEMENTS, premiereImage, prenom } from "@/components/decouvrir/outils";
import "../../../../styles/decouvrir.css";

export const metadata: Metadata = { title: "Commander" };

type Params = Promise<{ id: string }>;
type Recherche = Promise<Record<string, string | string[] | undefined>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function Commande({ params, searchParams }: { params: Params; searchParams: Recherche }) {
  return (
    <main className="cadre p-commande">
      <Suspense fallback={<div style={{ minHeight: 700 }} />}>
        <Formulaire params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

type OeuvreCommande = {
  id: string; user_id: string; title: string; price: number | null; image_url: string | null; images: string[] | null;
  delivery_modes: string[] | null; status: string;
  artiste: { full_name: string | null; city: string | null } | null;
};

async function Formulaire({ params, searchParams }: { params: Params; searchParams: Recherche }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const sp = await searchParams;
  const erreur = typeof sp.erreur === "string" ? sp.erreur : null;
  const { sb, user, profil } = await moi();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(`/oeuvres/${id}/commander`)}`);

  const { data } = await sb.from("artworks")
    .select("id, user_id, title, price, image_url, images, delivery_modes, status, artiste:profiles!artworks_user_id_fkey(full_name, city)")
    .eq("id", id).maybeSingle();
  const o = data as unknown as OeuvreCommande | null;
  if (!o) notFound();
  if (o.user_id === user.id) redirect(`/oeuvres/${id}?toast=${encodeURIComponent("C'est votre œuvre : elle ne peut pas être commandée par vous")}`);
  if (o.status !== "disponible") redirect(`/oeuvres/${id}?toast=${encodeURIComponent("Cette œuvre n'est plus disponible")}`);

  const pn = prenom(o.artiste?.full_name);
  const villeArtiste = o.artiste?.city;
  const modes = (o.delivery_modes?.length ? o.delivery_modes : ["main-propre"]).filter((m) => MODES_REMISE[m]);
  const modeDefaut = modes.includes("main-propre") ? "main-propre" : modes[0] ?? "main-propre";
  const img = premiereImage(o);

  return (
    <form action={commander}>
      <input type="hidden" name="oeuvre" value={o.id} />
      <Link className="retour" href={`/oeuvres/${o.id}`}><Icone nom="i-retour" />{o.title}</Link>
      <section className="page-tete"><h1>Commander</h1></section>
      {erreur ? <p className="erreur-bloc" role="alert">{erreur}</p> : null}

      <div className="corps">
        <div>
          <div className="etape">
            <h2><i>1</i>Comment recevoir l&apos;œuvre ?</h2>
            <div className="choix">
              {(modes.length ? modes : ["main-propre"]).map((m) => {
                const r = MODES_REMISE[m] ?? MODES_REMISE["main-propre"];
                const detail = m === "main-propre" && villeArtiste ? `À ${villeArtiste}, avec l'artiste` : r.detail;
                return (
                  <label key={m}>
                    <input type="radio" name="mode" value={m} defaultChecked={m === modeDefaut} />
                    <Icone nom={r.icone} />
                    <span><b>{r.label}</b><small>{detail}</small></span>
                  </label>
                );
              })}
            </div>
            <div className="champs">
              <div>
                <label className="etiquette" htmlFor="ville">Votre ville</label>
                <input id="ville" className="champ" name="ville" defaultValue={profil?.city ?? ""} placeholder="Antananarivo" autoComplete="address-level2" list="villes" />
                <datalist id="villes">
                  {["Antananarivo", "Antsirabe", "Fianarantsoa", "Toamasina", "Mahajanga", "Toliara", "Antsiranana", "Ambositra", "Ambalavao", "Nosy Be", "Morondava", "Fort-Dauphin"].map((v) => <option key={v} value={v} />)}
                </datalist>
              </div>
              <div>
                <label className="etiquette" htmlFor="telephone">Téléphone</label>
                <input id="telephone" className="champ" name="telephone" type="tel" inputMode="tel" placeholder="034 00 000 00" autoComplete="tel" defaultValue={profil?.whatsapp ?? ""} />
              </div>
              <div className="plein">
                <label className="etiquette" htmlFor="mot">Un mot pour l&apos;artiste (facultatif)</label>
                <textarea id="mot" className="champ" name="mot" maxLength={800} placeholder="C'est pour un cadeau, merci de bien l'emballer." />
              </div>
            </div>
          </div>

          <div className="etape">
            <h2><i>2</i>Comment payer ?</h2>
            <div className="choix trois">
              {PAIEMENTS.map((p, i) => (
                <label key={p.valeur}>
                  <input type="radio" name="paiement" value={p.valeur} defaultChecked={i === 0} />
                  <Icone nom="i-mobile" />
                  <span><b>{p.label}</b><small>{p.detail}</small></span>
                </label>
              ))}
            </div>
            <p className="mention">Vous payez {pn} directement, une fois la commande confirmée (et les frais d&apos;envoi s&apos;il y en a). Rien n&apos;est prélevé maintenant.</p>
          </div>
        </div>

        <aside className="recap">
          <span className="ph" style={img ? { backgroundImage: `url("${img}")` } : undefined} />
          <div className="titre-r">
            <h3>{o.title}</h3>
            <span className="par">par {o.artiste?.full_name ?? "l'artiste"}{villeArtiste ? `, ${villeArtiste}` : ""}</span>
          </div>
          <div className="lignes">
            <div><span>Prix de l&apos;œuvre</span>{ar(o.price)}</div>
            <div className="ligne-envoi"><span>Frais d&apos;envoi</span>à confirmer</div>
            <div className="total"><span>Total estimé</span><b>{ar(o.price)}</b></div>
          </div>
          <button className="btn btn-accent envoyer" type="submit">Envoyer la commande à {pn}</button>
          <p className="ap">{pn} confirme sous 24 h{modes.includes("envoi") ? ", avec les frais d'envoi" : ""}. Vous échangez ensuite dans votre messagerie.</p>
        </aside>
      </div>

      {/* Mobile : total et envoi collés en bas, comme l'app */}
      <div className="action-bas">
        <div className="prix-a"><small>Total estimé</small><b>{ar(o.price)}</b></div>
        <button className="btn btn-accent" type="submit">Envoyer la commande</button>
      </div>
    </form>
  );
}
