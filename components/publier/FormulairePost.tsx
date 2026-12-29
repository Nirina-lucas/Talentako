"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { CATEGORIES } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { AjouterCategorie } from "@/components/AjouterCategorie";
import { VILLES } from "@/components/compte/villes";
import type { Publication } from "@/components/communaute/donnees";

export type SujetPost = "collaboration" | "question";

const TEXTES: Record<SujetPost, { titre: string; sous: string; exemple: string; detail: string }> = {
  collaboration: { titre: "Collaboration", sous: "Cherchez un partenaire pour un projet, une expo, une grosse commande.", exemple: "Je cherche un potier pour une commande de 40 vases", detail: "Le projet, le nombre de personnes, les dates…" },
  question: { titre: "Question", sous: "Une question de prix, de technique, de fournisseur : la communauté répond.", exemple: "Quel prix pour un portrait A3 au crayon ?", detail: "Donnez le contexte pour avoir des réponses utiles." },
};

// Formulaire d'une publication Collaboration ou Question (création ou modification)
export function FormulairePost({ sujet, userId, publication, onRetour }: {
  sujet: SujetPost; userId: string; publication?: Publication; onRetour?: () => void;
}) {
  const routeur = useRouter();
  const t = TEXTES[sujet];
  const [cat, setCat] = useState(publication?.category ?? "");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function publier(form: FormData) {
    setErreur(null);
    const titre = String(form.get("titre") || "").trim();
    const message = String(form.get("message") || "").trim();
    if (!titre) { setErreur("Donnez un titre à votre publication."); return; }
    if (sujet === "collaboration" && !cat) { setErreur("Choisissez le type d'art."); return; }
    setEnvoi(true);
    const sb = supabaseNavigateur();
    try {
      const champs = {
        topic: sujet, title: titre, body: message || null,
        category: sujet === "collaboration" ? cat : null,
        city: sujet === "collaboration" ? String(form.get("ville") || "").trim() || null : null,
        price: null,
        sale_kind: null,
        images: publication?.images ?? [],
      };
      if (publication) {
        const { error } = await sb.from("posts").update({ ...champs, edited_at: new Date().toISOString() }).eq("id", publication.id);
        if (error) throw error;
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

      {erreur ? <p className="erreur" role="alert">{erreur}</p> : null}
      <div className="actions">
        <span className="vis-note">Visible par tous les membres</span>
        {onRetour ? <button type="button" className="btn btn-ligne" onClick={onRetour}>Retour</button> : <a className="btn btn-ligne" href="#ferme">Annuler</a>}
        <button className={`btn btn-accent${envoi ? " charge" : ""}`} type="submit" disabled={envoi}>{envoi ? "Enregistrement…" : publication ? "Enregistrer les modifications" : "Publier"}</button>
      </div>
    </form>
  );
}
