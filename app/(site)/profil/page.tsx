import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { Icone } from "@/components/Icone";
import { FormProfil } from "@/components/compte/FormProfil";
import { enregistrerProfil } from "./actions";
import "../../styles/compte.css";

export const metadata: Metadata = { title: "Mon profil" };

export default function ProfilPage() {
  return (
    <main className="cadre page-profil">
      <Suspense fallback={<section className="page-tete"><div><h1>Mon <em>profil</em></h1></div></section>}>
        <Contenu />
      </Suspense>
    </main>
  );
}

async function Contenu() {
  const { user, profil } = await moi();
  if (!user || !profil) redirect("/connexion?suite=/profil");
  const artiste = profil.role === "artiste";
  const fiche = `/artistes/${user.id}`;
  return (
    <>
      <section className="page-tete">
        <div>
          <h1>Mon <em>profil</em></h1>
          <p>{artiste ? "Ce que les clients voient sur votre fiche, et comment ils peuvent vous joindre." : "Votre nom, votre photo et comment les artistes peuvent vous joindre."}</p>
        </div>
        {artiste ? <Link className="btn btn-ligne" href={fiche}><Icone nom="i-oeil" />Voir ma fiche publique</Link> : null}
      </section>
      <div className="corps">
        <nav className="menu" aria-label="Mon compte">
          <Link className="on" href="/profil"><Icone nom="i-crayon" />Informations et contacts</Link>
          {artiste ? <Link href={fiche}><Icone nom="i-image" />Mes œuvres</Link> : null}
          <Link href="/demandes?vue=miennes"><Icone nom="i-devis" />{artiste ? "Demandes de devis" : "Mes demandes"}</Link>
          <Link href="/communaute?vue=enregistrees"><Icone nom="i-signet" />Enregistrées</Link>
          <Link href="/messages"><Icone nom="i-bulle" />Messages</Link>
          <form action="/deconnexion" method="post" style={{ display: "contents" }}>
            <button type="submit" className="sortie"><Icone nom="i-sortie" />Se déconnecter</button>
          </form>
        </nav>
        <FormProfil profil={profil} action={enregistrerProfil} annuler={artiste ? fiche : "/"} />
      </div>
    </>
  );
}
