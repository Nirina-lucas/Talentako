"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { CATEGORIES } from "@/lib/format";
import { Icone } from "@/components/Icone";

// Tuiles des catégories d'art qui défilent (au doigt, à la molette ou par la flèche) ; la tuile choisie est amenée à l'écran
export function RangeeCategories({ actuelle, liens }: { actuelle: string | null; liens: Record<string, string> }) {
  const piste = useRef<HTMLDivElement>(null);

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

  return (
    <div className="rangee-cat">
      <button type="button" className="suite-cat" onClick={suivante} title="Plus de catégories" aria-label="Plus de catégories">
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
