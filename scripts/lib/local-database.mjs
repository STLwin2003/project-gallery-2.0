/**
 * Local PostgreSQL 17 helper for database tests and type generation.
 *
 * Uses embedded-postgres so contributors do not need Docker. The stub SQL
 * installs the minimal Supabase auth/storage schemas and roles required to
 * apply the real migrations in supabase/migrations.
 */
import EmbeddedPostgres from 'embedded-postgres';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(currentDir, '..', '..');
export const MIGRATIONS_DIR = path.join(ROOT_DIR, 'supabase', 'migrations');

export const SUPABASE_STUB_SQL = `
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

grant anon, authenticated, service_role to postgres;
grant usage on schema public to anon, authenticated, service_role;

-- Mimic Supabase default privileges so the migrations must explicitly revoke
-- and re-grant least-privilege access.
alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on functions to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(
    coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    ),
    ''
  )::uuid;
$$;

grant execute on function auth.uid() to anon, authenticated, service_role;

create schema storage;
grant usage on schema storage to anon, authenticated, service_role;

create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null references storage.buckets (id),
  name text,
  owner uuid,
  created_at timestamptz not null default now()
);

alter table storage.objects enable row level security;
grant select on storage.buckets to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects
  to anon, authenticated, service_role;

create publication supabase_realtime;

insert into storage.buckets (id, name, public)
values ('other-bucket', 'other-bucket', false);
`;

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address !== 'object') {
        reject(new Error('Unable to allocate a local port.'));
        return;
      }
      const { port } = address;
      server.close(() => resolve(port));
    });
  });
}

export async function applyMigrations(client, migrationsDir = MIGRATIONS_DIR) {
  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith('.sql')).sort();
  if (files.length === 0) {
    throw new Error(`No SQL migrations found in ${migrationsDir}`);
  }

  for (const file of files) {
    const sql = await readFile(path.join(migrationsDir, file), 'utf8');
    await client.query('begin');
    try {
      await client.query(sql);
      await client.query('commit');
    } catch (error) {
      await client.query('rollback');
      throw new Error(`Migration ${file} failed: ${error.message}`, { cause: error });
    }
  }

  return files;
}

/**
 * Starts a throwaway PostgreSQL cluster, optionally applies the Supabase stub
 * and all migrations, and returns handles plus an idempotent stop() cleanup.
 */
export async function startLocalDatabase({
  withSupabaseStubs = false,
  applyAllMigrations = false,
  migrationsDir = MIGRATIONS_DIR,
} = {}) {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'projecthub-db-'));
  const port = await getFreePort();
  let pgServer = null;
  let client = null;
  let stopped = false;

  async function stop() {
    if (stopped) return;
    stopped = true;
    try {
      await client?.end();
    } catch {
      // Ignore shutdown errors.
    }
    try {
      await pgServer?.stop();
    } catch {
      // Ignore shutdown errors.
    }
    await rm(dataDir, { recursive: true, force: true }).catch(() => {});
  }

  try {
    pgServer = new EmbeddedPostgres({
      databaseDir: dataDir,
      port,
      user: 'postgres',
      password: 'postgres',
      persistent: false,
      autoRehydrateSymlinks: true,
      onLog: () => {},
      onError: () => {},
    });

    await pgServer.initialise();
    await pgServer.start();

    client = pgServer.getPgClient();
    await client.connect();

    if (withSupabaseStubs) {
      await client.query(SUPABASE_STUB_SQL);
    }
    if (applyAllMigrations) {
      await applyMigrations(client, migrationsDir);
    }

    return {
      pgServer,
      client,
      dataDir,
      port,
      stop,
    };
  } catch (error) {
    await stop();
    throw error;
  }
}
