import { NextResponse } from "next/server";
import { supabaseServeur } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const sb = await supabaseServeur();
  await sb.auth.signOut();
  return NextResponse.redirect(new URL("/?toast=" + encodeURIComponent("Vous êtes déconnecté"), request.url), { status: 303 });
}
