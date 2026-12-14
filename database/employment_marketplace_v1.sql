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

create table if not exists public.employment_jobs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.employer_profiles(user_id) on delete restrict,
  title text not null check (char_length(title) between 5 and 140),
  description text not null check (char_length(description) between 20 and 8000),
  job_type text not null check (job_type in ('project','part_time','internship','remote_task')),
  category text not null,
  skills_required text[] not null default '{}',
  work_mode text not null default 'remote'
    check (work_mode in ('remote','onsite','hybrid')),
  city text,
  hours_per_week integer check (hours_per_week between 1 and 40),
  compensation_amount numeric(12,2) not null check (compensation_amount > 0),
  compensation_type text not null default 'fixed'
    check (compensation_type in ('fixed','hourly','monthly')),
  currency char(3) not null default 'INR',
  application_deadline date,
  status text not null default 'pending_review'
    check (status in ('draft','pending_review','published','paused','filled','completed','rejected','cancelled')),
  employer_fee_percent numeric(5,2) not null default 10
    check (employer_fee_percent between 0 and 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists employment_jobs_status_created_idx
  on public.employment_jobs(status, created_at desc);
create index if not exists employment_jobs_employer_idx
  on public.employment_jobs(employer_id, created_at desc);

create table if not exists public.employment_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.employment_jobs(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  cover_note text,
  proposed_amount numeric(12,2) check (proposed_amount is null or proposed_amount > 0),
  status text not null default 'submitted'
    check (status in ('submitted','shortlisted','accepted','declined','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(job_id, student_id)
);
create index if not exists employment_applications_student_idx
  on public.employment_applications(student_id, created_at desc);
create index if not exists employment_applications_job_idx
  on public.employment_applications(job_id, created_at desc);

create table if not exists public.employment_assignments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.employment_jobs(id) on delete restrict,
  application_id uuid not null unique references public.employment_applications(id) on delete restrict,
  student_id uuid not null references public.profiles(id) on delete restrict,
  employer_id uuid not null references public.employer_profiles(user_id) on delete restrict,
  agreed_amount numeric(12,2) not null check (agreed_amount > 0),
  due_at timestamptz,
  status text not null default 'in_progress'
    check (status in ('in_progress','submitted','revision_requested','approved','cancelled','disputed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.employment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.employment_assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete restrict,
  message text,
  attachment_urls text[] not null default '{}',
  status text not null default 'submitted'
    check (status in ('submitted','revision_requested','approved')),
  employer_feedback text,
  submitted_at timestamptz not null default now()
);
create index if not exists employment_submissions_assignment_idx
  on public.employment_submissions(assignment_id, submitted_at desc);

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
create policy student_work_profile_read on public.student_work_profiles
for select to authenticated
using (
  user_id = auth.uid()
  or (is_visible and public.is_verified_employer())
  or public.is_admin()
);
drop policy if exists student_work_profile_insert on public.student_work_profiles;
create policy student_work_profile_insert on public.student_work_profiles
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student')
);
drop policy if exists student_work_profile_update on public.student_work_profiles;
create policy student_work_profile_update on public.student_work_profiles
for update to authenticated
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

-- Published jobs are discoverable by signed-in students; owners and Admins see their own/all jobs.
drop policy if exists employment_jobs_read on public.employment_jobs;
create policy employment_jobs_read on public.employment_jobs
for select to authenticated
using (
  status = 'published'
  or employer_id = auth.uid()
  or public.is_admin()
);
drop policy if exists employment_jobs_insert on public.employment_jobs;
create policy employment_jobs_insert on public.employment_jobs
for insert to authenticated
with check (employer_id = auth.uid() and public.is_verified_employer() and status in ('draft','pending_review'));
drop policy if exists employment_jobs_update on public.employment_jobs;
create policy employment_jobs_update on public.employment_jobs
for update to authenticated
using ((employer_id = auth.uid() and public.is_verified_employer()) or public.is_admin())
with check ((employer_id = auth.uid() and public.is_verified_employer()) or public.is_admin());

-- Applications: students create/read their own; only the job owner/Admin sees applicants.
drop policy if exists employment_applications_read on public.employment_applications;
create policy employment_applications_read on public.employment_applications
for select to authenticated
using (student_id = auth.uid() or public.owns_employment_job(job_id) or public.is_admin());
drop policy if exists employment_applications_insert on public.employment_applications;
create policy employment_applications_insert on public.employment_applications
for insert to authenticated
with check (
  student_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student')
  and exists (select 1 from public.employment_jobs j where j.id = job_id and j.status = 'published')
);
drop policy if exists employment_applications_update on public.employment_applications;
create policy employment_applications_update on public.employment_applications
for update to authenticated
using (student_id = auth.uid() or public.owns_employment_job(job_id) or public.is_admin())
with check (student_id = auth.uid() or public.owns_employment_job(job_id) or public.is_admin());

-- Assignments are visible only to the student, hiring employer and Admin.
drop policy if exists employment_assignments_read on public.employment_assignments;
create policy employment_assignments_read on public.employment_assignments
for select to authenticated
using (student_id = auth.uid() or employer_id = auth.uid() or public.is_admin());
drop policy if exists employment_assignments_insert on public.employment_assignments;
create policy employment_assignments_insert on public.employment_assignments
for insert to authenticated
with check (
  employer_id = auth.uid()
  and public.is_verified_employer()
  and public.owns_employment_job(job_id)
  and exists (
    select 1 from public.employment_applications a
    where a.id = application_id and a.job_id = job_id
      and a.student_id = student_id and a.status = 'accepted'
  )
);
drop policy if exists employment_assignments_update on public.employment_assignments;
create policy employment_assignments_update on public.employment_assignments
for update to authenticated
using (employer_id = auth.uid() or public.is_admin())
with check (employer_id = auth.uid() or public.is_admin());

-- Student submits their own work; employer/Admin reviews it.
drop policy if exists employment_submissions_read on public.employment_submissions;
create policy employment_submissions_read on public.employment_submissions
for select to authenticated
using (
  student_id = auth.uid()
  or exists (select 1 from public.employment_assignments a where a.id = assignment_id and a.employer_id = auth.uid())
  or public.is_admin()
);
drop policy if exists employment_submissions_insert on public.employment_submissions;
create policy employment_submissions_insert on public.employment_submissions
for insert to authenticated
with check (
  student_id = auth.uid()
  and exists (select 1 from public.employment_assignments a where a.id = assignment_id and a.student_id = auth.uid())
);
drop policy if exists employment_submissions_update on public.employment_submissions;
create policy employment_submissions_update on public.employment_submissions
for update to authenticated
using (
  student_id = auth.uid()
  or exists (select 1 from public.employment_assignments a where a.id = assignment_id and a.employer_id = auth.uid())
  or public.is_admin()
)
with check (
  student_id = auth.uid()
  or exists (select 1 from public.employment_assignments a where a.id = assignment_id and a.employer_id = auth.uid())
  or public.is_admin()
);

-- Invoice records are read-only for Employers; only Admin can create/update payment status
-- until a trusted server-side payment webhook is implemented.
drop policy if exists employer_invoices_read on public.employer_invoices;
create policy employer_invoices_read on public.employer_invoices
for select to authenticated
using (employer_id = auth.uid() or public.is_admin());
drop policy if exists employer_invoices_admin_manage on public.employer_invoices;
create policy employer_invoices_admin_manage on public.employer_invoices
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

grant select, insert, update on public.employer_profiles to authenticated;
grant select, insert, update on public.student_work_profiles to authenticated;
grant select, insert, update on public.employment_jobs to authenticated;
grant select, insert, update on public.employment_applications to authenticated;
grant select, insert, update on public.employment_assignments to authenticated;
grant select, insert, update on public.employment_submissions to authenticated;
grant select, insert, update on public.employer_invoices to authenticated;

grant execute on function public.is_verified_employer() to authenticated;
grant execute on function public.owns_employment_job(uuid) to authenticated;

commit;
