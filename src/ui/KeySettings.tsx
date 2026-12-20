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
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-rule bg-surface p-6 text-ink shadow-xl backdrop:bg-ink/30">
      <h2 id="key-title" className="text-lg font-semibold">Use your own Gemini key</h2>
      <p className="mt-1.5 text-sm text-muted">
        Calls go straight from this browser to Google and skip the daily free limit. The key is never sent to this site. Get a free key in Google AI Studio.
      </p>
      <form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); setUserKey(key, remember); onClose(); }}>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Gemini API key
          <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)}
            className="rounded-md border border-rule px-3 py-2 font-mono text-[13px] font-normal outline-none focus:border-accent" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-accent" />
          Remember on this device
        </label>
        <div className="flex items-center justify-between gap-2 pt-2">
          <button type="button" className="text-sm text-danger underline-offset-4 hover:underline"
            onClick={() => { clearUserKey(); setKey(''); onClose(); }}>Remove key</button>
          <div className="flex gap-2">
            <button type="button" className="rounded-md border border-rule px-3 py-1.5 text-sm" onClick={onClose}>Cancel</button>
            <button type="submit" className="rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-white">Save key</button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
