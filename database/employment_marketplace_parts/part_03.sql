-- CampusConnect employment marketplace migration part 3/9
-- Run parts in numeric order. Each part is its own transaction.
begin;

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

commit;
