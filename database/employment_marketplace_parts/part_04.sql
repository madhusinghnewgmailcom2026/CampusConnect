-- CampusConnect employment marketplace migration part 4/9
-- Run parts in numeric order. Each part is its own transaction.
begin;

-- Employer fee is invoiced separately; it is never deducted from student compensation.
create table if not exists public.employer_invoices (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.employer_profiles(user_id) on delete restrict,
  job_id uuid references public.employment_jobs(id) on delete set null,
  assignment_id uuid references public.employment_assignments(id) on delete set null,
  fee_percent numeric(5,2) not null check (fee_percent between 0 and 30),
  fee_amount numeric(12,2) not null check (fee_amount >= 0),
  currency char(3) not null default 'INR',
  status text not null default 'unpaid'
    check (status in ('unpaid','paid','void','refunded')),
  payment_reference text,
  issued_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists employer_invoices_employer_idx
  on public.employer_invoices(employer_id, issued_at desc);

-- Helper functions are SECURITY DEFINER to avoid recursive RLS policy evaluation.
create or replace function public.is_verified_employer()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.employer_profiles e
    where e.user_id = auth.uid()
      and e.verification_status = 'verified'
  );
$$;

create or replace function public.owns_employment_job(target_job uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.employment_jobs j
    where j.id = target_job and j.employer_id = auth.uid()
  );
$$;

create or replace function public.is_employment_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin();
$$;

alter table public.employer_profiles enable row level security;

alter table public.student_work_profiles enable row level security;

alter table public.employment_jobs enable row level security;

alter table public.employment_applications enable row level security;

alter table public.employment_assignments enable row level security;

alter table public.employment_submissions enable row level security;

alter table public.employer_invoices enable row level security;

-- Employer profile: owner can create/edit their own pending profile; Admin verifies.
drop policy if exists employer_profile_read on public.employer_profiles;

create policy employer_profile_read on public.employer_profiles
for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists employer_profile_insert on public.employer_profiles;

create policy employer_profile_insert on public.employer_profiles
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'employer')
  and verification_status = 'pending'
);

drop policy if exists employer_profile_update on public.employer_profiles;

create policy employer_profile_update on public.employer_profiles
for update to authenticated
using ((user_id = auth.uid() and verification_status = 'pending') or public.is_admin())
with check ((user_id = auth.uid() and verification_status = 'pending') or public.is_admin());

-- Students manage their own work profile. Verified employers can discover visible profiles.
drop policy if exists student_work_profile_read on public.student_work_profiles;

commit;
