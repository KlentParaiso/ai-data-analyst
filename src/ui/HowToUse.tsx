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
    text: 'A short answer at the top sums up what it found. Open "See how it got this" to check the steps, or ask a follow-up question about the same data.',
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
    <section id="how-to-use" aria-labelledby="how-title" className="scroll-mt-12 pt-20">
      <h2 id="how-title" className="text-[32px] font-semibold tracking-tight sm:text-[40px]">How to use it</h2>
      <p className="mt-2 text-[17px] text-muted sm:text-[21px]">No coding needed. It takes about a minute.</p>
      <ol className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <p className="text-[28px] font-semibold text-accent">{i + 1}</p>
            <h3 className="mt-2 text-[19px] font-semibold tracking-tight">{s.title}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted">{s.text}</p>
          </li>
        ))}
      </ol>
      <h3 className="mt-12 text-[19px] font-semibold tracking-tight">Tips for good answers</h3>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted">
        {TIPS.map((t) => <li key={t}>{t}</li>)}
      </ul>
    </section>
  );
}
