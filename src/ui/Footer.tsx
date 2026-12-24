export function Footer({ freeCallsLeft }: { freeCallsLeft: number | null }) {
  return (
    <footer className="flex flex-wrap justify-between gap-2 border-t border-rule pt-5 text-xs text-muted">
      <p>Free model — don't upload private data.</p>
      {freeCallsLeft !== null && <p>Free AI calls left today: {freeCallsLeft}</p>}
    </footer>
  );
}
