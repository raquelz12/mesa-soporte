import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LanguageModel } from "ai";
import type { Database } from "@/lib/database.types";
import type { Email } from "@/lib/emails";
import { createAdminClient } from "@/lib/supabase/admin";
import { classifyTicket } from "./classify-ticket";

type Db = SupabaseClient<Database>;

export type ImportResult = {
  emailId: string;
  created: boolean; // false si el ticket ya existía
  classified: boolean; // true si queda con categoría al terminar
  usedModel: boolean; // true si se llamó a Gemini: el navegador espera antes del siguiente
  error?: string;
};

// Importa un correo y, si su ticket no tiene categoría, lo clasifica.
// Se puede repetir sin miedo: el índice único de email_id impide los duplicados,
// y un ticket ya clasificado (o corregido por el administrador) no se toca.
export async function importEmail(
  email: Email,
  { db = createAdminClient(), model }: { db?: Db; model?: LanguageModel } = {},
): Promise<ImportResult> {
  const result: ImportResult = { emailId: email.id, created: false, classified: false, usedModel: false };

  // "on conflict (email_id) do nothing": solo devuelve la fila si la ha creado.
  const { data: inserted, error: insertError } = await db
    .from("tickets")
    .upsert(
      {
        email_id: email.id,
        source: "email",
        from_name: email.from_name,
        from_email: email.from_email,
        subject: email.subject,
        body: email.body,
        received_at: email.received_at,
      },
      { onConflict: "email_id", ignoreDuplicates: true },
    )
    .select("id");
  if (insertError) return { ...result, error: `No se pudo guardar: ${insertError.message}` };
  result.created = inserted.length > 0;

  const { data: ticket, error: readError } = await db
    .from("tickets")
    .select("id, category_id")
    .eq("email_id", email.id)
    .single();
  if (readError) return { ...result, error: `No se pudo leer el ticket: ${readError.message}` };

  if (ticket.category_id) return { ...result, classified: true };

  const classification = await classifyTicket(ticket.id, { db, model });
  result.usedModel = true;
  if (!classification.ok) return { ...result, error: classification.error };
  return { ...result, classified: true };
}

// Los correos que faltan por crear o por clasificar, en el orden de emails.json.
export async function getImportPlan(
  emails: Email[],
  db: Db = createAdminClient(),
): Promise<{ pending: string[]; total: number } | { error: string }> {
  const { data, error } = await db
    .from("tickets")
    .select("email_id, category_id")
    .in(
      "email_id",
      emails.map((e) => e.id),
    );
  if (error) return { error: `No se pudieron leer los tickets: ${error.message}` };

  const done = new Set(data.filter((t) => t.category_id).map((t) => t.email_id));
  return { pending: emails.map((e) => e.id).filter((id) => !done.has(id)), total: emails.length };
}
