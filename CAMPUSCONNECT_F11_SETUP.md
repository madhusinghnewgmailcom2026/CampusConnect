# F11 Bulk Ticket Actions
1. Run `campusconnect_f11_bulk_actions.sql` in Supabase SQL Editor (idempotent permission grant).
2. Sign in as Staff/Admin and open Ticket Queue.
3. Select multiple tickets (or Select all visible).
4. Choose any combination of status, priority and assignee changes. Leave a field on its “Keep…” option to preserve it.
5. Apply and verify all selected rows update.
6. Sign in as Student and verify bulk controls are not available in the staff queue.
