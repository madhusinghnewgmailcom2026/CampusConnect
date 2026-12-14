# CampusConnect — Student Employment & Business Network

CampusConnect connects students with businesses offering paid projects, part-time work, internships and remote tasks. Students can register and apply without a platform signup fee. Employers create a business profile, complete administrator verification, publish opportunities and manage applicants and assigned work.

## Roles

- **Student:** browse published opportunities, apply, track applications and assignments, and submit completed work.
- **Employer:** request employer access, create a business profile, complete verification, post opportunities, review applications and manage work delivery.
- **Admin:** approve employer access, verify businesses, moderate opportunity listings and review platform activity.

## Technology

- Frontend: HTML5, CSS3 and vanilla JavaScript
- Authentication and database: Supabase Auth and PostgreSQL
- Authorization: PostgreSQL Row Level Security (RLS), role checks and database integrity triggers
- Hosting: GitHub Pages

## Main application files

- `index.html` — authentication and workspace shell
- `styles.css` — responsive interface
- `app.js` — authentication, profile and role-based workspace routing
- `employment.js` — opportunities, applications, employer verification, assignments and submissions

## Configuration and deployment

See [SETUP.md](SETUP.md). The production Supabase project is already provisioned for the current deployment. Do not replay historical Service Desk SQL scripts or run an unreviewed schema push.

## Business and payment scope

Student registration and job applications are free. The current employer-fee percentage is stored as a proposed platform setting and invoice records are a ledger placeholder. **No payment gateway, automated fee collection or student payout integration is currently connected.** Do not advertise payments as automated until a payment provider and its server-side verification flow are implemented.

## Security and release notes

- Employer accounts remain Student accounts until an Admin approves the request.
- Employers must have a verified business profile before posting opportunities.
- Database policies and triggers enforce role boundaries and protect application, assignment and submission ownership.
- Existing Supabase Auth users and Admin access are preserved during the replacement.
- The Service Desk tables are retained in the current database for rollback/data-retention safety; they are not used by this frontend.
- Complete browser testing with separate Student, Employer and Admin accounts before enabling production deployment.
