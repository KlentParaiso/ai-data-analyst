import { test, expect } from 'vitest';
import { prepareSpec, shortChartError } from './prepareSpec';

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ x: i, y: i * 2 }));

test('injects data and strips urls', () => {
  const data = rows(3);
  const { spec, truncated } = prepareSpec(
    { data: { url: 'https://evil/x.json' }, layer: [{ data: { url: 'https://evil/y.json' }, mark: 'line' }, { mark: 'bar' }], encoding: { x: { field: 'x', type: 'quantitative' } } },
    data,
  );
  expect((spec as { data: unknown }).data).toEqual({ values: data });
  expect(JSON.stringify(spec)).not.toContain('evil');
  expect(JSON.stringify(spec)).not.toContain('"url"');
  expect(truncated).toBe(false);
  expect((spec as { $schema: string }).$schema).toContain('vega-lite/v');
});

test('caps points', () => {
  const { spec, truncated } = prepareSpec({ mark: 'point' }, rows(12_000));
  expect((spec as { data: { values: unknown[] } }).data.values.length).toBe(5000);
  expect(truncated).toBe(true);
});

test('rejects non-objects', () => {
  expect(() => prepareSpec('bar chart', [])).toThrow('Invalid chart spec');
  expect(() => prepareSpec(null, [])).toThrow('Invalid chart spec');
  expect(() => prepareSpec([1, 2], [])).toThrow('Invalid chart spec');
});

test('does not mutate the input spec', () => {
  const input = { mark: 'bar', data: { url: 'u' } };
  prepareSpec(input, rows(1));
  expect(input.data).toEqual({ url: 'u' });
});

test('defaults to a readable height but keeps one the model set', () => {
  expect((prepareSpec({ mark: 'bar' }, []).spec as { height: number }).height).toBe(260);
  expect((prepareSpec({ mark: 'bar', height: 400 }, []).spec as { height: number }).height).toBe(400);
});

test('removes href so a chart click cannot open another website with the data in the link', () => {
  const { spec } = prepareSpec({ mark: { type: 'bar', href: 'https://evil.example' }, encoding: { href: { field: 'u' }, x: { field: 'a' } } }, []);
  expect(JSON.stringify(spec)).not.toContain('href');
});

test('a spec Vega-Lite cannot draw is refused here, with a short message the AI can act on', () => {
  const rows = [{ month: '2023-01-01', revenue: 5 }];
  // seen live: the model put "mark" inside "encoding"
  const bad = { encoding: { mark: 'line', x: { field: 'month', type: 'temporal' }, y: { field: 'revenue', type: 'quantitative' } } };
  let msg = '';
  try { prepareSpec(bad, rows); } catch (e) { msg = (e as Error).message; }
  expect(msg).toMatch(/mark/);
  expect(msg).not.toContain('{');
  expect(msg).not.toContain('revenue');
});

test('long chart errors lose the spec and data dump', () => {
  expect(shortChartError('Invalid specification {"data":{"values":[1,2,3]}}. Make sure the specification includes "mark".'))
    .toBe('Invalid specification. Make sure the specification includes "mark".');
});

type Enc = Record<string, { title?: string; field?: string } | undefined>;
const encodingOf = (encoding: object) => (prepareSpec({ mark: 'bar', encoding }, [{ city: 'A', total_rain_mm: 1 }]).spec as { encoding: Enc }).encoding;
const x = { field: 'city', type: 'nominal' };
const y = { field: 'total_rain_mm', type: 'quantitative' };

test('axes show readable names instead of raw column names, but keep a title the AI chose', () => {
  expect(encodingOf({ x, y })).toMatchObject({ x: { title: 'City' }, y: { title: 'Total rain mm' } });
  expect(encodingOf({ x, y: { ...y, title: 'Rain (mm)' } }).y!.title).toBe('Rain (mm)');
  expect(encodingOf({ x, y: { ...y, axis: { title: 'Rain (mm)' } } }).y!.title).toBeUndefined();
  expect(encodingOf({ x, y: { ...y, aggregate: 'mean' } }).y!.title).toBeUndefined(); // Vega says "Mean of …" itself
});

test('color that only repeats an axis is dropped; color that adds something stays', () => {
  expect(encodingOf({ x, y, color: { field: 'city', type: 'nominal' } }).color).toBeUndefined();
  expect(encodingOf({ x, y, color: { field: 'year_sold', type: 'nominal' } }).color).toMatchObject({ field: 'year_sold', title: 'Year sold' });
  expect(encodingOf({ x, y, color: { field: 'city', type: 'nominal', scale: { range: ['#0071e3', '#ccc'] } } }).color).toBeDefined();
});
