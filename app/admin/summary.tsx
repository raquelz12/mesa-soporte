import Link from "next/link";
import { STATUSES, type TicketStatus } from "@/lib/labels";
import type { Summary } from "@/lib/tickets/summary";
import { Avatar } from "../ui/avatar";
import { ProgressBar } from "../ui/progress-bar";
import { StatusLabel } from "../ui/status-icon";

const cell = "px-3 py-3 text-right tabular-nums";

function CountCells({ byStatus, total }: { byStatus: Record<TicketStatus, number>; total: number }) {
  return (
    <>
      {STATUSES.map((s) => (
        <td key={s} className={`${cell} ${byStatus[s] === 0 ? "font-normal text-muted" : ""}`}>
          {byStatus[s]}
        </td>
      ))}
      <td className={`${cell} font-bold`}>{total}</td>
      <td className="min-w-32 py-3 pr-5 pl-3">
        <ProgressBar value={byStatus.resuelto} max={total} />
      </td>
    </>
  );
}

// Tickets por estado y por responsable, sobre todos (no cambia con los filtros de la lista).
export function TicketSummary({ summary }: { summary: Summary }) {
  return (
    <section aria-labelledby="resumen" className="card overflow-hidden">
      <h2 id="resumen" className="px-5 pt-5 pb-2 text-lg font-bold">
        Quién lleva qué
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              <th className="py-2 pr-3 pl-5 text-left font-medium">Responsable</th>
              {STATUSES.map((s) => (
                <th key={s} className="px-3 py-2 text-right font-medium">
                  <StatusLabel status={s} />
                </th>
              ))}
              <th className="px-3 py-2 text-right font-medium">Total</th>
              <th className="py-2 pr-5 pl-3 text-left font-medium">Avance</th>
            </tr>
          </thead>
          <tbody>
            {summary.rows.map((r) => (
              <tr key={r.owner.id} className="border-b border-line">
                <td className="py-2 pr-3 pl-5 font-semibold whitespace-nowrap">
                  <span className="flex items-center gap-3">
                    <Avatar name={r.owner.full_name} />
                    {r.owner.full_name}
                  </span>
                </td>
                <CountCells byStatus={r.byStatus} total={r.total} />
              </tr>
            ))}
            {summary.unassigned.total > 0 && (
              <tr className="border-b border-line text-danger">
                <td className="py-3 pr-3 pl-5 font-semibold">Sin responsable</td>
                <CountCells byStatus={summary.unassigned.byStatus} total={summary.unassigned.total} />
              </tr>
            )}
          </tbody>
          <tfoot className="bg-surface font-bold">
            <tr>
              <td className="py-3 pr-3 pl-5">Total</td>
              <CountCells byStatus={summary.byStatus} total={summary.classified} />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

// Lo que pide una decisión del administrador. En ámbar solo si hay algo.
export function AttentionCard({ summary }: { summary: Summary }) {
  const quiet = summary.unclassified === 0 && summary.toReview === 0;
  return (
    <section aria-labelledby="atencion" className="flex flex-col rounded-2xl bg-ink p-5 text-white">
      <h2 id="atencion" className="font-bold">
        {quiet ? "Todo al día" : "Necesita tu atención"}
      </h2>
      <p className="mt-1 text-sm text-white/70">
        {summary.total} {summary.total === 1 ? "ticket" : "tickets"} en total
      </p>
      <dl className="mt-auto grid grid-cols-2 gap-3 pt-4">
        <AttentionCount label="Sin clasificar" count={summary.unclassified} />
        <AttentionCount label="Por revisar" count={summary.toReview} />
      </dl>
      {summary.unclassified > 0 && (
        <Link
          href="/admin?sin_clasificar=1"
          className="mt-3 self-start rounded text-sm font-semibold underline underline-offset-4 focus-visible:outline-white"
        >
          Ver los sin clasificar
        </Link>
      )}
    </section>
  );
}

function AttentionCount({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs font-medium text-white/70">{label}</dt>
      <dd className={`text-4xl font-bold tracking-tight ${count > 0 ? "text-attention" : ""}`}>{count}</dd>
    </div>
  );
}
