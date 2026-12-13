-- CampusConnect final completion migration
-- Run once in Supabase SQL Editor after the combined upgrade migration.

insert into storage.buckets(id,name,public)
values('campusconnect-uploads','campusconnect-uploads',false)
on conflict(id) do nothing;

drop policy if exists "CC Lost Found photos readable by campus users" on storage.objects;
create policy "CC Lost Found photos readable by campus users"
on storage.objects for select to authenticated
using(bucket_id='campusconnect-uploads' and (storage.foldername(name))[1]='lost-found');

drop policy if exists "CC Users upload own Lost Found photos" on storage.objects;
create policy "CC Users upload own Lost Found photos"
on storage.objects for insert to authenticated
with check(bucket_id='campusconnect-uploads' and (storage.foldername(name))[1]='lost-found'
  and (storage.foldername(name))[2]=auth.uid()::text);

drop policy if exists "CC Users delete own Lost Found photos" on storage.objects;
create policy "CC Users delete own Lost Found photos"
on storage.objects for delete to authenticated
using(bucket_id='campusconnect-uploads' and (storage.foldername(name))[1]='lost-found'
  and (storage.foldername(name))[2]=auth.uid()::text);

create or replace function public.campusconnect_cron_escalate_overdue()
returns integer language plpgsql security definer set search_path=public as $$
declare changed integer;
begin
  update public.tickets set escalated=true, escalated_at=now()
  where escalated=false and sla_deadline < now()-interval '12 hours'
    and status not in ('Resolved','Closed');
  get diagnostics changed = row_count;
  return changed;
end;
$$;
revoke all on function public.campusconnect_cron_escalate_overdue() from public, anon, authenticated;

do $$
declare old_job bigint;
begin
  create extension if not exists pg_cron;
  select jobid into old_job from cron.job where jobname='campusconnect-overdue-escalation' limit 1;
  if old_job is not null then perform cron.unschedule(old_job); end if;
  perform cron.schedule('campusconnect-overdue-escalation','*/15 * * * *',
    'select public.campusconnect_cron_escalate_overdue();');
exception
  when insufficient_privilege then
    raise notice 'Enable pg_cron in Supabase Database > Extensions, then rerun this file.';
  when undefined_table or undefined_function then
    raise notice 'Enable pg_cron in Supabase Database > Extensions, then rerun this file.';
end $$;
