-- CampusConnect employment marketplace migration part 7/9
-- Run parts in numeric order. Each part is its own transaction.
begin;

-- Guard sensitive workflow fields even when a client has table-level UPDATE permission.
create or replace function public.guard_employment_job_update()
returns trigger language plpgsql security definer set search_path = public
as $fn$
begin
  if public.is_admin() then return new; end if;
  if auth.uid() is distinct from old.employer_id then
    raise exception 'Only the job owner or Admin can update this job';
  end if;
  if new.employer_id is distinct from old.employer_id
     or new.status is distinct from old.status
     or new.employer_fee_percent is distinct from old.employer_fee_percent
     or new.created_at is distinct from old.created_at then
    raise exception 'Job ownership, publication status and platform fee are controlled by CampusConnect';
  end if;
  if new.compensation_amount is distinct from old.compensation_amount
     and exists (select 1 from public.employment_applications a where a.job_id = old.id) then
    raise exception 'Compensation cannot change after applications have been received';
  end if;
  return new;
end;
$fn$;

create or replace function public.guard_employment_application_update()
returns trigger language plpgsql security definer set search_path = public
as $fn$
begin
  if public.is_admin() then return new; end if;
  if new.id is distinct from old.id
     or new.job_id is distinct from old.job_id
     or new.student_id is distinct from old.student_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Application ownership fields cannot be changed';
  end if;
  if public.owns_employment_job(old.job_id) then
    if new.cover_note is distinct from old.cover_note
       or new.proposed_amount is distinct from old.proposed_amount
       or new.status not in ('submitted','shortlisted','accepted','declined') then
      raise exception 'Employer may only update the application decision';
    end if;
  elsif old.student_id = auth.uid() then
    if new.status not in (old.status,'withdrawn')
       or new.cover_note is distinct from old.cover_note
       or new.proposed_amount is distinct from old.proposed_amount then
      raise exception 'Students may only withdraw their own application';
    end if;
  else
    raise exception 'Not allowed to update this application';
  end if;
  return new;
end;
$fn$;

create or replace function public.guard_employment_assignment_update()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if public.is_admin() then return new; end if;
  if auth.uid() is distinct from old.employer_id then
    raise exception 'Only the hiring Employer or Admin can update this assignment';
  end if;
  if new.job_id is distinct from old.job_id
     or new.application_id is distinct from old.application_id
     or new.student_id is distinct from old.student_id
     or new.employer_id is distinct from old.employer_id
     or new.agreed_amount is distinct from old.agreed_amount
     or new.created_at is distinct from old.created_at then
    raise exception 'Agreed assignment terms cannot be changed';
  end if;
  if new.status in ('submitted','approved','revision_requested')
     and not exists (
       select 1 from public.employment_submissions s
       where s.assignment_id = old.id and s.status = new.status
     ) then
    raise exception 'Assignment status must match an existing student submission review';
  end if;
  return new;
end;
$$;

commit;
