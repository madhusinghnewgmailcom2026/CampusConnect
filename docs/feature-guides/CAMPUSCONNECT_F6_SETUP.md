# F6 Automatic and Manual Assignment

## Migration
Back up/export the database, then run `campusconnect_f6_ticket_assignment.sql` in Supabase SQL Editor after the base schema and combined upgrade migration.

## Behavior
- New tickets are assigned to the least-loaded active Staff account.
- When a staff profile has a department_id, matching-department staff are preferred. If no matching staff exists, the least-loaded staff member is selected globally.
- Admin/Staff can manually change the assignee in Ticket Details.
- New assignees receive an in-app notification.
- Existing tickets and assignments are not rewritten by the migration.

## Optional staff department mapping
Set a staff member's department using an Admin SQL session:
```sql
update public.profiles
set department_id = (select id from public.departments where name = 'IT & Network')
where email = 'staff@example.edu' and role = 'staff';
```

## Test
1. Ensure at least two Staff accounts exist.
2. Sign in as Student and submit tickets; verify assigned_to is populated where staff exists.
3. Open a ticket as Staff/Admin and select another assignee, then save.
4. Sign in as the newly assigned staff member and verify an assignment notification appears.
5. Check workload balancing:
```sql
select p.full_name, count(t.id) filter (where t.status not in ('Resolved','Closed')) as active_tickets
from public.profiles p left join public.tickets t on t.assigned_to=p.id
where p.role='staff' group by p.id,p.full_name order by active_tickets;
```
