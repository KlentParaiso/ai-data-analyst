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
    <div className="space-y-8">
      <label
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f && !off) onFile(f); }}
        className={`flex min-h-56 cursor-pointer flex-col items-center justify-center gap-4 rounded-3xl px-6 py-10 text-center transition-colors focus-within:outline-2 focus-within:outline-accent ${over ? 'bg-accent/10' : 'bg-wash'}`}
      >
        <span className="rounded-full bg-accent px-6 py-3 text-[17px] leading-none text-white transition-colors hover:bg-accent-hover">Upload a CSV</span>
        <span className="text-[15px] text-muted">A spreadsheet saved as .csv. Drop it here or click to choose (up to 50 MB).</span>
        <input type="file" accept=".csv,text/csv" disabled={off} className="sr-only"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
      </label>
      <div>
        <p className="mb-4 text-center text-[17px] text-muted">Or try one of these</p>
        <ul className="grid gap-4 sm:grid-cols-2">
          {samples.map((s) => (
            <li key={s.id}>
              <button type="button" disabled={off} onClick={() => onSample(s.id)}
                className="flex h-full w-full flex-col rounded-2xl bg-wash px-6 py-5 text-left transition-colors hover:bg-wash-hover disabled:opacity-50">
                <span className="block text-[17px] font-semibold tracking-tight">{s.title}</span>
                <span className="mt-1 block text-[15px] text-muted">{s.questions[0]}</span>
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
        <div className="rounded-3xl bg-wash p-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="text-[17px] font-semibold tracking-tight">{props.label}</p>
            <button type="button" onClick={() => setChoosing(true)} disabled={props.busy}
              className="ml-auto py-1 text-[15px] text-accent-hover hover:underline disabled:text-muted disabled:no-underline">Change data</button>
          </div>
          {props.preview && (
            <details className="mt-3" open>
              <summary className="w-fit py-1 text-[15px] text-muted">Preview · first 5 rows</summary>
              <div className="mt-2"><ResultTable result={props.preview} maxRows={5} /></div>
            </details>
          )}
        </div>
      ) : (
        <Choices {...props}
          onFile={(f) => { setChoosing(false); props.onFile(f); }}
          onSample={(id) => { setChoosing(false); props.onSample(id); }} />
      )}
      {props.loading && <p className="text-center text-[17px] text-muted" aria-live="polite">Loading data…</p>}
      {props.error && <p role="alert" className="text-center text-[17px] text-danger">{props.error}</p>}
    </section>
  );
}
