import { CONFIG } from '../config';
import type { Step } from '../agent/tools';
import { ChartView } from '../chart/ChartView';
import { ResultTable } from './ResultTable';

const STEP_LABEL: Record<Step['kind'], string> = {
  thinking: 'Plan', sql: 'SQL', python: 'Python', chart: 'Chart', answer: 'Answer', error: 'Problem',
};

const Code = ({ code }: { code: string }) => (
  <details className="mt-3">
    <summary className="w-fit py-1 text-[15px] text-accent-hover hover:underline">Show the code</summary>
    <pre className="mt-2 overflow-x-auto rounded-2xl bg-wash px-5 py-4 font-mono text-[13px] leading-relaxed text-ink"><code>{code}</code></pre>
  </details>
);

const ErrorText = ({ text }: { text: string }) => (
  <pre className="mt-3 whitespace-pre-wrap rounded-2xl bg-red-50 px-5 py-4 font-mono text-[13px] text-danger">{text}</pre>
);

const Failed = ({ text }: { text: string }) => (
  <div className="mt-3">
    <p className="text-[17px] text-muted">This step did not work.</p>
    <details>
      <summary className="w-fit py-1 text-[15px] text-accent-hover hover:underline">Show the error</summary>
      <ErrorText text={text} />
    </details>
  </div>
);

export const ChartBody = ({ step }: { step: Extract<Step, { kind: 'chart' }> }) => (
  <>
    {step.spec && <div className="mt-3"><ChartView spec={step.spec} /></div>}
    {step.truncated && (
      <p className="mt-1 text-[13px] text-muted">showing the first {CONFIG.chartMaxPoints.toLocaleString('en-US')} points</p>
    )}
    {step.error && <Failed text={step.error} />}
  </>
);

export function StepCard({ step, n, shownAbove }: { step: Exclude<Step, { kind: 'answer' }>; n: number; shownAbove?: boolean }) {
  const title = step.kind === 'chart' ? step.title : step.kind === 'sql' ? 'Pull out the data' : step.kind === 'python' ? 'Do the math' : STEP_LABEL[step.kind];
  return (
    <li className="motion-safe:animate-rise py-8">
      <article aria-label={`${STEP_LABEL[step.kind]} step`}>
        <header>
          <p className="text-[13px] text-muted">Step {n} · {STEP_LABEL[step.kind]}</p>
          <h3 className="mt-0.5 text-[21px] font-semibold tracking-tight">{title}</h3>
        </header>
        {step.kind === 'thinking' && <p className="mt-1.5 text-[17px] text-muted">{step.text}</p>}
        {step.kind === 'error' && <ErrorText text={step.text} />}
        {step.kind === 'sql' && (
          <>
            <Code code={step.query} />
            {step.result && <div className="mt-3"><ResultTable result={step.result} maxRows={CONFIG.rowsInPreview} /></div>}
            {step.error && <Failed text={step.error} />}
          </>
        )}
        {step.kind === 'python' && (
          <>
            <Code code={step.code} />
            {step.output && (
              <pre className="mt-3 max-h-64 overflow-auto rounded-2xl bg-wash px-5 py-4 font-mono text-[13px] text-ink">{step.output}</pre>
            )}
            {step.error && <Failed text={step.error} />}
          </>
        )}
        {step.kind === 'chart' && (shownAbove
          ? <p className="mt-1.5 text-[17px] text-muted">This chart is shown in the answer above.</p>
          : <ChartBody step={step} />)}
      </article>
    </li>
  );
}
