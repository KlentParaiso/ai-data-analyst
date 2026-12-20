/** Model text is rendered as plain text only — never as HTML. */
export function AnswerView({ text }: { text: string }) {
  return (
    <section aria-label="Answer" className="rounded-lg border border-rule border-l-4 border-l-accent bg-surface px-5 py-4">
      <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">Answer</h3>
      <p className="mt-1.5 whitespace-pre-wrap font-serif text-[19px] leading-relaxed text-ink">{text}</p>
    </section>
  );
}
