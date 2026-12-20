// Heavy inputs, run on demand with `npm run test:stress`. Timings are printed for the record.
import { test, expect } from 'vitest';
import { loadCsv } from '../../src/data/duckdbSource';
import { quoteIdent } from '../../src/data/schemaSummary';
import { createPythonRunner } from '../../src/python/pythonRunner';
import { createToolbox } from '../../src/agent/tools';
import { CONFIG } from '../../src/config';

const timed = async <T>(label: string, fn: () => Promise<T>) => {
  const t = performance.now();
  const out = await fn();
  console.log(`${label}: ${((performance.now() - t) / 1000).toFixed(1)} s`);
  return out;
};

function bigCsv(targetBytes: number) {
  const regions = ['North', 'South', 'East', 'West'];
  const parts = ['id,order_date,region,product,units,unit_price,revenue,note\n'];
  let size = parts[0].length;
  for (let i = 0; size < targetBytes; i++) {
    const line = `${i},2024-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')},${regions[i % 4]},Item ${i % 500},${i % 9},${(i % 997) / 10},${((i % 9) * (i % 997)) / 10},"note, with comma ${i % 37}"\n`;
    parts.push(line);
    size += line.length;
  }
  return parts.join('');
}

test('a 45 MB file loads, answers SQL fast and keeps a small summary', async () => {
  const text = bigCsv(45 * 1024 * 1024);
  const src = await timed('load 45 MB', () => loadCsv({ name: 'big.csv', text }));
  const r = await timed('group by on 45 MB', () => src.query('SELECT region, sum(revenue) AS revenue FROM data GROUP BY 1 ORDER BY 1'));
  expect(r.rows).toHaveLength(4);
  expect((await src.describe()).length).toBeLessThanOrEqual(40_000);
  const all = await timed('SELECT * on 45 MB (row limit)', () => src.query('SELECT * FROM data'));
  expect(all.truncated).toBe(true);
});

test('Python can use the whole 45 MB file within its time limit', async () => {
  const src = await loadCsv({ name: 'big.csv', text: bigCsv(45 * 1024 * 1024) });
  const python = createPythonRunner();
  const box = createToolbox({ source: src, python });
  const call = (code: string) => ({ id: 'c', type: 'function' as const, function: { name: 'run_python', arguments: JSON.stringify({ code }) } });
  await timed('Python first run (download + 45 MB)', () => box.execute(call('print(len(df))')));
  const out = await timed('Python second run on 45 MB', () => box.execute(call('print(len(df), round(df.revenue.mean(), 2))')));
  expect(out.forModel).not.toMatch(/Timed out|error/i);
  expect(out.forModel).toMatch(/^\d{5,} /);
  python.dispose();
});

test('a file with 1,000 columns loads and every column can be queried', async () => {
  const cols = Array.from({ length: 1000 }, (_, i) => `metric ${i}`);
  const rows = Array.from({ length: 200 }, (_, r) => cols.map((_, c) => r * c).join(','));
  const src = await timed('load 1,000 columns', () => loadCsv({ name: 'wide.csv', text: `${cols.join(',')}\n${rows.join('\n')}\n` }));
  expect((await src.describe()).length).toBeLessThanOrEqual(40_000);
  const r = await src.query(`SELECT max(${quoteIdent('metric 999')}) AS m FROM data`);
  expect(r.rows[0].m).toBe(199 * 999);
});


test('limits are what the app promises', () => {
  expect(CONFIG.maxResultRows).toBe(100_000);
  expect(CONFIG.sqlTimeoutMs).toBe(30_000);
});
