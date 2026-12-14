-- CampusConnect employment marketplace migration part 1/9
-- Run parts in numeric order. Each part is its own transaction.
begin;

-- CampusConnect Employment Marketplace - additive migration
-- Apply only after reviewing and backing up the existing Supabase project.
-- This migration does not alter or delete campus tickets or existing accounts.

begin;

-- Extend the existing role constraints without granting anyone Employer access.
alter table public.profiles drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('student','staff','admin','employer'));

alter table public.profiles drop constraint if exists profiles_requested_role_check;

alter table public.profiles
  add constraint profiles_requested_role_check
  check (requested_role in ('staff','admin','employer') or requested_role is null);

-- Preserve the existing signup behavior: every new account remains a Student
-- until an Admin approves a Staff/Admin/Employer request.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested text;
begin
  requested := new.raw_user_meta_data->>'requested_role';
  insert into public.profiles(id, full_name, email, role, requested_role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name',''), 'Campus User'),
    new.email,
    'student',
    case when requested in ('staff','admin','employer') then requested else null end
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name;
  return new;
end;
$$;

-- Keep the existing Admin role-management RPC compatible with the new role.
create or replace function public.admin_set_user_role(target_email text, new_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  if new_role not in ('student','staff','admin','employer') then
    raise exception 'Invalid role';
  end if;
  update public.profiles p
     set role = new_role,
         requested_role = null
    from auth.users u
   where p.id = u.id
     and lower(u.email) = lower(target_email);
  if not found then
    raise exception 'No registered user found with that email';
  end if;
end;
$$;

commit;
