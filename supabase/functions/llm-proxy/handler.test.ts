import { assert, assertEquals, assertFalse, assertMatch } from 'jsr:@std/assert@1';
import { handle, type ProxyDeps } from './handler.ts';
import { visitorKey } from '../_shared/visitorKey.ts';

const ORIGIN = 'https://klentparaiso.github.io';
const env = {
  GEMINI_API_KEY: 'gk', GEMINI_MODEL: 'free-lite', ALLOWED_ORIGIN: ORIGIN, IP_SALT_SECRET: 's',
  VISITOR_DAILY_LIMIT: '30', GLOBAL_DAILY_LIMIT: '400', MAX_TOKENS: '2048',
};
const okUpstream = () => new Response(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'hi' } }] }), { status: 200 });

function setup(over: Partial<ProxyDeps> = {}) {
  const calls = { quota: [] as unknown[][], upstream: [] as [string, RequestInit][] };
  const deps: ProxyDeps = {
    env,
    today: () => '2026-12-20',
    takeQuota: async (...a) => { calls.quota.push(a); return { status: 'ok', remaining: 12 }; },
    fetchUpstream: async (url, init) => { calls.upstream.push([String(url), init!]); return okUpstream(); },
    ...over,
  };
  return { deps, calls };
}
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://x.supabase.co/functions/v1/llm-proxy', {
    method: 'POST',
    headers: { origin: ORIGIN, 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.9, 10.0.0.1', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const good = { messages: [{ role: 'user', content: 'q' }], tools: [] };

Deno.test('rejects other origins', async () => {
  const { deps, calls } = setup();
  const res = await handle(post(good, { origin: 'https://evil.example' }), deps);
  assertEquals(res.status, 403);
  assertEquals(calls.quota.length, 0);
});

Deno.test('answers preflight', async () => {
  const { deps } = setup();
  const res = await handle(new Request('https://x/llm-proxy', { method: 'OPTIONS', headers: { origin: ORIGIN } }), deps);
  assertEquals(res.status, 204);
  assertEquals(res.headers.get('access-control-allow-origin'), ORIGIN);
  assert(res.headers.get('access-control-expose-headers')!.includes('x-free-calls-left'));
});

Deno.test('rejects non-POST', async () => {
  const { deps } = setup();
  const res = await handle(new Request('https://x/llm-proxy', { method: 'GET', headers: { origin: ORIGIN } }), deps);
  assertEquals(res.status, 405);
});

Deno.test('rejects big bodies', async () => {
  const { deps, calls } = setup();
  const res = await handle(post('x'.repeat(200 * 1024 + 1)), deps);
  assertEquals(res.status, 413);
  assertEquals(calls.quota.length, 0);
});

Deno.test('rejects bad JSON and missing messages', async () => {
  const { deps } = setup();
  assertEquals((await handle(post('{nope'), deps)).status, 400);
  assertEquals((await handle(post({ tools: [] }), deps)).status, 400);
});

Deno.test('forces model, url and max_tokens', async () => {
  const { deps, calls } = setup();
  const res = await handle(post({ ...good, model: 'gemini-pro-paid', max_tokens: 99999, stream: true }), deps);
  assertEquals(res.status, 200);
  assertEquals(calls.upstream.length, 1);
  const [url, init] = calls.upstream[0];
  assertEquals(url, 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  const body = JSON.parse(init.body as string);
  assertEquals(body.model, 'free-lite');
  assertEquals(body.max_tokens, 2048);
  assertFalse('stream' in body);
  assertEquals(new Headers(init.headers).get('authorization'), 'Bearer gk');
});

Deno.test('limits', async () => {
  for (const status of ['visitor', 'global'] as const) {
    const { deps, calls } = setup({ takeQuota: async () => ({ status, remaining: 0 }) });
    const res = await handle(post(good), deps);
    assertEquals(res.status, 429);
    assertEquals(await res.json(), { reason: status });
    assertEquals(calls.upstream.length, 0);
    assertEquals(res.headers.get('access-control-allow-origin'), ORIGIN);
  }
});

Deno.test('passes remaining', async () => {
  const { deps } = setup();
  const res = await handle(post(good), deps);
  assertEquals(res.headers.get('x-free-calls-left'), '12');
  assertEquals((await res.json()).choices[0].message.content, 'hi');
});

Deno.test('upstream 429', async () => {
  const { deps } = setup({ fetchUpstream: async () => new Response('quota', { status: 429, headers: { 'retry-after': '7' } }) });
  const res = await handle(post(good), deps);
  assertEquals(res.status, 429);
  assertEquals(await res.json(), { reason: 'upstream' });
  assertEquals(res.headers.get('retry-after'), '7');
});

Deno.test('upstream 429: passes on the wait Google puts in the reply body', async () => {
  const body = JSON.stringify([{ error: { code: 429, details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '23.4s' }] } }]);
  const { deps } = setup({ fetchUpstream: async () => new Response(body, { status: 429 }) });
  const res = await handle(post(good), deps);
  assertEquals(res.status, 429);
  assertEquals(res.headers.get('retry-after'), '24');
});

Deno.test('never stores raw IPs and uses limits from env', async () => {
  const { deps, calls } = setup();
  await handle(post(good), deps);
  const [key, kind, visitor, global] = calls.quota[0] as [string, string, number, number];
  assertMatch(key, /^[0-9a-f]{64}$/);
  assertFalse(key.includes('203.0.113.9'));
  assertEquals([kind, visitor, global], ['llm', 30, 400]);
  assertEquals(key, await visitorKey('203.0.113.9', 's', '2026-12-20'));
});

Deno.test('visitorKey changes daily', async () => {
  const a = await visitorKey('1.2.3.4', 's', '2026-12-20');
  const b = await visitorKey('1.2.3.4', 's', '2026-12-21');
  assert(a !== b);
});

Deno.test('a faked X-Forwarded-For cannot change who the visitor is', async () => {
  const { deps, calls } = setup();
  await handle(post(good, { 'x-forwarded-for': '6.6.6.6, 203.0.113.9', 'cf-connecting-ip': '203.0.113.9' }), deps);
  await handle(post(good, { 'x-forwarded-for': '7.7.7.7, 203.0.113.9', 'cf-connecting-ip': '203.0.113.9' }), deps);
  const expected = await visitorKey('203.0.113.9', 's', '2026-12-20');
  assertEquals(calls.quota.map((q) => q[0]), [expected, expected]);
});

Deno.test('database down: a 502 the browser can read', async () => {
  const { deps } = setup({ takeQuota: async () => { throw new Error('connection refused'); } });
  const res = await handle(post(good), deps);
  assertEquals(res.status, 502);
  assertEquals(res.headers.get('access-control-allow-origin'), ORIGIN);
  assertEquals((await res.json()).error, 'service unavailable');
});

Deno.test('Google unreachable: a 502 the browser can read', async () => {
  const { deps } = setup({ fetchUpstream: async () => { throw new TypeError('network'); } });
  const res = await handle(post(good), deps);
  assertEquals(res.status, 502);
  assertEquals(res.headers.get('access-control-allow-origin'), ORIGIN);
});

Deno.test('a missing setting stops the proxy before any quota or AI call', async () => {
  const { deps, calls } = setup();
  deps.env = { ...env, VISITOR_DAILY_LIMIT: '' };
  const res = await handle(post(good), deps);
  assertEquals(res.status, 500);
  assertEquals((await res.json()).error, 'proxy is not set up');
  assertEquals(calls.quota.length + calls.upstream.length, 0);
});
