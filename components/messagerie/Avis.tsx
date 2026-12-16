"use client";
import { useEffect, useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { Icone } from "@/components/Icone";
import { BoutonEnvoi } from "./Boutons";

const ETOILE = "m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z";
const LIBELLES = ["Très déçu", "Décevant", "Correct", "Très bien", "Excellent"];
const POINTS = ["Très ressemblant", "Dans les délais", "Bonne communication", "Bien emballé", "Prix juste"];
const EVENEMENT = "talentako-avis-note";

// Les 5 étoiles de la carte dans le fil : ouvrent la fenêtre #avis avec la note choisie
export function EtoilesCarte() {
  return (
    <div className="etoiles">
      {[1, 2, 3, 4, 5].map((n) => (
        <a key={n} href="#avis" title={`${n} étoile${n > 1 ? "s" : ""}`} onClick={() => window.dispatchEvent(new CustomEvent(EVENEMENT, { detail: n }))}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ETOILE} /></svg>
        </a>
      ))}
    </div>
  );
}

type Props = {
  action: (f: FormData) => void | Promise<void>;
  conversation: string;
  commande: string;
  moiId: string;
  artiste: string;
  objet: string;
  detail: string;
  image: string | null;
};

// Fenêtre « Votre avis sur … » (partages/modale-avis.html)
export function ModaleAvis({ action, conversation, commande, moiId, artiste, objet, detail, image }: Props) {
  const [note, setNote] = useState(5);
  const [vient, setVient] = useState(0);
  const [points, setPoints] = useState<string[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [envoiPhoto, setEnvoiPhoto] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    const ecoute = (e: Event) => { const n = Number((e as CustomEvent).detail); if (n >= 1 && n <= 5) { setNote(n); setVient(n); } };
    window.addEventListener(EVENEMENT, ecoute);
    return () => window.removeEventListener(EVENEMENT, ecoute);
  }, []);

  async function deposer(f: File | undefined) {
    if (!f) return;
    setErreur(null);
    setEnvoiPhoto(true);
    const sb = supabaseNavigateur();
    const chemin = `${moiId}/avis-${crypto.randomUUID()}.${f.name.split(".").pop() || "jpg"}`;
    const { error } = await sb.storage.from("messages").upload(chemin, f, { cacheControl: "31536000", upsert: false });
    if (error) setErreur("La photo n'a pas pu être envoyée. Réessayez.");
    else setPhoto(sb.storage.from("messages").getPublicUrl(chemin).data.publicUrl);
    setEnvoiPhoto(false);
  }

  const bascule = (p: string) => setPoints((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p]));

  return (
    <div className="modale" id="avis">
      <div className="boite boite-simple">
        <form className="form" action={action}>
          <input type="hidden" name="conversation" value={conversation} />
          <input type="hidden" name="commande" value={commande} />
          <input type="hidden" name="note" value={note} />
          {photo ? <input type="hidden" name="photo" value={photo} /> : null}
          {points.map((p) => <input key={p} type="hidden" name="points" value={p} />)}

          <div className="haut"><h2>Votre avis sur {artiste}</h2><a className="fermer" href="#ferme" title="Fermer"><Icone nom="i-croix" /></a></div>
          <div className="avis-objet">
            <span className="ph" style={image ? { backgroundImage: `url(${image})`, backgroundPosition: "center" } : undefined} />
            <div><b>{objet}</b><small>{detail}</small></div>
          </div>
          <div>
            <span className="etiquette">Votre note</span>
            <div className="etoiles-choix" role="radiogroup" aria-label="Votre note">
              {[1, 2, 3, 4, 5].map((n) => (
                <svg key={`${n}-${n <= vient ? vient : 0}`} viewBox="0 0 24 24" role="radio" aria-checked={note === n} aria-label={`${n} étoile${n > 1 ? "s" : ""}`} tabIndex={0}
                  className={`${n <= note ? "plein" : ""}${n <= vient ? " vient" : ""}`}
                  onClick={() => { setNote(n); setVient(n); }}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setNote(n); setVient(n); } }}>
                  <path d={ETOILE} />
                </svg>
              ))}
              <span>{LIBELLES[note - 1]}</span>
            </div>
          </div>
          <div>
            <span className="etiquette">Ce qui vous a plu</span>
            <div className="puces">
              {POINTS.map((p) => (
                <button key={p} type="button" className={`puce${points.includes(p) ? " on vient" : ""}`} aria-pressed={points.includes(p)} onClick={() => bascule(p)}>{p}</button>
              ))}
            </div>
          </div>
          <label>
            <span className="etiquette">Votre commentaire (facultatif)</span>
            <textarea className="champ" name="commentaire" maxLength={2000} placeholder={`Racontez votre commande avec ${artiste} : le résultat, les échanges, les délais…`} />
          </label>
          <div className="photo-avis">
            <label className="puce">
              <Icone nom="i-image" style={{ width: 16, height: 16 }} />
              {envoiPhoto ? "Envoi de la photo…" : photo ? "Changer la photo" : "Ajouter une photo de l'œuvre reçue"}
              <input type="file" accept="image/*" hidden onChange={(e) => deposer(e.target.files?.[0])} />
            </label>
            {photo ? <span className="apercu-photo" style={{ backgroundImage: `url(${photo})` }} /> : null}
          </div>
          {erreur ? <p className="erreur">{erreur}</p> : null}
          <div className="actions">
            <span className="vis-note">Publié sur sa fiche avec « Achat vérifié »</span>
            <a className="btn btn-ligne" href="#ferme">Annuler</a>
            <BoutonEnvoi>Publier mon avis</BoutonEnvoi>
          </div>
        </form>
      </div>
    </div>
  );
}
