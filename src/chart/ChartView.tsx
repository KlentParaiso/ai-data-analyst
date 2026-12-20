import { useEffect, useRef, useState } from 'react';
import embed from 'vega-embed';

export function ChartView({ spec }: { spec: object }) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    let finalize: (() => void) | undefined;
    setError(null);
    embed(ref.current, spec as never, { actions: false, renderer: 'svg' })
      .then((r) => (finalize = () => r.finalize()))
      .catch((e: Error) => setError(e.message));
    return () => finalize?.();
  }, [spec]);
  return (
    <div>
      <div ref={ref} className="w-full" />
      {error && <p className="text-sm text-red-700">Chart could not be drawn: {error}</p>}
    </div>
  );
}
