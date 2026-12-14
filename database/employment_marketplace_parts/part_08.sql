-- CampusConnect employment marketplace migration part 8/9
-- Run parts in numeric order. Each part is its own transaction.
begin;

create or replace function public.guard_employment_submission_update()
returns trigger language plpgsql security definer set search_path = public
as $fn$
declare
  assignment_owner uuid;
begin
  select employer_id into assignment_owner
  from public.employment_assignments where id = old.assignment_id;
  if public.is_admin() then return new; end if;
  if new.assignment_id is distinct from old.assignment_id
     or new.student_id is distinct from old.student_id
     or new.submitted_at is distinct from old.submitted_at then
    raise exception 'Submission ownership fields cannot be changed';
  end if;
  if auth.uid() = old.student_id then
    if new.status is distinct from old.status
       or new.employer_feedback is distinct from old.employer_feedback then
      raise exception 'Students cannot approve their own submission';
    end if;
  elsif auth.uid() = assignment_owner then
    if new.message is distinct from old.message
       or new.attachment_urls is distinct from old.attachment_urls
       or new.status not in ('submitted','revision_requested','approved') then
      raise exception 'Employer may only review the submission';
    end if;
  else
    raise exception 'Not allowed to update this submission';
  end if;
  return new;
end;
$fn$;

drop trigger if exists employment_job_update_guard on public.employment_jobs;

create trigger employment_job_update_guard before update on public.employment_jobs
for each row execute function public.guard_employment_job_update();

drop trigger if exists employment_application_update_guard on public.employment_applications;

create trigger employment_application_update_guard before update on public.employment_applications
for each row execute function public.guard_employment_application_update();

drop trigger if exists employment_assignment_update_guard on public.employment_assignments;

create trigger employment_assignment_update_guard before update on public.employment_assignments
for each row execute function public.guard_employment_assignment_update();

drop trigger if exists employment_submission_update_guard on public.employment_submissions;

create trigger employment_submission_update_guard before update on public.employment_submissions
for each row execute function public.guard_employment_submission_update();

-- Validate initial client-created records; clients cannot self-approve work or alter fees.
create or replace function public.guard_employment_job_insert()
returns trigger language plpgsql security definer set search_path = public
as $fn$
begin
  if new.employer_id is distinct from auth.uid() or not public.is_verified_employer() then
    raise exception 'A verified Employer account is required';
  end if;
  if new.status not in ('draft','pending_review') then
    raise exception 'New jobs must be submitted for review';
  end if;
  new.employer_fee_percent := 10;
  return new;
end;
$fn$;

create or replace function public.guard_employment_application_insert()
returns trigger language plpgsql security definer set search_path = public
as $fn$
begin
  if new.student_id is distinct from auth.uid()
     or new.status <> 'submitted'
     or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student') then
    raise exception 'Only a Student can submit their own application';
  end if;
  return new;
end;
$fn$;

commit;
