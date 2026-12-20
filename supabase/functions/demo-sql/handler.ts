import { corsHeaders } from '../_shared/cors.ts';
import { clientIp, visitorKey } from '../_shared/visitorKey.ts';

export type QueryResult = { columns: string[]; rows: Record<string, unknown>[]; rowCount: number; truncated?: boolean };
type Quota = { status: 'ok' | 'visitor' | 'global'; remaining: number };
export type DemoDeps = {
  env: { ALLOWED_ORIGIN: string; IP_SALT_SECRET: string };
  takeQuota(key: string, kind: 'llm' | 'demo_sql', visitorLimit: number, globalLimit: number): Promise<Quota>;
  /** Runs one SELECT as the read-only demo login. */
  runSql(sql: string): Promise<QueryResult>;
  describe(): Promise<string>;
  today(): string;
};

const MAX_ROWS = 500;
const VISITOR_LIMIT = 100;
const GLOBAL_LIMIT = 2000;
const MAX_SQL = 10_000;

export async function handle(req: Request, deps: DemoDeps): Promise<Response> {
  try {
    return await answer(req, deps);
  } catch {
    // Database unreachable: still answer with CORS headers so the browser can show why.
    const headers = { ...corsHeaders(deps.env.ALLOWED_ORIGIN), 'content-type': 'application/json' };
    return new Response(JSON.stringify({ error: 'service unavailable' }), { status: 502, headers });
  }
}

async function answer(req: Request, deps: DemoDeps): Promise<Response> {
  const { env } = deps;
  const cors = corsHeaders(env.ALLOWED_ORIGIN);
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

  if (req.headers.get('origin') !== env.ALLOWED_ORIGIN) return json(403, { error: 'origin not allowed' });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  if (Object.values(env).some((v) => !v)) return json(500, { error: 'demo database is not set up' });

  const text = await req.text();
  if (text.length > MAX_SQL + 1000) return json(400, { error: 'request too large' });
  let body: { sql?: unknown; describe?: unknown };
  try { body = JSON.parse(text); } catch { return json(400, { error: 'invalid JSON' }); }
  const describe = body?.describe === true;
  const sql = typeof body?.sql === 'string' ? body.sql.trim().replace(/;\s*$/, '') : '';
  if (!describe) {
    if (!sql || sql.length > MAX_SQL) return json(400, { error: `sql must be 1 to ${MAX_SQL} characters` });
    // Stricter than needed (a ";" inside a string is refused too), but nothing can slip past it.
    if (sql.includes(';')) return json(400, { error: 'Send one SQL statement at a time, with no ";" inside it.' });
  }

  const key = await visitorKey(clientIp(req), env.IP_SALT_SECRET, deps.today());
  const quota = await deps.takeQuota(key, 'demo_sql', VISITOR_LIMIT, GLOBAL_LIMIT);
  if (quota.status !== 'ok') return json(429, { reason: quota.status });
  if (describe) return json(200, { schema: await deps.describe() });

  let r: QueryResult;
  try {
    // New lines keep a trailing "-- comment" from hiding the closing bracket.
    r = await deps.runSql(`select * from (\n${sql}\n) as q limit ${MAX_ROWS + 1}`);
  } catch (e) {
    if ((e as Error).name !== 'PostgresError') throw e;
    return json(400, { error: (e as Error).message });
  }
  const truncated = r.rows.length > MAX_ROWS;
  const rows = r.rows.slice(0, MAX_ROWS);
  return json(200, { columns: r.columns, rows, rowCount: rows.length, truncated });
}
