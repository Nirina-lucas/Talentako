"use client";
import { useState } from "react";

// Onglets « Œuvres » / « Matériels » sous les informations d'une fiche (le choix est gardé dans l'adresse : ?onglet=materiels)
export function OngletsFiche({ initial, nbOeuvres, nbMateriels, oeuvres, materiels }: {
  initial: "oeuvres" | "materiels"; nbOeuvres: number; nbMateriels: number; oeuvres: React.ReactNode; materiels: React.ReactNode;
}) {
  const [onglet, setOnglet] = useState(initial);
  const choisir = (o: "oeuvres" | "materiels") => {
    setOnglet(o);
    const u = new URL(location.href);
    if (o === "materiels") u.searchParams.set("onglet", "materiels"); else u.searchParams.delete("onglet");
    history.replaceState(history.state, "", u);
  };
  return (
    <>
      <div className="onglets-fiche" role="tablist">
        <button type="button" role="tab" aria-selected={onglet === "oeuvres"} onClick={() => choisir("oeuvres")}>Œuvres <span>{nbOeuvres}</span></button>
        <button type="button" role="tab" aria-selected={onglet === "materiels"} onClick={() => choisir("materiels")}>Matériels <span>{nbMateriels}</span></button>
      </div>
      <div role="tabpanel">{onglet === "oeuvres" ? oeuvres : materiels}</div>
    </>
  );
}
