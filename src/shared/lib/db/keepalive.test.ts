import { PgDialect } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('./client', () => ({
  getDb: vi.fn(),
}));

import { sqlUuidList } from './keepalive';

describe('sqlUuidList', () => {
  it('compiles multi-UUID lists as scalar ::uuid parameters without PostgreSQL array literals', () => {
    const dialect = new PgDialect();
    const compiled = dialect.sqlToQuery(
      sql`where id in (${sqlUuidList(['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'])})`,
    );

    expect(compiled.sql).toBe('where id in ($1::uuid, $2::uuid)');
    expect(compiled.params).toEqual([
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
    ]);
  });
});
