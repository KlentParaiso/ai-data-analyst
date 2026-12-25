import { CONFIG } from '../config';
import type { DataSource, QueryResult } from '../data/types';
import type { PythonResult, PythonRunner } from '../python/pythonRunner';
import { LimitError, type ToolCall, type ToolDef } from '../llm/types';
import { prepareSpec } from '../chart/prepareSpec';
import { cutBytes, parseCsv, toCsv, toModelTable } from './truncate';

export type AnswerParts = { headline: string; keyNumbers?: string; points: string[] };

export type Step =
  | { kind: 'thinking'; text: string }
  | { kind: 'sql'; query: string; result?: QueryResult; error?: string }
  | { kind: 'python'; code: string; output?: string; error?: string }
  | { kind: 'chart'; title: string; spec?: object; truncated?: boolean; error?: string }
  /** parts is missing when the AI replied with plain text. */
  | { kind: 'answer'; text: string; parts?: AnswerParts }
  | { kind: 'error'; text: string };

export type ToolOutcome = { forModel: string; step: Step; final?: string };
export interface Toolbox { defs: ToolDef[]; execute(call: ToolCall): Promise<ToolOutcome> }

const fn = (name: string, description: string, properties: object, required: string[]): ToolDef => ({
  type: 'function',
  function: { name, description, parameters: { type: 'object', properties, required } },
});

const DEFS: ToolDef[] = [
  fn('run_sql', 'Run one SQL query on the data described in the system prompt. Returns the row count and the first 50 rows. The full result becomes last_result.',
    { query: { type: 'string', description: 'One DuckDB SQL statement.' } }, ['query']),
  fn('run_python', 'Run Python (pandas as pd, numpy as np). df is the whole dataset and last_result is the latest result, both pandas DataFrames (either may be None). Print what you need. Assign result = <DataFrame> to make it the data for the next chart.',
    { code: { type: 'string', description: 'Python code.' } }, ['code']),
  fn('make_chart', 'Draw a chart of last_result. Give a Vega-Lite spec WITHOUT data; the app supplies last_result as the data. Use field names from last_result.',
    { title: { type: 'string' }, spec: { type: 'object', description: 'Vega-Lite spec without a data property.' } }, ['title', 'spec']),
  fn('final_answer', 'Give the final answer to the user, in plain language with numbers rounded for reading. Ends the analysis.',
    {
      headline: { type: 'string', description: 'One short sentence that answers the question, at most 12 words. Leave details for the points.' },
      key_numbers: { type: 'string', description: 'The key numbers in one short line. Use → only for a change over time, for example "$799K in 2023 → $1.34M in 2025". To compare things, for example "Seattle 3,579 mm · Miami 2,656 mm".' },
      points: { type: 'array', items: { type: 'string' }, description: 'Up to 3 short points that add to the headline without repeating it.' },
    }, ['headline']),
];

const REQUIRED: Record<string, [string, string][]> = {
  run_sql: [['query', 'string']], run_python: [['code', 'string']],
  make_chart: [['title', 'string']], final_answer: [['headline', 'string']],
};

/** Models send a list as an array, as JSON text or as lines with bullets; all become clean lines of text. */
function toLines(v: unknown): string[] {
  let list = v;
  if (typeof v === 'string') {
    try { list = JSON.parse(v); } catch { /* ordinary text */ }
    if (!Array.isArray(list)) list = v.split('\n');
  }
  if (!Array.isArray(list)) return [];
  return list.filter((x) => typeof x === 'string').map((x) => x.replace(/^\s*[-•*]\s+/, '').trim()).filter(Boolean);
}

export function createToolbox(deps: { source: DataSource; python: PythonRunner }): Toolbox {
  let lastResult: QueryResult | null = null;
  let dfCsv: Promise<string | null> | null = null;

  const handlers: Record<string, (a: Record<string, unknown>) => Promise<ToolOutcome>> = {
    async run_sql({ query }) {
      const q = String(query);
      try {
        const result = await deps.source.query(q);
        lastResult = result;
        return { forModel: toModelTable(result, CONFIG.rowsToModel), step: { kind: 'sql', query: q, result } };
      } catch (e) {
        if (e instanceof LimitError) throw e; // out of free queries: end the question, like the AI's own limit
        const msg = (e as Error).message;
        return { forModel: `SQL error: ${msg}`, step: { kind: 'sql', query: q, error: msg } };
      }
    },
    async run_python({ code }) {
      const c = String(code);
      let r: PythonResult;
      try {
        dfCsv ??= deps.source.fullTableCsv();
        r = await deps.python.run(c, { dfCsv: await dfCsv, lastResultCsv: lastResult ? toCsv(lastResult) : null });
      } catch (e) {
        dfCsv = null; // try loading the table again next time
        const error = (e as Error).message;
        return { forModel: `Python error:\n${error}`, step: { kind: 'python', code: c, error } };
      }
      if (r.resultCsv) {
        const all = parseCsv(r.resultCsv);
        const max = CONFIG.maxResultRows;
        lastResult = all.rowCount > max ? { ...all, rows: all.rows.slice(0, max), rowCount: max, truncated: true } : all;
      }
      const output = [r.stdout.trimEnd(), r.value !== null ? `Value: ${r.value}` : ''].filter(Boolean).join('\n');
      const forModel = r.ok
        ? cutBytes(output || '(no output)', CONFIG.pythonOutputMaxBytes) + (r.resultCsv ? `\nresult set: ${lastResult!.truncated ? 'more than ' : ''}${lastResult!.rowCount} rows` : '')
        : cutBytes(`Python error:\n${r.error}\n${output}`, CONFIG.pythonOutputMaxBytes);
      return { forModel, step: { kind: 'python', code: c, output, error: r.ok ? undefined : r.error ?? 'Python error' } };
    },
    async make_chart({ title, spec }) {
      const t = String(title);
      if (!lastResult) {
        const error = 'No data yet: run_sql or run_python first.';
        return { forModel: error, step: { kind: 'chart', title: t, error } };
      }
      try {
        let parsed = spec;
        if (typeof spec === 'string') {
          // models often send nested JSON as a string
          try { parsed = JSON.parse(spec); } catch { parsed = null; }
        }
        const p = prepareSpec(parsed, lastResult.rows);
        const note = p.truncated ? ` (only the first ${CONFIG.chartMaxPoints} rows are shown)` : '';
        return { forModel: `Chart "${t}" drawn from ${lastResult.rowCount} rows${note}.`, step: { kind: 'chart', title: t, spec: p.spec, truncated: p.truncated } };
      } catch (e) {
        const error = (e as Error).message;
        return { forModel: `Chart error: ${error}`, step: { kind: 'chart', title: t, error } };
      }
    },
    async final_answer({ headline, key_numbers, points }) {
      const keyNumbers = toLines(key_numbers).join(' · ');
      const parts: AnswerParts = {
        headline: String(headline).trim(),
        ...(keyNumbers && { keyNumbers }),
        points: toLines(points).slice(0, 3),
      };
      const text = [parts.headline, keyNumbers, ...parts.points.map((p) => `• ${p}`)].filter(Boolean).join('\n');
      return { forModel: 'Done.', step: { kind: 'answer', text, ...(parts.headline && { parts }) }, final: text };
    },
  };

  return {
    defs: DEFS,
    async execute(call) {
      const name = call.function.name;
      const handler = handlers[name];
      if (!handler) {
        const text = `Unknown tool ${name}. Use one of: ${DEFS.map((d) => d.function.name).join(', ')}.`;
        return { forModel: text, step: { kind: 'error', text } };
      }
      let args: Record<string, unknown>;
      try {
        args = JSON.parse(call.function.arguments || '{}');
      } catch {
        args = null as never;
      }
      const missing = !args || typeof args !== 'object'
        ? 'arguments are not a JSON object'
        : REQUIRED[name].filter(([k, t]) => typeof args[k] !== t || args[k] === null).map(([k, t]) => `${k} (${t})`).join(', ');
      if (missing) {
        const text = `Invalid arguments for ${name}: expected ${missing}.`;
        return { forModel: text, step: { kind: 'error', text } };
      }
      return handler(args);
    },
  };
}
