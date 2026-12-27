#!/usr/bin/env node
/**
 * Phase 2 database/RLS test harness.
 *
 * Starts a throwaway PostgreSQL 17 cluster using embedded-postgres (no Docker),
 * installs minimal Supabase-compatible auth/storage stubs, applies every
 * migration from supabase/migrations in order, and exercises the schema, RLS,
 * grants, RPCs, triggers, storage policies, and concurrent like behavior.
 *
 * The stubs only exist in this local test database; production uses Supabase's
 * real auth/storage schemas and APIs.
 */
import assert from 'node:assert/strict';

import { startLocalDatabase } from './lib/local-database.mjs';

const IDS = {
  admin1: 'a0000001-0000-4000-8000-000000000001',
  admin2: 'a0000002-0000-4000-8000-000000000002',
  alice: 'a0000011-0000-4000-8000-000000000011',
  bob: 'a0000012-0000-4000-8000-000000000012',
  carol: 'a0000013-0000-4000-8000-000000000013',
  dave: 'a0000014-0000-4000-8000-000000000014',
};

const PUBLIC_TABLES = [
  'profiles',
  'user_roles',
  'categories',
  'projects',
  'project_images',
  'likes',
  'notifications',
];

const RPC_FUNCTIONS = [
  'public.is_admin()',
  'public.like_project(uuid)',
  'public.unlike_project(uuid)',
  'public.mark_notification_read(uuid)',
  'public.mark_all_notifications_read()',
  'public.reassign_category_and_delete(uuid, uuid)',
];

const TRIGGER_FUNCTIONS = [
  'public.set_updated_at()',
  'public.handle_project_published_at()',
  'public.sync_project_likes_count()',
  'public.handle_new_user()',
];

let database = null;
let pgServer = null;
let pg = null;
let passed = 0;
let failed = 0;

async function connect() {
  const client = pgServer.getPgClient();
  await client.connect();
  return client;
}

async function expectSqlError(fn, code, messagePattern) {
  let caught = null;
  try {
    await fn();
  } catch (error) {
    caught = error;
  }

  assert.ok(
    caught,
    `Expected SQL error${code ? ` ${code}` : ''}${messagePattern ? ` matching ${messagePattern}` : ''}`,
  );

  if (code) {
    assert.equal(
      caught.code,
      code,
      `Expected SQLSTATE ${code}, received ${caught.code}: ${caught.message}`,
    );
  }

  if (messagePattern) {
    assert.match(caught.message, messagePattern);
  }

  return caught;
}

/**
 * Runs a callback inside a transaction under a Postgres role with simulated
 * PostgREST JWT claims. Rolls back by default; pass { commit: true } to persist.
 */
async function asRole(role, userId, fn, { commit = false } = {}) {
  const client = await connect();
  try {
    await client.query('begin');
    await client.query(`set local role ${role}`);
    await client.query(
      `select
         set_config('request.jwt.claims', $1, true),
         set_config('request.jwt.claim.sub', $2, true)`,
      [JSON.stringify(userId ? { sub: userId, role } : { role }), userId ?? ''],
    );
    const value = await fn(client);
    await client.query(commit ? 'commit' : 'rollback');
    return value;
  } catch (error) {
    try {
      await client.query('rollback');
    } catch {
      // Ignore rollback errors; surface the original failure.
    }
    throw error;
  } finally {
    await client.end();
  }
}

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`  FAIL  ${name}`);
    console.log(`        ${error.message.split('\n').join('\n        ')}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

const state = {};

async function main() {
  database = await startLocalDatabase({
    withSupabaseStubs: true,
    applyAllMigrations: true,
  });
  pgServer = database.pgServer;
  pg = database.client;

  const seedUsers = [
    {
      id: IDS.admin1,
      email: 'owner@example.com',
      meta: { username: 'Owner', role: 'admin', avatar_url: 'https://example.com/owner.png' },
    },
    { id: IDS.admin2, email: 'second-admin@example.com', meta: { username: 'Second Admin' } },
    {
      id: IDS.alice,
      email: 'alice@example.com',
      meta: { username: 'Alice!', avatar_url: 'javascript:alert(1)' },
    },
    { id: IDS.bob, email: 'bob@example.com', meta: { username: 'alice', role: 'admin' } },
    { id: IDS.carol, email: 'carol@example.com', meta: {} },
    { id: IDS.dave, email: 'dave@example.com', meta: { username: 'x' } },
  ];

  for (const user of seedUsers) {
    await pg.query(
      `insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3::jsonb)`,
      [user.id, user.email, JSON.stringify(user.meta)],
    );
  }

  // Keep a second-bucket object for storage isolation tests.
  const otherObject = await pg.query(
    `insert into storage.objects (bucket_id, name) values ('other-bucket', 'secret.txt') returning id`,
  );
  state.otherObjectId = otherObject.rows[0].id;

  section('Migration structure and database invariants');
  await runInvariantTests();
  await runSignupTests();
  await runBootstrapTests();
  await seedPortfolio();
  await runSchemaConstraintTests();
  await runAdminSeedTests();
  await runGuestTests();
  await runUserTests();
  await runLikeAndNotificationTests();
  await runConcurrentLikeTests();
  await runAdminTests();
  await runStoredProcedureEdgeTests();
  await runLifecycleAndDeletionTests();
  await runStorageTests();
}

async function runInvariantTests() {
  await test('RLS is enabled on every application table', async () => {
    const { rows } = await pg.query(
      `select c.relname, c.relrowsecurity
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname = any($1::text[])
       order by c.relname`,
      [PUBLIC_TABLES],
    );
    assert.equal(rows.length, PUBLIC_TABLES.length);
    for (const row of rows) {
      assert.equal(row.relrowsecurity, true, `${row.relname} must have RLS enabled`);
    }
  });

  await test('all ten public functions fix search_path and only definer functions bypass RLS', async () => {
    const { rows } = await pg.query(
      `select p.proname, p.prosecdef, p.proconfig
       from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public'
       order by p.proname`,
    );
    assert.equal(rows.length, 10);
    for (const row of rows) {
      assert.ok(
        (row.proconfig ?? []).some((setting) => setting.startsWith('search_path=')),
        `${row.proname} must set search_path`,
      );
      assert.ok(
        (row.proconfig ?? []).includes('search_path=""'),
        `${row.proname} must set an empty search_path`,
      );
    }

    const definerNames = rows
      .filter((row) => row.prosecdef)
      .map((row) => row.proname)
      .sort();
    assert.deepEqual(definerNames, [
      'handle_new_user',
      'is_admin',
      'like_project',
      'mark_all_notifications_read',
      'mark_notification_read',
      'reassign_category_and_delete',
      'sync_project_likes_count',
      'unlike_project',
    ]);
  });

  await test('RPC execute grants are authenticated-only; trigger functions are not callable', async () => {
    for (const signature of RPC_FUNCTIONS) {
      const { rows } = await pg.query(
        `select has_function_privilege('anon', $1, 'EXECUTE') as anon_exec,
                has_function_privilege('authenticated', $1, 'EXECUTE') as auth_exec`,
        [signature],
      );
      assert.equal(rows[0].anon_exec, false, `anon must not execute ${signature}`);
      assert.equal(rows[0].auth_exec, true, `authenticated must execute ${signature}`);
    }

    for (const signature of TRIGGER_FUNCTIONS) {
      const { rows } = await pg.query(
        `select has_function_privilege('anon', $1, 'EXECUTE') as anon_exec,
                has_function_privilege('authenticated', $1, 'EXECUTE') as auth_exec`,
        [signature],
      );
      assert.equal(rows[0].anon_exec, false, `anon must not execute ${signature}`);
      assert.equal(rows[0].auth_exec, false, `authenticated must not execute ${signature}`);
    }
  });

  await test('anon table privileges are public-read only', async () => {
    for (const table of PUBLIC_TABLES) {
      const { rows } = await pg.query(
        `select has_table_privilege('anon', $1, 'SELECT') as can_select,
                has_table_privilege('anon', $1, 'INSERT') as can_insert,
                has_table_privilege('anon', $1, 'UPDATE') as can_update,
                has_table_privilege('anon', $1, 'DELETE') as can_delete`,
        [`public.${table}`],
      );
      const expectedSelect = ['categories', 'projects', 'project_images'].includes(table);
      assert.equal(rows[0].can_select, expectedSelect, `anon SELECT on ${table}`);
      assert.equal(rows[0].can_insert, false, `anon INSERT on ${table}`);
      assert.equal(rows[0].can_update, false, `anon UPDATE on ${table}`);
      assert.equal(rows[0].can_delete, false, `anon DELETE on ${table}`);
    }
  });

  await test('authenticated direct DML is denied for likes, notifications, and user_roles', async () => {
    for (const table of ['likes', 'notifications', 'user_roles']) {
      const { rows } = await pg.query(
        `select has_table_privilege('authenticated', $1, 'SELECT') as can_select,
                has_table_privilege('authenticated', $1, 'INSERT') as can_insert,
                has_table_privilege('authenticated', $1, 'UPDATE') as can_update,
                has_table_privilege('authenticated', $1, 'DELETE') as can_delete`,
        [`public.${table}`],
      );
      assert.equal(rows[0].can_select, true, `authenticated SELECT on ${table}`);
      assert.equal(rows[0].can_insert, false, `authenticated INSERT on ${table}`);
      assert.equal(rows[0].can_update, false, `authenticated UPDATE on ${table}`);
      assert.equal(rows[0].can_delete, false, `authenticated DELETE on ${table}`);
    }
  });

  await test('trigger-maintained and immutable columns are excluded from column grants', async () => {
    const checks = [
      ['authenticated', 'public.projects', 'title', 'UPDATE', true],
      ['authenticated', 'public.projects', 'likes_count', 'UPDATE', false],
      ['authenticated', 'public.projects', 'published_at', 'UPDATE', false],
      ['authenticated', 'public.projects', 'id', 'UPDATE', false],
      ['authenticated', 'public.projects', 'created_at', 'UPDATE', false],
      ['authenticated', 'public.projects', 'updated_at', 'UPDATE', false],
      ['authenticated', 'public.projects', 'likes_count', 'INSERT', false],
      ['authenticated', 'public.profiles', 'bio', 'UPDATE', true],
      ['authenticated', 'public.profiles', 'username', 'UPDATE', true],
      ['authenticated', 'public.profiles', 'id', 'UPDATE', false],
      ['authenticated', 'public.profiles', 'created_at', 'UPDATE', false],
      ['authenticated', 'public.profiles', 'bio', 'INSERT', false],
    ];

    for (const [role, table, column, privilege, expected] of checks) {
      const { rows } = await pg.query(`select has_column_privilege($1, $2, $3, $4) as allowed`, [
        role,
        table,
        column,
        privilege,
      ]);
      assert.equal(rows[0].allowed, expected, `${role} ${privilege} ${table}.${column}`);
    }
  });

  await test('project-images bucket has the required public 5 MB image-only policy config', async () => {
    const { rows } = await pg.query(
      `select public, file_size_limit, allowed_mime_types
       from storage.buckets where id = 'project-images'`,
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].public, true);
    assert.equal(Number(rows[0].file_size_limit), 5242880);
    assert.deepEqual([...rows[0].allowed_mime_types].sort(), [
      'image/avif',
      'image/jpeg',
      'image/png',
      'image/webp',
    ]);
  });

  await test('notifications are added to the supabase_realtime publication', async () => {
    const { rows } = await pg.query(
      `select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'notifications'`,
    );
    assert.equal(rows.length, 1);
  });

  await test('five starter categories are seeded idempotently', async () => {
    const { rows } = await pg.query(
      `select slug from public.categories where slug in
        ('web-apps', 'mobile-apps', 'ai-ml', 'academic', 'developer-tools')
       order by slug`,
    );
    assert.equal(rows.length, 5);
  });
}

async function runSignupTests() {
  section('Signup trigger and authorization source of truth');

  await test('signup trigger creates a profile and a regular user role, ignoring metadata role', async () => {
    const { rows } = await pg.query(
      `select u.email, p.username, p.avatar_url, ur.role
       from auth.users u
       join public.profiles p on p.id = u.id
       join public.user_roles ur on ur.user_id = u.id
       order by u.email`,
    );
    assert.equal(rows.length, 6);

    const owner = rows.find((row) => row.email === 'owner@example.com');
    assert.equal(owner.role, 'user', 'metadata role=admin must be ignored');
    assert.equal(owner.username, 'owner');
    assert.equal(owner.avatar_url, 'https://example.com/owner.png');

    const bob = rows.find((row) => row.email === 'bob@example.com');
    assert.equal(bob.role, 'user');
    assert.equal(bob.username, 'alice_a0000012', 'duplicate username gets UUID suffix');
  });

  await test('signup metadata is sanitized, capped, and unsafe avatar URLs are dropped', async () => {
    const { rows } = await pg.query(
      `select p.id, p.username, p.avatar_url
       from public.profiles p order by p.username`,
    );
    const byId = Object.fromEntries(rows.map((row) => [row.id, row]));

    assert.equal(byId[IDS.alice].username, 'alice');
    assert.equal(byId[IDS.alice].avatar_url, null, 'javascript: avatar must be rejected');
    assert.equal(byId[IDS.admin2].username, 'second_admin');
    assert.equal(byId[IDS.carol].username, 'carol');
    assert.equal(byId[IDS.dave].username, 'user', 'too-short username falls back to user');

    for (const row of rows) {
      assert.match(row.username, /^[A-Za-z0-9_]{3,30}$/);
    }
  });

  await test('one role row per user is enforced', async () => {
    await expectSqlError(
      async () =>
        pg.query(`insert into public.user_roles (user_id, role) values ($1, 'user')`, [IDS.alice]),
      '23505',
    );
    await expectSqlError(
      async () =>
        pg.query(`update public.user_roles set role = 'owner' where user_id = $1`, [IDS.alice]),
      '23514',
    );
  });
}

async function runBootstrapTests() {
  section('Owner-only administrator bootstrap');

  const bootstrapSql = `
    insert into public.user_roles (user_id, role)
    select id, 'admin'
    from auth.users
    where email = $1
    on conflict (user_id) do update set role = 'admin';
  `;

  await test('documented bootstrap SQL promotes exactly one owner and is idempotent', async () => {
    const first = await pg.query(bootstrapSql, ['owner@example.com']);
    assert.equal(first.rowCount, 1);
    const second = await pg.query(bootstrapSql, ['owner@example.com']);
    assert.equal(second.rowCount, 1);

    const { rows } = await pg.query(
      `select count(*)::int as admins from public.user_roles where role = 'admin'`,
    );
    assert.equal(rows[0].admins, 1);
  });

  await test('bootstrap SQL for an unknown email affects zero rows', async () => {
    const result = await pg.query(bootstrapSql, ['nobody@example.com']);
    assert.equal(result.rowCount, 0);
  });

  await test('multiple administrators are supported and is_admin reflects user_roles', async () => {
    const result = await pg.query(bootstrapSql, ['second-admin@example.com']);
    assert.equal(result.rowCount, 1);

    const ownerAdmin = await asRole('authenticated', IDS.admin1, async (client) => {
      const res = await client.query(`select public.is_admin() as is_admin`);
      return res.rows[0].is_admin;
    });
    const aliceAdmin = await asRole('authenticated', IDS.alice, async (client) => {
      const res = await client.query(`select public.is_admin() as is_admin`);
      return res.rows[0].is_admin;
    });
    const guestAdmin = await asRole('authenticated', null, async (client) => {
      const res = await client.query(`select public.is_admin() as is_admin`);
      return res.rows[0].is_admin;
    });

    assert.equal(ownerAdmin, true);
    assert.equal(aliceAdmin, false);
    assert.equal(guestAdmin, false);
  });
}

async function insertProject(client, fields) {
  const result = await client.query(
    `insert into public.projects (
       title, slug, short_description, description, objectives, category_id,
       cover_image, cover_storage_path, technologies, github_url, demo_url,
       status, is_featured
     )
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     returning id, status, published_at, likes_count`,
    [
      fields.title,
      fields.slug,
      fields.shortDescription,
      fields.description,
      fields.objectives ?? null,
      fields.categoryId ?? null,
      fields.coverImage ?? null,
      fields.coverStoragePath ?? null,
      fields.technologies ?? [],
      fields.githubUrl ?? null,
      fields.demoUrl ?? null,
      fields.status ?? 'draft',
      fields.isFeatured ?? false,
    ],
  );
  return result.rows[0];
}

async function seedPortfolio() {
  section('Admin seed data (created through RLS + column grants)');

  await test('admin can insert categories, projects, images, and storage objects', async () => {
    const created = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        const category = await client.query(
          `insert into public.categories (name, slug, description)
           values ($1, $2, $3) returning id`,
          ['Design Systems', 'design-systems', 'Reusable UI systems and tokens.'],
        );

        const p1 = await insertProject(client, {
          title: 'Portfolio Redesign',
          slug: 'portfolio-redesign',
          shortDescription: 'A personal portfolio and gallery.',
          description: 'A longer description of the portfolio redesign.',
          objectives: 'Ship a fast, accessible gallery.',
          categoryId: category.rows[0].id,
          coverImage: 'https://example.com/close-up.webp',
          coverStoragePath: 'projects/cover.webp',
          technologies: ['React', 'TypeScript'],
          githubUrl: 'https://github.com/example/portfolio',
          demoUrl: 'https://example.com/portfolio',
          status: 'published',
          isFeatured: true,
        });
        assert.ok(p1.published_at instanceof Date, 'publishing on insert sets published_at');
        assert.equal(p1.likes_count, 0);

        const p2 = await insertProject(client, {
          title: 'Draft Secret',
          slug: 'draft-secret',
          shortDescription: 'Hidden draft project.',
          description: 'Draft description.',
          categoryId: category.rows[0].id,
          status: 'draft',
        });
        assert.equal(p2.published_at, null);

        const p3 = await insertProject(client, {
          title: 'Archived Project',
          slug: 'archived-project',
          shortDescription: 'Archived project.',
          description: 'Archived description.',
          status: 'archived',
        });
        assert.equal(p3.published_at, null);

        const p4 = await insertProject(client, {
          title: 'Concurrency Target',
          slug: 'concurrency-target',
          shortDescription: 'Concurrency test project.',
          description: 'Concurrency description.',
          status: 'published',
        });

        const img1 = await client.query(
          `insert into public.project_images
             (project_id, image_url, storage_path, alt_text, display_order)
           values ($1, $2, $3, $4, $5) returning id`,
          [
            p1.id,
            `https://example.supabase.co/storage/v1/object/public/project-images/projects/${p1.id}/screenshots/one.webp`,
            `projects/${p1.id}/screenshots/one.webp`,
            'Dashboard preview',
            0,
          ],
        );

        await client.query(
          `insert into public.project_images
             (project_id, image_url, storage_path, display_order)
           values ($1, $2, $3, $4)`,
          [
            p2.id,
            `https://example.supabase.co/storage/v1/object/public/project-images/projects/${p2.id}/screenshots/draft.webp`,
            `projects/${p2.id}/screenshots/draft.webp`,
            0,
          ],
        );

        const storageObject = await client.query(
          `insert into storage.objects (bucket_id, name, owner)
           values ('project-images', $1, $2) returning id`,
          [`projects/${p1.id}/cover.webp`, IDS.admin1],
        );

        return {
          categoryId: category.rows[0].id,
          p1: p1.id,
          p2: p2.id,
          p3: p3.id,
          p4: p4.id,
          img1: img1.rows[0].id,
          storageObjectId: storageObject.rows[0].id,
        };
      },
      { commit: true },
    );

    Object.assign(state, created);
  });

  await test('admin can read all projects, images, profiles, roles, and likes', async () => {
    const counts = await asRole('authenticated', IDS.admin1, async (client) => {
      const result = await client.query(
        `select
           (select count(*)::int from public.projects) as projects,
           (select count(*)::int from public.project_images) as images,
           (select count(*)::int from public.profiles) as profiles,
           (select count(*)::int from public.user_roles) as roles,
           (select count(*)::int from public.categories) as categories`,
      );
      return result.rows[0];
    });
    assert.equal(counts.projects, 4);
    assert.equal(counts.images, 2);
    assert.equal(counts.profiles, 6);
    assert.equal(counts.roles, 6);
    assert.equal(counts.categories, 6);

    const draft = await asRole('authenticated', IDS.admin1, async (client) => {
      const result = await client.query(`select title from public.projects where id = $1`, [
        state.p2,
      ]);
      return result.rows;
    });
    assert.equal(draft.length, 1);
    assert.equal(draft[0].title, 'Draft Secret');
  });
}

async function runSchemaConstraintTests() {
  section('Schema constraints');

  await test('profile username is case-insensitively unique and validated', async () => {
    await expectSqlError(
      () => pg.query(`update public.profiles set username = 'ALICE' where id = $1`, [IDS.carol]),
      '23505',
    );
    await expectSqlError(
      () => pg.query(`update public.profiles set username = 'bad name' where id = $1`, [IDS.carol]),
      '23514',
    );
    await expectSqlError(
      () => pg.query(`update public.profiles set username = 'ab' where id = $1`, [IDS.carol]),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(`update public.profiles set bio = repeat('x', 281) where id = $1`, [IDS.carol]),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(
          `update public.profiles set avatar_url = 'http://example.com/a.png' where id = $1`,
          [IDS.carol],
        ),
      '23514',
    );
  });

  await test('category constraints reject invalid names, slugs, lengths, and duplicates', async () => {
    await expectSqlError(
      () =>
        pg.query(`insert into public.categories (name, slug) values ('Bad Slug', 'Not Valid!')`),
      '23514',
    );
    await expectSqlError(
      () => pg.query(`insert into public.categories (name, slug) values (' X ', 'x-cat')`),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(
          `insert into public.categories (name, slug, description)
           values ('Unique Name', 'unique-name', repeat('x', 241))`,
        ),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(`insert into public.categories (name, slug) values ('web apps', 'web-apps-2')`),
      '23505',
    );
    await expectSqlError(
      () => pg.query(`insert into public.categories (name, slug) values ('Web Apps', 'web-apps')`),
      '23505',
    );
  });

  await test('project constraints enforce fields, URLs, technologies, and status', async () => {
    const base = `insert into public.projects
      (title, slug, short_description, description, technologies, github_url, status, likes_count)`;

    await expectSqlError(
      () =>
        pg.query(
          `${base} values ('Valid Title', 'valid-one', 'Short', 'Description', '{}', 'javascript:alert(1)', 'draft', 0)`,
        ),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(
          `${base} values ('Valid Title', 'valid-two', 'Short', 'Description', '{}', 'https://github.com/x', 'unknown', 0)`,
        ),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(
          `${base} values ('Valid Title', 'valid-three', 'Short', 'Description', '{}', null, 'draft', -1)`,
        ),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(
          `${base} values (' Valid Title ', 'valid-four', 'Short', 'Description', '{}', null, 'draft', 0)`,
        ),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(
          `${base} values ('Valid Title', 'valid-five', repeat('x', 201), 'Description', '{}', null, 'draft', 0)`,
        ),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(
          `${base} values ('Valid Title', 'valid-six', 'Short', 'Description', array_fill('tag'::text, array[21]), null, 'draft', 0)`,
        ),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(
          `${base} values ('Valid Title', 'valid-seven', 'Short', 'Description', array[''], null, 'draft', 0)`,
        ),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(
          `insert into public.projects (title, slug, short_description, description, cover_image)
           values ('Valid Title', 'valid-eight', 'Short', 'Description', 'http://insecure.example/a.png')`,
        ),
      '23514',
    );
  });

  await test('project image constraints and unique storage paths are enforced', async () => {
    const base = `insert into public.project_images (project_id, image_url, storage_path, alt_text, display_order)`;
    await expectSqlError(
      () =>
        pg.query(
          `${base} values ($1, 'https://example.com/a.webp', 'unique/path-a.webp', repeat('x', 161), 0)`,
          [state.p1],
        ),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(
          `${base} values ($1, 'https://example.com/a.webp', 'unique/path-b.webp', null, -1)`,
          [state.p1],
        ),
      '23514',
    );
    await expectSqlError(
      () =>
        pg.query(`${base} values ($1, 'https://example.com/a.webp', $2, null, 0)`, [
          state.p1,
          `projects/${state.p1}/screenshots/one.webp`,
        ]),
      '23505',
    );
  });
}

async function runAdminSeedTests() {
  section('Initial seeded data visibility');
  await test('published project has one public image while draft keeps its own image hidden', async () => {
    const { rows } = await pg.query(
      `select p.slug, count(i.id)::int as images
       from public.projects p
       left join public.project_images i on i.project_id = p.id
       group by p.slug order by p.slug`,
    );
    const counts = Object.fromEntries(rows.map((row) => [row.slug, row.images]));
    assert.equal(counts['portfolio-redesign'], 1);
    assert.equal(counts['draft-secret'], 1);
  });
}

async function runGuestTests() {
  section('Guest (anon) access');

  await test('guest reads categories and only published projects/images', async () => {
    const data = await asRole('anon', null, async (client) => {
      const categories = await client.query(`select count(*)::int as n from public.categories`);
      const projects = await client.query(`select slug from public.projects order by slug`);
      const images = await client.query(`select count(*)::int as n from public.project_images`);
      const draftBySlug = await client.query(
        `select title from public.projects where slug = 'draft-secret'`,
      );
      const hiddenImage = await client.query(
        `select id from public.project_images where project_id = $1`,
        [state.p2],
      );
      return {
        categories: categories.rows[0].n,
        projects: projects.rows.map((row) => row.slug),
        images: images.rows[0].n,
        draftBySlug: draftBySlug.rows.length,
        hiddenImage: hiddenImage.rows.length,
      };
    });

    assert.equal(data.categories, 6);
    assert.deepEqual(data.projects, ['concurrency-target', 'portfolio-redesign']);
    assert.equal(data.images, 1);
    assert.equal(data.draftBySlug, 0);
    assert.equal(data.hiddenImage, 0);
  });

  await test('guest has no access to profiles, roles, likes, or notifications', async () => {
    for (const table of ['profiles', 'user_roles', 'likes', 'notifications']) {
      await expectSqlError(
        () =>
          asRole('anon', null, async (client) => {
            await client.query(`select 1 from public.${table} limit 1`);
          }),
        '42501',
        /permission denied/,
      );
    }
  });

  await test('guest cannot write portfolio content or call RPCs', async () => {
    await expectSqlError(
      () =>
        asRole('anon', null, async (client) => {
          await client.query(
            `insert into public.categories (name, slug) values ('Guest Category', 'guest-category')`,
          );
        }),
      '42501',
      /permission denied/,
    );
    await expectSqlError(
      () =>
        asRole('anon', null, async (client) => {
          await client.query(`delete from public.projects where id = $1`, [state.p1]);
        }),
      '42501',
      /permission denied/,
    );
    await expectSqlError(
      () =>
        asRole('anon', null, async (client) => {
          await client.query(`insert into public.likes (user_id, project_id) values ($1, $2)`, [
            IDS.alice,
            state.p1,
          ]);
        }),
      '42501',
      /permission denied/,
    );
    await expectSqlError(
      () =>
        asRole('anon', null, async (client) => {
          await client.query(`select public.like_project($1)`, [state.p1]);
        }),
      '42501',
      /permission denied/,
    );
    await expectSqlError(
      () =>
        asRole('anon', null, async (client) => {
          await client.query(`select public.is_admin()`);
        }),
      '42501',
      /permission denied/,
    );
  });

  await test('guest storage reads are limited to the public project-images bucket', async () => {
    const data = await asRole('anon', null, async (client) => {
      const visible = await client.query(`select bucket_id, name from storage.objects`);
      return visible.rows;
    });
    assert.equal(data.length, 1);
    assert.equal(data[0].bucket_id, 'project-images');

    await expectSqlError(
      () =>
        asRole('anon', null, async (client) => {
          await client.query(
            `insert into storage.objects (bucket_id, name) values ('project-images', 'guest.webp')`,
          );
        }),
      '42501',
    );
  });
}

async function runUserTests() {
  section('Registered user access');

  await test('user reads only their own profile and updates only permitted fields', async () => {
    const own = await asRole('authenticated', IDS.alice, async (client) => {
      const profile = await client.query(`select id, username from public.profiles`);
      const updated = await client.query(
        `update public.profiles set bio = $1, avatar_url = $2 where id = $3`,
        ['Building things.', 'https://example.com/alice.png', IDS.alice],
      );
      const after = await client.query(`select bio, avatar_url from public.profiles`);
      return {
        visibleIds: profile.rows.map((row) => row.id),
        updatedCount: updated.rowCount,
        after: after.rows[0],
      };
    });

    assert.deepEqual(own.visibleIds, [IDS.alice]);
    assert.equal(own.updatedCount, 1);
    assert.equal(own.after.bio, 'Building things.');
    assert.equal(own.after.avatar_url, 'https://example.com/alice.png');

    const otherUpdate = await asRole('authenticated', IDS.alice, async (client) => {
      const result = await client.query(`update public.profiles set bio = 'hacked' where id = $1`, [
        IDS.bob,
      ]);
      return result.rowCount;
    });
    assert.equal(otherUpdate, 0);
  });

  await test('user cannot modify immutable profile columns or insert/delete profiles', async () => {
    await expectSqlError(
      () =>
        asRole('authenticated', IDS.alice, async (client) => {
          await client.query(`update public.profiles set id = $1 where id = $2`, [
            IDS.carol,
            IDS.alice,
          ]);
        }),
      '42501',
      /permission denied/,
    );
    await expectSqlError(
      () =>
        asRole('authenticated', IDS.alice, async (client) => {
          await client.query(`update public.profiles set created_at = now() where id = $1`, [
            IDS.alice,
          ]);
        }),
      '42501',
      /permission denied/,
    );
    await expectSqlError(
      () =>
        asRole('authenticated', IDS.alice, async (client) => {
          await client.query(`insert into public.profiles (id, username) values ($1, 'mallory')`, [
            IDS.alice,
          ]);
        }),
      '42501',
      /permission denied/,
    );
    await expectSqlError(
      () =>
        asRole('authenticated', IDS.alice, async (client) => {
          await client.query(`delete from public.profiles where id = $1`, [IDS.alice]);
        }),
      '42501',
      /permission denied/,
    );
  });

  await test('user reads only their own role and cannot self-assign admin', async () => {
    const roles = await asRole('authenticated', IDS.alice, async (client) => {
      const result = await client.query(`select user_id, role from public.user_roles`);
      return result.rows;
    });
    assert.deepEqual(roles, [{ user_id: IDS.alice, role: 'user' }]);

    await expectSqlError(
      () =>
        asRole('authenticated', IDS.alice, async (client) => {
          await client.query(`update public.user_roles set role = 'admin' where user_id = $1`, [
            IDS.alice,
          ]);
        }),
      '42501',
      /permission denied/,
    );
    await expectSqlError(
      () =>
        asRole('authenticated', IDS.alice, async (client) => {
          await client.query(`insert into public.user_roles (user_id, role) values ($1, 'admin')`, [
            IDS.carol,
          ]);
        }),
      '42501',
      /permission denied/,
    );
    await expectSqlError(
      () =>
        asRole('authenticated', IDS.alice, async (client) => {
          await client.query(`delete from public.user_roles where user_id = $1`, [IDS.alice]);
        }),
      '42501',
      /permission denied/,
    );
  });

  await test('user cannot create, update, or delete projects, categories, or images', async () => {
    await expectSqlError(
      () =>
        asRole('authenticated', IDS.alice, async (client) => {
          await client.query(
            `insert into public.categories (name, slug) values ('User Category', 'user-category')`,
          );
        }),
      '42501',
      /row-level security/,
    );
    const categoryUpdate = await asRole('authenticated', IDS.alice, async (client) => {
      const result = await client.query(
        `update public.categories set name = 'Hijacked' where id = $1`,
        [state.categoryId],
      );
      return result.rowCount;
    });
    assert.equal(categoryUpdate, 0);

    const projectUpdate = await asRole('authenticated', IDS.alice, async (client) => {
      const result = await client.query(
        `update public.projects set title = 'Hijacked' where id = $1`,
        [state.p1],
      );
      return result.rowCount;
    });
    assert.equal(projectUpdate, 0);

    const projectDelete = await asRole('authenticated', IDS.alice, async (client) => {
      const result = await client.query(`delete from public.projects where id = $1`, [state.p1]);
      return result.rowCount;
    });
    assert.equal(projectDelete, 0);

    await expectSqlError(
      () =>
        asRole('authenticated', IDS.alice, async (client) => {
          await client.query(
            `insert into public.project_images (project_id, image_url, storage_path)
             values ($1, 'https://example.com/user.webp', 'user/image.webp')`,
            [state.p1],
          );
        }),
      '42501',
      /row-level security/,
    );
  });

  await test('user cannot see draft or archived projects in the public gallery', async () => {
    const slugs = await asRole('authenticated', IDS.alice, async (client) => {
      const result = await client.query(`select slug from public.projects order by slug`);
      return result.rows.map((row) => row.slug);
    });
    assert.deepEqual(slugs, ['concurrency-target', 'portfolio-redesign']);
  });

  await test('user cannot directly write likes or notifications', async () => {
    for (const sql of [
      `insert into public.likes (user_id, project_id) values ($1, $2)`,
      `delete from public.likes where user_id = $1`,
    ]) {
      await expectSqlError(
        () =>
          asRole('authenticated', IDS.alice, async (client) => {
            const params = sql.includes('project_id') ? [IDS.alice, state.p1] : [IDS.alice];
            await client.query(sql, params);
          }),
        '42501',
        /permission denied/,
      );
    }

    for (const sql of [
      `insert into public.notifications (recipient_id, message) values ($1, 'forged')`,
      `update public.notifications set is_read = true where recipient_id = $1`,
      `delete from public.notifications where recipient_id = $1`,
    ]) {
      await expectSqlError(
        () =>
          asRole('authenticated', IDS.alice, async (client) => {
            await client.query(sql, [IDS.admin1]);
          }),
        '42501',
        /permission denied/,
      );
    }
  });
}

async function runLikeAndNotificationTests() {
  section('Likes, notifications, and RPCs');

  await test('authenticated role without a JWT subject is rejected by RPCs (fail closed)', async () => {
    await expectSqlError(
      () =>
        asRole('authenticated', null, async (client) => {
          await client.query(`select public.like_project($1)`, [state.p1]);
        }),
      '28000',
      /Authentication is required/,
    );
    await expectSqlError(
      () =>
        asRole('authenticated', null, async (client) => {
          await client.query(`select public.unlike_project($1)`, [state.p1]);
        }),
      '28000',
      /Authentication is required/,
    );
    await expectSqlError(
      () =>
        asRole('authenticated', null, async (client) => {
          await client.query(`select public.mark_all_notifications_read()`);
        }),
      '28000',
    );
  });

  await test('first like creates a like, increments count atomically, and notifies every admin', async () => {
    const result = await asRole(
      'authenticated',
      IDS.bob,
      async (client) => {
        const res = await client.query(`select public.like_project($1) as result`, [state.p1]);
        return res.rows[0].result;
      },
      { commit: true },
    );

    assert.deepEqual(result, { liked: true, created: true, like_count: 1 });

    const { rows } = await pg.query(
      `select
         (select count(*)::int from public.likes where project_id = $1) as likes,
         (select likes_count from public.projects where id = $1) as likes_count,
         (select count(*)::int from public.notifications) as notifications,
         (select count(distinct recipient_id)::int from public.notifications) as recipients,
         (select count(*)::int from public.notifications where message = 'alice_a0000012 liked your project Portfolio Redesign.') as matching_message,
         (select count(*)::int from public.notifications where like_id is null) as null_like_id`,
      [state.p1],
    );
    assert.deepEqual(rows[0], {
      likes: 1,
      likes_count: 1,
      notifications: 2,
      recipients: 2,
      matching_message: 2,
      null_like_id: 0,
    });
  });

  await test('duplicate like is idempotent and never duplicates notifications', async () => {
    const result = await asRole(
      'authenticated',
      IDS.bob,
      async (client) => {
        const res = await client.query(`select public.like_project($1) as result`, [state.p1]);
        return res.rows[0].result;
      },
      { commit: true },
    );
    assert.deepEqual(result, { liked: true, created: false, like_count: 1 });

    const { rows } = await pg.query(
      `select count(*)::int as n, (select likes_count from public.projects where id = $1) as c
       from public.notifications`,
      [state.p1],
    );
    assert.equal(rows[0].n, 2);
    assert.equal(rows[0].c, 1);
  });

  await test('a second user like increments count and creates one notification per admin', async () => {
    const result = await asRole(
      'authenticated',
      IDS.alice,
      async (client) => {
        const res = await client.query(`select public.like_project($1) as result`, [state.p1]);
        return res.rows[0].result;
      },
      { commit: true },
    );
    assert.deepEqual(result, { liked: true, created: true, like_count: 2 });

    const { rows } = await pg.query(
      `select count(*)::int as n, count(distinct like_id)::int as like_ids
       from public.notifications`,
    );
    assert.equal(rows[0].n, 4);
    assert.equal(rows[0].like_ids, 2);
  });

  await test('duplicate notification for the same recipient and like is rejected by the database', async () => {
    const { rows } = await pg.query(
      `select recipient_id, like_id from public.notifications
       where recipient_id = $1 and like_id is not null limit 1`,
      [IDS.admin1],
    );
    assert.equal(rows.length, 1);
    await expectSqlError(
      () =>
        pg.query(
          `insert into public.notifications (recipient_id, actor_id, project_id, like_id, message)
           values ($1, $2, $3, $4, 'duplicate attempt')`,
          [IDS.admin1, IDS.alice, state.p1, rows[0].like_id],
        ),
      '23505',
    );

    const nullLikeRows = await pg.query(
      `select count(*)::int as n from public.notifications where recipient_id = $1`,
      [IDS.admin1],
    );
    assert.equal(nullLikeRows.rows[0].n, 2);
  });

  await test('unlike removes only the caller like and never removes notifications', async () => {
    const result = await asRole(
      'authenticated',
      IDS.bob,
      async (client) => {
        const res = await client.query(`select public.unlike_project($1) as result`, [state.p1]);
        return res.rows[0].result;
      },
      { commit: true },
    );
    assert.deepEqual(result, { liked: false, removed: true, like_count: 1 });

    const { rows } = await pg.query(
      `select
         (select count(*)::int from public.likes where project_id = $1) as likes,
         (select likes_count from public.projects where id = $1) as likes_count,
         (select count(*)::int from public.notifications) as notifications,
         (select count(*)::int from public.notifications where like_id is null) as history_rows`,
      [state.p1],
    );
    assert.deepEqual(rows[0], { likes: 1, likes_count: 1, notifications: 4, history_rows: 2 });
  });

  await test('repeated unlike is idempotent and does not change counts or notifications', async () => {
    const result = await asRole(
      'authenticated',
      IDS.bob,
      async (client) => {
        const res = await client.query(`select public.unlike_project($1) as result`, [state.p1]);
        return res.rows[0].result;
      },
      { commit: true },
    );
    assert.deepEqual(result, { liked: false, removed: false, like_count: 1 });

    const { rows } = await pg.query(
      `select (select likes_count from public.projects where id = $1) as c,
              (select count(*)::int from public.notifications) as n`,
      [state.p1],
    );
    assert.deepEqual(rows[0], { c: 1, n: 4 });
  });

  await test('likes are only allowed on published projects', async () => {
    for (const projectId of [state.p2, state.p3, 'ffffffff-ffff-4fff-8fff-ffffffffffff']) {
      await expectSqlError(
        () =>
          asRole('authenticated', IDS.carol, async (client) => {
            await client.query(`select public.like_project($1)`, [projectId]);
          }),
        'P0002',
        /not found or not published/,
      );
    }
  });

  await test('mark read RPCs fail closed for non-admins and never touch an admin inbox', async () => {
    const { rows } = await pg.query(
      `select id from public.notifications where recipient_id = $1 order by created_at limit 1`,
      [IDS.admin1],
    );
    const notificationId = rows[0].id;

    const nonAdminResult = await asRole(
      'authenticated',
      IDS.alice,
      async (client) => {
        const single = await client.query(`select public.mark_notification_read($1) as marked`, [
          notificationId,
        ]);
        const all = await client.query(`select public.mark_all_notifications_read() as n`);
        return { single: single.rows[0].marked, all: all.rows[0].n };
      },
      { commit: true },
    );
    assert.deepEqual(nonAdminResult, { single: false, all: 0 });

    const check = await pg.query(`select is_read from public.notifications where id = $1`, [
      notificationId,
    ]);
    assert.equal(check.rows[0].is_read, false);
  });

  await test('admin read RPCs update only the caller own notifications', async () => {
    const inboxes = await pg.query(
      `select recipient_id, array_agg(id order by created_at) as ids
       from public.notifications group by recipient_id`,
    );
    const admin1Ids = inboxes.rows.find((row) => row.recipient_id === IDS.admin1).ids;
    const admin2Ids = inboxes.rows.find((row) => row.recipient_id === IDS.admin2).ids;

    const result = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        const single = await client.query(`select public.mark_notification_read($1) as marked`, [
          admin1Ids[0],
        ]);
        const foreign = await client.query(`select public.mark_notification_read($1) as marked`, [
          admin2Ids[0],
        ]);
        const all = await client.query(`select public.mark_all_notifications_read() as n`);
        return {
          single: single.rows[0].marked,
          foreign: foreign.rows[0].marked,
          all: all.rows[0].n,
        };
      },
      { commit: true },
    );

    assert.equal(result.single, true);
    assert.equal(result.foreign, false);
    assert.equal(result.all, 1, 'second unread notification remains for mark_all');

    const statuses = await pg.query(
      `select recipient_id, is_read from public.notifications order by recipient_id, created_at`,
    );
    for (const row of statuses.rows) {
      assert.equal(row.is_read, row.recipient_id === IDS.admin1);
    }
  });
}

async function runConcurrentLikeTests() {
  section('Concurrent like idempotency');

  await test('concurrent likes by the same user create one like and one notification per admin', async () => {
    const attempts = 5;
    const results = await Promise.all(
      Array.from({ length: attempts }, () =>
        asRole(
          'authenticated',
          IDS.bob,
          async (client) => {
            const res = await client.query(`select public.like_project($1) as result`, [state.p4]);
            return res.rows[0].result;
          },
          { commit: true },
        ),
      ),
    );

    const createdCount = results.filter((result) => result.created).length;
    assert.equal(createdCount, 1, 'exactly one concurrent call creates the like');
    for (const result of results) {
      assert.equal(result.liked, true);
      assert.equal(result.like_count, 1);
    }

    const { rows } = await pg.query(
      `select
         (select count(*)::int from public.likes where project_id = $1) as likes,
         (select likes_count from public.projects where id = $1) as likes_count,
         (select count(*)::int from public.notifications where project_id = $1) as notifications,
         (select count(distinct recipient_id)::int from public.notifications where project_id = $1) as recipients`,
      [state.p4],
    );
    assert.deepEqual(rows[0], { likes: 1, likes_count: 1, notifications: 2, recipients: 2 });
  });
}

async function runAdminTests() {
  section('Administrator access and write boundaries');

  await test('admin can CRUD categories, projects, and images through RLS', async () => {
    const result = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        const category = await client.query(
          `insert into public.categories (name, slug, description)
           values ('Temp Category', 'temp-category', 'Temporary') returning id`,
        );
        const updatedCategory = await client.query(
          `update public.categories set description = 'Updated' where id = $1 returning description`,
          [category.rows[0].id],
        );
        const project = await insertProject(client, {
          title: 'Temporary Project',
          slug: 'temporary-project',
          shortDescription: 'Temporary project.',
          description: 'Temporary description.',
          categoryId: category.rows[0].id,
          status: 'draft',
        });
        const updatedProject = await client.query(
          `update public.projects set title = 'Temporary Project Updated' where id = $1 returning title`,
          [project.id],
        );
        const image = await client.query(
          `insert into public.project_images (project_id, image_url, storage_path)
           values ($1, 'https://example.com/temp.webp', $2) returning id`,
          [project.id, `projects/${project.id}/screenshots/temp.webp`],
        );
        const updatedImage = await client.query(
          `update public.project_images set alt_text = 'Temp alt' where id = $1 returning alt_text`,
          [image.rows[0].id],
        );
        const deletedImage = await client.query(`delete from public.project_images where id = $1`, [
          image.rows[0].id,
        ]);
        const deletedProject = await client.query(`delete from public.projects where id = $1`, [
          project.id,
        ]);
        const deletedCategory = await client.query(`delete from public.categories where id = $1`, [
          category.rows[0].id,
        ]);
        return {
          updatedCategory: updatedCategory.rows[0].description,
          updatedProject: updatedProject.rows[0].title,
          updatedImage: updatedImage.rows[0].alt_text,
          deletedImage: deletedImage.rowCount,
          deletedProject: deletedProject.rowCount,
          deletedCategory: deletedCategory.rowCount,
        };
      },
      { commit: true },
    );

    assert.deepEqual(result, {
      updatedCategory: 'Updated',
      updatedProject: 'Temporary Project Updated',
      updatedImage: 'Temp alt',
      deletedImage: 1,
      deletedProject: 1,
      deletedCategory: 1,
    });
  });

  await test('admin can read all profiles and roles but cannot write roles or profiles of others', async () => {
    const counts = await asRole('authenticated', IDS.admin1, async (client) => {
      const result = await client.query(
        `select (select count(*)::int from public.profiles) as profiles,
                (select count(*)::int from public.user_roles) as roles`,
      );
      return result.rows[0];
    });
    assert.deepEqual(counts, { profiles: 6, roles: 6 });

    await expectSqlError(
      () =>
        asRole('authenticated', IDS.admin1, async (client) => {
          await client.query(`update public.user_roles set role = 'admin' where user_id = $1`, [
            IDS.alice,
          ]);
        }),
      '42501',
      /permission denied/,
    );
    await expectSqlError(
      () =>
        asRole('authenticated', IDS.admin1, async (client) => {
          await client.query(`insert into public.user_roles (user_id, role) values ($1, 'user')`, [
            IDS.carol,
          ]);
        }),
      '42501',
      /permission denied/,
    );

    const otherProfile = await asRole('authenticated', IDS.admin1, async (client) => {
      const result = await client.query(
        `update public.profiles set bio = 'admin edit' where id = $1`,
        [IDS.alice],
      );
      return result.rowCount;
    });
    assert.equal(otherProfile, 0, 'admins have no API write access to other profiles');
  });

  await test('admin cannot directly write trigger-maintained columns or notifications', async () => {
    await expectSqlError(
      () =>
        asRole('authenticated', IDS.admin1, async (client) => {
          await client.query(`update public.projects set likes_count = 999 where id = $1`, [
            state.p1,
          ]);
        }),
      '42501',
      /permission denied/,
    );
    await expectSqlError(
      () =>
        asRole('authenticated', IDS.admin1, async (client) => {
          await client.query(`update public.projects set published_at = now() where id = $1`, [
            state.p1,
          ]);
        }),
      '42501',
      /permission denied/,
    );
    for (const sql of [
      `insert into public.notifications (recipient_id, message) values ($1, 'forged')`,
      `update public.notifications set is_read = false where recipient_id = $1`,
      `delete from public.notifications where recipient_id = $1`,
    ]) {
      await expectSqlError(
        () =>
          asRole('authenticated', IDS.admin1, async (client) => {
            await client.query(sql, [IDS.admin1]);
          }),
        '42501',
        /permission denied/,
      );
    }
  });

  await test('admin notification RLS limits each admin to their own inbox', async () => {
    const inbox = await asRole('authenticated', IDS.admin1, async (client) => {
      const result = await client.query(
        `select id, recipient_id, message, is_read from public.notifications order by created_at`,
      );
      return result.rows;
    });
    assert.equal(inbox.length, 3, 'two likes on P1 plus one like on P4');
    for (const row of inbox) {
      assert.equal(row.recipient_id, IDS.admin1);
    }
  });

  await test('admin likes are readable and like rows remain private to owners/admins', async () => {
    const aliceLikes = await asRole('authenticated', IDS.alice, async (client) => {
      const result = await client.query(
        `select user_id, project_id from public.likes order by project_id`,
      );
      return result.rows;
    });
    assert.ok(aliceLikes.length >= 1);
    for (const row of aliceLikes) {
      assert.equal(row.user_id, IDS.alice);
    }

    const adminLikes = await asRole('authenticated', IDS.admin1, async (client) => {
      const result = await client.query(`select count(*)::int as n from public.likes`);
      return result.rows[0].n;
    });
    assert.equal(adminLikes, 2, 'Alice on P1 and Bob on P4');
  });
}

async function runStoredProcedureEdgeTests() {
  section('RPC edge cases');

  await test('unlike cannot remove another user like', async () => {
    const result = await asRole(
      'authenticated',
      IDS.bob,
      async (client) => {
        const res = await client.query(`select public.unlike_project($1) as result`, [state.p1]);
        return res.rows[0].result;
      },
      { commit: true },
    );
    assert.deepEqual(result, { liked: false, removed: false, like_count: 1 });

    const { rows } = await pg.query(`select user_id from public.likes where project_id = $1`, [
      state.p1,
    ]);
    assert.deepEqual(
      rows.map((row) => row.user_id),
      [IDS.alice],
    );
  });

  await test('unlike on a non-existent project is a safe no-op', async () => {
    const result = await asRole(
      'authenticated',
      IDS.carol,
      async (client) => {
        const res = await client.query(`select public.unlike_project($1) as result`, [
          'ffffffff-ffff-4fff-8fff-ffffffffffff',
        ]);
        return res.rows[0].result;
      },
      { commit: true },
    );
    assert.deepEqual(result, { liked: false, removed: false, like_count: 0 });
  });
}

async function runLifecycleAndDeletionTests() {
  section('Lifecycle, deletion behavior, and category integrity');

  await test('published_at follows draft -> published -> archived -> draft transitions', async () => {
    const draft = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        return insertProject(client, {
          title: 'Lifecycle Project',
          slug: 'lifecycle-project',
          shortDescription: 'Lifecycle test.',
          description: 'Lifecycle test description.',
          status: 'draft',
        });
      },
      { commit: true },
    );
    assert.equal(draft.published_at, null);

    try {
      const firstPublishedAt = await asRole(
        'authenticated',
        IDS.admin1,
        async (client) => {
          const published = await client.query(
            `update public.projects set status = 'published' where id = $1
             returning published_at`,
            [draft.id],
          );
          return published.rows[0].published_at;
        },
        { commit: true },
      );
      assert.ok(firstPublishedAt instanceof Date);

      await new Promise((resolve) => setTimeout(resolve, 20));

      const editedPublishedAt = await asRole(
        'authenticated',
        IDS.admin1,
        async (client) => {
          const edited = await client.query(
            `update public.projects set title = 'Lifecycle Project Edited' where id = $1
             returning published_at`,
            [draft.id],
          );
          return edited.rows[0].published_at;
        },
        { commit: true },
      );
      assert.equal(editedPublishedAt.getTime(), firstPublishedAt.getTime());

      const archivedPublishedAt = await asRole(
        'authenticated',
        IDS.admin1,
        async (client) => {
          const archived = await client.query(
            `update public.projects set status = 'archived' where id = $1
             returning published_at`,
            [draft.id],
          );
          return archived.rows[0].published_at;
        },
        { commit: true },
      );
      assert.equal(archivedPublishedAt.getTime(), firstPublishedAt.getTime());

      const clearedPublishedAt = await asRole(
        'authenticated',
        IDS.admin1,
        async (client) => {
          const returnedToDraft = await client.query(
            `update public.projects set status = 'draft' where id = $1
             returning published_at`,
            [draft.id],
          );
          return returnedToDraft.rows[0].published_at;
        },
        { commit: true },
      );
      assert.equal(clearedPublishedAt, null);

      await new Promise((resolve) => setTimeout(resolve, 20));

      const secondPublishedAt = await asRole(
        'authenticated',
        IDS.admin1,
        async (client) => {
          const republished = await client.query(
            `update public.projects set status = 'published' where id = $1
             returning published_at`,
            [draft.id],
          );
          return republished.rows[0].published_at;
        },
        { commit: true },
      );
      assert.ok(secondPublishedAt instanceof Date);
      assert.ok(secondPublishedAt.getTime() > firstPublishedAt.getTime());
    } finally {
      await asRole(
        'authenticated',
        IDS.admin1,
        async (client) => {
          await client.query(`delete from public.projects where id = $1`, [draft.id]);
        },
        { commit: true },
      );
    }
  });

  await test('deleting a project cascades images/likes but keeps notification history', async () => {
    const setup = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        const project = await insertProject(client, {
          title: 'Delete Me',
          slug: 'delete-me',
          shortDescription: 'Project to delete.',
          description: 'Project deletion behavior test.',
          status: 'published',
        });
        await client.query(
          `insert into public.project_images (project_id, image_url, storage_path)
           values ($1, 'https://example.com/delete.webp', $2)`,
          [project.id, `projects/${project.id}/screenshots/delete.webp`],
        );
        return project;
      },
      { commit: true },
    );

    await asRole(
      'authenticated',
      IDS.alice,
      async (client) => {
        await client.query(`select public.like_project($1)`, [setup.id]);
      },
      { commit: true },
    );

    const result = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        const deleted = await client.query(`delete from public.projects where id = $1`, [setup.id]);
        return deleted.rowCount;
      },
      { commit: true },
    );
    assert.equal(result, 1);

    const { rows } = await pg.query(
      `select
         (select count(*)::int from public.projects where id = $1) as projects,
         (select count(*)::int from public.project_images where project_id = $1) as images,
         (select count(*)::int from public.likes where project_id = $1) as likes,
         (select count(*)::int from public.notifications
            where message = 'alice liked your project Delete Me.'
              and project_id is null and like_id is null and actor_id = $2) as notifications`,
      [setup.id, IDS.alice],
    );
    assert.deepEqual(rows[0], { projects: 0, images: 0, likes: 0, notifications: 2 });
  });

  await test('categories in use cannot be deleted until projects are reassigned', async () => {
    const setup = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        const category = await client.query(
          `insert into public.categories (name, slug) values ('Restricted Category', 'restricted-category') returning id`,
        );
        const project = await insertProject(client, {
          title: 'Category Bound Project',
          slug: 'category-bound-project',
          shortDescription: 'Category restriction test.',
          description: 'Category restriction description.',
          categoryId: category.rows[0].id,
          status: 'draft',
        });
        return { categoryId: category.rows[0].id, projectId: project.id };
      },
      { commit: true },
    );

    await expectSqlError(
      () =>
        asRole(
          'authenticated',
          IDS.admin1,
          async (client) => {
            await client.query(`delete from public.categories where id = $1`, [setup.categoryId]);
          },
          { commit: true },
        ),
      '23503',
    );

    const result = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        await client.query(`update public.projects set category_id = null where id = $1`, [
          setup.projectId,
        ]);
        const deletedCategory = await client.query(`delete from public.categories where id = $1`, [
          setup.categoryId,
        ]);
        const deletedProject = await client.query(`delete from public.projects where id = $1`, [
          setup.projectId,
        ]);
        return {
          category: deletedCategory.rowCount,
          project: deletedProject.rowCount,
        };
      },
      { commit: true },
    );
    assert.deepEqual(result, { category: 1, project: 1 });
  });

  await test('reassign_category_and_delete atomically moves projects and deletes the source category', async () => {
    const setup = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        const source = await client.query(
          `insert into public.categories (name, slug) values ('Old Category', 'old-category') returning id`,
        );
        const target = await client.query(
          `insert into public.categories (name, slug) values ('New Category', 'new-category') returning id`,
        );
        const p1 = await insertProject(client, {
          title: 'Moved Project One',
          slug: 'moved-project-one',
          shortDescription: 'Category reassignment test one.',
          description: 'Category reassignment test description one.',
          categoryId: source.rows[0].id,
          status: 'draft',
        });
        const p2 = await insertProject(client, {
          title: 'Moved Project Two',
          slug: 'moved-project-two',
          shortDescription: 'Category reassignment test two.',
          description: 'Category reassignment test description two.',
          categoryId: source.rows[0].id,
          status: 'published',
        });
        return {
          sourceId: source.rows[0].id,
          targetId: target.rows[0].id,
          projectIds: [p1.id, p2.id],
        };
      },
      { commit: true },
    );

    await expectSqlError(
      () =>
        asRole(
          'authenticated',
          IDS.alice,
          async (client) => {
            await client.query(`select public.reassign_category_and_delete($1, $2)`, [
              setup.sourceId,
              setup.targetId,
            ]);
          },
          { commit: true },
        ),
      '42501',
    );

    await expectSqlError(
      () =>
        asRole(
          'authenticated',
          IDS.admin1,
          async (client) => {
            await client.query(`select public.reassign_category_and_delete($1, $1)`, [
              setup.sourceId,
            ]);
          },
          { commit: true },
        ),
      '22023',
    );

    await expectSqlError(
      () =>
        asRole(
          'authenticated',
          IDS.admin1,
          async (client) => {
            await client.query(`select public.reassign_category_and_delete($1, $2)`, [
              setup.sourceId,
              '00000000-0000-4000-8000-000000000000',
            ]);
          },
          { commit: true },
        ),
      'P0002',
    );

    const result = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        const rpc = await client.query(
          `select public.reassign_category_and_delete($1, $2) as result`,
          [setup.sourceId, setup.targetId],
        );
        return rpc.rows[0].result;
      },
      { commit: true },
    );
    assert.equal(result.moved_projects, 2);
    assert.equal(result.deleted_category_id, setup.sourceId);
    assert.equal(result.reassigned_to_category_id, setup.targetId);

    const { rows } = await pg.query(
      `select
         (select count(*)::int from public.categories where id = $1) as source_exists,
         (select count(*)::int from public.projects where id = any($2::uuid[]) and category_id = $3) as moved`,
      [setup.sourceId, setup.projectIds, setup.targetId],
    );
    assert.deepEqual(rows[0], { source_exists: 0, moved: 2 });
  });

  await test('reassign_category_and_delete rejects a missing source category', async () => {
    await expectSqlError(
      () =>
        asRole(
          'authenticated',
          IDS.admin1,
          async (client) => {
            await client.query(`select public.reassign_category_and_delete($1, $2)`, [
              '00000000-0000-4000-8000-000000000000',
              '00000000-0000-4000-8000-000000000001',
            ]);
          },
          { commit: true },
        ),
      'P0002',
    );
  });

  await test('deleting an auth user cascades owned rows, decrements likes, and preserves actor notifications', async () => {
    const frankId = 'a0000015-0000-4000-8000-000000000015';
    await pg.query(
      `insert into auth.users (id, email, raw_user_meta_data)
       values ($1, 'frank@example.com', '{"username":"frank"}'::jsonb)`,
      [frankId],
    );

    const before = await pg.query(`select likes_count from public.projects where id = $1`, [
      state.p1,
    ]);
    assert.equal(before.rows[0].likes_count, 1);

    await asRole(
      'authenticated',
      frankId,
      async (client) => {
        const like = await client.query(`select public.like_project($1) as result`, [state.p1]);
        assert.equal(like.rows[0].result.like_count, 2);
      },
      { commit: true },
    );

    await pg.query(`delete from auth.users where id = $1`, [frankId]);

    const { rows } = await pg.query(
      `select
         (select count(*)::int from public.profiles where id = $1) as profiles,
         (select count(*)::int from public.user_roles where user_id = $1) as roles,
         (select count(*)::int from public.likes where user_id = $1) as likes,
         (select likes_count from public.projects where id = $2) as likes_count,
         (select count(*)::int from public.notifications
            where actor_id is null
              and message = 'frank liked your project Portfolio Redesign.') as preserved`,
      [frankId, state.p1],
    );
    assert.deepEqual(rows[0], {
      profiles: 0,
      roles: 0,
      likes: 0,
      likes_count: 1,
      preserved: 2,
    });
  });
}

async function runStorageTests() {
  section('Storage policies');

  await test('admin can upload, update, and delete objects only in project-images', async () => {
    const result = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        const uploaded = await client.query(
          `insert into storage.objects (bucket_id, name, owner)
           values ('project-images', 'projects/temp/cover-temp.webp', $1) returning id`,
          [IDS.admin1],
        );
        const objectId = uploaded.rows[0].id;
        const updated = await client.query(
          `update storage.objects set name = 'projects/temp/cover-renamed.webp' where id = $1`,
          [objectId],
        );
        const deleted = await client.query(`delete from storage.objects where id = $1`, [objectId]);
        return {
          updated: updated.rowCount,
          deleted: deleted.rowCount,
        };
      },
      { commit: true },
    );
    assert.deepEqual(result, { updated: 1, deleted: 1 });

    await expectSqlError(
      () =>
        asRole(
          'authenticated',
          IDS.admin1,
          async (client) => {
            await client.query(
              `insert into storage.objects (bucket_id, name) values ('other-bucket', 'forbidden.webp')`,
            );
          },
          { commit: true },
        ),
      '42501',
      /row-level security/,
    );

    const otherBucket = await asRole(
      'authenticated',
      IDS.admin1,
      async (client) => {
        const updated = await client.query(
          `update storage.objects set name = 'hijacked.txt' where id = $1`,
          [state.otherObjectId],
        );
        const deleted = await client.query(`delete from storage.objects where id = $1`, [
          state.otherObjectId,
        ]);
        return { updated: updated.rowCount, deleted: deleted.rowCount };
      },
      { commit: true },
    );
    assert.deepEqual(otherBucket, { updated: 0, deleted: 0 });
  });

  await test('non-admin users cannot write storage objects', async () => {
    await expectSqlError(
      () =>
        asRole('authenticated', IDS.alice, async (client) => {
          await client.query(
            `insert into storage.objects (bucket_id, name) values ('project-images', 'user.webp')`,
          );
        }),
      '42501',
      /row-level security/,
    );

    const updated = await asRole('authenticated', IDS.alice, async (client) => {
      const result = await client.query(
        `update storage.objects set name = 'hijacked.webp' where id = $1`,
        [state.storageObjectId],
      );
      return result.rowCount;
    });
    assert.equal(updated, 0);

    const deleted = await asRole('authenticated', IDS.alice, async (client) => {
      const result = await client.query(`delete from storage.objects where id = $1`, [
        state.storageObjectId,
      ]);
      return result.rowCount;
    });
    assert.equal(deleted, 0);
  });
}

try {
  console.log('ProjectHub Phase 2 database tests (embedded PostgreSQL 17)');
  await main();
  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exitCode = 1;
  }
} catch (error) {
  console.error('\nDatabase test harness failed:');
  console.error(error);
  process.exitCode = 1;
} finally {
  await database?.stop();
}
