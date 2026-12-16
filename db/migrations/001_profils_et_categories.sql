-- 001 · Profils enrichis et catégories d'art
-- À appliquer à la main dans Supabase (SQL Editor), dans l'ordre des numéros.
-- Rejouable : n'efface rien, n'ajoute que ce qui manque. Les tables existantes du site actuel
-- (profiles, artworks, quotes, posts, replies) sont conservées et complétées.

create extension if not exists "pgcrypto";

-- ── Profils : existent déjà (id = auth.users.id). On s'assure des colonnes utilisées par la refonte. ──
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists city text;
alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists role text not null default 'client';
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists cover_url text;
alter table public.profiles add column if not exists specialties text[] not null default '{}';
alter table public.profiles add column if not exists years_exp integer;
alter table public.profiles add column if not exists base_price integer;
alter table public.profiles add column if not exists delivery text;
alter table public.profiles add column if not exists available boolean not null default true;
alter table public.profiles add column if not exists available_from date;
-- Contacts et réseaux (affichés sur la fiche seulement si visibles)
alter table public.profiles add column if not exists whatsapp text;
alter table public.profiles add column if not exists contact_email text;
alter table public.profiles add column if not exists facebook text;
alter table public.profiles add column if not exists instagram text;
alter table public.profiles add column if not exists tiktok text;
alter table public.profiles add column if not exists links jsonb not null default '[]'::jsonb;   -- [{ "label": "Portfolio", "url": "https://…" }]
alter table public.profiles add column if not exists contacts_visible jsonb not null default '{"whatsapp": true, "contact_email": true, "facebook": true, "instagram": true, "tiktok": false}'::jsonb;
alter table public.profiles add column if not exists onboarded boolean not null default false;

do $$ begin
  alter table public.profiles add constraint profiles_role_check check (role in ('artiste', 'client')) not valid;
exception when duplicate_object then null; end $$;

-- ── Catégories d'art : la liste complète, la même partout ──
create table if not exists public.categories (
  slug text primary key,
  label text not null,
  icon text not null,
  position integer not null default 0
);

insert into public.categories (slug, label, icon, position) values
  ('dessin', 'Dessin', 'c-dessin', 1),
  ('portrait', 'Portrait', 'c-portrait', 2),
  ('peinture-toile', 'Peinture sur toile', 'c-toile', 3),
  ('peinture-murale', 'Peinture murale', 'c-murale', 4),
  ('caricature', 'Caricature', 'c-caricature', 5),
  ('bande-dessinee', 'Bande dessinée', 'c-bd', 6),
  ('illustration', 'Illustration', 'c-illustration', 7),
  ('calligraphie', 'Calligraphie', 'c-calligraphie', 8),
  ('graphisme', 'Graphisme & logo', 'c-graphisme', 9),
  ('photographie', 'Photographie', 'c-photo', 10),
  ('art-numerique', 'Art numérique', 'c-numerique', 11),
  ('sculpture', 'Sculpture', 'c-sculpture', 12),
  ('sculpture-bois', 'Sculpture sur bois', 'c-bois', 13),
  ('poterie', 'Poterie & céramique', 'c-poterie', 14),
  ('raphia', 'Raphia & vannerie', 'c-raphia', 15),
  ('broderie', 'Broderie & textile', 'c-broderie', 16),
  ('papier-antemoro', 'Papier antemoro', 'c-antemoro', 17),
  ('bijoux', 'Bijoux', 'c-bijoux', 18),
  ('tatouage', 'Tatouage', 'c-tatouage', 19),
  ('autre', 'Autre', 'c-autre', 20)
on conflict (slug) do update set label = excluded.label, icon = excluded.icon, position = excluded.position;

alter table public.categories enable row level security;
drop policy if exists "categories lisibles par tous" on public.categories;
create policy "categories lisibles par tous" on public.categories for select using (true);

-- ── Profils : RLS ──
alter table public.profiles enable row level security;
drop policy if exists "profils lisibles par tous" on public.profiles;
create policy "profils lisibles par tous" on public.profiles for select using (true);
drop policy if exists "chacun crée son profil" on public.profiles;
create policy "chacun crée son profil" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "chacun modifie son profil" on public.profiles;
create policy "chacun modifie son profil" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- ── Création automatique du profil à l'inscription (e-mail ou Google) ──
-- La base a déjà un déclencheur « on_auth_user_created » qui appelle public.handle_new_user().
-- On met cette fonction à jour (nom Google, avatar, pas d'erreur si le profil existe déjà) au lieu d'en ajouter une seconde.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, city, avatar_url, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    new.raw_user_meta_data ->> 'city',
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    coalesce(new.raw_user_meta_data ->> 'role', 'client')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists a_la_creation_utilisateur on auth.users;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Les profils déjà inscrits ont fini leur inscription (l'ancien site ne connaissait pas les étapes)
update public.profiles set onboarded = true where onboarded = false and created_at < now() - interval '1 minute';
