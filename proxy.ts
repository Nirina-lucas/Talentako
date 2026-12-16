import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/config";

// Rafraîchit la session Supabase à chaque requête et protège les pages réservées aux membres.
const RESERVEES = ["/messages", "/profil", "/notifications", "/demandes/nouvelle"];

export async function proxy(request: NextRequest) {
  let reponse = NextResponse.next({ request });
  const sb = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (aPoser) => {
        aPoser.forEach(({ name, value }) => request.cookies.set(name, value));
        reponse = NextResponse.next({ request });
        aPoser.forEach(({ name, value, options }) => reponse.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await sb.auth.getUser();
  const chemin = request.nextUrl.pathname;
  if (!data.user && RESERVEES.some((r) => chemin.startsWith(r))) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = `?suite=${encodeURIComponent(chemin)}`;
    return NextResponse.redirect(url);
  }
  return reponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|fonts/|images/|.*\\.(?:png|jpg|jpeg|svg|webp|woff2)$).*)"],
};
