import { test, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ResultTable } from './ResultTable';

test('rounds float noise for display only', () => {
  const { container } = render(<ResultTable maxRows={5} result={{ columns: ['v'], rows: [{ v: 2506421.0999999996 }, { v: 3 }, { v: null }], rowCount: 3 }} />);
  const cells = [...container.querySelectorAll('td')].map((td) => td.textContent);
  expect(cells).toEqual(['2506421.1', '3', '']);
});
