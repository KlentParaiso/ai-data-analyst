import postgres from 'postgres';
import { handle, type QueryResult } from './handler.ts';
import { describeDemo } from './schema.ts';

const dbUrl = Deno.env.get('SUPABASE_DB_URL')!;
// The server's own login: used only for the quota and to read the demo login's password.
const admin = postgres(dbUrl, { prepare: false, max: 1 });

// Visitors' SQL runs only as analyst_readonly, whose random password the demo migration stored in private.demo_login.
let demoPromise: Promise<postgres.Sql> | null = null;
const demoDb = () =>
  (demoPromise ??= (async () => {
    const [{ password }] = await admin<{ password: string }[]>`select password from private.demo_login`;
    const username = new URL(dbUrl).username.replace(/^postgres/, 'analyst_readonly'); // keeps the pooler's ".<project>" suffix
    return postgres(dbUrl, { username, password, prepare: false, max: 2 });
  })().catch((e) => { demoPromise = null; throw e; }));

// set local: a visitor's set_config() cannot change these for the next visitor on the same connection.
const readOnly = async <T>(fn: (tx: postgres.TransactionSql) => Promise<T>) =>
  (await demoDb()).begin('read only', async (tx) => {
    await tx`set local statement_timeout = '5s'`;
    await tx`set local search_path = demo`;
    return fn(tx);
  }) as Promise<T>;

const INT8 = 20, NUMERIC = 1700, DATE = 1082;
const clean = (v: unknown, type: number) => {
  if (v === null || v === undefined) return null;
  if (type === INT8 || type === NUMERIC) return Number(v);
  if (v instanceof Date) return type === DATE ? v.toISOString().slice(0, 10) : v.toISOString();
  return v;
};

async function runSql(sql: string): Promise<QueryResult> {
  return readOnly(async (tx) => {
    const res = await tx.unsafe(sql).values();
    const columns: string[] = [];
    for (const c of res.columns) { // same names twice (a.id, b.id) become id, id_2
      let name = c.name;
      for (let k = 2; columns.includes(name); k++) name = `${c.name}_${k}`;
      columns.push(name);
    }
    const rows = res.map((vals: unknown[]) => Object.fromEntries(columns.map((c, i) => [c, clean(vals[i], res.columns[i].type)])));
    return { columns, rows, rowCount: rows.length };
  });
}

let schema: Promise<string> | null = null;
const describe = () =>
  (schema ??= describeDemo((q) => readOnly((tx) => tx.unsafe(q))).catch((e) => { schema = null; throw e; }));

const env = { ALLOWED_ORIGIN: Deno.env.get('ALLOWED_ORIGIN') ?? '', IP_SALT_SECRET: Deno.env.get('IP_SALT_SECRET') ?? '' };

Deno.serve((req) =>
  handle(req, {
    env,
    today: () => new Date().toISOString().slice(0, 10),
    runSql,
    describe,
    takeQuota: async (key, kind, visitorLimit, globalLimit) => {
      const [row] = await admin<{ status: 'ok' | 'visitor' | 'global'; remaining: number }[]>`select * from public.take_quota(${key}, ${kind}, ${visitorLimit}, ${globalLimit})`;
      return row;
    },
  }));
