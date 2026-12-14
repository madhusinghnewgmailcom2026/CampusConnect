# Supabase migrations

This directory is intentionally waiting for a verified baseline migration.

The production database already contains schema changes applied manually in
the Supabase SQL Editor, including the CampusConnect employment marketplace
migration split into nine SQL parts.

Do not copy those SQL parts here or enable production deployment yet. That
could replay changes against the live database.

Before adding deployable migrations:
1. Authenticate the Supabase CLI to the correct hosted project.
2. Pull and inspect the current remote schema into a timestamped baseline.
3. Reconcile migration history for the nine manually applied marketplace
   parts, then verify schema and history before any database push.
4. Test future migrations against a separate development project first.

Only reviewed, forward-only migrations belong here. Never commit database
passwords, access tokens, service-role keys, or connection strings.
