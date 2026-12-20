import { assertEquals } from 'jsr:@std/assert@1';
import { handle, type DemoDeps, type QueryResult } from './handler.ts';

const ORIGIN = 'https://klentparaiso.github.io';
const env = { ALLOWED_ORIGIN: ORIGIN, IP_SALT_SECRET: 's' };
const result = (n: number): QueryResult => ({ columns: ['n'], rows: Array.from({ length: n }, (_, i) => ({ n: i })), rowCount: n });

function setup(over: Partial<DemoDeps> = {}) {
  const calls = { sql: [] as string[], quota: [] as unknown[][] };
  const deps: DemoDeps = {
    env,
    today: () => '2026-12-20',
    takeQuota: async (...a) => { calls.quota.push(a); return { status: 'ok', remaining: 5 }; },
    runSql: async (sql) => { calls.sql.push(sql); return result(2); },
    describe: async () => 'SCHEMA',
    ...over,
  };
  return { deps, calls };
}
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://x.supabase.co/functions/v1/demo-sql', {
    method: 'POST',
    headers: { origin: ORIGIN, 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

Deno.test('rejects other sites and answers preflight', async () => {
  const { deps, calls } = setup();
  assertEquals((await handle(post({ sql: 'select 1' }, { origin: 'https://evil.example' }), deps)).status, 403);
  assertEquals(calls.quota.length, 0);
  const pre = await handle(new Request('https://x/demo-sql', { method: 'OPTIONS', headers: { origin: ORIGIN } }), deps);
  assertEquals(pre.status, 204);
  assertEquals(pre.headers.get('access-control-allow-origin'), ORIGIN);
});

Deno.test('wraps one query with a row limit, dropping one trailing semicolon', async () => {
  const { deps, calls } = setup();
  const res = await handle(post({ sql: '  SELECT 1;  ' }), deps);
  assertEquals(res.status, 200);
  assertEquals(calls.sql, ['select * from (\nSELECT 1\n) as q limit 501']);
  assertEquals(await res.json(), { ...result(2), truncated: false });
});

Deno.test('a trailing comment cannot swallow the wrapper', async () => {
  const { deps, calls } = setup();
  await handle(post({ sql: 'select 1 -- note' }), deps);
  assertEquals(calls.sql, ['select * from (\nselect 1 -- note\n) as q limit 501']);
});

Deno.test('more than one statement is refused before it reaches the database', async () => {
  const { deps, calls } = setup();
  const res = await handle(post({ sql: 'select 1; drop table demo.orders' }), deps);
  assertEquals(res.status, 400);
  assertEquals((await res.json()).error, 'Send one SQL statement at a time, with no ";" inside it.');
  assertEquals(calls.sql.length + calls.quota.length, 0);
});

Deno.test('results over 500 rows are cut and marked', async () => {
  const { deps } = setup({ runSql: async () => result(501) });
  const body = await (await handle(post({ sql: 'select * from orders' }), deps)).json();
  assertEquals([body.rows.length, body.rowCount, body.truncated], [500, 500, true]);
});

Deno.test('a database error comes back as 400 with its message', async () => {
  const err = Object.assign(new Error('cannot execute DELETE in a read-only transaction'), { name: 'PostgresError' });
  const { deps } = setup({ runSql: async () => { throw err; } });
  const res = await handle(post({ sql: 'delete from orders' }), deps);
  assertEquals(res.status, 400);
  assertEquals((await res.json()).error, 'cannot execute DELETE in a read-only transaction');
});

Deno.test('database unreachable: a 502 the browser can read', async () => {
  const { deps } = setup({ runSql: async () => { throw new TypeError('connect failed'); } });
  const res = await handle(post({ sql: 'select 1' }), deps);
  assertEquals(res.status, 502);
  assertEquals(res.headers.get('access-control-allow-origin'), ORIGIN);
});

Deno.test('over the daily limit: 429 with the reason, query not run', async () => {
  const { deps, calls } = setup({ takeQuota: async () => ({ status: 'visitor', remaining: 0 }) });
  const res = await handle(post({ sql: 'select 1' }), deps);
  assertEquals(res.status, 429);
  assertEquals(await res.json(), { reason: 'visitor' });
  assertEquals(calls.sql.length, 0);
});

Deno.test('quota uses the demo_sql counter with 100 per visitor and 2000 overall', async () => {
  const { deps, calls } = setup();
  await handle(post({ sql: 'select 1' }, { 'cf-connecting-ip': '203.0.113.9' }), deps);
  assertEquals(calls.quota[0].slice(1), ['demo_sql', 100, 2000]);
});

Deno.test('describe returns the schema text', async () => {
  const { deps } = setup();
  const res = await handle(post({ describe: true }), deps);
  assertEquals(await res.json(), { schema: 'SCHEMA' });
});

Deno.test('bad requests', async () => {
  const { deps } = setup();
  for (const body of ['not json', {}, { sql: '' }, { sql: 'x'.repeat(10_001) }])
    assertEquals((await handle(post(body), deps)).status, 400);
  assertEquals((await handle(new Request('https://x/demo-sql', { method: 'GET', headers: { origin: ORIGIN } }), deps)).status, 405);
});

Deno.test('a missing setting stops the function', async () => {
  const { deps, calls } = setup();
  deps.env = { ...env, IP_SALT_SECRET: '' };
  assertEquals((await handle(post({ sql: 'select 1' }), deps)).status, 500);
  assertEquals(calls.quota.length, 0);
});
