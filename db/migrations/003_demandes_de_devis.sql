-- 003 · Demandes de devis (table existante « quotes », complétée) et offres confirmées par les artistes
-- Logique : le client publie un projet avec un PRIX SOUHAITÉ. La demande paraît dans la Communauté.
-- Les artistes « confirment l'offre » (ils acceptent ce prix) ou contactent le client. Pas de contre-propositions.
-- Le client choisit ensuite un des artistes qui ont confirmé : cela crée une commande (migration 004).

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.quotes add column if not exists artist_id uuid references public.profiles (id) on delete set null;   -- demande directe à un artiste (ancien site)
alter table public.quotes add column if not exists artwork_id uuid references public.artworks (id) on delete set null;
alter table public.quotes add column if not exists project_type text;
alter table public.quotes add column if not exists delay text;
alter table public.quotes add column if not exists brief text;
alter table public.quotes add column if not exists status text not null default 'ouverte';
alter table public.quotes add column if not exists title text;
alter table public.quotes add column if not exists category text references public.categories (slug);
alter table public.quotes add column if not exists desired_price integer;
alter table public.quotes add column if not exists deadline date;
alter table public.quotes add column if not exists city text;
alter table public.quotes add column if not exists delivery_mode text;          -- main-propre | envoi | numerique
alter table public.quotes add column if not exists ref_images text[] not null default '{}';
alter table public.quotes add column if not exists is_public boolean not null default true;
alter table public.quotes add column if not exists chosen_artist_id uuid references public.profiles (id) on delete set null;
alter table public.quotes add column if not exists closed_at timestamptz;
-- L'ancien site utilisait le statut « nouvelle » : il compte comme « ouverte ».
alter table public.quotes alter column status set default 'ouverte';
-- Statuts : ceux de l'ancien site (nouvelle, acceptee, refusee) restent permis, le site en ligne continue de fonctionner.
alter table public.quotes drop constraint if exists quotes_status_check;
alter table public.quotes add constraint quotes_status_check
  check (status in ('nouvelle', 'acceptee', 'refusee', 'ouverte', 'artiste_trouve', 'fermee'));

create index if not exists quotes_public_idx on public.quotes (is_public, status, created_at desc);
create index if not exists quotes_client_idx on public.quotes (client_id);

alter table public.quotes enable row level security;
drop policy if exists "demandes publiques ou les miennes" on public.quotes;
create policy "demandes publiques ou les miennes" on public.quotes for select using (
  is_public or auth.uid() in (client_id, artist_id, chosen_artist_id)
);
drop policy if exists "le client publie" on public.quotes;
create policy "le client publie" on public.quotes for insert with check (auth.uid() = client_id);
drop policy if exists "le client modifie sa demande" on public.quotes;
create policy "le client modifie sa demande" on public.quotes for update using (auth.uid() = client_id);
drop policy if exists "le client supprime sa demande" on public.quotes;
create policy "le client supprime sa demande" on public.quotes for delete using (auth.uid() = client_id);

-- Le prix souhaité n'est visible qu'une fois connecté : les visiteurs (rôle anon) ne peuvent pas lire cette colonne.
revoke select on public.quotes from anon;
grant select (id, client_id, artist_id, artwork_id, project_type, delay, brief, status, created_at, title, category,
              deadline, city, delivery_mode, ref_images, is_public, chosen_artist_id, closed_at) on public.quotes to anon;
grant select on public.quotes to authenticated;

-- ── Offres confirmées : un artiste accepte le prix souhaité ──
create table if not exists public.quote_offers (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  artist_id uuid not null references public.profiles (id) on delete cascade,
  message text,
  status text not null default 'confirmee',     -- confirmee | choisie | non-retenue
  created_at timestamptz not null default now(),
  unique (quote_id, artist_id)
);
create index if not exists quote_offers_quote_idx on public.quote_offers (quote_id);

alter table public.quote_offers enable row level security;
drop policy if exists "offres visibles par le client et l'artiste" on public.quote_offers;
create policy "offres visibles par le client et l'artiste" on public.quote_offers for select using (
  auth.uid() = artist_id or auth.uid() = (select q.client_id from public.quotes q where q.id = quote_id)
);
drop policy if exists "l'artiste confirme" on public.quote_offers;
create policy "l'artiste confirme" on public.quote_offers for insert with check (
  auth.uid() = artist_id and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'artiste')
);
drop policy if exists "l'artiste retire son offre" on public.quote_offers;
create policy "l'artiste retire son offre" on public.quote_offers for delete using (auth.uid() = artist_id);

-- Nombre d'offres par demande (visible de tous sans révéler qui)
create or replace view public.quote_offer_counts with (security_invoker = false) as
  select quote_id, count(*)::int as nb_offres from public.quote_offers group by quote_id;
grant select on public.quote_offer_counts to anon, authenticated;
