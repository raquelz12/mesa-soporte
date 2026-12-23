import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LanguageModel } from "ai";
import { classifyEmail, type ClassifyResult } from "@/lib/classifier/classify";
import type { Database } from "@/lib/database.types";
import { createAdminClient } from "@/lib/supabase/admin";

// Clasifica un ticket guardado que aún no tiene categoría.
// Si el modelo acierta, escribe la propuesta y la categoría en un solo update;
// los triggers asignan el responsable y registran el evento como «Sistema».
// Si falla, no escribe nada: el ticket sigue «Sin clasificar» y se puede reintentar.
// La base de datos y el modelo se pueden pasar como parámetros para los tests.
export async function classifyTicket(
  ticketId: string,
  {
    db = createAdminClient(),
    model,
  }: { db?: SupabaseClient<Database>; model?: LanguageModel } = {},
): Promise<ClassifyResult> {
  const { data: ticket, error: readError } = await db
    .from("tickets")
    .select("subject, body, category_id")
    .eq("id", ticketId)
    .maybeSingle();

  if (readError) return { ok: false, error: `No se pudo leer el ticket: ${readError.message}` };
  if (!ticket) return { ok: false, error: "El ticket no existe" };
  // No gasta cuota ni pisa una corrección del administrador.
  if (ticket.category_id) return { ok: false, error: "El ticket ya está clasificado" };

  const result = await classifyEmail(ticket, model);
  if (!result.ok) return result;

  const { category, confidence, reason } = result.classification;
  const { data: updated, error: writeError } = await db
    .from("tickets")
    .update({
      category_id: category,
      ai_category_id: category,
      ai_confidence: confidence,
      ai_reason: reason,
      classified_at: new Date().toISOString(),
    })
    .eq("id", ticketId)
    // Si otra petición lo clasificó mientras tanto (un doble clic), no se pisa.
    .is("category_id", null)
    .select("id");

  if (writeError) return { ok: false, error: `No se pudo guardar: ${writeError.message}` };
  if (updated.length === 0) return { ok: false, error: "El ticket ya está clasificado" };

  return result;
}
