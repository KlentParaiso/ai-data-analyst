import { test, expect, beforeEach } from 'vitest';
import { getUserKey, setUserKey, clearUserKey } from './keyStore';

beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });

test('session storage by default', () => {
  setUserKey('k', false);
  expect(getUserKey()).toBe('k');
  expect(localStorage.length).toBe(0);
});

test('local storage when remembered', () => {
  setUserKey('k', true);
  expect(localStorage.length).toBe(1);
  expect(sessionStorage.length).toBe(0);
  expect(getUserKey()).toBe('k');
});

test('clear removes both', () => {
  setUserKey('a', true);
  setUserKey('b', false);
  clearUserKey();
  expect(getUserKey()).toBeNull();
});

test('blank keys are not stored', () => {
  setUserKey('   ', false);
  expect(getUserKey()).toBeNull();
});
