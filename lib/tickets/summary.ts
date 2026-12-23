import { STATUSES, type TicketStatus } from "@/lib/labels";
import { needsReview, type ReviewTicket } from "./review";

// Resumen de la lista del administrador: tabla cruzada de responsables por
// estados, más los «Sin clasificar» y los «Por revisar» aparte. Lógica pura: solo cuenta.

export type SummaryTicket = ReviewTicket & {
  status: TicketStatus;
  assignee_id: string | null;
};

export type Owner = { id: string; full_name: string };

export type StatusCounts = Record<TicketStatus, number>;

export type Summary = {
  rows: { owner: Owner; byStatus: StatusCounts; total: number }[];
  // Clasificados sin responsable: solo si una categoría se quedara sin dueño.
  unassigned: { byStatus: StatusCounts; total: number };
  byStatus: StatusCounts; // totales por estado, solo clasificados
  classified: number;
  unclassified: number;
  toReview: number; // con la marca de baja confianza
  total: number;
};

function zeros(): StatusCounts {
  return Object.fromEntries(STATUSES.map((s) => [s, 0])) as StatusCounts;
}

export function summarize(tickets: SummaryTicket[], owners: Owner[]): Summary {
  // Todos los responsables, también los que no tienen tickets, en el orden recibido.
  const rows = owners.map((owner) => ({ owner, byStatus: zeros(), total: 0 }));
  const rowById = new Map(rows.map((r) => [r.owner.id, r]));
  const unassigned = { byStatus: zeros(), total: 0 };
  const byStatus = zeros();
  let unclassified = 0;
  let toReview = 0;

  for (const t of tickets) {
    if (needsReview(t)) toReview += 1;
    // Un «Sin clasificar» no cuenta en ningún estado ni tiene responsable.
    if (t.category_id === null) {
      unclassified += 1;
      continue;
    }
    const row = (t.assignee_id && rowById.get(t.assignee_id)) || unassigned;
    row.byStatus[t.status] += 1;
    row.total += 1;
    byStatus[t.status] += 1;
  }

  const classified = tickets.length - unclassified;
  return { rows, unassigned, byStatus, classified, unclassified, toReview, total: tickets.length };
}
