"use client";
import Link from "next/link";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { Icone } from "@/components/Icone";

// « Enregistrer » une publication pour la retrouver plus tard (Communauté → Enregistrées). Privé, mis à jour tout de suite.
export function Enregistrer({ id, enregistre, userId, retour, className = "r", avecTexte = true }: {
  id: string; enregistre: boolean; userId: string | null; retour: string; className?: string; avecTexte?: boolean;
}) {
  const [etat, setEtat] = useState(enregistre);
  const texte = etat ? "Enregistrée" : "Enregistrer";
  if (!userId) {
    return <Link className={`${className} enreg`} href={`/connexion?suite=${encodeURIComponent(retour)}`} title="Connectez-vous pour enregistrer"><Icone nom="i-signet" />{avecTexte ? "Enregistrer" : null}</Link>;
  }
  async function basculer() {
    const avant = etat;
    setEtat(!avant);
    const sb = supabaseNavigateur();
    const { error } = avant
      ? await sb.from("post_saves").delete().eq("post_id", id).eq("user_id", userId!)
      : await sb.from("post_saves").insert({ post_id: id, user_id: userId });
    if (error) setEtat(avant);
  }
  return (
    <button type="button" className={`${className} enreg${etat ? " on" : ""}`} aria-pressed={etat} title={etat ? "Retirer des enregistrées" : "Enregistrer la publication"} onClick={basculer}>
      <Icone nom="i-signet" />{avecTexte ? texte : null}
    </button>
  );
}
