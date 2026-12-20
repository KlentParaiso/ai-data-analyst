/// <reference lib="webworker" />
import { loadPyodide, version, type PyodideInterface } from 'pyodide';
import type { PythonResult } from './pythonRunner';
import { CONFIG } from '../config';

// Python may only download its own packages. The page policy allows Google's API (for visitors' own
// keys), so without this a prompt-injected script could upload data there with an attacker's key.
const PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${version}/full/`;
const realFetch = self.fetch.bind(self);
self.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input), self.location.href).href;
  return url.startsWith(PYODIDE_CDN) ? realFetch(input, init) : Promise.reject(new TypeError('Python has no internet access.'));
};
for (const name of ['XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker', 'SharedWorker', 'WebTransport']) {
  delete (self as unknown as Record<string, unknown>)[name];
}

export type RunMessage = { id: number; code: string; dfCsv: string | null; lastResultCsv: string | null };

let pyPromise: Promise<PyodideInterface> | null = null;

function getPy() {
  pyPromise ??= (async () => {
    const py = await loadPyodide({ indexURL: `https://cdn.jsdelivr.net/pyodide/v${version}/full/` });
    await py.loadPackage(['pandas', 'numpy'], { messageCallback: () => {} });
    await py.runPythonAsync('import pandas as pd\nimport numpy as np');
    return py;
  })();
  return pyPromise;
}

const SETUP = `
import os
df = pd.read_csv('/tmp/df.csv') if os.path.exists('/tmp/df.csv') else None
last_result = pd.read_csv('/tmp/last.csv') if os.path.exists('/tmp/last.csv') else None
result = None
`;

function writeOrRemove(py: PyodideInterface, path: string, text: string | null) {
  if (text !== null) py.FS.writeFile(path, text);
  else if (py.FS.analyzePath(path).exists) py.FS.unlink(path);
}

async function run(msg: RunMessage): Promise<PythonResult> {
  const py = await getPy();
  let stdout = '';
  // Stop collecting at the cap, so a print in a loop can't freeze the page.
  const print = (s: string) => {
    if (stdout.length >= CONFIG.pythonPrintMaxChars) return;
    stdout += s + '\n';
    if (stdout.length >= CONFIG.pythonPrintMaxChars) stdout = stdout.slice(0, CONFIG.pythonPrintMaxChars) + '\n…[output cut]\n';
  };
  py.setStdout({ batched: print });
  py.setStderr({ batched: print });
  try {
    // shortcut: df is re-read from CSV on every run; cache it if large files make runs slow.
    writeOrRemove(py, '/tmp/df.csv', msg.dfCsv);
    writeOrRemove(py, '/tmp/last.csv', msg.lastResultCsv);
    await py.runPythonAsync(SETUP);
    const v = await py.runPythonAsync(msg.code);
    let value: string | null = null;
    if (v !== undefined && v !== null) {
      const str = py.globals.get('str');
      value = String(str(v));
      if (typeof v === 'object' && 'destroy' in v) (v as { destroy(): void }).destroy();
    }
    // One row over the limit, so the page can tell the result was cut.
    const n = CONFIG.maxResultRows + 1;
    const resultCsv = py.runPython(
      `result.head(${n}).to_csv(index=False) if isinstance(result, pd.DataFrame) else (result.head(${n}).to_frame().to_csv(index=False) if isinstance(result, pd.Series) else None)`,
    ) as string | undefined;
    return { ok: true, stdout, value, error: null, resultCsv: resultCsv ?? null };
  } catch (e) {
    const lines = String((e as Error).message).trim().split('\n');
    return { ok: false, stdout, value: null, error: lines.slice(-15).join('\n'), resultCsv: null };
  }
}

self.onmessage = async (ev: MessageEvent<RunMessage>) => {
  try {
    // Downloads (Python itself, then any extra package the code imports) happen before the time limit starts.
    const py = await getPy();
    await py.loadPackagesFromImports(ev.data.code, { messageCallback: () => {} });
  } catch (e) {
    pyPromise = null; // try the download again next time
    const error = `Python could not be loaded (${(e as Error).message}). Check the internet connection and try again.`;
    self.postMessage({ id: ev.data.id, result: { ok: false, stdout: '', value: null, error, resultCsv: null } });
    return;
  }
  self.postMessage({ id: ev.data.id, started: true });
  const result = await run(ev.data);
  self.postMessage({ id: ev.data.id, result });
};
