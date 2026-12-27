# ProjectHub — Implementation Status

**Last updated:** 2026-12-28
**Current phase:** Phase 8 — Testing and deployment — **Implemented locally; hosted Supabase apply, live deployment, and hosted role verification pending**
**Next step:** Apply migrations to a clean Supabase project, configure hosted Auth/Storage/Realtime, choose a host, deploy, and run the hosted verification checklist in [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).

## Phase overview

| Phase | Name                             | Status                                                                       |
| ----- | -------------------------------- | ---------------------------------------------------------------------------- |
| 1     | Foundation                       | Complete                                                                     |
| 2     | Database and security            | Implemented and locally verified — hosted apply pending                      |
| 3     | Public portfolio                 | Implemented and locally verified — hosted data pending                       |
| 4     | Authentication                   | Implemented and locally verified — hosted auth pending                       |
| 5     | Likes                            | Implemented and locally verified — hosted RPC verification pending           |
| 6     | Administrator dashboard and CRUD | Implemented and locally verified — hosted admin/Storage verification pending |
| 7     | Notifications and analytics      | Implemented and locally verified — hosted Realtime verification pending      |
| 8     | Testing and deployment           | Implemented locally (CI + host configs + review) — live deployment pending   |

## Verification snapshot

| Check                                         | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                | Pass — ESLint 10 with type-checked rules, zero warnings allowed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `npm run typecheck`                           | Pass — strict TypeScript project build.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `npm test`                                    | Pass — **34 test files, 259 tests** (Vitest 5 + Testing Library).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `npm run test:db`                             | Pass — **58 tests** on embedded PostgreSQL 17 applying all six migrations (schema constraints, signup/roles, owner bootstrap, RLS, grants, RPCs, concurrency, category reassignment, deletion, storage/Realtime config).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `npm run build`                               | Pass — `tsc -b` + Vite production build; host files copied into `dist/`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `npm run format:check`                        | Pass — Prettier check.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `npm run check`                               | Pass — lint, typecheck, unit tests, database tests, and build in sequence.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Browser smoke (Phase 8, dev server port 5173) | Pass — fresh-load checks on `/`, `/projects`, `/projects/does-not-exist`, `/about`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/reset-password?error=access_denied`, `/auth/callback`, `/profile`, `/my-likes`, `/admin`, `/admin/projects`, `/admin/categories`, `/admin/notifications`, `/admin/analytics`, `/admin/projects/new`, `/admin/projects/abc/edit`, `/admin/nope`, and `/nope`. Guests are redirected from `/profile` and `/my-likes` to `/login`; all `/admin/*` paths redirect unauthenticated visitors to `/login`; auth helper pages show invalid-link/setup-safe states; 404 works. Console audit shows no uncaught JS/React errors — only known `400` PostgREST resource errors from the configured legacy hosted project (migrations not applied there). No live hosted credentials were submitted. |
| Responsive 320 px review                      | Pass — `/`, `/projects`, `/about`, `/login`, `/register`, `/forgot-password`, and `/reset-password` rendered at 320 px iframe viewport with `scrollWidth === 320` (no horizontal overflow). Admin pages use responsive grids and horizontally scrollable tables; live admin layout at 320 px was not exercised against hosted admin auth.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Basic accessibility audit                     | Pass — public/auth routes have `lang="en"`, one `h1`, header/nav/main/footer landmarks, skip link, no duplicate IDs, no images missing `alt`, and no visible unlabeled controls. Admin dialog focus/Escape/restore and form/error wiring are covered by component tests. Not a full WCAG audit; no automated axe/Lighthouse run.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Hosted role end-to-end                        | **Blocked** — requires a migrated Supabase project, configured hosted Auth, a promoted owner account, and a deployed origin. Playwright is not installed in this workspace.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## Phase 8 — Completed tasks

### CI and release configuration

- Added `.github/workflows/ci.yml`: runs on pushes to `main` and pull requests with `contents: read`, concurrency cancellation, Node from `.nvmrc`, `npm ci`, `npm run format:check`, lint, typecheck, unit/UI tests, embedded PostgreSQL database tests, and production build.
- Added static-host deployment config:
  - `public/_redirects` — SPA fallback (`/* /index.html 200`) for Netlify/Cloudflare Pages.
  - `public/_headers` — security headers (nosniff, strict referrer policy, permissions policy, frame denial, HSTS, CSP baseline) and caching (`index.html` no-cache; `/assets/*` immutable).
  - `vercel.json` — equivalent SPA rewrite, headers, and caching for Vercel.
- CSP baseline: `default-src 'self'`, `script-src 'self'`, `style-src 'self' 'unsafe-inline'` (required for inline width/height style attributes in analytics bars and avatar/cover fallbacks), `img-src 'self' data: https:` (portfolio covers and profile avatars may be arbitrary HTTPS URLs), `connect-src 'self' https://*.supabase.co wss://*.supabase.co` (REST/Auth/Storage/Realtime), `font-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`.
- Added Open Graph/Twitter metadata to `index.html`.
- Updated phase metadata to Phase 8 (`Testing & deployment`) in `src/config/site.ts` and `src/components/layout/Footer.tsx`; updated footer assertions in `App.test.tsx` and `HomePage.test.tsx`.

### Final local review

- Re-checked Phase 6/7 surfaces against the specification: project CRUD/upload/cleanup, category reassignment atomicity, dashboard metrics, notifications badge/history/read/realtime, analytics (status, categories, six-month likes, most-liked), admin route protection, and failure states.
- Fixed minor UI/accessibility issues found during review: removed duplicated ternary icon branches in `AdminCategoryForm`; generated unique `useId` ids for `ConfirmDialog` title/description, made its focus/Escape handling reference-stable, and restored focus to the previously focused element on close; removed unused saved-project state in `AdminProjectForm`.
- Verified `Header.tsx` admin badge markup after an earlier checkpoint note; it is intact and covered by tests.
- Browser smoke, 320 px overflow check, and basic accessibility audit executed as recorded above.
- **Not done:** no live deployment, no hosted role E2E, no Playwright suite, no axe/Lighthouse audit, and no real-host validation of CSP/HSTS/caching rules.

## Phase 7 — Completed tasks

### Notification data layer and Realtime

- Added migration-backed notification service `src/services/notifications.service.ts`: RLS-scoped history (`recipient_id = userId`, newest first, default limit 100 / max 200), unread count head query, and `mark_notification_read` / `mark_all_notifications_read` RPC calls; maps failures to `AdminDataError` without exposing raw Supabase messages.
- Added `src/features/notifications/hooks.ts`: `useNotifications`, `useUnreadNotificationCount`, `useMarkNotificationRead`, `useMarkAllNotificationsRead`, and `useNotificationRealtime`. Mutations update cached list/unread count optimistically and invalidate notification + admin overview queries. Realtime subscribes to `postgres_changes` on `notifications` filtered by `recipient_id=eq.<userId>` and invalidates notification queries; channel cleanup unsubscribes/removes channel.
- Header and `AdminLayout` show unread badges (desktop/mobile, accessible labels, capped at `99+`) and call Realtime only for authenticated admins. Both query keys are user-scoped.
- Admin notifications page (`/admin/notifications`): All/Unread filters with counts, mark-one-read with pending state, mark-all-read with success notice, related-project link (or “Project no longer available”), empty/loading/error/retry states, and friendly action errors.

### Analytics and overview

- Added `src/services/admin-overview.service.ts` aggregating admin-readable rows in the client (sized for a personal portfolio): overview metrics (total/published/draft/archived/featured projects, registered users, total likes), status counts, category breakdown, top-5 most-liked, recent projects, recent notifications, and last-six-UTC-month likes via `buildMonthlyLikes`.
- Dashboard (`/admin`): summary metric cards, most-liked list, recent notifications with unread count, and quick links to projects, categories, notifications, and analytics.
- Analytics (`/admin/analytics`): summary cards, projects by status, projects by category, six-month likes bar chart, and most-liked table. Charts use accessible HTML/CSS bars with `role="img"`/text labels and list summaries; no SVG/Recharts dependency was added.

### Phase 7 tests

- `src/services/notifications.service.test.ts` (7), `src/features/notifications/hooks.test.tsx` (3 — realtime subscribe/filter/invalidate/unsubscribe, disabled non-admin, channel replacement), `src/pages/admin/AdminNotificationsPage.test.tsx` (7), `src/pages/admin/AdminOverviewPages.test.tsx` (5), `src/services/admin-overview.service.test.ts` (4), header admin badge coverage, plus shared fake Supabase client `src/test/fake-supabase.ts` and admin fixtures `src/test/admin-fixtures.ts`.

## Phase 6 — Completed tasks

### Admin routing and shell

- Mounted the admin branch in `src/routes/routes.tsx`: `/admin` wrapped in `RequireAdmin` + `AdminLayout`, with child routes for overview, projects list, new project, edit project, categories, notifications, analytics, and an unknown-admin-route redirect to `/admin`. Admin routes do not show the public footer.
- `AdminLayout`: desktop sidebar and mobile collapsible menu with Escape handling, skip link, setup banner, unread notification badge, owner email, back-to-site link, and sign-out. Accessible labels and `aria-expanded`/`aria-controls` included.
- `RequireAdmin` now protects real pages; `admin-routes.test.tsx` verifies unauthenticated redirect to login and fail-closed forbidden page for signed-in non-admins.

### Admin data layer and validation

- `src/services/admin-error.ts`: `AdminDataError` codes `not-configured | load-failed | save-failed | delete-failed | duplicate | not-found | category-in-use | invalid-input | upload-failed | action-failed`; raw Supabase messages never surface.
- `src/services/admin-projects.service.ts`: paginated admin project list with title search (escaped wildcards), status/category filters, create/update/delete, project image create/update/delete, mapping of generated `string` columns to domain types, and predictable cleanup behavior.
- `src/services/admin-categories.service.ts`: list/create/update/delete categories with duplicate/check/in-use mapping and `reassignAndDeleteCategory` RPC call.
- `src/services/storage.service.ts`: MIME allowlist (JPEG/PNG/WebP/AVIF) and 5 MB client validation, safe folder slugs, unique UUID object paths under `projects/`, upload, and best-effort object deletion. DB changes commit before storage cleanup; failed screenshot attach cleans the uploaded object; stale cover cleanup happens only after DB save succeeds; cleanup failures produce harmless-orphan notices.
- `src/features/admin/validation.ts`: project/category validation (slug pattern, URL checks, description/objective/technology limits, slugify/parse helpers).
- Hooks in `src/features/admin/hooks.ts` wrap queries/mutations with stable keys, cache updates, invalidation of admin/public/profile/like/notification queries, and no retry for missing configuration.

### Admin pages and components

- `AdminProjectsPage`: search/filter/pagination, status and featured badges, edit/preview links, delete confirmation dialog with storage cleanup result notice, empty/loading/error/retry states.
- `AdminProjectFormPage` / `AdminProjectForm` / `ProjectImagesEditor`: create/edit form with all fields, slug suggestion, validation errors, cover upload (stable draft folder UUID for new projects) or HTTPS URL, status/featured controls, publish/unpublish behavior, screenshot upload/alt text/order/delete, preview link, confirmation dialogs, and success/error/notice feedback. After create, navigates to `/admin/projects/:id/edit` with a notice so screenshots can be added immediately.
- `AdminCategoriesPage` / `AdminCategoryForm`: create/edit form, delete confirmation, and blocking of in-use deletion with a target-category choice that calls the atomic reassignment RPC; handles no other category, same-category, and RPC failure cases.
- `AdminStates.tsx`: shared page header, loading panel, error state, status badge, and accessible `ConfirmDialog` with focus management, Escape-to-cancel, and unique ids.

### Database migration 6

- Added `supabase/migrations/20261227000006_category_reassignment.sql`: admin-only `SECURITY DEFINER public.reassign_category_and_delete(p_category_id uuid, p_reassign_to_category_id uuid)` with fixed empty `search_path`, row lock, atomic project reassignment + category delete, returns `{ moved_projects, deleted_category_id, reassigned_to_category_id }`; execute granted only to `authenticated`. Schema now has **10 public functions**; `src/types/database.ts` regenerated.
- Extended `scripts/test-database.mjs` to expect ten public functions and 58 tests, covering `reassign_category_and_delete` authorization, same-category, missing target/source, and atomic move/delete.

### Phase 6 tests

- `src/services/admin-projects.service.test.ts` (10), `src/services/admin-categories.service.test.ts` (7), `src/services/storage.service.test.ts` (5), `src/features/admin/validation.test.ts` (7), `src/pages/admin/AdminProjectsPage.test.tsx` (5), `src/pages/admin/AdminProjectFormPage.test.tsx` (7), `src/pages/admin/AdminCategoriesPage.test.tsx` (7), plus database harness coverage for migration 6.

## Phase 5 — Completed tasks

- `src/services/likes.service.ts` and `src/features/likes/hooks.ts`: RPC-backed like/unlike (`like_project` / `unlike_project`), current-user liked state read from own `likes` row under RLS, safe `LikeActionError` mapping, request-in-flight guards, and cache reconciliation across project list/detail/related, profile preview, and `/my-likes`.
- `LikeButton` on `ProjectDetailPage`: pending state, count + state update without reload, read-only count for unpublished admin previews, and guest login/register prompt carrying a safe return path back to the project.
- `/my-likes` and profile liked preview are interactive for published projects (unlike in place, cache/list update); unpublished liked rows stay hidden.
- Tests: `src/services/likes.service.test.ts` (6), extended `ProjectDetailPage.test.tsx` (15), `MyLikesPage.test.tsx` (9), `ProfilePage.test.tsx` (11).

## Phases 1–4 — Summary

- **Phase 1:** Vite/React/TypeScript/Tailwind shell, env validation with secret-key refusal, lazy Supabase client (PKCE, public key only), AuthProvider with database-sourced roles, fail-closed guards, error boundary, 404, mobile nav, vendor splitting, self-hosted fonts, reduced motion, test/tooling setup.
- **Phase 2:** Five base migrations (core schema; functions/triggers/RPCs; RLS; grants/storage/Realtime; seed categories), generated types, embedded PostgreSQL harness with Supabase stubs. Phase 6 adds migration 6, bringing the total to six migrations and ten public functions.
- **Phase 3:** Public homepage, URL-driven gallery with search/category/sort/pagination, project details with related projects and admin preview banner, About/setup page, safe URL/image handling, loading/empty/error states.
- **Phase 4:** Login/register/forgot/reset/callback routes, optional username signup metadata, resend confirmation, recovery session handling, safe internal redirects, guest/auth/admin guards, profile edit + email change flow, query-cache clearing on sign-out/account switch, signed-in header/mobile account actions.

## Tests performed — coverage map

- **Unit/UI (34 files, 259 tests):** app shell; AuthProvider; env/health; admin route guard; guards; redirect/url utilities; list params; admin project/category/overview/notification/storage/like/profile/auth/project services; admin validation; auth validation; notification hooks; Header; admin pages (categories, notifications, overview/analytics, project form, projects); auth pages; public pages (About, Home, Project detail, Projects); user pages (My Likes, Profile).
- **Database (58 tests):** invariants (RLS on seven tables, ten function search paths and definer allowlist, execute grants, table/column privileges, storage bucket config, Realtime membership, five seed categories); signup/roles; owner bootstrap; admin seed via RLS; schema constraints; visibility; guest/user/admin access; direct-write denial; likes/notifications/RPCs; concurrent like idempotency; RPC edge cases; lifecycle/deletion; storage policies; Phase 6 category reassignment.
- **Manual local checks:** browser smoke, 320 px overflow check, basic accessibility audit as listed in the verification snapshot.

## Blockers and limitations

1. **Hosted Supabase migrations are not applied.** This workspace has only the public project URL/publishable key — no Supabase personal access token or database password (`npx supabase projects list` → `AccessTokenRequiredError`). The configured hosted project (`ucrnnkgmsjompelydjin.supabase.co`) contains an older sibling-app schema/data and is not a clean target. Apply the six migrations to a fresh ProjectHub project (recommended) or explicitly approve reconciliation/reset.
2. **Hosted runtime behavior is unverified.** Local tests use embedded PostgreSQL 17 with minimal `auth`/`storage` stubs and mocked services/fake clients. Real hosted Auth (signup confirmation/SMTP, recovery links, email-change single/dual confirmation, PKCE callbacks, redirect allowlist, rate limits), PostgREST RLS with real JWTs, Storage API MIME/size enforcement and public URLs, Realtime recipient filtering, and admin upload/delete cleanup still require staging verification.
3. **No live deployment or host selection.** CI and configs exist for Vercel/Netlify/Cloudflare Pages, but no host, custom domain, environment variables, or production Supabase project has been set up. CSP/HSTS/caching/deep-link behavior has not been validated on a real host; CSP needs review if external image/form/connect sources change.
4. **Legacy host errors in local smoke.** Because the configured hosted project is not migrated, public data queries return `400` resource errors there and pages show recoverable error/setup-style states. This is expected until a migrated project is configured in `.env.local`.
5. **Docker is not installed in this environment.** Local Supabase CLI containers cannot run; database tests and type generation use embedded PostgreSQL 17. Hosted CLI push works without Docker once credentials exist.
6. **Playwright/E2E is not installed.** Role-based live E2E is blocked on the hosted environment; no axe/Lighthouse automated accessibility/performance audit was run (manual/basic checks and component tests only).
7. **Notification history is capped at the latest 100 rows (max 200) with no pagination/load-more.** Suitable for a personal portfolio inbox; older history remains in PostgreSQL but is not browsed in the UI.
8. **Admin overview/analytics aggregate client-side** from admin-readable rows (multiple queries, personal-portfolio scale). Very large datasets would need database aggregate functions/views.
9. **Search is title-only** (`ilike` with escaped wildcards); technology/tag filtering is not implemented. Gallery pagination is page-based.
10. **Orphan storage cleanup is best-effort.** Deletion order prevents broken DB references, but failed object deletion can leave harmless unreferenced blobs; no sweep script exists.
11. **Generated types treat status/role/type columns as `string`.** Intentional (text + CHECK constraints); services narrow to literal unions.
12. **Auth polish gaps:** no separate current-password change form (recovery flow or `updateUser({ password })` while authenticated); email reauthentication surfaces a mapped message if required. Local `supabase/config.jsonc` has confirmations disabled and minimum password length 6 while the client requires 8; align hosted settings.
13. **Local `.env` holds legacy public config only.** `.env` is ignored by Git and contains only `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`; `.env.local` is absent; `.env.example` has placeholders only. No service-role/secret key or access token is present in the workspace.

## Next development steps (user actions needed)

### 1. Hosted database (required before real data)

1. Create a clean Supabase project for ProjectHub; note project ref, URL, public anon/publishable key.
2. From a trusted shell with `SUPABASE_ACCESS_TOKEN` and database password (never in `VITE_*` or committed files):
   ```bash
   SUPABASE_ACCESS_TOKEN=<token> npx supabase link --project-ref <project-ref>
   SUPABASE_ACCESS_TOKEN=<token> npx supabase db push
   ```
3. Verify all six migrations applied in order, RLS on all seven tables, `project-images` bucket (public read, 5 MB, JPEG/PNG/WebP/AVIF), `notifications` in `supabase_realtime`, ten public functions, and owner bootstrap affects exactly one row.
4. Regenerate/confirm types if hosted schema differs (`npm run types:generate` uses local migrations).

### 2. Hosted Auth, Storage, Realtime

1. Configure Site URL, redirect allowlist (`/auth/callback`, `/reset-password`, production origin), confirm-email setting, custom SMTP, password minimum 8, secure email change, and rate limits. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL` in the host environment.
2. Register the owner account and run the documented owner-bootstrap SQL in [docs/SECURITY.md](./docs/SECURITY.md). Promote only that account.
3. Exercise with real inboxes/sessions: signup confirm/resend, login/logout, reset password, email change, profile edits, like/unlike, notifications mark read/all + Realtime while admin workspace is open, admin CRUD/category reassignment/image upload-replace-delete, and guest/user/admin RLS boundaries.

### 3. Deploy

1. Choose host (Vercel → uses `vercel.json`; Netlify/Cloudflare Pages → uses `public/_redirects` + `public/_headers`), set build `npm ci` / `npm run build`, output `dist`, Node from `.nvmrc`.
2. Verify deep links (`/admin`, `/projects/:slug`, `/reset-password`), security headers/CSP in production, `/assets/*` immutable caching, `index.html` no-cache, and auth redirects on the production origin.
3. Run the release checklist in [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md), including mobile/desktop smoke and console/mixed-content checks.
4. CI (`.github/workflows/ci.yml`) should pass on the deployment commit; fix any host-specific issues found in staging.

### 4. Optional follow-ups after launch

- Add Playwright role-based E2E once a hosted staging project exists.
- Add storage orphan sweep, notification pagination, and database-side analytics if the portfolio grows.

## Documentation maintenance

Update this file at the end of every phase with completed tasks, architectural decisions, remaining tasks/known issues, tests performed, and next concrete steps.
