"use client";

import { useEffect } from "react";

export function PrintButton({
  label = "Imprimer",
  auto = false,
}: {
  label?: string;
  auto?: boolean;
}) {
  useEffect(() => {
    if (auto) {
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [auto]);
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-lg bg-sapin px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark"
    >
      {label}
    </button>
  );
}
