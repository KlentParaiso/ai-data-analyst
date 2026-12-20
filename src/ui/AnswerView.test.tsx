import { test, expect } from 'vitest';
import { render } from '@testing-library/react';
import { AnswerView } from './AnswerView';

test('AnswerView renders model text as text', () => {
  const { container } = render(<AnswerView text={'<img src=x onerror=alert(1)> **West**'} />);
  expect(container.querySelector('img')).toBeNull();
  expect(container.textContent).toContain('<img');
});
