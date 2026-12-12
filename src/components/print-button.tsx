"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-ardoise hover:bg-slate-50"
    >
      🖨 Imprimer
    </button>
  );
}
