import { CONFIG } from '../config';
import type { Step } from '../agent/tools';
import { ChartView } from '../chart/ChartView';
import { ResultTable } from './ResultTable';

const NAMES: Record<Step['kind'], string> = {
  thinking: 'Plan', sql: 'SQL', python: 'Python', chart: 'Chart', answer: 'Answer', error: 'Problem',
};

const Code = ({ code }: { code: string }) => (
  <details className="mt-2" open>
    <summary className="cursor-pointer text-xs text-stone-600">Code</summary>
    <pre className="mt-1 overflow-x-auto rounded bg-stone-900 p-2 text-xs text-stone-100"><code>{code}</code></pre>
  </details>
);

const ErrorText = ({ text }: { text: string }) => (
  <pre className="mt-2 whitespace-pre-wrap text-xs text-red-800">{text}</pre>
);

export function StepCard({ step }: { step: Exclude<Step, { kind: 'answer' }> }) {
  const name = NAMES[step.kind];
  return (
    <article aria-label={`${name} step`} className="rounded-lg border border-stone-300 bg-white p-3">
      <h3 className="text-sm font-semibold">{step.kind === 'chart' ? `Chart: ${step.title}` : name}</h3>
      {step.kind === 'thinking' && <p className="text-sm text-stone-700">{step.text}</p>}
      {step.kind === 'error' && <ErrorText text={step.text} />}
      {step.kind === 'sql' && (
        <>
          <Code code={step.query} />
          {step.result && <div className="mt-2"><ResultTable result={step.result} maxRows={CONFIG.rowsInPreview} /></div>}
          {step.error && <ErrorText text={step.error} />}
        </>
      )}
      {step.kind === 'python' && (
        <>
          <Code code={step.code} />
          {step.output && <pre className="mt-2 max-h-64 overflow-auto rounded bg-stone-100 p-2 text-xs">{step.output}</pre>}
          {step.error && <ErrorText text={step.error} />}
        </>
      )}
      {step.kind === 'chart' && (
        <>
          {step.spec && <div className="mt-2"><ChartView spec={step.spec} /></div>}
          {step.truncated && <p className="text-xs text-stone-600">The chart shows the first {CONFIG.chartMaxPoints.toLocaleString('en-US')} points.</p>}
          {step.error && <ErrorText text={step.error} />}
        </>
      )}
    </article>
  );
}
