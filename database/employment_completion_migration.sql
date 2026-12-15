-- CampusConnect employment completion: certificates, history, reviews and notifications.
-- Apply once to the Supabase project; statements are intentionally idempotent.

alter table public.employment_assignments
  drop constraint if exists employment_assignments_status_check;
alter table public.employment_assignments
  add constraint employment_assignments_status_check
  check (status in ('in_progress','submitted','revision_requested','approved','completed','cancelled','disputed'));

create table if not exists public.employment_certificates (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null unique references public.employment_assignments(id) on delete restrict,
  certificate_code text not null unique,
  student_id uuid not null references public.profiles(id) on delete restrict,
  employer_id uuid not null references public.employer_profiles(user_id) on delete restrict,
  student_name text not null,
  employer_name text not null,
  work_title text not null,
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.employment_certificates enable row level security;
drop policy if exists employment_certificates_read on public.employment_certificates;
create policy employment_certificates_read on public.employment_certificates
for select to authenticated
using (student_id = (select auth.uid()) or employer_id = (select auth.uid()) or public.is_admin());
grant select on public.employment_certificates to authenticated;

create table if not exists public.employment_reviews (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.employment_assignments(id) on delete restrict,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  reviewee_id uuid not null references public.profiles(id) on delete restrict,
  reviewer_role text not null check (reviewer_role in ('student','employer')),
  rating integer not null check (rating between 1 and 5),
  feedback text check (feedback is null or length(feedback) <= 1000),
  created_at timestamptz not null default now(),
  unique (assignment_id, reviewer_id),
  check (reviewer_id <> reviewee_id)
);
alter table public.employment_reviews enable row level security;
drop policy if exists employment_reviews_read on public.employment_reviews;
create policy employment_reviews_read on public.employment_reviews
for select to authenticated
using (reviewer_id = (select auth.uid()) or reviewee_id = (select auth.uid()) or public.is_admin());
drop policy if exists employment_reviews_insert on public.employment_reviews;
create policy employment_reviews_insert on public.employment_reviews
for insert to authenticated
with check (
  reviewer_id = (select auth.uid()) and exists (
    select 1 from public.employment_assignments a
    where a.id = employment_reviews.assignment_id and a.status = 'completed'
      and ((a.student_id = (select auth.uid()) and employment_reviews.reviewer_role = 'student' and employment_reviews.reviewee_id = a.employer_id)
        or (a.employer_id = (select auth.uid()) and employment_reviews.reviewer_role = 'employer' and employment_reviews.reviewee_id = a.student_id))
  )
);
grant select, insert on public.employment_reviews to authenticated;

create or replace function public.issue_employment_certificate()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cert_code text;
  student_label text;
  employer_label text;
  work_label text;
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    select coalesce(full_name, 'Student') into student_label from public.profiles where id = new.student_id;
    select coalesce(business_name, 'Employer') into employer_label from public.employer_profiles where user_id = new.employer_id;
    select coalesce(title, 'Completed Work') into work_label from public.employment_jobs where id = new.job_id;
    cert_code := 'CCW-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
    insert into public.employment_certificates
      (assignment_id, certificate_code, student_id, employer_id, student_name, employer_name, work_title, completed_at)
    values (new.id, cert_code, new.student_id, new.employer_id, coalesce(student_label,'Student'),
      coalesce(employer_label,'Employer'), coalesce(work_label,'Completed Work'), now())
    on conflict (assignment_id) do nothing;
    insert into public.notifications (user_id,title,message,type,link,is_read)
    values
      (new.student_id,'Work completed','Your work "' || coalesce(work_label,'Completed Work') || '" has been accepted. Your completion certificate is ready.','employment_completed','mywork',false),
      (new.employer_id,'Work completion recorded','You accepted "' || coalesce(work_label,'Completed Work') || '". Student history and certificate have been updated.','employment_completed','employerapplicants',false);
  end if;
  return new;
end;
$$;
revoke all on function public.issue_employment_certificate() from public, anon, authenticated;
drop trigger if exists employment_certificate_on_completion on public.employment_assignments;
create trigger employment_certificate_on_completion after update of status on public.employment_assignments
for each row execute function public.issue_employment_certificate();

create or replace function public.employer_accept_work_submission(target_submission_id uuid, feedback text default null)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare target_assignment_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select s.assignment_id into target_assignment_id
  from public.employment_submissions s
  join public.employment_assignments a on a.id = s.assignment_id
  where s.id = target_submission_id and a.employer_id = auth.uid()
    and s.status in ('submitted','revision_requested')
  for update of s,a;
  if target_assignment_id is null then raise exception 'Submission not found or not available for your employer account'; end if;
  update public.employment_submissions set status='approved',
    employer_feedback=nullif(left(coalesce(feedback,''),1000),'') where id=target_submission_id;
  update public.employment_assignments set status='completed',updated_at=now()
    where id=target_assignment_id and employer_id=auth.uid();
  return target_assignment_id;
end;
$$;
revoke all on function public.employer_accept_work_submission(uuid,text) from public, anon;
grant execute on function public.employer_accept_work_submission(uuid,text) to authenticated;


-- Let an employer see only the student profiles attached to that employer's assignments.
drop policy if exists employers_view_assigned_student_profiles on public.profiles;
create policy employers_view_assigned_student_profiles on public.profiles
for select to authenticated
using (
  exists (
    select 1 from public.employment_assignments a
    where a.student_id = profiles.id and a.employer_id = (select auth.uid())
  )
);
