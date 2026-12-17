-- 009 · Catégories ajoutées par les membres, modification / suppression des publications et des demandes,
--       publications enregistrées. Rejouable.

-- ── 1. Catégories ajoutées par les membres ──
alter table public.categories add column if not exists created_by uuid references public.profiles (id) on delete set null;
alter table public.categories add column if not exists created_at timestamptz not null default now();
-- « Autre » reste toujours en dernier ; les catégories des membres se rangent avant
update public.categories set position = 1000 where slug = 'autre';

-- Ajout d'une catégorie : nom propre, slug calculé, logo = icône du jeu (c-…, i-…) ou image déposée dans son dossier
create or replace function public.ajouter_categorie(nom text, icone text default 'c-autre')
returns public.categories language plpgsql security definer set search_path = public as $$
declare
  n text := btrim(regexp_replace(coalesce(nom, ''), '\s+', ' ', 'g'));
  s text;
  r public.categories;
begin
  if auth.uid() is null then raise exception 'Connectez-vous pour ajouter une catégorie'; end if;
  if char_length(n) < 2 or char_length(n) > 40 then raise exception 'Le nom de la catégorie doit faire entre 2 et 40 caractères'; end if;
  n := upper(left(n, 1)) || substr(n, 2);
  if icone is null or not (
       icone ~ '^[ci]-[a-z0-9-]{1,30}$'
       or (icone like 'https://%' and position(('/storage/v1/object/public/avatars/' || auth.uid()::text || '/') in icone) > 0)
     ) then
    raise exception 'Logo non valide';
  end if;

  -- Déjà là (même nom, sans tenir compte des majuscules) : on la renvoie
  select * into r from public.categories where lower(label) = lower(n);
  if found then return r; end if;

  if (select count(*) from public.categories where created_by = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Vous avez déjà ajouté 10 catégories aujourd''hui';
  end if;

  s := translate(lower(n), 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿœæ', 'aaaaaaceeeeiiiinooooouuuuyyoa');
  s := left(trim(both '-' from regexp_replace(s, '[^a-z0-9]+', '-', 'g')), 40);
  if s = '' then s := 'categorie'; end if;
  if exists (select 1 from public.categories where slug = s) then s := s || '-' || substr(md5(random()::text), 1, 4); end if;

  insert into public.categories (slug, label, icon, position, created_by)
  values (s, n, icone, 100 + (select count(*)::int from public.categories), auth.uid())
  returning * into r;
  return r;
end $$;
revoke execute on function public.ajouter_categorie(text, text) from public, anon;
grant execute on function public.ajouter_categorie(text, text) to authenticated;

-- ── 2. Modification et suppression ──
alter table public.posts add column if not exists edited_at timestamptz;
alter table public.quotes add column if not exists edited_at timestamptz;
-- Les visiteurs lisent les demandes colonne par colonne (003) : on leur ouvre aussi la date de modification
grant select (edited_at) on public.quotes to anon;

-- Une demande se supprime tant qu'aucun artiste n'a été choisi (sinon on la ferme)
drop policy if exists "le client supprime sa demande" on public.quotes;
create policy "le client supprime sa demande" on public.quotes for delete
  using (auth.uid() = client_id and chosen_artist_id is null);

-- La publication de la Communauté suit les modifications de sa demande
create or replace function public.suivre_demande_dans_communaute()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_public then
    update public.posts
       set title = coalesce(new.title, new.project_type), body = new.brief, edited_at = new.edited_at
     where quote_id = new.id;
    if not found then
      insert into public.posts (user_id, topic, title, body, quote_id)
      values (new.client_id, 'devis', coalesce(new.title, new.project_type), new.brief, new.id);
    end if;
  else
    delete from public.posts where quote_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists apres_modif_demande on public.quotes;
create trigger apres_modif_demande after update of title, brief, is_public, edited_at on public.quotes
  for each row execute function public.suivre_demande_dans_communaute();

-- ── 3. Publications enregistrées (privées : chacun ne voit que les siennes) ──
create table if not exists public.post_saves (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_saves_user_idx on public.post_saves (user_id, created_at desc);
alter table public.post_saves enable row level security;
grant select, insert, delete on public.post_saves to authenticated;
drop policy if exists "je vois mes enregistrements" on public.post_saves;
create policy "je vois mes enregistrements" on public.post_saves for select using (auth.uid() = user_id);
drop policy if exists "j'enregistre" on public.post_saves;
create policy "j'enregistre" on public.post_saves for insert with check (auth.uid() = user_id);
drop policy if exists "je retire" on public.post_saves;
create policy "je retire" on public.post_saves for delete using (auth.uid() = user_id);
