"use client";
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config";

// Client Supabase côté navigateur (temps réel, envoi d'images, actions instantanées).
export function supabaseNavigateur() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
