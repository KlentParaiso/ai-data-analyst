import type { Row } from './types';
import { cutBytes } from '../agent/truncate';

export type ColumnStats = { name: string; type: string; nullPct: number; min?: string; max?: string; top?: string[] };

export const quoteIdent = (name: string) => `"${name.replace(/"/g, '""')}"`;

// Keeps the summary small enough for every request, even for very wide files or huge cells.
const MAX_COLS = 120;
const MAX_SAMPLE_COLS = 25;
const MAX_VALUE = 60;
const MAX_TOTAL = 39_000;
const clip = (s: string) => (s.length > MAX_VALUE ? `${s.slice(0, MAX_VALUE)}…` : s);

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : clip(String(v));
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function summarizeSchema(cols: ColumnStats[], sample: Row[], rowCount: number): string {
  const lines = [`Table data: ${rowCount} rows, ${cols.length} columns.`];
  // Said first, so the final size cut can never drop it.
  if (cols.length > MAX_COLS) {
    lines.push(`Only the first ${MAX_COLS} columns are listed; ${cols.length - MAX_COLS} more columns exist. List them with: SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'data'`);
  }
  lines.push('Columns:');
  for (const c of cols.slice(0, MAX_COLS)) {
    const parts = [`- ${quoteIdent(c.name)} ${c.type}`, `nulls ${Math.round(c.nullPct * 10) / 10}%`];
    if (c.top?.length) parts.push(`top values: ${c.top.map(clip).join(', ')}`);
    else if (c.min !== undefined && c.max !== undefined) parts.push(`min ${clip(c.min)}`, `max ${clip(c.max)}`);
    lines.push(parts.join(', '));
  }
  const shown = cols.slice(0, MAX_SAMPLE_COLS);
  const rows = sample.slice(0, 5);
  lines.push(`Sample rows (${rows.length})${cols.length > shown.length ? `, first ${shown.length} columns` : ''}:`, shown.map((c) => csvCell(c.name)).join(','));
  for (const r of rows) lines.push(shown.map((c) => csvCell(r[c.name])).join(','));
  return cutBytes(lines.join('\n'), MAX_TOTAL);
}
