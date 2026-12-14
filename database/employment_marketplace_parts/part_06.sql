-- CampusConnect employment marketplace migration part 6/9
-- Run parts in numeric order. Each part is its own transaction.
begin;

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
