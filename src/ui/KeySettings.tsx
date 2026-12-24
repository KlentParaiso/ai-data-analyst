import { useEffect, useRef, useState } from 'react';
import { clearUserKey, getUserKey, setUserKey } from '../llm/keyStore';

export function KeySettings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState('');
  const [remember, setRemember] = useState(false);
  useEffect(() => {
    if (open) { setKey(getUserKey() ?? ''); ref.current?.showModal?.(); }
    else ref.current?.close?.();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="key-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-surface p-6 text-ink sm:p-8 shadow-2xl backdrop:bg-black/40">
      <h2 id="key-title" className="text-2xl font-semibold tracking-tight">Use your own Gemini key</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        Calls go straight from this browser to Google and skip the daily free limit. The key is never sent to this site. Get a free key in Google AI Studio.
      </p>
      <form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); setUserKey(key, remember); onClose(); }}>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Gemini API key
          <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)}
            className="rounded-xl border border-[#86868b] px-4 py-3 font-mono text-base font-normal outline-none focus:border-accent focus:ring-3 focus:ring-accent/25" />
        </label>
        <label className="flex items-center gap-2 py-1 text-[15px]">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-accent" />
          Remember on this device
        </label>
        <div className="flex flex-wrap-reverse items-center justify-between gap-2 whitespace-nowrap pt-2">
          <button type="button" className="py-2 text-[15px] text-danger hover:underline"
            onClick={() => { clearUserKey(); setKey(''); onClose(); }}>Remove key</button>
          <div className="flex gap-2">
            <button type="button" className="rounded-full bg-wash px-5 py-2.5 text-[15px] transition-colors hover:bg-wash-hover" onClick={onClose}>Cancel</button>
            <button type="submit" className="rounded-full bg-accent px-5 py-2.5 text-[15px] text-white transition-colors hover:bg-accent-hover">Save key</button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
