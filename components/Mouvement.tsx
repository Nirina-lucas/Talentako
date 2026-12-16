"use client";
import { useEffect } from "react";

// Onde au clic sur les boutons, Échap ferme les fenêtres (#publier, #notifs, #moi, #discussion)
export function Mouvement() {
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
    const echap = (e: KeyboardEvent) => { if (e.key === "Escape" && location.hash) location.hash = "ferme"; };
    document.addEventListener("pointerdown", onde);
    document.addEventListener("keydown", echap);
    return () => { document.removeEventListener("pointerdown", onde); document.removeEventListener("keydown", echap); };
  }, []);
  return null;
}
