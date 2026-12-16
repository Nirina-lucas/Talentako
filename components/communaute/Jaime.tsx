"use client";
import Link from "next/link";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { Icone } from "@/components/Icone";

// Bouton « J'aime » d'une publication ou d'un commentaire, mis à jour tout de suite (optimiste)
export function Jaime({ cible, id, aime, nombre, userId, retour, suffixe = "", className = "r" }: {
  cible: "post" | "reply"; id: string; aime: boolean; nombre: number; userId: string | null; retour: string; suffixe?: string; className?: string;
}) {
  const [etat, setEtat] = useState({ aime, nombre });
  const [pop, setPop] = useState(false);
  const texte = `${etat.nombre}${suffixe}`;

  if (!userId) {
    return <Link className={className} href={`/connexion?suite=${encodeURIComponent(retour)}`} title="Connectez-vous pour aimer"><Icone nom="i-coeur" />{texte}</Link>;
  }

  async function basculer() {
    const avant = etat;
    setEtat({ aime: !avant.aime, nombre: Math.max(0, avant.nombre + (avant.aime ? -1 : 1)) });
    setPop(!avant.aime);
    const sb = supabaseNavigateur();
    const table = cible === "post" ? "post_likes" : "reply_likes";
    const col = cible === "post" ? "post_id" : "reply_id";
    const { error } = avant.aime
      ? await sb.from(table).delete().eq(col, id).eq("user_id", userId!)
      : await sb.from(table).insert({ [col]: id, user_id: userId });
    if (error) setEtat(avant);
  }

  return (
    <button type="button" className={`${className}${etat.aime ? " aime" : ""}${pop ? " pop" : ""}`} aria-pressed={etat.aime}
      title={etat.aime ? "Je n'aime plus" : "J'aime"} onClick={basculer} onAnimationEnd={() => setPop(false)}>
      <Icone nom="i-coeur" />{texte}
    </button>
  );
}
