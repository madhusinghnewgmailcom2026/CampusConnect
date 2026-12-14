-- CampusConnect employment marketplace migration part 5/9
-- Run parts in numeric order. Each part is its own transaction.
begin;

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

commit;
