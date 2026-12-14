# CampusConnect — current setup and deployment

CampusConnect is a static HTML/CSS/JavaScript application hosted through GitHub Pages and backed by Supabase Auth and PostgreSQL.

## 1. Existing production configuration

The current deployment uses the existing Supabase project and existing GitHub repository. Its marketplace tables and role-security policies have already been provisioned in that database.

- Repository: `madhusinghnewgmailcom2026/CampusConnect`
- Production branch: `main`
- Supabase project reference: `ojqzqdtbpkpdtyyfqplq`

The browser application uses the Supabase publishable key in `app.js`. A publishable key is intended for browser use when RLS is correctly configured. Never place a Supabase service-role key or database password in frontend code.

**Do not run the old Service Desk SQL files, replay the marketplace setup chunks, or run `supabase db push` against production.** The live database already contains both the existing campus tables and the employment marketplace schema. Replaying historical scripts can cause schema drift or unwanted changes.

## 2. Authentication settings

In Supabase Dashboard → Authentication → URL Configuration:

1. Set the Site URL to the deployed GitHub Pages URL.
2. Add the same URL to the allowed Redirect URLs.
3. Keep email confirmation enabled if that is the intended account policy.

Students can register and apply for opportunities free of charge. A user who selects Employer during registration is created with the Student role and a pending employer-access request. Admin approval changes the account role to Employer.

## 3. GitHub Pages deployment

After the replacement pull request has passed review and browser QA:

1. Merge the approved replacement pull request into `main`.
2. In GitHub repository Settings → Pages, use the `main` branch and root folder.
3. Wait for the Pages deployment to complete.
4. Open the deployed URL in a private/incognito window and test each role.

Automatic production deployment is intentionally not enabled until the replacement is approved.

## 4. Required role tests

Use separate test accounts and verify:

- Student: register, sign in, browse published work, apply, view own applications and submit work assigned to that account.
- Employer: request access, receive Admin approval, create a business profile, receive business verification, post an opportunity and review applicants.
- Admin: sign in with the preserved Admin account, approve employer access, verify businesses and publish/reject opportunities.
- Security: confirm that a Student cannot read another Student's applications or assignments and cannot promote their own profile to Employer or Admin.

Record only tests that were actually performed. The current release still requires browser-level QA before production rollout.

## 5. Payment limitations

The current invoice view is a ledger placeholder. The proposed employer platform fee is not automatically charged, and the application does not currently collect employer payments or distribute student payouts. A payment gateway and secure server-side payment verification must be implemented before describing those functions as available.
