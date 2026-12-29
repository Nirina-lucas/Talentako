"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { CATEGORIES } from "@/lib/format";
import { AjouterCategorie } from "@/components/AjouterCategorie";
import { Icone } from "@/components/Icone";

export type OeuvreModifiable = {
  id: string; title: string; category: string | null; description: string | null; price: number | null;
  image_url: string | null; images: string[] | null; availability: string | null; stock?: number;
};
const MAX_PHOTOS = 5;

// « Œuvre » (artistes seulement) : photos, titre, catégorie d'art, tarif. Sert aussi à modifier une œuvre.
// Le formulaire est la boîte de la fenêtre (deux colonnes : photos à gauche, champs à droite).
export function FormulaireOeuvre({ userId, oeuvre, onRetour }: { userId: string; oeuvre?: OeuvreModifiable; onRetour?: () => void }) {
  const routeur = useRouter();
  const [cat, setCat] = useState(oeuvre?.category ?? "portrait");
  const [gardees, setGardees] = useState<string[]>(oeuvre ? [oeuvre.image_url, ...(oeuvre.images ?? [])].filter((u): u is string => !!u) : []);
  const [photos, setPhotos] = useState<File[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const apercus = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => apercus.forEach((u) => URL.revokeObjectURL(u)), [apercus]);
  const toutes = [...gardees.map((u) => ({ u, garde: true })), ...apercus.map((u) => ({ u, garde: false }))];

  async function publier(form: FormData) {
    setErreur(null);
    if (!toutes.length) { setErreur("Ajoutez au moins une photo de l'œuvre."); return; }
    setEnvoi(true);
    const sb = supabaseNavigateur();
    try {
      const urls: string[] = [...gardees];
      for (const f of photos) {
        const chemin = `${userId}/${crypto.randomUUID()}.${f.name.split(".").pop() || "jpg"}`;
        const { error } = await sb.storage.from("artworks").upload(chemin, f, { cacheControl: "31536000", upsert: false });
        if (error) throw error;
        urls.push(sb.storage.from("artworks").getPublicUrl(chemin).data.publicUrl);
      }
      const prix = Number(String(form.get("prix") || "").replace(/\D/g, "")) || null;
      const champs = {
        title: String(form.get("titre")), category: cat, description: String(form.get("description") || ""),
        price: prix, image_url: urls[0], images: urls.slice(1), availability: String(form.get("dispo")),
        stock: Math.max(1, Number(String(form.get("stock") || "1").replace(/\D/g, "")) || 1),
      };
      if (oeuvre) {
        const { error } = await sb.from("artworks").update({ ...champs, status: "disponible" }).eq("id", oeuvre.id);
        if (error) throw error;
        routeur.replace(`/oeuvres/${oeuvre.id}?toast=${encodeURIComponent("Votre œuvre est modifiée")}`);
        routeur.refresh();
        return;
      }
      const { data, error } = await sb.from("artworks").insert({ user_id: userId, ...champs }).select("id").single();
      if (error) throw error;
      routeur.push(`/oeuvres/${data.id}?toast=${encodeURIComponent("Votre œuvre est publiée")}`);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La publication a échoué. Réessayez.");
      setEnvoi(false);
    }
  }

  const retirer = (i: number) => {
    const t = toutes[i];
    if (t.garde) setGardees(gardees.filter((u) => u !== t.u));
    else { const j = apercus.indexOf(t.u); setPhotos(photos.filter((_, k) => k !== j)); }
  };

  return (
    <form className="boite" action={publier}>
      <div className="photos">
        <label className="p1 depot" style={{ backgroundImage: toutes[0] ? `url(${toutes[0].u})` : undefined }}>
          {toutes[0] ? <button type="button" className="retirer-photo" title="Retirer" onClick={(e) => { e.preventDefault(); retirer(0); }}><Icone nom="i-croix" /></button> : <span><Icone nom="i-image" />Ajouter des photos</span>}
          <input type="file" accept="image/*" multiple hidden onChange={(e) => { setPhotos([...photos, ...Array.from(e.target.files ?? [])].slice(0, MAX_PHOTOS - gardees.length)); e.target.value = ""; }} />
        </label>
        <div className="rang">{[1, 2, 3].map((i) => (
          <label key={i} style={{ backgroundImage: toutes[i] ? `url(${toutes[i].u})` : undefined }}>
            {toutes[i] ? <button type="button" className="retirer-photo" title="Retirer" onClick={(e) => { e.preventDefault(); retirer(i); }}><Icone nom="i-croix" /></button> : "+ Photo"}
            {toutes[i] ? null : <input type="file" accept="image/*" multiple hidden onChange={(e) => { setPhotos([...photos, ...Array.from(e.target.files ?? [])].slice(0, MAX_PHOTOS - gardees.length)); e.target.value = ""; }} />}
          </label>
        ))}</div>
      </div>
      <div className="form">
        <div className="haut">
          {onRetour ? <button type="button" className="retour-p" onClick={onRetour}><Icone nom="i-retour" />Retour</button> : null}
          <h2>{oeuvre ? "Modifier l'œuvre" : "Publier une œuvre"}</h2>
          <a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a>
        </div>
        <div><span className="etiquette">Titre</span><input className="champ" name="titre" required defaultValue={oeuvre?.title ?? ""} placeholder="Portrait de famille, à l'acrylique" /></div>
        <div><span className="etiquette">Catégorie d&apos;art</span>
          <div className="puces">{CATEGORIES.map((c) => (
            <button type="button" key={c.slug} className={`puce cat${cat === c.slug ? " on" : ""}`} onClick={() => setCat(c.slug)}><Icone nom={c.icon} />{c.label}</button>
          ))}<AjouterCategorie classeBouton="puce cat" onAjout={(c) => setCat(c.slug)} /></div>
        </div>
        <div><span className="etiquette">Description</span><textarea className="champ" name="description" rows={3} defaultValue={oeuvre?.description ?? ""} placeholder="Format, matière, ce qui rend la pièce unique…" /></div>
        <div className="deux">
          <div><span className="etiquette">Tarif (Ar)</span><input className="champ" name="prix" inputMode="numeric" defaultValue={oeuvre?.price ?? ""} placeholder="150 000" /></div>
          <div><span className="etiquette">Disponibilité</span><select className="champ" name="dispo" defaultValue={oeuvre?.availability ?? "pret"}><option value="pret">Prête à partir</option><option value="sur-commande">Sur commande</option></select></div>
        </div>
        <div><span className="etiquette">Quantité disponible</span><input className="champ" name="stock" type="number" min={1} inputMode="numeric" defaultValue={oeuvre?.stock || 1} /><span className="aide">1 pour une pièce unique ; plus pour des tirages ou des séries.</span></div>
        {erreur ? <p className="erreur">{erreur}</p> : null}
        <div className="actions">
          {onRetour ? <button type="button" className="btn btn-ligne" onClick={onRetour}>Retour</button> : <a className="btn btn-ligne" href="#ferme">Annuler</a>}
          <button className={`btn btn-accent${envoi ? " charge" : ""}`} type="submit" disabled={envoi}>{envoi ? "Enregistrement…" : oeuvre ? "Enregistrer les modifications" : "Publier l'œuvre"}</button>
        </div>
      </div>
    </form>
  );
}
