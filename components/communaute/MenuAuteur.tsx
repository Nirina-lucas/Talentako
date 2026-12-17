import Link from "next/link";
import { Icone } from "@/components/Icone";

// Menu « ⋯ » de l'auteur : Modifier, Supprimer (avec confirmation dans le menu, sans fenêtre du navigateur)
export function MenuAuteur({ modifier, action, champs, quoi, bloque, ouvert }: {
  modifier: string | null;
  action: (f: FormData) => Promise<void>;
  champs: Record<string, string>;
  quoi: string;            // « cette publication », « cette demande »
  bloque?: string | null;  // raison pour laquelle on ne peut pas supprimer
  ouvert?: boolean;
}) {
  return (
    <details className="menu-auteur" open={ouvert}>
      <summary title="Gérer" aria-label="Gérer"><Icone nom="i-points" /></summary>
      <div className="menu-auteur-liste">
        {modifier ? <Link href={modifier}><Icone nom="i-crayon" />Modifier</Link> : null}
        {bloque ? (
          <span className="note">{bloque}</span>
        ) : (
          <details className="confirmer" open={ouvert}>
            <summary><Icone nom="i-poubelle" />Supprimer</summary>
            <form action={action}>
              {Object.entries(champs).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
              <p>Supprimer {quoi}&nbsp;? Ce n&apos;est pas réversible.</p>
              <button type="submit" className="btn btn-danger">Oui, supprimer</button>
            </form>
          </details>
        )}
      </div>
    </details>
  );
}
