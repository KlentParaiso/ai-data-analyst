import { test, expect, vi } from 'vitest';
import { rememberTurn, runAgent } from './runAgent';
import { buildSystemPrompt } from './systemPrompt';
import { LimitError, type ChatMessage, type ChatRequest, type ChatResponse, type ToolCall } from '../llm/types';
import type { Step, Toolbox } from './tools';

const tc = (name: string, args: object, id = name): ToolCall => ({ id, type: 'function', function: { name, arguments: JSON.stringify(args) } });
const reply = (content: string | null, tool_calls?: ToolCall[]): ChatResponse =>
  ({ message: { role: 'assistant', content, ...(tool_calls ? { tool_calls } : {}) }, freeCallsLeft: 9 });

function scripted(replies: (ChatResponse | Error | ((r: ChatRequest) => ChatResponse))[]) {
  const requests: ChatRequest[] = [];
  const llm = vi.fn(async (r: ChatRequest) => {
    requests.push(structuredClone(r));
    const next = replies.length > 1 ? replies.shift()! : replies[0]; // the last reply repeats
    if (next instanceof Error) throw next;
    return typeof next === 'function' ? next(r) : next;
  });
  return { llm, requests };
}

const toolbox: Toolbox = {
  defs: [{ type: 'function', function: { name: 'run_sql', description: '', parameters: {} } }],
  execute: async (c) => {
    if (c.function.name === 'final_answer') {
      const text = JSON.parse(c.function.arguments).text;
      return { forModel: 'Done.', step: { kind: 'answer', text }, final: text };
    }
    if (c.function.name === 'make_chart') return { forModel: 'drawn', step: { kind: 'chart', title: 't' } };
    return { forModel: '3 rows', step: { kind: 'sql', query: 'q' } };
  },
};
const base = [{ role: 'system' as const, content: 'SYS' }];

test('runs tools until final_answer', async () => {
  const { llm } = scripted([
    reply(null, [tc('run_sql', { query: 'q' })]),
    reply(null, [tc('make_chart', { title: 't', spec: {} })]),
    reply(null, [tc('final_answer', { text: 'West' })]),
  ]);
  const steps: Step[] = [];
  const out = await runAgent({ question: 'Q', history: base, llm, toolbox, onStep: (s) => steps.push(s) });
  expect(out.answer).toBe('West');
  expect(steps.map((s) => s.kind)).toEqual(['sql', 'chart', 'answer']);
  expect(llm).toHaveBeenCalledTimes(3);
  expect(out.freeCallsLeft).toBe(9);
});

test('plain assistant text counts as the answer', async () => {
  const { llm } = scripted([reply('It is 4.')]);
  const steps: Step[] = [];
  const out = await runAgent({ question: 'Q', history: base, llm, toolbox, onStep: (s) => steps.push(s) });
  expect(out.answer).toBe('It is 4.');
  expect(steps).toEqual([{ kind: 'answer', text: 'It is 4.' }]);
});

test('assistant text before tool calls becomes a thinking step', async () => {
  const { llm } = scripted([reply('Plan: compare regions', [tc('run_sql', {})]), reply('Done')]);
  const steps: Step[] = [];
  await runAgent({ question: 'Q', history: base, llm, toolbox, onStep: (s) => steps.push(s) });
  expect(steps[0]).toEqual({ kind: 'thinking', text: 'Plan: compare regions' });
});

test('stops at the budget and forces an answer', async () => {
  const { llm, requests } = scripted([
    (r) => (r.tools ? reply(null, [tc('run_sql', { query: 'q' })]) : reply('best guess')),
  ]);
  const out = await runAgent({ question: 'Q', history: base, llm, toolbox, maxCalls: 3, onStep: () => {} });
  expect(llm).toHaveBeenCalledTimes(3);
  expect(requests[0].tools).toBeDefined();
  expect(requests[2].tools).toBeUndefined();
  const last = requests[2].messages.at(-1)!;
  expect(last.role).toBe('user');
  expect(last.content).toMatch(/best answer/i);
  expect(out.answer).toBe('best guess');
});

test('keeps history for follow-ups', async () => {
  const first = scripted([reply(null, [tc('run_sql', { query: 'q' }, 'id1')]), reply('A1')]);
  const out1 = await runAgent({ question: 'Q1', history: base, llm: first.llm, toolbox, onStep: () => {} });
  expect(out1.history.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'tool', 'assistant']);
  expect(out1.history[3]).toMatchObject({ role: 'tool', tool_call_id: 'id1', content: '3 rows' });
  const second = scripted([reply('A2')]);
  await runAgent({ question: 'Q2', history: out1.history, llm: second.llm, toolbox, onStep: () => {} });
  expect(second.requests[0].messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'tool', 'assistant', 'user']);
});

test('limit error keeps steps', async () => {
  const { llm } = scripted([reply(null, [tc('run_sql', { query: 'q' })]), new LimitError('visitor')]);
  const steps: Step[] = [];
  const err = await runAgent({ question: 'Q', history: base, llm, toolbox, onStep: (s) => steps.push(s) }).catch((e) => e);
  expect(err).toBeInstanceOf(LimitError);
  expect(steps.map((s) => s.kind)).toEqual(['sql']);
});

test('abort stops before the next model call', async () => {
  const ctrl = new AbortController();
  const { llm } = scripted([reply(null, [tc('run_sql', {})]), reply('never')]);
  const err = await runAgent({ question: 'Q', history: base, llm, toolbox, signal: ctrl.signal,
    onStep: () => ctrl.abort() }).catch((e) => e);
  expect(err.name).toBe('AbortError');
  expect(llm).toHaveBeenCalledTimes(1);
});

test('system prompt rules', () => {
  const p = buildSystemPrompt('SCHEMA-TEXT');
  expect(p).toContain('SCHEMA-TEXT');
  expect(p).toContain('table named data');
  expect(p).toMatch(/check/i);
  expect(p).toContain('headline');
  expect(p).toContain('at most 12 words');
  expect(p).not.toContain('percentages are between 0 and 100');
  expect(p).toMatch(/do not run a query again/i);
});

test('a long chat only remembers recent questions and answers, so requests stay small', () => {
  let h: ChatMessage[] = [{ role: 'system', content: 'sys' }];
  for (let i = 1; i <= 20; i++) h = rememberTurn(h, `question ${i}`, i === 20 ? null : `answer ${i}`);
  expect(h[0]).toEqual({ role: 'system', content: 'sys' });
  expect(h).toHaveLength(1 + 12);
  expect(h[1]).toEqual({ role: 'user', content: 'question 15' });
  expect(h.at(-1)).toEqual({ role: 'assistant', content: 'I could not answer that question.' });
});

test('abort ends a model call that is still waiting', async () => {
  const ctrl = new AbortController();
  const llm = vi.fn(() => new Promise<ChatResponse>(() => {}));
  const run = runAgent({ question: 'Q', history: base, llm, toolbox, signal: ctrl.signal, onStep: () => {} }).catch((e) => e);
  await Promise.resolve();
  ctrl.abort();
  expect((await run).name).toBe('AbortError');
  expect(llm).toHaveBeenCalledWith(expect.anything(), ctrl.signal); // so the client stops retrying too
});

test('system prompt for the Postgres demo database', () => {
  const p = buildSystemPrompt('SCHEMA-TEXT', 'postgres');
  expect(p).toContain('SCHEMA-TEXT');
  expect(p).toContain('Postgres');
  expect(p).toContain('demo.');
  expect(p).toContain('df is not available');
  expect(p).not.toContain('table named data');
});

test('an answer sent together with its query waits until the AI has read the result', async () => {
  const { llm, requests } = scripted([
    reply(null, [tc('run_sql', { query: 'q' }), tc('final_answer', { text: 'a guess' })]),
    reply(null, [tc('make_chart', { title: 't', spec: {} }), tc('final_answer', { text: 'West' })]), // a chart alongside is fine
  ]);
  const steps: Step[] = [];
  const out = await runAgent({ question: 'Q', history: base, llm, toolbox, onStep: (s) => steps.push(s) });
  expect(out.answer).toBe('West');
  expect(steps.map((s) => s.kind)).toEqual(['sql', 'chart', 'answer']);
  expect(requests[1].messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'final_answer', content: expect.stringMatching(/read .*results/i) });
});
