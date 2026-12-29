"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { actifDe } from "./NavLiens";
import { Icone } from "./Icone";

// Barre d'onglets flottante du mobile : Œuvre, Matériel, « + » (publier), Communauté, Découvrir.
// Le profil et les messages sont dans l'en-tête (avatar, bulle). La pastille glisse vers l'onglet actif.
export function OngletsMobile() {
  const actif = actifDe(usePathname());
  const nav = useRef<HTMLElement>(null);
  const glisse = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const a = nav.current?.querySelector<HTMLAnchorElement>(`a[data-p="${actif}"]`);
    const g = glisse.current;
    if (!g) return;
    if (!a) { g.style.opacity = "0"; return; }
    g.style.opacity = "1";
    Object.assign(g.style, { top: `${a.offsetTop}px`, height: `${a.offsetHeight}px`, width: `${a.offsetWidth}px`, transform: `translateX(${a.offsetLeft}px)` });
  }, [actif]);
  return (
    <nav ref={nav} className="onglets-mobile avec-glisse" data-actif={actif}>
      <span ref={glisse} className="glisse-m" />
      <Link data-p="decouvrir" href="/" aria-label="Découvrir" className={actif === "decouvrir" ? "actif-m" : ""}><Icone nom="c-toutes" /></Link>
      <Link data-p="oeuvre" href="/oeuvres" aria-label="Œuvre" className={actif === "oeuvre" ? "actif-m" : ""}><Icone nom="i-image" /></Link>
      {/* Gros « + » au centre : ouvre la fenêtre de publication (choix de la catégorie, puis formulaire) */}
      <a className="plus-m" href="#publier" aria-label="Publier"><span><Icone nom="i-plus" /></span></a>
      <Link data-p="materiel" href="/materiel" aria-label="Matériel" className={actif === "materiel" ? "actif-m" : ""}><Icone nom="i-pinceau" /></Link>
      <Link data-p="communaute" href="/communaute" aria-label="Communauté" className={actif === "communaute" ? "actif-m" : ""}><Icone nom="i-bulle" /></Link>
    </nav>
  );
}
