import type { Sample } from '../useAnalyst';
import type { QueryResult } from '../data/types';
import { ResultTable } from './ResultTable';

export function DatasetPicker(props: {
  samples: Sample[];
  label: string | null;
  preview: QueryResult | null;
  loading: boolean;
  error: string | null;
  onFile: (f: File) => void;
  onSample: (id: string) => void;
}) {
  return (
    <section aria-label="Dataset" className="space-y-3 rounded-lg border border-stone-300 bg-white p-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col text-sm font-medium">
          Upload a CSV
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={props.loading}
            className="mt-1 text-sm file:mr-2 file:rounded file:border-0 file:bg-stone-800 file:px-3 file:py-1.5 file:text-white"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) props.onFile(f); e.target.value = ''; }}
          />
        </label>
        <span className="pb-1.5 text-sm text-stone-500">or</span>
        <label className="flex flex-col text-sm font-medium">
          Try a sample dataset
          <select
            className="mt-1 rounded border border-stone-300 px-2 py-1.5 text-sm"
            disabled={props.loading}
            defaultValue=""
            onChange={(e) => e.target.value && props.onSample(e.target.value)}
          >
            <option value="" disabled>Choose…</option>
            {props.samples.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </label>
      </div>
      {props.loading && <p className="text-sm text-stone-600">Loading data…</p>}
      {props.error && <p role="alert" className="text-sm text-red-800">{props.error}</p>}
      {props.label && !props.loading && (
        <div>
          <p className="text-sm font-medium">{props.label}</p>
          {props.preview && <ResultTable result={props.preview} maxRows={5} />}
        </div>
      )}
    </section>
  );
}
