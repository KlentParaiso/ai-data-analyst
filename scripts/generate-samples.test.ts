import { test, expect } from 'vitest';
import { generateSamples } from './generate-samples';

const header = (csv: string) => csv.split('\n')[0];
const rows = (csv: string) => csv.trim().split('\n').slice(1).map((l) => l.split(','));

test('generates deterministic samples under 2 MB', () => {
  const a = generateSamples(42);
  const b = generateSamples(42);
  expect(a).toEqual(b);
  for (const f of ['sales.csv', 'saas_metrics.csv', 'weather.csv']) {
    expect(new TextEncoder().encode(a[f]).length).toBeLessThanOrEqual(2_000_000);
    expect(rows(a[f]).length).toBeGreaterThan(100);
  }
});

test('sales has the spec columns and date range', () => {
  const s = generateSamples(42)['sales.csv'];
  expect(header(s)).toBe('order_id,order_date,region,product,category,units,unit_price,revenue');
  const dates = rows(s).map((r) => r[1]).sort();
  expect(dates[0] >= '2023-01-01').toBe(true);
  expect(dates.at(-1)! <= '2025-12-31').toBe(true);
  expect(dates[0] < '2023-02-01').toBe(true);
  expect(dates.at(-1)! > '2025-11-30').toBe(true);
});

test('saas_metrics and weather have the spec columns', () => {
  const s = generateSamples(42);
  expect(header(s['saas_metrics.csv'])).toBe('month,plan,signups,churned,active_customers,mrr');
  expect(header(s['weather.csv'])).toBe('date,city,temp_c,rain_mm');
  const cities = new Set(rows(s['weather.csv']).map((r) => r[1]));
  expect(cities.size).toBe(5);
  const days = new Set(rows(s['weather.csv']).map((r) => r[0]));
  expect(days.size).toBeGreaterThanOrEqual(730);
});

test('samples.json lists 3 datasets with 3 questions each', () => {
  const list = JSON.parse(generateSamples(42)['samples.json']);
  expect(list.map((d: { id: string }) => d.id)).toEqual(['sales', 'saas_metrics', 'weather']);
  for (const d of list) {
    expect(d.file).toBe(`${d.id}.csv`);
    expect(d.title.length).toBeGreaterThan(0);
    expect(d.questions).toHaveLength(3);
  }
});
