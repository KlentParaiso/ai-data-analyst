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

test('big results come back whole', async () => {
  const text = 'x\n' + Array.from({ length: 500_000 }, (_, i) => i).join('\n') + '\n';
  const src = await loadCsv({ name: 'many.csv', text });
  const r = await src.query('SELECT * FROM data');
  expect(r.rowCount).toBe(500_000);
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
