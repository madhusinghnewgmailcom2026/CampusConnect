# Supabase migrations

This directory is intentionally waiting for a verified baseline migration.

The existing production database already contains schema changes that were
applied manually in the Supabase SQL Editor, including the CampusConnect
employment marketplace migration split into nine SQL parts.

Do not copy those SQL parts into this directory and do not enable production
deployment yet. Doing so could replay changes against the live database.

Before adding deployable migrations:

1. Authenticate to the correct Supabase project using the Supabase CLI.
2. Pull and inspect the current remote schema into a timestamped baseline
   migration, following the official Supabase existing-project workflow.
3. Reconcile the migration history for the nine manually applied marketplace
   parts. Verify the remote schema and migration history before any push.
4. Test future migrations against a separate development project first.

Only reviewed, forward-only migrations belong in this directory.
Never commit database passwords, access tokens, service-role keys, or
connection strings.
