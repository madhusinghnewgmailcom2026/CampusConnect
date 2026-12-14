-- CampusConnect employment marketplace migration part 9/9
-- Run parts in numeric order. Each part is its own transaction.
begin;

create or replace function public.guard_employment_assignment_insert()
returns trigger language plpgsql security definer set search_path = public
as $fn$
declare
  expected_amount numeric(12,2);
begin
  if new.employer_id is distinct from auth.uid() or new.status <> 'in_progress' then
    raise exception 'Only the hiring Employer can create an active assignment';
  end if;
  select j.compensation_amount into expected_amount
  from public.employment_jobs j
  where j.id = new.job_id and j.employer_id = auth.uid();
  if expected_amount is null or new.agreed_amount <> expected_amount then
    raise exception 'Assignment amount must match the published job compensation';
  end if;
  return new;
end;
$fn$;

create or replace function public.guard_employment_submission_insert()
returns trigger language plpgsql security definer set search_path = public
as $fn$
begin
  if new.student_id is distinct from auth.uid()
     or new.status <> 'submitted'
     or new.employer_feedback is not null
     or not exists (
       select 1 from public.employment_assignments a
       where a.id = new.assignment_id and a.student_id = auth.uid()
     ) then
    raise exception 'Students may submit work only for their own assignment';
  end if;
  return new;
end;
$fn$;

drop trigger if exists employment_job_insert_guard on public.employment_jobs;

create trigger employment_job_insert_guard before insert on public.employment_jobs
for each row execute function public.guard_employment_job_insert();

drop trigger if exists employment_application_insert_guard on public.employment_applications;

create trigger employment_application_insert_guard before insert on public.employment_applications
for each row execute function public.guard_employment_application_insert();

drop trigger if exists employment_assignment_insert_guard on public.employment_assignments;

create trigger employment_assignment_insert_guard before insert on public.employment_assignments
for each row execute function public.guard_employment_assignment_insert();

drop trigger if exists employment_submission_insert_guard on public.employment_submissions;

create trigger employment_submission_insert_guard before insert on public.employment_submissions
for each row execute function public.guard_employment_submission_insert();

commit;
