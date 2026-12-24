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
    <div className="mt-2 flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <span
          title={reason ? `Motivo del modelo: ${reason}` : undefined}
          className="pill cursor-help bg-attention-soft text-attention-ink ring-1 ring-attention"
        >
          Confianza baja: {formatConfidence(confidence)}
        </span>
        <button
          type="button"
          onClick={markReviewed}
          disabled={pending}
          className="btn-text"
        >
          {pending ? "Guardando…" : "Revisado"}
        </button>
      </div>
      {error && (
        <span role="alert" className="text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
