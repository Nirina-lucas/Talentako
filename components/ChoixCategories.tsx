"use client";
import { useState } from "react";
import { CATEGORIES } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { AjouterCategorie } from "@/components/AjouterCategorie";

// Cases à cocher des catégories d'art (profil, inscription), avec « Autre catégorie… » à la fin.
// Une catégorie ajoutée ici est cochée d'office.
export function ChoixCategories({ name, choisies, className = "puces", ouvert = false }: { name: string; choisies: string[]; className?: string; ouvert?: boolean }) {
  const [ajoutees, setAjoutees] = useState<string[]>([]);
  const cochees = new Set([...choisies, ...ajoutees]);
  return (
    <div className={className}>
      {CATEGORIES.map((c) => (
        <label key={c.slug} className="puce cat">
          <input type="checkbox" name={name} value={c.slug} defaultChecked={cochees.has(c.slug)} />
          <Icone nom={c.icon} />{c.label}
        </label>
      ))}
      <AjouterCategorie ouvertAuDebut={ouvert} classeBouton="puce cat" onAjout={(c) => setAjoutees((a) => [...a, c.slug])} />
    </div>
  );
}
