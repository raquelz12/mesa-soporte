"use client";

import { useState, useTransition } from "react";
import { changeOwnerAction } from "./actions";

export type OwnerOption = { id: string; full_name: string };

// Desplegable de responsable de una categoría. Como al corregir un ticket, no
// guarda al cambiarlo: mueve tickets de un tablero a otro, así que antes dice
// cuántos y pide pulsar «Guardar».
export function OwnerSelect({
  categoryId,
  categoryName,
  current,
  owners,
  openTickets,
}: {
  categoryId: string;
  categoryName: string;
  current: string | null;
  owners: OwnerOption[];
  openTickets: number;
}) {
  const [selected, setSelected] = useState(current ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const changed = selected !== (current ?? "");
  const newOwner = owners.find((o) => o.id === selected)?.full_name;

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await changeOwnerAction(categoryId, selected);
      if (!result.ok) {
        setError(result.error);
        setSelected(current ?? "");
      }
      // Con éxito, refresh() vuelve a pintar la página con el responsable nuevo.
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={`Responsable de ${categoryName}`}
          value={selected}
          disabled={pending}
          onChange={(e) => setSelected(e.target.value)}
          className="field py-1.5"
        >
          {current === null && <option value="">Sin responsable</option>}
          {owners.map((o) => (
            <option key={o.id} value={o.id}>
              {o.full_name}
            </option>
          ))}
        </select>
        {changed && (
          <>
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="btn-primary rounded-lg px-3 py-1.5"
            >
              {pending ? "Guardando…" : "Guardar"}
            </button>
            {!pending && (
              <button
                type="button"
                onClick={() => setSelected(current ?? "")}
                className="btn-text"
              >
                Cancelar
              </button>
            )}
          </>
        )}
      </div>
      {changed && openTickets > 0 && (
        <span className="text-muted">
          {openTickets === 1
            ? `Al guardar, 1 ticket abierto pasará a ${newOwner}.`
            : `Al guardar, ${openTickets} tickets abiertos pasarán a ${newOwner}.`}
        </span>
      )}
      {error && (
        <span role="alert" className="text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
