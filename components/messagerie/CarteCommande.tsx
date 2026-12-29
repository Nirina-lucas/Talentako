import Link from "next/link";
import { Icone } from "@/components/Icone";
import { avancerCommande } from "@/app/(site)/messages/actions";
import { BoutonEnvoi } from "./Boutons";
import { EtoilesCarte } from "./Avis";
import { dateCourte, nombre, PAIEMENTS, prenom, type Commande } from "./outils";

type Props = {
  commande: Commande;
  role: "client" | "artiste";
  conversation: string;
  autreNom: string | null;
  objet: string;
  aDejaDonneAvis: boolean;
  numeroArtiste: string | null;
};

const MODES: Record<string, string> = { "main-propre": "remise en main propre", livraison: "livraison", envoi: "envoi", retrait: "retrait à l'atelier" };

function Cache({ conversation, commande, etape }: { conversation: string; commande: string; etape: string }) {
  return (
    <>
      <input type="hidden" name="conversation" value={conversation} />
      <input type="hidden" name="commande" value={commande} />
      <input type="hidden" name="etape" value={etape} />
    </>
  );
}

// Lien discret « Annuler la commande » (possible avant la remise)
function Annuler({ conversation, commande, libelle = "Annuler la commande" }: { conversation: string; commande: string; libelle?: string }) {
  return (
    <form action={avancerCommande} className="annuler">
      <Cache conversation={conversation} commande={commande} etape="annulee" />
      <BoutonEnvoi className="plus-tard" confirmer="Annuler cette commande ? L'autre personne sera prévenue.">{libelle}</BoutonEnvoi>
    </form>
  );
}

// La carte d'action du moment, en bas du fil : ce que JE dois faire maintenant (ou ce que l'on attend)
export function CarteCommande({ commande: c, role, conversation, autreNom, objet, aDejaDonneAvis, numeroArtiste }: Props) {
  // Le mot qui désigne l'objet de la commande : « œuvre » ou « matériel »
  const mat = c.kind === "materiel";
  const lA = mat ? "le matériel" : "l'œuvre", votreA = mat ? "votre matériel" : "votre œuvre";
  const autre = prenom(autreNom);
  const total = c.price + (c.shipping_fee ?? 0);
  const acompte = c.deposit_amount ?? Math.round(c.price / 2);
  const reste = c.deposit_paid_at ? Math.max(total - acompte, 0) : total;
  const id = c.id;

  // ── Artiste : une commande d'œuvre arrive ──
  if (role === "artiste" && c.status === "envoyee") {
    return (
      <div className="carte-chat">
        <div className="h"><Icone nom="i-colis" />Nouvelle commande</div>
        <b className="t">{objet}</b>
        <p>
          {autre} souhaite l&apos;acheter{c.delivery_mode ? `, ${MODES[c.delivery_mode] ?? c.delivery_mode}` : ""}{c.city ? ` à ${c.city}` : ""}.
          {c.payment_method ? ` Paiement par ${PAIEMENTS[c.payment_method] ?? c.payment_method}.` : ""}
        </p>
        {c.note ? <p className="mot">« {c.note} »</p> : null}
        <div className="prix">{nombre(c.price)} <small>Ar</small></div>
        <form action={avancerCommande} className="confirmer">
          <Cache conversation={conversation} commande={id} etape="confirmee" />
          <label className="frais">
            <span className="etiquette">Frais d&apos;envoi (facultatif)</span>
            <span className="champ-ar"><input className="champ" name="montant" inputMode="numeric" pattern="[0-9 ]*" placeholder="0" /><i>Ar</i></span>
          </label>
          <div className="btns"><BoutonEnvoi><Icone nom="i-coche" />Confirmer la commande</BoutonEnvoi></div>
        </form>
        <Annuler conversation={conversation} commande={id} libelle="Refuser la commande" />
      </div>
    );
  }

  // ── Client : en attente de la confirmation de l'artiste ──
  if (role === "client" && c.status === "envoyee") {
    return (
      <div className="carte-chat">
        <div className="h"><Icone nom="i-envoi" />Commande envoyée</div>
        <p>{autre} va confirmer la disponibilité de {mat ? "l'article" : "l'œuvre"} et les éventuels frais d&apos;envoi. Vous serez prévenu ici.</p>
        <div className="prix">{nombre(c.price)} <small>Ar</small></div>
        <Annuler conversation={conversation} commande={id} />
      </div>
    );
  }

  // ── Client : payer l'acompte ──
  if (role === "client" && c.status === "confirmee") {
    return (
      <div className="carte-chat">
        <div className="h"><Icone nom="i-mobile" />Prochaine étape : l&apos;acompte</div>
        <p>{autre} demande 50 % pour commencer. Le reste à la remise de {mat ? "l'article" : "l'œuvre"}. Vous payez directement l&apos;artiste.</p>
        <div className="prix">{nombre(acompte)} <small>Ar</small></div>
        <div className="num">
          <span><b>{numeroArtiste ? "Numéro de l'artiste" : "Moyens de paiement"}</b>{numeroArtiste ?? "MVola, Orange Money, Airtel Money"}</span>
          <span><b>Total convenu</b>{nombre(total)} Ar{c.shipping_fee ? " avec l'envoi" : ""}</span>
        </div>
        <form action={avancerCommande}>
          <Cache conversation={conversation} commande={id} etape="acompte_paye" />
          <input type="hidden" name="montant" value={acompte} />
          <div className="btns"><BoutonEnvoi>J&apos;ai payé l&apos;acompte</BoutonEnvoi><a className="btn btn-ligne" href="#saisie">Poser une question</a></div>
        </form>
        <Annuler conversation={conversation} commande={id} />
      </div>
    );
  }

  // ── Client : l'artiste prépare l'œuvre ──
  if (role === "client" && c.status === "acompte_paye") {
    return (
      <div className="carte-chat">
        <div className="h"><Icone nom="i-pinceau" />{autre} prépare {votreA}</div>
        <p>Acompte de {nombre(acompte)} Ar signalé{c.deposit_paid_at ? ` le ${dateCourte(c.deposit_paid_at)}` : ""}. Vous serez prévenu dès la remise. Il restera {nombre(reste)} Ar à payer.</p>
        <Annuler conversation={conversation} commande={id} />
      </div>
    );
  }

  // ── Artiste : remettre l'œuvre ──
  if (role === "artiste" && (c.status === "confirmee" || c.status === "acompte_paye")) {
    return (
      <div className="carte-chat">
        <b className="t">Vous avez remis {objet.length > 60 ? lA : `« ${objet} »`} à {autre} ?</b>
        <p>
          {c.status === "acompte_paye"
            ? `Acompte de ${nombre(acompte)} Ar reçu${c.deposit_paid_at ? ` le ${dateCourte(c.deposit_paid_at)}` : ""}. Il vous reste ${nombre(reste)} Ar à recevoir à la remise.`
            : `${autre} n'a pas encore signalé l'acompte (${nombre(Math.round(c.price / 2))} Ar).`}{" "}
          {autre} recevra une demande de confirmation.
        </p>
        <form action={avancerCommande}>
          <Cache conversation={conversation} commande={id} etape="remise" />
          <div className="btns"><BoutonEnvoi><Icone nom="i-colis" />Marquer {lA} comme remis{mat ? "" : "e"}</BoutonEnvoi></div>
        </form>
        <Annuler conversation={conversation} commande={id} />
      </div>
    );
  }

  // ── Client : confirmer la réception ──
  if (role === "client" && c.status === "remise") {
    return (
      <div className="carte-chat">
        <b className="t">Avez-vous bien reçu {votreA} ?</b>
        <p>Confirmez pour terminer la commande.{reste ? ` Il reste ${nombre(reste)} Ar à payer à ${autre}.` : ""}</p>
        <form action={avancerCommande}>
          <Cache conversation={conversation} commande={id} etape="terminee" />
          <div className="btns"><BoutonEnvoi>Oui, je l&apos;ai reçue</BoutonEnvoi><a className="btn btn-ligne" href="#saisie">Pas encore</a></div>
        </form>
      </div>
    );
  }

  // ── Artiste : en attente de la confirmation de réception ──
  if (role === "artiste" && c.status === "remise") {
    return (
      <div className="carte-chat">
        <div className="h"><Icone nom="i-colis" />{mat ? "Matériel remis" : "Œuvre remise"}</div>
        <p>{autre} doit confirmer la réception. La commande sera alors terminée et comptera dans vos ventes.</p>
      </div>
    );
  }

  // ── Client : donner son avis ──
  if (role === "client" && c.status === "terminee" && !aDejaDonneAvis) {
    return (
      <div className="carte-chat centre">
        <b className="t">Comment s&apos;est passée votre commande ?</b>
        <p>Votre avis aide les autres clients, et {autre} à se faire connaître.</p>
        <EtoilesCarte />
        <Link className="plus-tard" href="/messages">Plus tard</Link>
      </div>
    );
  }

  return null;
}
