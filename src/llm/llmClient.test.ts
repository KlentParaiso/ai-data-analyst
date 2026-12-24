import { test, expect, vi } from 'vitest';
import { createLlmClient } from './llmClient';
import { LimitError } from './types';
import { CONFIG } from '../config';

const ok = (headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'hi' } }] }), { status: 200, headers });
const limited = (reason: string, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ reason }), { status: 429, headers });
const req = { messages: [{ role: 'user' as const, content: 'q' }], tools: [] };

test('uses the proxy without a user key', async () => {
  const fetchFn = vi.fn(async () => ok({ 'x-free-calls-left': '12' }));
  const llm = createLlmClient({ getUserKey: () => null, fetchFn });
  const res = await llm(req);
  const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe(CONFIG.proxyUrl);
  expect(Object.keys(JSON.parse(init.body as string)).sort()).toEqual(['messages', 'tools']);
  expect(new Headers(init.headers).has('Authorization')).toBe(false);
  expect(res.message.content).toBe('hi');
  expect(res.freeCallsLeft).toBe(12);
});

test('goes direct with a user key', async () => {
  const fetchFn = vi.fn(async () => ok());
  const llm = createLlmClient({ getUserKey: () => 'k1', fetchFn });
  const res = await llm(req);
  const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe(`${CONFIG.geminiBaseUrl}/chat/completions`);
  expect(new Headers(init.headers).get('Authorization')).toBe('Bearer k1');
  expect(JSON.parse(init.body as string).model).toBe(CONFIG.model);
  expect(res.freeCallsLeft).toBeNull();
});

test('maps proxy 429 to LimitError', async () => {
  for (const reason of ['visitor', 'global'] as const) {
    const llm = createLlmClient({ getUserKey: () => null, fetchFn: async () => limited(reason) });
    const err = await llm(req).catch((e) => e);
    expect(err).toBeInstanceOf(LimitError);
    expect(err.reason).toBe(reason);
  }
});

test('retries once on a short upstream 429', async () => {
  const fetchFn = vi.fn()
    .mockResolvedValueOnce(limited('upstream', { 'retry-after': '5' }))
    .mockResolvedValueOnce(ok());
  const sleep = vi.fn(async () => {});
  const llm = createLlmClient({ getUserKey: () => null, fetchFn, sleep });
  await expect(llm(req)).resolves.toBeTruthy();
  expect(sleep).toHaveBeenCalledWith(5000);
});

test('does not retry a long upstream 429', async () => {
  const fetchFn = vi.fn(async () => limited('upstream', { 'retry-after': '61' }));
  const sleep = vi.fn(async () => {});
  const llm = createLlmClient({ getUserKey: () => null, fetchFn, sleep });
  const err = await llm(req).catch((e) => e);
  expect(err).toBeInstanceOf(LimitError);
  expect(err.reason).toBe('upstream');
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(sleep).not.toHaveBeenCalled();
});

test('own key: Google 429 is an upstream limit', async () => {
  const llm = createLlmClient({ getUserKey: () => 'k1', fetchFn: async () => new Response('quota', { status: 429 }), sleep: async () => {} });
  const err = await llm(req).catch((e) => e);
  expect(err).toBeInstanceOf(LimitError);
  expect(err.reason).toBe('upstream');
});

test('other errors carry status and a short body', async () => {
  const llm = createLlmClient({ getUserKey: () => null, fetchFn: async () => new Response('x'.repeat(500), { status: 400 }) });
  const err = await llm(req).catch((e) => e);
  expect(err.message).toContain('400');
  expect(err.message.length).toBeLessThan(260);
});

const googleBusy = (delay: string) =>
  new Response(JSON.stringify([{ error: { code: 429, status: 'RESOURCE_EXHAUSTED', details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: delay }] } }]), { status: 429 });

test('own key: waits the delay Google puts in the reply body, then retries', async () => {
  const fetchFn = vi.fn().mockResolvedValueOnce(googleBusy('37s')).mockResolvedValueOnce(ok());
  const sleep = vi.fn(async () => {});
  const llm = createLlmClient({ getUserKey: () => 'k1', fetchFn, sleep });
  await expect(llm(req)).resolves.toBeTruthy();
  expect(sleep).toHaveBeenCalledWith(37000);
});

test('a busy wait up to a minute is waited out', async () => {
  const fetchFn = vi.fn().mockResolvedValueOnce(limited('upstream', { 'retry-after': '55' })).mockResolvedValueOnce(ok());
  const sleep = vi.fn(async () => {});
  const llm = createLlmClient({ getUserKey: () => null, fetchFn, sleep });
  await expect(llm(req)).resolves.toBeTruthy();
  expect(sleep).toHaveBeenCalledWith(55000);
});

test('no connection: a plain message instead of "Failed to fetch"', async () => {
  const llm = createLlmClient({ getUserKey: () => null, fetchFn: async () => { throw new TypeError('Failed to fetch'); } });
  const err = await llm(req).catch((e) => e);
  expect(err.message).toBe('Could not reach the AI service. Check your internet connection and try again.');
});

test('own key rejected: tells the visitor to check the key', async () => {
  for (const status of [400, 401, 403]) {
    const llm = createLlmClient({ getUserKey: () => 'bad', fetchFn: async () => new Response('API key not valid', { status }) });
    const err = await llm(req).catch((e) => e);
    expect(err.message).toBe('Google did not accept your key. Check it under "Use my own key", or remove it to use the free model.');
  }
});

test('AI too busy (503): waits and tries again, up to two times', async () => {
  const busy = () => new Response('{}', { status: 503 });
  const fetchFn = vi.fn().mockResolvedValueOnce(busy()).mockResolvedValueOnce(busy()).mockResolvedValueOnce(ok());
  const sleep = vi.fn(async () => {});
  const llm = createLlmClient({ getUserKey: () => null, fetchFn, sleep });
  expect((await llm(req)).message.content).toBe('hi');
  expect(sleep.mock.calls).toEqual([[3000], [10_000]]);
});

test('server trouble that lasts: gives up after two more tries and says so, with the status', async () => {
  const fetchFn = vi.fn(async () => new Response('{"error":"service unavailable"}', { status: 502 }));
  const llm = createLlmClient({ getUserKey: () => null, fetchFn, sleep: async () => {} });
  const err = await llm(req).catch((e) => e);
  expect(err.message).toBe('The AI service had a problem (502). Try again in a moment.');
  expect(fetchFn).toHaveBeenCalledTimes(3);
});

test('Stop during a wait: no more requests, so nothing more comes off the daily allowance', async () => {
  for (const reply of [() => new Response('{}', { status: 503 }), () => limited('upstream', { 'retry-after': '5' })]) {
    const ctrl = new AbortController();
    const fetchFn = vi.fn(async () => reply());
    const llm = createLlmClient({ getUserKey: () => null, fetchFn, sleep: async () => ctrl.abort() });
    const err = await llm(req, ctrl.signal).catch((e) => e);
    expect(err.name).toBe('AbortError');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  }
});

test('own key: a 400 that is not about the key keeps the real error', async () => {
  const llm = createLlmClient({ getUserKey: () => 'k1', fetchFn: async () => new Response('Invalid JSON payload: tools[0]', { status: 400 }) });
  const err = await llm(req).catch((e) => e);
  expect(err.message).toContain('Invalid JSON payload');
});
