import { NextResponse } from "next/server";
import { supabaseServeur } from "@/lib/supabase/server";

// Ouvre une notification : la marque comme lue, puis va vers son lien
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServeur();
  const { data } = await sb.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).select("link").maybeSingle();
  return NextResponse.redirect(new URL(data?.link || "/notifications", request.url));
}
