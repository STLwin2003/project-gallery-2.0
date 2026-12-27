#!/usr/bin/env node
/**
 * Generates src/types/database.ts from the migrations applied to a throwaway
 * local PostgreSQL 17 database using the Supabase CLI type generator.
 *
 * Requires `npx supabase` (downloads/caches the CLI if needed, which may need
 * network access). Does not touch the hosted Supabase project.
 */
import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

import prettier from 'prettier';

import { ROOT_DIR, startLocalDatabase } from './lib/local-database.mjs';

const execFileAsync = promisify(execFile);
const outputPath = path.join(ROOT_DIR, 'src', 'types', 'database.ts');

async function main() {
  const database = await startLocalDatabase({
    withSupabaseStubs: true,
    applyAllMigrations: true,
  });

  try {
    const dbUrl = `postgresql://postgres:postgres@localhost:${database.port}/postgres`;
    const { stdout } = await execFileAsync(
      'npx',
      ['supabase', 'gen', 'types', 'typescript', '--schema', 'public', `--remote=${dbUrl}`],
      {
        cwd: ROOT_DIR,
        encoding: 'utf8',
        maxBuffer: 20 * 1024 * 1024,
        env: { ...process.env, SUPABASE_YES: 'true' },
      },
    );

    const types = stdout.trimStart();
    if (!types.includes('export type Database')) {
      throw new Error('Supabase type generator did not return the expected TypeScript output.');
    }

    const banner = `// Generated from the Phase 2 migrations by scripts/generate-database-types.mjs.\n// Do not edit by hand; regenerate with \`npm run types:generate\`.\n\n`;
    const formatted = await prettier.format(`${banner}${types.trimEnd()}\n`, {
      filepath: outputPath,
    });
    await writeFile(outputPath, formatted, 'utf8');
    console.log(`Wrote ${path.relative(ROOT_DIR, outputPath)}`);
  } finally {
    await database.stop();
  }
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
