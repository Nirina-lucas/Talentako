# Talentako

Réseau des artistes de Madagascar : découvrir des œuvres, commander, publier une demande de devis à prix souhaité,
échanger avec les artistes, et une communauté d'entraide.

## Démarrer

```bash
cp .env.example .env.local   # puis renseigner l'URL et la clé anon Supabase
npm install
npm run dev                  # http://localhost:3000
```

## Pile

- Next.js 16 (App Router, TypeScript), sans Tailwind : le style reprend le design system des maquettes (`app/styles/`).
- Supabase : authentification (e-mail et Google), base Postgres avec règles d'accès (RLS), stockage des images, temps réel.
- Base de données : voir `db/README.md` (migrations à appliquer à la main, dans l'ordre).

## Dossiers

- `app/(vitrine)` : l'accueil (sombre).
- `app/(site)` : les pages de l'application (artistes, œuvres, demandes, communauté, messages, profil, notifications).
- `app/(compte)` : connexion et inscription en étapes.
- `components/`, `lib/` : composants communs, clients Supabase, utilitaires.
- `db/migrations/` : le schéma de la base.
- `design/` : les maquettes validées (design system, écrans ordinateur, application mobile).
- `legacy/` : l'ancien site en une page, conservé pour référence.
