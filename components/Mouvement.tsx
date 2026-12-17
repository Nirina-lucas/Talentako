"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

const MENUS = ".panneau-notifs, .menu-moi";

function fermerMenus(sauf?: Element | null) {
  document.querySelectorAll(MENUS).forEach((m) => { if (m !== sauf) m.classList.remove("ouverte"); });
  document.querySelectorAll("[data-ouvre]").forEach((b) => {
    if (!sauf || b.getAttribute("data-ouvre") !== sauf.id) b.setAttribute("aria-expanded", "false");
  });
}

// Comportements communs à toutes les pages :
// - menus de l'en-tête (cloche, compte) : s'ouvrent et se ferment au clic, se ferment en cliquant à côté, avec Échap ou en changeant de page ;
// - menus « ⋯ » (details) : se ferment en cliquant à côté ;
// - barre fine en haut de l'écran dès le clic sur un lien, jusqu'à l'arrivée de la page ;
// - onde au clic sur les boutons ; Échap ferme aussi les fenêtres (#publier, #discussion…).
export function Mouvement() {
  const chemin = usePathname();
  const recherche = useSearchParams();
  const barre = useRef<HTMLDivElement>(null);

  // Nouvelle page arrivée : on ferme les menus et on termine la barre
  useEffect(() => {
    fermerMenus();
    document.querySelectorAll<HTMLDetailsElement>("details.menu-auteur[open]").forEach((d) => { d.open = false; });
    const b = barre.current;
    if (b?.classList.contains("va")) {
      b.classList.remove("va");
      b.classList.add("fin");
      const t = setTimeout(() => b.classList.remove("fin"), 450);
      return () => clearTimeout(t);
    }
  }, [chemin, recherche]);

  useEffect(() => {
    const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const onde = (e: PointerEvent) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>(".btn");
      if (!b || reduit) return;
      const r = b.getBoundingClientRect();
      const d = Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY)) * 2;
      const o = document.createElement("span");
      o.className = "onde";
      Object.assign(o.style, { width: `${d}px`, height: `${d}px`, left: `${e.clientX - r.left - d / 2}px`, top: `${e.clientY - r.top - d / 2}px` });
      b.appendChild(o);
      setTimeout(() => o.remove(), 800);
    };

    const clic = (e: MouseEvent) => {
      const cible = e.target as HTMLElement;

      // Bouton qui ouvre un menu de l'en-tête : bascule
      const declencheur = cible.closest<HTMLElement>("[data-ouvre]");
      if (declencheur) {
        e.preventDefault();
        const menu = document.getElementById(declencheur.dataset.ouvre!);
        if (!menu) return;
        const ouvrir = !menu.classList.contains("ouverte");
        fermerMenus(menu);
        menu.classList.toggle("ouverte", ouvrir);
        declencheur.setAttribute("aria-expanded", String(ouvrir));
        return;
      }
      // Clic sur le voile d'une fenêtre (hors de la boîte) : on la ferme
      if (cible.classList.contains("modale") && location.hash) { location.hash = "ferme"; return; }
      // Clic à côté (ou sur un lien du menu) : on ferme
      const dansMenu = cible.closest(MENUS);
      if (!dansMenu || cible.closest("a, button")) fermerMenus();
      document.querySelectorAll<HTMLDetailsElement>("details.menu-auteur[open]").forEach((d) => { if (!d.contains(cible)) d.open = false; });

      // Lien vers une autre page de l'app : la barre de chargement démarre tout de suite
      const a = cible.closest<HTMLAnchorElement>("a[href]");
      if (a && barre.current && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !a.target && !a.hasAttribute("download")) {
        const url = new URL(a.href, location.href);
        if (url.origin === location.origin && (url.pathname !== location.pathname || url.search !== location.search)) {
          barre.current.classList.remove("fin");
          void barre.current.offsetWidth;
          barre.current.classList.add("va");
        }
      }
    };

    const echap = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      fermerMenus();
      document.querySelectorAll<HTMLDetailsElement>("details.menu-auteur[open]").forEach((d) => { d.open = false; });
      if (location.hash) location.hash = "ferme";
    };

    document.addEventListener("pointerdown", onde);
    document.addEventListener("click", clic);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("pointerdown", onde);
      document.removeEventListener("click", clic);
      document.removeEventListener("keydown", echap);
    };
  }, []);

  return <div ref={barre} className="barre-nav" aria-hidden="true" />;
}
