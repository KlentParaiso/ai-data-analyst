const QA: { q: string; a: string }[] = [
  {
    q: 'What is this?',
    a: 'A free tool that answers questions about a table of data, such as sales figures or survey results. You ask in plain English, and it works out the answer for you.',
  },
  {
    q: 'How does it work?',
    a: 'An AI model (Google Gemini) reads your question and a short summary of your data: the column names and a few example rows. It then decides what to do next: pull out the rows it needs, do some math, or draw a chart. That work runs inside your own web browser, not on a server. The AI looks at each result, checks that the numbers make sense, and then writes the answer.',
  },
  {
    q: 'Is my data safe?',
    a: 'Your file stays on your computer. Only the column names, a few example rows and the results of each step are sent to the AI model. The free model may use what it receives to improve Google’s products, so please don’t upload private or personal information.',
  },
  {
    q: 'Is it free?',
    a: 'Yes. Everyone gets a few free questions each day. If you run out, you can add your own free Gemini key with the “Use my own key” button at the top.',
  },
  {
    q: 'Can it make mistakes?',
    a: 'Yes. Like any AI, it can misunderstand a question or a column. That is why every step is shown: you can see exactly what it did and judge the answer for yourself.',
  },
];

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-12 pt-16">
      <h2 id="about-title" className="text-[32px] font-semibold tracking-tight sm:text-[40px]">About this tool</h2>
      <dl className="mt-8 divide-y divide-rule border-y border-rule">
        {QA.map(({ q, a }) => (
          <div key={q} className="py-6 sm:grid sm:grid-cols-[1fr_2fr] sm:gap-10">
            <dt className="text-[17px] font-semibold">{q}</dt>
            <dd className="mt-1.5 text-[17px] leading-relaxed text-muted sm:mt-0">{a}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-sm leading-relaxed text-muted">
        <span className="font-medium text-ink">For developers:</span> built with React, DuckDB (SQL in the browser), Pyodide
        (Python in the browser), Vega-Lite charts and Google Gemini with tool calling. A portfolio project by{' '}
        <a href="https://github.com/KlentParaiso" className="text-accent-hover underline underline-offset-4">KlentParaiso</a>.
      </p>
    </section>
  );
}
