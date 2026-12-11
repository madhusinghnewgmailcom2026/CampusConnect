# CampusConnect — setup and deployment

CampusConnect is a browser-based campus service desk for the Major Project-I (BCS20S711). The current build uses a static frontend and Supabase for authentication, PostgreSQL storage and row-level security.

## 1. Create the backend

1. Create a free project at https://supabase.com.
2. Open **SQL Editor → New query**.
3. Paste and run all of `supabase/schema.sql`.
4. Open **Project Settings → API** and copy the Project URL and `anon` / publishable key.
5. Open `app.js` and replace:
   - `YOUR_SUPABASE_PROJECT_URL`
   - `YOUR_SUPABASE_ANON_KEY`
6. Save the file. The anon key is intended for browser use; never put a service-role key in frontend code.

## 2. Create the first administrator

1. Open the deployed site and register your own account.
2. Confirm your email if Supabase email confirmation is enabled.
3. In Supabase → SQL Editor, run the final `update public.profiles...` statement from `supabase/schema.sql`, replacing `YOUR_EMAIL_HERE` with your registered email.
4. Sign out and sign in again. The Management page will now be visible.
5. Use Management → Role administration to assign staff/admin/student roles to other registered users.

Do not expose administrator credentials or service-role keys. Keep administrator accounts limited.

## 3. Test locally

The project is static. Open `index.html` in a browser after configuring Supabase. If your browser blocks module/CDN behavior on a local file, use a local static server or deploy to GitHub Pages.

## 4. Deploy free with GitHub Pages

1. Create/sign in to GitHub and create a **public** repository named `campusconnect`.
2. Upload `index.html`, `styles.css`, `app.js`, `supabase/`, `docs/`, and this README/SETUP file to the repository root.
3. In GitHub repository settings, open **Pages**.
4. Under Build and deployment, select **Deploy from a branch**, branch `main`, folder `/ (root)`, then Save.
5. Wait for the Pages deployment workflow to finish. Your site URL will appear in the Pages section, typically `https://YOUR-USERNAME.github.io/campusconnect/`.
6. In Supabase → Authentication → URL Configuration, set the Site URL to the GitHub Pages URL and add that URL to Redirect URLs.

## 5. Important configuration

- The Supabase free tier has usage limits and may pause inactive projects.
- Use realistic test accounts and non-sensitive sample issue data for demonstration.
- This build does not currently upload attachments, send email notifications, or provide a production SLA.
- Do not use the anon key as a secret. Database security is enforced through RLS policies.
- Before real institutional use, arrange a security review, backups, privacy notice, retention policy and university authorization.

## 6. Feature checklist

- Email/password registration and login
- Student, staff and administrator roles
- Student-owned ticket visibility
- Staff-wide ticket queue
- Ticket creation, status, priority and department assignment
- Automatic ticket number and audit log trigger
- Workload overview and status breakdown
- Ticket search and filters
- Knowledge base
- Department administration and role management

## 7. Troubleshooting

- **Setup required message:** URL/key placeholders remain in `app.js`.
- **Profile not found:** confirm the SQL trigger was created and register again; for existing accounts, insert a matching row into `profiles`.
- **Email confirmation:** check the email inbox or disable confirmation only for a controlled demo environment.
- **Permission denied:** verify that the SQL schema and RLS policies were applied. Do not solve this by disabling RLS.
- **Management tab missing:** promote your account using the first-admin SQL step, then sign out/in.
