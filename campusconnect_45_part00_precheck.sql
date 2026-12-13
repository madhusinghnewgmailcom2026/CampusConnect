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
 IF to_regprocedure('public.is_admin()') IS NULL THEN missing:=array_append(missing,'public.is_admin() (run schema.sql)'); END IF;
 IF to_regprocedure('public.is_staff_or_admin()') IS NULL THEN missing:=array_append(missing,'public.is_staff_or_admin() (run schema.sql)'); END IF;
 IF cardinality(missing)>0 THEN RAISE EXCEPTION 'CampusConnect prerequisites missing: %',array_to_string(missing,', '); END IF;
 RAISE NOTICE 'CampusConnect prerequisites are present. Run Parts 01-05 in order.';
END $$;
