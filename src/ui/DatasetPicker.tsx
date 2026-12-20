import { useState } from 'react';
import type { Sample } from '../useAnalyst';
import type { QueryResult } from '../data/types';
import { ResultTable } from './ResultTable';

type Props = {
  samples: Sample[];
  label: string | null;
  preview: QueryResult | null;
  loading: boolean;
  /** A question is running: changing the data now would mix two datasets. */
  busy?: boolean;
  error: string | null;
  onFile: (f: File) => void;
  onSample: (id: string) => void;
};

function Choices({ samples, loading, busy, onFile, onSample }: Props) {
  const [over, setOver] = useState(false);
  const off = loading || !!busy;
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
      <label
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f && !off) onFile(f); }}
        className={`flex min-h-40 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-4 py-6 text-center transition-colors focus-within:outline-2 focus-within:outline-accent ${over ? 'border-accent bg-accent-soft' : 'border-faint/60 bg-surface hover:border-accent'}`}
      >
        <span className="text-sm font-medium">Upload a CSV</span>
        <span className="text-[13px] text-muted">A spreadsheet saved as .csv. Drop it here or click to choose (up to 50 MB).</span>
        <input type="file" accept=".csv,text/csv" disabled={off} className="sr-only"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
      </label>
      <div>
        <p className="mb-2 font-mono text-[11px] font-medium uppercase tracking-wider text-muted">Or try a sample dataset</p>
        <ul className="grid gap-2">
          {samples.map((s) => (
            <li key={s.id}>
              <button type="button" disabled={off} onClick={() => onSample(s.id)}
                className="group flex w-full items-center justify-between gap-3 rounded-lg border border-rule bg-surface px-4 py-3 text-left transition-colors hover:border-accent disabled:opacity-50">
                <span>
                  <span className="block text-sm font-medium">{s.title}</span>
                  <span className="block text-[13px] text-muted">e.g. “{s.questions[0]}”</span>
                </span>
                <span aria-hidden className="hidden font-mono text-[11px] text-faint group-hover:text-accent sm:inline">{s.file}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function DatasetPicker(props: Props) {
  const [choosing, setChoosing] = useState(false);
  const loaded = props.label && !props.loading && !choosing;
  return (
    <section aria-label="Dataset" className="space-y-3">
      {loaded ? (
        <div className="rounded-lg border border-rule bg-surface p-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">Dataset</p>
            <p className="text-sm font-medium">{props.label}</p>
            <button type="button" onClick={() => setChoosing(true)} disabled={props.busy}
              className="ml-auto text-sm text-accent underline-offset-4 hover:underline disabled:text-faint disabled:no-underline">Change data</button>
          </div>
          {props.preview && (
            <details className="mt-3" open>
              <summary className="cursor-pointer text-[13px] text-muted">Preview · first 5 rows</summary>
              <div className="mt-2"><ResultTable result={props.preview} maxRows={5} /></div>
            </details>
          )}
        </div>
      ) : (
        <Choices {...props}
          onFile={(f) => { setChoosing(false); props.onFile(f); }}
          onSample={(id) => { setChoosing(false); props.onSample(id); }} />
      )}
      {props.loading && <p className="text-sm text-muted" aria-live="polite">Loading data…</p>}
      {props.error && <p role="alert" className="text-sm text-danger">{props.error}</p>}
    </section>
  );
}
