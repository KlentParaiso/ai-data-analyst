import { useState } from 'react';

export function QuestionBox(props: { disabled: boolean; suggestions: string[]; onAsk: (q: string) => void; onStop?: () => void }) {
  const [q, setQ] = useState('');
  const submit = (text: string) => {
    if (!text.trim() || props.disabled) return;
    props.onAsk(text.trim());
    setQ('');
  };
  return (
    <section aria-label="Question" className="space-y-3">
      <form className="flex rounded-lg border border-rule bg-surface p-1.5 shadow-sm focus-within:border-accent"
        onSubmit={(e) => { e.preventDefault(); submit(q); }}>
        <input
          aria-label="Your question"
          placeholder="Ask a question about this data"
          className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[15px] outline-none placeholder:text-faint"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          disabled={props.disabled}
        />
        {props.disabled && props.onStop ? (
          <button type="button" onClick={props.onStop}
            className="rounded-md border border-rule bg-surface px-5 py-2 text-sm font-medium text-ink transition-colors hover:border-danger hover:text-danger">Stop</button>
        ) : (
          <button type="submit" disabled={props.disabled || !q.trim()}
            className="rounded-md bg-accent px-5 py-2 text-sm font-medium text-white transition-opacity disabled:opacity-35">Ask</button>
        )}
      </form>
      {props.suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-faint">Try</span>
          {props.suggestions.map((s) => (
            <button key={s} type="button" disabled={props.disabled} onClick={() => submit(s)}
              className="rounded-md border border-rule bg-surface px-3 py-1.5 text-[13px] text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-40">
              {s}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
