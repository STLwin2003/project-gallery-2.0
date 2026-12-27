import type { SupabaseClient } from '@supabase/supabase-js';
import { vi } from 'vitest';

import type { Database } from '@/types/database';

export interface FakeQueryOperation {
  method: string;
  args: unknown[];
}

export interface FakeQueryResult {
  data?: unknown;
  error?: unknown;
  count?: number | null;
}

export type FakeQueryResolver = (
  table: string,
  operations: FakeQueryOperation[],
) => FakeQueryResult | Promise<FakeQueryResult>;

/**
 * Minimal chainable PostgREST query fake for service unit tests. Every builder
 * call is recorded and the resolver runs once the chain is awaited or finalized
 * with `single()`, `maybeSingle()`, or `overrideTypes()`.
 */
export function createFakeQueryClient(resolver: FakeQueryResolver) {
  function finalize(table: string, operations: FakeQueryOperation[]) {
    return Promise.resolve().then(() => resolver(table, operations));
  }

  function terminal(table: string, operations: FakeQueryOperation[]) {
    const promise = finalize(table, operations) as Promise<FakeQueryResult> & {
      overrideTypes?: () => Promise<FakeQueryResult>;
    };
    promise.overrideTypes = () => promise;
    return promise;
  }

  function build(table: string, operations: FakeQueryOperation[]): Record<string, unknown> {
    const builder: Record<string, unknown> = {
      then(
        onFulfilled?: ((value: FakeQueryResult) => unknown) | null,
        onRejected?: ((reason: unknown) => unknown) | null,
      ) {
        return finalize(table, operations).then(onFulfilled, onRejected);
      },
      overrideTypes() {
        return finalize(table, operations);
      },
      single() {
        return terminal(table, [...operations, { method: 'single', args: [] }]);
      },
      maybeSingle() {
        return terminal(table, [...operations, { method: 'maybeSingle', args: [] }]);
      },
    };

    for (const method of [
      'select',
      'insert',
      'update',
      'delete',
      'eq',
      'ilike',
      'order',
      'range',
      'limit',
    ]) {
      builder[method] = (...args: unknown[]) => build(table, [...operations, { method, args }]);
    }

    return builder;
  }

  const from = vi.fn((table: string) => build(table, []));
  const client = { from } as unknown as SupabaseClient<Database>;

  return { client, from };
}
