import { NextResponse } from "next/server";
import { supabaseServeur } from "@/lib/supabase/server";

// Retour de Google (OAuth) ou du lien de confirmation e-mail : on échange le code contre une session.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const suite = url.searchParams.get("suite") || "/";
  if (code) {
    const sb = await supabaseServeur();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data } = await sb.auth.getUser();
      const { data: p } = await sb.from("profiles").select("onboarded").eq("id", data.user!.id).maybeSingle();
      const cible = p && !p.onboarded ? "/inscription/role" : suite;
      return NextResponse.redirect(new URL(cible, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/connexion?erreur=lien", url.origin));
}
