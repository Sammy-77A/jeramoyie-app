"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center justify-center gap-2 border border-accent-700 bg-accent-600 px-5 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-accent-700 print:hidden"
    >
      Print statement
    </button>
  );
}
