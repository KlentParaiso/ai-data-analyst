import postgres from 'postgres';
import { handle, type ProxyEnv, type Quota } from './handler.ts';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 1 });
const env = Object.fromEntries(
  ['GEMINI_API_KEY', 'GEMINI_MODEL', 'ALLOWED_ORIGIN', 'IP_SALT_SECRET', 'VISITOR_DAILY_LIMIT', 'GLOBAL_DAILY_LIMIT', 'MAX_TOKENS']
    .map((k) => [k, Deno.env.get(k) ?? '']),
) as ProxyEnv;

Deno.serve((req) =>
  handle(req, {
    env,
    today: () => new Date().toISOString().slice(0, 10),
    fetchUpstream: fetch,
    takeQuota: async (key, kind, visitorLimit, globalLimit) => {
      const [row] = await sql<Quota[]>`select * from public.take_quota(${key}, ${kind}, ${visitorLimit}, ${globalLimit})`;
      return row;
    },
  }));
