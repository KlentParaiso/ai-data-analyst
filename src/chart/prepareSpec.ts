import { CONFIG } from '../config';
import type { Row } from '../data/types';

const SCHEMA = 'https://vega.github.io/schema/vega-lite/v6.json';

/** Removes every `data`/`datasets` key (so a spec can never fetch a URL) and every `href` key (so a click cannot open one). */
function stripData(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(stripData);
  if (node === null || typeof node !== 'object') return node;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node)) if (k !== 'data' && k !== 'datasets' && k !== 'href') out[k] = stripData(v);
  return out;
}

export function prepareSpec(spec: unknown, data: Row[]): { spec: object; truncated: boolean } {
  if (spec === null || typeof spec !== 'object' || Array.isArray(spec)) throw new Error('Invalid chart spec');
  const truncated = data.length > CONFIG.chartMaxPoints;
  const clean = stripData(spec) as Record<string, unknown>;
  return {
    spec: {
      ...clean,
      $schema: SCHEMA,
      width: clean.width ?? 'container',
      height: clean.height ?? 260,
      data: { values: truncated ? data.slice(0, CONFIG.chartMaxPoints) : data },
    },
    truncated,
  };
}
