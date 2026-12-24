import { test, expect } from 'vitest';
import { render } from '@testing-library/react';
import { AnswerView } from './AnswerView';

const evil = '<img src=x onerror=alert(1)> **West**';

test('AnswerView renders model text as text', () => {
  const plain = render(<AnswerView step={{ kind: 'answer', text: evil }} />).container;
  const parts = render(<AnswerView step={{ kind: 'answer', text: '', parts: { headline: evil, keyNumbers: evil, points: [evil] } }} />).container;
  expect(plain.querySelector('img') ?? parts.querySelector('img')).toBeNull();
  expect(plain.textContent).toBe(evil);
  expect(parts.textContent).toBe(evil.repeat(3));
});

test('AnswerView leaves out parts the AI did not send', () => {
  const { container } = render(<AnswerView step={{ kind: 'answer', text: 'H', parts: { headline: 'H', points: [] } }} />);
  expect(container.querySelector('ul, p, figure')).toBeNull();
  expect(container.textContent).toBe('H');
});
