-- 011 · Matériel à vendre (artistes), quantités, commande par message, demandes personnalisées privées.
--       Toutes les ventes passent par public.orders : le compteur « ventes » du profil les compte toutes. Rejouable.

-- ── 1. Matériel à vendre (réservé aux artistes) ──
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text,
  price integer check (price is null or price >= 0),
  images text[] not null default '{}',
  stock integer not null default 1 check (stock >= 0),
  condition text not null default 'neuf' check (condition in ('neuf', 'occasion')),
  city text,
  delivery_modes text[] not null default '{main-propre}',
  status text not null default 'disponible' check (status in ('disponible', 'vendu', 'retire')),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index if not exists materials_user_idx on public.materials (user_id, created_at desc);
create index if not exists materials_status_idx on public.materials (status, created_at desc);
alter table public.materials enable row level security;
grant select on public.materials to anon, authenticated;
grant insert, update, delete on public.materials to authenticated;
drop policy if exists "materiel lisible" on public.materials;
create policy "materiel lisible" on public.materials for select using (status <> 'retire' or auth.uid() = user_id);
drop policy if exists "l'artiste publie du materiel" on public.materials;
create policy "l'artiste publie du materiel" on public.materials for insert with check (
  auth.uid() = user_id and exists (select 1 from public.profiles where id = auth.uid() and role = 'artiste'));
drop policy if exists "l'artiste modifie son materiel" on public.materials;
create policy "l'artiste modifie son materiel" on public.materials for update using (auth.uid() = user_id);
drop policy if exists "l'artiste supprime son materiel" on public.materials;
create policy "l'artiste supprime son materiel" on public.materials for delete using (auth.uid() = user_id);

-- Les annonces « Matériel » de la Communauté deviennent des questions (le matériel a son propre onglet)
alter table public.posts drop constraint if exists posts_topic_check;
update public.posts set topic = 'question' where topic = 'materiel';
alter table public.posts add constraint posts_topic_check check (topic in ('devis', 'collaboration', 'question'));

-- ── 2. Œuvres : quantité disponible ──
alter table public.artworks add column if not exists stock integer not null default 1;
alter table public.artworks drop constraint if exists artworks_stock_check;
alter table public.artworks add constraint artworks_stock_check check (stock >= 0);

-- ── 3. Commandes : matériel, quantité, intitulé ──
alter table public.orders add column if not exists material_id uuid references public.materials (id) on delete set null;
alter table public.orders add column if not exists quantity integer not null default 1;
alter table public.orders add column if not exists title text;
alter table public.orders drop constraint if exists orders_quantity_check;
alter table public.orders add constraint orders_quantity_check check (quantity > 0);
alter table public.orders drop constraint if exists orders_kind_check;
alter table public.orders add constraint orders_kind_check check (kind in ('oeuvre', 'materiel', 'devis', 'message'));
update public.orders o set title = coalesce(o.title, (select a.title from public.artworks a where a.id = o.artwork_id), (select q.title from public.quotes q where q.id = o.quote_id))
 where o.title is null;

-- ── 4. Commander une œuvre ou du matériel, avec une quantité ──
create or replace function public.commander(objet text, cible uuid, quantite integer, mode text, ville text, mot text, paiement text)
returns uuid language plpgsql security definer set search_path = public as $$
declare vendeur uuid; titre text; prix integer; dispo integer; conv uuid; cmd uuid; q integer := greatest(1, coalesce(quantite, 1));
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if objet = 'oeuvre' then
    select user_id, title, price, stock into vendeur, titre, prix, dispo from public.artworks where id = cible and status = 'disponible';
  elsif objet = 'materiel' then
    select user_id, title, price, stock into vendeur, titre, prix, dispo from public.materials where id = cible and status = 'disponible';
  else
    raise exception 'Commande inconnue';
  end if;
  if vendeur is null then raise exception 'Plus disponible'; end if;
  if vendeur = auth.uid() then raise exception 'Vous ne pouvez pas commander votre propre annonce'; end if;
  if q > greatest(dispo, 1) then raise exception 'Il n''en reste que %', greatest(dispo, 1); end if;
  conv := public.ouvrir_conversation(vendeur, null, case when objet = 'oeuvre' then cible end);
  insert into public.orders (kind, artwork_id, material_id, client_id, artist_id, conversation_id, price, quantity, title, delivery_mode, city, note, payment_method)
    values (objet, case when objet = 'oeuvre' then cible end, case when objet = 'materiel' then cible end, auth.uid(), vendeur, conv,
            coalesce(prix, 0) * q, q, titre, mode, ville, mot, paiement)
    returning id into cmd;
  perform public.ecrire_evenement(conv, auth.uid(), 'commande',
    'Commande envoyée : ' || titre || case when q > 1 then ' × ' || q else '' end,
    jsonb_build_object('order_id', cmd, 'etape', 'envoyee', 'prix', coalesce(prix, 0) * q));
  return cmd;
end $$;
revoke execute on function public.commander(text, uuid, integer, text, text, text, text) from public, anon;
grant execute on function public.commander(text, uuid, integer, text, text, text, text) to authenticated;

-- L'ancienne fonction reste utilisable (quantité 1)
create or replace function public.commander_oeuvre(oeuvre uuid, mode text, ville text, mot text, paiement text)
returns uuid language sql security definer set search_path = public as $$
  select public.commander('oeuvre', oeuvre, 1, mode, ville, mot, paiement);
$$;

-- ── 5. Commande simple par message : le client la passe depuis la conversation, l'artiste la confirme ──
create or replace function public.commander_par_message(conv uuid, titre text, prix integer, quantite integer default 1, mot text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare vendeur uuid; cmd uuid; q integer := greatest(1, coalesce(quantite, 1)); t text := btrim(coalesce(titre, ''));
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if not public.est_membre(conv) then raise exception 'Conversation introuvable'; end if;
  if t = '' then raise exception 'Décrivez ce que vous commandez'; end if;
  if prix is null or prix < 0 then raise exception 'Indiquez le prix convenu'; end if;
  select m.user_id into vendeur from public.conversation_members m join public.profiles p on p.id = m.user_id
   where m.conversation_id = conv and m.user_id <> auth.uid() and p.role = 'artiste';
  if vendeur is null then raise exception 'On ne commande qu''à un artiste'; end if;
  insert into public.orders (kind, client_id, artist_id, conversation_id, price, quantity, title, note)
    values ('message', auth.uid(), vendeur, conv, prix * q, q, t, mot) returning id into cmd;
  perform public.ecrire_evenement(conv, auth.uid(), 'commande', 'Commande envoyée : ' || t || case when q > 1 then ' × ' || q else '' end,
    jsonb_build_object('order_id', cmd, 'etape', 'envoyee', 'prix', prix * q));
  return cmd;
end $$;
revoke execute on function public.commander_par_message(uuid, text, integer, integer, text) from public, anon;
grant execute on function public.commander_par_message(uuid, text, integer, integer, text) to authenticated;

-- ── 6. Avancer une commande : à la réception, le stock baisse (« vendu » quand il n'en reste plus) ──
create or replace function public.avancer_commande(commande uuid, etape text, montant integer default null)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders; moi uuid := auth.uid(); texte text;
begin
  select * into o from public.orders where id = commande and moi in (client_id, artist_id);
  if not found then raise exception 'Commande introuvable'; end if;

  if etape = 'confirmee' and moi = o.artist_id and o.status = 'envoyee' then
    update public.orders set status = 'confirmee', confirmed_at = now(), shipping_fee = montant where id = commande;
    texte := 'Commande confirmée' || case when montant is not null then ' · envoi ' || public.ar(montant) else '' end;
  elsif etape = 'acompte_paye' and moi = o.client_id and o.status = 'confirmee' then
    update public.orders set status = 'acompte_paye', deposit_paid_at = now(), deposit_amount = coalesce(montant, o.price / 2) where id = commande;
    texte := 'Acompte payé · ' || public.ar(coalesce(montant, o.price / 2));
  elsif etape = 'remise' and moi = o.artist_id and o.status in ('confirmee', 'acompte_paye') then
    update public.orders set status = 'remise', delivered_at = now() where id = commande;
    texte := case when o.kind = 'materiel' then 'Matériel remis' else 'Œuvre remise' end;
  elsif etape = 'terminee' and moi = o.client_id and o.status = 'remise' then
    update public.orders set status = 'terminee', received_at = now() where id = commande;
    if o.artwork_id is not null then
      update public.artworks set stock = greatest(stock - o.quantity, 0),
             status = case when stock - o.quantity <= 0 then 'vendue' else status end
       where id = o.artwork_id;
    end if;
    if o.material_id is not null then
      update public.materials set stock = greatest(stock - o.quantity, 0),
             status = case when stock - o.quantity <= 0 then 'vendu' else status end
       where id = o.material_id;
    end if;
    texte := 'Réception confirmée';
  elsif etape = 'annulee' and o.status in ('envoyee', 'confirmee', 'acompte_paye') then
    update public.orders set status = 'annulee' where id = commande;
    texte := 'Commande annulée';
  else
    raise exception 'Étape impossible';
  end if;

  if o.conversation_id is not null then
    perform public.ecrire_evenement(o.conversation_id, moi, 'evenement', texte, jsonb_build_object('order_id', commande, 'etape', etape));
  end if;
end $$;

-- ── 7. Commande personnalisée : la demande adressée à un artiste reste privée (message), hors Communauté ──
alter table public.quotes add column if not exists format text;
alter table public.quotes add column if not exists features text;
grant select (format, features) on public.quotes to anon;
-- Les demandes déjà adressées à un artiste précis quittent la Communauté (le déclencheur retire leur publication)
update public.quotes set is_public = false where artist_id is not null and is_public;
