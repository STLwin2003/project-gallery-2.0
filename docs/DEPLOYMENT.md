# ProjectHub — Deployment Guide

**Document status:** Deployment guide through Phase 8 (CI, host configs, headers/caching)
**Current status:** ProjectHub is **not deployed**. Phases 1–8 are implemented and verified locally: **34 test files / 259 unit/UI tests**, **58 database tests** on embedded PostgreSQL 17 across **six migrations**, and local browser smoke/responsive/accessibility checks pass. The migrations have **not been applied to a hosted Supabase project** (no Supabase admin credentials in this workspace; the configured host project has a legacy sibling-app schema), hosted Auth/Storage/Realtime behavior is unverified, and no hosting provider or domain has been selected. CI and static-host configuration files are committed and ready for the chosen host.

## 1. Architecture overview

- **Frontend:** static Vite single-page application (`dist/`) hosted on any static host/CDN with SPA fallback.
- **Backend:** hosted Supabase project (PostgreSQL, Auth, Storage, Realtime).
- **No custom server is required.** Trusted operations run as PostgreSQL functions; the service-role key is never part of the frontend deployment.
- **SPA routing:** every unknown path (`/projects/...`, `/admin/...`, etc.) must return `index.html` with HTTP 200 so React Router can resolve it.

## 2. Prerequisites

- Node.js `>= 22.22.0` and npm (matching `.nvmrc` and `package.json#engines`).
- A clean Supabase project (preferably separate staging and production projects).
- Supabase CLI available via `npx supabase` (Docker is not required to push migrations to a linked hosted project).
- Hosting account with environment-variable settings.
- A domain (optional but recommended for canonical URLs and auth redirects).

## 3. Build settings

| Setting                    | Value                                                       |
| -------------------------- | ----------------------------------------------------------- |
| Install command            | `npm ci`                                                    |
| Build command              | `npm run build`                                             |
| Output directory           | `dist`                                                      |
| Node version               | `22.22` or newer (repo `.nvmrc` is `26`; CI reads `.nvmrc`) |
| SPA fallback               | Required (configured per host; see §6)                      |
| Dev server (local only)    | `npm run dev`, port `5173`                                  |
| Production preview (local) | `npm run preview`, port `4173`                              |

`npm run build` runs `tsc -b` before `vite build`, so type errors fail deployment. Vite copies `public/_redirects` and `public/_headers` into `dist/` automatically.

## 4. Environment variables

Set these in the hosting provider’s build environment (and locally in `.env.local` for development):

| Variable                 | Required    | Example                                 | Notes                                                              |
| ------------------------ | ----------- | --------------------------------------- | ------------------------------------------------------------------ |
| `VITE_SUPABASE_URL`      | Yes         | `https://<ref>.supabase.co`             | Production Supabase project URL.                                   |
| `VITE_SUPABASE_ANON_KEY` | Yes         | `sb_publishable_...` or legacy anon JWT | Public key only. Safe to embed in the bundle; RLS protects data.   |
| `VITE_SITE_URL`          | Recommended | `https://projecthub.example`            | Canonical origin used for auth redirects. No trailing path needed. |

Rules:

- These are **build-time** variables. After changing them, trigger a new deployment/rebuild.
- Never add `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_PASSWORD`, `SUPABASE_ACCESS_TOKEN`, or any secret with a `VITE_` prefix to the frontend environment. See [SECURITY.md](./SECURITY.md).
- Preview deployments use their own origins; either add preview domains to Supabase Auth’s redirect allowlist or keep them out of auth testing. Do not put production keys/secrets into untrusted preview contexts.

## 5. Supabase production setup

### 5.1 Database and storage (implemented locally, hosted apply pending)

1. Create a **clean** Supabase project for ProjectHub and note its project URL and public key. The workspace’s current `.env` points at `ucrnnkgmsjompelydjin.supabase.co`, which contains an older sibling-app schema and must not be used as-is. Do not reuse that project without an explicit reconciliation/reset decision.
2. Verify the migrations locally first (no Docker or credentials needed):

   ```bash
   npm run test:db
   npm run types:generate
   ```

   `test:db` starts embedded PostgreSQL 17, installs minimal Supabase `auth`/`storage` stubs, applies all six migrations, and runs 58 tests. The harness stubs PostgREST JWT claims, so hosted runtime checks are still required after pushing.

3. From a trusted machine with Supabase admin credentials in local shell/CI secrets (never in `VITE_*` or committed files), link the CLI and push the migrations:

   ```bash
   SUPABASE_ACCESS_TOKEN=<token> npx supabase link --project-ref <project-ref>
   SUPABASE_ACCESS_TOKEN=<token> npx supabase db push
   ```

   Supply the database password only when CLI prompts or through a local secret environment variable; never commit it or put it in `.env.local` as `VITE_*`.

4. Apply every migration in `supabase/migrations/` in order and verify remote migration history matches the repository:

   - `20261227000001_core_schema.sql`
   - `20261227000002_functions_and_triggers.sql`
   - `20261227000003_rls_policies.sql`
   - `20261227000004_grants_storage_realtime.sql`
   - `20261227000005_seed_categories.sql`
   - `20261227000006_category_reassignment.sql`

5. Verify in the hosted project:

   - all seven application tables have RLS enabled and policies/grants match [SECURITY.md](./SECURITY.md);
   - all ten public functions use empty `search_path`, trigger functions have no client execute grant, and `reassign_category_and_delete` is executable only by `authenticated` with admin checked inside;
   - `project-images` bucket exists with public read, 5 MB limit, and JPEG/PNG/WebP/AVIF allowlist;
   - `notifications` is in the `supabase_realtime` publication;
   - the signup trigger creates `profiles` + a hard-coded `user` role and ignores `role` metadata;
   - real PostgREST requests with guest/user/admin sessions enforce the RLS matrix, including role self-assignment and forged-notification denial;
   - storage uploads reject disallowed MIME types/oversized files and non-admin writes;
   - Realtime events for `notifications` reach only the matching admin recipient;
   - `reassign_category_and_delete` atomically moves referencing projects and deletes the source category for an admin and fails for non-admins;
   - owner bootstrap SQL affects exactly one row (see §5.3).

6. Generate and commit updated types after schema changes:

   ```bash
   npx supabase gen types typescript --linked > src/types/database.ts
   # or regenerate from the migrations via the local PostgreSQL harness:
   npm run types:generate
   ```

   Format the result (`npx supabase` emits unformatted TypeScript; `npm run types:generate` formats automatically).

### 5.2 Authentication settings

In **Authentication → URL Configuration**:

- **Site URL:** `https://<production-domain>` (or the host’s production URL).
- **Redirect URLs (allowlist):**
  - `http://localhost:5173/**` (local development; `supabase/config.jsonc` also lists exact URLs below)
  - `http://localhost:5173/reset-password`
  - `http://localhost:5173/auth/callback`
  - `https://<production-domain>/**`
  - `https://<production-domain>/reset-password`
  - `https://<production-domain>/auth/callback`
- The app builds redirect URLs with `VITE_SITE_URL` when set (otherwise browser origin): `/auth/callback` handles confirmation and email-change links (`?next=%2Fprofile` for email changes), and `/reset-password` completes password recovery. If production origin differs from `VITE_SITE_URL`, links will not match the allowlist.
- `/**` wildcard entries are convenient for preview deploys but broader than necessary; prefer exact URLs for the canonical domain once the host is fixed.

In **Authentication → Providers → Email**:

- Enable email/password.
- Enable “Confirm email” for production. Local `supabase/config.jsonc` leaves confirmations disabled; the app handles both modes.
- Configure custom SMTP for reliable delivery before launch (Supabase’s default sender is rate-limited and intended for testing).
- Review password length, leaked-password protection, and rate limits. The client requires at least 8 characters; set hosted minimum password length to 8 (local config currently uses Supabase default 6) so server and client policy agree.
- Decide on “Secure email change”: the profile email-change form calls `updateUser({ email }, { emailRedirectTo })` and must be verified against the hosted setting (single or dual confirmation) during staging verification.
- Templates for confirmation, recovery, and email change should link through the Supabase verify endpoint so `/auth/callback` and `/reset-password` receive the PKCE code/error parameters.

### 5.3 Administrator bootstrap

After the owner registers in production, promote the account once using the SQL editor snippet in [SECURITY.md §4](./SECURITY.md#4-roles-and-administrator-bootstrap). Never expose role promotion through the frontend or a public RPC. Confirm the owner sees `/admin` and that a normal account gets the forbidden page plus database denials.

## 6. Hosting examples and committed configs

The repository includes configs for the common static hosts; use the one matching your chosen platform (all provide SPA fallback, headers, and caching):

### Vercel

- Framework preset: Vite (or “Other” with settings above); output directory `dist`.
- `vercel.json` (committed): rewrites all routes to `/index.html`, applies security headers/CSP, caches `/assets/*` immutably, and serves `/index.html` with `Cache-Control: no-cache`.
- Verify deep links (`/projects/example`, `/admin`, `/reset-password`) and response headers on a preview deployment.

### Netlify

- Build command `npm run build`; publish directory `dist`.
- `public/_redirects` (copied to `dist/_redirects`): `/* /index.html 200`.
- `public/_headers` (copied to `dist/_headers`): security headers/CSP and caching rules.

### Cloudflare Pages / other static hosts

- Build command `npm run build`; output `dist`.
- Cloudflare Pages supports `public/_redirects` and `public/_headers` as copied to `dist/`.
- Other static hosts: configure SPA fallback to `index.html` with status 200 and replicate the headers from `public/_headers`. Do not rely on a 404 rewrite for deep links.

### Local production preview

```bash
npm run build
npm run preview
```

The preview server serves the built bundle at <http://localhost:4173>. Vite preview does not apply `public/_headers`; headers/CSP/rewrites must be verified on the chosen host.

## 7. Security headers and caching

Configured in `public/_headers` (Netlify/Cloudflare Pages) and `vercel.json` (Vercel):

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `X-Frame-Options: DENY`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains` (serve HTTPS only; add preload only once the domain is stable)
- `Content-Security-Policy`:
  `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' https://*.supabase.co wss://*.supabase.co; manifest-src 'self'`
  - `connect-src` allows Supabase REST/Auth/Storage and Realtime websockets; tighten to the exact project origin if desired.
  - `img-src` allows arbitrary HTTPS cover/screenshot/avatar URLs plus `data:` fallbacks; tighten if media moves fully to one Supabase host.
  - `style-src 'unsafe-inline'` is currently needed for inline width/height style attributes in analytics bars and image fallbacks; revisit if those become CSS classes.
  - `script-src 'self'` works because the production build has no inline scripts or `eval`.
- Vite emits content-hashed assets under `/assets/`; cache them long-term (`public, max-age=31536000, immutable`). Serve `index.html` with `no-cache` so deployments take effect immediately.

Always validate headers/CSP on the real host and test auth redirects, Realtime websockets, Storage images, admin uploads, and external HTTPS avatars/covers before enforcing any stricter policy.

## 8. CI/CD and release checklist

- **GitHub Actions:** `.github/workflows/ci.yml` runs on pushes to `main` and pull requests with `contents: read`, concurrency cancellation, Node from `.nvmrc`, `npm ci`, `npm run format:check`, lint, typecheck, unit/UI tests, database/RLS/RPC tests (`npm run test:db` on embedded PostgreSQL 17), and production build.
- **Local:** `npm run check` runs lint, typecheck, Vitest, database tests, and build in sequence; pair with `npm run format:check`.
- The embedded PostgreSQL binary is platform-specific (`@embedded-postgres/*`); the workflow uses `ubuntu-latest`. If the repo moves CI runner platforms, confirm a matching Linux package exists.

Before production release:

- [ ] All phases through 8 are complete and `IMPLEMENTATION_STATUS.md` is current.
- [ ] `npm run check` and `npm run format:check` pass on the release commit and CI is green.
- [ ] Production Supabase migrations (all six) are applied and verified; backups/PITR reviewed.
- [ ] RLS/security tests pass against staging with guest/user/admin accounts; like concurrency, notifications Realtime isolation, category reassignment, and Storage MIME/size/delete are verified.
- [ ] Storage bucket limits and policies are active.
- [ ] Auth Site URL, redirect allowlist (including `/auth/callback` and `/reset-password`), SMTP, email templates, confirmation setting, password minimum, and secure email change are configured and exercised.
- [ ] Owner account registered and promoted; no other admin accounts exist unintentionally.
- [ ] Production env variables are set for the correct environment; no secrets use `VITE_`.
- [ ] Deep links, 404 handling, security headers/CSP, and asset caching verified on the production domain.
- [ ] SEO metadata/favicon checked (Open Graph/Twitter tags included in `index.html`; add a social preview image if desired).
- [ ] Manual smoke: guest browse/search/details, guest like prompt + return, user like/unlike/notification, admin CRUD/upload/publish/category reassignment/notifications/analytics, profile update, mobile layouts, keyboard/focus behavior.
- [ ] Rollback plan and release owner identified.

## 9. Rollback and incident response

- **Frontend:** redeploy the previous successful build/commit. Content-hashed assets make rollback immediate; keep `index.html` uncached.
- **Database:** migrations are forward-only in production. Write a corrective migration instead of editing applied history; restore from backup/PITR only with owner approval and an explicit data-loss assessment.
- **Leaked secret:** rotate the affected Supabase secret/access token immediately, update CI/host secrets, review logs, and redeploy. If a service-role key reached a frontend bundle, rotation is mandatory even if the deployment is removed.
- **Auth/redirect issue:** update Supabase URL configuration and rebuild if `VITE_SITE_URL` changes. Confirm local and production redirect lists remain separate where possible.
- **Storage orphan cleanup:** safe to retry idempotently; database references are removed before object deletion by design. Failed best-effort object deletes can leave harmless unreferenced blobs.

## 10. Not yet provided / remaining user actions

- **Hosted Supabase project + credentials:** choose a clean project and provide `SUPABASE_ACCESS_TOKEN`/database password in local shell or CI secrets (never `VITE_*`). Apply all six migrations and run hosted verification. Current `.env` only has the legacy project URL/public key.
- **Hosted Auth/SMTP/redirect configuration and real-inbox verification** (confirmation, recovery, email change, PKCE callbacks).
- **Hosting choice, domain, production env vars, and live deployment** — configs for Vercel/Netlify/Cloudflare are committed, but none has been validated on a real host.
- **Hosted role-based end-to-end checks** (and Playwright if desired; not installed in this workspace).
- **Automated accessibility/performance audit** (axe/Lighthouse not run here), optional social preview image, monitoring/backups setup, and a storage orphan sweep script if needed.
- A verified live deployment. This guide is the checklist; it does not claim those steps have happened.
