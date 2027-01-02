-- Fix RLS policy on public.public_squads so normal USER accounts can see all ACTIVE players
-- (Previously the subquery on public.profiles ran under caller's RLS, hiding everyone except self.)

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

drop policy if exists "public_squads_select_authenticated" on public.public_squads;
create policy "public_squads_select_authenticated"
  on public.public_squads for select
  to authenticated
  using (public.is_profile_active(user_id) or public.is_dev());
