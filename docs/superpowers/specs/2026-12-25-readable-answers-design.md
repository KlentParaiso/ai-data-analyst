# Readable answers: design

Status: waiting for approval

## Why

Visitors are mostly non-technical people, and employers who look for about a minute. Today the answer is one dense paragraph below every step. They should get the answer in a few seconds, and still be able to check the work.

## What visitors see

```
Which region grew fastest from 2023 to 2025?

West grew fastest: up 68%              headline
$799K in 2023 → $1.34M in 2025         key numbers
[chart]
• North grew 19%                       up to 3 points
• South grew 7%
• East fell 5%
▸ See how it got this (3 steps)
```

- **While it works:** steps appear live, as today.
- **When the answer is ready:** it takes the top spot and the steps fold under "See how it got this". One click opens them, with code and exact numbers.
- **No answer** (stopped, out of free questions, an error): the steps stay open, as today.
- **Follow-up questions:** each question keeps its own answer and folded steps.

## Rules

1. **Headline:** one sentence that answers the question. If the data cannot answer it, the headline says so.
2. **Key numbers:** one short line, optional.
3. **Points:** 0 to 3 short points. No repeats of the headline.
4. **Numbers** are rounded for reading ($1.34M, 68%). Exact values stay in the steps.
5. **Chart:** the last chart that worked. It must plot what the question asks about (growth, not totals), use one color unless color adds meaning, and have plain axis names. No chart if none was made.
6. **Missing parts:** show what did arrive. If the AI replies with plain text, show that text as today. Never lose an answer.
7. **Safety:** AI text is still shown as plain text, never as HTML.

## Changes to the AI's instructions

- `final_answer` takes a headline, key numbers and points instead of one text.
- Remove "percentages are between 0 and 100": growth can be negative or above 100. Say that shares of a total are between 0 and 100.
- Do not run a query again when its numbers are already there.

## Limits

- Still at most 8 AI calls per question, no new paid service, no new package, no server change.
- Not included: deeper analysis, suggested next questions, downloading or sharing an answer, dark mode.

## Approaches considered

1. **Fixed layout, chosen by Klent.** The AI fills in named parts and the page arranges them. Consistent and quick to read; the most work of the three.
2. **Move today's paragraph to the top.** Quick and safe, but still dense.
3. **Free formatting by the AI.** Flexible, but every answer looks different.

## Left to the builder

- Follow-up questions must still remember the whole earlier answer, not only the headline.
- Charts inside folded steps must have the right width when opened.
- Exact names, spacing and motion, in the current page style.

## Done when

- Tests cover: all parts, missing parts, plain-text reply, no chart, stopped question, follow-up.
- The same real questions are asked on the live site before and after, and compared: correct numbers, matching chart, number of steps. AI answers vary, so this is a check, not a guarantee.
