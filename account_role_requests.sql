-- CampusConnect account-type selection and administrator approval workflow
-- Run once in Supabase SQL Editor after deploying the matching frontend branch.

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS requested_role text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_requested_role_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_requested_role_check
      CHECK (requested_role IN ('staff', 'admin') OR requested_role IS NULL);
  END IF;
END;
$$;

-- New signups always receive the student role. Staff/Admin selections are
-- stored as requests and do not grant privileged access.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  requested text;
BEGIN
  requested := NEW.raw_user_meta_data->>'requested_role';

  INSERT INTO public.profiles (id, full_name, email, role, requested_role)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), 'Campus User'),
    NEW.email,
    'student',
    CASE WHEN requested IN ('staff', 'admin') THEN requested ELSE NULL END
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = EXCLUDED.full_name;

  RETURN NEW;
END;
$function$;

-- Only an existing administrator may approve or decline a pending request.
CREATE OR REPLACE FUNCTION public.admin_review_role_request(
  target_user_id uuid,
  approved boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  requested text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;

  SELECT requested_role
    INTO requested
    FROM public.profiles
   WHERE id = target_user_id
     AND role = 'student'
   FOR UPDATE;

  IF requested IS NULL THEN
    RAISE EXCEPTION 'No pending Staff/Admin request found';
  END IF;

  UPDATE public.profiles
     SET role = CASE WHEN approved THEN requested ELSE 'student' END,
         requested_role = NULL
   WHERE id = target_user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_review_role_request(uuid, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_review_role_request(uuid, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_review_role_request(uuid, boolean) TO authenticated;

COMMIT;
