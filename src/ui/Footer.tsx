export function Footer({ freeCallsLeft }: { freeCallsLeft: number | null }) {
  return (
    <footer className="flex flex-wrap justify-between gap-2 border-t border-rule pt-4 text-[13px] text-muted">
      <p>Free model — don't upload private data.</p>
      {freeCallsLeft !== null && <p className="font-mono text-[12px]">Free AI calls left today: {freeCallsLeft}</p>}
    </footer>
  );
}
