import type { LimitReason } from '../llm/types';

const TEXT: Record<LimitReason, string> = {
  visitor: "You've used today's free questions.",
  global: 'The free model is busy for today.',
  upstream: 'The free model is rate-limited right now.',
};

export function LimitBanner({ reason, onUseKey }: { reason: LimitReason; onUseKey: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-wash px-6 py-5 text-[17px]">
      <span><strong className="font-semibold">{TEXT[reason]}</strong> Try again later, or use your own free Gemini key.</span>
      <button type="button" onClick={onUseKey} className="rounded-full bg-accent px-5 py-2.5 text-[15px] text-white transition-colors hover:bg-accent-hover">Use my own key</button>
    </div>
  );
}
