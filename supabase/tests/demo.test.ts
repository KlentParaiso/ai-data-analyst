// @vitest-environment node
import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { describeDemo } from '../functions/demo-sql/schema.ts';

// Runs both real migrations in an in-memory Postgres.
async function freshDb() {
  const pg = new PGlite();
  await pg.exec('create role anon; create role authenticated;');
  await pg.exec(readFileSync('supabase/migrations/20261220000001_usage.sql', 'utf8'));
  await pg.exec(readFileSync('supabase/migrations/20261220000002_demo.sql', 'utf8'));
  return pg;
}
const asAnalyst = async (pg: PGlite, sql: string) => {
  await pg.exec('set role analyst_readonly');
  try {
    return await pg.query<Record<string, unknown>>(sql);
  } finally {
    await pg.exec('reset role');
  }
};

test('demo data: 2000 customers, 50 products, 30000 orders, none before the customer signed up', async () => {
  const pg = await freshDb();
  const { rows } = await pg.query(`select
    (select count(*) from demo.customers)::int c, (select count(*) from demo.products)::int p,
    (select count(*) from demo.orders)::int o,
    (select count(*) from demo.orders o join demo.customers c on c.id = o.customer_id where o.order_date < c.signup_date)::int early`);
  expect(rows[0]).toEqual({ c: 2000, p: 50, o: 30000, early: 0 });
});

test('the analyst role reads the demo tables, by short name too', async () => {
  const pg = await freshDb();
  await pg.exec('set search_path = demo');
  expect((await asAnalyst(pg, 'select count(*)::int n from orders')).rows[0]).toEqual({ n: 30000 });
});

test('the analyst role cannot change data or read anything else', async () => {
  const pg = await freshDb();
  for (const sql of [
    'delete from demo.orders',
    "insert into demo.products values (999, 'x', 'x', 1)",
    'select * from public.usage_counters',
    'select * from private.demo_login',
    "select * from public.take_quota('k', 'llm', 9, 9)",
    'create table demo.t (a int)',
  ]) await expect(asAnalyst(pg, sql), sql).rejects.toThrow(/permission denied/);
});

test('the analyst login gets a random password that only the server can read', async () => {
  const [a, b] = [await freshDb(), await freshDb()];
  const pw = async (pg: PGlite) => (await pg.query<{ password: string }>('select password from private.demo_login')).rows[0].password;
  expect((await pw(a)).length).toBeGreaterThanOrEqual(48);
  expect(await pw(a)).not.toBe(await pw(b));
});

test('the schema description the AI reads, built as the analyst role', async () => {
  const pg = await freshDb();
  const text = await describeDemo(async (sql) => (await asAnalyst(pg, sql)).rows);
  expect(text).toContain('Postgres database, schema demo (read-only): 3 tables.');
  expect(text).toContain('- demo.orders (30000 rows): id integer, customer_id integer, product_id integer, order_date date, quantity integer');
  expect(text).toContain('- demo.products (50 rows): id integer, name text, category text, price numeric');
  expect(text).toMatch(/demo\.orders: FOREIGN KEY \(customer_id\) REFERENCES (demo\.)?customers\(id\)/);
  expect(text).toMatch(/e\.g\. \{"id":1,"name":"Headphones","category":"Electronics","price":[\d.]+\}/);
});
