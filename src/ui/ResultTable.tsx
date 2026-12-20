import type { QueryResult } from '../data/types';

// Groups digits only from 100,000 up, so years and small ids stay as they are.
const show = (v: unknown) => {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'number') return String(v);
  const r = Number(v.toFixed(4));
  return Math.abs(r) >= 100_000 ? r.toLocaleString('en-US', { maximumFractionDigits: 4 }) : String(r);
};

export function ResultTable({ result, maxRows }: { result: QueryResult; maxRows: number }) {
  const rows = result.rows.slice(0, maxRows);
  const numeric = new Set(result.columns.filter((c) => typeof rows.find((r) => r[c] !== null)?.[c] === 'number'));
  return (
    <div>
      <div className="overflow-x-auto rounded-md border border-rule">
        <table className="min-w-full text-left text-[13px]">
          <thead className="bg-wash">
            <tr>
              {result.columns.map((c) => (
                <th key={c} scope="col"
                  className={`whitespace-nowrap px-3 py-2 font-mono text-[11px] font-medium uppercase tracking-wide text-muted ${numeric.has(c) ? 'text-right' : ''}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {rows.map((r, i) => (
              <tr key={i}>
                {result.columns.map((c) => (
                  <td key={c} className={`whitespace-nowrap px-3 py-1.5 ${numeric.has(c) ? 'text-right tabular-nums' : ''}`}>{show(r[c])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 font-mono text-[11px] text-faint">
        {result.rowCount.toLocaleString('en-US')}{result.truncated ? '+' : ''} {result.rowCount === 1 ? 'row' : 'rows'}
        {result.rowCount > rows.length ? ` · showing first ${rows.length}` : ''}
      </p>
    </div>
  );
}
