"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { Icone } from "@/components/Icone";
import { VILLES } from "@/components/compte/villes";

export type MaterielModifiable = {
  id: string; title: string; description: string | null; price: number | null; images: string[]; stock: number;
  condition: string; city: string | null; delivery_modes: string[];
};
const MAX_PHOTOS = 5;
const REMISES = [{ cle: "main-propre", label: "En main propre" }, { cle: "envoi", label: "Envoi" }];

// Matériel à vendre (artistes) : photos, titre, description, prix, quantité, état, ville, remise. Sert aussi à le modifier.
export function FormulaireMateriel({ userId, materiel, onRetour, villeParDefaut }: {
  userId: string; materiel?: MaterielModifiable; onRetour?: () => void; villeParDefaut?: string | null;
}) {
  const routeur = useRouter();
  const [etat, setEtat] = useState(materiel?.condition === "occasion" ? "occasion" : "neuf");
  const [remises, setRemises] = useState<string[]>(materiel?.delivery_modes?.length ? materiel.delivery_modes : ["main-propre"]);
  const [gardees, setGardees] = useState<string[]>(materiel?.images ?? []);
  const [photos, setPhotos] = useState<File[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const apercus = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => apercus.forEach((u) => URL.revokeObjectURL(u)), [apercus]);

  async function publier(form: FormData) {
    setErreur(null);
    const titre = String(form.get("titre") || "").trim();
    if (!titre) { setErreur("Donnez un titre à votre annonce."); return; }
    if (!gardees.length && !photos.length) { setErreur("Ajoutez au moins une photo du matériel."); return; }
    if (!remises.length) { setErreur("Choisissez au moins un mode de remise."); return; }
    const prix = String(form.get("prix") || "").replace(/\D/g, "");
    const stock = Math.max(1, Number(String(form.get("stock") || "1").replace(/\D/g, "")) || 1);
    setEnvoi(true);
    const sb = supabaseNavigateur();
    try {
      const urls = [...gardees];
      for (const f of photos) {
        const chemin = `${userId}/materiel-${crypto.randomUUID()}.${f.name.split(".").pop() || "jpg"}`;
        const { error } = await sb.storage.from("artworks").upload(chemin, f, { cacheControl: "31536000", upsert: false });
        if (error) throw error;
        urls.push(sb.storage.from("artworks").getPublicUrl(chemin).data.publicUrl);
      }
      const champs = {
        title: titre, description: String(form.get("description") || "").trim() || null, price: prix ? Number(prix) : null,
        images: urls, stock, condition: etat, city: String(form.get("ville") || "").trim() || null, delivery_modes: remises,
      };
      if (materiel) {
        const { error } = await sb.from("materials").update({ ...champs, status: "disponible", edited_at: new Date().toISOString() }).eq("id", materiel.id);
        if (error) throw error;
        routeur.replace(`/materiel/${materiel.id}?toast=${encodeURIComponent("Votre annonce est modifiée")}`);
        routeur.refresh();
        return;
      }
      const { data, error } = await sb.from("materials").insert({ user_id: userId, ...champs }).select("id").single();
      if (error) throw error;
      routeur.push(`/materiel/${data.id}?toast=${encodeURIComponent("Votre matériel est en vente")}`);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La publication a échoué. Réessayez.");
      setEnvoi(false);
    }
  }

  return (
    <form className="form" action={publier}>
      <div className="haut">
        {onRetour ? <button type="button" className="retour-p" onClick={onRetour}><Icone nom="i-retour" />Retour</button> : null}
        <h2>{materiel ? "Modifier le matériel" : "Vendre du matériel"}</h2>
        <a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a>
      </div>
      <p className="sous">Pinceaux, toiles, four, outils, raphia… L&apos;annonce paraît dans l&apos;onglet Matériel et sur votre fiche.</p>

      <div className="photos-d">
        {gardees.map((u) => <span key={u} style={{ backgroundImage: `url(${u})` }}><button type="button" title="Retirer" onClick={() => setGardees(gardees.filter((x) => x !== u))}><Icone nom="i-croix" /></button></span>)}
        {apercus.map((u, i) => <span key={u} style={{ backgroundImage: `url(${u})` }}><button type="button" title="Retirer" onClick={() => setPhotos(photos.filter((_, j) => j !== i))}><Icone nom="i-croix" /></button></span>)}
        {gardees.length + photos.length < MAX_PHOTOS ? (
          <label className="puce"><Icone nom="i-image" />Ajouter des photos
            <input type="file" accept="image/*" multiple hidden onChange={(e) => { setPhotos([...photos, ...Array.from(e.target.files ?? [])].slice(0, MAX_PHOTOS - gardees.length)); e.target.value = ""; }} />
          </label>
        ) : null}
      </div>
      <label><span className="etiquette">Titre</span><input className="champ" name="titre" required maxLength={140} defaultValue={materiel?.title ?? ""} placeholder="Chevalet en bois, très bon état" /></label>
      <label><span className="etiquette">Description</span><textarea className="champ" name="description" rows={3} defaultValue={materiel?.description ?? ""} placeholder="Dimensions, marque, ce qui est fourni…" /></label>
      <div className="deux">
        <label><span className="etiquette">Prix à l&apos;unité</span><span className="suffixe"><input className="champ" name="prix" inputMode="numeric" defaultValue={materiel?.price ?? ""} placeholder="50 000" /><span>Ar</span></span></label>
        <label><span className="etiquette">Quantité disponible</span><input className="champ" name="stock" type="number" min={1} inputMode="numeric" defaultValue={materiel?.stock || 1} /></label>
      </div>
      <div className="deux">
        <div><span className="etiquette">État</span>
          <div className="puces">
            <button type="button" className={`puce${etat === "neuf" ? " on" : ""}`} aria-pressed={etat === "neuf"} onClick={() => setEtat("neuf")}>Neuf</button>
            <button type="button" className={`puce${etat === "occasion" ? " on" : ""}`} aria-pressed={etat === "occasion"} onClick={() => setEtat("occasion")}>Occasion</button>
          </div>
        </div>
        <div><span className="etiquette">Remise</span>
          <div className="puces">
            {REMISES.map((r) => {
              const on = remises.includes(r.cle);
              return <button key={r.cle} type="button" className={`puce${on ? " on" : ""}`} aria-pressed={on} onClick={() => setRemises(on ? remises.filter((x) => x !== r.cle) : [...remises, r.cle])}>{r.label}</button>;
            })}
          </div>
        </div>
      </div>
      <label><span className="etiquette">Ville</span>
        <input className="champ" name="ville" list="villes-mat" defaultValue={materiel?.city ?? villeParDefaut ?? ""} placeholder="Antananarivo" />
        <datalist id="villes-mat">{VILLES.map((v) => <option key={v} value={v} />)}</datalist>
      </label>

      {erreur ? <p className="erreur" role="alert">{erreur}</p> : null}
      <div className="actions">
        <span className="vis-note">Visible par tous</span>
        {onRetour ? <button type="button" className="btn btn-ligne" onClick={onRetour}>Retour</button> : <a className="btn btn-ligne" href="#ferme">Annuler</a>}
        <button className={`btn btn-accent${envoi ? " charge" : ""}`} type="submit" disabled={envoi}>{envoi ? "Enregistrement…" : materiel ? "Enregistrer les modifications" : "Mettre en vente"}</button>
      </div>
    </form>
  );
}
