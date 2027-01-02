-- ============================================================================
-- BLUE LOCK // EGO ARENA — Supabase Multi-Account, Cloud Save, Admin & PvP Schema
-- Run this migration once in the Supabase SQL Editor (or via `supabase db push`).
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Sequence for auto-assigned Account Nos (BL-10001, BL-10002, ...)
create sequence if not exists public.account_no_seq start 10001 increment 1;

-- 2. User Profiles (identity, role, status)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  account_no text not null unique,
  display_name text not null,
  role text not null default 'USER' check (role in ('USER', 'DEV')),
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'BANNED')),
  ban_reason text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

create unique index if not exists profiles_account_no_lower_idx
  on public.profiles (lower(account_no));

-- 3. Cloud Save per Account
create table if not exists public.player_saves (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  save_data jsonb not null default '{}'::jsonb,
  gems integer not null default 5000,
  training_data integer not null default 2500,
  pity_count integer not null default 0,
  owned_card_count integer not null default 11,
  matches_won integer not null default 0,
  total_pulls integer not null default 0,
  team_ovr integer not null default 50,
  updated_at timestamptz not null default now()
);

-- 4. Public Non-Sensitive Squad Snapshot (for Async PvP Arena & Leaderboard)
create table if not exists public.public_squads (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  account_no text not null,
  display_name text not null,
  is_dev boolean not null default false,
  formation text not null default '4-3-3',
  lineup text[] not null default array[
    'iemon_n','gagamaru_n','raichi_n','kuon_n','igarashi_n',
    'chigiri_n','imamura_n','bachira_n','naruhaya_n','isagi_n','kunigami_n'
  ],
  card_stars jsonb not null default '{}'::jsonb,
  team_ovr integer not null default 50,
  pvp_rating integer not null default 1000,
  pvp_wins integer not null default 0,
  pvp_losses integer not null default 0,
  pvp_draws integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists public_squads_rating_idx
  on public.public_squads (pvp_rating desc, team_ovr desc);

-- 5. Async PvP Match History Ledger
create table if not exists public.pvp_matches (
  id uuid primary key default gen_random_uuid(),
  attacker_id uuid not null references public.profiles (id) on delete cascade,
  defender_id uuid not null references public.profiles (id) on delete cascade,
  attacker_account_no text not null,
  defender_account_no text not null,
  attacker_score integer not null check (attacker_score >= 0),
  defender_score integer not null check (defender_score >= 0),
  winner text not null check (winner in ('ATTACKER', 'DEFENDER', 'DRAW')),
  rating_delta integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists pvp_matches_attacker_idx on public.pvp_matches (attacker_id, created_at desc);
create index if not exists pvp_matches_defender_idx on public.pvp_matches (defender_id, created_at desc);

-- 6. Admin Audit Log (DEV-only readable, written by SECURITY DEFINER RPCs / Edge Functions)
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles (id) on delete set null,
  admin_account_no text not null,
  target_user_id uuid references public.profiles (id) on delete set null,
  target_account_no text,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_logs_created_idx
  on public.admin_audit_logs (created_at desc);

-- ============================================================================
-- HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

create or replace function public.is_dev()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'DEV'
      and status = 'ACTIVE'
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'ACTIVE'
  );
$$;

-- Auto-create profile, starter save & public squad row when a new auth user signs up
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account_no text;
  v_display_name text;
begin
  v_account_no := upper(
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'account_no'), ''),
      'BL-' || nextval('public.account_no_seq')::text
    )
  );
  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    v_account_no
  );

  insert into public.profiles (id, account_no, display_name, role, status)
  values (new.id, v_account_no, v_display_name, 'USER', 'ACTIVE')
  on conflict (id) do nothing;

  insert into public.player_saves (user_id, save_data, gems, training_data, owned_card_count)
  values (new.id, '{}'::jsonb, 5000, 2500, 11)
  on conflict (user_id) do nothing;

  insert into public.public_squads (user_id, account_no, display_name, is_dev)
  values (new.id, v_account_no, v_display_name, false)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Protect sensitive columns on public.profiles from self-escalation by non-DEV users
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow service_role (auth.uid() is null) and active DEV accounts
  if auth.uid() is not null and not public.is_dev() then
    if new.role is distinct from old.role
      or new.status is distinct from old.status
      or new.ban_reason is distinct from old.ban_reason
      or new.account_no is distinct from old.account_no then
      raise exception 'Permission denied: only DEV accounts may change role, status, or account_no';
    end if;
  end if;

  -- Keep public_squads mirror synced when display_name / role changes
  update public.public_squads
  set
    display_name = new.display_name,
    is_dev = (new.role = 'DEV'),
    updated_at = now()
  where user_id = new.id;

  return new;
end;
$$;

drop trigger if exists trg_guard_profile_update on public.profiles;
create trigger trg_guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Enforce that non-DEV accounts can NEVER persist devMode = true inside save_data
create or replace function public.guard_player_save_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  select role into v_role from public.profiles where id = new.user_id;
  if coalesce(v_role, 'USER') <> 'DEV' and new.save_data is not null then
    new.save_data := jsonb_set(new.save_data, '{devMode}', 'false'::jsonb, true);
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_player_save_write on public.player_saves;
create trigger trg_guard_player_save_write
  before insert or update on public.player_saves
  for each row execute function public.guard_player_save_write();

-- Prevent users from tampering with their own PvP rating / W-L directly
create or replace function public.guard_public_squad_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and current_setting('app.pvp_settlement', true) is distinct from 'on'
     and not public.is_dev() then
    new.pvp_rating := old.pvp_rating;
    new.pvp_wins := old.pvp_wins;
    new.pvp_losses := old.pvp_losses;
    new.pvp_draws := old.pvp_draws;
    new.is_dev := old.is_dev;
    new.account_no := old.account_no;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_public_squad_update on public.public_squads;
create trigger trg_guard_public_squad_update
  before update on public.public_squads
  for each row execute function public.guard_public_squad_update();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.player_saves enable row level security;
alter table public.public_squads enable row level security;
alter table public.pvp_matches enable row level security;
alter table public.admin_audit_logs enable row level security;

-- profiles policies
drop policy if exists "profiles_select_own_or_dev" on public.profiles;
create policy "profiles_select_own_or_dev"
  on public.profiles for select
  using (auth.uid() = id or public.is_dev());

drop policy if exists "profiles_update_own_or_dev" on public.profiles;
create policy "profiles_update_own_or_dev"
  on public.profiles for update
  using (auth.uid() = id or public.is_dev())
  with check (auth.uid() = id or public.is_dev());

-- player_saves policies
drop policy if exists "player_saves_select_own_or_dev" on public.player_saves;
create policy "player_saves_select_own_or_dev"
  on public.player_saves for select
  using (auth.uid() = user_id or public.is_dev());

drop policy if exists "player_saves_insert_own_active" on public.player_saves;
create policy "player_saves_insert_own_active"
  on public.player_saves for insert
  with check ((auth.uid() = user_id and public.is_active_user()) or public.is_dev());

drop policy if exists "player_saves_update_own_active" on public.player_saves;
create policy "player_saves_update_own_active"
  on public.player_saves for update
  using ((auth.uid() = user_id and public.is_active_user()) or public.is_dev())
  with check ((auth.uid() = user_id and public.is_active_user()) or public.is_dev());

-- Safe helper so public_squads RLS can check ACTIVE status without exposing private profiles rows
create or replace function public.is_profile_active(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = p_user_id
      and status = 'ACTIVE'
  );
$$;

grant execute on function public.is_profile_active(uuid) to authenticated;

-- public_squads policies
drop policy if exists "public_squads_select_authenticated" on public.public_squads;
create policy "public_squads_select_authenticated"
  on public.public_squads for select
  to authenticated
  using (public.is_profile_active(user_id) or public.is_dev());

drop policy if exists "public_squads_upsert_own" on public.public_squads;
create policy "public_squads_upsert_own"
  on public.public_squads for insert
  with check (auth.uid() = user_id and public.is_active_user());

drop policy if exists "public_squads_update_own" on public.public_squads;
create policy "public_squads_update_own"
  on public.public_squads for update
  using ((auth.uid() = user_id and public.is_active_user()) or public.is_dev())
  with check ((auth.uid() = user_id and public.is_active_user()) or public.is_dev());

-- pvp_matches policies
drop policy if exists "pvp_matches_select_participant_or_dev" on public.pvp_matches;
create policy "pvp_matches_select_participant_or_dev"
  on public.pvp_matches for select
  to authenticated
  using (attacker_id = auth.uid() or defender_id = auth.uid() or public.is_dev());

-- admin_audit_logs policies
drop policy if exists "admin_audit_logs_dev_select" on public.admin_audit_logs;
create policy "admin_audit_logs_dev_select"
  on public.admin_audit_logs for select
  to authenticated
  using (public.is_dev());

-- ============================================================================
-- PUBLIC & PLAYER RPC FUNCTIONS
-- ============================================================================

create or replace function public.generate_next_account_no()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_candidate text;
begin
  loop
    v_candidate := 'BL-' || nextval('public.account_no_seq')::text;
    exit when not exists (
      select 1 from public.profiles where lower(account_no) = lower(v_candidate)
    );
  end loop;
  return v_candidate;
end;
$$;

grant execute on function public.generate_next_account_no() to anon, authenticated;

create or replace function public.check_account_no_available(p_account_no text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1
    from public.profiles
    where lower(account_no) = lower(trim(p_account_no))
  );
$$;

grant execute on function public.check_account_no_available(text) to anon, authenticated;

create or replace function public.record_pvp_match(
  p_defender_id uuid,
  p_attacker_score integer,
  p_defender_score integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attacker_id uuid := auth.uid();
  v_att public.public_squads%rowtype;
  v_def public.public_squads%rowtype;
  v_expected double precision;
  v_actual double precision;
  v_delta integer;
  v_winner text;
  v_gem_reward integer;
begin
  if v_attacker_id is null or not public.is_active_user() then
    raise exception 'Authentication required';
  end if;

  if v_attacker_id = p_defender_id then
    raise exception 'Cannot challenge your own squad';
  end if;

  select * into v_att from public.public_squads where user_id = v_attacker_id;
  select * into v_def from public.public_squads where user_id = p_defender_id;

  if v_att.user_id is null or v_def.user_id is null then
    raise exception 'Squad record not found';
  end if;

  if p_attacker_score > p_defender_score then
    v_winner := 'ATTACKER';
    v_actual := 1.0;
    v_gem_reward := 350;
  elsif p_attacker_score < p_defender_score then
    v_winner := 'DEFENDER';
    v_actual := 0.0;
    v_gem_reward := 100;
  else
    v_winner := 'DRAW';
    v_actual := 0.5;
    v_gem_reward := 180;
  end if;

  -- Standard ELO rating delta (K = 32), clamped to floor 100
  v_expected := 1.0 / (1.0 + power(10.0, (v_def.pvp_rating - v_att.pvp_rating)::double precision / 400.0));
  v_delta := round(32.0 * (v_actual - v_expected))::integer;

  perform set_config('app.pvp_settlement', 'on', true);

  update public.public_squads
  set
    pvp_rating = greatest(100, pvp_rating + v_delta),
    pvp_wins = pvp_wins + case when v_winner = 'ATTACKER' then 1 else 0 end,
    pvp_losses = pvp_losses + case when v_winner = 'DEFENDER' then 1 else 0 end,
    pvp_draws = pvp_draws + case when v_winner = 'DRAW' then 1 else 0 end,
    updated_at = now()
  where user_id = v_attacker_id;

  update public.public_squads
  set
    pvp_rating = greatest(100, pvp_rating - round(v_delta * 0.5)::integer),
    pvp_wins = pvp_wins + case when v_winner = 'DEFENDER' then 1 else 0 end,
    pvp_losses = pvp_losses + case when v_winner = 'ATTACKER' then 1 else 0 end,
    pvp_draws = pvp_draws + case when v_winner = 'DRAW' then 1 else 0 end,
    updated_at = now()
  where user_id = p_defender_id;

  insert into public.pvp_matches (
    attacker_id,
    defender_id,
    attacker_account_no,
    defender_account_no,
    attacker_score,
    defender_score,
    winner,
    rating_delta
  )
  values (
    v_attacker_id,
    p_defender_id,
    v_att.account_no,
    v_def.account_no,
    greatest(0, p_attacker_score),
    greatest(0, p_defender_score),
    v_winner,
    v_delta
  );

  return jsonb_build_object(
    'winner', v_winner,
    'ratingDelta', v_delta,
    'newRating', greatest(100, v_att.pvp_rating + v_delta),
    'gemReward', v_gem_reward
  );
end;
$$;

grant execute on function public.record_pvp_match(uuid, integer, integer) to authenticated;

-- ============================================================================
-- DEV-ONLY ADMIN RPC FUNCTIONS (FOR /admin ACCOUNT MANAGEMENT PLATFORM)
-- ============================================================================

create or replace function public.admin_get_dashboard_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_dev() then
    raise exception 'DEV clearance required';
  end if;

  return jsonb_build_object(
    'totalAccounts', (select count(*) from public.profiles),
    'active7d', (select count(*) from public.profiles where last_login_at >= now() - interval '7 days'),
    'devAccounts', (select count(*) from public.profiles where role = 'DEV'),
    'bannedAccounts', (select count(*) from public.profiles where status = 'BANNED'),
    'totalPvpMatches', (select count(*) from public.pvp_matches),
    'totalScoutPulls', (select coalesce(sum(total_pulls), 0) from public.player_saves)
  );
end;
$$;

grant execute on function public.admin_get_dashboard_stats() to authenticated;

create or replace function public.admin_list_accounts(
  p_search text default '',
  p_role text default 'ALL',
  p_status text default 'ALL',
  p_sort text default 'newest',
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_offset integer := greatest(0, (greatest(1, p_page) - 1) * greatest(1, least(100, p_page_size)));
  v_limit integer := greatest(1, least(100, p_page_size));
  v_search text := trim(coalesce(p_search, ''));
  v_total bigint;
  v_rows jsonb;
begin
  if not public.is_dev() then
    raise exception 'DEV clearance required';
  end if;

  select count(*) into v_total
  from public.profiles p
  where (v_search = '' or p.account_no ilike '%' || v_search || '%' or p.display_name ilike '%' || v_search || '%')
    and (p_role = 'ALL' or p.role = p_role)
    and (p_status = 'ALL' or p.status = p_status);

  select coalesce(jsonb_agg(row_obj), '[]'::jsonb) into v_rows
  from (
    select jsonb_build_object(
      'id', p.id,
      'accountNo', p.account_no,
      'displayName', p.display_name,
      'role', p.role,
      'status', p.status,
      'banReason', p.ban_reason,
      'createdAt', p.created_at,
      'lastLoginAt', p.last_login_at,
      'gems', coalesce(s.gems, 5000),
      'trainingData', coalesce(s.training_data, 2500),
      'pityCount', coalesce(s.pity_count, 0),
      'ownedCardCount', coalesce(s.owned_card_count, 11),
      'matchesWon', coalesce(s.matches_won, 0),
      'totalPulls', coalesce(s.total_pulls, 0),
      'teamOvr', coalesce(sq.team_ovr, s.team_ovr, 50),
      'pvpRating', coalesce(sq.pvp_rating, 1000),
      'pvpWins', coalesce(sq.pvp_wins, 0),
      'pvpLosses', coalesce(sq.pvp_losses, 0)
    ) as row_obj
    from public.profiles p
    left join public.player_saves s on s.user_id = p.id
    left join public.public_squads sq on sq.user_id = p.id
    where (v_search = '' or p.account_no ilike '%' || v_search || '%' or p.display_name ilike '%' || v_search || '%')
      and (p_role = 'ALL' or p.role = p_role)
      and (p_status = 'ALL' or p.status = p_status)
    order by
      case when p_sort = 'newest' then extract(epoch from p.created_at) end desc,
      case when p_sort = 'last_login' then extract(epoch from p.last_login_at) end desc,
      case when p_sort = 'gems' then coalesce(s.gems, 0) end desc,
      case when p_sort = 'ovr' then coalesce(sq.team_ovr, 0) end desc,
      case when p_sort = 'pvp_rating' then coalesce(sq.pvp_rating, 1000) end desc,
      case when p_sort = 'wins' then coalesce(s.matches_won, 0) end desc,
      p.created_at desc
    limit v_limit offset v_offset
  ) sub;

  return jsonb_build_object(
    'total', v_total,
    'page', greatest(1, p_page),
    'pageSize', v_limit,
    'accounts', v_rows
  );
end;
$$;

grant execute on function public.admin_list_accounts(text, text, text, text, integer, integer) to authenticated;

create or replace function public.admin_get_account_detail(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not public.is_dev() then
    raise exception 'DEV clearance required';
  end if;

  select jsonb_build_object(
    'id', p.id,
    'accountNo', p.account_no,
    'displayName', p.display_name,
    'role', p.role,
    'status', p.status,
    'banReason', p.ban_reason,
    'createdAt', p.created_at,
    'lastLoginAt', p.last_login_at,
    'gems', coalesce(s.gems, 5000),
    'trainingData', coalesce(s.training_data, 2500),
    'pityCount', coalesce(s.pity_count, 0),
    'ownedCardCount', coalesce(s.owned_card_count, 11),
    'matchesWon', coalesce(s.matches_won, 0),
    'totalPulls', coalesce(s.total_pulls, 0),
    'teamOvr', coalesce(sq.team_ovr, s.team_ovr, 50),
    'pvpRating', coalesce(sq.pvp_rating, 1000),
    'pvpWins', coalesce(sq.pvp_wins, 0),
    'pvpLosses', coalesce(sq.pvp_losses, 0),
    'pvpDraws', coalesce(sq.pvp_draws, 0),
    'saveData', coalesce(s.save_data, '{}'::jsonb),
    'updatedAt', s.updated_at
  ) into v_result
  from public.profiles p
  left join public.player_saves s on s.user_id = p.id
  left join public.public_squads sq on sq.user_id = p.id
  where p.id = p_user_id;

  return v_result;
end;
$$;

grant execute on function public.admin_get_account_detail(uuid) to authenticated;

create or replace function public.admin_update_account_profile(
  p_user_id uuid,
  p_display_name text,
  p_role text,
  p_status text,
  p_ban_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_acc text;
  v_target public.profiles%rowtype;
begin
  if not public.is_dev() then
    raise exception 'DEV clearance required';
  end if;

  if p_role not in ('USER', 'DEV') then
    raise exception 'Invalid role';
  end if;
  if p_status not in ('ACTIVE', 'BANNED') then
    raise exception 'Invalid status';
  end if;

  if p_user_id = auth.uid() and (p_role <> 'DEV' or p_status <> 'ACTIVE') then
    raise exception 'Cannot demote or ban your own DEV account';
  end if;

  select account_no into v_admin_acc from public.profiles where id = auth.uid();
  select * into v_target from public.profiles where id = p_user_id;
  if v_target.id is null then
    raise exception 'Target account not found';
  end if;

  update public.profiles
  set
    display_name = coalesce(nullif(trim(p_display_name), ''), display_name),
    role = p_role,
    status = p_status,
    ban_reason = case when p_status = 'BANNED' then nullif(trim(coalesce(p_ban_reason, '')), '') else null end
  where id = p_user_id;

  -- If demoted from DEV to USER, clear devMode flag in save_data immediately
  if p_role = 'USER' then
    update public.player_saves
    set save_data = jsonb_set(coalesce(save_data, '{}'::jsonb), '{devMode}', 'false'::jsonb, true)
    where user_id = p_user_id;
  end if;

  insert into public.admin_audit_logs (admin_id, admin_account_no, target_user_id, target_account_no, action, details)
  values (
    auth.uid(),
    coalesce(v_admin_acc, 'DEV'),
    p_user_id,
    v_target.account_no,
    'UPDATE_PROFILE',
    jsonb_build_object(
      'before', jsonb_build_object('displayName', v_target.display_name, 'role', v_target.role, 'status', v_target.status),
      'after', jsonb_build_object('displayName', p_display_name, 'role', p_role, 'status', p_status, 'banReason', p_ban_reason)
    )
  );

  return public.admin_get_account_detail(p_user_id);
end;
$$;

grant execute on function public.admin_update_account_profile(uuid, text, text, text, text) to authenticated;

create or replace function public.admin_update_account_save(
  p_user_id uuid,
  p_save_data jsonb,
  p_gems integer,
  p_training_data integer,
  p_pity_count integer,
  p_owned_card_count integer,
  p_team_ovr integer default null,
  p_pvp_rating integer default null,
  p_action_label text default 'UPDATE_SAVE'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_acc text;
  v_target_acc text;
begin
  if not public.is_dev() then
    raise exception 'DEV clearance required';
  end if;

  select account_no into v_admin_acc from public.profiles where id = auth.uid();
  select account_no into v_target_acc from public.profiles where id = p_user_id;
  if v_target_acc is null then
    raise exception 'Target account not found';
  end if;

  insert into public.player_saves (
    user_id, save_data, gems, training_data, pity_count, owned_card_count, team_ovr, updated_at
  )
  values (
    p_user_id,
    coalesce(p_save_data, '{}'::jsonb),
    greatest(0, p_gems),
    greatest(0, p_training_data),
    greatest(0, p_pity_count),
    greatest(0, p_owned_card_count),
    coalesce(p_team_ovr, 50),
    now()
  )
  on conflict (user_id) do update set
    save_data = excluded.save_data,
    gems = excluded.gems,
    training_data = excluded.training_data,
    pity_count = excluded.pity_count,
    owned_card_count = excluded.owned_card_count,
    team_ovr = coalesce(p_team_ovr, player_saves.team_ovr),
    updated_at = now();

  if p_pvp_rating is not null or p_team_ovr is not null then
    perform set_config('app.pvp_settlement', 'on', true);
    update public.public_squads
    set
      pvp_rating = coalesce(greatest(100, p_pvp_rating), pvp_rating),
      team_ovr = coalesce(p_team_ovr, team_ovr),
      updated_at = now()
    where user_id = p_user_id;
  end if;

  insert into public.admin_audit_logs (admin_id, admin_account_no, target_user_id, target_account_no, action, details)
  values (
    auth.uid(),
    coalesce(v_admin_acc, 'DEV'),
    p_user_id,
    v_target_acc,
    coalesce(nullif(p_action_label, ''), 'UPDATE_SAVE'),
    jsonb_build_object(
      'gems', greatest(0, p_gems),
      'trainingData', greatest(0, p_training_data),
      'pityCount', greatest(0, p_pity_count),
      'ownedCardCount', greatest(0, p_owned_card_count),
      'pvpRating', p_pvp_rating
    )
  );

  return public.admin_get_account_detail(p_user_id);
end;
$$;

grant execute on function public.admin_update_account_save(uuid, jsonb, integer, integer, integer, integer, integer, integer, text) to authenticated;

create or replace function public.admin_list_audit_logs(
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows jsonb;
begin
  if not public.is_dev() then
    raise exception 'DEV clearance required';
  end if;

  select coalesce(jsonb_agg(row_obj), '[]'::jsonb) into v_rows
  from (
    select jsonb_build_object(
      'id', l.id,
      'adminAccountNo', l.admin_account_no,
      'targetAccountNo', l.target_account_no,
      'action', l.action,
      'details', l.details,
      'createdAt', l.created_at
    ) as row_obj
    from public.admin_audit_logs l
    order by l.created_at desc
    limit greatest(1, least(200, p_limit))
    offset greatest(0, p_offset)
  ) sub;

  return v_rows;
end;
$$;

grant execute on function public.admin_list_audit_logs(integer, integer) to authenticated;
