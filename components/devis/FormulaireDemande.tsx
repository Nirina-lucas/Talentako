"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { CATEGORIES, ar, categorie } from "@/lib/format";
import { Icone } from "@/components/Icone";
import { nomCourt, type Demande } from "./outils";
import { AjouterCategorie } from "@/components/AjouterCategorie";

const VILLES = ["Antananarivo", "Antsirabe", "Toamasina", "Mahajanga", "Fianarantsoa", "Toliara", "Antsiranana", "Ambalavao", "Morondava", "Nosy Be", "Sainte-Marie", "Fort-Dauphin"];
const REMISES = [
  { cle: "main-propre", label: "En main propre" },
  { cle: "envoi", label: "Envoi" },
  { cle: "numerique", label: "Fichier numérique" },
];
const MAX_IMAGES = 4;

type Artiste = { id: string; nom: string; specialite: string | null };

// Formulaire « Publier une demande » (3c) avec l'aperçu « Ce que verront les artistes »
// Avec « initiale », le formulaire modifie une demande existante (le prix est figé si des artistes l'ont déjà confirmé).
export function FormulaireDemande({ userId, nom, villeParDefaut, artiste, moyennes, initiale, prixFige = false }: {
  userId: string; nom: string | null; villeParDefaut: string; artiste: Artiste | null; moyennes: Record<string, number>;
  initiale?: Demande; prixFige?: boolean;
}) {
  const routeur = useRouter();
  const [titre, setTitre] = useState(initiale?.title ?? initiale?.project_type ?? "");
  const [cat, setCat] = useState(initiale?.category ?? (artiste?.specialite && categorie(artiste.specialite) ? artiste.specialite : "portrait"));
  const [description, setDescription] = useState(initiale?.brief ?? "");
  const [prix, setPrix] = useState(initiale?.desired_price ? initiale.desired_price.toLocaleString("fr-FR").replace(/\s/g, " ") : "");
  const [date, setDate] = useState(initiale?.deadline?.slice(0, 10) ?? "");
  const [ville, setVille] = useState(initiale ? (initiale.city ?? "") : villeParDefaut);
  const [remise, setRemise] = useState(initiale?.delivery_mode ?? "main-propre");
  const [gardees, setGardees] = useState<string[]>(initiale?.ref_images ?? []);
  const [images, setImages] = useState<File[]>([]);
  const [pour, setPour] = useState<Artiste | null>(artiste);
  const [format, setFormat] = useState(initiale?.format ?? "");
  const [caracteristiques, setCaracteristiques] = useState(initiale?.features ?? "");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const apercus = useMemo(() => images.map((f) => URL.createObjectURL(f)), [images]);
  useEffect(() => () => apercus.forEach((u) => URL.revokeObjectURL(u)), [apercus]);

  const montant = Number(prix.replace(/\D/g, "")) || 0;
  const moyenne = moyennes[cat];
  const libelleCat = categorie(cat)?.label ?? "Autre";
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const quand = date ? `Avant le ${new Date(date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}` : "Pas de date";

  async function publier(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur(null);
    if (!titre.trim()) { setErreur("Donnez un titre à votre demande."); return; }
    if (!montant) { setErreur("Indiquez le prix que vous souhaitez payer."); return; }
    setEnvoi(true);
    const sb = supabaseNavigateur();
    try {
      const urls: string[] = [];
      for (const f of images) {
        const chemin = `${userId}/demande-${crypto.randomUUID()}.${f.name.split(".").pop() || "jpg"}`;
        const { error } = await sb.storage.from("messages").upload(chemin, f, { cacheControl: "31536000", upsert: false });
        if (error) throw error;
        urls.push(sb.storage.from("messages").getPublicUrl(chemin).data.publicUrl);
      }
      if (initiale) {
        const { error } = await sb.from("quotes").update({
          title: titre.trim(), category: cat, brief: description.trim() || null, ...(prixFige ? {} : { desired_price: montant }),
          deadline: date || null, city: ville.trim() || null, delivery_mode: remise, ref_images: [...gardees, ...urls], edited_at: new Date().toISOString(),
          format: format.trim() || null, features: caracteristiques.trim() || null,
        }).eq("id", initiale.id);
        if (error) throw error;
        const retirees = (initiale.ref_images ?? []).filter((u) => !gardees.includes(u)).map((u) => u.split("/storage/v1/object/public/messages/")[1]).filter(Boolean);
        if (retirees.length) await sb.storage.from("messages").remove(retirees.map(decodeURIComponent));
        routeur.push(`/demandes?vue=miennes&toast=${encodeURIComponent("Votre demande est modifiée")}#d-${initiale.id}`);
        routeur.refresh();
        return;
      }
      const { data, error } = await sb.from("quotes").insert({
        client_id: userId, title: titre.trim(), category: cat, brief: description.trim() || null, desired_price: montant,
        deadline: date || null, city: ville.trim() || null, delivery_mode: remise, ref_images: urls, status: "ouverte",
        // Commande personnalisée pour un artiste précis : privée, elle passe par message et ne paraît pas dans la Communauté
        is_public: !pour, artist_id: pour?.id ?? null,
        format: format.trim() || null, features: caracteristiques.trim() || null,
      }).select("id").single();
      if (error) throw error;

      // Demande pour un artiste précis : on ouvre aussi la conversation avec lui
      if (pour) {
        const { data: conv, error: e2 } = await sb.rpc("ouvrir_conversation", { autre: pour.id, demande: data.id });
        if (!e2 && conv) {
          await sb.from("messages").insert({
            conversation_id: conv, sender_id: userId, kind: "texte", meta: { quote_id: data.id },
            body: [
              `Bonjour, voici ma commande personnalisée : « ${titre.trim()} », prix souhaité ${ar(montant)}${date ? `, ${quand.toLowerCase()}` : ""}.`,
              format.trim() ? `Format : ${format.trim()}` : "",
              description.trim() ? `Contenu : ${description.trim()}` : "",
              caracteristiques.trim() ? `Caractéristiques : ${caracteristiques.trim()}` : "",
            ].filter(Boolean).join("\n"),
          });
          routeur.push(`/messages/${conv}?toast=${encodeURIComponent(`Votre commande personnalisée est envoyée à ${pour.nom}`)}`);
          return;
        }
      }
      routeur.push(`/communaute?toast=${encodeURIComponent("Votre demande est publiée dans la Communauté")}`);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "La publication a échoué. Réessayez.");
      setEnvoi(false);
    }
  }

  return (
    <form className="corps" onSubmit={publier}>
      <div className="form">
        <h3 className="partie">1. Votre projet</h3>
        {pour ? (
          <div className="pour">
            <Icone nom="i-pinceau" />
            <span>Commande personnalisée pour <b>{pour.nom}</b>. Elle lui est envoyée en message privé et ne paraît pas dans la Communauté.</span>
            <Link href="/demandes/nouvelle" title="Publier pour tous les artistes" onClick={() => setPour(null)}><Icone nom="i-croix" /></Link>
          </div>
        ) : null}
        <label className="plein"><span className="etiquette">Titre de la demande</span>
          <input className="champ" name="titre" required maxLength={120} value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Portrait de famille sur toile, 5 personnes" />
        </label>
        <div className="plein"><span className="etiquette">Discipline</span>
          <div className="disc">
            {CATEGORIES.map((c) => (
              <button type="button" key={c.slug} className={`puce cat${cat === c.slug ? " on" : ""}`} aria-pressed={cat === c.slug} onClick={() => setCat(c.slug)}><Icone nom={c.icon} />{c.label}</button>
            ))}
            <AjouterCategorie classeBouton="puce cat" onAjout={(c) => setCat(c.slug)} />
          </div>
        </div>
        <label className="plein"><span className="etiquette">Description</span>
          <textarea className="champ" name="description" rows={5} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Pour l'anniversaire de mes parents. À partir de 2 photos, format 60 × 80 cm, peinture à l'huile ou acrylique." />
          <span className="aide">{pour ? "Le contenu de l'œuvre : sujet, personnes, scène, style." : "Format, usage, style que vous aimez. Plus c'est précis, plus les artistes répondent vite."}</span>
        </label>
        {pour || initiale?.format || initiale?.features ? (
          <>
            <label><span className="etiquette">Format</span>
              <input className="champ" name="format" maxLength={120} value={format} onChange={(e) => setFormat(e.target.value)} placeholder="60 × 80 cm, A4, sur toile…" />
            </label>
            <label><span className="etiquette">Caractéristiques</span>
              <input className="champ" name="caracteristiques" maxLength={300} value={caracteristiques} onChange={(e) => setCaracteristiques(e.target.value)} placeholder="Acrylique, couleurs vives, cadre noir…" />
            </label>
          </>
        ) : null}
        <div className="plein"><span className="etiquette">Images de référence (facultatif)</span>
          <div className="refs">
            {gardees.map((u) => (
              <span key={u} style={{ backgroundImage: `url(${u})` }}>
                <button type="button" title="Retirer" onClick={() => setGardees(gardees.filter((x) => x !== u))}><Icone nom="i-croix" /></button>
              </span>
            ))}
            {apercus.map((u, i) => (
              <span key={u} style={{ backgroundImage: `url(${u})` }}>
                <button type="button" title="Retirer" onClick={() => setImages(images.filter((_, j) => j !== i))}><Icone nom="i-croix" /></button>
              </span>
            ))}
            {gardees.length + images.length < MAX_IMAGES ? (
              <label className="ajout"><span><Icone nom="i-plus" />Ajouter</span>
                <input type="file" accept="image/*" multiple hidden onChange={(e) => { setImages([...images, ...Array.from(e.target.files ?? [])].slice(0, MAX_IMAGES - gardees.length)); e.target.value = ""; }} />
              </label>
            ) : null}
          </div>
        </div>
      </div>

      <div className="form">
        <h3 className="partie">2. Prix et conditions</h3>
        <label className="plein"><span className="etiquette">Prix souhaité</span>
          <span className="prix-champ">
            <input className="champ" name="prix" inputMode="numeric" required value={prix} placeholder="250 000" readOnly={prixFige}
              onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, "")); setPrix(n ? n.toLocaleString("fr-FR").replace(/\s/g, " ") : ""); }} />
            <span>Ar</span>
          </span>
          <span className="aide">{prixFige ? "Des artistes ont déjà confirmé ce prix : il ne peut plus changer. Fermez la demande et publiez-en une autre pour un autre prix." : "Le prix que vous êtes prêt à payer. Les artistes le confirment, ou vous contactent pour en parler."}</span>
        </label>
        {moyenne ? (
          <div className="repere">
            <Icone nom="i-devis" />
            <span>En ce moment, les demandes de <b>{libelleCat.toLowerCase()}</b> ont un prix souhaité moyen de <b>{ar(moyenne)}</b>.
              {montant ? (montant >= moyenne ? " Le vôtre est au-dessus : plusieurs artistes devraient confirmer." : " Le vôtre est en dessous : prévoyez d'en discuter avec les artistes.") : null}</span>
          </div>
        ) : null}
        <label><span className="etiquette">Pour quand ?</span>
          <input className="champ" type="date" name="date" min={initiale ? undefined : aujourdhui} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label><span className="etiquette">Ville</span>
          <input className="champ" name="ville" list="villes-mada" value={ville} onChange={(e) => setVille(e.target.value)} placeholder="Antananarivo" />
          <datalist id="villes-mada">{VILLES.map((v) => <option key={v} value={v} />)}</datalist>
        </label>
        <div className="plein"><span className="etiquette">Remise de l&apos;œuvre</span>
          <div className="choix2">
            {REMISES.map((r) => (
              <label key={r.cle}><input type="radio" name="remise" value={r.cle} checked={remise === r.cle} onChange={() => setRemise(r.cle)} />{r.label}</label>
            ))}
          </div>
        </div>

        <div className="plein apercu">
          <small>Ce que verront les artistes</small>
          <article className="dem">
            <div className="meta"><span className="cat">{libelleCat}</span>{initiale ? "Modifiée à l'instant" : "À l'instant"} · {nomCourt(nom)}{ville ? `, ${ville}` : ""}</div>
            <h2 className={titre ? "" : "vide"}>{titre || "Le titre de votre demande"}</h2>
            <p className={description ? "" : "vide"}>{description || "Votre description paraîtra ici."}</p>
            <div className="ligne"><div><small>Prix souhaité</small><b>{montant ? ar(montant) : "— Ar"}</b></div><span>{quand}</span></div>
          </article>
          {pour ? (
          <div className="qui-voit">
            <div><Icone nom="i-cadenas" /><span><b>Seul {pour.nom}</b> voit cette commande : elle lui arrive dans votre messagerie.</span></div>
            <div><Icone nom="i-bulle" /><span>{pour.nom} confirme l&apos;offre ou vous répond dans la conversation ; tout le suivi se fait là.</span></div>
          </div>
          ) : (
          <div className="qui-voit">
            <div><Icone nom="i-gens" /><span><b>Tout le monde</b> voit le titre, la description et la discipline.</span></div>
            <div><Icone nom="i-cadenas" /><span><b>Seuls les membres connectés</b> voient votre prix.</span></div>
            <div><Icone nom="i-bulle" /><span>Votre demande paraît <b>dans la Communauté</b>. Les artistes confirment l&apos;offre ou vous écrivent <b>dans votre messagerie</b>.</span></div>
          </div>
          )}
        </div>
        <div className="envoi">
          <p>Votre demande reste en ligne jusqu&apos;à ce que vous la fermiez, dès que vous avez trouvé votre artiste.</p>
          {erreur ? <p className="erreur" role="alert">{erreur}</p> : null}
          <button className={`btn btn-accent${envoi ? " charge" : ""}`} type="submit" disabled={envoi}><Icone nom="i-envoi" />{envoi ? "Enregistrement…" : initiale ? "Enregistrer les modifications" : pour ? `Envoyer à ${pour.nom}` : "Publier la demande"}</button>
        </div>
      </div>
    </form>
  );
}
