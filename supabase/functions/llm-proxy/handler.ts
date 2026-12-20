import { corsHeaders } from '../_shared/cors.ts';
import { visitorKey } from '../_shared/visitorKey.ts';

export type ProxyEnv = {
  GEMINI_API_KEY: string; GEMINI_MODEL: string; ALLOWED_ORIGIN: string; IP_SALT_SECRET: string;
  VISITOR_DAILY_LIMIT: string; GLOBAL_DAILY_LIMIT: string; MAX_TOKENS: string;
};
export type Quota = { status: 'ok' | 'visitor' | 'global'; remaining: number };
export type ProxyDeps = {
  env: ProxyEnv;
  takeQuota(key: string, kind: 'llm' | 'demo_sql', visitorLimit: number, globalLimit: number): Promise<Quota>;
  fetchUpstream: typeof fetch;
  today(): string;
};

const UPSTREAM = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
const MAX_BODY = 200 * 1024;

export async function handle(req: Request, deps: ProxyDeps): Promise<Response> {
  try {
    return await answer(req, deps);
  } catch {
    // Database or Google unreachable: still answer with CORS headers so the browser can show why.
    const headers = { ...corsHeaders(deps.env.ALLOWED_ORIGIN), 'content-type': 'application/json' };
    return new Response(JSON.stringify({ error: 'service unavailable' }), { status: 502, headers });
  }
}

async function answer(req: Request, deps: ProxyDeps): Promise<Response> {
  const { env } = deps;
  const cors = corsHeaders(env.ALLOWED_ORIGIN);
  const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json', ...extra } });

  if (req.headers.get('origin') !== env.ALLOWED_ORIGIN) return json(403, { error: 'origin not allowed' });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  if (Object.values(env).some((v) => !v)) return json(500, { error: 'proxy is not set up' });
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) return json(413, { error: 'body too large' });

  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_BODY) return json(413, { error: 'body too large' });
  let body: { messages?: unknown; tools?: unknown };
  try { body = JSON.parse(text); } catch { return json(400, { error: 'invalid JSON' }); }
  if (!body || !Array.isArray(body.messages)) return json(400, { error: 'messages must be an array' });

  // The client can write X-Forwarded-For itself; Cloudflare, in front of Supabase, sets cf-connecting-ip.
  // Checked live 2026-12-20: a forged cf-connecting-ip is blocked by Cloudflare (error 1000), forged x-real-ip / XFF are ignored.
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip') ?? (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  const key = await visitorKey(ip, env.IP_SALT_SECRET, deps.today());
  const quota = await deps.takeQuota(key, 'llm', Number(env.VISITOR_DAILY_LIMIT), Number(env.GLOBAL_DAILY_LIMIT));
  if (quota.status !== 'ok') return json(429, { reason: quota.status });

  // Only messages and tools come from the client; model, URL and token cap are fixed here.
  const upstreamBody: Record<string, unknown> = { model: env.GEMINI_MODEL, messages: body.messages, max_tokens: Number(env.MAX_TOKENS) };
  if (Array.isArray(body.tools) && body.tools.length) upstreamBody.tools = body.tools;
  const res = await deps.fetchUpstream(UPSTREAM, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.GEMINI_API_KEY}` },
    body: JSON.stringify(upstreamBody),
  });
  if (res.status === 429) {
    // Google puts its wait in the body as "retryDelay": "23.4s", rarely in a header.
    const delay = /"retryDelay"\s*:\s*"([\d.]+)s"/.exec(await res.text().catch(() => ''))?.[1];
    const retry = res.headers.get('retry-after') ?? (delay ? String(Math.ceil(Number(delay))) : null);
    return json(429, { reason: 'upstream' }, retry ? { 'retry-after': retry } : {});
  }
  return new Response(await res.text(), {
    status: res.status,
    headers: { ...cors, 'content-type': 'application/json', 'x-free-calls-left': String(quota.remaining) },
  });
}
