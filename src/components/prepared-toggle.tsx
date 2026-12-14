"use client";

import { useState, useTransition } from "react";
import { togglePrepared } from "@/app/admin/actions";

/** Grosse case tactile « préparée / à préparer », enregistrée immédiatement. */
export function PreparedToggle({
  id,
  done: initial,
  className = "",
}: {
  id: string;
  done: boolean;
  className?: string;
}) {
  const [done, setDone] = useState(initial);
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      aria-pressed={done}
      onClick={() => {
        const next = !done;
        setDone(next);
        start(async () => {
          try {
            await togglePrepared(id, next);
          } catch {
            setDone(!next);
          }
        });
      }}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
        done
          ? "border-emerald-600 bg-emerald-600 text-white"
          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
      } ${pending ? "opacity-70" : ""} ${className}`}
    >
      <span
        aria-hidden
        className={`flex h-5 w-5 items-center justify-center rounded border-2 text-xs leading-none ${
          done ? "border-white bg-white text-emerald-600" : "border-slate-400"
        }`}
      >
        {done ? "✓" : ""}
      </span>
      {done ? "Préparée" : "À préparer"}
    </button>
  );
}
