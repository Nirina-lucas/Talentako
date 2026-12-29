import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { ar, categorie } from "@/lib/format";
import { Avatar } from "@/components/Avatar";
import { Icone } from "@/components/Icone";
import { chargerConversations, type Personne } from "@/components/messagerie/donnees";
import { ListeConversations, lireFiltre } from "@/components/messagerie/ListeConversations";
import { Fil } from "@/components/messagerie/Fil";
import { CarteCommande } from "@/components/messagerie/CarteCommande";
import { ModaleAvis } from "@/components/messagerie/Avis";
import { BoutonEnvoi } from "@/components/messagerie/Boutons";
import { dateCourte, etatCommande, nombre, prenom, type Commande, type Message } from "@/components/messagerie/outils";
import { avancerCommande, choisirArtiste, commanderParMessage, donnerAvis, rangerConversation } from "../actions";
import { FenetreAncre } from "@/components/FenetreAncre";
import "../../../styles/messagerie.css";

export const metadata: Metadata = { title: "Conversation" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ [cle: string]: string | string[] | undefined }> };

export default function PageConversation({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<div className="app messagerie vue-fil attente" />}>
      <Conversation params={params} searchParams={searchParams} />
    </Suspense>
  );
}

type Autre = Personne & { specialties: string[] | null; base_price: number | null; delivery: string | null; whatsapp: string | null; contacts_visible: Record<string, boolean> | null };
type Demande = { id: string; title: string; client_id: string; status: string; desired_price: number | null; deadline: string | null; chosen_artist_id: string | null };
type Oeuvre = { id: string; title: string; price: number | null; image_url: string | null; user_id: string };

async function Conversation({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const filtre = lireFiltre(sp.filtre);
  const { sb, user, profil } = await moi();
  if (!user) redirect("/connexion");

  const { data: conv } = await sb.from("conversations").select("id,quote_id,artwork_id,last_message_at").eq("id", id).maybeSingle();
  if (!conv) notFound();

  // J'ouvre la conversation : tout est lu (avant de charger la liste, pour qu'elle soit juste)
  await sb.from("conversation_members").update({ last_read_at: new Date().toISOString() }).eq("conversation_id", id).eq("user_id", user.id);

  const [{ data: membres }, { data: derniers }, { data: commandeBrute }, { data: demandeBrute }, { data: oeuvreBrute }, { data: compteOffres }, lignes] = await Promise.all([
    sb.from("conversation_members")
      .select("user_id,last_read_at,archived_at,profiles(id,full_name,avatar_url,role,city,available,specialties,base_price,delivery,whatsapp,contacts_visible)")
      .eq("conversation_id", id),
    sb.from("messages").select("*").eq("conversation_id", id).order("created_at", { ascending: false }).limit(200),
    sb.from("orders").select("*").eq("conversation_id", id).neq("status", "annulee").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    conv.quote_id
      ? sb.from("quotes").select("id,title,client_id,status,desired_price,deadline,chosen_artist_id").eq("id", conv.quote_id).maybeSingle()
      : Promise.resolve({ data: null }),
    conv.artwork_id ? sb.from("artworks").select("id,title,price,image_url,user_id").eq("id", conv.artwork_id).maybeSingle() : Promise.resolve({ data: null }),
    conv.quote_id ? sb.from("quote_offer_counts").select("nb_offres").eq("quote_id", conv.quote_id).maybeSingle() : Promise.resolve({ data: null }),
    chargerConversations(sb, user.id),
  ]);

  const messages = ((derniers ?? []) as Message[]).reverse();
  const commande = commandeBrute as Commande | null;
  const demande = demandeBrute as Demande | null;
  const oeuvre = oeuvreBrute as Oeuvre | null;
  const lAutre = (membres ?? []).find((m) => m.user_id !== user.id);
  const archivee = !!(membres ?? []).find((m) => m.user_id === user.id)?.archived_at;
  const autre = (lAutre?.profiles as unknown as Autre | null) ?? null;
  const autreNom = autre?.full_name ?? "Compte supprimé";
  const autreArtiste = autre?.role === "artiste";

  // Mon rôle dans cette conversation (d'après la commande, sinon d'après les profils)
  const role: "client" | "artiste" = commande ? (commande.artist_id === user.id ? "artiste" : "client") : profil?.role === "artiste" && !autreArtiste ? "artiste" : "client";
  const clientId = commande?.client_id ?? demande?.client_id ?? (role === "client" ? user.id : autre?.id ?? null);

  const [statsRes, oeuvresRes, avisRes, commandesClientRes] = await Promise.all([
    autreArtiste && autre ? sb.from("artist_stats").select("note,nb_avis,nb_ventes").eq("artist_id", autre.id).maybeSingle() : Promise.resolve({ data: null }),
    autreArtiste && autre
      ? sb.from("artworks").select("id,title,image_url").eq("user_id", autre.id).eq("status", "disponible").order("created_at", { ascending: false }).limit(3)
      : Promise.resolve({ data: [] as { id: string; title: string; image_url: string | null }[] }),
    commande?.status === "terminee" ? sb.from("reviews").select("id").eq("order_id", commande.id).maybeSingle() : Promise.resolve({ data: null }),
    !autreArtiste && autre ? sb.from("orders").select("id", { count: "exact", head: true }).eq("client_id", autre.id).eq("artist_id", user.id).neq("status", "annulee") : Promise.resolve({ count: 0 }),
  ]);
  const stats = statsRes.data as { note: number | null; nb_avis: number; nb_ventes: number } | null;
  const sesOeuvres = (oeuvresRes.data ?? []) as { id: string; title: string; image_url: string | null }[];
  const aDejaDonneAvis = !!avisRes.data;
  const nbCommandesClient = commandesClientRes.count ?? 0;

  const etat = etatCommande(commande);
  const objet = (commande?.title ?? demande?.title ?? oeuvre?.title ?? "Votre commande") + (commande && commande.quantity > 1 ? ` × ${commande.quantity}` : "");
  const specialite = autre?.specialties?.[0] ? categorie(autre.specialties[0])?.label : null;
  const prixConvenu = commande ? commande.price + (commande.shipping_fee ?? 0) : null;
  const numeroArtiste = autreArtiste && autre?.whatsapp && autre.contacts_visible?.whatsapp !== false ? autre.whatsapp : null;
  const demandeOuverte = !!demande && (demande.status === "ouverte" || demande.status === "nouvelle");
  const commandeActive = commande && ["envoyee", "confirmee", "acompte_paye"].includes(commande.status);

  // Bandeau épinglé « À propos de … »
  const epingle = demande ? (
    <Link className="epingle" href={demande.client_id === user.id ? "/demandes?vue=miennes" : "/communaute?sujet=devis"}>
      <Icone nom="i-devis" />
      <span>À propos de <b>{demande.title}</b>{demande.deadline ? ` · avant le ${dateCourte(demande.deadline)}` : ""}</span>
      <span className="bud">
        {commande?.status === "terminee" ? `Payé ${ar(prixConvenu)}` : commande ? `Prix convenu ${ar(prixConvenu)}` : demande.desired_price ? `Prix souhaité ${ar(demande.desired_price)}` : "Prix à discuter"}
      </span>
    </Link>
  ) : oeuvre ? (
    <Link className="epingle" href={`/oeuvres/${oeuvre.id}`}>
      {oeuvre.image_url ? <span className="mini" style={{ backgroundImage: `url(${oeuvre.image_url})` }} /> : <Icone nom="i-image" />}
      <span>À propos de <b>{oeuvre.title}</b></span>
      <span className="bud">{commande?.status === "terminee" ? `Payé ${ar(prixConvenu)}` : commande ? `Prix convenu ${ar(prixConvenu)}` : `Prix ${ar(oeuvre.price)}`}</span>
    </Link>
  ) : conv.quote_id ? (
    <div className="epingle"><Icone nom="i-devis" /><span>À propos d&apos;une <b>demande de devis</b></span></div>
  ) : null;

  const carte = commande ? (
    <CarteCommande commande={commande} role={role} conversation={id} autreNom={autreNom} objet={objet} aDejaDonneAvis={aDejaDonneAvis} numeroArtiste={numeroArtiste} />
  ) : null;

  const lienFiche = autreArtiste && autre ? `/artistes/${autre.id}` : null;
  // Commande simple par message : le client la passe à l'artiste, qui la confirme comme une autre commande
  const peutCommander = autreArtiste && !!autre;

  return (
    <div className="app messagerie vue-fil">
      {peutCommander ? (
        <FenetreAncre ancre="commande-message">
          <div className="boite boite-simple">
            <form className="form" action={commanderParMessage}>
              <input type="hidden" name="conversation" value={id} />
              <div className="haut"><h2>Commander à {prenom(autreNom)}</h2><a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a></div>
              <p className="sous">Pour une commande convenue ensemble dans la discussion. {prenom(autreNom)} la confirme, puis le suivi (acompte, remise, réception) se fait ici, et la vente compte sur sa fiche.</p>
              <label><span className="etiquette">Ce que vous commandez</span><input className="champ" name="titre" required maxLength={140} placeholder="Portrait A4 au crayon" /></label>
              <div className="deux">
                <label><span className="etiquette">Prix convenu (à l&apos;unité)</span><span className="suffixe"><input className="champ" name="prix" required inputMode="numeric" placeholder="80 000" /><span>Ar</span></span></label>
                <label><span className="etiquette">Quantité</span><input className="champ" name="quantite" type="number" min={1} defaultValue={1} /></label>
              </div>
              <label><span className="etiquette">Précisions (facultatif)</span><textarea className="champ" name="mot" rows={3} maxLength={800} placeholder="Délai, format, remise…" /></label>
              <div className="actions"><a className="btn btn-ligne" href="#ferme">Annuler</a><button className="btn btn-accent" type="submit"><Icone nom="i-envoi" />Envoyer la commande</button></div>
            </form>
          </div>
        </FenetreAncre>
      ) : null}
      <ListeConversations lignes={lignes} actif={id} filtre={filtre} chemin="/messages" />

      <section className="fil">
        <div className="tete">
          <Link className="retour-m" href={filtre === "tous" ? "/messages" : `/messages?filtre=${filtre}`} aria-label="Retour aux messages"><Icone nom="i-retour" /></Link>
          <Avatar nom={autre?.full_name ?? null} url={autre?.avatar_url} taille={46} className="av" />
          <div className="qui-t">
            <b>{autreNom}</b>
            <span>{[autre?.city, autreArtiste ? specialite : "Client"].filter(Boolean).join(" · ") || "Membre de Talentako"}</span>
          </div>
          {etat ? <span className="etat"><Icone nom={etat.icone} />{etat.texte}</span> : autreArtiste && autre?.available ? <span className="dispo">Disponible</span> : null}
          {lienFiche ? (
            <>
              <Link className="btn btn-ligne" href={lienFiche}>Voir la fiche</Link>
              <Link className="rond-m" href={lienFiche} aria-label="Voir la fiche"><Icone nom="i-oeil" /></Link>
            </>
          ) : null}
          <MenuConversation conversation={id} archivee={archivee} peutCommander={peutCommander} />
        </div>
        {epingle}
        <Fil
          conversation={id}
          moiId={user.id}
          autre={{ id: autre?.id ?? null, nom: autre?.full_name ?? null }}
          clientId={clientId}
          messages={messages}
          luParAutre={(lAutre?.last_read_at as string | undefined) ?? null}
          offre={{
            peutChoisir: demandeOuverte && demande?.client_id === user.id,
            demande: demande?.id ?? null,
            nbOffres: (compteOffres as { nb_offres: number } | null)?.nb_offres ?? 0,
            choisiId: demande?.chosen_artist_id ?? null,
          }}
          choisir={choisirArtiste}
          carte={carte}
        />
      </section>

      <aside className="cote">
        <div className="qui-c">
          <Avatar nom={autre?.full_name ?? null} url={autre?.avatar_url} taille={72} className="av" />
          <b>{autreNom}</b>
          <span>
            {autreArtiste
              ? [autre?.city, stats?.nb_avis ? `★ ${String(stats.note ?? "").replace(".", ",")} (${stats.nb_avis} avis)` : "Pas encore d'avis", `${stats?.nb_ventes ?? 0} vente${(stats?.nb_ventes ?? 0) > 1 ? "s" : ""}`].filter(Boolean).join(" · ")
              : [role === "artiste" ? "Client" : null, autre?.city, `${nbCommandesClient} commande${nbCommandesClient > 1 ? "s" : ""}`].filter(Boolean).join(" · ")}
          </span>
        </div>

        {commande ? (
          <div className="chiffres-c">
            <div><small>Prix convenu</small><b>{ar(prixConvenu)}</b></div>
            <div><small>{commande.status === "terminee" ? "Terminée le" : "Commencée le"}</small><b>{dateCourte(commande.received_at ?? commande.created_at)}</b></div>
          </div>
        ) : autreArtiste ? (
          <div className="chiffres-c">
            <div><small>Tarif de base</small><b>{autre?.base_price ? ar(autre.base_price) : "À convenir"}</b></div>
            <div><small>Livraison</small><b>{autre?.delivery || "À convenir"}</b></div>
          </div>
        ) : null}

        {autreArtiste ? (
          <>
            <h3>Ses œuvres</h3>
            {sesOeuvres.length ? (
              <div className="oeuvres-c">
                {sesOeuvres.map((o) => (
                  <Link key={o.id} href={`/oeuvres/${o.id}`} title={o.title} style={o.image_url ? { backgroundImage: `url(${o.image_url})` } : undefined} aria-label={o.title} />
                ))}
              </div>
            ) : (
              <div className="vide-c">{prenom(autreNom)} n&apos;a pas encore présenté son travail. Demandez-lui des exemples en message.</div>
            )}
          </>
        ) : null}

        <div className="paie-c">
          <b>Paiement</b>
          {role === "client" ? (
            <>Vous payez directement l&apos;artiste, au montant convenu.<div className="p"><span>MVola</span><span>Orange Money</span><span>Airtel Money</span></div></>
          ) : commande?.deposit_paid_at ? (
            <>Acompte de {nombre(commande.deposit_amount)} Ar reçu le {dateCourte(commande.deposit_paid_at)}. Reste {nombre(Math.max((prixConvenu ?? 0) - (commande.deposit_amount ?? 0), 0))} Ar à la remise.</>
          ) : (
            <>Le client vous paie directement : 50 % d&apos;acompte pour commencer, le reste à la remise.</>
          )}
        </div>

        <div className="liens-c">
          {lienFiche ? <Link href={lienFiche}><Icone nom="i-oeil" />Voir sa fiche</Link> : null}
          {demandeOuverte && demande?.client_id === user.id ? <Link href="/demandes?vue=miennes"><Icone nom="i-devis" />Gérer ma demande</Link> : null}
          {commandeActive && commande ? (
            <form action={avancerCommande}>
              <input type="hidden" name="conversation" value={id} />
              <input type="hidden" name="commande" value={commande.id} />
              <input type="hidden" name="etape" value="annulee" />
              <BoutonEnvoi className="lien-c" confirmer="Annuler cette commande ? L'autre personne sera prévenue."><Icone nom="i-croix" />Annuler la commande</BoutonEnvoi>
            </form>
          ) : null}
        </div>
      </aside>

      {commande && role === "client" && commande.status === "terminee" && !aDejaDonneAvis ? (
        <ModaleAvis
          action={donnerAvis}
          conversation={id}
          commande={commande.id}
          moiId={user.id}
          artiste={prenom(autreNom)}
          objet={objet}
          detail={`Commande terminée${commande.received_at ? ` le ${dateCourte(commande.received_at)}` : ""} · ${ar(prixConvenu)}`}
          image={oeuvre?.image_url ?? null}
        />
      ) : null}
    </div>
  );
}

// Menu « ⋯ » d'une conversation : Archiver / Désarchiver, Supprimer (pour moi seulement, avec confirmation)
function MenuConversation({ conversation, archivee, peutCommander }: { conversation: string; archivee: boolean; peutCommander: boolean }) {
  return (
    <details className="menu-auteur menu-conv">
      <summary title="Plus d'actions" aria-label="Plus d'actions"><Icone nom="i-points" /></summary>
      <div className="menu-auteur-liste">
        {peutCommander ? <a href="#commande-message"><Icone nom="i-panier" />Passer une commande</a> : null}
        <form action={rangerConversation}>
          <input type="hidden" name="conversation" value={conversation} />
          <input type="hidden" name="action" value={archivee ? "desarchiver" : "archiver"} />
          <button type="submit" className="lien-menu"><Icone nom="i-colis" />{archivee ? "Désarchiver" : "Archiver"}</button>
        </form>
        <details className="confirmer">
          <summary><Icone nom="i-poubelle" />Supprimer</summary>
          <form action={rangerConversation}>
            <input type="hidden" name="conversation" value={conversation} />
            <input type="hidden" name="action" value="supprimer" />
            <p>Supprimer cette conversation&nbsp;? Elle disparaît de votre messagerie ; l&apos;autre personne garde sa copie.</p>
            <button type="submit" className="btn btn-danger">Oui, supprimer</button>
          </form>
        </details>
      </div>
    </details>
  );
}
