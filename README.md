# AI Data Analyst

Upload a spreadsheet, ask a question in plain English, and an AI agent works out the answer: it writes SQL, runs Python, draws a chart, checks its numbers and explains what it found. Every step is shown, so you can check the work.

**Live:** https://klentparaiso.github.io/ai-data-analyst/

It runs almost entirely in your browser and costs nothing to run.

![A real question on the live site: SQL, then Python, then a chart, then the answer](docs/screenshot.png)

## How it works

```
 Your browser                                                  Server
 ┌──────────────────────────────────────────────┐
 │  CSV ──▶ DuckDB (SQL, WebAssembly)            │
 │          Pyodide (Python + pandas, a worker)  │
 │          Vega-Lite (charts)                   │
 │                    ▲                          │
 │                    │ tool calls               │
 │           Agent loop (up to 8 model calls) ───┼──▶ Supabase Edge Function ──▶ Gemini
 │                                               │    (hides the key, daily limits)
 │           …or your own Gemini key ────────────┼──────────────────────────────▶ Gemini
 └──────────────────────────────────────────────┘
```

1. The model sees your question and a short summary of the table: column names, types, a few sample rows.
2. It calls tools: `run_sql`, `run_python`, `make_chart` and `final_answer`. Each result goes back to the model, which can look again, re-check or change course.
3. After at most 8 model calls it must answer. The answer is shown as plain text, with every step above it.

**Demo database (Postgres).** Besides CSV files, you can pick a demo shop database with three related tables (customers, products, orders) on Supabase. Then `run_sql` goes to a second Edge Function, `demo-sql`, which runs one `SELECT` at a time in a read-only transaction, logged in as a role that can read only those three tables, with a 5 s time limit and 500 rows per result. That role's random password is created inside the database by the migration, so it never appears in code or settings.

## How it stays free and safe

- **No paid services.** GitHub Pages hosting, a Supabase free project and a Gemini key from a Google project with no billing account. When a free limit is reached, requests are refused; nothing is charged.
- **Daily limits** in the proxy: 30 AI calls per visitor and 400 overall, checked in one Postgres function. Visitors are counted by a salted daily hash of their IP, never the IP itself.
- **Your file stays in your browser.** Only column names, sample rows and step results go to the model.
- **Prompt-injection hardening.** A malicious cell could try to make the AI send data elsewhere. A Content Security Policy limits the page and its workers to this site, Google's API and the Python package CDN; Python has no network access beyond its own packages; charts cannot load URLs or links; the AI queries a read-only view.
- **Demo database is read-only three ways:** a read-only transaction, a role with only `SELECT` on the demo tables, and one statement per request. It has its own daily limit: 100 queries per visitor, 2,000 overall.
- **Limits on runaway work.** SQL stops after 30 s and 100,000 rows, Python after 30 s, charts at 5,000 points.

## Run it locally

```bash
npm install
npm run samples          # regenerate the sample datasets
cp .env.example .env.local   # set VITE_PROXY_URL, or leave it empty and use your own key in the app
npm run dev
```

## Tests

```bash
npm run test:unit        # logic, UI and the quota SQL (in-memory Postgres)
npm run test:browser     # DuckDB and Pyodide in a real browser
npm run test:e2e         # the production build with a fake model, incl. data-leak attempts
npm run test:functions   # the Supabase proxy (Deno)
npm run test:stress      # on demand: 45 MB and 1,000-column files
```

## Built with

React 19, TypeScript, Vite, Tailwind CSS, DuckDB-WASM, Pyodide, Vega-Lite, Supabase (Postgres + Edge Functions), Google Gemini, Vitest and Playwright.
