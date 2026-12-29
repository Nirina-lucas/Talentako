"use client";
import { useState } from "react";
import { ar } from "@/lib/format";

// Choix de la quantité : met à jour les totaux affichés (éléments [data-total])
export function Quantite({ prix, max }: { prix: number | null; max: number }) {
  const [q, setQ] = useState(1);
  const changer = (v: number) => {
    const n = Math.min(Math.max(1, Math.round(v) || 1), Math.max(1, max));
    setQ(n);
    document.querySelectorAll("[data-total]").forEach((el) => { el.textContent = ar((prix ?? 0) * n); });
    document.querySelectorAll("[data-quantite]").forEach((el) => { el.textContent = n > 1 ? ` × ${n}` : ""; });
  };
  return (
    <div className="quantite">
      <label className="etiquette" htmlFor="quantite">Quantité{max > 1 ? ` (${max} disponibles)` : ""}</label>
      <div className="q-ligne">
        <button type="button" onClick={() => changer(q - 1)} disabled={q <= 1} aria-label="Une de moins">−</button>
        <input id="quantite" name="quantite" type="number" inputMode="numeric" min={1} max={Math.max(1, max)} value={q} onChange={(e) => changer(Number(e.target.value))} />
        <button type="button" onClick={() => changer(q + 1)} disabled={q >= max} aria-label="Une de plus">+</button>
      </div>
    </div>
  );
}
