"use client";

import { useState } from "react";
import { SKISET_DEFAULT_DISCOUNT, SKISET_GRIDS } from "@/lib/skiset-grid";

const input = "w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm";

/**
 * Saisie des prix d'un pack ski pour 1 à 15 jours. Une gamme Skiset et une
 * remise remplissent la grille, que l'on peut ensuite ajuster à la main.
 */
export function SkiPriceGrid({ initial }: { initial: (number | null)[] }) {
  const [values, setValues] = useState<string[]>(
    initial.map((cents) => (cents == null ? "" : (cents / 100).toFixed(2))),
  );
  const [gridId, setGridId] = useState<string>(SKISET_GRIDS[0].id);
  const [discount, setDiscount] = useState(String(SKISET_DEFAULT_DISCOUNT));

  const apply = () => {
    const grid = SKISET_GRIDS.find((g) => g.id === gridId);
    const pct = Math.min(100, Math.max(0, Number(discount) || 0));
    if (!grid) return;
    setValues(
      grid.prices.map((price) => ((price * (100 - pct)) / 100).toFixed(2)),
    );
  };

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 p-4">
      <div>
        <p className="text-sm font-semibold text-ardoise">
          Prix TTC selon la durée de location (€) *
        </p>
        <p className="text-xs text-slate-500">
          Le client choisit de 1 à 15 jours et paie le prix de la durée choisie.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-3 text-sm">
        <label className="block">
          <span className="text-slate-600">Gamme Skiset 2026/27</span>
          <select
            value={gridId}
            onChange={(e) => setGridId(e.target.value)}
            className={`${input} mt-1`}
          >
            {SKISET_GRIDS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block w-24">
          <span className="text-slate-600">Remise %</span>
          <input
            type="number"
            min="0"
            max="100"
            step="1"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            className={`${input} mt-1`}
          />
        </label>
        <button
          type="button"
          onClick={apply}
          className="rounded-lg bg-ardoise px-4 py-2 font-semibold text-white hover:bg-ardoise/90"
        >
          Remplir la grille
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {values.map((value, i) => (
          <label key={i} className="block text-xs text-slate-600">
            {i + 1} jour{i > 0 ? "s" : ""}
            <input
              name={`skiPrice${i + 1}`}
              type="number"
              min="0"
              step="0.01"
              required
              value={value}
              onChange={(e) =>
                setValues((previous) =>
                  previous.map((v, j) => (j === i ? e.target.value : v)),
                )
              }
              className={`${input} mt-0.5`}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
