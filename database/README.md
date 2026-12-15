# Database notes

The active Supabase project already contains the employment marketplace schema and its Row Level Security policies. Do not replay the retired Service Desk SQL scripts or run an unreviewed production schema push.

Database changes for the current production project are applied through reviewed Supabase migrations. The current frontend expects the existing `profiles`, `employer_profiles`, `employment_jobs`, `employment_applications`, `employment_assignments`, `employment_submissions` and `employer_invoices` tables.

A clean-room bootstrap/export for a brand-new Supabase project has not yet been prepared. Do not use historical Service Desk migrations as a bootstrap for this application.
