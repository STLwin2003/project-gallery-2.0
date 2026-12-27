# Supabase

This directory contains the Supabase CLI configuration for ProjectHub and the ordered SQL migrations for the database and security layer (Phases 2 and 6).

- `config.jsonc` — local CLI project config (project id `projecthub`, local auth redirect URLs for port `5173`).
- `migrations/` — forward-only migrations applied in filename order:
  1. `20261227000001_core_schema.sql` — seven application tables, constraints, indexes.
  2. `20261227000002_functions_and_triggers.sql` — triggers, hardened functions/RPCs, execute grants.
  3. `20261227000003_rls_policies.sql` — Row Level Security enablement and policies.
  4. `20261227000004_grants_storage_realtime.sql` — least-privilege grants, `project-images` bucket and storage policies, Realtime publication.
  5. `20261227000005_seed_categories.sql` — idempotent starter categories.
  6. `20261227000006_category_reassignment.sql` — admin-only atomic `reassign_category_and_delete(uuid, uuid)` RPC and execute grant.

## Local verification (no Docker required)

```bash
npm run test:db        # embedded PostgreSQL 17 + Supabase auth/storage stubs + 58 tests
npm run types:generate # regenerate src/types/database.ts from the migrations
```

The harness in `scripts/` installs only minimal Supabase-compatible schemas/roles to test the real migrations locally. It does not replace hosted verification.

## Applying to a hosted Supabase project

The migrations have **not yet been applied** to the hosted project; see [IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md) and [docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md) for the blocker and exact steps. Once credentials are available:

```bash
SUPABASE_ACCESS_TOKEN=<token> npx supabase link --project-ref <project-ref>
SUPABASE_ACCESS_TOKEN=<token> npx supabase db push
```

Keep access tokens and database passwords in local shell/CI secrets only, never in `VITE_*` variables or committed files. Do not commit `supabase/.temp/`, `.branches/`, or any file with secrets.

See [docs/DATABASE_SCHEMA.md](../docs/DATABASE_SCHEMA.md), [docs/SECURITY.md](../docs/SECURITY.md), and the [Supabase local development guide](https://supabase.com/docs/guides/local-development).
