import { CONFIG } from '../config';
import type { Row } from '../data/types';
import { compile, type TopLevelSpec } from 'vega-lite';

/** Vega errors quote the whole spec, data included; keep only the words. */
export function shortChartError(message: string): string {
  return message.replace(/\s*\{[\s\S]*\}/, '').trim();
}

const SCHEMA = 'https://vega.github.io/schema/vega-lite/v6.json';

type Channel = { field?: unknown; title?: unknown; aggregate?: unknown; scale?: unknown; axis?: { title?: unknown }; legend?: { title?: unknown } };

/** The free AI often ignores the chart rules in its instructions: raw column names on axes, and a color per bar that only repeats the axis. */
function tidyEncoding(encoding: Record<string, Channel | undefined>) {
  const out = { ...encoding };
  const { x, y, color } = encoding;
  if (color?.field && !color.scale && (color.field === x?.field || color.field === y?.field)) delete out.color;
  for (const name of ['x', 'y', 'color']) {
    const c = out[name];
    if (typeof c?.field !== 'string' || c.aggregate || [c.title, c.axis?.title, c.legend?.title].some((t) => t !== undefined)) continue;
    const words = c.field.replace(/_+/g, ' ').trim();
    out[name] = { ...c, title: words.charAt(0).toUpperCase() + words.slice(1) };
  }
  return out;
}

/** Removes every `data`/`datasets` key (so a spec can never fetch a URL) and every `href` key (so a click cannot open one). */
function stripData(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(stripData);
  if (node === null || typeof node !== 'object') return node;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node)) if (k !== 'data' && k !== 'datasets' && k !== 'href') {
    const clean = stripData(v);
    out[k] = k === 'encoding' && clean !== null && typeof clean === 'object' ? tidyEncoding(clean as Record<string, Channel>) : clean;
  }
  return out;
}

export function prepareSpec(spec: unknown, data: Row[]): { spec: object; truncated: boolean } {
  if (spec === null || typeof spec !== 'object' || Array.isArray(spec)) throw new Error('Invalid chart spec');
  const truncated = data.length > CONFIG.chartMaxPoints;
  const clean = stripData(spec) as Record<string, unknown>;
  const ready = {
    ...clean,
    $schema: SCHEMA,
    width: clean.width ?? 'container',
    height: clean.height ?? 260,
    data: { values: truncated ? data.slice(0, CONFIG.chartMaxPoints) : data },
  };
  // Check it now, so a spec that cannot be drawn goes back to the AI as an error it can fix.
  try {
    compile(ready as TopLevelSpec);
  } catch (e) {
    throw new Error(shortChartError((e as Error).message));
  }
  return { spec: ready, truncated };
}
