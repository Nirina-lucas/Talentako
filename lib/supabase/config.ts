// Adresse et clé « anon » du projet Supabase.
// Elles sont publiques par nature (envoyées au navigateur, protégées par les règles RLS) ; l'ancien site les avait déjà dans son code.
// Les variables d'environnement passent devant si elles sont définies (Vercel, .env.local).
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://zmqlwcvkybzjqkbcwvvp.supabase.co";
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InptcWx3Y3ZreWJ6anFrYmN3dnZwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczMzIxMzEsImV4cCI6MjExMjkwODEzMX0.10eJHDdr4W9vP86Dzi90YEvEya3rZJ8JXiZ8X7MJ5pE";
