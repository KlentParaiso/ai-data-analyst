import { test, expect } from 'vitest';
import { CONFIG } from './config';

test('limits match the spec', () => {
  expect(CONFIG.maxCsvBytes).toBe(50 * 1024 * 1024);
  expect(CONFIG.maxModelCalls).toBe(8);
  expect(CONFIG.pythonTimeoutMs).toBe(30_000);
  expect(CONFIG.rowsToModel).toBe(50);
  expect(CONFIG.rowsInPreview).toBe(20);
  expect(CONFIG.pythonOutputMaxBytes).toBe(4096);
  expect(CONFIG.chartMaxPoints).toBe(5000);
  expect(CONFIG.geminiBaseUrl).toBe('https://generativelanguage.googleapis.com/v1beta/openai');
});
