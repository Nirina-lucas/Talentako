"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { Icone } from "@/components/Icone";
import { BoutonEnvoi } from "./Boutons";
import { heure, iconeEtape, jour, nombre, prenom, texteEtape, type Message } from "./outils";

type Offre = {
  peutChoisir: boolean;          // je suis le client propriétaire d'une demande encore ouverte
  demande: string | null;
  nbOffres: number;
  choisiId: string | null;       // artiste choisi, s'il y en a un
};

type Props = {
  conversation: string;
  moiId: string;
  autre: { id: string | null; nom: string | null };
  clientId: string | null;
  messages: Message[];
  luParAutre: string | null;
  offre: Offre;
  choisir: (f: FormData) => void | Promise<void>;
  carte: React.ReactNode;
};

// Fil de la conversation : messages en temps réel, cartes d'offre et étapes, zone de saisie (texte + photo)
export function Fil({ conversation, moiId, autre, clientId, messages, luParAutre, offre, choisir, carte }: Props) {
  const routeur = useRouter();
  const sb = useMemo(() => supabaseNavigateur(), []);
  const [recus, setRecus] = useState<Message[]>([]);
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLTextAreaElement>(null);

  // Messages du serveur + ceux arrivés depuis (sans doublon), dans l'ordre
  const tous = useMemo(() => {
    const vus = new Map<string, Message>();
    for (const m of [...messages, ...recus]) vus.set(m.id, m);
    return [...vus.values()].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
  }, [messages, recus]);

  // Temps réel : nouveaux messages de cette conversation
  useEffect(() => {
    let actif = true;
    let canal: ReturnType<typeof sb.channel> | null = null;
    (async () => {
      const { data } = await sb.auth.getSession();
      if (!actif) return;
      if (data.session) sb.realtime.setAuth(data.session.access_token);
      canal = sb
        .channel(`conversation-${conversation}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversation}` }, (charge) => {
          const m = charge.new as Message;
          setRecus((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]));
          if (m.sender_id !== moiId) {
            // Je suis sur la conversation : c'est lu
            sb.from("conversation_members").update({ last_read_at: new Date().toISOString() }).eq("conversation_id", conversation).eq("user_id", moiId).then(() => {});
          }
          // Une étape de commande ou une offre change les cartes : on recharge la page côté serveur
          if (m.kind !== "texte") routeur.refresh();
        })
        .subscribe();
    })();
    return () => { actif = false; if (canal) sb.removeChannel(canal); };
  }, [sb, conversation, moiId, routeur]);

  // Toujours voir le dernier message
  useEffect(() => { fin.current?.scrollIntoView({ block: "end" }); }, [tous.length]);

  async function envoyer(corps: string | null, image: string | null) {
    const { data, error } = await sb
      .from("messages")
      .insert({ conversation_id: conversation, sender_id: moiId, kind: "texte", body: corps, image_url: image })
      .select("*")
      .single();
    if (error) throw error;
    setRecus((l) => (l.some((x) => x.id === data.id) ? l : [...l, data as Message]));
  }

  async function envoyerTexte() {
    const corps = texte.trim();
    if (!corps || envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await envoyer(corps, null);
      setTexte("");
      champ.current?.focus();
    } catch {
      setErreur("Le message n'est pas parti. Vérifiez votre connexion et réessayez.");
    }
    setEnvoi(false);
  }

  async function envoyerPhoto(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/")) { setErreur("Choisissez une image."); return; }
    setEnvoi(true);
    setErreur(null);
    try {
      const chemin = `${moiId}/${conversation}-${crypto.randomUUID()}.${f.name.split(".").pop() || "jpg"}`;
      const { error } = await sb.storage.from("messages").upload(chemin, f, { cacheControl: "31536000", upsert: false });
      if (error) throw error;
      await envoyer(texte.trim() || null, sb.storage.from("messages").getPublicUrl(chemin).data.publicUrl);
      setTexte("");
    } catch {
      setErreur("La photo n'est pas partie. Réessayez.");
    }
    setEnvoi(false);
  }

  const nomAutre = prenom(autre.nom);

  return (
    <>
      <div className="msgs" aria-live="polite">
        {tous.length === 0 ? (
          <div className="debut">
            <Icone nom="i-bulle" />
            <b>Commencez la conversation</b>
            <span>Présentez-vous, posez vos questions sur le projet, le format, les délais. Vous pouvez envoyer des photos.</span>
          </div>
        ) : null}

        {tous.map((m, i) => {
          const j = jour(m.created_at);
          const separateur = i === 0 || j !== jour(tous[i - 1].created_at) ? <span key={`j-${m.id}`} className="jour">{j}</span> : null;
          const moi = m.sender_id === moiId;

          if (m.kind === "texte") {
            const lu = moi && luParAutre && new Date(luParAutre) >= new Date(m.created_at);
            return [separateur,
              <div key={m.id} className={`m ${moi ? "moi" : "eux"}`}>
                {m.body ? <span className="corps">{m.body}</span> : null}
                {m.image_url ? <a className="photo" href={m.image_url} target="_blank" rel="noreferrer" style={{ backgroundImage: `url(${m.image_url})` }} aria-label="Ouvrir la photo" /> : null}
                <small>{heure(m.created_at)}{lu ? " · Lu" : ""}</small>
              </div>];
          }

          if (m.kind === "offre") {
            const deLui = m.sender_id === offre.choisiId;
            return [separateur,
              <div key={m.id} className="prop">
                <div className="h"><Icone nom="i-coche" />{moi ? "Vous avez confirmé l'offre" : `${nomAutre} confirme votre offre`}</div>
                <div className="c">
                  <div className="prix">{m.meta?.prix ? <>{nombre(m.meta.prix)} <small>Ar</small></> : <small>Prix à discuter</small>}</div>
                  {m.body ? <ul><li><Icone nom="i-coche" />{m.body}</li></ul> : null}
                  {!moi && offre.peutChoisir && offre.demande && m.sender_id ? (
                    <form action={choisir}>
                      <input type="hidden" name="conversation" value={conversation} />
                      <input type="hidden" name="demande" value={offre.demande} />
                      <input type="hidden" name="artiste" value={m.sender_id} />
                      <input type="hidden" name="prenom" value={nomAutre} />
                      <div className="actions">
                        <BoutonEnvoi confirmer={`Choisir ${nomAutre} pour cette demande ? Les autres artistes seront prévenus.`}>Choisir {nomAutre}</BoutonEnvoi>
                        <a className="btn btn-ligne" href="#saisie" onClick={() => champ.current?.focus()}>Lui écrire</a>
                      </div>
                      <p className="note">
                        {offre.nbOffres > 1 ? `${offre.nbOffres} artistes ont confirmé votre offre. ` : ""}
                        En choisissant {nomAutre}, votre demande passe en « artiste trouvé »{offre.nbOffres > 1 ? " et les autres sont prévenus" : ""}.
                      </p>
                    </form>
                  ) : offre.choisiId ? (
                    <p className="note">{deLui ? (moi ? "Le client vous a choisi." : `Vous avez choisi ${nomAutre}.`) : moi ? "Le client a choisi un autre artiste." : "Vous avez choisi un autre artiste."}</p>
                  ) : moi ? (
                    <p className="note">Le client peut maintenant vous choisir. Vous serez prévenu ici.</p>
                  ) : null}
                </div>
              </div>];
          }

          // Étapes de commande (commande envoyée, acompte, remise, réception, annulation)
          return [separateur,
            <span key={m.id} className={`evenement${m.meta?.etape === "annulee" ? " annule" : ""}`}>
              <Icone nom={iconeEtape(m.meta?.etape)} />
              {texteEtape(m, moiId, autre.nom, clientId)}, {heure(m.created_at)}
            </span>];
        })}

        {carte}
        <div ref={fin} className="fin" />
      </div>

      <form className="saisie" id="saisie" onSubmit={(e) => { e.preventDefault(); envoyerTexte(); }}>
        <label className={`rond${envoi ? " occupe" : ""}`} title="Envoyer une photo">
          <Icone nom="i-trombone" />
          <input type="file" accept="image/*" hidden disabled={envoi} onChange={(e) => { envoyerPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <textarea
          ref={champ}
          className="t"
          rows={1}
          value={texte}
          maxLength={4000}
          placeholder={`Écrire à ${nomAutre}…`}
          aria-label={`Écrire à ${nomAutre}`}
          onChange={(e) => setTexte(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); envoyerTexte(); } }}
        />
        <button type="submit" className={`rond go${envoi ? " occupe" : ""}`} disabled={envoi || !texte.trim()} title="Envoyer"><Icone nom="i-envoi" /></button>
        {erreur ? <p className="erreur-saisie" role="alert">{erreur}</p> : null}
      </form>
    </>
  );
}
