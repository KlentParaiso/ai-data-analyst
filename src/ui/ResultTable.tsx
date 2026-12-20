import type { QueryResult } from '../data/types';

const show = (v: unknown) => (v === null || v === undefined ? '' : typeof v === 'number' && !Number.isInteger(v) ? String(Number(v.toFixed(4))) : String(v));

export function ResultTable({ result, maxRows }: { result: QueryResult; maxRows: number }) {
  const rows = result.rows.slice(0, maxRows);
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left text-xs">
        <thead>
          <tr>{result.columns.map((c) => <th key={c} scope="col" className="border-b border-stone-300 px-2 py-1 font-semibold">{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="odd:bg-stone-100">
              {result.columns.map((c) => <td key={c} className="px-2 py-1 tabular-nums">{show(r[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-xs text-stone-600">
        {result.rowCount.toLocaleString('en-US')} rows{result.rowCount > rows.length ? `, showing the first ${rows.length}` : ''}
      </p>
    </div>
  );
}
