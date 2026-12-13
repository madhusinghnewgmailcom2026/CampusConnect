-- F11 Bulk ticket actions: existing ticket columns and staff RLS are reused.
-- This grant is idempotent; the schema already restricts updates to staff/admin via RLS.
grant update(status,priority,assigned_to) on public.tickets to authenticated;
