export const CONFIG = {
  model: import.meta.env.VITE_GEMINI_MODEL ?? '',
  proxyUrl: import.meta.env.VITE_PROXY_URL ?? '',
  demoSqlUrl: (import.meta.env.VITE_PROXY_URL ?? '').replace(/llm-proxy$/, 'demo-sql'),
  geminiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
  maxCsvBytes: 50 * 1024 * 1024,
  maxModelCalls: 8,
  pythonTimeoutMs: 30_000, sqlTimeoutMs: 30_000, maxResultRows: 100_000,
  rowsToModel: 50,
  rowsInPreview: 20,
  pythonOutputMaxBytes: 4096,
  pythonPrintMaxChars: 20_000,
  chartMaxPoints: 5000,
} as const;
