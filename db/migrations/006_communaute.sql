-- 006 · Communauté : publications (table existante « posts »), commentaires (« replies »), j'aime.
-- Une demande de devis publiée paraît aussi dans le fil (posts.quote_id).

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.posts add column if not exists topic text not null default 'autre';   -- devis | collaboration | materiel | tarifs | autre
alter table public.posts add column if not exists title text;
alter table public.posts add column if not exists body text;
alter table public.posts add column if not exists images text[] not null default '{}';
alter table public.posts add column if not exists quote_id uuid references public.quotes (id) on delete cascade;
create index if not exists posts_created_idx on public.posts (created_at desc);
-- Sujets : la nouvelle app utilise des identifiants en minuscules (et « devis »).
-- Les valeurs de l'ancien site (Collaboration, Matériel, Tarifs, Autre) restent permises pour qu'il continue de fonctionner,
-- et les publications existantes passent aux nouveaux identifiants.
alter table public.posts drop constraint if exists posts_topic_check;
update public.posts set topic = case topic when 'Collaboration' then 'collaboration' when 'Matériel' then 'materiel'
                                          when 'Tarifs' then 'tarifs' when 'Autre' then 'autre' else topic end;
alter table public.posts add constraint posts_topic_check
  check (topic in ('devis', 'collaboration', 'materiel', 'tarifs', 'autre', 'Collaboration', 'Matériel', 'Tarifs', 'Autre'));

create table if not exists public.replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.replies add column if not exists parent_id uuid references public.replies (id) on delete cascade;
create index if not exists replies_post_idx on public.replies (post_id, created_at);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create table if not exists public.reply_likes (
  reply_id uuid not null references public.replies (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (reply_id, user_id)
);

alter table public.posts enable row level security;
drop policy if exists "publications lisibles" on public.posts;
create policy "publications lisibles" on public.posts for select using (true);
drop policy if exists "je publie" on public.posts;
create policy "je publie" on public.posts for insert with check (auth.uid() = user_id);
drop policy if exists "je modifie ma publication" on public.posts;
create policy "je modifie ma publication" on public.posts for update using (auth.uid() = user_id);
drop policy if exists "je supprime ma publication" on public.posts;
create policy "je supprime ma publication" on public.posts for delete using (auth.uid() = user_id);

alter table public.replies enable row level security;
drop policy if exists "commentaires lisibles" on public.replies;
create policy "commentaires lisibles" on public.replies for select using (true);
drop policy if exists "je commente" on public.replies;
create policy "je commente" on public.replies for insert with check (auth.uid() = user_id);
drop policy if exists "je supprime mon commentaire" on public.replies;
create policy "je supprime mon commentaire" on public.replies for delete using (auth.uid() = user_id);

alter table public.post_likes enable row level security;
drop policy if exists "likes lisibles" on public.post_likes;
create policy "likes lisibles" on public.post_likes for select using (true);
drop policy if exists "j'aime" on public.post_likes;
create policy "j'aime" on public.post_likes for insert with check (auth.uid() = user_id);
drop policy if exists "je n'aime plus" on public.post_likes;
create policy "je n'aime plus" on public.post_likes for delete using (auth.uid() = user_id);

alter table public.reply_likes enable row level security;
drop policy if exists "likes commentaires lisibles" on public.reply_likes;
create policy "likes commentaires lisibles" on public.reply_likes for select using (true);
drop policy if exists "j'aime un commentaire" on public.reply_likes;
create policy "j'aime un commentaire" on public.reply_likes for insert with check (auth.uid() = user_id);
drop policy if exists "je n'aime plus ce commentaire" on public.reply_likes;
create policy "je n'aime plus ce commentaire" on public.reply_likes for delete using (auth.uid() = user_id);

-- Une demande de devis publique crée automatiquement sa publication dans la Communauté
create or replace function public.publier_demande_dans_communaute()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_public then
    insert into public.posts (user_id, topic, title, body, quote_id) values (new.client_id, 'devis', coalesce(new.title, new.project_type), new.brief, new.id);
  end if;
  return new;
end $$;
drop trigger if exists apres_demande on public.quotes;
create trigger apres_demande after insert on public.quotes for each row execute function public.publier_demande_dans_communaute();

-- Compteurs pour le fil
create or replace view public.post_stats as
  select p.id as post_id,
         (select count(*)::int from public.post_likes l where l.post_id = p.id) as nb_jaime,
         (select count(*)::int from public.replies r where r.post_id = p.id) as nb_commentaires
    from public.posts p;
grant select on public.post_stats to anon, authenticated;
