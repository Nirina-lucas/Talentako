import { initiales } from "@/lib/format";

export function Avatar({ nom, url, taille = 48, className = "avatar" }: { nom: string | null; url?: string | null; taille?: number; className?: string }) {
  return (
    <span
      className={className}
      style={{ width: taille, height: taille, fontSize: Math.round(taille * 0.36), backgroundImage: url ? `url(${url})` : undefined, backgroundSize: "cover", backgroundPosition: "center" }}
      aria-label={nom ?? undefined}
    >
      {url ? null : initiales(nom)}
    </span>
  );
}
