import Link from "next/link";
import { moi } from "@/lib/supabase/server";
import { ilYa } from "@/lib/format";
import { NavLiens } from "./NavLiens";
import { OngletsMobile } from "./OngletsMobile";
import { Icone } from "./Icone";
import { Avatar } from "./Avatar";
import { PublierOeuvre } from "./PublierOeuvre";

const ICONES_NOTIF: Record<string, string> = { message: "i-bulle", offre: "i-coche", commande: "i-colis", jaime: "i-coeur", commentaire: "i-bulle", avis: "i-etoile" };

// En-tête commun : onglets, cloche, messages, publier, menu du compte ; barre d'onglets mobile
export async function Entete() {
  const { sb, user, profil } = await moi();
  if (!user || !profil) {
    return (
      <>
        <header>
          <Link className="logo" href="/"><span className="m" /><span><b>Talentako</b><small>Réseau des arts à Madagascar</small></span></Link>
          <NavLiens />
          <Link className="connexion" href="/connexion">Se connecter</Link>
          <Link className="btn btn-accent" href="/inscription"><Icone nom="i-plus" />Publier une œuvre</Link>
        </header>
        <OngletsMobile connecte={false} nom={null} avatar={null} />
      </>
    );
  }
  const [{ data: notifs }, { count: nonLues }, { data: membres }] = await Promise.all([
    sb.from("notifications").select("id,kind,title,link,read_at,created_at").order("created_at", { ascending: false }).limit(6),
    sb.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    sb.from("conversation_members").select("conversation_id,last_read_at,conversations(last_message_at)").eq("user_id", user.id),
  ]);
  const messagesNonLus = (membres ?? []).filter((m) => {
    const c = m.conversations as unknown as { last_message_at: string } | null;
    return c && new Date(c.last_message_at) > new Date(m.last_read_at);
  }).length;
  const artiste = profil.role === "artiste";
  return (
    <>
      <header>
        <Link className="logo" href="/"><span className="m" /><span><b>Talentako</b><small>Réseau des arts à Madagascar</small></span></Link>
        <NavLiens />
        <button type="button" className="ic-entete cloche" data-ouvre="notifs" aria-expanded="false" aria-controls="notifs" title="Notifications"><Icone nom="i-cloche" />{nonLues ? <i>{nonLues}</i> : null}</button>
        <Link className="ic-entete" data-p="messages" href="/messages" title="Messages"><Icone nom="i-bulle" />{messagesNonLus ? <i>{messagesNonLus}</i> : null}</Link>
        {artiste ? <a className="btn btn-accent" href="#publier" style={{ height: 46, marginRight: 16 }}><Icone nom="i-plus" />Publier</a>
                 : <Link className="btn btn-accent" href="/demandes/nouvelle" style={{ height: 46, marginRight: 16 }}><Icone nom="i-plus" />Demande</Link>}
        <button type="button" className="moi" data-ouvre="moi" aria-expanded="false" aria-controls="moi"><Avatar nom={profil.full_name} url={profil.avatar_url} taille={42} /><span>{profil.full_name?.split(" ")[0]}<small>{artiste ? "Artiste" : "Client"}</small></span><Icone nom="i-bas" className="i fleche-bas" /></button>
      </header>
      <OngletsMobile connecte nom={profil.full_name} avatar={profil.avatar_url} />

      <div className="panneau-notifs" id="notifs">
        <div className="t"><b>Notifications</b><Link href="/notifications">Tout voir</Link></div>
        {(notifs ?? []).length === 0 ? <p style={{ padding: "8px 22px 16px", color: "var(--encre-3)", fontSize: 14 }}>Rien de nouveau pour l&apos;instant.</p> : null}
        {(notifs ?? []).map((n) => (
          <Link key={n.id} className={`notif${n.read_at ? "" : " neuve"}`} href={`/notifications/lire/${n.id}`}>
            <span className="ic"><Icone nom={ICONES_NOTIF[n.kind] ?? "i-cloche"} /></span>
            <span>{n.title}</span>
            <small>{ilYa(n.created_at)}</small>
          </Link>
        ))}
      </div>

      <div className="menu-moi" id="moi">
        <div className="qui-moi"><Avatar nom={profil.full_name} url={profil.avatar_url} taille={42} /><div><b>{profil.full_name}</b><small>{artiste ? "Artiste" : "Client"}</small></div></div>
        <Link href="/profil"><Icone nom="i-crayon" />Mon profil</Link>
        {artiste ? <Link href={`/artistes/${profil.id}`}><Icone nom="i-oeil" />Ma fiche publique</Link> : null}
        <Link href="/demandes?vue=miennes"><Icone nom="i-devis" />{artiste ? "Mes offres" : "Mes demandes"}</Link>
        <Link href="/messages"><Icone nom="i-bulle" />Messages{messagesNonLus ? <i>{messagesNonLus}</i> : null}</Link>
        <Link href="/communaute?vue=enregistrees"><Icone nom="i-signet" />Enregistrées</Link>
        <Link href="/notifications"><Icone nom="i-cloche" />Notifications</Link>
        <form action="/deconnexion" method="post"><button className="sortie" type="submit"><Icone nom="i-sortie" />Se déconnecter</button></form>
      </div>

      {artiste ? <PublierOeuvre userId={user.id} /> : null}
    </>
  );
}
