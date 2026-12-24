"use client";

import { useState, useTransition } from "react";
import { CATEGORY_IDS, type CategoryId } from "@/lib/classifier/schema";
import { CATEGORY_LABELS } from "@/lib/labels";
import { categoryTint } from "../ui/category";
import { correctCategoryAction } from "./ticket-actions";

// Desplegable de categoría de un ticket clasificado. No guarda al cambiarlo:
// corregir mueve el ticket a otro responsable y lo devuelve a Nuevo, así que
// pide pulsar «Guardar» para que un toque de teclado o de rueda no lo mueva sin querer.
export function CategorySelect({ ticketId, current }: { ticketId: string; current: CategoryId }) {
  const [selected, setSelected] = useState<CategoryId>(current);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const changed = selected !== current;

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await correctCategoryAction(ticketId, selected);
      if (!result.ok) {
        setError(result.error);
        setSelected(current);
      }
      // Con éxito, refresh() vuelve a pintar la fila con la categoría y el responsable nuevos.
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Categoría"
          value={selected}
          disabled={pending}
          onChange={(e) => setSelected(e.target.value as CategoryId)}
          className={`pill appearance-none bg-(image:--chevron) bg-[length:0.75rem] bg-[position:right_0.6rem_center] bg-no-repeat pr-7 transition-shadow hover:ring-1 hover:ring-current disabled:opacity-60 ${categoryTint(selected)}`}
        >
          {CATEGORY_IDS.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        {changed && (
          <>
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="btn-primary rounded-lg px-3 py-1"
            >
              {pending ? "Guardando…" : "Guardar"}
            </button>
            {!pending && (
              <button type="button" onClick={() => setSelected(current)} className="btn-text">
                Cancelar
              </button>
            )}
          </>
        )}
      </div>
      {error && (
        <span role="alert" className="text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
