import { test, expect } from 'vitest';
import { summarizeSchema } from './schemaSummary';

test('summarizeSchema quotes odd column names and includes stats', () => {
  const sample = Array.from({ length: 8 }, (_, i) => ({ 'unit price': i + 1, 'región': i % 2 ? 'East' : 'West' }));
  const text = summarizeSchema(
    [
      { name: 'unit price', type: 'DOUBLE', nullPct: 0, min: '1', max: '9' },
      { name: 'región', type: 'VARCHAR', nullPct: 12.5, top: ['West', 'East'] },
      { name: 'say "hi"', type: 'VARCHAR', nullPct: 0 },
    ],
    sample,
    12400,
  );
  expect(text).toContain('"unit price"');
  expect(text).toContain('DOUBLE');
  expect(text).toContain('min 1');
  expect(text).toContain('max 9');
  expect(text).toContain('"región"');
  expect(text).toContain('West');
  expect(text).toContain('12400 rows');
  expect(text).toContain('"say ""hi"""');
  const sampleLines = text.split('Sample rows')[1].trim().split('\n').slice(1);
  expect(sampleLines.length).toBe(5 + 1); // header + 5 rows
});

test('a very wide file with huge cells still gives a small summary', () => {
  const long = 'x'.repeat(100_000);
  const cols = Array.from({ length: 1000 }, (_, i) => ({ name: `col_${i}_${'n'.repeat(200)}`, type: 'VARCHAR', nullPct: 0, top: [long, long, long, long, long] }));
  const row = Object.fromEntries(cols.map((c) => [c.name, long]));
  const text = summarizeSchema(cols, [row, row, row, row, row], 10);
  expect(text.length).toBeLessThanOrEqual(40_000);
  expect(text).toContain('Table data: 10 rows, 1000 columns.');
  expect(text).toContain('more columns');
});
