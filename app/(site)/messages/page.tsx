import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { Icone } from "@/components/Icone";
import { chargerConversations } from "@/components/messagerie/donnees";
import { ListeConversations, lireFiltre } from "@/components/messagerie/ListeConversations";
import "../../styles/messagerie.css";

export const metadata: Metadata = { title: "Messages" };

type Props = { searchParams: Promise<{ [cle: string]: string | string[] | undefined }> };

export default function PageMessages({ searchParams }: Props) {
  return (
    <Suspense fallback={<div className="app messagerie vue-liste attente" />}>
      <Messages searchParams={searchParams} />
    </Suspense>
  );
}

async function Messages({ searchParams }: Props) {
  const sp = await searchParams;
  const filtre = lireFiltre(sp.filtre);
  const { sb, user, profil } = await moi();
  if (!user) redirect("/connexion");
  const lignes = await chargerConversations(sb, user.id);
  const artiste = profil?.role === "artiste";

  return (
    <div className="app messagerie vue-liste">
      <ListeConversations lignes={lignes} actif={null} filtre={filtre} chemin="/messages" />
      <section className="fil fil-vide">
        <div className="vide-fil">
          <span className="rond-vide"><Icone nom="i-bulle" /></span>
          <b>{lignes.length ? "Choisissez une conversation" : "Vos échanges arriveront ici"}</b>
          <p>
            {lignes.length
              ? "Retrouvez à gauche vos échanges avec les artistes et les clients. Le suivi des commandes se fait dans chaque conversation : offre, acompte, remise et avis."
              : artiste
                ? "Confirmez une demande de devis ou publiez vos œuvres : les clients vous écriront ici."
                : "Écrivez à un artiste depuis sa fiche, ou publiez une demande de devis : les artistes intéressés vous répondront ici."}
          </p>
          {artiste ? (
            <Link className="btn btn-accent" href="/communaute?sujet=devis"><Icone nom="i-devis" />Voir les demandes</Link>
          ) : (
            <Link className="btn btn-accent" href="/demandes/nouvelle"><Icone nom="i-plus" />Publier une demande</Link>
          )}
        </div>
      </section>
    </div>
  );
}
