import { STATUS_LABELS, STATUSES, type TicketStatus } from "@/lib/labels";

// Columnas del kanban. Lógica pura.

export type Column<T> = { status: TicketStatus; label: string; tickets: T[] };

// Siempre las cuatro columnas, en el orden del kanban, aunque estén vacías.
// Dentro de cada una, el más antiguo arriba: lo que lleva más tiempo esperando
// es lo primero que hay que atender (la lista del administrador va al revés).
export function groupByStatus<T extends { status: TicketStatus; received_at: string }>(
  tickets: T[],
): Column<T>[] {
  const sorted = [...tickets].sort(
    (a, b) => new Date(a.received_at).getTime() - new Date(b.received_at).getTime(),
  );
  return STATUSES.map((status) => ({
    status,
    label: STATUS_LABELS[status],
    tickets: sorted.filter((t) => t.status === status),
  }));
}
