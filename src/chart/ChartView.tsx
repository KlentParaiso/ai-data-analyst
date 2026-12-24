import { useEffect, useRef, useState } from 'react';
import embed from 'vega-embed';
import { shortChartError } from './prepareSpec';

// Matches the page: its font, quiet axes, blue first.
const THEME = {
  font: '-apple-system, BlinkMacSystemFont, "Inter Variable", system-ui, sans-serif',
  background: 'transparent',
  view: { stroke: null },
  axis: {
    labelColor: '#6e6e73', titleColor: '#1d1d1f', titleFontWeight: 500, labelFontSize: 12, titleFontSize: 12,
    gridColor: '#ebebed', domainColor: '#d2d2d7', tickColor: '#d2d2d7',
  },
  axisX: { labelAngle: 0, labelLimit: 120 },
  bar: { cornerRadiusTopLeft: 4, cornerRadiusTopRight: 4 },
  legend: { labelColor: '#6e6e73', titleColor: '#1d1d1f', labelFontSize: 12, titleFontWeight: 500 },
  title: { color: '#1d1d1f', fontWeight: 500, fontSize: 13, anchor: 'start' },
  mark: { color: '#0071e3' },
  range: { category: ['#0071e3', '#d9730d', '#1a8a5a', '#a2439b', '#86868b', '#a67c00', '#1c8db0', '#c4201a'] },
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
