-- CampusConnect Feature 1: Student Rating & Feedback
-- Run once in Supabase SQL Editor after reviewing the project schema.

BEGIN;

ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS rating INTEGER,
  ADD COLUMN IF NOT EXISTS feedback TEXT,
  ADD COLUMN IF NOT EXISTS rated_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tickets_rating_range_check'
      AND conrelid = 'public.tickets'::regclass
  ) THEN
    ALTER TABLE public.tickets
      ADD CONSTRAINT tickets_rating_range_check
      CHECK (rating IS NULL OR rating BETWEEN 1 AND 5);
  END IF;
END;
$$;

GRANT UPDATE (rating, feedback) ON public.tickets TO authenticated;

DROP POLICY IF EXISTS "Students rate own resolved tickets" ON public.tickets;
CREATE POLICY "Students rate own resolved tickets"
ON public.tickets
FOR UPDATE TO authenticated
USING (
  created_by = auth.uid()
  AND status = 'Resolved'
  AND rating IS NULL
)
WITH CHECK (
  created_by = auth.uid()
  AND status = 'Resolved'
  AND rating BETWEEN 1 AND 5
  AND rated_at IS NOT NULL
);

CREATE OR REPLACE FUNCTION public.guard_student_ticket_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.rating IS NOT DISTINCT FROM OLD.rating
     AND NEW.feedback IS NOT DISTINCT FROM OLD.feedback THEN
    IF NEW.rated_at IS DISTINCT FROM OLD.rated_at THEN
      RAISE EXCEPTION 'Rating timestamp cannot be changed directly';
    END IF;
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL
     OR auth.uid() <> OLD.created_by
     OR NOT EXISTS (
       SELECT 1 FROM public.profiles
       WHERE id = auth.uid() AND role = 'student'
     ) THEN
    RAISE EXCEPTION 'Only the ticket owner can rate this resolution';
  END IF;

  IF OLD.status <> 'Resolved' THEN
    RAISE EXCEPTION 'Only resolved tickets can be rated';
  END IF;

  IF OLD.rating IS NOT NULL THEN
    RAISE EXCEPTION 'This ticket has already been rated';
  END IF;

  IF NEW.rating IS NULL OR NEW.rating NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5';
  END IF;

  NEW.rated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tickets_guard_student_rating ON public.tickets;
CREATE TRIGGER tickets_guard_student_rating
BEFORE UPDATE OF rating, feedback, rated_at
ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.guard_student_ticket_rating();

COMMIT;
