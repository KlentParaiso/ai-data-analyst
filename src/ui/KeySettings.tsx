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
    <dialog ref={ref} onClose={onClose} aria-labelledby="key-title" className="m-auto w-full max-w-md rounded-lg p-5 backdrop:bg-black/40">
      <h2 id="key-title" className="text-lg font-semibold">Use my own Gemini key</h2>
      <p className="mt-1 text-sm text-stone-600">
        Your key goes straight from this browser to Google and is never sent to this site. Get a free key in Google AI Studio.
      </p>
      <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); setUserKey(key, remember); onClose(); }}>
        <label className="flex flex-col text-sm font-medium">
          Gemini API key
          <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)}
            className="mt-1 rounded border border-stone-300 px-2 py-1.5" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Remember on this device
        </label>
        <div className="flex justify-between gap-2">
          <button type="button" className="text-sm text-red-800 underline" onClick={() => { clearUserKey(); setKey(''); onClose(); }}>Remove key</button>
          <div className="flex gap-2">
            <button type="button" className="rounded border border-stone-300 px-3 py-1.5 text-sm" onClick={onClose}>Cancel</button>
            <button type="submit" className="rounded bg-stone-900 px-3 py-1.5 text-sm font-medium text-white">Save</button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
