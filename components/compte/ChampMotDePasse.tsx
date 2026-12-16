"use client";
import { useState } from "react";
import { Icone } from "@/components/Icone";

// Mot de passe avec l'œil pour afficher / masquer
export function ChampMotDePasse({ id, nouveau = false, valeur, changer }: { id: string; nouveau?: boolean; valeur: string; changer: (v: string) => void }) {
  const [voir, setVoir] = useState(false);
  return (
    <div className="mdp">
      <input
        id={id}
        className="champ"
        type={voir ? "text" : "password"}
        autoComplete={nouveau ? "new-password" : "current-password"}
        minLength={nouveau ? 8 : undefined}
        required
        value={valeur}
        onChange={(e) => changer(e.target.value)}
        placeholder="••••••••"
      />
      <button type="button" className={voir ? "on" : undefined} onClick={() => setVoir(!voir)} aria-label={voir ? "Masquer le mot de passe" : "Afficher le mot de passe"}>
        <Icone nom="i-oeil" />
      </button>
    </div>
  );
}
