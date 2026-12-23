import { z } from "zod";
import { CATEGORY_IDS, type CategoryId } from "@/lib/classifier/schema";
import { STATUSES, type TicketStatus } from "@/lib/labels";

// Filtros de la lista del administrador. Viven en la URL:
//   /admin?estado=en_curso&categoria=facturacion&responsable=<uuid>&sin_clasificar=1
// Lógica pura, sin Supabase, para poder probarla con tests unitarios.

export type Filters = {
  status?: TicketStatus;
  category?: CategoryId;
  assigneeId?: string;
  unclassified: boolean;
};

export type SearchParams = Record<string, string | string[] | undefined>;

// Si un parámetro llega repetido, vale el primero.
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// Valida cada parámetro por separado: el que no es válido se ignora.
export function parseFilters(params: SearchParams): Filters {
  const status = z.enum(STATUSES).safeParse(first(params.estado));
  const category = z.enum(CATEGORY_IDS).safeParse(first(params.categoria));
  const assignee = z.uuid().safeParse(first(params.responsable));

  return {
    status: status.success ? status.data : undefined,
    category: category.success ? category.data : undefined,
    assigneeId: assignee.success ? assignee.data : undefined,
    unclassified: first(params.sin_clasificar) === "1",
  };
}

export type Condition =
  | { column: "status" | "category_id" | "assignee_id"; op: "eq"; value: string }
  | { column: "category_id"; op: "is null" | "not null" };

// Condiciones de la consulta. La página solo las recorre y las aplica.
export function filterConditions(filters: Filters): Condition[] {
  // Un «Sin clasificar» no tiene estado de trabajo, categoría ni responsable:
  // este filtro anula los demás.
  if (filters.unclassified) return [{ column: "category_id", op: "is null" }];

  const conditions: Condition[] = [];
  if (filters.status) {
    conditions.push({ column: "status", op: "eq", value: filters.status });
    // Los «Sin clasificar» también tienen status = nuevo, pero no cuentan como Nuevo.
    if (!filters.category) conditions.push({ column: "category_id", op: "not null" });
  }
  if (filters.category) conditions.push({ column: "category_id", op: "eq", value: filters.category });
  if (filters.assigneeId) conditions.push({ column: "assignee_id", op: "eq", value: filters.assigneeId });
  return conditions;
}

// ¿Hay algún filtro activo?
export function hasFilters(filters: Filters): boolean {
  return filterConditions(filters).length > 0;
}
