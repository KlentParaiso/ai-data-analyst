/** Model text is rendered as plain text only — never as HTML. */
export function AnswerView({ text }: { text: string }) {
  return (
    <section aria-label="Answer" className="motion-safe:animate-rise rounded-3xl bg-wash px-6 py-7 sm:px-10 sm:py-9">
      <h3 className="text-[15px] font-semibold text-muted">Answer</h3>
      <p className="mt-2 whitespace-pre-wrap text-pretty text-[19px] font-medium leading-normal tracking-[-0.01em] text-ink sm:text-[22px]">{text}</p>
    </section>
  );
}
