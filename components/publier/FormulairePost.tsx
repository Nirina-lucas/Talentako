"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { CATEGORIES } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { AjouterCategorie } from "@/components/AjouterCategorie";
import { VILLES } from "@/components/compte/villes";
import type { Publication } from "@/components/communaute/donnees";

export type SujetPost = "collaboration" | "materiel" | "question";
const MAX_PHOTOS = 4;

const TEXTES: Record<SujetPost, { titre: string; sous: string; exemple: string; detail: string }> = {
  collaboration: { titre: "Collaboration", sous: "Cherchez un partenaire pour un projet, une expo, une grosse commande.", exemple: "Je cherche un potier pour une commande de 40 vases", detail: "Le projet, le nombre de personnes, les dates…" },
  materiel: { titre: "Matériel", sous: "Vendez ou cherchez du matériel : pinceaux, toiles, four, raphia…", exemple: "Je vends un chevalet en bois, très bon état", detail: "État, quantité, où le récupérer…" },
  question: { titre: "Question", sous: "Une question de prix, de technique, de fournisseur : la communauté répond.", exemple: "Quel prix pour un portrait A3 au crayon ?", detail: "Donnez le contexte pour avoir des réponses utiles." },
};

// Formulaire d'une publication Collaboration, Matériel ou Question (création ou modification)
export function FormulairePost({ sujet, userId, publication, onRetour }: {
  sujet: SujetPost; userId: string; publication?: Publication; onRetour?: () => void;
}) {
  const routeur = useRouter();
  const t = TEXTES[sujet];
  const [cat, setCat] = useState(publication?.category ?? "");
  const [vente, setVente] = useState<"vente" | "recherche">(publication?.sale_kind === "recherche" ? "recherche" : "vente");
  const [gardees, setGardees] = useState<string[]>(publication?.images ?? []);
  const [photos, setPhotos] = useState<File[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const apercus = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => apercus.forEach((u) => URL.revokeObjectURL(u)), [apercus]);

  async function publier(form: FormData) {
    setErreur(null);
    const titre = String(form.get("titre") || "").trim();
    const message = String(form.get("message") || "").trim();
    if (!titre) { setErreur("Donnez un titre à votre publication."); return; }
    if (sujet === "collaboration" && !cat) { setErreur("Choisissez le type d'art."); return; }
    const prixBrut = String(form.get("prix") || "").replace(/\D/g, "");
    setEnvoi(true);
    const sb = supabaseNavigateur();
    try {
      const urls: string[] = [];
      if (sujet === "materiel") {
        for (const f of photos) {
          const chemin = `${userId}/communaute-${crypto.randomUUID()}.${f.name.split(".").pop() || "jpg"}`;
          const { error } = await sb.storage.from("messages").upload(chemin, f, { cacheControl: "31536000", upsert: false });
          if (error) throw error;
          urls.push(sb.storage.from("messages").getPublicUrl(chemin).data.publicUrl);
        }
      }
      const champs = {
        topic: sujet, title: titre, body: message || null,
        category: sujet === "collaboration" ? cat : null,
        city: sujet === "collaboration" ? String(form.get("ville") || "").trim() || null : null,
        price: sujet === "materiel" && prixBrut ? Number(prixBrut) : null,
        sale_kind: sujet === "materiel" ? vente : null,
        images: sujet === "materiel" ? [...gardees, ...urls] : (publication?.images ?? []),
      };
      if (publication) {
        const { error } = await sb.from("posts").update({ ...champs, edited_at: new Date().toISOString() }).eq("id", publication.id);
        if (error) throw error;
        const retirees = (publication.images ?? []).filter((u) => !champs.images.includes(u)).map((u) => u.split("/storage/v1/object/public/messages/")[1]).filter(Boolean);
        if (retirees.length) await sb.storage.from("messages").remove(retirees.map(decodeURIComponent));
        routeur.replace(`/communaute/${publication.id}?toast=${encodeURIComponent("Votre publication est modifiée")}`);
        routeur.refresh();
        return;
      }
      const { data, error } = await sb.from("posts").insert({ user_id: userId, ...champs }).select("id").single();
      if (error) throw error;
      routeur.push(`/communaute/${data.id}?toast=${encodeURIComponent("Votre publication est en ligne")}`);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La publication a échoué. Réessayez.");
      setEnvoi(false);
    }
  }

  return (
    <form className="form" action={publier}>
      <div className="haut">
        {onRetour ? <button type="button" className="retour-p" onClick={onRetour}><Icone nom="i-retour" />Retour</button> : null}
        <h2>{publication ? `Modifier · ${t.titre}` : t.titre}</h2>
        <a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a>
      </div>
      <p className="sous">{publication ? "Corrigez votre publication. La mention « modifiée » s'affichera." : t.sous}</p>

      <label><span className="etiquette">Titre</span><input className="champ" name="titre" required maxLength={140} defaultValue={publication?.title ?? ""} placeholder={t.exemple} /></label>
      <label><span className="etiquette">Description</span><textarea className="champ" name="message" rows={4} defaultValue={publication?.body ?? ""} placeholder={t.detail} /></label>

      {sujet === "collaboration" ? (
        <>
          <div><span className="etiquette">Type d&apos;art</span>
            <div className="puces">
              {CATEGORIES.map((c) => (
                <button type="button" key={c.slug} className={`puce cat${cat === c.slug ? " on" : ""}`} aria-pressed={cat === c.slug} onClick={() => setCat(c.slug)}><Icone nom={c.icon} />{c.label}</button>
              ))}
              <AjouterCategorie classeBouton="puce cat" onAjout={(c) => setCat(c.slug)} />
            </div>
          </div>
          <label><span className="etiquette">Ville (facultatif)</span>
            <input className="champ" name="ville" list="villes-pub" defaultValue={publication?.city ?? ""} placeholder="Antananarivo" />
            <datalist id="villes-pub">{VILLES.map((v) => <option key={v} value={v} />)}</datalist>
          </label>
        </>
      ) : null}

      {sujet === "materiel" ? (
        <>
          <div><span className="etiquette">Vous…</span>
            <div className="puces">
              <button type="button" className={`puce${vente === "vente" ? " on" : ""}`} aria-pressed={vente === "vente"} onClick={() => setVente("vente")}>Vendez</button>
              <button type="button" className={`puce${vente === "recherche" ? " on" : ""}`} aria-pressed={vente === "recherche"} onClick={() => setVente("recherche")}>Cherchez</button>
            </div>
          </div>
          <label><span className="etiquette">{vente === "vente" ? "Prix (facultatif)" : "Budget (facultatif)"}</span>
            <span className="suffixe"><input className="champ" name="prix" inputMode="numeric" defaultValue={publication?.price ?? ""} placeholder="50 000" /><span>Ar</span></span>
          </label>
          <div className="photos-d">
            {gardees.map((u) => (
              <span key={u} style={{ backgroundImage: `url(${u})` }}><button type="button" title="Retirer" onClick={() => setGardees(gardees.filter((x) => x !== u))}><Icone nom="i-croix" /></button></span>
            ))}
            {apercus.map((u, i) => (
              <span key={u} style={{ backgroundImage: `url(${u})` }}><button type="button" title="Retirer" onClick={() => setPhotos(photos.filter((_, j) => j !== i))}><Icone nom="i-croix" /></button></span>
            ))}
            {gardees.length + photos.length < MAX_PHOTOS ? (
              <label className="puce"><Icone nom="i-image" />Ajouter des photos
                <input type="file" accept="image/*" multiple hidden onChange={(e) => { setPhotos([...photos, ...Array.from(e.target.files ?? [])].slice(0, MAX_PHOTOS - gardees.length)); e.target.value = ""; }} />
              </label>
            ) : null}
          </div>
        </>
      ) : null}

      {erreur ? <p className="erreur" role="alert">{erreur}</p> : null}
      <div className="actions">
        <span className="vis-note">Visible par tous les membres</span>
        {onRetour ? <button type="button" className="btn btn-ligne" onClick={onRetour}>Retour</button> : <a className="btn btn-ligne" href="#ferme">Annuler</a>}
        <button className={`btn btn-accent${envoi ? " charge" : ""}`} type="submit" disabled={envoi}>{envoi ? "Enregistrement…" : publication ? "Enregistrer les modifications" : "Publier"}</button>
      </div>
    </form>
  );
}
