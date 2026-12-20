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
