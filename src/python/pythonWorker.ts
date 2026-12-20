/// <reference lib="webworker" />
import { loadPyodide, version, type PyodideInterface } from 'pyodide';
import type { PythonResult } from './pythonRunner';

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
  py.setStdout({ batched: (s) => (stdout += s + '\n') });
  py.setStderr({ batched: (s) => (stdout += s + '\n') });
  try {
    // shortcut: df is re-read from CSV on every run; cache it if large files make runs slow.
    writeOrRemove(py, '/tmp/df.csv', msg.dfCsv);
    writeOrRemove(py, '/tmp/last.csv', msg.lastResultCsv);
    await py.runPythonAsync(SETUP);
    await py.loadPackagesFromImports(msg.code, { messageCallback: () => {} });
    const v = await py.runPythonAsync(msg.code);
    let value: string | null = null;
    if (v !== undefined && v !== null) {
      const str = py.globals.get('str');
      value = String(str(v));
      if (typeof v === 'object' && 'destroy' in v) (v as { destroy(): void }).destroy();
    }
    const resultCsv = py.runPython(
      "result.to_csv(index=False) if isinstance(result, pd.DataFrame) else (result.to_frame().to_csv(index=False) if isinstance(result, pd.Series) else None)",
    ) as string | undefined;
    return { ok: true, stdout, value, error: null, resultCsv: resultCsv ?? null };
  } catch (e) {
    const lines = String((e as Error).message).trim().split('\n');
    return { ok: false, stdout, value: null, error: lines.slice(-15).join('\n'), resultCsv: null };
  }
}

self.onmessage = async (ev: MessageEvent<RunMessage>) => {
  try {
    await getPy();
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
