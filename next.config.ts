import type { NextConfig } from "next";

// Rendu dynamique classique : presque toutes les pages dépendent de l'utilisateur connecté (session Supabase).
const nextConfig: NextConfig = {
  images: { remotePatterns: [{ protocol: "https", hostname: "zmqlwcvkybzjqkbcwvvp.supabase.co" }] },
};

export default nextConfig;
