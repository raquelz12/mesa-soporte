import { STATUS_LABELS, STATUSES, type TicketStatus } from "@/lib/labels";
import type { Summary } from "@/lib/tickets/summary";

const cell = "py-1 px-3 text-right tabular-nums";

function CountCells({ byStatus, total }: { byStatus: Record<TicketStatus, number>; total: number }) {
  return (
    <>
      {STATUSES.map((s) => (
        <td key={s} className={`${cell} ${byStatus[s] === 0 ? "text-gray-400" : ""}`}>
          {byStatus[s]}
        </td>
      ))}
      <td className={`${cell} font-semibold`}>{total}</td>
    </>
  );
}

// Resumen sobre todos los tickets (no cambia con los filtros de la lista).
export function TicketSummary({ summary }: { summary: Summary }) {
  return (
    <section className="mb-8">
      <h2 className="mb-2 text-lg font-semibold">Resumen</h2>
      <div className="overflow-x-auto">
        <table className="text-sm">
          <thead className="border-b border-gray-300 text-gray-600">
            <tr>
              <th className="py-1 pr-3 text-left font-medium">Responsable</th>
              {STATUSES.map((s) => (
                <th key={s} className="px-3 py-1 text-right font-medium">
                  {STATUS_LABELS[s]}
                </th>
              ))}
              <th className="px-3 py-1 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {summary.rows.map((r) => (
              <tr key={r.owner.id} className="border-b border-gray-100">
                <td className="py-1 pr-3">{r.owner.full_name}</td>
                <CountCells byStatus={r.byStatus} total={r.total} />
              </tr>
            ))}
            {summary.unassigned.total > 0 && (
              <tr className="border-b border-gray-100 text-red-700">
                <td className="py-1 pr-3">Sin responsable</td>
                <CountCells byStatus={summary.unassigned.byStatus} total={summary.unassigned.total} />
              </tr>
            )}
          </tbody>
          <tfoot className="font-semibold">
            <tr>
              <td className="py-1 pr-3">Total</td>
              <CountCells byStatus={summary.byStatus} total={summary.classified} />
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-3 text-sm">
        <span
          className={
            summary.unclassified > 0 ? "rounded bg-amber-100 px-2 py-0.5 text-amber-900" : ""
          }
        >
          Sin clasificar: {summary.unclassified}
        </span>
        <span
          className={`ml-4 ${summary.toReview > 0 ? "rounded bg-orange-100 px-2 py-0.5 text-orange-900" : ""}`}
        >
          Por revisar: {summary.toReview}
        </span>
        <span className="ml-4 text-gray-600">Total de tickets: {summary.total}</span>
      </p>
    </section>
  );
}
