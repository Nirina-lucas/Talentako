-- 004 · Messagerie privée client ↔ artiste (réservée aux membres connectés)
-- Le suivi d'une commande (acompte, remise, réception, avis) se passe DANS la conversation :
-- les étapes y apparaissent comme des messages de type « evenement ».

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid references public.quotes (id) on delete set null,
  artwork_id uuid references public.artworks (id) on delete set null,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user_idx on public.conversation_members (user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  kind text not null default 'texte',        -- texte | evenement | offre | commande
  body text,
  image_url text,
  meta jsonb not null default '{}'::jsonb,   -- ex. { "order_id": "…", "etape": "remise" }
  created_at timestamptz not null default now()
);
create index if not exists messages_conv_idx on public.messages (conversation_id, created_at);

-- Appartenance (sans récursion de RLS)
create or replace function public.est_membre(conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members m where m.conversation_id = conv and m.user_id = auth.uid());
$$;

alter table public.conversations enable row level security;
drop policy if exists "je vois mes conversations" on public.conversations;
create policy "je vois mes conversations" on public.conversations for select using (public.est_membre(id));

alter table public.conversation_members enable row level security;
drop policy if exists "je vois les membres de mes conversations" on public.conversation_members;
create policy "je vois les membres de mes conversations" on public.conversation_members for select using (public.est_membre(conversation_id));
drop policy if exists "je marque comme lu" on public.conversation_members;
create policy "je marque comme lu" on public.conversation_members for update using (user_id = auth.uid());

alter table public.messages enable row level security;
drop policy if exists "je lis mes messages" on public.messages;
create policy "je lis mes messages" on public.messages for select using (public.est_membre(conversation_id));
drop policy if exists "j'écris dans mes conversations" on public.messages;
create policy "j'écris dans mes conversations" on public.messages for insert with check (
  public.est_membre(conversation_id) and sender_id = auth.uid() and kind = 'texte'
);

-- Ouvrir (ou retrouver) la conversation entre moi et une autre personne, à propos d'une demande ou d'une œuvre
create or replace function public.ouvrir_conversation(autre uuid, demande uuid default null, oeuvre uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare conv uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if autre = auth.uid() then raise exception 'Conversation avec soi-même impossible'; end if;
  select c.id into conv from public.conversations c
    join public.conversation_members a on a.conversation_id = c.id and a.user_id = auth.uid()
    join public.conversation_members b on b.conversation_id = c.id and b.user_id = autre
   where c.quote_id is not distinct from demande and c.artwork_id is not distinct from oeuvre
   limit 1;
  if conv is null then
    insert into public.conversations (quote_id, artwork_id) values (demande, oeuvre) returning id into conv;
    insert into public.conversation_members (conversation_id, user_id) values (conv, auth.uid()), (conv, autre);
  end if;
  return conv;
end $$;

-- Message système (événements de commande, offres) : écrit par les fonctions, pas par les utilisateurs
create or replace function public.ecrire_evenement(conv uuid, auteur uuid, sorte text, texte text, infos jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare mid uuid;
begin
  insert into public.messages (conversation_id, sender_id, kind, body, meta) values (conv, auteur, sorte, texte, infos) returning id into mid;
  return mid;
end $$;
revoke execute on function public.ecrire_evenement(uuid, uuid, text, text, jsonb) from public, anon, authenticated;

-- Date du dernier message, pour trier la liste
create or replace function public.maj_dernier_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  update public.conversation_members set last_read_at = new.created_at where conversation_id = new.conversation_id and user_id = new.sender_id;
  return new;
end $$;
drop trigger if exists apres_message on public.messages;
create trigger apres_message after insert on public.messages for each row execute function public.maj_dernier_message();

-- Temps réel pour la messagerie
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; when undefined_object then null; end $$;
