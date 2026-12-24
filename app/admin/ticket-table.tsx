import Link from "next/link";
import type { CategoryId } from "@/lib/classifier/schema";
import { formatDate, type TicketStatus } from "@/lib/labels";
import { needsReview } from "@/lib/tickets/review";
import { Avatar } from "../ui/avatar";
import { StatusLabel } from "../ui/status-icon";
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

// Tabla de tickets; en pantallas estrechas, cada fila se apila en un bloque para que
// la categoría y las marcas de atención no queden fuera de la vista.
// Se pinta en el servidor; solo el desplegable de categoría,
// «Reintentar» y «Revisado» son de cliente. Qué decir cuando no hay ninguno lo
// decide la página (depende de los filtros).
export function TicketTable({ tickets }: { tickets: TicketRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-muted max-md:sr-only">
          <tr>
            <th className="py-3 pr-4 pl-5 font-medium">Asunto</th>
            <th className="py-3 pr-4 font-medium">Remitente</th>
            <th className="py-3 pr-4 font-medium">Recibido</th>
            <th className="py-3 pr-4 font-medium">Categoría</th>
            <th className="py-3 pr-4 font-medium">Estado</th>
            <th className="py-3 pr-5 font-medium">Responsable</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((t) => {
            const unclassified = t.category_id === null;
            return (
              <tr
                key={t.id}
                className={`border-b border-line align-top transition-colors last:border-0 max-md:flex max-md:flex-col max-md:items-start max-md:gap-2.5 max-md:p-5 ${unclassified ? "bg-attention-soft" : "hover:bg-surface/60"}`}
              >
                <td className="md:min-w-56 md:py-4 md:pr-4 md:pl-5">
                  <Link href={`/tickets/${t.id}`} className="rounded text-base leading-snug font-semibold underline-offset-4 hover:underline">
                    {t.subject}
                  </Link>
                </td>
                <td className="md:py-4 md:pr-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={t.from_name} className="bg-surface text-muted" />
                    <div>
                      <div className="font-medium">{t.from_name}</div>
                      <div className="text-xs wrap-anywhere text-muted">{t.from_email}</div>
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap text-muted md:py-4 md:pr-4">{formatDate(t.received_at)}</td>
                <td className="md:py-4 md:pr-4">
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
                <td className="md:py-4 md:pr-4">{unclassified ? "—" : <StatusLabel status={t.status} />}</td>
                <td className="whitespace-nowrap md:py-4 md:pr-5">{t.assignee?.full_name ?? "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
