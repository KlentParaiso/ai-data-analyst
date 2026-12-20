import { test, expect } from 'vitest';
import salesCsv from '../../public/samples/sales.csv?raw';
import { loadCsv } from './duckdbSource';
import { DataLoadError } from './types';
import { CONFIG } from '../config';

test('loads a CSV into table data', async () => {
  const src = await loadCsv({ name: 'sales.csv', text: salesCsv });
  const r = await src.query('SELECT count(*) AS n FROM data');
  expect(r.rows[0].n).toBe(salesCsv.trim().split('\n').length - 1);
  expect(src.label).toMatch(/^sales\.csv · [\d,]+ rows · 8 columns$/);
  expect(await src.describe()).toContain('"region"');
});

test('handles semicolons and odd headers', async () => {
  const src = await loadCsv({ name: 'odd.csv', text: '"unit price";"región"\n1,5;West\n2,5;East\n' });
  const r = await src.query('SELECT * FROM data');
  expect(r.columns).toContain('unit price');
  expect(r.columns).toContain('región');
  expect(r.rowCount).toBe(2);
});

test('rejects empty and header-only files', async () => {
  await expect(loadCsv({ name: 'e.csv', text: '' })).rejects.toBeInstanceOf(DataLoadError);
  await expect(loadCsv({ name: 'h.csv', text: 'a,b\n' })).rejects.toBeInstanceOf(DataLoadError);
});

test('rejects files over 50 MB', async () => {
  const text = 'a'.repeat(CONFIG.maxCsvBytes + 1);
  await expect(loadCsv({ name: 'big.csv', text })).rejects.toBeInstanceOf(DataLoadError);
});

test('results up to the row limit come back whole', async () => {
  const text = 'x\n' + Array.from({ length: CONFIG.maxResultRows }, (_, i) => i).join('\n') + '\n';
  const src = await loadCsv({ name: 'many.csv', text });
  const r = await src.query('SELECT * FROM data');
  expect(r.rowCount).toBe(CONFIG.maxResultRows);
  expect(r.truncated).toBeUndefined();
  expect(typeof r.rows[0].x).toBe('number');
});

test('dates come back as ISO strings and full CSV export works', async () => {
  const src = await loadCsv({ name: 'd.csv', text: 'd,v\n2024-01-02,1\n2024-01-03,2\n' });
  const r = await src.query('SELECT d, v FROM data ORDER BY d');
  expect(r.rows[0].d).toBe('2024-01-02');
  const csv = await src.fullTableCsv();
  expect(csv?.split(/\r?\n/)[0]).toBe('d,v');
  expect(csv).toContain('2024-01-03,2');
});

test('sql errors reject with the DuckDB message', async () => {
  const src = await loadCsv({ name: 'e2.csv', text: 'a\n1\n' });
  await expect(src.query('SELECT nope FROM data')).rejects.toThrow(/nope/);
});

test('a runaway query is stopped, and the data still works afterwards', async () => {
  const src = await loadCsv({ name: 'sales.csv', text: salesCsv });
  const saved = CONFIG.sqlTimeoutMs;
  (CONFIG as { sqlTimeoutMs: number }).sqlTimeoutMs = 2000;
  try {
    await expect(src.query('SELECT sum(range) FROM range(1000000000000)')).rejects.toThrow(/took longer than 2 s/);
  } finally {
    (CONFIG as { sqlTimeoutMs: number }).sqlTimeoutMs = saved;
  }
  expect((await src.query('SELECT count(*) AS n FROM data')).rows[0].n).toBeGreaterThan(0);
}, 60_000);

test('a huge result is cut off instead of filling up memory', async () => {
  const src = await loadCsv({ name: 'sales.csv', text: salesCsv });
  const r = await src.query('SELECT a.order_id, b.order_id AS o2 FROM data a, data b');
  expect(r.rows.length).toBe(CONFIG.maxResultRows);
  expect(r.truncated).toBe(true);
}, 60_000);

test('a row with too many or too few fields does not garble the file', async () => {
  const ragged = await loadCsv({ name: 'r.csv', text: 'id,name\n1,a\n2,b,EXTRA\n3,c\n' });
  const r = await ragged.query('SELECT id, name FROM data ORDER BY id');
  expect(r.rows).toEqual([{ id: 1, name: 'a' }, { id: 2, name: 'b' }, { id: 3, name: 'c' }]);

  const messy = await loadCsv({ name: 'm.csv', text: '\uFEFFid,"Name ""nick""",amount,amount,,city\r\n1,"Ann ""A""",10.5,1,x,Zürich\r\n2,"multi\nline",,2,y,東京\r\n3,Bob\r\n4,Cy,7,4,w,Paris,EXTRA\r\n' });
  const m = await messy.query(`SELECT id, "Name ""nick""" AS n, city FROM data ORDER BY id`);
  expect(m.rows).toEqual([
    { id: 1, n: 'Ann "A"', city: 'Zürich' }, { id: 2, n: 'multi\nline', city: '東京' },
    { id: 3, n: 'Bob', city: null }, { id: 4, n: 'Cy', city: 'Paris' },
  ]);
});

test('two result columns with the same name both keep their values', async () => {
  const src = await loadCsv({ name: 'sales.csv', text: salesCsv });
  const r = await src.query('SELECT 1 AS x, 2 AS x');
  expect(r.columns).toEqual(['x', 'x_2']);
  expect(r.rows[0]).toEqual({ x: 1, x_2: 2 });
});

test('the AI cannot change or delete the uploaded data', async () => {
  const src = await loadCsv({ name: 'sales.csv', text: salesCsv });
  const before = (await src.query('SELECT count(*) AS n FROM data')).rows[0].n;
  await expect(src.query('DELETE FROM data WHERE region = \'West\'')).rejects.toThrow();
  await expect(src.query('UPDATE data SET revenue = 0')).rejects.toThrow();
  expect((await src.query('SELECT count(*) AS n FROM data')).rows[0].n).toBe(before);
});

test('old Mac CSVs with CR-only line endings load', async () => {
  const src = await loadCsv({ name: 'mac.csv', text: 'a,b\r1,2\r3,4\r' });
  expect((await src.query('SELECT sum(a) AS s FROM data')).rows[0].s).toBe(4);
});

test('a runaway query that streams with no rows is also stopped', async () => {
  const src = await loadCsv({ name: 'sales.csv', text: salesCsv });
  const saved = CONFIG.sqlTimeoutMs;
  (CONFIG as { sqlTimeoutMs: number }).sqlTimeoutMs = 2000;
  try {
    await expect(src.query('SELECT a.order_id FROM data a, data b, data c WHERE a.revenue * 1.37 = b.revenue + c.revenue + 0.000001'))
      .rejects.toThrow(/took longer than 2 s/);
  } finally {
    (CONFIG as { sqlTimeoutMs: number }).sqlTimeoutMs = saved;
  }
  expect((await src.query('SELECT count(*) AS n FROM data')).rows[0].n).toBeGreaterThan(0);
}, 60_000);

test('a real column named v does not change another column\'s top values', async () => {
  const src = await loadCsv({ name: 'v.csv', text: 'name,v\nAnn,\nAnn,\nAnn,\nBob,1\n' });
  expect(await src.describe()).toContain('top values: Ann, Bob');
});

test('the uploaded file is not kept in memory twice', async () => {
  await loadCsv({ name: 'one.csv', text: 'a\n1\n' });
  const src = await loadCsv({ name: 'two.csv', text: 'a\n2\n' });
  const files = await src.query("SELECT file FROM glob('upload_*.csv')");
  expect(files.rows).toEqual([]);
});
