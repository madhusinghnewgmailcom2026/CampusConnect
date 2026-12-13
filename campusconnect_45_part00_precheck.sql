-- CampusConnect migration pre-check. Run this before Parts 01-05.
-- Requires schema.sql and campusconnect_combined_upgrade.sql to have been applied.
DO $$
DECLARE missing text[] := ARRAY[]::text[];
BEGIN
 IF to_regclass('public.profiles') IS NULL THEN missing:=array_append(missing,'public.profiles (run schema.sql)'); END IF;
 IF to_regclass('public.departments') IS NULL THEN missing:=array_append(missing,'public.departments (run schema.sql)'); END IF;
 IF to_regclass('public.tickets') IS NULL THEN missing:=array_append(missing,'public.tickets (run schema.sql)'); END IF;
 IF to_regclass('public.ticket_comments') IS NULL THEN missing:=array_append(missing,'public.ticket_comments (run schema.sql)'); END IF;
 IF to_regclass('public.announcements') IS NULL THEN missing:=array_append(missing,'public.announcements (run campusconnect_combined_upgrade.sql)'); END IF;
 IF to_regclass('public.notifications') IS NULL THEN missing:=array_append(missing,'public.notifications (run campusconnect_combined_upgrade.sql)'); END IF;
 IF to_regclass('public.canned_responses') IS NULL THEN missing:=array_append(missing,'public.canned_responses (run campusconnect_combined_upgrade.sql)'); END IF;
 IF to_regclass('public.ticket_notes') IS NULL THEN missing:=array_append(missing,'public.ticket_notes (run campusconnect_combined_upgrade.sql)'); END IF;
 IF to_regclass('public.lost_found') IS NULL THEN missing:=array_append(missing,'public.lost_found (run campusconnect_combined_upgrade.sql)'); END IF;
 IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='tickets' AND column_name='sla_deadline') THEN missing:=array_append(missing,'tickets.sla_deadline (run campusconnect_combined_upgrade.sql)'); END IF;
 IF to_regprocedure('public.is_admin()') IS NULL THEN missing:=array_append(missing,'public.is_admin() (run schema.sql)'); END IF;
 IF to_regprocedure('public.is_staff_or_admin()') IS NULL THEN missing:=array_append(missing,'public.is_staff_or_admin() (run schema.sql)'); END IF;
 IF cardinality(missing)>0 THEN RAISE EXCEPTION 'CampusConnect prerequisites missing: %',array_to_string(missing,', '); END IF;
 RAISE NOTICE 'CampusConnect prerequisites are present. Run Parts 01-05 in order.';
END $$;
