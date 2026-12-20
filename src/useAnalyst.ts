import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadCsv } from './data/duckdbSource';
import { createPostgresDemoSource } from './data/postgresDemoSource';
import type { DataSource, QueryResult } from './data/types';
import { createPythonRunner } from './python/pythonRunner';
import { createLlmClient } from './llm/llmClient';
import { getUserKey } from './llm/keyStore';
import { LimitError, type ChatMessage, type LimitReason } from './llm/types';
import { createToolbox, type Step, type Toolbox } from './agent/tools';
import { rememberTurn, runAgent } from './agent/runAgent';
import { buildSystemPrompt } from './agent/systemPrompt';

export type Sample = { id: string; file: string; title: string; questions: string[]; postgres?: true };

// Not a CSV file, so it is listed here rather than in the generated samples.json.
const DEMO_DB: Sample = {
  id: 'demo_db', file: '3 tables', title: 'Demo database (Postgres)', postgres: true,
  questions: [
    'Which country brings in the most revenue?',
    'Who are the top 5 customers by total spend, and what do they buy most?',
    'Plot monthly revenue for each product category.',
  ],
};
export type Turn = { question: string; steps: Step[]; answer: string | null; done: boolean; stopped?: boolean };

const BASE = import.meta.env.BASE_URL;

export function useAnalyst() {
  const llm = useMemo(() => createLlmClient({ getUserKey }), []);
  const python = useMemo(() => createPythonRunner(), []);
  useEffect(() => () => python.dispose(), [python]);

  const [samples, setSamples] = useState<Sample[]>([]);
  const [sampleId, setSampleId] = useState<string | null>(null);
  const [source, setSource] = useState<DataSource | null>(null);
  const [preview, setPreview] = useState<QueryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState<LimitReason | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [freeCallsLeft, setFreeCallsLeft] = useState<number | null>(null);
  const toolbox = useRef<Toolbox | null>(null);
  const history = useRef<ChatMessage[]>([]);
  const running = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch(`${BASE}samples/samples.json`).then((r) => r.json()).then((list: Sample[]) => setSamples([...list, DEMO_DB])).catch(() => setSamples([DEMO_DB]));
  }, []);

  const useSource = useCallback(async (make: () => Promise<DataSource>, id: string | null) => {
    setLoading(true);
    setLoadError(null);
    setTurns([]);
    setLimit(null);
    setError(null);
    try {
      const src = await make();
      setPreview(await src.query(src.previewSql ?? 'SELECT * FROM data LIMIT 5'));
      toolbox.current = createToolbox({ source: src, python });
      history.current = [{ role: 'system', content: buildSystemPrompt(await src.describe(), src.dialect) }];
      setSource(src);
      setSampleId(id);
    } catch (e) {
      setSource(null);
      setPreview(null);
      setLoadError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [python]);

  const loadFile = (f: File) => useSource(() => loadCsv(f), null);
  const loadSample = (id: string) => {
    const s = samples.find((x) => x.id === id);
    if (!s) return;
    if (s.postgres) return useSource(async () => createPostgresDemoSource(), id);
    return useSource(async () => {
      const res = await fetch(`${BASE}samples/${s.file}`);
      return loadCsv({ name: s.file, text: await res.text() });
    }, id);
  };

  const ask = async (question: string) => {
    if (!toolbox.current || busy) return;
    setBusy(true);
    setLimit(null);
    setError(null);
    const index = turns.length;
    setTurns((t) => [...t, { question, steps: [], answer: null, done: false }]);
    const update = (fn: (t: Turn) => Turn) => setTurns((all) => all.map((t, i) => (i === index ? fn(t) : t)));
    const ctrl = (running.current = new AbortController());
    try {
      const out = await runAgent({
        question, history: history.current, llm, toolbox: toolbox.current, signal: ctrl.signal,
        onStep: (s) => update((t) => ({ ...t, steps: [...t.steps, s] })),
      });
      history.current = rememberTurn(history.current, question, out.answer);
      if (out.freeCallsLeft !== null) setFreeCallsLeft(out.freeCallsLeft);
      update((t) => ({ ...t, answer: out.answer, done: true }));
    } catch (e) {
      update((t) => ({ ...t, done: true, stopped: ctrl.signal.aborted }));
      if (ctrl.signal.aborted) return;
      if (e instanceof LimitError) {
        setLimit(e.reason);
        if (e.reason === 'visitor') setFreeCallsLeft(0);
      } else setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const stop = () => running.current?.abort();

  const suggestions = samples.find((s) => s.id === sampleId)?.questions ?? [];
  return { samples, source, preview, loading, loadError, loadFile, loadSample, turns, ask, stop, busy, limit, error, freeCallsLeft, suggestions };
}
