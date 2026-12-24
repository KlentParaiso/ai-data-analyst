import type { Step } from '../agent/tools';
import { ChartBody } from './StepCard';

type Props = { step: Extract<Step, { kind: 'answer' }>; chart?: Extract<Step, { kind: 'chart' }> };

/** Model text is rendered as plain text only — never as HTML. */
export function AnswerView({ step: { text, parts }, chart }: Props) {
  return (
    <section aria-label="Answer" className="motion-safe:animate-rise rounded-3xl bg-wash px-6 py-7 wrap-anywhere sm:px-10 sm:py-10">
      {parts ? (
        <h3 className="text-[28px] font-semibold leading-[1.12] tracking-[-0.02em] sm:text-[40px]">{parts.headline}</h3>
      ) : (
        <p className="whitespace-pre-wrap text-pretty text-[19px] font-medium leading-normal tracking-[-0.01em] sm:text-[22px]">{text}</p>
      )}
      {parts?.keyNumbers && <p className="mt-3 text-[19px] leading-snug text-muted sm:text-[22px]">{parts.keyNumbers}</p>}
      {chart && (
        <figure className="mt-8" aria-live="off">
          <figcaption className="text-[15px] font-semibold">{chart.title}</figcaption>
          <ChartBody step={chart} />
        </figure>
      )}
      {!!parts?.points.length && (
        <ul className="mt-6 list-disc space-y-2 pl-5 text-[17px] leading-relaxed marker:text-muted">
          {parts.points.map((p, i) => <li key={i}>{p}</li>)}
        </ul>
      )}
    </section>
  );
}
