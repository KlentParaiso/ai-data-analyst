/** Model text is rendered as plain text only — never as HTML. */
export function AnswerView({ text }: { text: string }) {
  return (
    <section aria-label="Answer" className="rounded-lg border border-emerald-300 bg-emerald-50 p-4">
      <h3 className="mb-1 text-sm font-semibold text-emerald-900">Answer</h3>
      <p className="whitespace-pre-wrap text-stone-900">{text}</p>
    </section>
  );
}
