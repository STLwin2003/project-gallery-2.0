# ProjectHub — Project Specification

**Document status:** Product requirements contract for all phases
**Implementation status:** Phases 1–8 implemented and verified locally against tests and embedded PostgreSQL 17 (34 test files / 259 unit/UI tests, 58 database tests). Hosted Supabase migrations, hosted Auth/Storage/Realtime behavior, automated role E2E, and a live deployment remain pending (see [IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md))

## 1. Purpose

ProjectHub is a public-facing personal project portfolio and gallery. It showcases the owner’s personal, academic, school, and professional projects. Anyone can browse published work without an account. Registered users can like projects and manage their own profile. The website owner is the only administrator.

Core principles:

- Public browsing must never require authentication.
- Authorization must be enforced in Supabase (RLS, grants, trusted database functions), not only in React.
- Likes and administrator notifications must be atomic, unique, and persistent.
- The interface must be modern, minimal, responsive, accessible, and predictable.

## 2. Roles and permissions

| Capability                                               | Guest | Registered user | Administrator (owner) |
| -------------------------------------------------------- | ----- | --------------- | --------------------- |
| View homepage, About, published gallery                  | Yes   | Yes             | Yes                   |
| Search, filter, sort, paginate published projects        | Yes   | Yes             | Yes                   |
| View published project details, images, related projects | Yes   | Yes             | Yes                   |
| See like counts                                          | Yes   | Yes             | Yes                   |
| Register, log in, recover password                       | —     | Yes             | Yes                   |
| Like / unlike published projects                         | No    | Yes             | Yes                   |
| View own liked projects                                  | No    | Yes             | Yes                   |
| View / edit own profile                                  | No    | Yes             | Yes                   |
| View drafts, archived, and all projects                  | No    | No              | Yes                   |
| Create, edit, delete projects and images                 | No    | No              | Yes                   |
| Manage categories                                        | No    | No              | Yes                   |
| Publish / unpublish, mark featured                       | No    | No              | Yes                   |
| View dashboard statistics and analytics                  | No    | No              | Yes                   |
| Receive / manage like notifications                      | No    | No              | Yes (recipient only)  |

Rules:

- Guests who attempt to like a project see a clear login/register prompt and return to the original project after authenticating.
- Users cannot assign themselves roles, modify other users’ data, forge notifications, or access admin pages.
- There is exactly one owner account in practice. `user_roles` stores `admin` and `user`; promotion happens only through an owner-run SQL procedure, never through registration metadata or a public RPC.

## 3. Functional requirements

### 3.1 Public homepage

- Navigation bar with brand and primary links, plus mobile navigation.
- Hero section communicating the portfolio’s purpose.
- Featured projects.
- Latest projects.
- Categories section.
- Short About section and contact/social links.
- Footer.

### 3.2 Project gallery (`/projects`)

- Responsive grid of published projects only.
- Card content: thumbnail, title, short description, category, technology tags, like count, publication/creation date.
- Search by title; category filter; sort by newest and most liked.
- Pagination or load-more; filter state reflected in the URL so views are shareable and keyboard/back-button friendly.
- Loading, empty, and error states.

### 3.3 Project details (`/projects/:slug`)

- Title, cover image, full description, objectives, technologies, screenshots gallery, development date.
- GitHub repository and live demo links (safe external links).
- Like button with total count and current-user liked state.
- Related projects (published only).
- Login/register prompt for guests; return to this page after authentication.
- Published projects only; drafts/archived return not-found for non-admins. Admin preview is allowed.

### 3.4 Authentication

- Supabase Auth handles credentials; no plain-text passwords in application tables.
- Email/password registration, login, logout, email verification (when enabled), password reset, session persistence, and auth-state management.
- Add `/reset-password` for completing password recovery (implied by forgot-password flow even though not in the original route list).
- A profile row is created for each user automatically on registration.
- Protected routes for profile, liked projects, and admin pages.
- Login redirects only to safe internal paths.

### 3.5 Like system

- Only authenticated users can like published projects.
- One like per `(user_id, project_id)`, enforced by a database unique constraint.
- Users can unlike their own likes.
- Accurate like counts visible publicly; current-user state visible to that user.
- UI updates without a full page reload.
- New like ⇒ notification for administrator(s); unlike ⇒ no notification and no new notification record.
- Direct writes to likes are not exposed as the trusted path; transactional RPCs handle mutations.

### 3.6 Administrator dashboard (`/admin`)

- Protected by authentication and role check in the UI and by RLS.
- Overview metrics: total projects, published projects, draft projects, registered users, total likes.
- Most-liked projects, recent notifications, and clear summary cards/charts.
- Quick links to project management, categories, notifications, and analytics.

### 3.7 Project management (CRUD)

- **Create:** title, short description, full description, category, technology tags, cover image, multiple screenshots, GitHub URL, live demo URL, publication status, featured flag.
- **Read:** all projects with search and filters by category/status; preview project details.
- **Update:** edit all fields, replace/remove images, change category and technologies, update status/featured flag.
- **Delete:** confirmation dialog; clean up associated storage objects safely; database relations handled predictably.
- Form validation with clear success/error feedback; upload restrictions enforced by Storage policies, not just hidden buttons.

### 3.8 Categories

- Admin can create, edit, and delete categories and assign projects.
- A category in use cannot be deleted accidentally. Safe reassignment to another category may be offered and must be atomic. Category slugs are unique.

### 3.9 Notifications

- An in-app notification is stored in PostgreSQL whenever a user creates a new like on a project. Notifications must survive the administrator being offline.
- Fields: id, recipient, actor (who liked), project, type, message, created timestamp, read/unread state.
- Example message: `"[Username] liked your project [Project Title]."`
- Admin features: unread badge/count, notification history, mark as read, mark all as read, link to related project, realtime updates where practical.
- Unlikes never create notifications. Repeated clicks and concurrent requests must never create duplicates.

### 3.10 User profile

- `/profile` displays avatar, username, email (only to the owner), registration date, and liked projects.
- Users can update permitted fields (username, bio, avatar) for their own profile only.
- Email display/edit is restricted appropriately; changing auth email follows Supabase verification.
- `/my-likes` lists the user’s liked published projects with empty/loading/error states.

## 4. Routes

### Public and user routes

| Route              | Access                                 | Notes                                                |
| ------------------ | -------------------------------------- | ---------------------------------------------------- |
| `/`                | Public                                 | Homepage                                             |
| `/projects`        | Public                                 | Gallery, search/filter/sort/pagination               |
| `/projects/:slug`  | Public (published only)                | Project details                                      |
| `/about`           | Public                                 | About page                                           |
| `/login`           | Guests (redirect if already signed in) | Supports safe return redirect                        |
| `/register`        | Guests                                 | Account creation                                     |
| `/forgot-password` | Guests                                 | Request reset email                                  |
| `/reset-password`  | Recovery session                       | Set new password (additional route required by flow) |
| `/profile`         | Registered user                        | Own profile                                          |
| `/my-likes`        | Registered user                        | Own liked projects                                   |
| `*`                | Public                                 | 404 page                                             |

### Administrator routes

| Route                      | Access | Notes                                  |
| -------------------------- | ------ | -------------------------------------- |
| `/admin`                   | Admin  | Dashboard overview                     |
| `/admin/projects`          | Admin  | Manage all projects                    |
| `/admin/projects/new`      | Admin  | Create project                         |
| `/admin/projects/:id/edit` | Admin  | Edit project                           |
| `/admin/categories`        | Admin  | Manage categories                      |
| `/admin/notifications`     | Admin  | Notification history and read controls |
| `/admin/analytics`         | Admin  | Statistics and charts                  |

Route guards (`RequireAuth`, `RequireAdmin`) improve UX only; every protected read/write must also be authorized by RLS, grants, or trusted functions.

## 5. Data model

See [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) for the target tables, columns, constraints, indexes, triggers, and deletion behavior.

Required entities: `profiles`, `user_roles`, `categories`, `projects`, `project_images`, `likes`, `notifications`. Statuses: `draft`, `published`, `archived`. Roles: `admin`, `user`.

Planned integrity additions beyond the base field list:

- `projects.likes_count` for public counts without exposing like rows.
- `projects.cover_storage_path` for reliable storage cleanup of cover images.
- `notifications.like_id` with `UNIQUE(recipient_id, like_id)` to enforce one notification per admin per like while preserving history after unlike.

All schema changes are applied through versioned migrations in `supabase/migrations/`; manual production table edits are not acceptable.

## 6. Security and transactional requirements

- Enable RLS on every application table. Default deny when no policy applies.
- Guests read published projects, categories, published project images, and public like counts only.
- Users can read/update only their own profile, read their own likes, and mutate likes only through trusted RPCs.
- Admin privileges are never derived from client input or `raw_user_meta_data`.
- Secret/service-role keys never appear in frontend code or `VITE_` variables.
- `like_project` verifies the authenticated user and a published project, inserts the like idempotently, creates admin notification(s) only for the newly inserted like, and commits both in one transaction. Failures roll back both.
- `unlike_project` removes only the caller’s like and never touches notifications.
- Direct client writes to `likes`, `notifications`, and `user_roles` are denied; RPCs are `SECURITY DEFINER` with fixed `search_path`, fully qualified names, and restricted execute grants.
- Storage bucket limits MIME types and size; uploads, replacements, and deletions are admin-only. Unique object paths are used and old objects are removed only after the database commit succeeds.
- Tests must cover guest, user, admin, unauthorized direct requests, role self-assignment, forged notifications, and concurrent duplicate like attempts.

Detailed plan: [SECURITY.md](./SECURITY.md).

## 7. UI/UX requirements

- Visual direction: minimal, clean, modern typography, attractive project cards, consistent spacing, subtle motion, clear hierarchy, strong responsive behavior.
- Breakpoints: mobile, tablet, desktop; no horizontal overflow at 320 px and above.
- States: loading skeletons/spinners, empty states with helpful copy, error states with recovery actions, confirmation dialogs, accessible toast notifications.
- Accessibility: semantic landmarks, skip link, labelled forms, keyboard-operable menus/dialogs, visible focus, sufficient contrast, `aria-live` feedback, reduced-motion support.
- Image handling: sensible aspect ratios, lazy loading, fallbacks for broken images, alt text.
- Admin UI: organized sidebar/topbar navigation, compact tables/cards, filters, simple forms, clear publish state, usable on smaller screens.
- Voice and visual language: warm cream canvas, ink/cobalt/amber accents, Manrope UI type, Instrument Serif display accents.

## 8. Technology constraints

- **Frontend:** React, TypeScript, Vite, React Router, Tailwind CSS, Lucide React. Supporting libraries require a clear reason (currently TanStack Query; validation is implemented directly and analytics charts use accessible HTML/CSS without a chart or form library).
- **Backend:** Supabase PostgreSQL, Auth, Storage, RLS, Realtime. No additional backend framework or database.
- **Client access:** Supabase directly from React where RLS makes it safe; trusted database functions (or server-side code without exposed service keys) for sensitive operations.
- **Quality:** strict TypeScript, ESLint, Prettier, Vitest, Testing Library, embedded PostgreSQL 17 database/RLS harness. Playwright role-based E2E is not installed; it remains pending until a hosted staging environment exists.
- **Docs:** README, IMPLEMENTATION_STATUS, this specification, database schema, security, and deployment docs are kept current.

## 9. Delivery phases

1. **Foundation:** repository setup, routing, global styles, design shell, safe Supabase client, auth provider and guard scaffolding. **Complete.**
2. **Database and security:** migrations, RLS, grants, RPCs, storage policies, generated types, SQL security tests. **Implemented and locally verified; hosted apply pending.**
3. **Public portfolio:** full homepage, gallery, search/filter/sort/pagination, details, related projects, About. **Implemented and locally verified; hosted data pending.** Phase 3 shipped the detail page with a read-only like count stat; Phase 5 added the interactive like button, current-user state, and guest return prompt.
4. **Authentication:** registration, login, logout, verification UX, reset flow, profile, protected user routes. **Implemented and locally verified; hosted auth verification pending.** Email confirmation/resend, password reset, email change, profile editing, `RequireGuest`/`RequireAuth` protection for `/profile` and `/my-likes`, and sign-out query-cache clearing are in place. Phase 4 shipped `/my-likes` read-only; Phase 5 made it interactive.
5. **Likes:** RPC-backed like/unlike, counts, user state, guest prompt, `/my-likes` interactive management. **Implemented and locally verified; hosted RPC verification pending.** `like_project`/`unlike_project` hooks reconcile project, profile, and `/my-likes` caches; guests get a safe return-to-project login/register prompt.
6. **Administrator dashboard:** dashboard overview, project CRUD, image management, categories, publish/feature controls. **Implemented and locally verified; hosted admin verification pending.** Phase 6 adds migration 6 with the atomic admin-only `reassign_category_and_delete` RPC and mounts `/admin` behind `RequireAdmin`/`AdminLayout`.
7. **Notifications and analytics:** realtime admin notifications, unread badge, read controls, history, charts, most-liked. **Implemented and locally verified; hosted Realtime verification pending.** Notifications use RLS-scoped reads, mark-read RPCs, and a recipient-filtered Postgres changes subscription; analytics use accessible HTML/CSS charts. Notification history currently loads the latest 100 rows (max 200) without pagination.
8. **Testing and deployment:** role/security regression, responsive/accessibility review, concurrency checks, CI, production configuration, deploy. **Local testing/config implemented; live deployment pending.** CI workflow, host SPA/header/caching configs, local browser smoke, 320 px overflow check, and basic accessibility audit are complete. Hosted Supabase apply, hosted role E2E, CSP validation on a real host, and live deployment require user credentials/host selection; Playwright is not installed.

No phase is considered done while its core functionality is placeholder-only.

## 10. Test matrix

### Guest

- Browse published projects; search/filter/sort; view details and related projects.
- Cannot see drafts/archived projects or admin pages.
- Cannot like; gets login/register prompt and returns to the project after auth.

### Registered user

- Register, verify if enabled, log in/out, reset password, edit own profile.
- Like once, see state/count update, cannot duplicate, unlike successfully, see liked projects.
- **Phase 4 local coverage:** registration with optional username and confirmation UX, login with resend-confirmation and safe return-path redirects, forgot/reset password, `/auth/callback` confirmation/email-change handling, profile edit (username/bio/avatar) and email change, sign-out, protected `/profile`, and query-cache clearing on sign-out/account switch.
- **Phase 5 local coverage:** RPC-backed like/unlike hooks, current-user liked state, cache reconciliation, `/my-likes` unlike interaction, and guest login/register prompt with safe return to the project. Hosted RPC verification remains pending.
- Cannot modify another user’s data, access admin features, or create notifications directly.

### Administrator

- Access dashboard and analytics; create/edit/delete projects with confirmation; upload/replace/remove images; manage categories with safe deletion.
- Publish/unpublish/feature; see all projects including drafts.
- Receive notification for each new like (and not for unlikes); mark one/all read; see unread count; navigate to related project.
- Realtime updates arrive while the dashboard is open and history persists offline.
- **Phase 6–7 local coverage:** admin route guard (redirect unauthenticated, forbidden non-admin), dashboard/analytics metrics and charts, project list/form/image editor, category CRUD and atomic reassignment flow, notification list/filter/mark-read/mark-all, unread badge, Realtime subscribe/filter/invalidate/unsubscribe, and storage MIME/size/cleanup mapping via mocked services/fake clients. Hosted admin/Storage/Realtime verification remains pending.

### Security and resilience

- Direct PostgREST requests tested with guest, user, admin, and crafted payloads.
- Attempts to insert/update `user_roles`, forge `notifications`, or write another user’s `likes` are rejected.
- Concurrent like requests produce one like and at most one notification per admin.
- No service-role key or secret in client bundles or repository.
- Responsive layouts at 320 px, tablet, and desktop; keyboard navigation; focus handling in menus/dialogs/forms.
- **Phase 8 local coverage:** 58 database/RLS/RPC tests (including migration 6 category reassignment), 34 unit/UI test files (259 tests), browser smoke across public/auth/404/admin-guard routes with no uncaught JS/React errors (only known `400` resource errors from the un-migrated legacy host), 320 px overflow checks on public/auth routes, basic accessibility/landmark/label audit, and CI/static-host security-header configs added. Live hosted role E2E, real-host header/CSP validation, and deployment remain pending.

## 11. Out of scope

Unless explicitly requested later: public user-to-user social features (comments, following, sharing), user-uploaded projects, payments, email marketing, native mobile apps, multi-tenant organizations, and a rich-text WYSIWYG editor. A project’s descriptions/objectives may use accessible plain-text formatting.
