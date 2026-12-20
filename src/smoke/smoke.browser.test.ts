import { test, expect } from 'vitest';

test('runs in a real browser', () => {
  expect(typeof window.document.createElement).toBe('function');
  expect(navigator.userAgent).toContain('Chrome');
});
