"use client";
import { useSyncExternalStore } from "react";

const abonner = (f: () => void) => { window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); };
const lireAncre = () => window.location.hash;

// Fenêtre centrée qui s'ouvre quand l'adresse se termine par #<ancre> (fermée par #ferme, Échap ou un clic sur le voile)
export function FenetreAncre({ ancre, children }: { ancre: string; children: React.ReactNode }) {
  const ouverte = useSyncExternalStore(abonner, lireAncre, () => "") === `#${ancre}`;
  return <div className={`modale${ouverte ? " ouverte" : ""}`} id={ancre}>{children}</div>;
}
