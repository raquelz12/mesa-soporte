import type { CategoryId } from "@/lib/classifier/schema";
import type { Database } from "@/lib/database.types";

// Textos en español de estados y categorías, en un solo sitio.

export type TicketStatus = Database["public"]["Enums"]["ticket_status"];

// En el orden de las columnas del kanban.
export const STATUSES = ["nuevo", "en_curso", "esperando_cliente", "resuelto"] as const satisfies
  readonly TicketStatus[];

export const STATUS_LABELS: Record<TicketStatus, string> = {
  nuevo: "Nuevo",
  en_curso: "En curso",
  esperando_cliente: "Esperando al cliente",
  resuelto: "Resuelto",
};

// Los mismos nombres que categories.name en la base de datos.
export const CATEGORY_LABELS: Record<CategoryId, string> = {
  reservas: "Reservas y modificaciones",
  facturacion: "Facturación y pagos",
  incidencias: "Incidencias en destino",
  soporte: "Acceso y soporte técnico",
};

export const UNCLASSIFIED_LABEL = "Sin clasificar";

// Nombre de una categoría a partir de su id; sin categoría, «Sin clasificar».
export function categoryLabel(id: string | null): string {
  if (!id) return UNCLASSIFIED_LABEL;
  return CATEGORY_LABELS[id as CategoryId] ?? id;
}

// Siempre en hora de Madrid: Vercel ejecuta en UTC.
const dateFormat = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}
