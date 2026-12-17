"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { CATEGORIES } from "@/lib/format";
import { AjouterCategorie } from "@/components/AjouterCategorie";
import { Icone } from "./Icone";

// Fenêtre « Publier une œuvre » : s'ouvre au centre de la page en cours (#publier), sans la quitter
export function PublierOeuvre({ userId }: { userId: string }) {
  const routeur = useRouter();
  const [cat, setCat] = useState("portrait");
  const [photos, setPhotos] = useState<File[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function publier(form: FormData) {
    setErreur(null);
    if (!photos.length) { setErreur("Ajoutez au moins une photo de l'œuvre."); return; }
    setEnvoi(true);
    const sb = supabaseNavigateur();
    try {
      const urls: string[] = [];
      for (const f of photos) {
        const chemin = `${userId}/${crypto.randomUUID()}.${f.name.split(".").pop() || "jpg"}`;
        const { error } = await sb.storage.from("artworks").upload(chemin, f, { cacheControl: "31536000", upsert: false });
        if (error) throw error;
        urls.push(sb.storage.from("artworks").getPublicUrl(chemin).data.publicUrl);
      }
      const prix = Number(String(form.get("prix") || "").replace(/\s/g, "")) || null;
      const { data, error } = await sb.from("artworks").insert({
        user_id: userId, title: String(form.get("titre")), category: cat, description: String(form.get("description") || ""),
        price: prix, image_url: urls[0], images: urls.slice(1), availability: String(form.get("dispo")),
      }).select("id").single();
      if (error) throw error;
      routeur.push(`/oeuvres/${data.id}?toast=${encodeURIComponent("Votre œuvre est publiée")}`);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La publication a échoué. Réessayez.");
      setEnvoi(false);
    }
  }

  return (
    <div className="modale" id="publier">
      <form className="boite" action={publier}>
        <div className="photos">
          <label className="p1 depot" style={{ backgroundImage: photos[0] ? `url(${URL.createObjectURL(photos[0])})` : undefined }}>
            {photos[0] ? null : <span><Icone nom="i-image" />Ajouter des photos</span>}
            <input type="file" accept="image/*" multiple hidden onChange={(e) => setPhotos(Array.from(e.target.files ?? []).slice(0, 5))} />
          </label>
          <div className="rang">{[1, 2, 3].map((i) => <span key={i} style={{ backgroundImage: photos[i] ? `url(${URL.createObjectURL(photos[i])})` : undefined }}>{photos[i] ? null : "+ Photo"}</span>)}</div>
        </div>
        <div className="form">
          <div className="haut"><h2>Publier une œuvre</h2><a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a></div>
          <div><span className="etiquette">Titre</span><input className="champ" name="titre" required placeholder="Portrait de famille, à l'acrylique" /></div>
          <div><span className="etiquette">Catégorie</span>
            <div className="puces">{CATEGORIES.map((c) => (
              <button type="button" key={c.slug} className={`puce cat${cat === c.slug ? " on" : ""}`} onClick={() => setCat(c.slug)}><Icone nom={c.icon} />{c.label}</button>
            ))}<AjouterCategorie classeBouton="puce cat" onAjout={(c) => setCat(c.slug)} /></div>
          </div>
          <div><span className="etiquette">Description</span><textarea className="champ" name="description" rows={3} placeholder="Format, matière, ce qui rend la pièce unique…" /></div>
          <div className="deux">
            <div><span className="etiquette">Prix (Ar)</span><input className="champ" name="prix" inputMode="numeric" placeholder="150 000" /></div>
            <div><span className="etiquette">Disponibilité</span><select className="champ" name="dispo" defaultValue="pret"><option value="pret">Prête à partir</option><option value="sur-commande">Sur commande</option></select></div>
          </div>
          {erreur ? <p className="erreur">{erreur}</p> : null}
          <div className="actions"><a className="btn btn-ligne" href="#ferme">Annuler</a><button className={`btn btn-accent${envoi ? " charge" : ""}`} type="submit" disabled={envoi}>Publier l&apos;œuvre</button></div>
        </div>
      </form>
    </div>
  );
}
