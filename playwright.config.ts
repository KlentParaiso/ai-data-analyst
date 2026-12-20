import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 180_000,
  use: { baseURL: 'http://localhost:5174/ai-data-analyst/' },
  webServer: {
    // Tests run on the production build, so they cover the security policy visitors get.
    command: 'npx vite build --mode e2e --outDir dist-e2e && npx vite preview --outDir dist-e2e --port 5174 --strictPort',
    url: 'http://localhost:5174/ai-data-analyst/',
    reuseExistingServer: false,
    env: { VITE_PROXY_URL: 'https://proxy.test/functions/v1/llm-proxy', VITE_GEMINI_MODEL: 'test-model' },
  },
});
