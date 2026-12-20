import { test, expect, afterAll } from 'vitest';
import { createPythonRunner } from './pythonRunner';

const runner = createPythonRunner();
afterAll(() => runner.dispose());
const df = { dfCsv: 'a,b\n1,2\n3,4\n', lastResultCsv: null };

test('runs pandas on df', async () => {
  const r = await runner.run('df["a"].sum()', df);
  expect(r.ok).toBe(true);
  expect(r.value).toBe('4');
});

test('captures stdout', async () => {
  const r = await runner.run('print("hi")', df);
  expect(r.stdout).toBe('hi\n');
});

test('returns result as csv', async () => {
  const r = await runner.run('result = df[df.a > 1]', df);
  expect(r.resultCsv).toContain('3,4');
});

test('last_result is available', async () => {
  const r = await runner.run('len(last_result)', { dfCsv: null, lastResultCsv: 'x\n1\n2\n3\n' });
  expect(r.value).toBe('3');
});

test('reports errors without crashing', async () => {
  const r = await runner.run('1/0', df);
  expect(r.ok).toBe(false);
  expect(r.error).toContain('ZeroDivisionError');
  expect((await runner.run('1+1', df)).value).toBe('2');
});

test('times out and recovers, page stays responsive', async () => {
  const fast = createPythonRunner({ timeoutMs: 2000 });
  await fast.run('1', df); // warm up: Pyodide download is not part of the timeout test
  const started = performance.now();
  const pending = fast.run('while True: pass', df);
  const lag = await new Promise<number>((resolve) => {
    const t0 = performance.now();
    setTimeout(() => resolve(performance.now() - t0), 50);
  });
  expect(lag).toBeLessThan(200);
  const r = await pending;
  expect(performance.now() - started).toBeLessThan(4000);
  expect(r.ok).toBe(false);
  expect(r.error).toContain('Timed out after 2 s');
  expect((await fast.run('1+1', df)).value).toBe('2');
  fast.dispose();
}, 180_000);

test('the very first run also times out (timer starts after Python loads)', async () => {
  const cold = createPythonRunner({ timeoutMs: 2000 });
  const r = await cold.run('while True: pass', df);
  expect(r.ok).toBe(false);
  expect(r.error).toContain('Timed out after 2 s');
  cold.dispose();
}, 180_000);

test('downloading an extra package does not count against the time limit', async () => {
  const quick = createPythonRunner({ timeoutMs: 500 });
  const r = await quick.run('import scipy\nprint("ok")', df);
  quick.dispose();
  expect(r.error).toBeNull();
  expect(r.stdout).toContain('ok');
}, 120_000);

test('huge printed output is cut in the worker', async () => {
  const r = await runner.run('for i in range(200000): print("row", i)', df);
  expect(r.stdout.length).toBeLessThan(21_000);
  expect(r.stdout).toContain('[output cut]');
});

test('a huge result comes back cut to one row over the row limit', async () => {
  const r = await runner.run('result = pd.DataFrame({"n": range(150000)})', df);
  expect(r.resultCsv!.trimEnd().split('\n').length).toBe(1 + 100_001);
});
