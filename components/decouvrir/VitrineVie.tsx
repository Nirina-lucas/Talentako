"use client";
import { useEffect, useRef } from "react";

// Vie de l'accueil (portage de vitrine.js) : apparitions au défilement en cascade, inclinaison 3D avec reflet au survol,
// survol des boutons en cercle depuis le point d'entrée, barre de progression du défilement.
// Le titre mot à mot et la bande qui défile sont en CSS. « Réduire les animations » coupe tout.
export function VitrineVie() {
  const barre = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const racine = document.querySelector<HTMLElement>(".vitrine");
    if (!racine) return;
    const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tactile = matchMedia("(pointer: coarse)").matches;
    const nettoyage: (() => void)[] = [];

    // ── Apparitions au défilement ──
    if (reduit || !("IntersectionObserver" in window)) {
      racine.querySelectorAll<HTMLElement>("[data-revele], [data-cascade]").forEach((el) => el.classList.add("vu"));
    } else {
      const io = new IntersectionObserver(
        (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("vu"); io.unobserve(e.target); } }),
        { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
      );
      const suivre = () => racine.querySelectorAll<HTMLElement>("[data-revele]:not(.vu):not([data-suivi]), [data-cascade]:not(.vu):not([data-suivi])")
        .forEach((el) => { el.dataset.suivi = "1"; io.observe(el); });
      suivre();
      // Le contenu sous le héro arrive en différé (données de la base) : on suit aussi les blocs ajoutés ensuite
      const mo = new MutationObserver(suivre);
      mo.observe(racine, { childList: true, subtree: true });
      // Sécurité : ce qui est déjà à l'écran apparaît au plus tard après 1,5 s
      const filet = setTimeout(() => racine.querySelectorAll<HTMLElement>("[data-revele]:not(.vu), [data-cascade]:not(.vu)")
        .forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add("vu"); }), 1500);
      nettoyage.push(() => { io.disconnect(); mo.disconnect(); clearTimeout(filet); });
    }
    if (reduit) return () => nettoyage.forEach((f) => f());

    // ── Barre de progression du défilement ──
    let rafBarre = 0;
    const majBarre = () => {
      cancelAnimationFrame(rafBarre);
      rafBarre = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - innerHeight;
        if (barre.current) barre.current.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      });
    };
    majBarre();
    addEventListener("scroll", majBarre, { passive: true });
    addEventListener("resize", majBarre);
    nettoyage.push(() => { removeEventListener("scroll", majBarre); removeEventListener("resize", majBarre); cancelAnimationFrame(rafBarre); });

    // ── Inclinaison 3D qui suit la souris, avec reflet ──
    if (!tactile) racine.querySelectorAll<HTMLElement>("[data-tilt]").forEach((el) => {
      const fort = parseFloat(el.dataset.tilt || "") || 8;
      const bouge = (e: MouseEvent) => {
        const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.classList.add("suit");
        el.style.transform = `perspective(1000px) rotateX(${(0.5 - py) * 2 * fort}deg) rotateY(${(px - 0.5) * 2 * fort}deg) scale(1.02)`;
        el.style.setProperty("--rx", `${px * 100}%`);
        el.style.setProperty("--ry", `${py * 100}%`);
      };
      const sort = () => { el.classList.remove("suit"); el.style.transform = ""; };
      el.addEventListener("mousemove", bouge);
      el.addEventListener("mouseleave", sort);
      nettoyage.push(() => { el.removeEventListener("mousemove", bouge); el.removeEventListener("mouseleave", sort); });
    });

    // ── Survol des boutons : la couleur part du point d'entrée de la souris et s'étend en cercle ──
    const poser = (e: Event) => {
      const m = e as MouseEvent;
      const b = (m.target as HTMLElement).closest<HTMLElement>(".btn");
      if (!b || !racine.contains(b)) return;
      const r = b.getBoundingClientRect();
      b.style.setProperty("--hx", `${m.clientX - r.left}px`);
      b.style.setProperty("--hy", `${m.clientY - r.top}px`);
      b.style.setProperty("--d", `${Math.hypot(r.width, r.height) * 2.2}px`);
    };
    racine.addEventListener("mouseover", poser);
    racine.addEventListener("mouseout", poser);
    nettoyage.push(() => { racine.removeEventListener("mouseover", poser); racine.removeEventListener("mouseout", poser); });

    return () => nettoyage.forEach((f) => f());
  }, []);

  return <div ref={barre} className="progression" aria-hidden="true" />;
}
