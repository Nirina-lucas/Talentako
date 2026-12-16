"use client";
import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import type { Profil } from "@/lib/supabase/server";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { CATEGORIES } from "@/lib/format";
import { Avatar } from "@/components/Avatar";
import { Icone } from "@/components/Icone";
import { VILLES } from "./villes";

const RESEAUX = [
  { cle: "whatsapp", icone: "r-whatsapp", couleur: "#25A35A", type: "tel", aide: "Numéro WhatsApp, ex. +261 34 12 345 67", nom: "WhatsApp" },
  { cle: "contact_email", icone: "r-mail", couleur: "#56605A", type: "email", aide: "E-mail de contact", nom: "E-mail" },
  { cle: "facebook", icone: "r-facebook", couleur: "#1877F2", type: "text", aide: "Lien Facebook, ex. facebook.com/votre.page", nom: "Facebook" },
  { cle: "instagram", icone: "r-instagram", couleur: "#C13584", type: "text", aide: "Compte Instagram, ex. @votre.compte", nom: "Instagram" },
  { cle: "tiktok", icone: "r-tiktok", couleur: "#121815", type: "text", aide: "Lien TikTok (facultatif)", nom: "TikTok" },
] as const;
const VISIBLE_PAR_DEFAUT: Record<string, boolean> = { whatsapp: true, contact_email: true, facebook: true, instagram: true, tiktok: false };

type Lien = { id: number; label: string; url: string };

// Interrupteur animé Visible / Masqué
function Interrupteur({ name, defaut, oui = "Visible", non = "Masqué", etiquette }: { name: string; defaut: boolean; oui?: string; non?: string; etiquette: string }) {
  return (
    <label className="inter">
      <input type="checkbox" name={name} defaultChecked={defaut} aria-label={etiquette} />
      <i />
      <span className="oui">{oui}</span>
      <span className="non">{non}</span>
    </label>
  );
}

function Enregistrer() {
  const { pending } = useFormStatus();
  return <button className="btn btn-accent" type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</button>;
}

export function FormProfil({ profil, action, annuler }: { profil: Profil; action: (f: FormData) => Promise<void>; annuler: string }) {
  const artiste = profil.role === "artiste";
  const [avatar, setAvatar] = useState(profil.avatar_url ?? "");
  const [envoi, setEnvoi] = useState<"" | "cours" | "erreur" | "taille">("");
  const fichier = useRef<HTMLInputElement>(null);
  const [liens, setLiens] = useState<Lien[]>(() => (profil.links ?? []).map((l, i) => ({ id: i + 1, label: l.label ?? "", url: l.url ?? "" })));
  const prochain = useRef(liens.length + 1);
  const visibles = { ...VISIBLE_PAR_DEFAUT, ...(profil.contacts_visible ?? {}) };
  const choisies = new Set(profil.specialties ?? []);

  async function changerPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return setEnvoi("taille");
    setEnvoi("cours");
    const sb = supabaseNavigateur();
    const ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const chemin = `${profil.id}/avatar-${Date.now()}.${ext}`;
    const { error } = await sb.storage.from("avatars").upload(chemin, f, { contentType: f.type, upsert: false });
    if (error) return setEnvoi("erreur");
    setAvatar(sb.storage.from("avatars").getPublicUrl(chemin).data.publicUrl);
    setEnvoi("");
  }

  const majLien = (id: number, champ: "label" | "url", v: string) => setLiens((ls) => ls.map((l) => (l.id === id ? { ...l, [champ]: v } : l)));

  return (
    <form action={action}>
      <input type="hidden" name="avatar_url" value={avatar} />
      <input type="hidden" name="links" value={JSON.stringify(liens.map(({ label, url }) => ({ label, url })))} />

      <section className="bloc">
        <h2>Informations personnelles</h2>
        <div className="photo-profil">
          <Avatar nom={profil.full_name} url={avatar || null} taille={84} />
          <div>
            <button type="button" className="btn btn-ligne" onClick={() => fichier.current?.click()} disabled={envoi === "cours"}>
              <Icone nom="i-image" />{envoi === "cours" ? "Envoi…" : "Changer la photo"}
            </button>
            <input ref={fichier} type="file" accept="image/*" onChange={changerPhoto} />
            {envoi === "erreur" ? <p className="erreur" style={{ marginTop: 8 }}>L&apos;envoi a échoué. Réessayez.</p> : null}
            {envoi === "taille" ? <p className="erreur" style={{ marginTop: 8 }}>Image trop lourde (5 Mo maximum).</p> : null}
            {avatar && avatar !== profil.avatar_url ? <small style={{ display: "block", marginTop: 8 }}>Nouvelle photo prête : pensez à enregistrer.</small> : null}
          </div>
        </div>
        <div className="grille">
          <div><label className="etiquette" htmlFor="full_name">Prénom et nom</label><input id="full_name" name="full_name" className="champ" required minLength={2} maxLength={80} defaultValue={profil.full_name ?? ""} autoComplete="name" /></div>
          <div>
            <label className="etiquette" htmlFor="city">Ville</label>
            <input id="city" name="city" className="champ" list="villes-profil" maxLength={60} defaultValue={profil.city ?? ""} placeholder="Ex. Antananarivo" autoComplete="address-level2" />
            <datalist id="villes-profil">{VILLES.map((v) => <option key={v} value={v} />)}</datalist>
          </div>
          <div className="plein">
            <label className="etiquette" htmlFor="bio">Présentation</label>
            <textarea id="bio" name="bio" className="champ" maxLength={1200} rows={4} defaultValue={profil.bio ?? ""} placeholder={artiste ? "Votre parcours, vos techniques, ce que vous aimez réaliser…" : "Quelques mots sur vous (facultatif)"} />
          </div>
          {artiste ? (
            <>
              <div className="plein">
                <span className="etiquette">Mes catégories d&apos;art</span>
                <div className="puces">
                  {CATEGORIES.map((c) => (
                    <label key={c.slug} className="puce cat">
                      <input type="checkbox" name="specialties" value={c.slug} defaultChecked={choisies.has(c.slug)} />
                      <Icone nom={c.icon} />{c.label}
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="etiquette" htmlFor="base_price">Tarif de base</label>
                <div className="suffixe"><input id="base_price" name="base_price" className="champ" inputMode="numeric" pattern="[0-9 ]*" defaultValue={profil.base_price ?? ""} placeholder="Ex. 150000" /><span>Ar</span></div>
                <span className="aide">Prix « à partir de », affiché sur votre fiche.</span>
              </div>
              <div>
                <label className="etiquette" htmlFor="years_exp">Années d&apos;expérience</label>
                <div className="suffixe"><input id="years_exp" name="years_exp" className="champ" type="number" min={0} max={80} inputMode="numeric" defaultValue={profil.years_exp ?? ""} placeholder="Ex. 5" /><span>ans</span></div>
              </div>
              <div className="plein">
                <span className="etiquette">Disponibilité</span>
                <div className="dispo">
                  <span>Je prends de nouvelles commandes</span>
                  <Interrupteur name="available" defaut={profil.available ?? true} oui="Oui" non="Non" etiquette="Disponible pour de nouvelles commandes" />
                </div>
              </div>
              <div>
                <label className="etiquette" htmlFor="available_from">Sinon, disponible à partir du</label>
                <input id="available_from" name="available_from" className="champ" type="date" defaultValue={profil.available_from ?? ""} />
                <span className="aide">Utilisé seulement si vous ne prenez pas de commandes.</span>
              </div>
            </>
          ) : null}
        </div>
      </section>

      <section className="bloc">
        <h2>Contacts et réseaux</h2>
        <p>Affichés sur votre fiche si vous les rendez visibles. La messagerie Talentako reste toujours disponible.</p>
        <div className="reseaux">
          {RESEAUX.map((r) => (
            <div key={r.cle} className="reseau">
              <span className="ic" style={{ color: r.couleur }}><Icone nom={r.icone} /></span>
              <input
                name={r.cle}
                className="champ"
                type={r.type}
                inputMode={r.type === "tel" ? "tel" : r.type === "email" ? "email" : "url"}
                maxLength={200}
                defaultValue={(profil[r.cle] as string | null) ?? ""}
                placeholder={r.aide}
                aria-label={r.nom}
              />
              <Interrupteur name={`vis_${r.cle}`} defaut={visibles[r.cle] ?? true} etiquette={`${r.nom} visible sur ma fiche`} />
            </div>
          ))}
          {liens.map((l) => (
            <div key={l.id} className="reseau lien">
              <span className="ic" style={{ color: "#034231" }}><Icone nom="r-lien" /></span>
              <div className="duo">
                <input className="champ" value={l.label} onChange={(e) => majLien(l.id, "label", e.target.value)} maxLength={40} placeholder="Nom (Portfolio…)" aria-label="Nom du lien" />
                <input className="champ" value={l.url} onChange={(e) => majLien(l.id, "url", e.target.value)} maxLength={300} inputMode="url" placeholder="behance.net/votre-nom" aria-label="Adresse du lien" />
              </div>
              <button type="button" className="retirer" onClick={() => setLiens((ls) => ls.filter((x) => x.id !== l.id))} aria-label="Retirer ce lien" title="Retirer ce lien">
                <Icone nom="i-croix" />
              </button>
            </div>
          ))}
        </div>
        {liens.length < 10 ? (
          <button type="button" className="ajout-lien" onClick={() => setLiens((ls) => [...ls, { id: prochain.current++, label: "", url: "" }])}>
            <Icone nom="i-plus" />Insérer un autre lien (portfolio, site, YouTube…)
          </button>
        ) : null}
      </section>

      <div className="actions">
        <Link className="btn btn-ligne" href={annuler}>Annuler</Link>
        <Enregistrer />
      </div>
    </form>
  );
}
