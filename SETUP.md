# CampusConnect — setup and deployment

CampusConnect is a browser-based campus service desk for the B.Tech Major Project-I. The current repository uses a static HTML/CSS/JavaScript frontend and Supabase for authentication, PostgreSQL storage and row-level security.

## 1. Configure the Supabase backend

1. Create a Supabase project.
2. Open **SQL Editor → New query**.
3. Copy the complete contents of `database/schema.sql` into the query editor and run it.
4. Open **Project Settings → API** and copy the Project URL and the public anon/publishable key.
5. In `app.js`, set `SUPABASE_URL` and `SUPABASE_ANON_KEY` to those values.
6. Save and commit the configured frontend only if the repository is private or you are comfortable publishing the public project URL and anon key. Never place a Supabase service-role key in browser code.

The anon/publishable key is designed for browser use. Database access must remain protected by the Row Level Security policies in `database/schema.sql`.

## 1A. Upgrade an already-configured Supabase database

If your existing Supabase project already has the earlier CampusConnect schema installed, run `database/security_hardening.sql` in **Supabase Dashboard → SQL Editor → New query**. Execute the complete script once. It is safe to re-run. Do not run the complete base schema just to apply this upgrade.

For a brand-new Supabase project, use the complete `database/schema.sql` file above; it already includes the hardening changes.

## 2. Create the first administrator

1. Open the deployed site and register your account.
2. Confirm your email if email confirmation is enabled in Supabase.
3. In Supabase **SQL Editor**, run the administrator setup statement at the end of `database/schema.sql`, replacing `YOUR_EMAIL_HERE` with the registered account email.
4. Sign out and sign in again. The Management page should then be available.
5. Use Management → Role administration to assign staff/student roles to other registered accounts.

Keep administrator accounts limited. Do not share passwords or service-role keys.

## 3. Run and test locally

The frontend is static. Open `index.html` through a local static web server after configuring Supabase. A local server is recommended because browser security restrictions can affect scripts opened directly from a `file://` URL.

## 4. Deploy the existing repository with GitHub Pages

This project already contains its frontend files in the repository root: `index.html`, `styles.css`, `app.js` and `enhancements.js`.

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Select the intended branch and the `/(root)` folder, then save.
4. Wait for the Pages deployment to complete and use the URL shown in the Pages settings.
5. In Supabase **Authentication → URL Configuration**, set the Site URL to the deployed website URL and add the same URL to the Redirect URLs list.

SQL files in `database/` and guides in `docs/` are repository reference material. The browser does not download them as part of normal website loading.

## 5. Current scope and limitations

- Email confirmation depends on the Supabase Auth settings.
- The current release does not provide file attachments, email/SMS notifications, SLA escalation or university ERP integration.
- The knowledge base is currently static frontend content.
- Ticket comments and a user-facing audit timeline require further interface implementation.
- Staff assignment requires its complete user-interface workflow and live permission testing.
- Supabase free-tier limits and inactivity policies may affect availability.

Before real institutional use, obtain university authorization and arrange security review, backups, privacy notice, data-retention rules and operational ownership.

## 6. Troubleshooting

- **Setup required message:** check the Supabase URL and public anon/publishable key in `app.js`.
- **Profile not found:** verify that the auth trigger in `database/schema.sql` was installed. Existing accounts may need a profile row.
- **Email confirmation:** check the registered inbox and Supabase Auth email settings.
- **Permission denied:** verify that the SQL schema and policies were applied. Do not fix permission errors by disabling RLS.
- **Management page missing:** verify that the correct account was promoted to admin, then sign out and sign in again.

## Account type requests

The signup form offers Student, Staff and Admin account types. Every new Auth account is created with the database role `student`. Staff/Admin selections are stored as pending requests; an existing administrator must approve them before privileged access is granted. For an existing Supabase project, run `database/account_role_requests.sql` once in the Supabase SQL Editor after updating the frontend. For a fresh database, use the updated `database/schema.sql`.
