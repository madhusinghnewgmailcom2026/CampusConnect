-- CampusConnect 45-feature migration - Part 05 of 05
-- Run parts in numerical order. Safe to re-run; do not skip a failed part.
BEGIN;

-- Required by the detailed feedback RPC below; safe additive columns.
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS rating integer;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS feedback text;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS rated_at timestamptz;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='tickets_rating_range_check' AND conrelid='public.tickets'::regclass) THEN
  ALTER TABLE public.tickets ADD CONSTRAINT tickets_rating_range_check CHECK (rating IS NULL OR rating BETWEEN 1 AND 5);
 END IF;
END $$;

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
 select count(*) into daily_count from public.tickets where created_by=new.created_by and created_at>=date_trunc('day',now());
 if daily_count>=10 then raise exception 'Daily ticket limit reached (10 tickets per day). Please contact the campus desk for urgent assistance.'; end if;
 return new;
end $$;
drop trigger if exists campusconnect_daily_ticket_limit on public.tickets;
create trigger campusconnect_daily_ticket_limit before insert on public.tickets for each row execute function public.campusconnect_enforce_daily_ticket_limit();
create table if not exists public.feedback_details(
 id uuid primary key default gen_random_uuid(),
 ticket_id uuid not null unique references public.tickets(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 speed_rating integer not null check(speed_rating between 1 and 5),
 behavior_rating integer not null check(behavior_rating between 1 and 5),
 quality_rating integer not null check(quality_rating between 1 and 5),
 comments text,
 created_at timestamptz not null default now()
);
alter table public.feedback_details enable row level security;
drop policy if exists "Ticket owner and staff read CSAT" on public.feedback_details;
create policy "Ticket owner and staff read CSAT" on public.feedback_details for select to authenticated
using(user_id=auth.uid() or public.is_staff_or_admin());
revoke all on public.feedback_details from anon,authenticated;
grant select on public.feedback_details to authenticated;
create or replace function public.campusconnect_submit_ticket_feedback(
 target_ticket_id uuid,overall_rating integer,overall_feedback text,
 speed_rating integer,behavior_rating integer,quality_rating integer,detail_comments text
) returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and role='student') then raise exception 'Student access required'; end if;
 if overall_rating not between 1 and 5 or speed_rating not between 1 and 5 or behavior_rating not between 1 and 5 or quality_rating not between 1 and 5 then raise exception 'All ratings must be between 1 and 5'; end if;
 if not exists(select 1 from public.tickets where id=target_ticket_id and created_by=auth.uid() and status='Resolved' and rating is null) then raise exception 'Only your unrated resolved ticket can be rated'; end if;
 update public.tickets set rating=overall_rating,feedback=overall_feedback where id=target_ticket_id;
 insert into public.feedback_details(ticket_id,user_id,speed_rating,behavior_rating,quality_rating,comments)
 values(target_ticket_id,auth.uid(),speed_rating,behavior_rating,quality_rating,detail_comments);
end $$;
revoke all on function public.campusconnect_submit_ticket_feedback(uuid,integer,text,integer,integer,integer,text) from public,anon;
grant execute on function public.campusconnect_submit_ticket_feedback(uuid,integer,text,integer,integer,integer,text) to authenticated;
COMMIT;

COMMIT;
