"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/format";
import { Icone } from "@/components/Icone";

// Tuiles des catégories d'art qui défilent (au doigt, à la molette ou par la flèche) ; la tuile choisie est amenée à l'écran
export function RangeeCategories({ actuelle, liens }: { actuelle: string | null; liens: Record<string, string> }) {
  const piste = useRef<HTMLDivElement>(null);
  const [bords, setBords] = useState({ debut: true, fin: false });

  // Où en est le défilement : la flèche « ‹ » n'apparaît que si l'on peut revenir en arrière
  useEffect(() => {
    const p = piste.current;
    if (!p) return;
    const maj = () => setBords({ debut: p.scrollLeft <= 4, fin: p.scrollLeft + p.clientWidth >= p.scrollWidth - 4 });
    maj();
    p.addEventListener("scroll", maj, { passive: true });
    addEventListener("resize", maj);
    return () => { p.removeEventListener("scroll", maj); removeEventListener("resize", maj); };
  }, []);

  useEffect(() => {
    const p = piste.current;
    const on = p?.querySelector<HTMLElement>("a.on");
    if (p && on) p.scrollTo({ left: Math.max(0, on.offsetLeft - p.clientWidth / 2 + on.offsetWidth / 2), behavior: "smooth" });
  }, [actuelle]);

  const suivante = () => {
    const p = piste.current;
    if (!p) return;
    const fin = p.scrollLeft + p.clientWidth >= p.scrollWidth - 4;
    p.scrollTo({ left: fin ? 0 : p.scrollLeft + p.clientWidth * 0.8, behavior: "smooth" });
  };

  const precedente = () => {
    const p = piste.current;
    if (p) p.scrollTo({ left: Math.max(0, p.scrollLeft - p.clientWidth * 0.8), behavior: "smooth" });
  };

  return (
    <div className={`rangee-cat${bords.debut ? " au-debut" : ""}${bords.fin ? " a-la-fin" : ""}`}>
      <button type="button" className="suite-cat avant-cat" onClick={precedente} title="Catégories précédentes" aria-label="Catégories précédentes" tabIndex={bords.debut ? -1 : 0} aria-hidden={bords.debut}>
        <Icone nom="i-suite" />
      </button>
      <button type="button" className="suite-cat" onClick={suivante} title={bords.fin ? "Revenir au début" : "Plus de catégories"} aria-label="Plus de catégories">
        <Icone nom="i-suite" />
      </button>
      <div className="defile">
        <div className="tuiles-cat" ref={piste}>
          <Link className={actuelle ? undefined : "on"} href={liens[""]} scroll={false}><Icone nom="c-toutes" />Toutes</Link>
          {CATEGORIES.map((c) => (
            <Link key={c.slug} className={actuelle === c.slug ? "on" : undefined} href={liens[c.slug]} scroll={false}>
              <Icone nom={c.icon} />{c.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
