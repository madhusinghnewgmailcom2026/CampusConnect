# F3 Ticket Timeline Setup

1. Back up/export current database data before migration.
2. Run `campusconnect_f3_ticket_activity.sql` in Supabase SQL Editor after the base schema.
3. Test as Student: create ticket and confirm Timeline shows Ticket submitted.
4. Test as Staff/Admin: change status/priority and assignment; confirm events appear.
5. Post a reply as either role; confirm reply activity appears.
6. Sign in as an unrelated Student and verify they cannot read another student's activity.

Read-only checks:
```sql
select action,count(*) from public.ticket_activity group by action order by action;
select ticket_id,action,details,created_at from public.ticket_activity order by created_at desc limit 30;
```
