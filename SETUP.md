# CampusConnect — setup and deployment

CampusConnect is a static HTML/CSS/JavaScript campus service desk hosted on GitHub Pages, with Supabase Auth, PostgreSQL, Row Level Security (RLS), Realtime and private Storage.

## 1. Supabase database setup

For a new Supabase project, run these files in the order shown from **Supabase Dashboard → SQL Editor**:

1. `database/schema.sql` — core profiles, departments, tickets, comments and role approval.
2. `database/security_hardening.sql` — restricts profile and ticket permissions.
3. `database/campusconnect_45_features_master_migration.sql` — categories, locations, assignment, SLA, activity, analytics and related features.
4. `database/campusconnect_combined_upgrade.sql` — notifications, internal notes, saved responses, Lost & Found and announcements.
5. `database/campusconnect_final_repair.sql` — final permissions, missing fields, default categories/subcategories, ticket templates and private file storage.

For an existing CampusConnect database where the first four scripts have already been run, run **only step 5**. It is designed to be re-run safely and does not delete existing tickets, accounts, departments or other records.

After the SQL scripts finish, open **Project Settings → API** and verify the project URL and public anon/publishable key in `app.js`. Never put a Supabase service-role key in browser code.

## 2. Default ticket setup

The final repair migration ensures the six department-aligned main categories exist and adds these four subcategories under every active main category:

- Not Working
- Access / Login
- Repair / Maintenance
- Other

It also adds four student ticket templates: Wi-Fi / Network issue, Classroom Projector issue, Library Access issue and ID Card issue. Admins can manage categories, locations and templates from Management.

## 3. Create the first administrator

1. Register your account through the deployed site and confirm your email if confirmation is enabled.
2. In Supabase SQL Editor, use the administrator promotion statement at the end of `database/schema.sql`, replacing `YOUR_EMAIL_HERE` with the registered account email.
3. Sign out and sign in again. The Admin Management area should then appear.
4. Use Management → Role administration to assign staff/student roles or approve pending Staff/Admin requests.

New registrations are created as Student accounts. Selecting Staff or Admin during signup creates a pending request; it does not grant privileged access.

## 4. Storage and attachments

The final repair migration creates the private `campusconnect-uploads` bucket and scoped policies for profile photos, ticket attachments and Lost & Found images. Ticket attachments are visible to the ticket owner and campus staff/admin; profile photos are restricted to their owner; Lost & Found images are available to signed-in campus users.

## 5. Deploy with GitHub Pages

1. Open repository **Settings → Pages**.
2. Select **Deploy from a branch**, choose `main` and `/(root)`, then save.
3. Wait for deployment and use the Pages URL.
4. In Supabase **Authentication → URL Configuration**, set the Site URL to the deployed website URL and add it to Redirect URLs.

SQL files in `database/` and guides in `docs/` are not downloaded by the website during normal use.

## 6. Roles and feature scope

- **Student:** create and track personal complaints, reply to support, rate resolved tickets, use templates, browse campus services, knowledge base, Lost & Found, notices and service status.
- **Staff:** view and process the ticket queue, reply, update status/priority/assignment, use internal notes and saved responses, manage availability and view staff performance/emergency tickets.
- **Admin:** all operational controls plus user roles/requests, departments, categories, locations, templates, staff schedules, analytics, imports/exports, audit/error logs and service status.

The knowledge base currently uses built-in frontend articles. Notifications are in-app; email/SMS delivery and ERP integration are not included. SLA escalation is checked by the signed-in staff workspace, so it is not a guaranteed background scheduler when nobody is signed in.

## 7. Verification and troubleshooting

After the final SQL migration, sign out and back in. Test with separate Student, Staff and Admin accounts. Confirm that students see only their own tickets, staff/admin see the operational queue, and each role sees only its allowed workspace tabs. Test a ticket without attachments first, then with an attachment.

- **Setup required:** check the Supabase URL and public anon/publishable key in `app.js`.
- **Profile not found:** check the `on_auth_user_created` trigger and the matching profile row.
- **Permission denied on ticket creation:** confirm the final repair migration ran successfully.
- **Categories/templates missing:** confirm the final repair migration ran and sign out/in.
- **Files fail to upload:** confirm the private `campusconnect-uploads` bucket and storage policies exist.
- **Management missing:** verify the account's database role is `admin`, then sign out/in.

Before real institutional use, obtain university authorization and arrange backups, a privacy notice, data-retention rules and a security review.
