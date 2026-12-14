-- CampusConnect employment marketplace migration part 2/9
-- Run parts in numeric order. Each part is its own transaction.
begin;

-- Extend the existing Admin approval RPC without auto-promoting new signups.
create or replace function public.admin_review_role_request(
  target_user_id uuid,
  approved boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  requested text;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  select requested_role into requested
  from public.profiles
  where id = target_user_id and role = 'student'
  for update;

  if requested is null or requested not in ('staff','admin','employer') then
    raise exception 'No pending Staff, Admin or Employer request found';
  end if;

  update public.profiles
  set role = case when approved then requested else 'student' end,
      requested_role = null
  where id = target_user_id;
end;
$$;

revoke all on function public.admin_review_role_request(uuid, boolean) from public, anon;

grant execute on function public.admin_review_role_request(uuid, boolean) to authenticated;

-- Verified business account. Verification is Admin-controlled.
create table if not exists public.employer_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  business_name text not null,
  business_type text,
  contact_name text,
  contact_phone text,
  website text,
  description text,
  city text not null default 'Bhopal',
  verification_status text not null default 'pending'
    check (verification_status in ('pending','verified','rejected','suspended')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Student-controlled public work profile; no identity/bank-document collection.
create table if not exists public.student_work_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  display_name text,
  headline text,
  bio text,
  skills text[] not null default '{}',
  portfolio_url text,
  availability_hours_per_week integer not null default 10
    check (availability_hours_per_week between 1 and 40),
  city text,
  is_visible boolean not null default true,
  updated_at timestamptz not null default now()
);

commit;
