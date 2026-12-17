"use client";
import { useMemo } from "react";
import { remplacerCategories, type Categorie } from "@/lib/format";

// Met la liste des catégories du navigateur à jour (avant le rendu des enfants)
export function SyncCategories({ liste, children }: { liste: Categorie[]; children: React.ReactNode }) {
  useMemo(() => remplacerCategories(liste), [liste]);
  return children;
}
