-- 008 · Notifications sur toutes les actions (cloche + liste)

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,              -- message | offre | commande | jaime | commentaire | avis
  title text not null,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists "je vois mes notifications" on public.notifications;
create policy "je vois mes notifications" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "je les marque comme lues" on public.notifications;
create policy "je les marque comme lues" on public.notifications for update using (user_id = auth.uid());
drop policy if exists "je les supprime" on public.notifications;
create policy "je les supprime" on public.notifications for delete using (user_id = auth.uid());

create or replace function public.notifier(pour uuid, sorte text, titre text, lien text)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, link) select pour, sorte, titre, lien where pour is not null and pour <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid);
$$;
revoke execute on function public.notifier(uuid, text, text, text) from public, anon, authenticated;

create or replace function public.nom(uid uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce(full_name, 'Quelqu''un') from public.profiles where id = uid;
$$;

-- Nouveau message (texte, offre, étape de commande) → l'autre membre
create or replace function public.notif_message() returns trigger language plpgsql security definer set search_path = public as $$
declare m record;
begin
  for m in select user_id from public.conversation_members where conversation_id = new.conversation_id and user_id <> coalesce(new.sender_id, '00000000-0000-0000-0000-000000000000'::uuid) loop
    perform public.notifier(m.user_id,
      case new.kind when 'offre' then 'offre' when 'texte' then 'message' else 'commande' end,
      case new.kind
        when 'offre' then public.nom(new.sender_id) || ' a confirmé votre offre'
        when 'texte' then public.nom(new.sender_id) || ' vous a écrit'
        else public.nom(new.sender_id) || ' · ' || coalesce(new.body, 'commande mise à jour') end,
      '/messages/' || new.conversation_id);
  end loop;
  return new;
end $$;
drop trigger if exists notif_apres_message on public.messages;
create trigger notif_apres_message after insert on public.messages for each row execute function public.notif_message();

-- J'aime sur une publication → son auteur
create or replace function public.notif_jaime() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notifier((select user_id from public.posts where id = new.post_id), 'jaime', public.nom(new.user_id) || ' aime votre publication', '/communaute/' || new.post_id);
  return new;
end $$;
drop trigger if exists notif_apres_jaime on public.post_likes;
create trigger notif_apres_jaime after insert on public.post_likes for each row execute function public.notif_jaime();

-- Commentaire → l'auteur de la publication
create or replace function public.notif_commentaire() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notifier((select user_id from public.posts where id = new.post_id), 'commentaire', public.nom(new.user_id) || ' a commenté votre publication', '/communaute/' || new.post_id);
  return new;
end $$;
drop trigger if exists notif_apres_commentaire on public.replies;
create trigger notif_apres_commentaire after insert on public.replies for each row execute function public.notif_commentaire();

-- Avis reçu → l'artiste
create or replace function public.notif_avis() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notifier(new.artist_id, 'avis', public.nom(new.client_id) || ' vous a laissé ' || new.rating || ' étoile' || case when new.rating > 1 then 's' else '' end, '/artistes/' || new.artist_id || '#avis');
  return new;
end $$;
drop trigger if exists notif_apres_avis on public.reviews;
create trigger notif_apres_avis after insert on public.reviews for each row execute function public.notif_avis();

do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; when undefined_object then null; end $$;
