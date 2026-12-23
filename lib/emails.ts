import { z } from "zod";
import rawEmails from "@/data/emails.json";

// Un correo de emails.json. Es estricto: cualquier campo de más
// (por ejemplo, una categoría escrita a mano) hace fallar la validación.
export const emailSchema = z.strictObject({
  id: z.string().regex(/^MAIL-\d{3}$/),
  received_at: z.iso.datetime({ offset: true }),
  from_name: z.string().min(1),
  from_email: z.email(),
  subject: z.string().min(1),
  body: z.string().min(1),
});

export type Email = z.infer<typeof emailSchema>;

// Devuelve los correos validados. Si alguno no cumple el esquema,
// lanza un error que indica qué campo de qué correo falla.
export function loadEmails(): Email[] {
  const result = z.array(emailSchema).safeParse(rawEmails);
  if (!result.success) {
    throw new Error(`emails.json no es válido:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
