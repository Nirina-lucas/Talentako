import Link from "next/link";

// Écran plein cadre des comptes : photo d'artiste à gauche (en haut sur mobile), formulaire à droite.
export function EcranCompte({
  image,
  position = "center",
  legende,
  etape = false,
  children,
}: {
  image: string;
  position?: string;
  legende: string;
  etape?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`ecran compte${etape ? " etape" : ""}`}>
      <div className="photo" style={{ backgroundImage: `url(/images/${image})`, backgroundPosition: position }}>
        <Link className="logo" href="/"><span className="m" /><span><b>Talentako</b><small>Réseau des arts à Madagascar</small></span></Link>
        <p className="legende">{legende}</p>
      </div>
      <div className="form">{children}</div>
    </div>
  );
}
