import Link from "next/link";
import { categoryLabel, formatDate, STATUS_LABELS, type TicketStatus } from "@/lib/labels";

export type TicketRow = {
  id: string;
  subject: string;
  from_name: string;
  from_email: string;
  received_at: string;
  category_id: string | null;
  status: TicketStatus;
  assignee: { full_name: string } | null;
};

// Tabla de todos los tickets. Se pinta en el servidor, sin JavaScript en el navegador.
export function TicketTable({ tickets }: { tickets: TicketRow[] }) {
  if (tickets.length === 0) {
    return <p className="text-gray-600">Todavía no hay tickets.</p>;
  }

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
                  {unclassified ? (
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-900">
                      {categoryLabel(null)}
                    </span>
                  ) : (
                    categoryLabel(t.category_id)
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
