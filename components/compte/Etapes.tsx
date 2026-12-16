import Link from "next/link";
import { Icone } from "@/components/Icone";

// Barre « Étape n sur 4 » avec retour à l'étape précédente
export function Etapes({ n, total = 4, retour }: { n: number; total?: number; retour?: string }) {
  const p = Math.round((n / total) * 100);
  const avant = Math.round(((n - 1) / total) * 100);
  return (
    <div className="etapes">
      {retour ? <Link href={retour}><Icone nom="i-retour" />Retour</Link> : null}
      <div className="barre"><i style={{ "--p": `${p}%`, "--avant": `${avant}%` } as React.CSSProperties} /></div>
      <span>Étape {n} sur {total}</span>
    </div>
  );
}
