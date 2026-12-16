import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { Avatar } from "@/components/Avatar";
import { EcranCompte } from "@/components/compte/EcranCompte";
import { Etapes } from "@/components/compte/Etapes";
import { FormInscription } from "@/components/compte/FormInscription";

export const metadata: Metadata = { title: "Créer un compte" };

export default function InscriptionPage() {
  return (
    <EcranCompte image="potiere.jpg" position="60% center" legende="Lalao V., potière à Ambalavao, a publié ses premiers vases en 5 minutes." etape>
      <Suspense>
        <Etape1 />
      </Suspense>
    </EcranCompte>
  );
}

// Déjà connecté : on reprend l'inscription là où elle s'est arrêtée (ou on propose de changer de compte)
async function Etape1() {
  const { user, profil } = await moi();
  if (!user) return <FormInscription />;
  if (profil?.onboarded) redirect("/");
  return (
    <>
      <Etapes n={1} />
      <h1>Votre compte est <em>créé</em></h1>
      <p className="sous">Il ne reste que quelques questions pour présenter votre profil.</p>
      <div className="connecte">
        <Avatar nom={profil?.full_name ?? user.email ?? null} url={profil?.avatar_url} taille={48} />
        <span style={{ minWidth: 0 }}><b>{profil?.full_name || "Nouveau membre"}</b><small>{user.email}</small></span>
      </div>
      <Link className="btn btn-accent" href="/inscription/role">Continuer l&apos;inscription</Link>
      <form action="/deconnexion" method="post" className="bas">
        <button type="submit">Utiliser un autre compte</button>
      </form>
    </>
  );
}
