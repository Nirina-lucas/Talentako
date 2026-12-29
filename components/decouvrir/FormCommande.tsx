import Link from "next/link";
import { ar } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { commander } from "@/components/decouvrir/actions";
import { MODES_REMISE, PAIEMENTS, prenom } from "@/components/decouvrir/outils";
import { Quantite } from "./Quantite";

// Formulaire de commande normale (œuvre déjà réalisée ou matériel) : remise, quantité, paiement
export function FormCommande({ objet, id, titre, prix, image, stock, vendeur, villeVendeur, modes: modesBruts, retour, erreur, ville, telephone }: {
  objet: "oeuvre" | "materiel"; id: string; titre: string; prix: number | null; image: string | null; stock: number;
  vendeur: string | null; villeVendeur: string | null; modes: string[] | null; retour: string; erreur: string | null; ville: string; telephone: string;
}) {
  const pn = prenom(vendeur);
  const modes = (modesBruts?.length ? modesBruts : ["main-propre"]).filter((m) => MODES_REMISE[m]);
  const modeDefaut = modes.includes("main-propre") ? "main-propre" : modes[0] ?? "main-propre";
  const chose = objet === "materiel" ? "le matériel" : "l'œuvre";
  return (
    <form action={commander}>
      <input type="hidden" name="objet" value={objet} />
      <input type="hidden" name="cible" value={id} />
      <Link className="retour" href={retour}><Icone nom="i-retour" />{titre}</Link>
      <section className="page-tete"><h1>Commander</h1></section>
      {erreur ? <p className="erreur-bloc" role="alert">{erreur}</p> : null}

      <div className="corps">
        <div>
          <div className="etape">
            <h2><i>1</i>Vos informations</h2>
            <p className="mention">Elles partent dans votre message à {pn} avec la commande.</p>
            <span className="etiquette">Comment recevoir {chose} ?</span>
            <div className="choix">
              {(modes.length ? modes : ["main-propre"]).map((m) => {
                const r = MODES_REMISE[m] ?? MODES_REMISE["main-propre"];
                const detail = m === "main-propre" && villeVendeur ? `À ${villeVendeur}, avec ${pn}` : r.detail;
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
              <Quantite prix={prix} max={Math.max(1, stock)} />
              <div>
                <label className="etiquette" htmlFor="pour_le">Pour quand ? (facultatif)</label>
                <input id="pour_le" className="champ" type="date" name="pour_le" min={new Date().toISOString().slice(0, 10)} />
              </div>
              <div>
                <label className="etiquette" htmlFor="ville">Votre ville</label>
                <input id="ville" className="champ" name="ville" defaultValue={ville} placeholder="Antananarivo" autoComplete="address-level2" list="villes" />
                <datalist id="villes">
                  {["Antananarivo", "Antsirabe", "Fianarantsoa", "Toamasina", "Mahajanga", "Toliara", "Antsiranana", "Ambositra", "Ambalavao", "Nosy Be", "Morondava", "Fort-Dauphin"].map((v) => <option key={v} value={v} />)}
                </datalist>
              </div>
              <div>
                <label className="etiquette" htmlFor="telephone">Téléphone</label>
                <input id="telephone" className="champ" name="telephone" type="tel" inputMode="tel" placeholder="034 00 000 00" autoComplete="tel" defaultValue={telephone} />
              </div>
              <div className="plein">
                <label className="etiquette" htmlFor="mot">Un mot pour {pn} (facultatif)</label>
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
          <span className="ph" style={image ? { backgroundImage: `url("${image}")` } : undefined} />
          <div className="titre-r">
            <h3>{titre}<span data-quantite="" /></h3>
            <span className="par">par {vendeur ?? "l'artiste"}{villeVendeur ? `, ${villeVendeur}` : ""}</span>
          </div>
          <div className="lignes">
            <div><span>Prix à l&apos;unité</span>{ar(prix)}</div>
            <div className="ligne-envoi"><span>Frais d&apos;envoi</span>à confirmer</div>
            <div className="total"><span>Total estimé</span><b data-total="">{ar(prix)}</b></div>
          </div>
          <button className="btn btn-accent envoyer" type="submit">Envoyer la commande à {pn} par message</button>
          <p className="ap">{pn} confirme sous 24 h{modes.includes("envoi") ? ", avec les frais d'envoi" : ""}. Vous échangez ensuite dans votre messagerie.</p>
        </aside>
      </div>

      {/* Mobile : total et envoi collés en bas, comme l'app */}
      <div className="action-bas">
        <div className="prix-a"><small>Total estimé</small><b data-total="">{ar(prix)}</b></div>
        <button className="btn btn-accent" type="submit">Envoyer la commande</button>
      </div>
    </form>
  );
}
