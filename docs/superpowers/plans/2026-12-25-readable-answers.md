# Readable Answers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Visitors see a one-line answer, key numbers, one chart and up to three points first, with the steps folded underneath.

**Architecture:** `final_answer` takes named parts. The answer step carries both the parts (for the page) and one joined text (for follow-up memory), so `runAgent` and `useAnalyst` do not change. The page draws the parts and folds the steps with a native `<details>`.

**Tech Stack:** React 19, TypeScript, Tailwind CSS, Vega-Lite, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-readable-answers-design.md`

## Global Constraints

- At most 8 AI calls per question. No new package, no server change, $0.
- 0 to 3 points. Numbers rounded in the answer, exact in the steps.
- AI text is shown as plain text, never as HTML.
- Simple English on the page.
- No Claude attribution in commits. Work on branch `ai-data-analyst`.

## Review Focus

1. **Badly shaped parts** (points as one string, 5 points, a number as key numbers): show what is usable, never crash or lose the answer. Test in Task 1.
2. **Plain-text reply** (always the case on the 8th call): shown as a paragraph, as today. Test in Task 2.
3. **Reader has scrolled down when the steps fold:** the answer must be on screen, not above it. Test in Task 2.
4. **A second chart inside folded steps:** full width when opened, not zero. Test in Task 2.
5. **Follow-up question:** the AI still gets the whole earlier answer, not only the headline. Test in Task 1.

---

### Task 1: The AI answers in parts

**Files:**
- Modify: `src/agent/tools.ts`, `src/agent/systemPrompt.ts`
- Test: `src/agent/tools.test.ts`, `src/agent/runAgent.test.ts`

**Interfaces:**
- Produces: `export type AnswerParts = { headline: string; keyNumbers?: string; points: string[] }`
- Produces: the answer step becomes `{ kind: 'answer'; text: string; parts?: AnswerParts }`. `parts` is missing for plain-text replies.

- [ ] **Step 1: Write the failing tests**

In `tools.test.ts`, replace the `final_answer ends` test:

```ts
test('final_answer gives parts for the page and one text for follow-ups', async () => {
  const parts = { headline: 'West grew fastest: up 68%', keyNumbers: '$799K → $1.34M', points: ['North grew 19%', 'East fell 5%'] };
  const out = await fakes().toolbox.execute(call('final_answer', { headline: parts.headline, key_numbers: parts.keyNumbers, points: parts.points }));
  const text = 'West grew fastest: up 68%\n$799K → $1.34M\n• North grew 19%\n• East fell 5%';
  expect(out.final).toBe(text);
  expect(out.step).toEqual({ kind: 'answer', text, parts });
});

test('final_answer keeps what is usable when parts are badly shaped', async () => {
  const run = async (a: object) => (await fakes().toolbox.execute(call('final_answer', a))).step;
  expect(await run({ headline: 'H', key_numbers: 5, points: 'one point' })).toEqual({ kind: 'answer', text: 'H\n• one point', parts: { headline: 'H', points: ['one point'] } });
  expect(await run({ headline: 'H', points: ['a', ' ', 3, 'b', 'c', 'd'] })).toMatchObject({ parts: { points: ['a', 'b', 'c'] } });
  expect(await run({ headline: 'H' })).toEqual({ kind: 'answer', text: 'H', parts: { headline: 'H', points: [] } });
});
```

In `runAgent.test.ts`, in `system prompt rules`, replace the `5 sentences` line:

```ts
  expect(p).toContain('headline');
  expect(p).not.toContain('percentages are between 0 and 100');
  expect(p).toMatch(/do not run a query again/i);
```

- [ ] **Step 2:** Run `npm run test:unit -- src/agent`. Expected: these three tests FAIL, the rest pass.

- [ ] **Step 3: Change `final_answer` in `tools.ts`**

Arguments: `headline` (string, required), `key_numbers` (string), `points` (array of strings). Descriptions tell the AI: headline is one sentence that answers the question; key numbers is one short line; at most 3 short points that do not repeat the headline; round numbers for reading. A string for `points` counts as one point; blank and non-text points are dropped; keep the first 3. Update the `REQUIRED` entry to `headline`.

- [ ] **Step 4: Change `systemPrompt.ts`**

Replace rules 4, 5 and 6 with exactly:

```
4. When a chart helps, make one chart that shows what the question asks about (for growth, plot the growth, not the totals). Make sure last_result holds exactly the rows to plot, then call make_chart with a Vega-Lite spec (no data). Use plain words for axis titles, and one color unless color adds meaning.
5. Check your numbers before answering: totals add up, shares of a total are between 0 and 100 (growth can be negative or above 100), row counts make sense. If something looks off, re-run the analysis a different way. Do not run a query again when you already have its numbers.
6. Finish with final_answer: a one-sentence headline that answers the question, the key numbers in one short line, and up to 3 short points. Plain language, rounded numbers. If the data cannot answer the question, say so in the headline.
```

- [ ] **Step 5:** Run `npm run test:unit`. Expected: all pass.
- [ ] **Step 6:** Commit: `have the AI answer in parts: headline, key numbers and points`

### Task 2: Answer first, steps folded

**Files:**
- Modify: `src/ui/AnswerView.tsx`, `src/ui/StepCard.tsx`, `src/App.tsx`, `src/ui/HowToUse.tsx`
- Test: `src/ui/AnswerView.test.tsx`, `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: `AnswerParts` and the answer step from Task 1.
- Produces: `AnswerView({ step, chart }: { step: Extract<Step, { kind: 'answer' }>; chart?: Extract<Step, { kind: 'chart' }> })`

- [ ] **Step 1: Write the failing tests**

`AnswerView.test.tsx`: keep the HTML safety check for both a plain-text step and a step whose headline, key numbers and point each hold `<img src=x onerror=alert(1)>`: no `img` element, text visible. Add: a step with no key numbers and no points renders no list and no empty paragraph.

`smoke.spec.ts`:
- Change every `final_answer` reply from `{ text }` to `{ headline }`.
- `sample dataset → full agent run`: send headline `West leads.`, key numbers `$3.4M in total` and one point `East is last.`; make a second, earlier chart too. After the answer: all three texts and the chart are visible inside the `Answer` region, the SQL step is hidden, `See how it got this` is visible. Click it: SQL, Python and chart steps are visible, and the earlier chart's `svg` is wider than 200 px.
- New test `the answer is on screen when the steps fold`: at 375 × 700, hold the last AI reply, scroll to the bottom of the page, release it, expect the headline `toBeInViewport()`.
- New test `a plain text answer is still shown`: the AI replies with content `It is 4.` and no tool call; it is visible.
- Tests that look at steps after an answer click `See how it got this` first. The stop and limit tests stay unchanged: their steps must be open.

- [ ] **Step 2:** Run `npm run test:unit -- src/ui` and `npm run test:e2e`. Expected: the new and changed tests FAIL.

- [ ] **Step 3: `AnswerView`**

Order: headline, key numbers, chart with its title and the "first 5,000 points" note, points as a list. Without `parts`, show `text` as today's paragraph. Keep `aria-label="Answer"` and the soft grey card. Share the chart body with `StepCard` instead of copying it.

- [ ] **Step 4: Fold the steps in `App.tsx`**

- With an answer: `AnswerView` first, then `<details>` with the summary `See how it got this (N steps)` (`1 step` for one). Without an answer: the open list, as today.
- The chart in the answer is the last chart step with a `spec`. In the folded list that step says `This chart is shown in the answer above.` instead of drawing it twice.
- Put the step list in the page only while the `<details>` is open, so charts get their real width.
- When the answer arrives and the question's top is above the screen, scroll the question into view, below the top bar.
- Wrap the answer in an `aria-live="polite"` element that exists before the answer arrives, so screen readers announce it.

- [ ] **Step 5: `HowToUse.tsx`**: change the text of `Read the answer` to: `A short answer at the top sums up what it found. Open "See how it got this" to check the steps, or ask a follow-up question about the same data.`

- [ ] **Step 6:** Run `npm run test:unit`, then `npm run test:browser` and `npm run test:e2e`, then `npm run build`. Expected: all pass. Look at screenshots at 1280 and 375 px wide.
- [ ] **Step 7:** Commit: `show the answer first and fold the steps`

### Task 3: Publish and compare with real questions

**Files:**
- Modify: `README.md`, `docs/screenshot.png`

- [ ] **Step 1:** In `README.md`, change step 4 of `How to use it` to: `**Read the answer.** Click "See how it got this" to check the steps.`
- [ ] **Step 2:** Push `ai-data-analyst` and `main`. Expected: GitHub's tests and deploy succeed.
- [ ] **Step 3:** On the live site, ask the same three questions as before (about 20 of the 30 free AI calls) and compare:

| Question | Before |
|---|---|
| Which region grew fastest from 2023 to 2025? | Correct (West, 68%), 6 steps, chart showed 2025 revenue |
| Which city is the rainiest, and by how much? | Correct (Seattle, 923 mm more), 3 steps, chart matched |
| Plot monthly revenue for each product category. (demo database) | Correct, chart drawn |

Expected: numbers still correct, all three answered in parts, the chart matches the question. If one misses, change the instructions once and ask that question again; report what is left.

- [ ] **Step 4:** Take a new `docs/screenshot.png` from a real answer, update its alt text, commit `new README picture` and push.
