# AI Data Analyst Agent — Design

Date: 2026-12-20
Status: draft, awaiting approval

## 1. Intent and why

A public website where a visitor uploads a CSV (or picks a sample dataset, or later a demo
database), asks a question in plain English, and gets back an answer plus the SQL, the Python
analysis and a chart the agent produced along the way.

It is a **portfolio piece**. Its job is to show, in one click, that the author can build an AI
agent with tool calling, code execution and data analysis. Success = a recruiter opens the link,
clicks a sample dataset, asks a question, and within ~30 seconds watches the agent plan, run SQL,
run Python, draw a chart and explain the result, with every step visible.

Hard constraint from the owner: **it must cost $0 to run.**

The idea comes from a diagram the owner shared. Its flow, all of which this design covers:
User question → Agent orchestrator (plans steps, may re-analyze) → three tools: Query database
(SQL), Run code (stats, transforms, models), Generate chart (plots and tables) → Interpret results
(finds patterns, checks numbers) → Answer + visualization. Nothing else (no web search, memory,
export) is in the diagram.

## 2. Goals, non-goals, anti-goals

**Goals**
- Upload a CSV (up to 50 MB) or pick one of 3 bundled sample datasets.
- Ask questions in plain English; the agent loops over tools: run SQL, run Python, make chart.
- Every step is visible: plan text, SQL, Python code, outputs, chart, final answer.
- The agent may re-analyze (e.g. a number looks wrong) within a step budget.
- Works with no setup for the visitor (free model through our proxy), with an optional
  "use my own key" for visitors who hit the free limit.
- Phase 2: a read-only **demo Postgres database** (Supabase) as a second data source, to show
  the "query database" path of the diagram for real.

**Non-goals (for now)**
- Accounts, sign-in, saved history across visits.
- Connecting visitors' own databases (would mean storing strangers' credentials).
- Multiple CSVs joined together, Excel files, very large data (>50 MB).
- Mobile-first layout (must work on mobile, but desktop is the showcase).

**Anti-goals (failure even if it "works")**
- Any running cost, or any way a stranger can run up a bill.
- The site's API key leaking, or the proxy being usable as a free general-purpose Gemini proxy.
- The agent looping forever, or the page freezing while Python runs.
- Showing confident answers with no visible work.

## 3. Constraints

- **$0:** free static hosting, Supabase Free plan, Gemini API free tier.
- **Gemini free tier** (checked 2026-12-20, figures vary by source and by project — read the real
  numbers in Google AI Studio): Flash reportedly ~5 RPM / ~20 requests per day, Flash-Lite
  ~15 RPM / ~500 requests per day. One question uses ~3–8 model requests. So the default model is
  the **Flash-Lite** tier, and the model id is a config value. Free-tier prompts may be used by
  Google to improve products → the site must say "don't upload private data".
- **Supabase Free:** 500k Edge Function invocations/month, 2 s CPU per request (waiting on the
  network doesn't count), 150 s wall clock. Free projects **pause after ~1 week of low database
  activity** → a scheduled weekly ping is needed.
- **Browser runtime:** all SQL/Python/chart work runs in the visitor's browser. Pyodide is
  single-threaded and ~10–20 MB to download with pandas → load lazily, in a Web Worker.
- The owner does not write the code; Claude builds it. The owner needs: a GitHub account,
  a Google AI Studio API key, a Supabase project. The plan lists these as manual steps.

## 4. Approaches considered

| | A. Everything in the browser + tiny proxy (chosen) | B. Python backend (FastAPI on a free host) | C. Hosted sandbox service (E2B etc.) |
|---|---|---|---|
| Where code runs | Visitor's browser (DuckDB-WASM, Pyodide) | Our server | Third-party sandbox |
| Cost | $0 | Free hosts sleep / have tiny limits; running strangers' code on it is unsafe | Free credits run out → costs money |
| Safety | Browser tab is the sandbox; only the visitor's machine is at risk | Needs our own sandboxing | Good |
| Data privacy | File never leaves the browser (except what goes to the model) | File uploaded to us | File uploaded to them |

**Chosen: A** — the only option that is both $0 and safe to open to strangers. B and C fail the
$0 rule or the safety rule. Choice made by Claude (owner handed over the how: "use what is free").

## 5. The design

### 5.1 Stack (Claude's calls)
- **Frontend:** Vite + React + TypeScript + Tailwind CSS. Recognizable on a portfolio.
- **SQL engine:** `@duckdb/duckdb-wasm` in the browser. The dataset is a table named `data`.
- **Python:** Pyodide (from its CDN) in a dedicated Web Worker, with pandas + numpy (+ scipy on demand).
  Loaded only the first time the agent calls `run_python`.
- **Charts:** Vega-Lite via `vega-embed`. The model writes a chart *spec* (JSON), never chart code.
- **Model:** Gemini via its **OpenAI-compatible chat completions endpoint** with function calling.
  Default model: the free Flash-Lite model (id in config).
- **Proxy + rate limit:** one Supabase Edge Function `llm-proxy` + one Postgres table.
- **Hosting:** GitHub Pages, deployed by GitHub Actions, from a **new standalone repo**
  `ai-data-analyst` → `https://<github-user>.github.io/ai-data-analyst/` (Vite `base` =
  `/ai-data-analyst/`). The site origin is one config value used by the proxy's CORS allow-list.
  The owner can link it from any portfolio later.
- **Data sources are pluggable from day one:** `run_sql` calls a `DataSource` with
  `{ describe(), query(sql) }`. Phase 1 ships `DuckDbSource`; Phase 2 adds `PostgresDemoSource`.
- **Tests:** Vitest (unit), Playwright (one end-to-end smoke test with a fake model).

### 5.2 What the visitor sees
```
┌────────────────────────────────────────────────┐
│ AI Data Analyst            [⚙ Use my own key] │
│ [ Upload CSV ]  or  [ Try a sample dataset ▾ ] │
│ sales.csv · 12,400 rows · 8 columns (preview)  │
├────────────────────────────────────────────────┤
│ Ask: "Which region grew fastest last year?" ➤ │
│ (3 suggested questions per sample dataset)     │
├────────────────────────────────────────────────┤
│ ▸ Plan: compare yearly sales by region         │
│ ▸ SQL      SELECT region, year, SUM(...)  [show]│
│ ▸ Python   growth % per region            [show]│
│ ▸ Chart    (rendered Vega-Lite chart)           │
│ Answer: West grew fastest (+34%), mainly Q4.   │
└────────────────────────────────────────────────┘
Footer: "Free model — don't upload private data. Free questions left today: 7"
```
- Steps stream in one by one as the agent works (each tool call is one card).
- Each card shows the code and a result preview (first 20 rows / stdout), collapsible.
- Errors from SQL/Python are shown in the card; the agent sees them and may retry.
- A follow-up question keeps the conversation (same dataset, prior steps in context).

### 5.3 The agent loop (runs in the browser)
1. On dataset load: DuckDB builds table `data`; the app computes a **schema summary**
   (column names, types, null %, min/max or top values, 5 sample rows) — this, not the file,
   goes to the model.
2. System prompt: role, the schema summary, tool rules, "check your numbers before answering",
   "answer in ≤ 5 sentences and cite the numbers".
3. Loop, **max 8 model calls per question**:
   - send messages + tools → model returns either tool calls or text.
   - execute each tool call, append a truncated result, continue.
   - stop on `final_answer`, on plain text, or when the budget is hit (then force one last call
     with tools disabled asking for the best answer so far).
4. Tools:
   - `run_sql(query)` → DuckDB on `data`. Returns column names, row count, first 50 rows.
     The full result is kept as `last_result`.
   - `run_python(code)` → Pyodide worker with `df` (whole dataset) and `last_result` (pandas
     DataFrames). Returns stdout + the repr of the last expression, truncated to 4 KB.
     **30 s timeout**: on timeout the worker is terminated and recreated.
     Python can set `result = <DataFrame>` to make that the new `last_result`.
   - `make_chart(spec, title)` → Vega-Lite spec; the app injects `last_result` as the data
     (the model never sends data rows). Any `data.url` in the spec is stripped.
   - `final_answer(text)` → ends the loop; rendered as plain text / safe markdown (no raw HTML).
5. Data passed to Pyodide as CSV text written to its virtual filesystem (pyarrow is not
   reliably available in Pyodide).

### 5.4 The proxy (`llm-proxy` Supabase Edge Function)
- Accepts only POST from the site's origin (CORS allow-list), body ≤ 200 KB.
- Forces the model id, a `max_tokens` cap, and the fixed Google endpoint — the client cannot
  choose the model or the URL, so the proxy is useless as a general free proxy.
- Rate limits, both checked atomically in one SQL function:
  - per visitor: **30 model calls/day** (≈ 5 questions), keyed by SHA-256(IP + daily secret salt);
    raw IPs are never stored.
  - global: **400 model calls/day** (under the ~500 free-tier daily limit).
- Over a limit → HTTP 429 with `{ reason: "visitor" | "global" }`; the UI explains it and offers
  "use my own key".
- Google returns 429 (free quota) → passed through as `reason: "upstream"`.
- Gemini key stored as a Supabase secret, never in the frontend.

### 5.5 "Use my own key"
- The visitor pastes a Gemini API key; calls then go **straight from the browser to Google**,
  skipping the proxy and its limits. Same request format, different base URL + key.
- Stored in `sessionStorage` by default; "remember on this device" checkbox → `localStorage`.
- Python runs in a Web Worker, which has no access to `localStorage`/`sessionStorage`, so
  model-written code cannot read the key.

### 5.6 Phase 2 — demo database (Supabase Postgres)
- A `demo` schema with 3 related tables (e.g. customers, orders, products), synthetic data.
- Postgres role `analyst_readonly`: `SELECT` on `demo` only, `statement_timeout = 5s`.
- Edge Function `demo-sql`: runs one statement as that role inside a read-only transaction,
  returns ≤ 500 rows. Same per-visitor rate limit table (separate counter).
- In the UI, "Demo database (Postgres)" is a data source; `run_sql` goes to `demo-sql` and the
  system prompt gets the schema of the 3 tables. Python/chart tools work on `last_result`.

### 5.7 Keeping it free and alive
- A GitHub Actions workflow runs weekly and calls a tiny `keepalive` SQL (via the Supabase REST
  API with the anon key) so the free project is not paused.
- The site still loads when Supabase is paused or the quota is gone: the visitor sees the
  reason and the "use my own key" option.

### 5.8 Sample datasets
- 3 synthetic CSVs generated by a script in the repo (no licensing questions):
  `sales.csv` (orders by date/region/product), `saas_metrics.csv` (monthly signups, churn, MRR),
  `weather.csv` (daily temperature/rain for 5 cities). Each ≤ 2 MB, with 3 suggested questions
  that exercise SQL, Python and a chart.

## 6. Decided by the owner
- Public website; must cost **$0**; portfolio piece.
- Free model by default, plus visitors may bring their own key.
- CSV first; database later; Supabase is fine to use.
- Claude builds it; plan first.

## 7. Claude's calls (owner can override)
- Approach A (all in browser), the stack in 5.1, GitHub Pages hosting.
- Gemini Flash-Lite as default model; OpenAI-compatible endpoint.
- Limits: 50 MB CSV, 8 model calls/question, 30 s Python timeout, 30 calls/visitor/day,
  400 calls/day globally.
- Demo database = Phase 2, synthetic data, **included in the build plan** as its own milestone
  after Phase 1 is live (owner asked for "everything we need"). The rate-limit table has a
  `kind` column (`llm` | `demo_sql`) from the start so Phase 2 needs no migration rework.
- New standalone repo + GitHub Pages project site (no existing portfolio repo is touched).
- "Use my own key" assumes Google's API accepts direct browser calls; the plan verifies this
  first. If it doesn't, own-key calls go through the proxy with the key in a header, skipping
  the limits.
- No accounts, no saved history.

## 8. Left to the builder
- Exact component structure, styling details, copy text.
- Exact system prompt wording (must cover the rules in 5.3).
- Exact current Gemini model id (read from Google AI Studio at build time).
