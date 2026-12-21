-- 010 · Un seul fil « Communauté » (Devis · Collaboration · Matériel · Question),
--       une seule conversation par duo, archivage et suppression « pour moi ». Rejouable.

-- ── 1. Publications : nouveaux sujets et champs propres à chaque sujet ──
alter table public.posts add column if not exists category text;     -- type d'art (Collaboration)
alter table public.posts add column if not exists city text;         -- ville (Collaboration, facultatif)
alter table public.posts add column if not exists price integer;     -- prix (Matériel, facultatif)
alter table public.posts add column if not exists sale_kind text;    -- 'vente' | 'recherche' (Matériel)
alter table public.posts drop constraint if exists posts_sale_kind_check;
alter table public.posts add constraint posts_sale_kind_check check (sale_kind is null or sale_kind in ('vente', 'recherche'));
alter table public.posts drop constraint if exists posts_price_check;
alter table public.posts add constraint posts_price_check check (price is null or price >= 0);

-- « Tarifs » et « Autre » deviennent des questions
alter table public.posts drop constraint if exists posts_topic_check;
update public.posts set topic = 'question' where topic in ('tarifs', 'autre', 'Tarifs', 'Autre');
update public.posts set topic = 'collaboration' where topic = 'Collaboration';
update public.posts set topic = 'materiel' where topic = 'Matériel';
alter table public.posts add constraint posts_topic_check check (topic in ('devis', 'collaboration', 'materiel', 'question'));

-- ── 2. Conversations : archivage et suppression propres à chaque membre ──
alter table public.conversation_members add column if not exists archived_at timestamptz;  -- archivée par moi
alter table public.conversation_members add column if not exists cleared_at timestamptz;   -- supprimée par moi : messages d'avant cachés
alter table public.conversation_members add column if not exists hidden boolean not null default false;

-- ── 3. Fusion des conversations en double (même duo) : on garde la plus ancienne, rien ne se perd ──
do $$
declare
  r record;
  garde uuid;
begin
  for r in
    select least(a.user_id::text, b.user_id::text)::uuid as u1, greatest(a.user_id::text, b.user_id::text)::uuid as u2,
           array_agg(a.conversation_id order by c.created_at) as convs
      from public.conversation_members a
      join public.conversation_members b on b.conversation_id = a.conversation_id and a.user_id < b.user_id
      join public.conversations c on c.id = a.conversation_id
     where (select count(*) from public.conversation_members m where m.conversation_id = a.conversation_id) = 2
     group by 1, 2
    having count(*) > 1
  loop
    garde := r.convs[1];
    update public.messages set conversation_id = garde where conversation_id = any (r.convs[2:]);
    update public.orders set conversation_id = garde where conversation_id = any (r.convs[2:]);
    update public.notifications n set link = '/messages/' || garde
     where n.link in (select '/messages/' || x from unnest(r.convs[2:]) x);
    -- Sujet le plus récent, date du dernier message, lecture la plus avancée de chacun
    update public.conversations c set
        last_message_at = (select max(last_message_at) from public.conversations where id = any (r.convs)),
        quote_id = coalesce((select quote_id from public.conversations where id = any (r.convs) and quote_id is not null order by last_message_at desc limit 1), c.quote_id),
        artwork_id = coalesce((select artwork_id from public.conversations where id = any (r.convs) and artwork_id is not null order by last_message_at desc limit 1), c.artwork_id)
     where c.id = garde;
    update public.conversation_members m set last_read_at = (
        select max(last_read_at) from public.conversation_members x where x.user_id = m.user_id and x.conversation_id = any (r.convs))
     where m.conversation_id = garde;
    delete from public.conversations where id = any (r.convs[2:]);
  end loop;
end $$;

-- ── 4. Ouvrir une conversation : toujours la même pour un duo, le sujet suit la dernière demande ──
create or replace function public.ouvrir_conversation(autre uuid, demande uuid default null, oeuvre uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare conv uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if autre = auth.uid() then raise exception 'Conversation avec soi-même impossible'; end if;
  -- Verrou sur le duo : deux clics simultanés ne créent pas deux conversations
  perform pg_advisory_xact_lock(hashtextextended(least(auth.uid()::text, autre::text) || greatest(auth.uid()::text, autre::text), 0));
  select c.id into conv from public.conversations c
    join public.conversation_members a on a.conversation_id = c.id and a.user_id = auth.uid()
    join public.conversation_members b on b.conversation_id = c.id and b.user_id = autre
   order by c.created_at
   limit 1;
  if conv is null then
    insert into public.conversations (quote_id, artwork_id) values (demande, oeuvre) returning id into conv;
    insert into public.conversation_members (conversation_id, user_id) values (conv, auth.uid()), (conv, autre);
  else
    if demande is not null or oeuvre is not null then
      update public.conversations set quote_id = coalesce(demande, quote_id), artwork_id = case when demande is not null then null else coalesce(oeuvre, artwork_id) end where id = conv;
    end if;
    -- Je reviens vers elle : elle réapparaît chez moi (les messages supprimés restent cachés)
    update public.conversation_members set hidden = false, archived_at = null where conversation_id = conv and user_id = auth.uid();
  end if;
  return conv;
end $$;

-- ── 5. Un nouveau message désarchive et fait réapparaître la conversation chez tous ──
create or replace function public.maj_dernier_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  update public.conversation_members set archived_at = null, hidden = false
   where conversation_id = new.conversation_id and (archived_at is not null or hidden);
  return new;
end $$;

-- ── 6. Les messages d'avant ma suppression me sont cachés (l'autre garde tout) ──
create or replace function public.message_visible(conv uuid, quand timestamptz)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversation_members m
     where m.conversation_id = conv and m.user_id = auth.uid() and (m.cleared_at is null or quand > m.cleared_at)
  );
$$;
drop policy if exists "je lis mes messages" on public.messages;
create policy "je lis mes messages" on public.messages for select using (public.message_visible(conversation_id, created_at));

-- Archiver, désarchiver, supprimer pour moi
create or replace function public.ranger_conversation(conv uuid, action text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if action = 'archiver' then
    update public.conversation_members set archived_at = now() where conversation_id = conv and user_id = auth.uid();
  elsif action = 'desarchiver' then
    update public.conversation_members set archived_at = null where conversation_id = conv and user_id = auth.uid();
  elsif action = 'supprimer' then
    update public.conversation_members set hidden = true, archived_at = null, cleared_at = now(), last_read_at = now()
     where conversation_id = conv and user_id = auth.uid();
  else
    raise exception 'Action inconnue';
  end if;
  if not found then raise exception 'Conversation introuvable'; end if;
end $$;
revoke execute on function public.ranger_conversation(uuid, text) from public, anon;
grant execute on function public.ranger_conversation(uuid, text) to authenticated;
