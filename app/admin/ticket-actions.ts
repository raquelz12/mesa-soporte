"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { CATEGORY_IDS } from "@/lib/classifier/schema";
import { CATEGORY_LABELS } from "@/lib/labels";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { classifyTicket } from "@/lib/tickets/classify-ticket";
import { createManualTicket, newTicketSchema, type NewTicket } from "@/lib/tickets/new-ticket";

// Código de error de Postgres que lanza la guarda de la T08 (insufficient_privilege).
const PERMISSION_DENIED = "42501";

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

const correctionSchema = z.object({
  ticketId: z.uuid(),
  category: z.enum(CATEGORY_IDS),
});

export type CorrectionResult = { ok: true; assignee: string | null } | { ok: false; error: string };

// Corrección de categoría. Se escribe con la sesión del administrador, no con la
// clave secreta: RLS y la guarda deciden qué puede cambiar, y el historial guarda
// su nombre. Los triggers cambian el responsable, devuelven el ticket a Nuevo
// (salvo si está resuelto) y lo marcan como revisado.
export async function correctCategoryAction(
  ticketId: string,
  category: string,
): Promise<CorrectionResult> {
  await requireAdmin();

  const parsed = correctionSchema.safeParse({ ticketId, category });
  if (!parsed.success) return { ok: false, error: "Ticket o categoría no válidos." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({ category_id: parsed.data.category })
    .eq("id", parsed.data.ticketId)
    .select("assignee:profiles(full_name)");

  if (error) {
    // La guarda no deja poner categoría a un ticket «Sin clasificar»: ese se reintenta.
    if (error.code === PERMISSION_DENIED) {
      return { ok: false, error: "Solo se puede corregir un ticket ya clasificado." };
    }
    return { ok: false, error: `No se pudo guardar: ${error.message}` };
  }
  const [updated] = data;
  if (!updated) return { ok: false, error: "El ticket no existe." };

  refresh();
  return { ok: true, assignee: updated.assignee?.full_name ?? null };
}

export type ReviewResult = { ok: true } | { ok: false; error: string };

// «Revisado»: la categoría que propuso el modelo con confianza baja está bien.
// Con la sesión del administrador; RLS y la guarda le dejan cambiar reviewed.
// No genera evento: el historial solo registra categoría y estado.
export async function markReviewedAction(ticketId: string): Promise<ReviewResult> {
  await requireAdmin();

  const id = z.uuid().safeParse(ticketId);
  if (!id.success) return { ok: false, error: "Ticket no válido." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({ reviewed: true })
    .eq("id", id.data)
    .select("id");

  if (error) return { ok: false, error: `No se pudo guardar: ${error.message}` };
  if (data.length === 0) return { ok: false, error: "El ticket no existe." };

  refresh();
  return { ok: true };
}

export type RetryResult = { ok: true } | { ok: false; error: string };

// Vuelve a clasificar un ticket «Sin clasificar». Con la clave secreta, como la
// importación: el historial lo registra como «Sistema». Si otro clic lo clasificó
// antes, classifyTicket contesta «ya está clasificado» sin llamar al modelo.
export async function retryTicketAction(ticketId: string): Promise<RetryResult> {
  await requireAdmin();

  const id = z.uuid().safeParse(ticketId);
  if (!id.success) return { ok: false, error: "Ticket no válido." };

  const result = await classifyTicket(id.data);
  if (!result.ok) return { ok: false, error: result.error };

  // La fila se vuelve a pintar con su categoría y su responsable.
  refresh();
  return { ok: true };
}

// Los «Sin clasificar», del más antiguo al más reciente, para «Reintentar todos».
// Con el asunto, para que los errores digan qué ticket falló.
export async function getUnclassifiedAction(): Promise<
  { tickets: { id: string; subject: string }[] } | { error: string }
> {
  await requireAdmin();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tickets")
    .select("id, subject")
    .is("category_id", null)
    .order("received_at");
  if (error) return { error: `No se pudieron leer los tickets: ${error.message}` };
  return { tickets: data };
}
