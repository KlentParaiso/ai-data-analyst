import { useState } from 'react';

export function QuestionBox(props: { disabled: boolean; suggestions: string[]; onAsk: (q: string) => void; onStop?: () => void }) {
  const [q, setQ] = useState('');
  const submit = (text: string) => {
    if (!text.trim() || props.disabled) return;
    props.onAsk(text.trim());
    setQ('');
  };
  return (
    <section aria-label="Question" className="space-y-4">
      <form className="flex rounded-full border border-[#86868b] bg-surface p-1.5 transition-shadow focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/25"
        onSubmit={(e) => { e.preventDefault(); submit(q); }}>
        <input
          aria-label="Your question"
          placeholder="Ask a question about this data"
          className="min-w-0 flex-1 bg-transparent px-5 py-2.5 text-[17px] outline-none placeholder:text-muted"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          disabled={props.disabled}
        />
        {props.disabled && props.onStop ? (
          <button type="button" onClick={props.onStop}
            className="rounded-full bg-wash px-6 text-[17px] text-ink transition-colors hover:bg-wash-hover">Stop</button>
        ) : (
          <button type="submit" disabled={props.disabled || !q.trim()}
            className="rounded-full bg-accent px-6 text-[17px] text-white transition-colors hover:bg-accent-hover disabled:bg-wash disabled:text-muted">Ask</button>
        )}
      </form>
      {props.suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {props.suggestions.map((s) => (
            <button key={s} type="button" disabled={props.disabled} onClick={() => submit(s)}
              className="rounded-3xl bg-wash px-4 py-2.5 text-left text-[15px] text-ink transition-colors hover:bg-wash-hover disabled:opacity-50">
              {s}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
