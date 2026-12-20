import type { Row } from './types';

export type ColumnStats = { name: string; type: string; nullPct: number; min?: string; max?: string; top?: string[] };

export const quoteIdent = (name: string) => `"${name.replace(/"/g, '""')}"`;

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function summarizeSchema(cols: ColumnStats[], sample: Row[], rowCount: number): string {
  const lines = [`Table data: ${rowCount} rows, ${cols.length} columns.`, 'Columns:'];
  for (const c of cols) {
    const parts = [`- ${quoteIdent(c.name)} ${c.type}`, `nulls ${Math.round(c.nullPct * 10) / 10}%`];
    if (c.top?.length) parts.push(`top values: ${c.top.join(', ')}`);
    else if (c.min !== undefined && c.max !== undefined) parts.push(`min ${c.min}`, `max ${c.max}`);
    lines.push(parts.join(', '));
  }
  const rows = sample.slice(0, 5);
  lines.push(`Sample rows (${rows.length}):`, cols.map((c) => csvCell(c.name)).join(','));
  for (const r of rows) lines.push(cols.map((c) => csvCell(r[c.name])).join(','));
  return lines.join('\n');
}
