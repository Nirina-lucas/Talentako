// Affiché tout de suite au clic, le temps que la page arrive du serveur
export default function Chargement() {
  return (
    <main className="cadre attente-page" aria-busy="true" aria-label="Chargement">
      <span className="t1" /><span className="t2" />
      <div className="rang"><span /><span /><span /></div>
      <span className="bloc" />
    </main>
  );
}
