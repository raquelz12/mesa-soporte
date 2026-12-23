import { describe, expect, it } from "vitest";
import { emailSchema, loadEmails } from "@/lib/emails";

const validEmail = {
  id: "MAIL-999",
  received_at: "2026-02-02T08:58:00+01:00",
  from_name: "Ana Prueba",
  from_email: "ana@agencia.example",
  subject: "Asunto",
  body: "Cuerpo",
};

describe("loadEmails", () => {
  const emails = loadEmails();

  it("carga los 50 correos sin errores", () => {
    expect(emails).toHaveLength(50);
  });

  it("no repite ningún id", () => {
    const ids = new Set(emails.map((email) => email.id));
    expect(ids.size).toBe(50);
  });

  it("ningún correo trae categoría", () => {
    for (const email of emails) {
      expect(email).not.toHaveProperty("category");
    }
  });
});

describe("emailSchema", () => {
  it("acepta un correo bien formado", () => {
    expect(emailSchema.safeParse(validEmail).success).toBe(true);
  });

  it("rechaza un correo con una categoría añadida", () => {
    const withCategory = { ...validEmail, category: "reservas" };
    expect(emailSchema.safeParse(withCategory).success).toBe(false);
  });

  it("rechaza un remitente con un correo mal formado", () => {
    const badSender = { ...validEmail, from_email: "no-es-un-correo" };
    expect(emailSchema.safeParse(badSender).success).toBe(false);
  });
});
