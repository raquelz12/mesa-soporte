"use client";

import { useState, useTransition } from "react";
import { categoryLabel } from "@/lib/labels";
import { getUnclassifiedAction, retryTicketAction } from "./ticket-actions";
import { BatchControls, useBatch } from "./use-batch";

// En cada fila «Sin clasificar»: la etiqueta y «Reintentar».
// Si sale bien, refresh() vuelve a pintar la fila con su categoría y su responsable.
export function RetryButton({ ticketId }: { ticketId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function retry() {
    setError(null);
    startTransition(async () => {
      const result = await retryTicketAction(ticketId);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-900">{categoryLabel(null)}</span>
        <button
          type="button"
          onClick={retry}
          disabled={pending}
          className="text-gray-900 underline disabled:opacity-50"
        >
          {pending ? "Reintentando…" : "Reintentar"}
        </button>
      </div>
      {error && (
        <span role="alert" className="text-red-700">
          {error}
        </span>
      )}
    </div>
  );
}

// «Reintentar todos (N)» junto a los filtros, con el mismo bucle que la importación.
export function RetryAllButton({ count }: { count: number }) {
  const [subjects, setSubjects] = useState(new Map<string, string>());
  const batch = useBatch({
    runOne: async (id) => {
      const result = await retryTicketAction(id);
      return { usedModel: true, error: result.ok ? undefined : result.error };
    },
    doneMessage: "Reintento terminado.",
    stoppedMessage: "Reintento detenido.",
  });

  async function getPlan() {
    const plan = await getUnclassifiedAction();
    if ("error" in plan) return { message: plan.error };
    if (plan.tickets.length === 0) return { message: "No queda ningún ticket sin clasificar." };
    setSubjects(new Map(plan.tickets.map((t) => [t.id, t.subject])));
    return { ids: plan.tickets.map((t) => t.id) };
  }

  // Cada acierto refresca la página y baja N; al llegar a 0 el componente sigue
  // montado mientras haya bucle o mensaje que enseñar.
  if (count === 0 && batch.phase === "idle" && !batch.message && batch.failures.length === 0) return null;

  return (
    <section className="mb-6">
      <BatchControls
        batch={batch}
        label={`Reintentar todos (${count})`}
        onStart={() => batch.start(getPlan)}
        failureHint="Puedes volver a reintentarlos más tarde."
        labelFor={(id) => subjects.get(id) ?? id}
      />
    </section>
  );
}
