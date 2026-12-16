-- 007 · Avis (après réception confirmée), note en étoiles et nombre de ventes

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  artist_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  tags text[] not null default '{}',          -- « Très ressemblant », « Dans les délais »…
  comment text,
  photo_url text,
  artist_reply text,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists reviews_artist_idx on public.reviews (artist_id, created_at desc);

alter table public.reviews enable row level security;
drop policy if exists "avis lisibles" on public.reviews;
create policy "avis lisibles" on public.reviews for select using (true);
-- Écriture uniquement par les fonctions (avis vérifié = commande terminée)

create or replace function public.donner_avis(commande uuid, note integer, points text[], texte text, photo text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare o public.orders; aid uuid;
begin
  select * into o from public.orders where id = commande and client_id = auth.uid() and status = 'terminee';
  if not found then raise exception 'Avis possible seulement après réception confirmée'; end if;
  insert into public.reviews (order_id, artist_id, client_id, rating, tags, comment, photo_url)
    values (commande, o.artist_id, auth.uid(), note, coalesce(points, '{}'), texte, photo)
    on conflict (order_id) do update set rating = excluded.rating, tags = excluded.tags, comment = excluded.comment, photo_url = excluded.photo_url
    returning id into aid;
  return aid;
end $$;

create or replace function public.repondre_avis(avis uuid, texte text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.reviews set artist_reply = texte, replied_at = now() where id = avis and artist_id = auth.uid();
  if not found then raise exception 'Avis introuvable'; end if;
end $$;

grant execute on function public.donner_avis(uuid, integer, text[], text, text) to authenticated;
grant execute on function public.repondre_avis(uuid, text) to authenticated;

-- Note moyenne, nombre d'avis, nombre de ventes, par artiste
create or replace view public.artist_stats as
  select p.id as artist_id,
         round(avg(r.rating)::numeric, 1) as note,
         count(distinct r.id)::int as nb_avis,
         (select count(*)::int from public.orders o where o.artist_id = p.id and o.status = 'terminee') as nb_ventes
    from public.profiles p
    left join public.reviews r on r.artist_id = p.id
   where p.role = 'artiste'
   group by p.id;
grant select on public.artist_stats to anon, authenticated;
