import { useState } from 'react';

export function QuestionBox(props: { disabled: boolean; suggestions: string[]; onAsk: (q: string) => void }) {
  const [q, setQ] = useState('');
  const submit = (text: string) => {
    if (!text.trim() || props.disabled) return;
    props.onAsk(text.trim());
    setQ('');
  };
  return (
    <section aria-label="Question" className="space-y-2">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); submit(q); }}>
        <input
          aria-label="Your question"
          placeholder='e.g. "Which region grew fastest last year?"'
          className="flex-1 rounded border border-stone-300 px-3 py-2"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          disabled={props.disabled}
        />
        <button type="submit" disabled={props.disabled || !q.trim()}
          className="rounded bg-stone-900 px-4 py-2 font-medium text-white disabled:opacity-40">Ask</button>
      </form>
      {props.suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {props.suggestions.map((s) => (
            <button key={s} type="button" disabled={props.disabled} onClick={() => submit(s)}
              className="rounded-full border border-stone-300 bg-white px-3 py-1 text-sm hover:bg-stone-100 disabled:opacity-40">{s}</button>
          ))}
        </div>
      )}
    </section>
  );
}
