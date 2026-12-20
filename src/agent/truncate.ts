import type { QueryResult, Row } from '../data/types';

const MAX_CELL = 200;

const cell = (v: unknown, max = Infinity) => {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (s.length > max) s = s.slice(0, max) + '…';
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const toLines = (columns: string[], rows: Row[], maxCell?: number) =>
  [columns.map((c) => cell(c)).join(','), ...rows.map((r) => columns.map((c) => cell(r[c], maxCell)).join(','))];

export function toCsv(r: QueryResult): string {
  return toLines(r.columns, r.rows).join('\n') + '\n';
}

export function cutBytes(s: string, max: number): string {
  return s.length <= max ? s : s.slice(0, max) + '…[truncated]';
}

export function toModelTable(r: QueryResult, maxRows: number): string {
  const shown = Math.min(maxRows, r.rows.length);
  const count = r.truncated ? `more than ${r.rowCount} rows (cut off at ${r.rowCount})` : `${r.rowCount} rows`;
  const head = r.rowCount > shown ? `${count}, showing first ${shown}` : count;
  return cutBytes([head, ...toLines(r.columns, r.rows.slice(0, shown), MAX_CELL)].join('\n'), 8000);
}

/** RFC 4180 CSV → rows; numeric-looking cells become numbers, empty cells null. */
export function parseCsv(text: string): QueryResult {
  const records: string[][] = [];
  let field = '';
  let record: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { record.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      record.push(field); records.push(record); record = []; field = '';
    } else field += ch;
  }
  if (field !== '' || record.length) { record.push(field); records.push(record); }
  const [columns = [], ...body] = records;
  const rows = body.map((rec) => {
    const row: Row = {};
    columns.forEach((c, i) => {
      const v = rec[i] ?? '';
      row[c] = v === '' ? null : v.trim() !== '' && !isNaN(Number(v)) ? Number(v) : v;
    });
    return row;
  });
  return { columns, rows, rowCount: rows.length };
}
