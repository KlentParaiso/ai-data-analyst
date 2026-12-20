import { test, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ResultTable } from './ResultTable';

test('rounds float noise and groups big numbers, for display only', () => {
  const { container } = render(<ResultTable maxRows={9} result={{ columns: ['v'], rows: [{ v: 2506421.0999999996 }, { v: 3 }, { v: null }, { v: 2023 }, { v: 0.123456 }], rowCount: 5 }} />);
  const cells = [...container.querySelectorAll('td')].map((td) => td.textContent);
  expect(cells).toEqual(['2,506,421.1', '3', '', '2023', '0.1235']);
});
