import { useEffect, useRef, useState } from 'react';
import embed from 'vega-embed';
import { shortChartError } from './prepareSpec';

// Matches the page: IBM Plex, quiet axes, the page's palette.
const THEME = {
  font: 'IBM Plex Sans, sans-serif',
  background: 'transparent',
  view: { stroke: null },
  axis: {
    labelColor: '#5a6170', titleColor: '#14171f', titleFontWeight: 500, labelFontSize: 11, titleFontSize: 12,
    gridColor: '#e2e5ea', domainColor: '#c9ced6', tickColor: '#c9ced6',
  },
  axisX: { labelAngle: 0, labelLimit: 120 },
  bar: { cornerRadiusTopLeft: 2, cornerRadiusTopRight: 2 },
  legend: { labelColor: '#5a6170', titleColor: '#14171f', labelFontSize: 11, titleFontWeight: 500 },
  title: { color: '#14171f', fontWeight: 500, fontSize: 13, anchor: 'start' },
  mark: { color: '#1e3a8a' },
  range: { category: ['#1e3a8a', '#23775a', '#9a6412', '#2457c5', '#8a3b6e', '#4b5563', '#5b8c2a', '#b04a2f'] },
};

export function ChartView({ spec }: { spec: object }) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    let finalize: (() => void) | undefined;
    setError(null);
    embed(ref.current, spec as never, { actions: false, renderer: 'svg', config: THEME as never })
      .then((r) => (finalize = () => r.finalize()))
      .catch((e: Error) => setError(shortChartError(e.message)));
    return () => finalize?.();
  }, [spec]);
  return (
    <div>
      <div ref={ref} className="w-full" />
      {error && <p className="mt-2 text-sm text-danger">The chart could not be drawn: {error}</p>}
    </div>
  );
}
