# F26 Recurring Issues and F27 Ticket Merge
1. Run `campusconnect_f26_f27_recurring_merge.sql` after F1/F2/F3.
2. Admin Management/Analytics shows combinations of category, location and department with at least 3 tickets in the last 30 days.
3. Open a duplicate ticket as Admin, choose a destination ticket and merge.
4. The source ticket is closed and linked by merged_into; it is retained and not deleted.
5. Verify source ticket link:
```sql
select ticket_no,status,merged_into from public.tickets where merged_into is not null;
```
