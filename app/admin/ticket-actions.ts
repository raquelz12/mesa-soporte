"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { CATEGORY_LABELS } from "@/lib/labels";
import { createManualTicket, newTicketSchema, type NewTicket } from "@/lib/tickets/new-ticket";

export type NewTicketField = keyof NewTicket;

export type NewTicketState = {
  tone?: "ok" | "warning" | "error";
  message?: string;
  fieldErrors?: Partial<Record<NewTicketField, string[]>>;
  // Lo escrito, para no perderlo si hay que corregir algo. Vacío tras crear el ticket.
  values?: Partial<Record<NewTicketField, string>>;
};

// Alta manual desde /admin. Inserta con la clave secreta, después de comprobar
// que quien llama es el administrador (RLS no da permiso de insert a nadie).
export async function createTicketAction(
  _prev: NewTicketState,
  formData: FormData,
): Promise<NewTicketState> {
  await requireAdmin();

  const values = {
    from_name: String(formData.get("from_name") ?? ""),
    from_email: String(formData.get("from_email") ?? ""),
    subject: String(formData.get("subject") ?? ""),
    body: String(formData.get("body") ?? ""),
  };

  const parsed = newTicketSchema.safeParse(values);
  if (!parsed.success) {
    return {
      tone: "error",
      message: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const result = await createManualTicket(parsed.data);
  if (!result.ok) return { tone: "error", message: result.error, values };

  // El ticket existe en los dos casos: la lista y el resumen lo muestran ya.
  refresh();

  if (!result.classified) {
    return {
      tone: "warning",
      message: `Ticket creado, pero no se pudo clasificar: ${result.error}. Queda como «Sin clasificar».`,
    };
  }
  const assignee = result.assignee ? ` y asignado a ${result.assignee}` : "";
  return {
    tone: "ok",
    message: `Ticket creado${assignee} (${CATEGORY_LABELS[result.category]}).`,
  };
}
