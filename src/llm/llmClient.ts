import { CONFIG } from '../config';
import { LimitError, type AssistantMessage, type LimitReason, type LlmClient } from './types';

const MAX_RETRY_WAIT_S = 60;

export function createLlmClient(opts: {
  getUserKey: () => string | null;
  fetchFn?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}): LlmClient {
  const fetchFn = opts.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  return async ({ messages, tools }) => {
    const userKey = opts.getUserKey();
    const send = () =>
      userKey
        ? fetchFn(`${CONFIG.geminiBaseUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userKey}` },
            body: JSON.stringify({ model: CONFIG.model, messages, tools }),
          })
        : fetchFn(CONFIG.proxyUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages, tools }),
          });

    let res = await send();
    for (let retried = false; res.status === 429; retried = true) {
      const text = await res.text().catch(() => '');
      const body = (() => { try { return JSON.parse(text); } catch { return {}; } })();
      const reason: LimitReason = userKey ? 'upstream' : (body.reason ?? 'upstream');
      // Google puts its wait in the body as "retryDelay": "37s"; the proxy sends it as a header.
      const delay = /"retryDelay"\s*:\s*"([\d.]+)s"/.exec(text)?.[1];
      const wait = Math.ceil(Number(res.headers.get('retry-after') ?? delay));
      if (reason !== 'upstream' || retried || !(wait > 0 && wait <= MAX_RETRY_WAIT_S)) throw new LimitError(reason);
      await sleep(wait * 1000);
      res = await send();
    }
    if (!res.ok) {
      const text = (await res.text().catch(() => '')).slice(0, 200);
      throw new Error(`AI request failed (${res.status}): ${text}`);
    }
    const data = await res.json();
    const msg = data.choices?.[0]?.message ?? {};
    const message: AssistantMessage = { role: 'assistant', content: msg.content ?? null };
    if (msg.tool_calls?.length) message.tool_calls = msg.tool_calls;
    const left = res.headers.get('x-free-calls-left');
    return { message, freeCallsLeft: userKey || left === null ? null : Number(left) };
  };
}
