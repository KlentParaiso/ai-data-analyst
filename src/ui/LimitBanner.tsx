import type { LimitReason } from '../llm/types';

const TEXT: Record<LimitReason, string> = {
  visitor: "You've used today's free questions.",
  global: 'The free model is busy for today.',
  upstream: 'The free model is rate-limited right now.',
};

export function LimitBanner({ reason, onUseKey }: { reason: LimitReason; onUseKey: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm">
      <span>{TEXT[reason]} You can try again later, or use your own free Gemini key.</span>
      <button type="button" onClick={onUseKey} className="rounded bg-amber-700 px-3 py-1.5 font-medium text-white">Use my own key</button>
    </div>
  );
}
