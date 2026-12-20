import type { LimitReason } from '../llm/types';

const TEXT: Record<LimitReason, string> = {
  visitor: "You've used today's free questions.",
  global: 'The free model is busy for today.',
  upstream: 'The free model is rate-limited right now.',
};

export function LimitBanner({ reason, onUseKey }: { reason: LimitReason; onUseKey: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      <span><strong className="font-medium">{TEXT[reason]}</strong> Try again later, or use your own free Gemini key.</span>
      <button type="button" onClick={onUseKey} className="rounded-md bg-ink px-3 py-1.5 font-medium text-white">Use my own key</button>
    </div>
  );
}
