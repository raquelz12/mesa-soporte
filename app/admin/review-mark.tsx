"use client";

import { useState, useTransition } from "react";
import { formatConfidence } from "@/lib/tickets/review";
import { markReviewedAction } from "./ticket-actions";

// Marca de baja confianza bajo la categoría, con el motivo del modelo al pasar
// el ratón y el botón «Revisado». Con éxito, refresh() vuelve a pintar la fila sin marca.
export function ReviewMark({
  ticketId,
  confidence,
  reason,
}: {
  ticketId: string;
  confidence: number;
  reason: string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function markReviewed() {
    setError(null);
    startTransition(async () => {
      const result = await markReviewedAction(ticketId);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="mt-1 flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <span
          title={reason ? `Motivo del modelo: ${reason}` : undefined}
          className="cursor-help rounded bg-orange-100 px-2 py-0.5 text-orange-900"
        >
          Confianza baja · {formatConfidence(confidence)}
        </span>
        <button
          type="button"
          onClick={markReviewed}
          disabled={pending}
          className="text-gray-900 underline disabled:opacity-50"
        >
          {pending ? "Guardando…" : "Revisado"}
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
