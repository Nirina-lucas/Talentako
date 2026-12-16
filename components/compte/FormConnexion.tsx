"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { BoutonGoogle } from "./BoutonGoogle";
import { ChampMotDePasse } from "./ChampMotDePasse";
import { erreurFr } from "./erreurs";
import { avecToast, suiteSure } from "./suite";

// Connexion : Google, ou e-mail + mot de passe
export function FormConnexion() {
  const q = useSearchParams();
  const routeur = useRouter();
  const suite = suiteSure(q.get("suite"));
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState(q.get("erreur") === "lien" ? "Ce lien a expiré ou a déjà servi. Connectez-vous à nouveau." : "");

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setAttente(true);
    setErreur("");
    const sb = supabaseNavigateur();
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password: mdp });
    if (error || !data.user) {
      setErreur(erreurFr(error));
      setAttente(false);
      return;
    }
    const { data: p } = await sb.from("profiles").select("onboarded").eq("id", data.user.id).maybeSingle();
    routeur.push(p && !p.onboarded ? "/inscription/role" : avecToast(suite, "Vous êtes connecté"));
    routeur.refresh(); // l'en-tête serveur relit la session dans les cookies
  }

  const inscription = suite === "/" ? "/inscription" : `/inscription?suite=${encodeURIComponent(suite)}`;
  return (
    <>
      <h1 className="grand">Bon <em>retour</em></h1>
      <p className="sous">Connectez-vous pour voir les prix des demandes, écrire aux artistes et publier vos œuvres.</p>
      <BoutonGoogle suite={suite} />
      <div className="ou">ou avec votre e-mail</div>
      <form onSubmit={envoyer}>
        <div className="champs">
          <div><label className="etiquette" htmlFor="email">Adresse e-mail</label><input id="email" className="champ" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" /></div>
          <div><label className="etiquette" htmlFor="mdp">Mot de passe</label><ChampMotDePasse id="mdp" valeur={mdp} changer={setMdp} /></div>
        </div>
        {erreur ? <p className="erreur" role="alert">{erreur}</p> : null}
        <button className="btn btn-accent" type="submit" disabled={attente}>{attente ? "Connexion…" : "Se connecter"}</button>
      </form>
      <div className="ou" style={{ marginTop: 26 }}>Pas encore de compte ?</div>
      <p className="inscr"><Link href={inscription}>Créer un compte</Link>, c&apos;est gratuit pour les artistes et les clients.</p>
    </>
  );
}
