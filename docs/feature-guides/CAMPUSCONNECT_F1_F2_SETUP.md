# CampusConnect Foundation — F1 and F2

## Before running SQL
1. In Supabase Dashboard, open **Database → Backups** and confirm a recent backup is available. On a free project where managed backups are limited, export the relevant `tickets` table (CSV) before migration.
2. Do not drop or rename the existing `tickets.category` or `tickets.location` columns. These migrations intentionally retain them for backward compatibility.
3. Open Supabase **SQL Editor**.

## Run migrations in order
1. Run `campusconnect_f1_ticket_categories.sql`.
2. After F1 succeeds, run `campusconnect_f2_ticket_locations.sql`.

Both scripts are additive and use `IF NOT EXISTS` / replaceable triggers and policies. They do not delete existing ticket records. Existing category and location text values are copied into the new reference tables and linked where possible.

## What changed
- `ticket_categories`: admin-managed parent categories and subcategories, optional department link, active/inactive state.
- `tickets.category_id`: normalized category relation. The old `tickets.category` text remains synchronized for existing lists and exports.
- `campus_locations`: admin-managed building, floor, room and optional label.
- `tickets.location_id`: normalized location relation. The old `tickets.location` text remains synchronized.
- Admins manage categories and locations in **Management → Ticket setup**. Deactivation is used instead of hard deletion so historical tickets remain understandable.
- Students select a category, optional subcategory, and campus location while raising a ticket. “Other / not listed” preserves a typed location when needed.
- Category selection uses the category's linked department when one is configured.

## Test steps
1. Sign in as Admin and open **Management**.
2. Under **Ticket setup**, add a top-level category (for example, Facilities), then add a subcategory (for example, Classroom equipment) and optionally link a department.
3. Add a campus location (building, floor and room).
4. Deactivate and reactivate a test category/location to verify they are hidden from student choices while inactive and preserved in history.
5. Sign in as Student, raise a test ticket, choose the new category/subcategory and location, and submit.
6. Verify the ticket appears in My Complaints with the selected category and location.
7. Sign in as Staff/Admin and open the ticket details; confirm category, department and location are correct.
8. Verify old tickets still display their previous category and location.

## Verification queries (read-only)
```sql
select count(*) as category_count from public.ticket_categories;
select count(*) as active_categories from public.ticket_categories where is_active;
select count(*) as location_count from public.campus_locations;
select count(*) as active_locations from public.campus_locations where is_active;
select count(*) as tickets_with_category_id from public.tickets where category_id is not null;
select count(*) as tickets_with_location_id from public.tickets where location_id is not null;
```

No new paid service, account, CDN or external runtime dependency is introduced.
