export function Footer({ freeCallsLeft }: { freeCallsLeft: number | null }) {
  return (
    <footer className="mt-8 border-t border-stone-300 pt-3 text-sm text-stone-600">
      <p>Free model — don't upload private data.</p>
      {freeCallsLeft !== null && <p>Free AI calls left today: {freeCallsLeft}</p>}
    </footer>
  );
}
