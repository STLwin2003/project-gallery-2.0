# ProjectHub — Database Schema

**Document status:** Implemented schema through Phase 6, matching `supabase/migrations/` (six migrations)
**Implementation status:** Migrations, RLS, grants, RPCs, triggers, storage policies, and generated TypeScript types are implemented and tested against a local PostgreSQL 17 instance (`npm run test:db`, 58 tests). They include migration 6 (`reassign_category_and_delete`) and have **not yet been applied to the hosted Supabase project** because this workspace has no Supabase access token or database password; see [IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md).

## 1. Conventions

- PostgreSQL via Supabase. Application tables live in the `public` schema; auth credentials remain in `auth.users`.
- Primary keys are `uuid` generated with `gen_random_uuid()`.
- Timestamps are `timestamptz not null default now()`.
- Status/role/type columns are `text` with named `CHECK` constraints instead of PostgreSQL enums, so values can evolve with simpler migrations. Generated TypeScript therefore types these columns as `string`; application services narrow them to literal unions.
- `updated_at` is maintained by the shared `set_updated_at()` trigger; clients cannot write it.
- All tables have RLS enabled. Service-role and `SECURITY DEFINER` database functions bypass RLS and are therefore tightly controlled.
- All functions use `set search_path = ''` and fully qualified identifiers. Execute privileges are revoked from `PUBLIC`, `anon`, and `authenticated` by default, then granted only to `authenticated` for the client-callable RPCs.

## 2. Entity relationships

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "has profile"
  AUTH_USERS ||--|| USER_ROLES : "has one role"
  AUTH_USERS ||--o{ LIKES : "creates"
  AUTH_USERS ||--o{ NOTIFICATIONS : "receives (recipient)"
  AUTH_USERS ||--o{ NOTIFICATIONS : "triggers (actor)"
  CATEGORIES ||--o{ PROJECTS : "classifies"
  PROJECTS ||--o{ PROJECT_IMAGES : "has screenshots"
  PROJECTS ||--o{ LIKES : "receives"
  PROJECTS ||--o{ NOTIFICATIONS : "referenced by"
  LIKES ||--o{ NOTIFICATIONS : "source event (like_id)"
```

## 3. Tables

### 3.1 `profiles`

Public-facing identity for each auth user. Email is not stored here.

| Column       | Type          | Constraints / notes                                                                                                              |
| ------------ | ------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `uuid`        | PK; `REFERENCES auth.users(id) ON DELETE CASCADE`                                                                                |
| `username`   | `text`        | `NOT NULL`; trimmed; 3–30 chars; letters, numbers, underscore; case-insensitive uniqueness via unique index on `lower(username)` |
| `avatar_url` | `text`        | Nullable; HTTPS URL up to 2048 chars (`https://...`, no whitespace)                                                              |
| `bio`        | `text`        | Nullable; max 280 characters                                                                                                     |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()`                                                                                                         |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()`; trigger maintained                                                                                     |

### 3.2 `user_roles`

Authorization source of truth. One role per user.

| Column       | Type          | Constraints / notes                                           |
| ------------ | ------------- | ------------------------------------------------------------- |
| `id`         | `uuid`        | PK `DEFAULT gen_random_uuid()`                                |
| `user_id`    | `uuid`        | `NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE` |
| `role`       | `text`        | `NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user'))`   |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()`                                      |

- The `on_auth_user_created` trigger runs `handle_new_user()`: it creates the profile from sanitized signup metadata and inserts the `user` role hard-coded, ignoring any role supplied in signup metadata.
- Promoting the owner is a manual SQL operation performed by the project owner. No client-writable policy or public RPC can change roles.
- Multiple admin rows are technically supported (notifications fan out to each admin); the product intends one owner.

### 3.3 `categories`

| Column        | Type          | Constraints / notes                                            |
| ------------- | ------------- | -------------------------------------------------------------- |
| `id`          | `uuid`        | PK `DEFAULT gen_random_uuid()`                                 |
| `name`        | `text`        | `NOT NULL`; trimmed; 2–50 chars; unique index on `lower(name)` |
| `slug`        | `text`        | `NOT NULL UNIQUE`; 2–60 chars; lowercase kebab-case check      |
| `description` | `text`        | Nullable; max 240 characters                                   |
| `created_at`  | `timestamptz` | `NOT NULL DEFAULT now()`                                       |
| `updated_at`  | `timestamptz` | `NOT NULL DEFAULT now()`; trigger maintained                   |

Deletion is `RESTRICT`ed while projects reference the category. Administrators use the atomic `SECURITY DEFINER` RPC `reassign_category_and_delete(p_category_id uuid, p_reassign_to_category_id uuid)` (migration 6) to move all projects to a different target category and delete the source category in one transaction. Five starter categories are seeded idempotently by migration 5.

### 3.4 `projects`

| Column               | Type          | Constraints / notes                                                                                                          |
| -------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `id`                 | `uuid`        | PK `DEFAULT gen_random_uuid()`                                                                                               |
| `title`              | `text`        | `NOT NULL`; trimmed; 2–120 chars                                                                                             |
| `slug`               | `text`        | `NOT NULL UNIQUE`; 2–80 chars; lowercase kebab-case                                                                          |
| `short_description`  | `text`        | `NOT NULL`; trimmed; 1–200 chars                                                                                             |
| `description`        | `text`        | `NOT NULL`; non-blank plain text/markdown-safe content                                                                       |
| `objectives`         | `text`        | Nullable; rendered as accessible plain text                                                                                  |
| `category_id`        | `uuid`        | Nullable `REFERENCES categories(id) ON DELETE RESTRICT`; indexed                                                             |
| `cover_image`        | `text`        | Nullable; HTTPS URL up to 2048 chars                                                                                         |
| `cover_storage_path` | `text`        | Nullable; 1–512 chars; object key inside `project-images` for cleanup                                                        |
| `technologies`       | `text[]`      | `NOT NULL DEFAULT '{}'`; max 20 tags, no empty strings or NULL elements; GIN index                                           |
| `github_url`         | `text`        | Nullable; `http(s)://` URL up to 2048 chars                                                                                  |
| `demo_url`           | `text`        | Nullable; `http(s)://` URL up to 2048 chars                                                                                  |
| `status`             | `text`        | `NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived'))`; indexed                                       |
| `is_featured`        | `boolean`     | `NOT NULL DEFAULT false`                                                                                                     |
| `likes_count`        | `integer`     | `NOT NULL DEFAULT 0 CHECK (likes_count >= 0)`; trigger maintained; server-owned column                                       |
| `created_at`         | `timestamptz` | `NOT NULL DEFAULT now()`                                                                                                     |
| `updated_at`         | `timestamptz` | `NOT NULL DEFAULT now()`; trigger maintained                                                                                 |
| `published_at`       | `timestamptz` | Nullable; set by trigger when first published; cleared when returned to draft; preserved while archived; server-owned column |

Indexes: unique `slug`; `status`; `category_id`; `(status, published_at DESC NULLS LAST)`; `(status, likes_count DESC)`; partial `(is_featured, published_at DESC) WHERE status = 'published'`; GIN `technologies`.

Column-level grants exclude `id`, `created_at`, `updated_at`, `likes_count`, and `published_at`, so even admins cannot directly set trigger-maintained or immutable fields.

### 3.5 `project_images`

Screenshots belonging to a project. The cover image lives on `projects` and is not duplicated here.

| Column          | Type          | Constraints / notes                                            |
| --------------- | ------------- | -------------------------------------------------------------- |
| `id`            | `uuid`        | PK `DEFAULT gen_random_uuid()`                                 |
| `project_id`    | `uuid`        | `NOT NULL REFERENCES projects(id) ON DELETE CASCADE`; indexed  |
| `image_url`     | `text`        | `NOT NULL`; HTTPS URL up to 2048 chars                         |
| `storage_path`  | `text`        | `NOT NULL UNIQUE`; 1–512 chars; object key in `project-images` |
| `alt_text`      | `text`        | Nullable; max 160 chars                                        |
| `display_order` | `integer`     | `NOT NULL DEFAULT 0 CHECK (display_order >= 0)`                |
| `created_at`    | `timestamptz` | `NOT NULL DEFAULT now()`                                       |

Index: `(project_id, display_order, created_at)`.

### 3.6 `likes`

| Column       | Type          | Constraints / notes                                    |
| ------------ | ------------- | ------------------------------------------------------ |
| `id`         | `uuid`        | PK `DEFAULT gen_random_uuid()`                         |
| `user_id`    | `uuid`        | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `project_id` | `uuid`        | `NOT NULL REFERENCES projects(id) ON DELETE CASCADE`   |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()`                               |

Constraints/indexes:

- `UNIQUE (user_id, project_id)` — one like per user per project; primary race-condition guard.
- Index `project_id` and composite `(project_id, created_at DESC)` for stats.
- The unique index prefix covers `user_id` lookups.

Rows are created/deleted only through the trusted RPCs. Direct DML privileges are revoked.

### 3.7 `notifications`

Persistent administrator inbox for like events. Rows survive unlike and project deletion.

| Column         | Type          | Constraints / notes                                                                           |
| -------------- | ------------- | --------------------------------------------------------------------------------------------- |
| `id`           | `uuid`        | PK `DEFAULT gen_random_uuid()`                                                                |
| `recipient_id` | `uuid`        | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`; always an admin recipient at creation |
| `actor_id`     | `uuid`        | Nullable `REFERENCES auth.users(id) ON DELETE SET NULL`; who liked                            |
| `project_id`   | `uuid`        | Nullable `REFERENCES projects(id) ON DELETE SET NULL`                                         |
| `like_id`      | `uuid`        | Nullable `REFERENCES likes(id) ON DELETE SET NULL`; source like event                         |
| `type`         | `text`        | `NOT NULL DEFAULT 'project_like' CHECK (type IN ('project_like'))`                            |
| `message`      | `text`        | `NOT NULL`; non-blank snapshot such as `alice liked your project Portfolio Redesign.`         |
| `is_read`      | `boolean`     | `NOT NULL DEFAULT false`                                                                      |
| `created_at`   | `timestamptz` | `NOT NULL DEFAULT now()`                                                                      |

Constraints/indexes:

- `UNIQUE (recipient_id, like_id)` — database-enforced dedupe per like and admin. PostgreSQL’s default “NULLs are distinct” behavior permits multiple history rows after a like is deleted (`like_id` becomes `NULL`), while still preventing duplicate rows for the same like.
- Index `(recipient_id, created_at DESC)` for history/badge queries.
- Partial index `(recipient_id) WHERE is_read = false` for unread counts.
- Added to the `supabase_realtime` publication when that publication exists; RLS still filters events to the recipient.

## 4. Deletion behavior

| Deleting      | Effect                                                                                                                                                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth user     | `profiles`, `user_roles`, own `likes`, and received notifications cascade. Their notifications as actor remain with `actor_id = NULL` (and `like_id = NULL`); project like counts are decremented by the likes trigger. |
| Category      | Blocked (`RESTRICT`) while any project references it. Admin uses `reassign_category_and_delete` to atomically reassign projects to another category and delete the source (migration 6).                                |
| Project       | `project_images` and `likes` cascade; notifications remain with `project_id = NULL`, `like_id = NULL`, and their message snapshot; storage objects are removed after the DB commit succeeds.                            |
| Project image | Its storage object is removed after the DB delete succeeds.                                                                                                                                                             |
| Like (unlike) | Notification remains with `like_id = NULL`; no notification is created or removed.                                                                                                                                      |

## 5. Functions and triggers (implemented)

| Object                                                                             | Kind                                                      | Purpose / return                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `set_updated_at()`                                                                 | trigger fn                                                | Sets `NEW.updated_at = now()` on profiles, categories, projects. Execute revoked from clients.                                                                                                                                                                                          |
| `handle_project_published_at()`                                                    | trigger fn                                                | Maintains `published_at` across draft/published/archived transitions. Execute revoked from clients.                                                                                                                                                                                     |
| `handle_new_user()`                                                                | trigger fn (`SECURITY DEFINER`, empty `search_path`)      | On `auth.users` insert: sanitizes metadata into a unique username (3–30 chars, lowercase UUID-suffixed on collision), drops unsafe avatar URLs, creates profile, and inserts `user_roles` with role `user`. Execute revoked from clients.                                               |
| `sync_project_likes_count()`                                                       | trigger fn (`SECURITY DEFINER`, empty `search_path`)      | After insert/delete on `likes`: atomically increments/decrements `projects.likes_count` with a zero floor. Execute revoked from clients.                                                                                                                                                |
| `is_admin()`                                                                       | stable `SECURITY DEFINER` SQL function, returns `boolean` | Returns whether `auth.uid()` has an `admin` row in `user_roles`; execute granted only to `authenticated`.                                                                                                                                                                               |
| `like_project(p_project_id uuid)`                                                  | RPC (`SECURITY DEFINER`), returns `jsonb`                 | Authenticated only. Validates published project (`FOR KEY SHARE` to avoid deadlocking the count update), `INSERT ... ON CONFLICT DO NOTHING`, inserts one notification per admin using the new like id, returns `{ liked, created, like_count }`.                                       |
| `unlike_project(p_project_id uuid)`                                                | RPC (`SECURITY DEFINER`), returns `jsonb`                 | Authenticated only. Deletes caller’s like; returns `{ liked: false, removed, like_count }`. Never touches notifications.                                                                                                                                                                |
| `mark_notification_read(p_notification_id uuid)`                                   | RPC (`SECURITY DEFINER`), returns `boolean`               | Authenticated only. Updates `is_read` only where `recipient_id = auth.uid()` and caller is an admin; returns whether a row matched.                                                                                                                                                     |
| `mark_all_notifications_read()`                                                    | RPC (`SECURITY DEFINER`), returns `integer`               | Authenticated only. Marks caller’s unread notifications read when caller is an admin; returns the number updated.                                                                                                                                                                       |
| `reassign_category_and_delete(p_category_id uuid, p_reassign_to_category_id uuid)` | RPC (`SECURITY DEFINER`), returns `jsonb`                 | Admin-only (authenticated + `is_admin()`). Locks the source category, rejects same/missing categories, atomically moves all referencing projects to the target category, deletes the source category, and returns `{ moved_projects, deleted_category_id, reassigned_to_category_id }`. |

Function hardening rules applied to all functions (10 public functions): `SET search_path = ''`, fully qualified object names, explicit `auth.uid()` checks, `REVOKE ALL ... FROM PUBLIC, anon, authenticated` (then narrow grants), and minimal return payloads. Execute grants: `is_admin`, `like_project`, `unlike_project`, `mark_notification_read`, `mark_all_notifications_read`, `reassign_category_and_delete` → `authenticated` only; all trigger functions → no client role.

## 6. Like/notification transaction

`like_project` runs in a single PostgreSQL transaction:

1. Reject unauthenticated callers (`auth.uid() IS NULL`) with SQLSTATE `28000`.
2. Lock/verify the project exists and `status = 'published'` (`FOR KEY SHARE`); otherwise raise `P0002` (“Project not found or not published.”). `FOR KEY SHARE` avoids the deadlock that a stronger row lock would cause against the trigger’s `likes_count` update on the same project row.
3. `INSERT INTO public.likes (user_id, project_id) VALUES (auth.uid(), p_project_id) ON CONFLICT (user_id, project_id) DO NOTHING RETURNING id`.
4. If a row was returned, the likes trigger increments `projects.likes_count`; insert one notification per admin from `user_roles` with `recipient_id`, `actor_id`, `project_id`, `like_id`, `message` snapshot (`<username> liked your project <title>.`), and `ON CONFLICT (recipient_id, like_id) DO NOTHING` as defense in depth.
5. If no row was returned, no notification is inserted; return the existing liked state and current count (`created: false`).
6. Return `{ liked: true, created, like_count }`. Any exception rolls back the like, count change, and notifications together.

Concurrent requests for the same `(user_id, project_id)` serialize on the unique index: exactly one inserts and generates notifications. Unlikes use `unlike_project`, never create notifications, and notifications survive unlike (`like_id` becomes `NULL`).

## 7. Storage layout

- Bucket: `project-images` (public read for portfolio media), created by migration 4 with file size limit 5 MB (`5242880`) and MIME allowlist `image/jpeg`, `image/png`, `image/webp`, `image/avif`. SVG is excluded to avoid active content.
- Paths: `projects/<project-uuid>/cover-<uuid>.<ext>` and `projects/<project-uuid>/screenshots/<image-uuid>.<ext>`. Unique names prevent overwrites and cache conflicts.
- Storage RLS policies: public `SELECT` for objects in `project-images`; `INSERT`, `UPDATE`, `DELETE` require `authenticated` and `public.is_admin()`, with `bucket_id = 'project-images'`.
- Bucket MIME/size limits are enforced by Supabase Storage from the bucket row; the local SQL tests verify the bucket configuration and RLS policies but not the hosted Storage API runtime. Phase 6 also validates MIME (JPEG/PNG/WebP/AVIF) and 5 MB client-side for UX and maps uploads/cleanup in `src/services/storage.service.ts`.
- Replacement order: upload new object → commit database change → best-effort delete old object. Deletion order: commit database delete → best-effort delete storage objects. Failures may leave harmless orphan objects, never broken references. Orphan cleanup remains a possible future maintenance script.

## 8. Migrations and verification

Migrations in `supabase/migrations/` (applied in filename order):

1. `20261227000001_core_schema.sql` — tables, constraints, indexes.
2. `20261227000002_functions_and_triggers.sql` — triggers, RPCs, function hardening and execute grants.
3. `20261227000003_rls_policies.sql` — RLS enablement and policies for all seven tables.
4. `20261227000004_grants_storage_realtime.sql` — least-privilege table/column grants, storage bucket + policies, Realtime publication.
5. `20261227000005_seed_categories.sql` — idempotent starter categories.
6. `20261227000006_category_reassignment.sql` — admin-only atomic `reassign_category_and_delete(uuid, uuid)` RPC and execute grant.

Verification:

- [x] Create migration files (extensions if needed, tables, constraints, indexes, triggers, functions).
- [x] Enable and test RLS policies for every table (see [SECURITY.md](./SECURITY.md)).
- [x] Create storage bucket and policies through migration.
- [x] Generate `src/types/database.ts` from the migrated schema (`npm run types:generate`; uses Supabase CLI against a local migrated PostgreSQL 17 database), regenerated after migration 6.
- [x] Run SQL/RLS tests locally against PostgreSQL 17 (`npm run test:db`, 58 tests including concurrent like idempotency and category reassignment).
- [ ] Apply migrations to the hosted Supabase project and run the hosted verification checklist (blocked on Supabase admin credentials/project decision — see [IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md)).
- [x] Update this document with final types/signatures.
