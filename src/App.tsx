import { useState } from 'react';
import { useAnalyst } from './useAnalyst';
import { DatasetPicker } from './ui/DatasetPicker';
import { QuestionBox } from './ui/QuestionBox';
import { TurnView } from './ui/TurnView';
import { LimitBanner } from './ui/LimitBanner';
import { KeySettings } from './ui/KeySettings';
import { Footer } from './ui/Footer';
import { HowToUse } from './ui/HowToUse';
import { About } from './ui/About';

export default function App() {
  const a = useAnalyst();
  const [keyOpen, setKeyOpen] = useState(false);
  const last = a.turns.at(-1);
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-surface/80 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex max-w-[980px] items-center justify-between gap-2 px-5">
          <p className="whitespace-nowrap text-sm font-semibold tracking-tight">AI Data Analyst</p>
          <nav aria-label="Main" className="flex items-center gap-3 text-xs sm:gap-7">
            <a href="#how-to-use" className="whitespace-nowrap py-3.5 text-ink/80 transition-colors hover:text-ink">How to use</a>
            <a href="#about" className="whitespace-nowrap py-3.5 text-ink/80 transition-colors hover:text-ink">About</a>
            <button type="button" onClick={() => setKeyOpen(true)} aria-label="Use my own key"
              className="whitespace-nowrap py-3.5 text-accent-hover hover:underline">
              <span className="sm:hidden">My key</span><span className="hidden sm:inline">Use my own key</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[980px] space-y-12 px-5 pb-10 pt-14 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-[40px] font-semibold leading-[1.07] tracking-[-0.025em] sm:text-[64px]">Ask your data a question.</h1>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-[17px] leading-normal text-muted sm:text-[21px]">
            Upload a spreadsheet and ask a question in plain English. An AI assistant works out the answer step by step and shows its work, so you can check it. No coding needed.
          </p>
        </div>

        <DatasetPicker samples={a.samples} label={a.source?.label ?? null} preview={a.preview} loading={a.loading} busy={a.busy}
          error={a.loadError} onFile={a.loadFile} onSample={a.loadSample} />

        {a.source && <QuestionBox disabled={a.busy} suggestions={a.suggestions} onAsk={a.ask} onStop={a.stop} />}

        {a.turns.map((t, i) => <TurnView key={i} turn={t} n={i + 1} />)}
        {last?.done && !last.answer && !last.stopped && !a.limit && !a.error && (
          <p className="text-[17px] text-muted">The agent stopped without an answer. Try asking in a different way.</p>
        )}

        {a.limit && <LimitBanner reason={a.limit} onUseKey={() => setKeyOpen(true)} />}
        {a.error && (
          <p role="alert" className="rounded-2xl bg-red-50 px-6 py-4 text-[15px] text-danger">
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
