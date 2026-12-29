import Link from "next/link";
import { ar } from "@/lib/format";

// Une annonce de catalogue (œuvre ou matériel) : photo, titre, vendeur, prix
export function Annonce({ href, image, titre, sous, prix, etiquette, epuise }: {
  href: string; image: string | null; titre: string; sous: string | null; prix: number | null; etiquette?: string | null; epuise?: string | null;
}) {
  return (
    <Link className="annonce" href={href}>
      <div className="ph" style={image ? { backgroundImage: `url("${image}")` } : undefined}>{etiquette ? <span className="tag">{etiquette}</span> : null}</div>
      <h3>{titre}</h3>
      <div className="l"><span>{sous}</span>{epuise ? <span>{epuise}</span> : <b>{prix != null ? ar(prix) : "À discuter"}</b>}</div>
    </Link>
  );
}
