"use server";

import { requireAdmin } from "@/lib/auth";
import { emailSchema, loadEmails } from "@/lib/emails";
import { getImportPlan, importEmail, type ImportResult } from "@/lib/tickets/import";

// Una Server Action es un punto de entrada público: cada una comprueba
// que quien llama es el administrador, aunque el botón solo esté en /admin.

export async function getImportPlanAction() {
  await requireAdmin();
  return getImportPlan(loadEmails());
}

// El navegador solo envía el id; el correo se lee de emails.json en el servidor.
export async function importEmailAction(emailId: string): Promise<ImportResult> {
  await requireAdmin();

  const id = emailSchema.shape.id.safeParse(emailId);
  const email = id.success ? loadEmails().find((e) => e.id === id.data) : undefined;
  if (!email) {
    return { emailId: String(emailId), created: false, classified: false, usedModel: false, error: "Correo desconocido" };
  }

  // Con la clave secreta: el historial lo registra como «Sistema».
  return importEmail(email);
}
