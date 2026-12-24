import { CONFIG } from '../config';
import type { ChatMessage, LlmClient } from '../llm/types';
import type { Step, Toolbox } from './tools';

const FORCE_ANSWER = 'You have used your analysis budget. Give your best answer now from the results so far, in at most 5 sentences.';

export async function runAgent(args: {
  question: string;
  /** Starts with the system message. */
  history: ChatMessage[];
  llm: LlmClient;
  toolbox: Toolbox;
  maxCalls?: number;
  onStep: (s: Step) => void;
  signal?: AbortSignal;
}): Promise<{ answer: string | null; history: ChatMessage[]; freeCallsLeft: number | null }> {
  const maxCalls = args.maxCalls ?? CONFIG.maxModelCalls;
  const history: ChatMessage[] = [...args.history, { role: 'user', content: args.question }];
  let freeCallsLeft: number | null = null;
  // Stop waiting the moment the visitor presses Stop; a step already running finishes in the background.
  const untilStopped = <T>(p: Promise<T>): Promise<T> => {
    const s = args.signal;
    if (!s) return p;
    return new Promise<T>((resolve, reject) => {
      const onAbort = () => reject(s.reason);
      s.addEventListener('abort', onAbort, { once: true });
      p.then(resolve, reject).finally(() => s.removeEventListener('abort', onAbort));
    });
  };

  for (let call = 1; call <= maxCalls; call++) {
    args.signal?.throwIfAborted();
    const lastCall = call === maxCalls;
    if (lastCall) history.push({ role: 'user', content: FORCE_ANSWER });
    const res = await untilStopped(args.llm(lastCall ? { messages: history } : { messages: history, tools: args.toolbox.defs }, args.signal));
    freeCallsLeft = res.freeCallsLeft ?? freeCallsLeft;
    const msg = res.message;
    history.push(msg);

    if (!msg.tool_calls?.length || lastCall) {
      const answer = msg.content?.trim() || null;
      if (answer) args.onStep({ kind: 'answer', text: answer });
      return { answer, history, freeCallsLeft };
    }
    if (msg.content?.trim()) args.onStep({ kind: 'thinking', text: msg.content.trim() });

    let final: string | undefined;
    const stillWorking = msg.tool_calls.some((tc) => tc.function.name === 'run_sql' || tc.function.name === 'run_python');
    for (const tc of msg.tool_calls) {
      // An answer sent along with a query was written before its result was known, so it is a guess.
      if (stillWorking && tc.function.name === 'final_answer') {
        history.push({ role: 'tool', tool_call_id: tc.id, content: 'Not shown yet: read the results first, then call final_answer.' });
        continue;
      }
      const out = await untilStopped(args.toolbox.execute(tc));
      history.push({ role: 'tool', tool_call_id: tc.id, content: out.forModel });
      args.onStep(out.step);
      if (out.final !== undefined) final = out.final;
    }
    if (final !== undefined) return { answer: final, history, freeCallsLeft };
  }
  return { answer: null, history, freeCallsLeft }; // only reached when maxCalls < 1
}

/** Next question's history: the system message plus the last few questions and answers, without the
 *  earlier tool calls and results, so a long chat never outgrows the request size limit. */
export function rememberTurn(history: ChatMessage[], question: string, answer: string | null, keepTurns = 6): ChatMessage[] {
  const [system, ...turns] = history;
  const next: ChatMessage[] = [...turns, { role: 'user', content: question }, { role: 'assistant', content: answer ?? 'I could not answer that question.' }];
  return [system, ...next.slice(-keepTurns * 2)];
}
