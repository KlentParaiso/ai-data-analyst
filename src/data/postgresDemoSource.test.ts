import { test, expect, vi } from 'vitest';
import { createPostgresDemoSource } from './postgresDemoSource';
import { LimitError } from '../llm/types';
import { CONFIG } from '../config';

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status });

test('the demo database lives next to the AI proxy', () => {
  expect(CONFIG.demoSqlUrl).toBe(CONFIG.proxyUrl.replace(/llm-proxy$/, 'demo-sql'));
});

test('query posts the SQL and returns the result', async () => {
  const fetchFn = vi.fn(async () => reply(200, { columns: ['n'], rows: [{ n: 1 }], rowCount: 1, truncated: false }));
  const src = createPostgresDemoSource(fetchFn);
  expect(await src.query('select 1')).toEqual({ columns: ['n'], rows: [{ n: 1 }], rowCount: 1, truncated: false });
  const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe(CONFIG.demoSqlUrl);
  expect(JSON.parse(init.body as string)).toEqual({ sql: 'select 1' });
});

test('a SQL error becomes an Error with the Postgres message, for the AI to fix', async () => {
  const src = createPostgresDemoSource(async () => reply(400, { error: 'column "x" does not exist' }));
  await expect(src.query('select x')).rejects.toThrow('column "x" does not exist');
});

test('over the daily limit becomes a LimitError', async () => {
  const src = createPostgresDemoSource(async () => reply(429, { reason: 'visitor' }));
  const err = await src.query('select 1').catch((e) => e);
  expect(err).toBeInstanceOf(LimitError);
  expect(err.reason).toBe('visitor');
});

test('no connection: a plain message', async () => {
  const src = createPostgresDemoSource(async () => { throw new TypeError('Failed to fetch'); });
  await expect(src.query('select 1')).rejects.toThrow('Could not reach the demo database. Check your internet connection and try again.');
});

test('describe asks for the schema; Python gets no df; preview shows orders', async () => {
  const fetchFn = vi.fn(async () => reply(200, { schema: 'SCHEMA' }));
  const src = createPostgresDemoSource(fetchFn);
  expect(await src.describe()).toBe('SCHEMA');
  expect(JSON.parse((fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)).toEqual({ describe: true });
  expect(await src.fullTableCsv()).toBeNull();
  expect(src.dialect).toBe('postgres');
  expect(src.previewSql).toBe('select * from demo.orders order by id limit 5');
  expect(src.label).toBe('Demo database · Postgres · 3 tables');
});
