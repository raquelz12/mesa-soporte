import { STATUS_LABELS, STATUSES, type TicketStatus } from "@/lib/labels";

// Columnas del kanban y su orden. Lógica pura.

export type Column<T> = { status: TicketStatus; label: string; tickets: T[] };

type Groupable = { status: TicketStatus; received_at: string; board_position: number | null };

// Primero los que el responsable ha ordenado (board_position), en ese orden.
// Debajo los que nadie ha ordenado, del más antiguo al más reciente: lo que lleva
// más tiempo esperando es lo primero que hay que atender.
export function compareCards(a: Groupable, b: Groupable): number {
  if (a.board_position !== null && b.board_position !== null) return a.board_position - b.board_position;
  if (a.board_position !== null) return -1;
  if (b.board_position !== null) return 1;
  return new Date(a.received_at).getTime() - new Date(b.received_at).getTime();
}

// Siempre las cuatro columnas, en el orden del kanban, aunque estén vacías.
export function groupByStatus<T extends Groupable>(tickets: T[]): Column<T>[] {
  const sorted = [...tickets].sort(compareCards);
  return STATUSES.map((status) => ({
    status,
    label: STATUS_LABELS[status],
    tickets: sorted.filter((t) => t.status === status),
  }));
}

// Pone `id` en la posición `index` de una columna. `index` es el hueco donde se
// suelta, contado sobre la columna tal como se ve (con la tarjeta todavía en su
// sitio si es de esta columna): 0 = arriba del todo, ids.length = al final.
export function placeInColumn(ids: string[], id: string, index: number): string[] {
  const from = ids.indexOf(id);
  const rest = ids.filter((x) => x !== id);
  // Si la tarjeta estaba por encima del hueco, al quitarla el hueco sube uno.
  const to = Math.min(Math.max(from !== -1 && from < index ? index - 1 : index, 0), rest.length);
  return [...rest.slice(0, to), id, ...rest.slice(to)];
}

// ▲ (delta -1) y ▼ (delta +1). En el borde, la columna no cambia.
export function moveWithinColumn(ids: string[], id: string, delta: -1 | 1): string[] {
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from === -1 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}
