"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const LIENS = [
  { p: "decouvrir", href: "/", label: "Découvrir" },
  { p: "artistes", href: "/artistes", label: "Artistes" },
  { p: "tarifs", href: "/demandes", label: "Demandes de devis" },
  { p: "communaute", href: "/communaute", label: "Communauté" },
];

export function actifDe(chemin: string) {
  if (chemin === "/" || chemin.startsWith("/oeuvres")) return "decouvrir";
  if (chemin.startsWith("/artistes")) return "artistes";
  if (chemin.startsWith("/demandes")) return "tarifs";
  if (chemin.startsWith("/communaute")) return "communaute";
  if (chemin.startsWith("/messages")) return "messages";
  if (chemin.startsWith("/profil")) return "profil";
  return "";
}

// Onglets du haut : la pastille glisse vers l'onglet actif (mêmes règles que la planche 0b · Mouvement)
export function NavLiens() {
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
    <nav ref={nav} className="glisse-nav">
      <span ref={glisse} className="glisse" />
      {LIENS.map((l) => (
        <Link key={l.p} data-p={l.p} href={l.href} className={actif === l.p ? "actif-nav" : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
