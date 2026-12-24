import { useEffect, useRef, useState } from 'react';
import type { Step } from '../agent/tools';
import type { Turn } from '../useAnalyst';
import { AnswerView } from './AnswerView';
import { StepCard } from './StepCard';

type WorkStep = Exclude<Step, { kind: 'answer' }>;

/** One question. Steps show live while it works; once there is an answer, it goes on top and the steps fold. */
export function TurnView({ turn, n }: { turn: Turn; n: number }) {
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const answer = turn.steps.find((s) => s.kind === 'answer' && s.text !== '') as Extract<Step, { kind: 'answer' }> | undefined;
  const steps = turn.steps.filter((s): s is WorkStep => s.kind !== 'answer');
  const chart = answer && steps.filter((s) => s.kind === 'chart' && s.spec).at(-1) as Extract<Step, { kind: 'chart' }> | undefined;

  // A new question starts below the question box, often off screen.
  useEffect(() => ref.current!.scrollIntoView(), []);

  // Folding the steps pulls the page up, so bring the answer back if the reader had scrolled past it.
  // Instant: the page gets shorter in the same moment, and the browser then cancels a smooth scroll.
  const answered = !!answer;
  useEffect(() => {
    if (answered && ref.current!.getBoundingClientRect().top < 0) ref.current!.scrollIntoView({ behavior: 'instant' });
  }, [answered]);

  const list = (
    <ol className="divide-y divide-rule border-y border-rule">
      {steps.map((s, i) => <StepCard key={i} step={s} n={i + 1} shownAbove={s === chart} />)}
      {!turn.done && !answer && (
        <li className="py-6" aria-live="polite">
          <p className="text-[17px] text-muted motion-safe:animate-pulse">Working on step {steps.length + 1}…</p>
        </li>
      )}
    </ol>
  );

  return (
    <section ref={ref} aria-label={`Question ${n}`} className="scroll-mt-12 pt-6">
      <h2 className="text-[21px] font-semibold leading-tight tracking-tight">{turn.question}</h2>
      <div aria-live="polite">
        {answer && <div className="mt-5"><AnswerView step={answer} chart={chart} /></div>}
      </div>
      {!answer && (steps.length > 0 || !turn.done) && <div className="mt-8">{list}</div>}
      {answer && steps.length > 0 && (
        <details className="mt-5" onToggle={(e) => setOpen(e.currentTarget.open)}>
          <summary className="w-fit py-2 text-[17px] text-accent-hover hover:underline">
            See how it got this ({steps.length} {steps.length === 1 ? 'step' : 'steps'})
          </summary>
          {/* Only in the page while open: a chart drawn inside a closed fold gets no width. */}
          {open && <div className="mt-4">{list}</div>}
        </details>
      )}
      {turn.stopped && <p className="mt-8 text-[17px] text-muted">You stopped this question.</p>}
    </section>
  );
}
