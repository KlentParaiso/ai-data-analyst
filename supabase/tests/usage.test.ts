// @vitest-environment node
import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

// Runs the real migration in an in-memory Postgres.
async function freshDb() {
  const pg = new PGlite();
  await pg.exec('create role anon; create role authenticated;');
  await pg.exec(readFileSync('supabase/migrations/20261220000001_usage.sql', 'utf8'));
  return pg;
}
const take = async (pg: PGlite, visitor: string) =>
  (await pg.query("select * from public.take_quota($1, 'llm', 2, 5)", [visitor])).rows[0];

test('each visitor gets their own daily limit', async () => {
  const pg = await freshDb();
  expect(await take(pg, 'a')).toEqual({ status: 'ok', remaining: 1 });
  expect(await take(pg, 'a')).toEqual({ status: 'ok', remaining: 0 });
  expect(await take(pg, 'a')).toEqual({ status: 'visitor', remaining: 0 });
});

test('a visitor who keeps trying after their limit does not use up everyone else’s', async () => {
  const pg = await freshDb();
  for (let i = 0; i < 20; i++) await take(pg, 'spammer');
  expect(await take(pg, 'someone-else')).toEqual({ status: 'ok', remaining: 1 });
});

test('the shared daily limit counts only allowed calls', async () => {
  const pg = await freshDb();
  for (const v of ['a', 'a', 'b', 'b', 'c']) expect((await take(pg, v)).status).toBe('ok');
  expect(await take(pg, 'c')).toEqual({ status: 'global', remaining: 0 });
});
