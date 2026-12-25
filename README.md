# AI Data Analyst

**Ask questions about your spreadsheet in plain English. Get an answer, a chart, and every step the AI took to get there.**

### ▶ [Try it in your browser](https://klentparaiso.github.io/ai-data-analyst/)

Free. No sign-up, nothing to install, no coding needed.

![The app answering "Which city is the rainiest, and by how much?" The headline says Seattle is the rainiest city, with 3,579 mm of rain. Below it are the key numbers, a bar chart of five cities, and two short points, one saying Seattle got 923 mm more rain than Miami.](docs/screenshot.png)

**On this page:** [How to use it](#how-to-use-it) · [Common questions](#common-questions) · [For developers](#for-developers)

## How to use it

1. **Open the [website](https://klentparaiso.github.io/ai-data-analyst/).**
2. **Pick your data.** Upload a CSV file, or click one of the examples. A CSV is a simple spreadsheet file:
   - In Excel: File → Save As → CSV.
   - In Google Sheets: File → Download → CSV.
3. **Ask a question,** the way you would ask a person.
4. **Read the answer.** Click "See how it got this" to check the steps.

Some questions to try with the examples:

- *Which region grew fastest from 2023 to 2025?*
- *Which city is the rainiest, and by how much?*
- *Which country brings in the most revenue?*

## Common questions

**Is it really free?**
Yes. Each visitor gets 30 free AI requests a day. One question uses a few of them, never more than 8 unless the AI is busy and the site has to try again. If you run out, come back tomorrow or add your own free Google Gemini key.

**What happens to my file?**
Your file stays on your computer and is not uploaded. The AI does see parts of it: the column names, some example values, and the results of each step. Google may use what the free AI receives to improve its products, so **please don't use private or personal data**.

**Can it be wrong?**
Yes. Like any AI, it can misunderstand a question. That is why it shows every step. Check anything important before you rely on it.

**What if it gets stuck?**
Press **Stop** and ask in a different way. Short questions about one thing work best.

**How big can my file be?**
Up to 50 MB.

---

## For developers

An AI agent with four tools: `run_sql`, `run_python`, `make_chart` and `final_answer`. The model picks a tool, sees the result, then decides what to do next. It must answer within 8 model calls.

**Built with:** React 19, TypeScript, Vite, Tailwind CSS, DuckDB-WASM, Pyodide, Vega-Lite, Supabase (Postgres and Edge Functions), Google Gemini, Vitest and Playwright.

### How it works

```mermaid
flowchart TD
    Q["Your question + a summary of the data"] --> A["Agent loop, in your browser"]
    A <-->|"asks what to do next"| P["llm-proxy on Supabase<br/>hides the key, daily limits"]
    P <--> G["Google Gemini"]
    A <-->|"CSV files"| D["DuckDB and Pyodide, in your browser"]
    A <-->|"demo database"| S["demo-sql on Supabase<br/>read-only Postgres"]
    A --> R["Answer, charts and every step"]
```

- **CSV files** are queried in the browser: SQL in DuckDB, Python in Pyodide. No server ever receives the file.
- **The demo database** is a made-up shop with three linked tables in Postgres. Its SQL runs on the server.
- **With your own Gemini key,** requests go straight from your browser to Google and skip the proxy.

### Security

The AI writes code, and a spreadsheet could contain text that tries to trick it. So the code it writes is limited in what it can reach:

- **Network:** a Content Security Policy only allows this site, its Supabase functions, the Gemini API and the Pyodide download server. Python cannot make other web requests, and charts cannot load URLs.
- **Uploaded data:** the AI queries a read-only view, so it cannot change or delete your rows.
- **Demo database:** one `SELECT` per request, in a read-only transaction, as a login that can read only the three demo tables.
- **AI key:** kept as a server secret and never sent to the browser.
- **Visitor counting:** uses a salted hash that changes every day. IP addresses are not stored.

<details>
<summary>All limits</summary>

| What | Limit |
|---|---|
| AI requests | 30 per visitor and 400 in total, per day |
| Demo database queries | 100 per visitor and 2,000 in total, per day |
| Uploaded file | 50 MB |
| SQL on a CSV | 30 seconds, 100,000 rows |
| SQL on the demo database | 5 seconds, 500 rows |
| Python | 30 seconds per run |
| Charts | 5,000 points |

</details>

### Run it locally

You need [Node.js](https://nodejs.org) 24 and a free [Gemini API key](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/KlentParaiso/ai-data-analyst.git
cd ai-data-analyst
npm install
cp .env.example .env.local
npm run dev
```

Open the address it prints, click **Use my own key** and paste your key. The free shared AI and the demo database only accept requests from the live website, so to use those locally you need your own Supabase project.

### Tests

Run `npx playwright install chromium` once first. All of these except the last two also run before every deployment.

| Command | What it checks |
|---|---|
| `npm run test:unit` | Logic, screens and database rules |
| `npm run test:browser` | DuckDB and Python in a real browser |
| `npm run test:e2e` | The finished site with a fake AI, including attempts to leak data |
| `npm run test:functions` | The two Supabase functions |
| `npm run test:stress` | Very large files |

### Where things are

| Folder | What is in it |
|---|---|
| `src/agent` | The agent loop, its tools and its instructions |
| `src/data` | CSV and Postgres data sources |
| `src/python`, `src/chart` | Running Python and drawing charts |
| `src/ui` | The parts of the page |
| `supabase` | Database setup and server functions |

---

Made by [KlentParaiso](https://github.com/KlentParaiso) with help from [Claude Code](https://claude.com/claude-code). Found a problem? [Open an issue](https://github.com/KlentParaiso/ai-data-analyst/issues).
