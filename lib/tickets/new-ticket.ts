import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LanguageModel } from "ai";
import { z } from "zod";
import type { CategoryId } from "@/lib/classifier/schema";
import type { Database } from "@/lib/database.types";
import { createAdminClient } from "@/lib/supabase/admin";
import { classifyTicket } from "./classify-ticket";

// Campo obligatorio: se recortan los espacios, así que "   " cuenta como vacío.
// El máximo evita mandar a Gemini un texto enorme.
const required = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Este campo es obligatorio.")
    .max(max, `Como máximo ${max} caracteres.`);

export const newTicketSchema = z.object({
  from_name: required(200),
  from_email: required(200).pipe(z.email("El correo no es válido.")),
  subject: required(200),
  body: required(10000),
});

export type NewTicket = z.infer<typeof newTicketSchema>;

export type NewTicketResult =
  | { ok: false; error: string } // no se ha creado
  | { ok: true; ticketId: string; classified: true; category: CategoryId; assignee: string | null }
  | { ok: true; ticketId: string; classified: false; error: string }; // creado, «Sin clasificar»

// Alta manual: el mismo camino que un correo importado.
// Se guarda primero y después lo clasifica el modelo; si falla, queda «Sin clasificar».
export async function createManualTicket(
  ticket: NewTicket,
  {
    db = createAdminClient(),
    model,
  }: { db?: SupabaseClient<Database>; model?: LanguageModel } = {},
): Promise<NewTicketResult> {
  const { data: created, error: insertError } = await db
    .from("tickets")
    .insert({
      ...ticket,
      source: "manual",
      email_id: null,
      received_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (insertError) return { ok: false, error: `No se pudo guardar: ${insertError.message}` };

  const ticketId = created.id;
  const result = await classifyTicket(ticketId, { db, model });
  if (!result.ok) return { ok: true, ticketId, classified: false, error: result.error };

  // El responsable lo ha puesto el trigger de asignación: se lee para mostrarlo.
  const { data } = await db
    .from("tickets")
    .select("assignee:profiles(full_name)")
    .eq("id", ticketId)
    .single();

  return {
    ok: true,
    ticketId,
    classified: true,
    category: result.classification.category,
    assignee: data?.assignee?.full_name ?? null,
  };
}
