"use client";
import { createBrowserClient } from "@supabase/ssr";

// Client Supabase côté navigateur (temps réel, envoi d'images, actions instantanées).
export function supabaseNavigateur() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}
