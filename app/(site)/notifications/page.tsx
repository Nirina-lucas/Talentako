import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { moi } from "@/lib/supabase/server";
import { Icone } from "@/components/Icone";
import { BoutonEnvoi } from "@/components/messagerie/Boutons";
import { estAujourdhui, heure, quand } from "@/components/messagerie/outils";
import { toutMarquerLu } from "./actions";
import "../../styles/messagerie.css";

export const metadata: Metadata = { title: "Notifications" };

const ICONES: Record<string, string> = { message: "i-bulle", offre: "i-coche", commande: "i-colis", jaime: "i-coeur", commentaire: "i-bulle", avis: "i-etoile" };

type Notif = { id: string; kind: string; title: string; link: string | null; read_at: string | null; created_at: string };

export default function PageNotifications() {
  return (
    <main className="cadre page-notifs">
      <Suspense fallback={<div className="page-tete notifs-tete"><div><h1>Notifications</h1></div></div>}>
        <Notifications />
      </Suspense>
    </main>
  );
}

async function Notifications() {
  const { sb, user } = await moi();
  if (!user) redirect("/connexion");
  const { data } = await sb.from("notifications").select("id,kind,title,link,read_at,created_at").order("created_at", { ascending: false }).limit(100);
  const notifs = (data ?? []) as Notif[];
  const nonLues = notifs.filter((n) => !n.read_at).length;
  const groupes = [
    { titre: "Aujourd'hui", liste: notifs.filter((n) => estAujourdhui(n.created_at)) },
    { titre: "Plus tôt", liste: notifs.filter((n) => !estAujourdhui(n.created_at)) },
  ].filter((g) => g.liste.length);

  return (
    <>
      <div className="page-tete notifs-tete">
        <div>
          <h1>Notifications</h1>
          <p>{nonLues ? `${nonLues} nouvelle${nonLues > 1 ? "s" : ""} depuis votre dernière visite.` : "Vous êtes à jour."}</p>
        </div>
        {nonLues ? (
          <form action={toutMarquerLu}>
            <BoutonEnvoi className="btn btn-ligne"><Icone nom="i-coche" />Tout marquer comme lu</BoutonEnvoi>
          </form>
        ) : null}
      </div>

      {groupes.length === 0 ? (
        <div className="vide-etat notifs-vide">
          <b>Aucune notification</b>
          Les messages, offres, étapes de commande, j&apos;aime et avis apparaîtront ici.
          <div><Link className="btn btn-accent" href="/messages"><Icone nom="i-bulle" />Ouvrir mes messages</Link></div>
        </div>
      ) : (
        groupes.map((g) => (
          <section key={g.titre} className="notifs-groupe">
            <h2>{g.titre}</h2>
            <div className="notifs-liste">
              {g.liste.map((n) => (
                <Link key={n.id} className={`notif${n.read_at ? "" : " neuve"}`} href={`/notifications/lire/${n.id}`}>
                  <span className="ic"><Icone nom={ICONES[n.kind] ?? "i-cloche"} /></span>
                  <span>{n.title}</span>
                  <small>{g.titre === "Aujourd'hui" ? heure(n.created_at) : quand(n.created_at)}{n.read_at ? null : <i className="pt" aria-label="Non lue" />}</small>
                </Link>
              ))}
            </div>
          </section>
        ))
      )}
    </>
  );
}
