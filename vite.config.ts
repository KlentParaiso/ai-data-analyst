import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Only these hosts can be reached. Workers are started from blob: URLs so they inherit this policy,
// which stops a prompt-injected SQL query, Python script or chart from sending data anywhere else.
const PYODIDE_CDN = 'https://cdn.jsdelivr.net/pyodide/';

function contentSecurityPolicy(proxyUrl: string): Plugin {
  const proxy = proxyUrl ? new URL(proxyUrl).origin : '';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval' ${PYODIDE_CDN}`, // eval: Vega expressions and Pyodide
    `connect-src 'self' ${proxy} https://generativelanguage.googleapis.com ${PYODIDE_CDN}`,
    "worker-src 'self' blob:",
    "img-src 'self' data: blob:",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build', // the dev server injects inline scripts
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }],
  };
}

export default defineConfig(({ mode }) => ({
  base: '/ai-data-analyst/',
  plugins: [react(), tailwindcss(), contentSecurityPolicy(loadEnv(mode, process.cwd()).VITE_PROXY_URL ?? '')],
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['pyodide', '@duckdb/duckdb-wasm'] },
}));
