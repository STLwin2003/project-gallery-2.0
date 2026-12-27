# ProjectHub

A public-facing personal project portfolio and gallery built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, and **Supabase**.

> **Current status:** Phases 1–8 are implemented and verified locally (34 test files / 259 unit/UI tests plus 58 database tests on embedded PostgreSQL 17). **The migrations have not yet been applied to a hosted Supabase project** because this workspace has no Supabase admin credentials, and the configured project still uses an older schema. Hosted authentication, Storage, Realtime, and role-based end-to-end checks therefore remain pending, and no live deployment has been made yet. CI and static-host configuration (SPA fallback, security headers, caching) are committed and ready to use once a host and hosted Supabase project are chosen. See [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md).

## Tech stack

| Area         | Choice                                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------------------- |
| UI           | React 19, TypeScript 6 (strict), Tailwind CSS 4, Lucide icons                                             |
| Build        | Vite 8                                                                                                    |
| Routing      | React Router 8                                                                                            |
| Server state | TanStack Query 5                                                                                          |
| Backend      | Supabase (PostgreSQL schema, RLS, trusted RPCs, Storage bucket/policies, Realtime publication)            |
| Quality      | ESLint 10, Prettier 3, Vitest 5, Testing Library, embedded PostgreSQL 17 database/RLS test harness        |
| Delivery     | GitHub Actions CI, `vercel.json`, Netlify/Cloudflare `_redirects` and `_headers` (host choice still open) |

## Requirements

- Node.js **>= 22.22.0** (see `.nvmrc`)
- npm
- A clean hosted Supabase project for live data/auth/storage/realtime. Docker is **not** required: the database test suite uses an embedded PostgreSQL 17 binary installed by `npm install`.

## Getting started

```bash
npm install
cp .env.example .env.local
# Edit .env.local with your Supabase project URL and public anon/publishable key
npm run dev
```

Open <http://localhost:5173>.

The app still boots without credentials so the pages stay browsable: a setup banner appears, and data-driven pages show a setup panel explaining what is missing instead of empty content. Restart the dev server after changing `.env.local`.

> **Never** put a Supabase `service_role` key, secret key, or personal access token in any `VITE_` variable. Everything prefixed with `VITE_` is bundled into the browser. As a last line of defense, the client rejects credentials that look like secrets or service-role keys and shows an unsafe-configuration warning.

## Environment variables

| Variable                 | Required | Purpose                                                                                                                                                                  |
| ------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `VITE_SUPABASE_URL`      | Yes      | Supabase project URL, for example `https://<ref>.supabase.co`. `http://` is accepted only for localhost.                                                                 |
| `VITE_SUPABASE_ANON_KEY` | Yes      | Public anon or publishable key. Used by the browser client.                                                                                                              |
| `VITE_SITE_URL`          | No       | Validated canonical site origin used to build email-confirmation, email-change, and password-reset redirect URLs. Defaults to the browser origin; set it for production. |

Copy `.env.example` to `.env.local`; real environment files are ignored by Git.

## Scripts

| Command                  | What it does                                                                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`            | Start the Vite dev server on port 5173.                                                                                                                                               |
| `npm run build`          | Type-check and build the production bundle to `dist/`.                                                                                                                                |
| `npm run preview`        | Serve the production build locally on port 4173.                                                                                                                                      |
| `npm run lint`           | Run ESLint with zero warnings allowed.                                                                                                                                                |
| `npm run typecheck`      | Run the strict TypeScript project build without emitting files.                                                                                                                       |
| `npm test`               | Run the Vitest suite once (34 files / 259 tests).                                                                                                                                     |
| `npm run test:watch`     | Run Vitest in watch mode.                                                                                                                                                             |
| `npm run test:db`        | Apply all six migrations to a throwaway local PostgreSQL 17 database and run the 58 schema/RLS/security/RPC/storage tests.                                                            |
| `npm run types:generate` | Regenerate `src/types/database.ts` from the migrations using the Supabase CLI against a throwaway local PostgreSQL 17 database (requires `npx supabase`, which may download the CLI). |
| `npm run format`         | Format the repository with Prettier.                                                                                                                                                  |
| `npm run format:check`   | Check formatting without changing files.                                                                                                                                              |
| `npm run check`          | Run lint, typecheck, unit tests, database tests, and the production build in sequence.                                                                                                |

## Project structure

```text
.github/workflows/       CI: install, format check, lint, typecheck, unit/UI tests, DB tests, build
src/
├── components/
│   ├── common/          Brand, container, buttons, fields, form alerts, GitHub icon, loading state
│   └── layout/          Public layout, admin layout, header, footer, setup banner, scroll handling
├── config/              Site metadata and current phase label
├── contexts/            AuthProvider, AppProviders, auth context
├── features/
│   ├── admin/           Admin hooks, validation, forms, image manager, dialogs/states
│   ├── auth/            Auth validation, mutation hooks, shared auth page shell/components
│   ├── home/            Homepage sections (hero, featured/latest, categories, about teaser)
│   ├── likes/           Like/unlike mutations and cache reconciliation
│   ├── notifications/   Notification queries, mark-read mutations, Realtime subscription
│   ├── profile/         Profile/liked-project hooks, avatar, edit/email forms, error state
│   └── projects/        Project list URL state, query hooks, cards, grid, filters, pagination, states
├── hooks/               useAuth, useSupabaseConnection, useDocumentTitle
├── lib/                 Environment validation, Supabase client, health probe, query client
├── pages/
│   ├── admin/           Dashboard, projects CRUD, project form, categories, notifications, analytics
│   ├── auth/            Login, register, forgot/reset password, auth callback
│   ├── errors/          Forbidden, not found, and route error pages
│   ├── public/          Homepage, gallery, project details, About
│   └── user/            Profile, my liked projects
├── routes/              Route table and RequireAuth / RequireAdmin / RequireGuest guards
├── services/            Data-access functions (auth, profile, likes, projects, admin, notifications, storage)
├── styles/              Tailwind theme tokens, base styles, motion preferences
├── test/                Vitest setup, fake Supabase client, render helpers, fixture factories
├── types/               Auth, profile, project, admin, notification domain types + generated Supabase types
└── utils/               Class-name, safe-URL, safe-redirect, and date helpers
docs/                    Specification, schema, security, deployment
public/                  Favicon, SPA `_redirects`, security/caching `_headers`
scripts/                 Local database test harness, type generator, shared local Postgres helper
supabase/                Supabase config and ordered SQL migrations
vercel.json              Vercel SPA rewrite, security headers, and asset caching
```

The structure is feature-first. Database queries stay in `services/`; TanStack Query hooks in `features/` wrap them, and UI components do not contain raw Supabase queries or raw error messages.

## What works today

### Phase 1 — Foundation

- Responsive public shell with skip link, sticky header, accessible mobile navigation, footer, 404 page, and route-level error boundary.
- Validated public environment configuration. Missing values, placeholders, invalid URLs, and secret-like keys are rejected without logging secrets.
- Lazy Supabase browser client using only the anon/publishable key, with PKCE, session persistence, and token auto-refresh.
- Auth provider that restores sessions, reads roles from `user_roles`, and exposes `signOut` / `refreshRole`.
- `RequireAuth`, `RequireAdmin`, and `RequireGuest` route guards that fail closed.
- Vendor code splitting, self-hosted fonts, reduced-motion support, linting, formatting, type-checking, tests, and documentation.

### Phase 2 — Database and security (local; hosted apply pending)

- Ordered migrations in `supabase/migrations/` creating `profiles`, `user_roles`, `categories`, `projects`, `project_images`, `likes`, and `notifications` with named check constraints, case-insensitive unique indexes, search/statistics indexes, and idempotent starter categories.
- Hardened triggers/functions (`is_admin`, `like_project`, `unlike_project`, `mark_notification_read`, `mark_all_notifications_read`, signup handling, published-at maintenance, like-count sync) with `SET search_path = ''` and fully qualified identifiers, plus signup metadata sanitization and trigger-owned field protection.
- RLS enabled on all seven tables with guest/registered-user/admin policies, least-privilege column grants, admin-only writes to the public `project-images` bucket (5 MB, JPEG/PNG/WebP/AVIF), and Realtime publication of `notifications`.
- Generated `src/types/database.ts` from the migrations using the Supabase CLI.
- `npm run test:db` runs 58 database tests on embedded PostgreSQL 17 covering schema constraints, signup trigger, owner bootstrap, guest/user/admin access, role self-assignment and forged notification denial, atomic likes and concurrent duplicate likes, notification isolation/read RPCs, category reassignment, deletion behavior, and storage policies.

### Phase 3 — Public portfolio (local; hosted data pending)

- Full public homepage (`/`): hero with a decorative gallery preview, featured projects, latest projects, categories, and an About teaser with contact/source links. Sections load independently with skeletons, empty states, and recoverable error states.
- Project gallery (`/projects`): responsive grid of published projects with server-side search by title, category filter (by slug), newest/most-liked sorting, and pagination. State is URL-driven (`q`, `category`, `sort`, `page`); unknown categories and empty results have dedicated states.
- Project details (`/projects/:slug`): cover image, description, objectives, technologies, screenshot gallery, publication date, like count, Related projects, and validated external GitHub/demo links. Drafts/archived projects return not-found for guests/users; administrators can preview them through RLS with an `Admin preview` banner.
- About page (`/about`): project story, principles/stack highlights, `/about#setup` local setup instructions, and GitHub contact links.
- Data layer: `src/services/projects.service.ts` narrows generated rows to typed domain models, never surfaces raw Supabase errors, escapes search wildcards, and enforces published-only queries in addition to RLS.

### Phase 4 — Authentication and accounts (local; hosted auth pending)

- Email/password flows: `/login`, `/register` (optional username, confirmation-required and immediate-session modes, resend confirmation), `/forgot-password` (non-enumerating), `/reset-password` (recovery session and expired-link handling), and `/auth/callback` (confirmation and email-change links).
- Signed-in shell: header desktop/mobile account actions, profile, liked projects, sign-out, and query-cache clearing on sign-out, failed restore, and account switches.
- `/profile` (protected): avatar with initials fallback, username, bio, member-since date, owner-only email, edit form for username/bio/avatar, email-change flow through Supabase confirmation, sign-out, and liked-projects preview.
- Safe redirects: `RequireGuest` keeps signed-in users out of guest-only routes; `RequireAuth` protects `/profile` and `/my-likes`; return paths accept only validated internal paths.

### Phase 5 — Likes (local; hosted RPC verification pending)

- Like/unlike button on published project details backed by the `like_project` / `unlike_project` RPCs with pending states, safe error mapping, and cache reconciliation across project lists, details, related projects, profile preview, and `/my-likes`.
- Current-user liked state is read from the user’s own `likes` row under RLS; guests get a clear login/register prompt that returns them to the original project after authentication.
- `/my-likes` and the profile preview are fully interactive (remove like in place); read-only counts remain for guests and admin previews of unpublished projects.
- Concurrent and repeated like requests rely on the database unique constraint and RPC idempotency; likes never bypass RPCs.

### Phase 6 — Administrator dashboard and CRUD (local; hosted admin verification pending)

- `/admin` is mounted behind `RequireAdmin` and `AdminLayout` with desktop sidebar, mobile menu, unread badge, and quick links. Admin routes do not use the public footer layout.
- Dashboard overview: total/published/draft/archived/featured projects, registered users, total likes, category breakdown, most-liked projects, recent notifications, and quick actions.
- Project management: list with title search, category/status filters, and pagination; create/edit form with validation, slug suggestion, category, technologies, URLs, status, featured flag; publish/unpublish and delete with confirmation dialog. Cover and screenshot uploads validate MIME type and 5 MB size client-side, use unique UUID storage paths, commit DB changes before best-effort storage cleanup, and report harmless-orphan cleanup failures.
- Categories: create/edit/delete with duplicate and in-use error mapping. Deleting a category that still has projects uses the admin-only `reassign_category_and_delete` RPC to atomically move projects and delete the category in one transaction (migration 6).
- Admin errors use `AdminDataError` codes and friendly messages; raw Supabase errors are never surfaced.

### Phase 7 — Notifications and analytics (local; hosted Realtime verification pending)

- Durable notifications created by `like_project` for every admin, listed under RLS for the signed-in recipient, with All/Unread filters, mark-one-read, mark-all-read, related-project links, and empty/error/loading states.
- Unread badge count in the public header and admin sidebar/mobile navigation, updating through query invalidation.
- Supabase Realtime subscription on `notifications` filtered by `recipient_id=eq.<userId>` invalidates notification queries while the admin workspace is open; history survives offline periods.
- `/admin/analytics`: summary cards, projects by status, projects by category, likes activity over the last six UTC months, and most-liked projects. Charts are accessible HTML/CSS with text summaries (no chart library added).

### Phase 8 — Testing and deployment configuration (local; deploy pending)

- CI workflow (`.github/workflows/ci.yml`) runs `npm ci`, format check, lint, typecheck, unit/UI tests, database/RLS/RPC tests, and production build on pushes to `main` and pull requests.
- Static-host SPA fallback and security headers/caching: `public/_redirects` and `public/_headers` (Netlify/Cloudflare Pages) and `vercel.json` (Vercel) configure deep-link rewrites, a restrictive CSP, nosniff, frame denial, referrer/permissions policies, HSTS, immutable `/assets/*`, and no-cache `index.html`.
- Open Graph/Twitter metadata added to `index.html`.
- Local verification: 34 test files / 259 unit/UI tests, 58 database tests, responsive overflow checks at 320 px on public/auth routes, accessible-name/label/landmark/duplicate-id audit on public/auth routes, fresh-load browser smoke on public, auth, 404, and admin-guard routes.

### Not verified yet / remaining deployment work

- **Hosted database application:** migrations and tests pass locally, but the hosted Supabase project has not been migrated (no admin credentials/DB password in this workspace, and the existing project contains an older sibling-app schema). Apply the migrations to a clean ProjectHub project and run hosted verification.
- **Hosted Auth, Storage, and Realtime:** real signup confirmation emails, password-reset links, email-change confirmation, PKCE callbacks, hosted redirect allowlisting, SMTP delivery, PostgREST RLS with real sessions, Storage API MIME/size enforcement, and Realtime recipient filtering still require staging/production verification after the hosted setup.
- **Live deployment:** hosting provider/domain are not chosen and no production site exists yet. Add the host build settings and environment variables, then verify deep links, headers/CSP, and the release checklist in [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).
- **Automated browser E2E:** Playwright is not installed in this workspace; role-based live E2E remains blocked on the hosted environment. Local coverage uses Vitest/Testing Library with a fake Supabase client plus the embedded PostgreSQL harness.
- **Storage orphan cleanup:** deletion order is safe (DB first, best-effort object deletion after), but failed object deletions can leave harmless unreferenced blobs; a maintenance cleanup script is not included.

## Documentation

- [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) — phase progress, tests performed, known limitations, next steps
- [docs/PROJECT_SPECIFICATION.md](./docs/PROJECT_SPECIFICATION.md) — complete product requirements and implementation status
- [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md) — implemented schema, constraints, indexes, functions, storage layout, and migration status
- [docs/SECURITY.md](./docs/SECURITY.md) — roles, RLS matrix, trusted functions, storage rules, owner bootstrap, secret handling, and hosted verification gaps
- [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) — production configuration, migration application steps, hosting configs, and release checklist

## Architectural decisions

- **Supabase directly from React, with database-enforced security.** The client uses the public key only. Likes and notifications run through transactional `SECURITY DEFINER` PostgreSQL RPCs; the service-role key is never part of the browser app.
- **Roles come from `public.user_roles`.** Editable user metadata is never trusted for authorization. Signup always creates a regular `user` role, clients have no write access to `user_roles`, and the administrator role is assigned only by a documented owner-run SQL procedure.
- **Configuration fails closed.** Invalid environment values disable the Supabase client rather than letting the app run in a misleading state.
- **Charts without a chart library.** Admin analytics use accessible HTML/CSS bars and tables with text summaries; no Recharts/SVG dependency was added.
- **Database verification without Docker.** Database tests and type generation start a throwaway embedded PostgreSQL 17 cluster with minimal Supabase auth/storage stubs and apply the real migrations.

## License

This is a personal project. No license has been declared yet.
