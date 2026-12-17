"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { Icone } from "@/components/Icone";
import type { Publication } from "./donnees";

const SUJETS = [
  { cle: "collaboration", label: "Collaboration" },
  { cle: "materiel", label: "Matériel" },
  { cle: "tarifs", label: "Tarifs" },
  { cle: "autre", label: "Autre" },
];
const MAX_PHOTOS = 4;

// L'ancre #discussion ouvre la fenêtre. On suit l'ancre en JS (classe « ouverte ») : avec la navigation
// qui garde les pages précédentes cachées, :target seul pourrait viser une fenêtre d'une autre page.
const abonner = (f: () => void) => { window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); };
const lireAncre = () => window.location.hash;

// Fenêtre « Lancer une discussion » (partages/modale-discussion.html).
// Avec « publication », la même fenêtre sert à la modifier (ancre #modifier).
export function FenetreDiscussion({ userId, retour, publication }: { userId: string | null; retour: string; publication?: Publication }) {
  const nomAncre = publication ? "modifier" : "discussion";
  const ancre = useSyncExternalStore(abonner, lireAncre, () => "");
  const ouverte = ancre === `#${nomAncre}`;
  const routeur = useRouter();
  const [sujet, setSujet] = useState(publication && SUJETS.some((s) => s.cle === publication.topic) ? publication.topic : publication ? "autre" : "collaboration");
  const [gardees, setGardees] = useState<string[]>(publication?.images ?? []);
  const [photos, setPhotos] = useState<File[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const apercus = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => apercus.forEach((u) => URL.revokeObjectURL(u)), [apercus]);

  async function publier(form: FormData) {
    if (!userId) return;
    setErreur(null);
    const titre = String(form.get("titre") || "").trim();
    const message = String(form.get("message") || "").trim();
    if (!titre) { setErreur("Donnez un titre à votre discussion."); return; }
    setEnvoi(true);
    const sb = supabaseNavigateur();
    try {
      const urls: string[] = [];
      for (const f of photos) {
        const chemin = `${userId}/communaute-${crypto.randomUUID()}.${f.name.split(".").pop() || "jpg"}`;
        const { error } = await sb.storage.from("messages").upload(chemin, f, { cacheControl: "31536000", upsert: false });
        if (error) throw error;
        urls.push(sb.storage.from("messages").getPublicUrl(chemin).data.publicUrl);
      }
      if (publication) {
        const { error } = await sb.from("posts").update({ topic: sujet, title: titre, body: message || null, images: [...gardees, ...urls], edited_at: new Date().toISOString() }).eq("id", publication.id);
        if (error) throw error;
        // Photos retirées : on les efface du dépôt (dossier de l'auteur)
        const retirees = (publication.images ?? []).filter((u) => !gardees.includes(u)).map((u) => u.split("/storage/v1/object/public/messages/")[1]).filter(Boolean);
        if (retirees.length) await sb.storage.from("messages").remove(retirees.map(decodeURIComponent));
        setPhotos([]);
        setEnvoi(false);
        routeur.replace(`/communaute/${publication.id}?toast=${encodeURIComponent("Votre publication est modifiée")}`);
        routeur.refresh();
        return;
      }
      const { data, error } = await sb.from("posts").insert({ user_id: userId, topic: sujet, title: titre, body: message || null, images: urls }).select("id").single();
      if (error) throw error;
      setPhotos([]);
      setEnvoi(false);
      routeur.push(`/communaute/${data.id}?toast=${encodeURIComponent("Votre discussion est publiée")}`);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La publication a échoué. Réessayez.");
      setEnvoi(false);
    }
  }

  return (
    <div className={`modale${ouverte ? " ouverte" : ""}`} id={nomAncre}>
      {userId ? (
        <form className="boite boite-simple" action={publier}>
          <div className="form">
            <div className="haut"><h2>{publication ? "Modifier la publication" : "Lancer une discussion"}</h2><a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a></div>
            <p className="sous">{publication ? "Corrigez le titre, le message ou les photos. La mention « modifiée » s'affichera." : "Posez une question, cherchez un partenaire, partagez un bon plan."}</p>
            <div><span className="etiquette">Catégorie</span>
              <div className="puces">{SUJETS.map((s) => (
                <button type="button" key={s.cle} className={`puce${sujet === s.cle ? " on" : ""}`} aria-pressed={sujet === s.cle} onClick={() => setSujet(s.cle)}>{s.label}</button>
              ))}</div>
            </div>
            <label><span className="etiquette">Titre</span><input className="champ" name="titre" required maxLength={140} defaultValue={publication?.title ?? ""} placeholder="Je cherche un potier pour une commande de 40 vases" /></label>
            <label><span className="etiquette">Message</span><textarea className="champ" name="message" rows={4} defaultValue={publication?.body ?? ""} placeholder="Donnez les détails : où, quand, combien…" /></label>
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
            {erreur ? <p className="erreur" role="alert">{erreur}</p> : null}
            <div className="actions">
              <span className="vis-note">Visible par tous les membres</span>
              <a className="btn btn-ligne" href="#ferme">Annuler</a>
              <button className={`btn btn-accent${envoi ? " charge" : ""}`} type="submit" disabled={envoi}>{envoi ? "Enregistrement…" : publication ? "Enregistrer les modifications" : "Publier la discussion"}</button>
            </div>
          </div>
        </form>
      ) : (
        <div className="boite boite-simple">
          <div className="form">
            <div className="haut"><h2>Lancer une discussion</h2><a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a></div>
            <p className="sous">Connectez-vous pour poser une question, chercher un partenaire ou partager un bon plan avec la communauté.</p>
            <div className="actions">
              <Link className="btn btn-ligne" href="/inscription">Créer un compte</Link>
              <Link className="btn btn-accent" href={`/connexion?suite=${encodeURIComponent(retour)}`}>Se connecter</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
