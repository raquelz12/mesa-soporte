import Link from "next/link";
import { formatDate } from "@/lib/labels";
import type { Column } from "@/lib/tickets/group";

export type Card = {
  id: string;
  subject: string;
  from_name: string;
  from_email: string;
  received_at: string;
};

// Tablero de cuatro columnas. De momento solo lectura y sin JavaScript;
// mover tarjetas llega en la T23.
export function Board({ columns }: { columns: Column<Card>[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-4">
      {columns.map((column) => (
        <section key={column.status} aria-labelledby={`col-${column.status}`} className="rounded bg-gray-100 p-3">
          <h2 id={`col-${column.status}`} className="mb-3 flex items-center justify-between text-sm font-semibold">
            {column.label}
            <span className="rounded bg-white px-2 py-0.5 text-gray-600 tabular-nums">{column.tickets.length}</span>
          </h2>

          {column.tickets.length === 0 ? (
            <p className="text-sm text-gray-500">Sin tickets</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {column.tickets.map((t) => (
                <li key={t.id} className="rounded border border-gray-200 bg-white p-3 text-sm shadow-sm">
                  <Link href={`/tickets/${t.id}`} className="font-medium hover:underline">
                    {t.subject}
                  </Link>
                  <div className="mt-1 text-gray-700">{t.from_name}</div>
                  <div className="text-gray-500">{t.from_email}</div>
                  <div className="mt-1 text-gray-500">{formatDate(t.received_at)}</div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
