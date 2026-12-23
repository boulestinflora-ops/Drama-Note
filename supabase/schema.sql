-- =====================================================================
-- Drama notes · base de données (Supabase / PostgreSQL)
-- À coller UNE fois dans Supabase › SQL Editor › New query, puis « Run ».
-- On peut le relancer sans risque : il ne recrée que ce qui manque.
--
-- Principe de sécurité (Row Level Security) :
--   • tes notes (table notes) ne sont lisibles QUE par toi ;
--   • ce que tu « mets en commun » (table published) n'est lisible que
--     par les personnes qui partagent au moins un salon avec toi ;
--   • un pari n'est lisible que par celle qui parie et celle visée ;
--   • on rejoint un salon uniquement avec son code d'invitation.
-- =====================================================================

-- Outils de chiffrement (déjà présents sur Supabase, dans le schéma « extensions »).
create extension if not exists pgcrypto with schema extensions;

-- ---------- tables ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null default '' check (char_length(name) <= 40),
  consent_at  timestamptz,
  created_at  timestamptz not null default now()
);

create table if not exists public.salons (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 40),
  invite_code text not null unique,
  owner_id    uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.members (
  salon_id  uuid not null references public.salons(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (salon_id, user_id)
);
create index if not exists members_user_idx on public.members(user_id);

-- Tes notes, privées. « drama » garde une copie des infos TMDB (titre, affiche, épisodes…).
create table if not exists public.notes (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tmdb_id    integer not null check (tmdb_id > 0),
  drama      jsonb not null default '{}'::jsonb check (pg_column_size(drama) < 6000),
  crit       jsonb not null default '{}'::jsonb check (pg_column_size(crit) < 3000),
  global     numeric(3,1) check (global between 0 and 10),
  status     text check (status in ('vu','en_cours','pause','a_voir','abandon')),
  ep         integer check (ep between 0 and 5000),
  seen_at    timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, tmdb_id)
);

-- Ce que tu as mis en commun : une copie de tes notes, visible par tes salons.
create table if not exists public.published (
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tmdb_id      integer not null check (tmdb_id > 0),
  drama        jsonb not null default '{}'::jsonb check (pg_column_size(drama) < 6000),
  crit         jsonb not null default '{}'::jsonb check (pg_column_size(crit) < 3000),
  global       numeric(3,1) check (global between 0 and 10),
  published_at timestamptz not null default now(),
  primary key (user_id, tmdb_id)
);
create index if not exists published_tmdb_idx on public.published(tmdb_id);

-- Paris : « je pense que sa moyenne sera de 7,5 ». Une fois la carte retournée, le pari est figé.
create table if not exists public.guesses (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_id   uuid not null references auth.users(id) on delete cascade,
  tmdb_id     integer not null check (tmdb_id > 0),
  value       numeric(3,1) not null check (value between 0 and 10),
  revealed_at timestamptz,
  created_at  timestamptz not null default now(),
  primary key (user_id, target_id, tmdb_id),
  check (user_id <> target_id)
);
create index if not exists guesses_target_idx on public.guesses(target_id);

-- Réglages personnels : critères en plus, badges gagnés.
create table if not exists public.user_meta (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  extras     text[] not null default '{}' check (cardinality(extras) <= 30),
  badges     jsonb not null default '{}'::jsonb check (pg_column_size(badges) < 3000),
  updated_at timestamptz not null default now()
);

-- Tentatives pour rejoindre un salon (limite anti-devinette des codes).
create table if not exists public.join_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  at      timestamptz not null default now()
);
create index if not exists join_attempts_idx on public.join_attempts(user_id, at);

-- Clés de récupération : seule une empreinte (SHA-256) est gardée, jamais la clé elle-même.
create table if not exists public.recovery_keys (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  key_hash   text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.recover_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  at      timestamptz not null default now()
);

-- ---------- fonctions utilitaires (contournent la RLS de façon contrôlée) ----------
create or replace function public.my_salon_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select salon_id from public.members where user_id = auth.uid()
$$;

create or replace function public.shares_salon(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.members a join public.members b on a.salon_id = b.salon_id
    where a.user_id = auth.uid() and b.user_id = other)
$$;

-- ---------- RLS ----------
alter table public.profiles      enable row level security;
alter table public.salons        enable row level security;
alter table public.members       enable row level security;
alter table public.notes         enable row level security;
alter table public.published     enable row level security;
alter table public.guesses       enable row level security;
alter table public.user_meta     enable row level security;
alter table public.join_attempts enable row level security;   -- aucune règle : personne n'y accède directement
alter table public.recovery_keys    enable row level security;   -- idem
alter table public.recover_attempts enable row level security;   -- idem

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_salon(id));
drop policy if exists profiles_write on public.profiles;
create policy profiles_write on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());

drop policy if exists salons_read on public.salons;
create policy salons_read on public.salons for select to authenticated
  using (id in (select public.my_salon_ids()));
drop policy if exists salons_rename on public.salons;
create policy salons_rename on public.salons for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated
  using (salon_id in (select public.my_salon_ids()));
drop policy if exists members_leave on public.members;
create policy members_leave on public.members for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists notes_own on public.notes;
create policy notes_own on public.notes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists published_read on public.published;
create policy published_read on public.published for select to authenticated
  using (user_id = auth.uid() or public.shares_salon(user_id));
drop policy if exists published_write on public.published;
create policy published_write on public.published for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists published_update on public.published;
create policy published_update on public.published for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists published_delete on public.published;
create policy published_delete on public.published for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists guesses_read on public.guesses;
create policy guesses_read on public.guesses for select to authenticated
  using (user_id = auth.uid() or target_id = auth.uid());
drop policy if exists guesses_insert on public.guesses;
create policy guesses_insert on public.guesses for insert to authenticated
  with check (user_id = auth.uid() and public.shares_salon(target_id));
drop policy if exists guesses_update on public.guesses;
create policy guesses_update on public.guesses for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists guesses_delete on public.guesses;
create policy guesses_delete on public.guesses for delete to authenticated
  using (user_id = auth.uid() and revealed_at is null);

drop policy if exists meta_own on public.user_meta;
create policy meta_own on public.user_meta for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- déclencheurs ----------
-- Un profil vide est créé à l'inscription.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id) values (new.id) on conflict do nothing;
  insert into public.user_meta(user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Un pari retourné ne change plus, et une carte retournée ne se « dé-retourne » pas.
create or replace function public.guard_guess() returns trigger
language plpgsql as $$
begin
  if old.revealed_at is not null then
    if new.value <> old.value or new.revealed_at is distinct from old.revealed_at then
      raise exception 'Ce pari est déjà révélé : il ne peut plus changer.';
    end if;
  end if;
  if current_setting('dn.transfer', true) = 'on' and current_user not in ('authenticated', 'anon') then return new; end if;   -- transfert de compte (recover_account)
  if new.target_id <> old.target_id or new.tmdb_id <> old.tmdb_id then
    raise exception 'Pari invalide.';
  end if;
  return new;
end $$;
drop trigger if exists guesses_guard on public.guesses;
create trigger guesses_guard before update on public.guesses
  for each row execute function public.guard_guess();

-- Horodatage des modifications.
create or replace function public.touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists notes_touch on public.notes;
create trigger notes_touch before update on public.notes for each row execute function public.touch();
drop trigger if exists meta_touch on public.user_meta;
create trigger meta_touch before update on public.user_meta for each row execute function public.touch();

-- Quand la dernière personne quitte un salon, il disparaît ; si la créatrice part, une autre membre en hérite.
create or replace function public.after_leave() returns trigger
language plpgsql security definer set search_path = public as $$
declare nxt uuid;
begin
  select user_id into nxt from public.members where salon_id = old.salon_id order by joined_at limit 1;
  if nxt is null then
    delete from public.salons where id = old.salon_id;
  else
    update public.salons set owner_id = nxt where id = old.salon_id and (owner_id = old.user_id or owner_id is null);
  end if;
  return old;
end $$;
drop trigger if exists members_after_leave on public.members;
create trigger members_after_leave after delete on public.members
  for each row execute function public.after_leave();

-- ---------- actions (appelées par l'appli) ----------
create or replace function public.new_invite_code() returns text
language plpgsql volatile set search_path = public as $$
declare a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  loop
    c := '';
    for i in 1..7 loop c := c || substr(a, 1 + floor(random() * length(a))::int, 1); end loop;
    exit when not exists (select 1 from public.salons where invite_code = c);
  end loop;
  return c;
end $$;

create or replace function public.create_salon(p_name text) returns public.salons
language plpgsql security definer set search_path = public as $$
declare s public.salons;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  if (select count(*) from public.members where user_id = auth.uid()) >= 20 then
    raise exception 'Tu fais déjà partie de 20 salons.';
  end if;
  insert into public.salons(name, invite_code, owner_id)
    values (left(coalesce(nullif(trim(p_name), ''), 'Mon salon'), 40), public.new_invite_code(), auth.uid())
    returning * into s;
  insert into public.members(salon_id, user_id) values (s.id, auth.uid());
  return s;
end $$;

drop function if exists public.join_salon(text);
create or replace function public.join_salon(p_code text) returns public.salons
language plpgsql security definer set search_path = public as $$
declare s public.salons;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  if (select count(*) from public.join_attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 15 then
    raise exception 'Trop d''essais : réessaie dans une heure.';
  end if;
  insert into public.join_attempts(user_id) values (auth.uid());
  select * into s from public.salons where invite_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  -- Code inconnu : on renvoie « rien » au lieu d'une erreur, pour que la tentative reste comptée.
  if s.id is null then return null; end if;
  if exists (select 1 from public.members where salon_id = s.id and user_id = auth.uid()) then return s; end if;
  if (select count(*) from public.members where salon_id = s.id) >= 20 then raise exception 'Ce salon est complet (20 personnes).'; end if;
  if (select count(*) from public.members where user_id = auth.uid()) >= 20 then raise exception 'Tu fais déjà partie de 20 salons.'; end if;
  insert into public.members(salon_id, user_id) values (s.id, auth.uid());
  return s;
end $$;

create or replace function public.renew_invite_code(p_salon uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not exists (select 1 from public.salons where id = p_salon and owner_id = auth.uid()) then
    raise exception 'Seule la créatrice du salon peut changer le code.';
  end if;
  c := public.new_invite_code();
  update public.salons set invite_code = c where id = p_salon;
  return c;
end $$;

-- Droit à l'effacement (RGPD) : supprime le compte et TOUTES ses données (les tables suivent en cascade).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- comptes sans e-mail : clé de récupération ----------
-- Crée (ou remplace) la clé de récupération du compte et la renvoie UNE fois, en clair.
create or replace function public.new_recovery_key() returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea; k text := ''; i int;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  b := extensions.gen_random_bytes(16);
  for i in 0..15 loop k := k || substr(a, 1 + (get_byte(b, i) % 31), 1); end loop;
  insert into public.recovery_keys(user_id, key_hash) values (auth.uid(), encode(extensions.digest(k, 'sha256'), 'hex'))
    on conflict (user_id) do update set key_hash = excluded.key_hash, created_at = now();
  return substr(k,1,4) || '-' || substr(k,5,4) || '-' || substr(k,9,4) || '-' || substr(k,13,4);
end $$;

create or replace function public.has_recovery_key() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.recovery_keys where user_id = auth.uid())
$$;

-- Sur un nouvel appareil : la personne vient d'ouvrir un compte vide ; avec la bonne clé,
-- tout l'ancien compte (notes, salons, paris…) lui est transféré, et l'ancien est supprimé.
-- Renvoie false (sans erreur, pour que l'essai reste compté) si la clé est fausse.
create or replace function public.recover_account(p_key text) returns boolean
language plpgsql security definer set search_path = public, auth, extensions as $$
declare me uuid := auth.uid(); old uuid; k text;
begin
  if me is null then raise exception 'Connexion requise.'; end if;
  if (select count(*) from public.recover_attempts where user_id = me and at > now() - interval '1 hour') >= 10 then
    raise exception 'Trop d''essais : réessaie dans une heure.';
  end if;
  insert into public.recover_attempts(user_id) values (me);
  k := upper(regexp_replace(coalesce(p_key, ''), '[^A-Za-z0-9]', '', 'g'));
  select user_id into old from public.recovery_keys where key_hash = encode(extensions.digest(k, 'sha256'), 'hex');
  if old is null then return false; end if;
  if old = me then return true; end if;
  if exists (select 1 from public.notes where user_id = me) or exists (select 1 from public.members where user_id = me) then
    raise exception 'Ce navigateur a déjà son propre compte avec des notes : la clé ne peut s''utiliser que sur un compte tout neuf.';
  end if;
  perform set_config('dn.transfer', 'on', true);
  delete from public.profiles where id = me;
  delete from public.user_meta where user_id = me;
  delete from public.recover_attempts where user_id = me;
  update public.profiles      set id = me        where id = old;
  update public.user_meta     set user_id = me   where user_id = old;
  update public.notes         set user_id = me   where user_id = old;
  update public.published     set user_id = me   where user_id = old;
  update public.guesses       set user_id = me   where user_id = old;
  update public.guesses       set target_id = me where target_id = old;
  update public.members       set user_id = me   where user_id = old;
  update public.salons        set owner_id = me  where owner_id = old;
  update public.recovery_keys set user_id = me   where user_id = old;
  if to_regclass('public.shared_tiers') is not null then
    delete from public.shared_tiers where user_id = me;
    update public.shared_tiers set user_id = me where user_id = old;
  end if;
  delete from auth.users where id = old;
  return true;
end $$;

-- Qui peut appeler quoi.
revoke all on function public.my_salon_ids(), public.shares_salon(uuid), public.new_invite_code(),
  public.create_salon(text), public.join_salon(text), public.renew_invite_code(uuid), public.delete_my_account(),
  public.new_recovery_key(), public.has_recovery_key(), public.recover_account(text) from public, anon;
grant execute on function public.my_salon_ids(), public.shares_salon(uuid),
  public.create_salon(text), public.join_salon(text), public.renew_invite_code(uuid), public.delete_my_account(),
  public.new_recovery_key(), public.has_recovery_key(), public.recover_account(text) to authenticated;
revoke all on public.join_attempts, public.recovery_keys, public.recover_attempts from anon, authenticated;

-- =====================================================================
-- Version 2 (décembre 2026) : mode pari par salon, points figés, données en plus.
-- Tout ce qui suit peut être recollé sans risque.
-- =====================================================================
alter table public.salons    add column if not exists bet_mode boolean not null default true;
alter table public.guesses   alter column value drop not null;            -- « voir sans parier » : pas de valeur
alter table public.guesses   add column if not exists real   numeric(4,2);  -- sa moyenne au moment de la révélation
alter table public.guesses   add column if not exists points integer;       -- points figés à la révélation
alter table public.notes     add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.user_meta add column if not exists custom jsonb not null default '[]'::jsonb;  -- critères créés par soi
alter table public.user_meta add column if not exists tiers  jsonb not null default '{}'::jsonb;  -- tier list
alter table public.user_meta add column if not exists prefs  jsonb not null default '{}'::jsonb;  -- réglages divers
do $$ begin
  alter table public.notes add constraint notes_extra_size check (pg_column_size(extra) < 20000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.user_meta add constraint meta_v2_size check (pg_column_size(custom) < 6000 and pg_column_size(tiers) < 20000 and pg_column_size(prefs) < 4000);
exception when duplicate_object then null; end $$;

-- Tier lists mises en commun : visibles par les personnes qui partagent un salon avec toi.
create table if not exists public.shared_tiers (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  tiers      jsonb not null default '{}'::jsonb check (pg_column_size(tiers) < 20000),
  updated_at timestamptz not null default now()
);
alter table public.shared_tiers enable row level security;
drop policy if exists tiers_read on public.shared_tiers;
create policy tiers_read on public.shared_tiers for select to authenticated using (user_id = auth.uid() or public.shares_salon(user_id));
drop policy if exists tiers_write on public.shared_tiers;
create policy tiers_write on public.shared_tiers for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Moyenne d'une notation : les critères connus (de base et en plus) et les critères créés par soi (« c_… »).
create or replace function public.crit_avg(c jsonb) returns numeric
language sql immutable as $$
  select avg(value::text::numeric) from jsonb_each(coalesce(c, '{}'::jsonb))
  where jsonb_typeof(value) = 'number'
    and (key = any (array['fem','masc','romance','drame','humour','perso2','alchimie','action','longueur','fin',
                          'ost','mechant','seconds','couple2','scenario','rythme','accroche','suspense','emotion','realisation','decors','rewatch'])
         or key like 'c\_%')
$$;

-- Peut-on voir la note mise en commun de « author » pour ce drama ?
-- Oui si c'est la tienne ; sinon il faut partager un salon avec elle, et soit un salon commun a le mode pari coupé,
-- soit tu as déjà retourné la carte (avec ou sans pari).
create or replace function public.can_see_pub(author uuid, drama integer) returns boolean
language sql stable security definer set search_path = public as $$
  select author = auth.uid() or (
    public.shares_salon(author) and (
      exists (select 1 from public.members a join public.members b on a.salon_id = b.salon_id join public.salons s on s.id = a.salon_id
              where a.user_id = auth.uid() and b.user_id = author and not s.bet_mode)
      or exists (select 1 from public.guesses g where g.user_id = auth.uid() and g.target_id = author and g.tmdb_id = drama and g.revealed_at is not null)))
$$;
drop policy if exists published_read on public.published;
create policy published_read on public.published for select to authenticated
  using (public.can_see_pub(user_id, tmdb_id));

-- Liste des dramas mis en commun par tes salons, SANS les notes : sert à savoir quelles cartes sont à retourner.
create or replace function public.published_index() returns table (user_id uuid, tmdb_id integer, drama jsonb, published_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.tmdb_id, p.drama, p.published_at from public.published p
  where p.user_id = auth.uid() or public.shares_salon(p.user_id)
$$;

-- Retourner une carte : enregistre le pari (ou « sans pari » si p_value est vide), fige sa moyenne et les points.
create or replace function public.reveal(p_target uuid, p_tmdb integer, p_value numeric) returns public.guesses
language plpgsql security definer set search_path = public as $$
declare g public.guesses; r numeric;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  if p_target = auth.uid() or not public.shares_salon(p_target) then raise exception 'Pari invalide.'; end if;
  select * into g from public.guesses where user_id = auth.uid() and target_id = p_target and tmdb_id = p_tmdb;
  if g.revealed_at is not null then return g; end if;
  select coalesce(public.crit_avg(crit), global) into r from public.published where user_id = p_target and tmdb_id = p_tmdb;
  if r is null then raise exception 'Cette note n''est plus en commun.'; end if;
  if p_value is not null then
    if p_value < 0 or p_value > 10 then raise exception 'Pari invalide.'; end if;
    if not exists (select 1 from public.published where user_id = auth.uid() and tmdb_id = p_tmdb) then
      raise exception 'Mets d''abord tes propres notes en commun pour parier.';
    end if;
  end if;
  insert into public.guesses(user_id, target_id, tmdb_id, value, revealed_at, real, points)
  values (auth.uid(), p_target, p_tmdb, p_value, now(), round(r, 2),
          case when p_value is null then 0 else greatest(0, round(10 - abs(p_value - r) * 4))::int end)
  on conflict (user_id, target_id, tmdb_id) do update
    set value = excluded.value, revealed_at = excluded.revealed_at, real = excluded.real, points = excluded.points
  returning * into g;
  return g;
end $$;

-- Activer ou couper le mode pari d'un salon (toute membre du salon peut le faire).
create or replace function public.set_bet_mode(p_salon uuid, p_on boolean) returns public.salons
language plpgsql security definer set search_path = public as $$
declare s public.salons;
begin
  if not exists (select 1 from public.members where salon_id = p_salon and user_id = auth.uid()) then raise exception 'Salon introuvable.'; end if;
  update public.salons set bet_mode = p_on where id = p_salon returning * into s;
  return s;
end $$;

create or replace function public.dn_version() returns integer language sql immutable as $$ select 2 $$;

-- Les paris ne s'écrivent plus directement : uniquement par reveal() (le calcul des points se fait sur le serveur).
drop policy if exists guesses_insert on public.guesses;
drop policy if exists guesses_update on public.guesses;

-- Ménage : comptes anonymes abandonnés (jamais allés au bout du premier lancement) depuis plus de 7 jours.
create or replace function public.purge_abandoned_accounts() returns integer
language plpgsql security definer set search_path = public, auth as $$
declare n integer;
begin
  delete from auth.users u where u.created_at < now() - interval '7 days'
    and coalesce(u.is_anonymous, true)
    and not exists (select 1 from public.profiles p where p.id = u.id and p.consent_at is not null);
  get diagnostics n = row_count; return n;
end $$;
revoke all on function public.purge_abandoned_accounts() from public, anon, authenticated;
-- Si l'extension pg_cron est disponible, le ménage se fait tout seul chaque nuit à 4 h.
do $$ begin
  create extension if not exists pg_cron;
  perform cron.unschedule('dn-purge') where exists (select 1 from cron.job where jobname = 'dn-purge');
  perform cron.schedule('dn-purge', '0 4 * * *', 'select public.purge_abandoned_accounts()');
exception when others then raise notice 'Ménage automatique non programmé (pg_cron indisponible) : %', sqlerrm; end $$;

revoke all on function public.can_see_pub(uuid, integer), public.published_index(), public.reveal(uuid, integer, numeric),
  public.set_bet_mode(uuid, boolean) from public, anon;
grant execute on function public.can_see_pub(uuid, integer), public.published_index(), public.reveal(uuid, integer, numeric),
  public.set_bet_mode(uuid, boolean), public.dn_version(), public.crit_avg(jsonb) to authenticated;

-- =====================================================================
-- Version 3 (décembre 2026) : couper le mode pari demande l'accord de toutes les membres ;
-- tier lists des autres filtrées par le mode pari. Tout ce qui suit peut être recollé sans risque.
-- =====================================================================
-- Accords pour couper le mode pari : une ligne par membre qui a dit oui.
create table if not exists public.bet_votes (
  salon_id uuid not null references public.salons(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  voted_at timestamptz not null default now(),
  primary key (salon_id, user_id)
);
alter table public.bet_votes enable row level security;
drop policy if exists votes_read on public.bet_votes;
create policy votes_read on public.bet_votes for select to authenticated
  using (salon_id in (select public.my_salon_ids()));
-- Aucune écriture directe : tout passe par request_bet_off() et answer_bet_off().

-- Si toutes les membres actuelles ont dit oui, le mode pari est coupé et les votes effacés.
create or replace function public.bet_off_apply(p_salon uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.bet_votes where salon_id = p_salon)
     and not exists (select 1 from public.members m where m.salon_id = p_salon
                     and not exists (select 1 from public.bet_votes v where v.salon_id = p_salon and v.user_id = m.user_id)) then
    update public.salons set bet_mode = false where id = p_salon;
    delete from public.bet_votes where salon_id = p_salon;
  end if;
end $$;

-- Proposer (ou accepter) de couper le mode pari.
create or replace function public.request_bet_off(p_salon uuid) returns public.salons
language plpgsql security definer set search_path = public as $$
declare s public.salons;
begin
  if not exists (select 1 from public.members where salon_id = p_salon and user_id = auth.uid()) then raise exception 'Salon introuvable.'; end if;
  insert into public.bet_votes(salon_id, user_id) values (p_salon, auth.uid()) on conflict do nothing;
  perform public.bet_off_apply(p_salon);
  select * into s from public.salons where id = p_salon; return s;
end $$;

-- Répondre à une proposition : oui = un accord de plus ; non = la proposition est annulée pour tout le monde.
create or replace function public.answer_bet_off(p_salon uuid, p_yes boolean) returns public.salons
language plpgsql security definer set search_path = public as $$
declare s public.salons;
begin
  if not exists (select 1 from public.members where salon_id = p_salon and user_id = auth.uid()) then raise exception 'Salon introuvable.'; end if;
  if p_yes then return public.request_bet_off(p_salon); end if;
  delete from public.bet_votes where salon_id = p_salon;
  select * into s from public.salons where id = p_salon; return s;
end $$;

-- Activer le mode pari : immédiat (il protège tout le monde). Le couper : seulement par accord de toutes.
create or replace function public.set_bet_mode(p_salon uuid, p_on boolean) returns public.salons
language plpgsql security definer set search_path = public as $$
declare s public.salons;
begin
  if not exists (select 1 from public.members where salon_id = p_salon and user_id = auth.uid()) then raise exception 'Salon introuvable.'; end if;
  if not p_on then return public.request_bet_off(p_salon); end if;
  update public.salons set bet_mode = true where id = p_salon;
  delete from public.bet_votes where salon_id = p_salon;
  select * into s from public.salons where id = p_salon; return s;
end $$;

-- Quand une membre part, son vote part avec elle ; les autres ont peut-être alors toutes dit oui.
create or replace function public.after_leave_votes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.bet_votes where salon_id = old.salon_id and user_id = old.user_id;
  if exists (select 1 from public.salons where id = old.salon_id) then perform public.bet_off_apply(old.salon_id); end if;
  return old;
end $$;
drop trigger if exists members_after_leave_votes on public.members;
create trigger members_after_leave_votes after delete on public.members
  for each row execute function public.after_leave_votes();
-- Une nouvelle membre arrive : la proposition en cours doit aussi recueillir son accord (rien à faire, elle n'a pas voté).

-- Tier lists montrées aux salons : celle des autres ne montre que les dramas dont tu peux voir la note
-- (carte retournée, ou mode pari coupé dans un salon commun).
drop policy if exists tiers_read on public.shared_tiers;
create policy tiers_read on public.shared_tiers for select to authenticated using (user_id = auth.uid());
create or replace function public.visible_tiers() returns table (user_id uuid, tiers jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select t.user_id,
         case when t.user_id = auth.uid() then t.tiers
              else coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(t.tiers) e
                             where e.key ~ '^[0-9]+$' and public.can_see_pub(t.user_id, e.key::int)), '{}'::jsonb) end,
         t.updated_at
  from public.shared_tiers t
  where t.user_id = auth.uid() or public.shares_salon(t.user_id)
$$;

create or replace function public.dn_version() returns integer language sql immutable as $$ select 3 $$;
revoke all on function public.bet_off_apply(uuid) from public, anon, authenticated;
revoke all on function public.request_bet_off(uuid), public.answer_bet_off(uuid, boolean), public.visible_tiers() from public, anon;
grant execute on function public.request_bet_off(uuid), public.answer_bet_off(uuid, boolean), public.visible_tiers(),
  public.set_bet_mode(uuid, boolean), public.dn_version() to authenticated;

-- Petits durcissements signalés par l'outil de sécurité de Supabase (sans effet sur l'appli).
revoke execute on function public.after_leave(), public.after_leave_votes(), public.handle_new_user() from public, anon, authenticated;
alter function public.dn_version() set search_path = public;
alter function public.crit_avg(jsonb) set search_path = public;
alter function public.touch() set search_path = public;
alter function public.guard_guess() set search_path = public;
-- =====================================================================
-- Version 4 : code public de chaque compte (fixe), pour être ajouté·e à un salon
-- =====================================================================
create table if not exists public.user_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code    text not null unique
);
alter table public.user_codes enable row level security;
drop policy if exists codes_own on public.user_codes;
create policy codes_own on public.user_codes for select to authenticated using (user_id = auth.uid());

-- Qui a ajouté cette personne au salon (vide quand elle est entrée elle-même avec la clé).
alter table public.members add column if not exists added_by uuid references auth.users(id) on delete set null;

-- Mon code public : créé à la première demande, ne change jamais. 8 caractères (une clé de salon en a 7).
create or replace function public.my_code() returns text
language plpgsql security definer set search_path = public as $$
declare a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  select code into c from public.user_codes where user_id = auth.uid();
  if c is not null then return c; end if;
  loop
    c := '';
    for i in 1..8 loop c := c || substr(a, 1 + floor(random() * length(a))::int, 1); end loop;
    exit when not exists (select 1 from public.user_codes where code = c);
  end loop;
  insert into public.user_codes(user_id, code) values (auth.uid(), c) on conflict (user_id) do nothing;
  return (select code from public.user_codes where user_id = auth.uid());
end $$;

-- Ajouter quelqu'un à un de mes salons avec son code public. Renvoie son prénom, ou rien si le code est inconnu.
create or replace function public.add_member_by_code(p_salon uuid, p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare who uuid; nm text;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  if not exists (select 1 from public.members where salon_id = p_salon and user_id = auth.uid()) then
    raise exception 'Tu ne fais pas partie de ce salon.';
  end if;
  if (select count(*) from public.join_attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 15 then
    raise exception 'Trop d''essais : réessaie dans une heure.';
  end if;
  insert into public.join_attempts(user_id) values (auth.uid());
  select user_id into who from public.user_codes where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if who is null then return null; end if;
  select coalesce(nullif(name, ''), 'Ton ami·e') into nm from public.profiles where id = who;
  if exists (select 1 from public.members where salon_id = p_salon and user_id = who) then return nm; end if;
  if (select count(*) from public.members where salon_id = p_salon) >= 20 then raise exception 'Ce salon est complet (20 personnes).'; end if;
  if (select count(*) from public.members where user_id = who) >= 20 then raise exception 'Cette personne fait déjà partie de 20 salons.'; end if;
  insert into public.members(salon_id, user_id, added_by) values (p_salon, who, auth.uid());
  return coalesce(nm, 'Ton ami·e');
end $$;

revoke execute on function public.my_code(), public.add_member_by_code(uuid, text) from public, anon;
grant execute on function public.my_code(), public.add_member_by_code(uuid, text) to authenticated;
create or replace function public.dn_version() returns integer language sql immutable set search_path = public as $$ select 4 $$;


-- =====================================================================
-- Version 5 : la note d'ensemble compte en premier ; la moyenne des critères seulement s'il n'y en a pas.
-- =====================================================================
create or replace function public.reveal(p_target uuid, p_tmdb integer, p_value numeric) returns public.guesses
language plpgsql security definer set search_path = public as $$
declare g public.guesses; r numeric;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  if p_target = auth.uid() or not public.shares_salon(p_target) then raise exception 'Pari invalide.'; end if;
  select * into g from public.guesses where user_id = auth.uid() and target_id = p_target and tmdb_id = p_tmdb;
  if g.revealed_at is not null then return g; end if;
  select coalesce(global, public.crit_avg(crit)) into r from public.published where user_id = p_target and tmdb_id = p_tmdb;
  if r is null then raise exception 'Cette note n''est plus en commun.'; end if;
  if p_value is not null then
    if p_value < 0 or p_value > 10 then raise exception 'Pari invalide.'; end if;
    if not exists (select 1 from public.published where user_id = auth.uid() and tmdb_id = p_tmdb) then
      raise exception 'Mets d''abord tes propres notes en commun pour parier.';
    end if;
  end if;
  insert into public.guesses(user_id, target_id, tmdb_id, value, revealed_at, real, points)
  values (auth.uid(), p_target, p_tmdb, p_value, now(), round(r, 2),
          case when p_value is null then 0 else greatest(0, round(10 - abs(p_value - r) * 4))::int end)
  on conflict (user_id, target_id, tmdb_id) do update
    set value = excluded.value, revealed_at = excluded.revealed_at, real = excluded.real, points = excluded.points
  returning * into g;
  return g;
end $$;
create or replace function public.dn_version() returns integer language sql immutable set search_path = public as $$ select 5 $$;


-- =====================================================================
-- Version 6 : seule la moyenne des critères compte ; la note d'ensemble devient la « note perso », hors moyenne.
-- =====================================================================
create or replace function public.reveal(p_target uuid, p_tmdb integer, p_value numeric) returns public.guesses
language plpgsql security definer set search_path = public as $$
declare g public.guesses; r numeric;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  if p_target = auth.uid() or not public.shares_salon(p_target) then raise exception 'Pari invalide.'; end if;
  select * into g from public.guesses where user_id = auth.uid() and target_id = p_target and tmdb_id = p_tmdb;
  if g.revealed_at is not null then return g; end if;
  select public.crit_avg(crit) into r from public.published where user_id = p_target and tmdb_id = p_tmdb;
  if r is null then raise exception 'Cette note n''est plus en commun (ou n''a pas encore de critère noté).'; end if;
  if p_value is not null then
    if p_value < 0 or p_value > 10 then raise exception 'Pari invalide.'; end if;
    if not exists (select 1 from public.published where user_id = auth.uid() and tmdb_id = p_tmdb) then
      raise exception 'Mets d''abord tes propres notes en commun pour parier.';
    end if;
  end if;
  insert into public.guesses(user_id, target_id, tmdb_id, value, revealed_at, real, points)
  values (auth.uid(), p_target, p_tmdb, p_value, now(), round(r, 2),
          case when p_value is null then 0 else greatest(0, round(10 - abs(p_value - r) * 4))::int end)
  on conflict (user_id, target_id, tmdb_id) do update
    set value = excluded.value, revealed_at = excluded.revealed_at, real = excluded.real, points = excluded.points
  returning * into g;
  return g;
end $$;
create or replace function public.dn_version() returns integer language sql immutable set search_path = public as $$ select 6 $$;


-- =====================================================================
-- Version 7 : « la course » — où j'en suis dans mes dramas en cours, partagé (si je le veux) avec mes salons.
-- Une ligne n'existe que si la personne a choisi de partager sa progression.
-- =====================================================================
create table if not exists public.progress (
  user_id    uuid not null references auth.users(id) on delete cascade,
  tmdb_id    integer not null,
  ep         integer not null default 0 check (ep >= 0 and ep <= 2000),
  total      integer check (total is null or (total >= 0 and total <= 2000)),
  title      text check (char_length(title) <= 200),
  poster     text check (char_length(poster) <= 200),
  updated_at timestamptz not null default now(),
  primary key (user_id, tmdb_id)
);
alter table public.progress enable row level security;
drop policy if exists progress_read on public.progress;
create policy progress_read on public.progress for select to authenticated using (user_id = auth.uid() or public.shares_salon(user_id));
drop policy if exists progress_ins on public.progress;
create policy progress_ins on public.progress for insert to authenticated with check (user_id = auth.uid());
drop policy if exists progress_upd on public.progress;
create policy progress_upd on public.progress for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists progress_del on public.progress;
create policy progress_del on public.progress for delete to authenticated using (user_id = auth.uid());
-- au plus 100 dramas en cours partagés par personne
create or replace function public.progress_cap() returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from public.progress where user_id = new.user_id) >= 100 then raise exception 'Trop de dramas en cours partagés.'; end if;
  return new;
end $$;
drop trigger if exists progress_cap on public.progress;
create trigger progress_cap before insert on public.progress for each row execute function public.progress_cap();
revoke execute on function public.progress_cap() from public, anon, authenticated;
create or replace function public.dn_version() returns integer language sql immutable set search_path = public as $$ select 7 $$;


-- =====================================================================
-- Version 8 : gestion d'un salon (couleur, retirer quelqu'un) et podium du salon.
-- =====================================================================
alter table public.salons add column if not exists color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$');

-- La créatrice d'un salon peut en retirer une membre (jamais elle-même : pour ça, « Quitter »).
create or replace function public.remove_member(p_salon uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  if not exists (select 1 from public.salons where id = p_salon and owner_id = auth.uid()) then raise exception 'Seule la personne qui a créé le salon peut retirer quelqu''un.'; end if;
  if p_user = auth.uid() then raise exception 'Pour partir, utilise « Quitter le salon ».'; end if;
  delete from public.members where salon_id = p_salon and user_id = p_user;
end $$;

-- Podium du salon : pour chaque membre, ses points au jeu (contre les membres de ce salon), ses cartes retournées,
-- ses « pile juste » et le nombre de dramas mis en commun. Aucune note n'en sort.
create or replace function public.salon_podium(p_salon uuid)
returns table(user_id uuid, points integer, cards integer, perfect integer, shared integer)
language sql stable security definer set search_path = public as $$
  with m as (select mm.user_id from public.members mm where mm.salon_id = p_salon
             and exists (select 1 from public.members me where me.salon_id = p_salon and me.user_id = auth.uid()))
  select m.user_id,
    coalesce((select sum(g.points) from public.guesses g where g.user_id = m.user_id and g.revealed_at is not null and g.value is not null and g.target_id in (select user_id from m)), 0)::int,
    coalesce((select count(*) from public.guesses g where g.user_id = m.user_id and g.revealed_at is not null and g.target_id in (select user_id from m)), 0)::int,
    coalesce((select count(*) from public.guesses g where g.user_id = m.user_id and g.points = 10 and g.value is not null and g.target_id in (select user_id from m)), 0)::int,
    coalesce((select count(*) from public.published p where p.user_id = m.user_id), 0)::int
  from m;
$$;

revoke execute on function public.remove_member(uuid, uuid), public.salon_podium(uuid) from public, anon;
grant execute on function public.remove_member(uuid, uuid), public.salon_podium(uuid) to authenticated;
create or replace function public.dn_version() returns integer language sql immutable set search_path = public as $$ select 8 $$;

-- =====================================================================
-- Version 9 (décembre 2026) : vérifier une clé de salon avant l'inscription ; journal des erreurs de l'appli.
-- Tout ce qui suit peut être recollé sans risque.
-- =====================================================================
-- Vérifie une clé sans rejoindre : renvoie le nom du salon, ou rien. Compte comme un essai (15 par heure).
create or replace function public.check_salon(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  if (select count(*) from public.join_attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 15 then
    raise exception 'Trop d''essais : réessaie dans une heure.';
  end if;
  insert into public.join_attempts(user_id) values (auth.uid());
  select name into n from public.salons where invite_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  return n;
end $$;
revoke all on function public.check_salon(text) from public, anon;
grant execute on function public.check_salon(text) to authenticated;

-- Journal des erreurs : l'appli y écrit ses plantages (message, endroit, navigateur). Personne ne le lit depuis l'appli.
create table if not exists public.client_errors (
  id      bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  at      timestamptz not null default now(),
  msg     text not null check (length(msg) <= 500),
  src     text check (length(src) <= 300),
  ua      text check (length(ua) <= 200),
  ver     text check (length(ver) <= 20)
);
create index if not exists client_errors_user_at on public.client_errors(user_id, at);
alter table public.client_errors enable row level security;
drop policy if exists errors_insert on public.client_errors;
create policy errors_insert on public.client_errors for insert to authenticated with check (user_id = (select auth.uid()));
revoke all on public.client_errors from anon;
revoke select, update, delete on public.client_errors from authenticated;
-- Au plus 30 erreurs par personne et par heure : au-delà, on les ignore sans rien casser.
create or replace function public.client_errors_cap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.client_errors where user_id = new.user_id and at > now() - interval '1 hour') >= 30 then return null; end if;
  return new;
end $$;
drop trigger if exists client_errors_cap on public.client_errors;
revoke all on function public.client_errors_cap() from public, anon, authenticated;
create trigger client_errors_cap before insert on public.client_errors for each row execute function public.client_errors_cap();
-- Les erreurs de plus de 90 jours sont effacées chaque nuit.
do $$ begin
  perform cron.unschedule('dn-errors-purge') where exists (select 1 from cron.job where jobname = 'dn-errors-purge');
  perform cron.schedule('dn-errors-purge', '15 4 * * *', 'delete from public.client_errors where at < now() - interval ''90 days''');
exception when others then raise notice 'Ménage des erreurs non programmé (pg_cron indisponible) : %', sqlerrm; end $$;

create or replace function public.dn_version() returns integer language sql immutable set search_path = public as $$ select 9 $$;

-- =====================================================================
-- Version 10 (décembre 2026) : comptage anonyme de l'usage ; règles d'accès plus rapides pour 1000 personnes.
-- Tout ce qui suit peut être recollé sans risque.
-- =====================================================================
-- Usage : une ligne par personne et par jour d'ouverture (ni heure, ni écran, ni note). Effacé au bout de 13 mois.
create table if not exists public.daily_opens (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day     date not null default current_date,
  primary key (user_id, day)
);
alter table public.daily_opens enable row level security;
revoke all on public.daily_opens from anon, authenticated;
create or replace function public.mark_open() returns void
language sql security definer set search_path = public as $$
  insert into public.daily_opens(user_id, day) select auth.uid(), current_date where auth.uid() is not null
  on conflict do nothing;
$$;
revoke all on function public.mark_open() from public, anon;
grant execute on function public.mark_open() to authenticated;
-- Pour Flora (tableau de bord Supabase › SQL) : personnes actives par jour, et nouvelles inscriptions.
create or replace view public.usage_daily with (security_invoker = true) as
  select d.day, count(*) as actifs,
         count(*) filter (where d.day = (select min(x.day) from public.daily_opens x where x.user_id = d.user_id)) as nouveaux
  from public.daily_opens d group by d.day order by d.day desc;
revoke all on public.usage_daily from anon, authenticated;
do $$ begin
  perform cron.unschedule('dn-usage-purge') where exists (select 1 from cron.job where jobname = 'dn-usage-purge');
  perform cron.schedule('dn-usage-purge', '30 4 * * *', 'delete from public.daily_opens where day < current_date - interval ''13 months''');
exception when others then raise notice 'Ménage de l''usage non programmé : %', sqlerrm; end $$;

-- Règles d'accès : auth.uid() calculé une fois par requête au lieu d'une fois par ligne (même sens, plus rapide).
do $$
declare p record; q text; w text;
begin
  for p in select schemaname, tablename, policyname, qual, with_check from pg_policies where schemaname = 'public' loop
    q := p.qual; w := p.with_check;
    if coalesce(q, '') ~ 'auth\.uid\(\)' and coalesce(q, '') !~ 'SELECT auth\.uid\(\)' then q := replace(q, 'auth.uid()', '(select auth.uid())'); else q := null; end if;
    if coalesce(w, '') ~ 'auth\.uid\(\)' and coalesce(w, '') !~ 'SELECT auth\.uid\(\)' then w := replace(w, 'auth.uid()', '(select auth.uid())'); else w := null; end if;
    if q is not null then execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, q); end if;
    if w is not null then execute format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, w); end if;
  end loop;
end $$;
-- Index manquants sur des liens entre tables.
create index if not exists bet_votes_user_idx on public.bet_votes(user_id);
create index if not exists members_added_by_idx on public.members(added_by);
create index if not exists recover_attempts_user_idx on public.recover_attempts(user_id);
create index if not exists salons_owner_idx on public.salons(owner_id);

create or replace function public.dn_version() returns integer language sql immutable set search_path = public as $$ select 10 $$;

-- =====================================================================
-- Version 11 (décembre 2026) : n'enregistrer que ce qui a changé dans une fiche.
-- Deux téléphones sur le même compte ne s'écrasent plus : chaque critère, champ ou épisode modifié est fusionné.
-- =====================================================================
create or replace function public.patch_note(p_tmdb integer, p jsonb) returns public.notes
language plpgsql security invoker set search_path = public as $$
declare r public.notes;
begin
  update public.notes n set
    crit    = case when p ? 'crit' then jsonb_strip_nulls(n.crit || (p->'crit')) else n.crit end,
    drama   = case when p ? 'drama' then p->'drama' else n.drama end,
    global  = case when p ? 'global' then (p->>'global')::numeric else n.global end,
    status  = case when p ? 'status' then p->>'status' else n.status end,
    ep      = case when p ? 'ep' then (p->>'ep')::integer else n.ep end,
    seen_at = case when p ? 'seen_at' then (p->>'seen_at')::timestamptz else n.seen_at end,
    extra   = case when p ? 'extra' then jsonb_strip_nulls(
                (coalesce(n.extra, '{}'::jsonb) || ((p->'extra') - 'eps'))
                || case when (p->'extra') ? 'eps'
                        then jsonb_build_object('eps', coalesce(n.extra->'eps', '{}'::jsonb) || (p->'extra'->'eps'))
                        else '{}'::jsonb end)
              else n.extra end
  where n.user_id = auth.uid() and n.tmdb_id = p_tmdb
  returning * into r;
  return r;
end $$;
revoke all on function public.patch_note(integer, jsonb) from public, anon;
grant execute on function public.patch_note(integer, jsonb) to authenticated;

create or replace function public.dn_version() returns integer language sql immutable set search_path = public as $$ select 11 $$;

-- =====================================================================
-- Version 12 (décembre 2026) : univers Animés et Séries — leurs critères comptent dans la moyenne (cartes du salon).
-- =====================================================================
create or replace function public.crit_avg(c jsonb) returns numeric
language sql immutable set search_path = public as $$
  select avg(value::text::numeric) from jsonb_each(coalesce(c, '{}'::jsonb))
  where jsonb_typeof(value) = 'number'
    and (key = any (array['fem','masc','romance','drame','humour','perso2','alchimie','action','longueur','fin',
                          'ost','mechant','seconds','couple2','scenario','rythme','accroche','suspense','emotion','realisation','decors','rewatch',
                          'histoire','persos','animation','combats','musique','univers','jeu','dialogues'])
         or key like 'c\_%')
$$;
create or replace function public.dn_version() returns integer language sql immutable set search_path = public as $$ select 12 $$;
