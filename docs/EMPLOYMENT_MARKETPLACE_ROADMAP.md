# CampusConnect Student Employment Marketplace

## Business model

CampusConnect will operate an employer-funded student employment marketplace. Students will not pay a registration fee or platform commission. Employers pay CampusConnect for successful placements/completed work and may later purchase optional subscriptions or featured listings.

## Existing application audit (repository snapshot)

- Frontend: static HTML/CSS/JavaScript (index.html, styles.css, app.js, enhancements.js).
- Backend: Supabase Auth, PostgreSQL, RLS and private Storage.
- Current profile roles in the original schema: student, staff, admin.
- New registrations are created as Student profiles; Staff/Admin requests are approval-gated.
- Current navigation and route authorization are role-based in enhancements.js.
- Existing campus ticket workflows and data must remain intact.
- Existing database migrations are incremental and include legacy-compatible repairs. Employment changes must be additive and must not drop or rewrite ticket data.
- Current project deployment is GitHub Pages. No payment provider or server-side payment verification has been configured in this repository.

## Target roles

1. Student: create a skills profile, discover suitable work, apply, track assignments, submit deliverables and view payment status.
2. Employer: create a business profile, pass verification, post jobs, review applicants, select students, review submissions and pay CampusConnect invoices.
3. Staff: retain existing campus service-desk responsibilities.
4. Admin: retain existing campus administration and gain employer/job moderation, dispute handling and revenue reporting.

Employer access must be approval-gated. A public signup request must never grant the Employer role directly.

## Employer-funded revenue rules

- No student registration fee.
- No student-side commission deducted from agreed student compensation.
- Employer platform fee is invoiced separately from the student's agreed compensation.
- Pilot proposal: a 10% employer success fee, disclosed before an employer publishes a paid task. This is a test price, not a final tariff.
- Subscription and featured listings are later options, not prerequisites for the first pilot.
- Do not hold student funds in CampusConnect's own account. Initially, employer pays the student directly and pays the separately invoiced platform fee to CampusConnect. Any escrow/split settlement requires a suitable marketplace payment provider and legal/compliance review.

## Implementation sequence

1. Preserve a baseline and work on this feature branch, not directly on main.
2. Add an additive Supabase migration for employer profiles, jobs, applications, assignments, submissions, invoices and payment records, with strict RLS and server-controlled status/fee fields.
3. Extend the existing signup request flow with an Employer request; Admin approval is required before employer privileges are granted.
4. Add role-specific Employer and Student employment screens while preserving all existing campus service-desk screens.
5. Add employer invoice generation and manual payment reconciliation first. Do not mark invoices paid from browser input.
6. Add automated payment-provider integration only after selecting a provider and implementing trusted server-side webhook verification.
7. Test with separate Student, Employer, Staff and Admin accounts, including cross-account access denial and existing ticket regression tests.
8. Merge to main and deploy only after review and user confirmation.

## Safety and data-protection constraints

- Never expose Supabase service-role keys in browser code.
- Enable RLS on every new table; deny access by default.
- Students can read/update only their own employment profile and applications; they cannot alter employer invoices or payment status.
- Employers can access only their own business profile, jobs, applicants to their jobs and associated work records.
- Admin-only operations must be checked in the database, not merely hidden in the UI.
- Store minimal personal data; do not collect Aadhaar, bank credentials or other sensitive identity data in the first pilot.
- Publish clear job terms, compensation, expected hours, deadlines, cancellation/refund rules and dispute handling before a student accepts work.
- Do not promise guaranteed jobs or earnings. Moderate suspicious, unpaid, illegal or misleading job posts.

## Initial pilot

Start with a limited Bhopal pilot: a small set of verified local employers and a limited student cohort. Measure genuine published jobs, applications, completed work, on-time payments, employer repeat usage, disputes and platform operating cost before expanding.

## Current status

- [x] Repository and core role/navigation design inspected.
- [x] Dedicated feature branch created.
- [x] Additive database migration drafted (not yet executed on Supabase; requires SQL review and backup).
- [x] Employer signup request and Admin role-approval path added.
- [x] Initial Student job browsing/application and Employer profile/job screens added (awaiting integration tests).
- [ ] Invoice/payment reconciliation implemented.
- [ ] Security and regression tests completed (not yet run).
- [ ] Production deployment approved.
