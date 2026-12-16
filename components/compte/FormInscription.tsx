"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { Icone } from "@/components/Icone";
import { BoutonGoogle } from "./BoutonGoogle";
import { ChampMotDePasse } from "./ChampMotDePasse";
import { Etapes } from "./Etapes";
import { erreurFr } from "./erreurs";
import { suiteSure } from "./suite";

// Étape 1 : créer le compte (Google, ou e-mail + mot de passe)
export function FormInscription() {
  const q = useSearchParams();
  const routeur = useRouter();
  const suite = suiteSure(q.get("suite"));
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState("");
  const [envoye, setEnvoye] = useState(false);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (mdp.length < 8) {
      setErreur("Mot de passe trop court : 8 caractères minimum.");
      return;
    }
    setAttente(true);
    setErreur("");
    const { data, error } = await supabaseNavigateur().auth.signUp({
      email: email.trim(),
      password: mdp,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?suite=${encodeURIComponent(suite)}` },
    });
    setAttente(false);
    if (error) return setErreur(erreurFr(error));
    // Adresse déjà inscrite (Supabase renvoie un utilisateur sans identité pour ne pas le révéler)
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      return setErreur("Un compte existe déjà avec cet e-mail. Connectez-vous.");
    }
    if (!data.session) return setEnvoye(true); // confirmation par e-mail exigée
    routeur.push("/inscription/role");
    routeur.refresh();
  }

  if (envoye) {
    return (
      <>
        <Etapes n={1} />
        <span className="envoye"><Icone nom="i-envoi" /></span>
        <h1>Vérifiez votre <em>boîte mail</em></h1>
        <p className="sous">Nous avons envoyé un lien de confirmation à <b>{email.trim()}</b>. Ouvrez-le sur cet appareil pour continuer l&apos;inscription.</p>
        <p className="aide" style={{ marginTop: 14 }}>Rien reçu après quelques minutes ? Regardez dans les courriers indésirables.</p>
        <button type="button" className="btn btn-ligne" onClick={() => setEnvoye(false)}>Corriger l&apos;adresse</button>
      </>
    );
  }

  return (
    <>
      <Etapes n={1} />
      <h1>Créer un <em>compte</em></h1>
      <p className="sous">Le plus rapide : avec Google. Sinon, votre e-mail et un mot de passe.</p>
      <BoutonGoogle suite={suite} />
      <div className="ou">ou avec votre e-mail</div>
      <form onSubmit={envoyer}>
        <div className="champs">
          <div><label className="etiquette" htmlFor="email">Adresse e-mail</label><input id="email" className="champ" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" /></div>
          <div><label className="etiquette" htmlFor="mdp">Mot de passe</label><ChampMotDePasse id="mdp" nouveau valeur={mdp} changer={setMdp} /><span className="aide">8 caractères minimum</span></div>
        </div>
        {erreur ? <p className="erreur" role="alert">{erreur}{erreur.includes("Connectez-vous") ? <> <Link href="/connexion" style={{ fontWeight: 600, textDecoration: "underline" }}>Se connecter</Link></> : null}</p> : null}
        <button className="btn btn-accent" type="submit" disabled={attente}>{attente ? "Création du compte…" : "Continuer"}</button>
      </form>
      <p className="bas">Déjà inscrit ? <Link href={suite === "/" ? "/connexion" : `/connexion?suite=${encodeURIComponent(suite)}`}>Se connecter</Link></p>
    </>
  );
}
