import { CONFIG } from '../config';
import type { Step } from '../agent/tools';
import { ChartView } from '../chart/ChartView';
import { ResultTable } from './ResultTable';
import { RailDot, STEP_LABEL, Tag } from './Tag';

const Code = ({ code }: { code: string }) => (
  <pre className="mt-3 overflow-x-auto rounded-md border border-rule bg-wash px-3 py-2.5 font-mono text-[12.5px] leading-relaxed text-ink"><code>{code}</code></pre>
);

const ErrorText = ({ text }: { text: string }) => (
  <pre className="mt-3 whitespace-pre-wrap rounded-md bg-red-50 px-3 py-2 font-mono text-[12px] text-danger">{text}</pre>
);

export function StepCard({ step, n }: { step: Exclude<Step, { kind: 'answer' }>; n: number }) {
  const title = step.kind === 'chart' ? step.title : step.kind === 'sql' ? 'Pull out the data' : step.kind === 'python' ? 'Do the math' : null;
  return (
    <li className="relative">
      <RailDot kind={step.kind} />
      <article aria-label={`${STEP_LABEL[step.kind]} step`} className="rounded-lg border border-rule bg-surface p-4">
        <header className="flex items-baseline gap-3">
          <Tag kind={step.kind} />
          {title && <h4 className="text-sm font-medium text-ink">{title}</h4>}
          <span className="ml-auto font-mono text-[11px] text-faint">step {n}</span>
        </header>
        {step.kind === 'thinking' && <p className="mt-1.5 text-[15px] text-muted">{step.text}</p>}
        {step.kind === 'error' && <ErrorText text={step.text} />}
        {step.kind === 'sql' && (
          <>
            <Code code={step.query} />
            {step.result && <div className="mt-3"><ResultTable result={step.result} maxRows={CONFIG.rowsInPreview} /></div>}
            {step.error && <ErrorText text={step.error} />}
          </>
        )}
        {step.kind === 'python' && (
          <>
            <Code code={step.code} />
            {step.output && (
              <pre className="mt-3 max-h-64 overflow-auto border-l-2 border-rule pl-3 font-mono text-[12.5px] text-muted">{step.output}</pre>
            )}
            {step.error && <ErrorText text={step.error} />}
          </>
        )}
        {step.kind === 'chart' && (
          <>
            {step.spec && <div className="mt-3"><ChartView spec={step.spec} /></div>}
            {step.truncated && (
              <p className="mt-1 font-mono text-[11px] text-faint">showing the first {CONFIG.chartMaxPoints.toLocaleString('en-US')} points</p>
            )}
            {step.error && <ErrorText text={step.error} />}
          </>
        )}
      </article>
    </li>
  );
}
