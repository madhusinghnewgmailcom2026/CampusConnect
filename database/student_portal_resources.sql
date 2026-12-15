-- CampusConnect student portal resources
-- Applied to Supabase project ojqzqdtbpkpdtyyfqplq.
create table if not exists public.student_portal_resources (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('scholarship','scheme','admission','admit_card','result','certificate','form','education')),
  title text not null check (length(trim(title)) between 3 and 220),
  organization text,
  summary text,
  details text,
  eligibility text,
  start_date date,
  last_date date,
  official_url text check (official_url is null or official_url ~* '^https?://'),
  document_url text check (document_url is null or document_url ~* '^https?://'),
  status text not null default 'draft' check (status in ('draft','published','closed')),
  language text not null default 'both' check (language in ('english','hindi','both')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists student_portal_resources_public_idx
  on public.student_portal_resources (category, status, last_date, created_at desc);
alter table public.student_portal_resources enable row level security;
drop policy if exists "Students read published portal resources" on public.student_portal_resources;
create policy "Students read published portal resources"
on public.student_portal_resources for select to authenticated
using (
  status = 'published'
  or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
);
drop policy if exists "Admins manage portal resources" on public.student_portal_resources;
create policy "Admins manage portal resources"
on public.student_portal_resources for all to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));
grant select, insert, update, delete on public.student_portal_resources to authenticated;
