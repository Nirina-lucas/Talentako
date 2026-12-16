-- 002 · Œuvres (table existante « artworks », complétée) et « j'aime »

create table if not exists public.artworks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now()
);

alter table public.artworks add column if not exists category text;
alter table public.artworks add column if not exists description text;
alter table public.artworks add column if not exists price integer;
alter table public.artworks add column if not exists image_url text;
alter table public.artworks add column if not exists images text[] not null default '{}';   -- photos supplémentaires
alter table public.artworks add column if not exists dimensions text;
alter table public.artworks add column if not exists materials text;
alter table public.artworks add column if not exists availability text not null default 'pret';  -- 'pret' | 'sur-commande'
alter table public.artworks add column if not exists delay_days integer;
alter table public.artworks add column if not exists delivery_modes text[] not null default '{main-propre}';  -- main-propre, envoi, numerique
alter table public.artworks add column if not exists status text not null default 'disponible';  -- 'disponible' | 'vendue' | 'retiree'

create index if not exists artworks_user_idx on public.artworks (user_id);
create index if not exists artworks_category_idx on public.artworks (category);
create index if not exists artworks_created_idx on public.artworks (created_at desc);

alter table public.artworks enable row level security;
drop policy if exists "oeuvres lisibles par tous" on public.artworks;
create policy "oeuvres lisibles par tous" on public.artworks for select using (status <> 'retiree' or auth.uid() = user_id);
drop policy if exists "l'artiste publie ses oeuvres" on public.artworks;
create policy "l'artiste publie ses oeuvres" on public.artworks for insert with check (auth.uid() = user_id);
drop policy if exists "l'artiste modifie ses oeuvres" on public.artworks;
create policy "l'artiste modifie ses oeuvres" on public.artworks for update using (auth.uid() = user_id);
drop policy if exists "l'artiste supprime ses oeuvres" on public.artworks;
create policy "l'artiste supprime ses oeuvres" on public.artworks for delete using (auth.uid() = user_id);

-- ── J'aime sur les œuvres ──
create table if not exists public.artwork_likes (
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (artwork_id, user_id)
);
alter table public.artwork_likes enable row level security;
drop policy if exists "likes oeuvres lisibles" on public.artwork_likes;
create policy "likes oeuvres lisibles" on public.artwork_likes for select using (true);
drop policy if exists "je like" on public.artwork_likes;
create policy "je like" on public.artwork_likes for insert with check (auth.uid() = user_id);
drop policy if exists "je retire mon like" on public.artwork_likes;
create policy "je retire mon like" on public.artwork_likes for delete using (auth.uid() = user_id);

-- ── Stockage des images (seaux publics) ──
insert into storage.buckets (id, name, public) values ('artworks', 'artworks', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('messages', 'messages', true) on conflict (id) do nothing;

drop policy if exists "images lisibles" on storage.objects;
create policy "images lisibles" on storage.objects for select using (bucket_id in ('artworks', 'avatars', 'messages'));
drop policy if exists "chacun dépose dans son dossier" on storage.objects;
create policy "chacun dépose dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id in ('artworks', 'avatars', 'messages') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "chacun gère son dossier" on storage.objects;
create policy "chacun gère son dossier" on storage.objects for delete to authenticated
  using (bucket_id in ('artworks', 'avatars', 'messages') and (storage.foldername(name))[1] = auth.uid()::text);
