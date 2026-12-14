# Supabase + GitHub automation setup (safe rollout)

## Current state

- Repository: `madhusinghnewgmailcom2026/CampusConnect`
- Supabase project ref: `ojqzqdtbpkpdtyyfqplq`
- The employment marketplace SQL was manually applied in nine parts.
- Those nine parts are **not yet registered** as Supabase CLI migration history.
- Do not run `database/employment_marketplace_v1.sql` or the nine parts again through an automated deploy.
- Do not enable automatic production database deployment until the remote schema baseline and migration history are reconciled.

## Why the one-time baseline matters

Supabase tracks applied migrations separately from Git. A migration file committed to Git can be run again if its version is absent from `supabase_migrations.schema_migrations`. The marketplace SQL has already been applied manually, so simply copying it into `supabase/migrations` and enabling `db push` could cause duplicate-object or other SQL errors.

Official references:
- https://supabase.com/docs/guides/deployment/branching/github-integration
- https://supabase.com/docs/guides/deployment/database-migrations
- https://supabase.com/docs/reference/cli/supabase-migration

## Safe activation sequence

1. In Supabase Dashboard, open **Project Settings → Integrations → GitHub Integration**.
2. Authorize Supabase and select this repository. Do not enable automatic branching or production deployment yet.
3. Bootstrap a Supabase CLI workspace and pull the **current remote schema** into a baseline migration. Use the project ref above and the database connection details from Supabase Dashboard → Connect. Never commit the database password or connection string.
4. Inspect the generated baseline. Confirm it includes the existing CampusConnect schema and the already-applied employment marketplace objects.
5. Reconcile the nine manually executed marketplace parts with migration history. Do not mark a migration applied unless its SQL effects are confirmed to exist on the target database.
6. Commit the baseline and subsequent timestamped migrations under `supabase/migrations/`.
7. Test new migrations against a separate development/preview database first.
8. Only after successful tests, configure a protected production deployment path. Require manual approval before any production database push.

## Ongoing workflow after bootstrap

- ChatGPT changes frontend/backend source files on a development branch.
- Database changes are added as new, timestamped files under `supabase/migrations/`.
- Pull requests are reviewed and tested before merge.
- Supabase applies only migrations absent from that database's migration history.
- Production deployment remains gated by an explicit approval.

## Secrets and safety

- Never put `SUPABASE_DB_PASSWORD`, access tokens, service-role keys, or connection strings in repository files.
- Store required credentials only in GitHub Actions secrets/environments if a later protected deployment workflow is added.
- The current GitHub Pages site and production Supabase database must remain unchanged during setup.
