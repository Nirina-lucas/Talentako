"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { ajouterCategorieLocale, type Categorie } from "@/lib/format";
import { Icone } from "@/components/Icone";

// Logos proposés pour une nouvelle catégorie (icônes du jeu commun)
const LOGOS = [
  "c-dessin", "c-portrait", "c-toile", "c-murale", "c-caricature", "c-bd", "c-illustration", "c-calligraphie", "c-graphisme",
  "c-photo", "c-numerique", "c-sculpture", "c-bois", "c-poterie", "c-raphia", "c-broderie", "c-antemoro", "c-bijoux", "c-tatouage",
  "i-pinceau", "i-pot", "i-tresse", "i-mur", "i-visage", "i-image", "i-coeur", "i-etoile", "i-crayon", "i-colis", "i-mobile", "c-autre",
];
const TAILLE_MAX = 1024 * 1024;

// « + Autre catégorie » : un membre ajoute une catégorie qui manque, avec un logo (icône ou image).
// Elle est créée dans la base, donc visible partout (recherche, filtres, profils) pour tout le monde.
// Pas de <form> ici : le composant vit à l'intérieur d'autres formulaires.
export function AjouterCategorie({ onAjout, classeBouton = "puce", ouvertAuDebut = false }: { onAjout: (c: Categorie) => void; classeBouton?: string; ouvertAuDebut?: boolean }) {
  const [ouvert, setOuvert] = useState(ouvertAuDebut);
  const [nom, setNom] = useState("");
  const [logo, setLogo] = useState("c-autre");
  const [image, setImage] = useState<File | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const champ = useRef<HTMLInputElement>(null);
  const apercu = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu); }, [apercu]);
  useEffect(() => { if (ouvert) champ.current?.focus(); }, [ouvert]);

  function fermer() { setOuvert(false); setNom(""); setLogo("c-autre"); setImage(null); setErreur(null); }

  async function ajouter() {
    setErreur(null);
    const n = nom.trim();
    if (n.length < 2) { setErreur("Donnez un nom à la catégorie (2 caractères au moins)."); return; }
    setEnvoi(true);
    const sb = supabaseNavigateur();
    try {
      const { data: u } = await sb.auth.getUser();
      if (!u.user) throw new Error("Connectez-vous pour ajouter une catégorie.");
      let icone = logo;
      if (image) {
        const chemin = `${u.user.id}/categorie-${crypto.randomUUID()}.${image.name.split(".").pop()?.toLowerCase() || "png"}`;
        const { error } = await sb.storage.from("avatars").upload(chemin, image, { cacheControl: "31536000", upsert: false });
        if (error) throw error;
        icone = sb.storage.from("avatars").getPublicUrl(chemin).data.publicUrl;
      }
      const { data, error } = await sb.rpc("ajouter_categorie", { nom: n, icone });
      if (error) throw error;
      const c = data as Categorie;
      ajouterCategorieLocale(c);
      onAjout(c);
      fermer();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "L'ajout a échoué. Réessayez.");
    } finally {
      setEnvoi(false);
    }
  }

  if (!ouvert) {
    return <button type="button" className={`${classeBouton} ajout-cat-btn`} onClick={() => setOuvert(true)}><Icone nom="i-plus" />Autre catégorie…</button>;
  }

  return (
    <div className="ajout-cat" role="group" aria-label="Ajouter une catégorie">
      <div className="ajout-cat-haut">
        <b>Ajouter une catégorie</b>
        <button type="button" className="fermer" title="Annuler" onClick={fermer}><Icone nom="i-croix" /></button>
      </div>
      <input ref={champ} className="champ" value={nom} maxLength={40} placeholder="Ex. : Mosaïque, Maroquinerie, Vitrail…"
        onChange={(e) => setNom(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ajouter(); } if (e.key === "Escape") { e.preventDefault(); fermer(); } }} />
      <span className="etiquette">Logo</span>
      <div className="ajout-cat-logos">
        {LOGOS.map((l) => (
          <button type="button" key={l} className={!image && logo === l ? "on" : ""} aria-pressed={!image && logo === l} title="Choisir ce logo"
            onClick={() => { setLogo(l); setImage(null); }}><Icone nom={l} /></button>
        ))}
        <label className={`importer${image ? " on" : ""}`} title="Importer votre logo (image, 1 Mo max)">
          {apercu ? <span className="apercu" style={{ backgroundImage: `url(${apercu})` }} /> : <Icone nom="i-image" />}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (f.size > TAILLE_MAX) { setErreur("Image trop lourde : 1 Mo au maximum."); return; }
            setErreur(null); setImage(f);
          }} />
        </label>
      </div>
      <p className="aide">La catégorie sera visible par tous : dans la recherche, les profils et les publications.</p>
      {erreur ? <p className="erreur" role="alert">{erreur}</p> : null}
      <div className="ajout-cat-actions">
        <button type="button" className="btn btn-ligne" onClick={fermer}>Annuler</button>
        <button type="button" className={`btn btn-accent${envoi ? " charge" : ""}`} disabled={envoi} onClick={ajouter}>
          {envoi ? "Ajout…" : <>{image ? <span className="apercu-mini" style={{ backgroundImage: `url(${apercu})` }} /> : <Icone nom={logo} />}Ajouter « {nom.trim() || "…"} »</>}
        </button>
      </div>
    </div>
  );
}
