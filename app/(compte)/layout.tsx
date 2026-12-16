import "../styles/compte.css";

// Écrans plein cadre (connexion, inscription) : sans en-tête ni pied
export default function CompteLayout({ children }: { children: React.ReactNode }) {
  return <main>{children}</main>;
}
