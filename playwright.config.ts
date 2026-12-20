import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 180_000,
  use: { baseURL: 'http://localhost:5174/ai-data-analyst/' },
  webServer: {
    command: 'npx vite --port 5174 --strictPort --mode e2e',
    url: 'http://localhost:5174/ai-data-analyst/',
    reuseExistingServer: false,
    env: { VITE_PROXY_URL: 'https://proxy.test/functions/v1/llm-proxy', VITE_GEMINI_MODEL: 'test-model' },
  },
});
