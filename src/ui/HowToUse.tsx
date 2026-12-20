const STEPS = [
  {
    title: 'Pick your data',
    text: 'Upload a spreadsheet saved as a CSV file, or click one of the sample datasets to try it out first.',
  },
  {
    title: 'Ask a question',
    text: 'Type it the way you would ask a person. For example: "Which month had the most sales?"',
  },
  {
    title: 'Watch it work',
    text: 'The assistant goes through the data one step at a time, and you can see every step: the data it pulled out, the math it did and the chart it drew.',
  },
  {
    title: 'Read the answer',
    text: 'A short answer at the bottom sums up what it found. You can then ask a follow-up question about the same data.',
  },
];

const TIPS = [
  'Ask about one thing at a time.',
  'Use the column names you see in the preview, like "region" or "revenue".',
  'If an answer looks wrong, ask it to check again or to explain how it got there.',
  'To make a CSV file: in Excel choose File → Save As → CSV. In Google Sheets choose File → Download → CSV.',
];

export function HowToUse() {
  return (
    <section id="how-to-use" aria-labelledby="how-title" className="scroll-mt-20 border-t border-rule pt-8">
      <h2 id="how-title" className="text-2xl font-semibold tracking-tight">How to use it</h2>
      <p className="mt-1.5 text-[15px] text-muted">No coding needed. It takes about a minute.</p>
      <ol className="mt-5 grid gap-3 sm:grid-cols-2">
        {STEPS.map((s, i) => (
          <li key={s.title} className="rounded-lg border border-rule bg-surface p-4">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">Step {i + 1}</p>
            <h3 className="mt-1 text-[15px] font-semibold">{s.title}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted">{s.text}</p>
          </li>
        ))}
      </ol>
      <h3 className="mt-6 text-[15px] font-semibold">Tips for good answers</h3>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-muted marker:text-faint">
        {TIPS.map((t) => <li key={t}>{t}</li>)}
      </ul>
    </section>
  );
}
