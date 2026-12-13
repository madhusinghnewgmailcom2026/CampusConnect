# CampusConnect F3 — Ticket Timeline

## Migration
1. Confirm a current database backup/export before changing production data.
2. Run `campusconnect_f3_ticket_activity.sql` in Supabase SQL Editor after the base schema and existing ticket/comment tables are present.
3. This migration is additive. It does not remove or rewrite the existing `audit_logs` table.

## What it records
- Ticket created.
- Ticket status changed.
- Ticket assigned or unassigned.
- Ticket priority changed (additional useful history).
- Student/staff reply or attachment comment posted.

The timeline table is append-only from the browser: authenticated users receive read access only. A database trigger writes the activity rows. RLS limits reads to the ticket owner and staff/admin.

## Test
1. Sign in as a Student and submit a test ticket.
2. Open the ticket details. The Timeline section should show “Ticket submitted”.
3. Sign in as Staff/Admin and change status or priority; assign/unassign if assignment is available.
4. Reopen the ticket details and confirm the corresponding timeline entries appear in chronological order.
5. Post a reply from Student or Staff and confirm a “reply” event is added.
6. Sign in as another Student who does not own the ticket; that account must not be able to read the activity rows.

## Read-only verification
```sql
select action, count(*) from public.ticket_activity group by action order by action;
select ticket_id, action, details, created_at
from public.ticket_activity order by created_at desc limit 30;
```
