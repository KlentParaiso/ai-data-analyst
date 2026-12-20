import { useState } from 'react';
import { useAnalyst } from './useAnalyst';
import { DatasetPicker } from './ui/DatasetPicker';
import { QuestionBox } from './ui/QuestionBox';
import { StepCard } from './ui/StepCard';
import { AnswerView } from './ui/AnswerView';
import { LimitBanner } from './ui/LimitBanner';
import { KeySettings } from './ui/KeySettings';
import { Footer } from './ui/Footer';

export default function App() {
  const a = useAnalyst();
  const [keyOpen, setKeyOpen] = useState(false);
  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">AI Data Analyst</h1>
          <p className="text-sm text-stone-600">
            Ask questions about a CSV in plain English. An AI agent writes SQL and Python, draws charts and shows every step. Everything runs in your browser.
          </p>
        </div>
        <button type="button" onClick={() => setKeyOpen(true)} className="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm">
          Use my own key
        </button>
      </header>

      <DatasetPicker samples={a.samples} label={a.source?.label ?? null} preview={a.preview} loading={a.loading}
        error={a.loadError} onFile={a.loadFile} onSample={a.loadSample} />

      {a.source && <QuestionBox disabled={a.busy} suggestions={a.suggestions} onAsk={a.ask} />}

      {a.turns.map((t, i) => (
        <section key={i} aria-label={`Question ${i + 1}`} className="space-y-3">
          <p className="font-medium">Q: {t.question}</p>
          {t.steps.map((s, j) => (s.kind === 'answer' ? null : <StepCard key={j} step={s} />))}
          {!t.done && <p className="text-sm text-stone-600" aria-live="polite">Working…</p>}
          {t.answer && <AnswerView text={t.answer} />}
          {t.done && !t.answer && i === a.turns.length - 1 && !a.limit && !a.error && (
            <p className="text-sm text-stone-600">The agent stopped without an answer. Try rephrasing the question.</p>
          )}
        </section>
      ))}

      {a.limit && <LimitBanner reason={a.limit} onUseKey={() => setKeyOpen(true)} />}
      {a.error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">Something went wrong: {a.error}</p>}

      <KeySettings open={keyOpen} onClose={() => setKeyOpen(false)} />
      <Footer freeCallsLeft={a.freeCallsLeft} />
    </div>
  );
}
