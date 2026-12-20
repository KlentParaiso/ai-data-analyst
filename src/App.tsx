import { useState } from 'react';
import { useAnalyst } from './useAnalyst';
import { DatasetPicker } from './ui/DatasetPicker';
import { QuestionBox } from './ui/QuestionBox';
import { StepCard } from './ui/StepCard';
import { AnswerView } from './ui/AnswerView';
import { LimitBanner } from './ui/LimitBanner';
import { KeySettings } from './ui/KeySettings';
import { Footer } from './ui/Footer';
import { HowToUse } from './ui/HowToUse';
import { About } from './ui/About';

export default function App() {
  const a = useAnalyst();
  const [keyOpen, setKeyOpen] = useState(false);
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-rule bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-[880px] items-center justify-between gap-2 px-4 py-3 sm:px-5">
          <p className="flex items-center gap-2 whitespace-nowrap text-sm font-semibold tracking-tight">
            <span aria-hidden className="inline-flex gap-[3px]">
              <span className="h-3 w-[3px] rounded-sm bg-sql" /><span className="h-3 w-[3px] rounded-sm bg-py" /><span className="h-3 w-[3px] rounded-sm bg-chart" />
            </span>
            AI Data Analyst
          </p>
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-3">
            <a href="#how-to-use" className="whitespace-nowrap rounded-md px-1.5 py-1.5 text-[13px] text-muted hover:text-accent sm:px-2">How to use</a>
            <a href="#about" className="whitespace-nowrap rounded-md px-1.5 py-1.5 text-[13px] text-muted hover:text-accent sm:px-2">About</a>
            <button type="button" onClick={() => setKeyOpen(true)} aria-label="Use my own key"
              className="whitespace-nowrap rounded-md border border-rule px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:border-accent hover:text-accent sm:px-3">
              <span className="sm:hidden">My key</span><span className="hidden sm:inline">Use my own key</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[880px] space-y-8 px-5 pb-10 pt-10">
        <div className="max-w-2xl">
          <h1 className="text-[32px] font-semibold leading-tight tracking-tight">Ask your data a question.</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            Upload a spreadsheet and ask a question in plain English. An AI assistant works out the answer step by step and shows its work, so you can check it. No coding needed.
          </p>
        </div>

        <DatasetPicker samples={a.samples} label={a.source?.label ?? null} preview={a.preview} loading={a.loading} busy={a.busy}
          error={a.loadError} onFile={a.loadFile} onSample={a.loadSample} />

        {a.source && <QuestionBox disabled={a.busy} suggestions={a.suggestions} onAsk={a.ask} onStop={a.stop} />}

        {a.turns.map((t, i) => {
          let n = 0;
          return (
            <section key={i} aria-label={`Question ${i + 1}`} className="space-y-4">
              <h2 className="text-lg font-medium leading-snug">{t.question}</h2>
              {(t.steps.some((s) => s.kind !== 'answer') || !t.done) && (
                <ol className="ml-[5px] space-y-3 border-l border-rule pl-6">
                  {t.steps.map((s, j) => (s.kind === 'answer' ? null : <StepCard key={j} step={s} n={++n} />))}
                  {!t.done && (
                    <li className="relative" aria-live="polite">
                      <span aria-hidden className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full bg-paper ring-2 ring-faint" />
                      <p className="text-sm text-muted">Working on step {n + 1}…</p>
                    </li>
                  )}
                </ol>
              )}
              {t.answer && <AnswerView text={t.answer} />}
              {t.stopped && <p className="text-sm text-muted">You stopped this question.</p>}
              {t.done && !t.answer && !t.stopped && i === a.turns.length - 1 && !a.limit && !a.error && (
                <p className="text-sm text-muted">The agent stopped without an answer. Try asking in a different way.</p>
              )}
            </section>
          );
        })}

        {a.limit && <LimitBanner reason={a.limit} onUseKey={() => setKeyOpen(true)} />}
        {a.error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
            The request failed: {a.error}
          </p>
        )}

        <HowToUse />
        <About />
        <Footer freeCallsLeft={a.freeCallsLeft} />
      </main>
      <KeySettings open={keyOpen} onClose={() => setKeyOpen(false)} />
    </div>
  );
}
