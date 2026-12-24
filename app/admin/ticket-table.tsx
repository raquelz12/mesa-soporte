import Link from "next/link";
import type { CategoryId } from "@/lib/classifier/schema";
import { formatDate, STATUS_LABELS, type TicketStatus } from "@/lib/labels";
import { needsReview } from "@/lib/tickets/review";
import { CategorySelect } from "./category-select";
import { RetryButton } from "./retry-button";
import { ReviewMark } from "./review-mark";

export type TicketRow = {
  id: string;
  subject: string;
  from_name: string;
  from_email: string;
  received_at: string;
  category_id: string | null;
  status: TicketStatus;
  ai_confidence: number | null;
  ai_reason: string | null;
  reviewed: boolean;
  assignee: { full_name: string } | null;
};

// Tabla de tickets. Se pinta en el servidor; solo el desplegable de categoría,
// «Reintentar» y «Revisado» son de cliente. Qué decir cuando no hay ninguno lo
// decide la página (depende de los filtros).
export function TicketTable({ tickets }: { tickets: TicketRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-gray-300 text-gray-600">
          <tr>
            <th className="py-2 pr-4 font-medium">Asunto</th>
            <th className="py-2 pr-4 font-medium">Remitente</th>
            <th className="py-2 pr-4 font-medium">Recibido</th>
            <th className="py-2 pr-4 font-medium">Categoría</th>
            <th className="py-2 pr-4 font-medium">Estado</th>
            <th className="py-2 font-medium">Responsable</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((t) => {
            const unclassified = t.category_id === null;
            return (
              <tr key={t.id} className="border-b border-gray-100 align-top">
                <td className="py-2 pr-4">
                  <Link href={`/tickets/${t.id}`} className="font-medium hover:underline">
                    {t.subject}
                  </Link>
                </td>
                <td className="py-2 pr-4">
                  <div>{t.from_name}</div>
                  <div className="text-gray-500">{t.from_email}</div>
                </td>
                <td className="whitespace-nowrap py-2 pr-4">{formatDate(t.received_at)}</td>
                <td className="py-2 pr-4">
                  {/* Un «Sin clasificar» no se corrige: se reintenta. */}
                  {unclassified ? (
                    <RetryButton ticketId={t.id} />
                  ) : (
                    <>
                      {/* La clave foránea a categories garantiza que es una de las cuatro. */}
                      {/* key: si la corrige otra pestaña, el desplegable empieza de nuevo con la actual. */}
                      <CategorySelect
                        key={t.category_id}
                        ticketId={t.id}
                        current={t.category_id as CategoryId}
                      />
                      {needsReview(t) && (
                        <ReviewMark ticketId={t.id} confidence={t.ai_confidence!} reason={t.ai_reason} />
                      )}
                    </>
                  )}
                </td>
                {/* Un «Sin clasificar» tiene status = nuevo en la base de datos, pero no cuenta como Nuevo. */}
                <td className="py-2 pr-4">{unclassified ? "—" : STATUS_LABELS[t.status]}</td>
                <td className="py-2">{t.assignee?.full_name ?? "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
