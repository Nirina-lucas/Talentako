"use client";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icone } from "./Icone";

// Message de confirmation après une action : ?toast=… dans l'adresse
export function Toast() {
  const texte = useSearchParams().get("toast");
  if (!texte) return null;
  return <Message key={texte} texte={texte} />;
}

function Message({ texte }: { texte: string }) {
  const q = useSearchParams();
  const routeur = useRouter();
  const chemin = usePathname();
  const [part, setPart] = useState(false);
  useEffect(() => {
    const t1 = setTimeout(() => setPart(true), 4200);
    const t2 = setTimeout(() => {
      const reste = new URLSearchParams(q.toString());
      reste.delete("toast");
      routeur.replace(reste.size ? `${chemin}?${reste}` : chemin, { scroll: false });
    }, 4700);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [q, routeur, chemin]);
  return (
    <div className={`toast${part ? " part" : ""}`} role="status">
      <i><Icone nom="i-coche" /></i>
      {texte}
    </div>
  );
}
