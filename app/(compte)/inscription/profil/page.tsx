import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { Icone } from "@/components/Icone";
import { EcranCompte } from "@/components/compte/EcranCompte";
import { Etapes } from "@/components/compte/Etapes";
import { VILLES } from "@/components/compte/villes";
import { enregistrerIdentite } from "../actions";

type Recherche = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = { title: "Votre profil" };

export default function ProfilInscriptionPage({ searchParams }: { searchParams: Recherche }) {
  return (
    <EcranCompte image="peintre-chevalet.jpg" position="60% center" legende="Fanja Rakoto peint des fresques pour les écoles et les restaurants de Tana." etape>
      <Etapes n={3} retour="/inscription/role" />
      <h1>Comment vous <em>appeler</em> ?</h1>
      <Suspense>
        <Formulaire searchParams={searchParams} />
      </Suspense>
    </EcranCompte>
  );
}

async function Formulaire({ searchParams }: { searchParams: Recherche }) {
  const { user, profil } = await moi();
  if (!user) redirect("/inscription");
  const { erreur } = await searchParams;
  const meta = user.user_metadata as { full_name?: string; name?: string };
  const google = meta.full_name || meta.name;
  const prefixe = user.email?.split("@")[0];
  const nom = profil?.full_name && profil.full_name !== prefixe ? profil.full_name : google ?? "";
  const artiste = profil?.role === "artiste";
  return (
    <>
      <p className="sous">
        {google ? "Repris de votre compte Google, vous pouvez le modifier. " : ""}
        {artiste ? "C'est ce que les clients verront." : "C'est ce que les artistes verront."}
      </p>
      <form action={enregistrerIdentite}>
        <div className="champs">
          <div><label className="etiquette" htmlFor="full_name">Prénom et nom</label><input id="full_name" name="full_name" className="champ" required minLength={2} maxLength={80} autoComplete="name" defaultValue={nom} placeholder="Ex. Fanja Rakoto" /></div>
          <div>
            <label className="etiquette" htmlFor="city">Ville</label>
            <input id="city" name="city" className="champ" list="villes" maxLength={60} autoComplete="address-level2" defaultValue={profil?.city ?? ""} placeholder="Ex. Antananarivo" />
            <datalist id="villes">{VILLES.map((v) => <option key={v} value={v} />)}</datalist>
            <span className="aide">{artiste ? "Pour que les clients proches vous trouvent." : "Pour trouver des artistes près de chez vous."}</span>
          </div>
        </div>
        {erreur ? <p className="erreur" role="alert">{erreur === "nom" ? "Indiquez votre prénom et votre nom." : "L'enregistrement a échoué. Réessayez."}</p> : null}
        <button className="btn btn-accent" type="submit">{artiste ? "Continuer" : <>Terminer<Icone nom="i-coche" /></>}</button>
      </form>
    </>
  );
}
