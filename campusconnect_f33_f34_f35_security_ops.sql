-- CampusConnect F33 Audit Log, F34 Error Logs, F35 Daily Ticket Limit
begin;
create table if not exists public.audit_log(
 id uuid primary key default gen_random_uuid(),
 user_id uuid references public.profiles(id) on delete set null,
 action text not null,
 table_name text not null,
 record_id text,
 old_data jsonb,
 new_data jsonb,
 created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log(created_at desc);
create index if not exists audit_log_table_record_idx on public.audit_log(table_name,record_id);
alter table public.audit_log enable row level security;
drop policy if exists "Admins read audit log" on public.audit_log;
create policy "Admins read audit log" on public.audit_log for select to authenticated using(public.is_admin());
revoke all on public.audit_log from anon,authenticated;
grant select on public.audit_log to authenticated;

create or replace function public.campusconnect_write_audit_log()
returns trigger language plpgsql security definer set search_path=public as $$
declare old_json jsonb;new_json jsonb;record_key text;action_name text;
begin
 if tg_op='INSERT' then old_json:=null;new_json:=to_jsonb(new);action_name:='INSERT';
 elsif tg_op='UPDATE' then old_json:=to_jsonb(old);new_json:=to_jsonb(new);action_name:='UPDATE';
 else old_json:=to_jsonb(old);new_json:=null;action_name:='DELETE';end if;
 record_key:=coalesce(new_json->>'id',old_json->>'id',new_json->>'ticket_no',old_json->>'ticket_no');
 insert into public.audit_log(user_id,action,table_name,record_id,old_data,new_data)
 values(auth.uid(),action_name,tg_table_name,record_key,old_json,new_json);
 if tg_op='DELETE' then return old; else return new; end if;
end $$;

drop trigger if exists campusconnect_audit_tickets on public.tickets;
create trigger campusconnect_audit_tickets after insert or update or delete on public.tickets for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_departments on public.departments;
create trigger campusconnect_audit_departments after insert or update or delete on public.departments for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_profiles on public.profiles;
create trigger campusconnect_audit_profiles after insert or update or delete on public.profiles for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_categories on public.ticket_categories;
create trigger campusconnect_audit_categories after insert or update or delete on public.ticket_categories for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_locations on public.campus_locations;
create trigger campusconnect_audit_locations after insert or update or delete on public.campus_locations for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_announcements on public.announcements;
create trigger campusconnect_audit_announcements after insert or update or delete on public.announcements for each row execute function public.campusconnect_write_audit_log();
drop trigger if exists campusconnect_audit_service_status on public.service_status;
create trigger campusconnect_audit_service_status after insert or update or delete on public.service_status for each row execute function public.campusconnect_write_audit_log();

create table if not exists public.error_logs(
 id uuid primary key default gen_random_uuid(),
 user_id uuid references public.profiles(id) on delete set null,
 error text not null,
 stack text,
 url text,
 created_at timestamptz not null default now()
);
create index if not exists error_logs_created_idx on public.error_logs(created_at desc);
alter table public.error_logs enable row level security;
drop policy if exists "Users submit own client errors" on public.error_logs;
create policy "Users submit own client errors" on public.error_logs for insert to authenticated with check(user_id=auth.uid());
drop policy if exists "Admins read client errors" on public.error_logs;
create policy "Admins read client errors" on public.error_logs for select to authenticated using(public.is_admin());
grant insert(user_id,error,stack,url) on public.error_logs to authenticated;
grant select on public.error_logs to authenticated;

create or replace function public.campusconnect_enforce_daily_ticket_limit()
returns trigger language plpgsql security definer set search_path=public as $$
declare daily_count integer;
begin
 if public.is_staff_or_admin() then return new; end if;
 select count(*) into daily_count from public.tickets
 where created_by=new.created_by and created_at>=date_trunc('day',now());
 if daily_count>=10 then raise exception 'Daily ticket limit reached (10 tickets per day). Please contact the campus desk for urgent assistance.'; end if;
 return new;
end $$;
drop trigger if exists campusconnect_daily_ticket_limit on public.tickets;
create trigger campusconnect_daily_ticket_limit before insert on public.tickets
for each row execute function public.campusconnect_enforce_daily_ticket_limit();
commit;
