import { test, expect, vi } from 'vitest';
import { createToolbox } from './tools';
import { parseCsv, toCsv, cutBytes } from './truncate';
import type { DataSource, QueryResult } from '../data/types';
import type { PythonRunner, PythonResult } from '../python/pythonRunner';
import { LimitError, type ToolCall } from '../llm/types';

const call = (name: string, args: unknown, raw?: string): ToolCall =>
  ({ id: 'c1', type: 'function', function: { name, arguments: raw ?? JSON.stringify(args) } });

function fakes(result: QueryResult | Error = { columns: ['a'], rows: [{ a: 1 }, { a: 2 }], rowCount: 2 }, py: Partial<PythonResult> = {}) {
  const source: DataSource = {
    label: 't',
    describe: async () => '',
    query: vi.fn(async () => { if (result instanceof Error) throw result; return result; }),
    fullTableCsv: vi.fn(async () => 'a\n1\n2\n'),
  };
  const python: PythonRunner = {
    run: vi.fn(async () => ({ ok: true, stdout: '', value: null, error: null, resultCsv: null, ...py })),
    dispose: () => {},
  };
  return { source, python, toolbox: createToolbox({ source, python }) };
}

test('defines the four tools', () => {
  expect(fakes().toolbox.defs.map((d) => d.function.name)).toEqual(['run_sql', 'run_python', 'make_chart', 'final_answer']);
});

test('run_sql sends at most 50 rows to the model', async () => {
  const big = { columns: ['x'], rows: Array.from({ length: 500_000 }, (_, i) => ({ x: i })), rowCount: 500_000 };
  const out = await fakes(big).toolbox.execute(call('run_sql', { query: 'SELECT * FROM data' }));
  expect(out.forModel.startsWith('500000 rows, showing first 50')).toBe(true);
  expect(out.forModel.trim().split('\n').length).toBe(1 + 1 + 50);
  expect(out.step).toMatchObject({ kind: 'sql', query: 'SELECT * FROM data' });
  expect(out.step.kind === 'sql' && out.step.result?.rowCount).toBe(500_000);
});

test('sql errors go back to the model', async () => {
  const out = await fakes(new Error('Binder Error: column x')).toolbox.execute(call('run_sql', { query: 'SELECT x' }));
  expect(out.forModel).toContain('Binder Error');
  expect(out.step.kind === 'sql' && out.step.error).toContain('Binder Error');
});

test('run_python passes df and last_result, cuts output to 4 KB', async () => {
  const f = fakes(undefined, { stdout: 'y'.repeat(10_000) });
  await f.toolbox.execute(call('run_sql', { query: 'SELECT a FROM data' }));
  const out = await f.toolbox.execute(call('run_python', { code: 'print(1)' }));
  expect(f.python.run).toHaveBeenCalledWith('print(1)', { dfCsv: 'a\n1\n2\n', lastResultCsv: 'a\n1\n2\n' });
  expect(out.forModel.length).toBeLessThanOrEqual(4096 + 20);
  expect(out.forModel).toContain('[truncated]');
});

test('python errors are reported to the model', async () => {
  const out = await fakes(undefined, { ok: false, error: 'ZeroDivisionError: division by zero' })
    .toolbox.execute(call('run_python', { code: '1/0' }));
  expect(out.forModel).toContain('ZeroDivisionError');
  expect(out.step.kind === 'python' && out.step.error).toContain('ZeroDivisionError');
});

test('python result replaces last_result', async () => {
  const f = fakes(undefined, { resultCsv: 'a\n1\n' });
  await f.toolbox.execute(call('run_python', { code: 'result = df.head(1)' }));
  const out = await f.toolbox.execute(call('make_chart', { title: 't', spec: { mark: 'bar' } }));
  expect(out.step.kind === 'chart' && (out.step.spec as { data: { values: unknown } }).data.values).toEqual([{ a: 1 }]);
});

test('make_chart without data fails clearly', async () => {
  const out = await fakes().toolbox.execute(call('make_chart', { title: 't', spec: { mark: 'bar' } }));
  expect(out.forModel).toContain('No data yet: run_sql or run_python first');
  expect(out.step.kind === 'chart' && out.step.error).toBeTruthy();
});

test('make_chart with an invalid spec fails clearly', async () => {
  const f = fakes();
  await f.toolbox.execute(call('run_sql', { query: 'SELECT a FROM data' }));
  const out = await f.toolbox.execute(call('make_chart', { title: 't', spec: 'bar chart' }));
  expect(out.forModel).toContain('Invalid chart spec');
});

test('final_answer gives parts for the page and one text for follow-ups', async () => {
  const parts = { headline: 'West grew fastest: up 68%', keyNumbers: '$799K → $1.34M', points: ['North grew 19%', 'East fell 5%'] };
  const out = await fakes().toolbox.execute(call('final_answer', { headline: parts.headline, key_numbers: parts.keyNumbers, points: parts.points }));
  const text = 'West grew fastest: up 68%\n$799K → $1.34M\n• North grew 19%\n• East fell 5%';
  expect(out.final).toBe(text);
  expect(out.step).toEqual({ kind: 'answer', text, parts });
});

test('final_answer keeps what is usable when parts are badly shaped', async () => {
  const run = async (a: object) => (await fakes().toolbox.execute(call('final_answer', a))).step;
  expect(await run({ headline: 'H', key_numbers: 5, points: 'one point' })).toEqual({ kind: 'answer', text: 'H\n• one point', parts: { headline: 'H', points: ['one point'] } });
  expect(await run({ headline: 'H', points: ['a', ' ', 3, 'b', 'c', 'd'] })).toMatchObject({ parts: { points: ['a', 'b', 'c'] } });
  expect(await run({ headline: 'H' })).toEqual({ kind: 'answer', text: 'H', parts: { headline: 'H', points: [] } });
  expect(await run({ headline: 'H', key_numbers: ['$799K in 2023', '$1.34M in 2025'] })).toMatchObject({ parts: { keyNumbers: '$799K in 2023 · $1.34M in 2025' } });
  expect(await run({ headline: 'H', points: '- North grew 19%\n- South grew 7%' })).toMatchObject({ parts: { points: ['North grew 19%', 'South grew 7%'] } });
  expect(await run({ headline: 'H', points: '["North grew 19%","South grew 7%"]' })).toMatchObject({ parts: { points: ['North grew 19%', 'South grew 7%'] } });
  expect(await run({ headline: 'H', points: ['• North grew 19%', '-5% in East'] })).toMatchObject({ parts: { points: ['North grew 19%', '-5% in East'] } });
  expect(await run({ headline: ' ', points: ['a'] })).toEqual({ kind: 'answer', text: '• a' }); // no empty heading
});

test('bad arguments and unknown tools', async () => {
  const t = fakes().toolbox;
  expect((await t.execute(call('run_sql', null, '{not json'))).forModel.startsWith('Invalid arguments')).toBe(true);
  expect((await t.execute(call('run_sql', { sql: 'x' }))).forModel.startsWith('Invalid arguments')).toBe(true);
  expect((await t.execute(call('drop_db', {}))).forModel.startsWith('Unknown tool drop_db')).toBe(true);
});

test('csv helpers round-trip quotes, commas and numbers', () => {
  const r = { columns: ['name', 'n'], rows: [{ name: 'a, "b"', n: 1.5 }, { name: 'line\nbreak', n: null }], rowCount: 2 };
  const back = parseCsv(toCsv(r));
  expect(back.columns).toEqual(['name', 'n']);
  expect(back.rows).toEqual([{ name: 'a, "b"', n: 1.5 }, { name: 'line\nbreak', n: null }]);
  expect(cutBytes('abc', 10)).toBe('abc');
});

test('make_chart accepts a spec sent as a JSON string', async () => {
  const f = fakes();
  await f.toolbox.execute(call('run_sql', { query: 'SELECT a FROM data' }));
  const out = await f.toolbox.execute(call('make_chart', { title: 't', spec: '{"mark":"bar"}' }));
  expect(out.step.kind === 'chart' && out.step.spec).toMatchObject({ mark: 'bar' });
});

test('a failed table load is a Python error for that step, and is tried again next time', async () => {
  const f = fakes();
  (f.source.fullTableCsv as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('out of memory'));
  const first = await f.toolbox.execute(call('run_python', { code: 'print(1)' }));
  expect(first.forModel).toContain('out of memory');
  expect(first.step.kind === 'python' && first.step.error).toContain('out of memory');
  await f.toolbox.execute(call('run_python', { code: 'print(1)' }));
  expect(f.python.run).toHaveBeenCalledTimes(1);
});

test('a Python result over the row limit is cut, like SQL', async () => {
  const csv = 'n\n' + Array.from({ length: 100_001 }, (_, i) => i).join('\n') + '\n';
  const f = fakes(undefined, { resultCsv: csv });
  const out = await f.toolbox.execute(call('run_python', { code: 'result = big' }));
  expect(out.forModel).toContain('result set: more than 100000 rows');
  const chart = await f.toolbox.execute(call('make_chart', { title: 't', spec: { mark: 'bar', encoding: { x: { field: 'n', type: 'quantitative' } } } }));
  expect(chart.forModel).toContain('from 100000 rows');
});

test('a daily-limit error from the database ends the question instead of going to the AI', async () => {
  const f = fakes(new LimitError('visitor'));
  await expect(f.toolbox.execute(call('run_sql', { query: 'select 1' }))).rejects.toBeInstanceOf(LimitError);
});
