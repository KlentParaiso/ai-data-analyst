import { CONFIG } from '../config';
import { blobWorker } from '../blobWorker';
import pythonWorkerUrl from './pythonWorker.ts?worker&url';

export type PythonResult = {
  ok: boolean;
  stdout: string;
  value: string | null;
  error: string | null;
  /** Set when the code assigns `result = <DataFrame>`. */
  resultCsv: string | null;
};

export interface PythonRunner {
  run(code: string, inputs: { dfCsv: string | null; lastResultCsv: string | null }): Promise<PythonResult>;
  dispose(): void;
}

type WorkerReply = { id: number; started?: true; result?: PythonResult };

export function createPythonRunner(opts: { timeoutMs?: number } = {}): PythonRunner {
  const timeoutMs = opts.timeoutMs ?? CONFIG.pythonTimeoutMs;
  let worker: Worker | null = null;
  let nextId = 0;
  let queue: Promise<unknown> = Promise.resolve();

  const start = () => (worker ??= blobWorker(pythonWorkerUrl, 'module'));

  const runOne = (code: string, inputs: { dfCsv: string | null; lastResultCsv: string | null }) =>
    new Promise<PythonResult>((resolve) => {
      const w = start();
      const id = ++nextId;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const onTimeout = () => {
        w.removeEventListener('message', onMessage);
        w.terminate();
        worker = null;
        const secs = Math.round(timeoutMs / 1000);
        resolve({ ok: false, stdout: '', value: null, resultCsv: null,
          error: `Timed out after ${secs} s; Python was restarted, so earlier variables are gone.` });
      };
      // The timer starts once Python has loaded, so the first download doesn't count against it.
      const onMessage = (ev: MessageEvent<WorkerReply>) => {
        if (ev.data.id !== id) return;
        if (ev.data.started) {
          timer = setTimeout(onTimeout, timeoutMs);
          return;
        }
        clearTimeout(timer);
        w.removeEventListener('message', onMessage);
        resolve(ev.data.result!);
      };
      w.addEventListener('message', onMessage);
      w.postMessage({ id, code, ...inputs });
    });

  return {
    run(code, inputs) {
      const p = queue.then(() => runOne(code, inputs));
      queue = p.catch(() => {});
      return p;
    },
    dispose() {
      worker?.terminate();
      worker = null;
    },
  };
}
