-- 005 · Commandes : achat d'une œuvre ou artiste choisi sur une demande de devis.
-- Étapes (toujours visibles dans la conversation) :
--   envoyee → confirmee → acompte_paye → remise → terminee   (ou annulee)
-- Paiement direct à l'artiste (MVola, Orange Money, Airtel Money) : la plateforme ne garde pas l'argent,
-- elle enregistre seulement les étapes déclarées par chacun.

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  kind text not null,                                  -- oeuvre | devis
  artwork_id uuid references public.artworks (id) on delete set null,
  quote_id uuid references public.quotes (id) on delete set null,
  client_id uuid not null references public.profiles (id) on delete cascade,
  artist_id uuid not null references public.profiles (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete set null,
  price integer not null,
  shipping_fee integer,
  deposit_amount integer,
  delivery_mode text,
  city text,
  note text,
  payment_method text,                                 -- mvola | orange-money | airtel-money
  status text not null default 'envoyee',
  confirmed_at timestamptz,
  deposit_paid_at timestamptz,
  delivered_at timestamptz,
  received_at timestamptz,
  created_at timestamptz not null default now(),
  constraint orders_status_check check (status in ('envoyee', 'confirmee', 'acompte_paye', 'remise', 'terminee', 'annulee'))
);
create index if not exists orders_client_idx on public.orders (client_id, created_at desc);
create index if not exists orders_artist_idx on public.orders (artist_id, created_at desc);

alter table public.orders enable row level security;
drop policy if exists "les deux parties voient la commande" on public.orders;
create policy "les deux parties voient la commande" on public.orders for select using (auth.uid() in (client_id, artist_id));
-- Pas d'insert ni d'update direct : tout passe par les fonctions ci-dessous, qui vérifient qui fait quoi.

-- Montant lisible : 250000 → « 250 000 Ar »
create or replace function public.ar(n integer) returns text language sql immutable as $$
  select replace(to_char(coalesce(n, 0), 'FM999,999,999'), ',', ' ') || ' Ar';
$$;

-- ── Commander une œuvre publiée ──
create or replace function public.commander_oeuvre(oeuvre uuid, mode text, ville text, mot text, paiement text)
returns uuid language plpgsql security definer set search_path = public as $$
declare a public.artworks; conv uuid; cmd uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into a from public.artworks where id = oeuvre and status = 'disponible';
  if not found then raise exception 'Œuvre indisponible'; end if;
  if a.user_id = auth.uid() then raise exception 'Vous ne pouvez pas commander votre propre œuvre'; end if;
  conv := public.ouvrir_conversation(a.user_id, null, oeuvre);
  insert into public.orders (kind, artwork_id, client_id, artist_id, conversation_id, price, delivery_mode, city, note, payment_method)
    values ('oeuvre', oeuvre, auth.uid(), a.user_id, conv, coalesce(a.price, 0), mode, ville, mot, paiement) returning id into cmd;
  perform public.ecrire_evenement(conv, auth.uid(), 'commande', 'Commande envoyée : ' || a.title,
    jsonb_build_object('order_id', cmd, 'etape', 'envoyee', 'prix', a.price));
  return cmd;
end $$;

-- ── L'artiste confirme une demande de devis (accepte le prix souhaité) ──
create or replace function public.confirmer_offre(demande uuid, mot text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare q public.quotes; conv uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'artiste') then raise exception 'Réservé aux artistes'; end if;
  select * into q from public.quotes where id = demande and status in ('ouverte', 'nouvelle');
  if not found then raise exception 'Demande fermée'; end if;
  insert into public.quote_offers (quote_id, artist_id, message) values (demande, auth.uid(), mot)
    on conflict (quote_id, artist_id) do update set message = excluded.message;
  conv := public.ouvrir_conversation(q.client_id, demande, null);
  perform public.ecrire_evenement(conv, auth.uid(), 'offre', coalesce(mot, 'J''accepte votre prix souhaité.'),
    jsonb_build_object('quote_id', demande, 'prix', q.desired_price));
  return conv;
end $$;

-- ── Le client choisit un artiste parmi ceux qui ont confirmé ──
create or replace function public.choisir_artiste(demande uuid, artiste uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare q public.quotes; conv uuid; cmd uuid;
begin
  select * into q from public.quotes where id = demande and client_id = auth.uid();
  if not found then raise exception 'Demande introuvable'; end if;
  if q.status not in ('ouverte', 'nouvelle') then raise exception 'Un artiste a déjà été choisi'; end if;
  if not exists (select 1 from public.quote_offers where quote_id = demande and artist_id = artiste) then raise exception 'Cet artiste n''a pas confirmé'; end if;
  update public.quotes set status = 'artiste_trouve', chosen_artist_id = artiste where id = demande;
  update public.quote_offers set status = case when artist_id = artiste then 'choisie' else 'non-retenue' end where quote_id = demande;
  conv := public.ouvrir_conversation(artiste, demande, null);
  insert into public.orders (kind, quote_id, client_id, artist_id, conversation_id, price, delivery_mode, city, status, confirmed_at)
    values ('devis', demande, auth.uid(), artiste, conv, coalesce(q.desired_price, 0), q.delivery_mode, q.city, 'confirmee', now())
    returning id into cmd;
  perform public.ecrire_evenement(conv, auth.uid(), 'evenement', 'Artiste choisi · ' || public.ar(q.desired_price),
    jsonb_build_object('order_id', cmd, 'etape', 'confirmee'));
  return cmd;
end $$;

-- ── Faire avancer une commande : chacun ne peut faire que les étapes qui le concernent ──
--   artiste : confirmer (commande d'œuvre), remise ;  client : acompte payé, réception ;  les deux : annuler (avant remise)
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
    texte := 'Œuvre remise';
  elsif etape = 'terminee' and moi = o.client_id and o.status = 'remise' then
    update public.orders set status = 'terminee', received_at = now() where id = commande;
    if o.artwork_id is not null then update public.artworks set status = 'vendue' where id = o.artwork_id; end if;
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

grant execute on function public.commander_oeuvre(uuid, text, text, text, text) to authenticated;
grant execute on function public.confirmer_offre(uuid, text) to authenticated;
grant execute on function public.choisir_artiste(uuid, uuid) to authenticated;
grant execute on function public.avancer_commande(uuid, text, integer) to authenticated;
grant execute on function public.ouvrir_conversation(uuid, uuid, uuid) to authenticated;
