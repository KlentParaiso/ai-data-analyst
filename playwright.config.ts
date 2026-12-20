import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 180_000,
  use: { baseURL: 'http://localhost:5173/ai-data-analyst/' },
  webServer: {
    command: 'npx vite --port 5173 --strictPort',
    url: 'http://localhost:5173/ai-data-analyst/',
    reuseExistingServer: true,
    env: { VITE_PROXY_URL: 'https://proxy.test/functions/v1/llm-proxy', VITE_GEMINI_MODEL: 'test-model' },
  },
});
