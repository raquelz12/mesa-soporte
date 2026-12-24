import type { Database } from "@/lib/database.types";
import { categoryLabel, STATUS_LABELS, type TicketStatus } from "@/lib/labels";

// Historial en texto. Los eventos los escribe la base de datos (log_ticket_event);
// aquí solo se traducen. Lógica pura.

export type TicketEvent = {
  kind: Database["public"]["Enums"]["event_kind"];
  old_value: string | null;
  new_value: string | null;
  actor: { full_name: string } | null;
};

// Sin autor: lo hizo la clave secreta (importación, alta y clasificación).
export const SYSTEM_ACTOR = "Sistema";

export function describeEvent(e: TicketEvent): { actor: string; text: string } {
  return { actor: e.actor?.full_name ?? SYSTEM_ACTOR, text: describeChange(e) };
}

function describeChange(e: TicketEvent): string {
  switch (e.kind) {
    case "creado":
      // new_value guarda el origen del ticket.
      return `Ticket creado (${e.new_value === "manual" ? "alta manual" : "correo importado"})`;
    case "categoria":
      return `Categoría: ${categoryLabel(e.old_value)} → ${categoryLabel(e.new_value)}`;
    case "estado":
      return `Estado: ${statusLabel(e.old_value)} → ${statusLabel(e.new_value)}`;
  }
}

// Los valores del historial son texto libre en la base de datos: uno que no se
// reconozca se muestra tal cual.
function statusLabel(value: string | null): string {
  if (!value) return "—";
  return STATUS_LABELS[value as TicketStatus] ?? value;
}
