"use client";

export function PrintConstitutionButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center justify-center border border-line-strong bg-surface px-5 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-ink print:hidden"
    >
      Print for record
    </button>
  );
}
