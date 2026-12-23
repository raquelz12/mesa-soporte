import { describe, expect, it } from "vitest";
import { z } from "zod";
import { newTicketSchema } from "@/lib/tickets/new-ticket";

const valid = {
  from_name: "Viajes Sol",
  from_email: "reservas@viajessol.example",
  subject: "No puedo entrar al portal",
  body: "Desde esta mañana el portal me dice que la contraseña no es válida.",
};

function fieldErrors(input: unknown) {
  const result = newTicketSchema.safeParse(input);
  return result.success ? {} : z.flattenError(result.error).fieldErrors;
}

describe("newTicketSchema", () => {
  it("acepta un ticket válido y recorta los espacios", () => {
    const result = newTicketSchema.parse({
      ...valid,
      from_name: "  Viajes Sol ",
      from_email: " reservas@viajessol.example ",
    });

    expect(result).toEqual(valid);
  });

  it.each(["from_name", "from_email", "subject", "body"] as const)("rechaza %s vacío", (field) => {
    expect(fieldErrors({ ...valid, [field]: "" })[field]).toEqual(["Este campo es obligatorio."]);
  });

  it("un campo con solo espacios cuenta como vacío", () => {
    expect(fieldErrors({ ...valid, subject: "   " }).subject).toEqual(["Este campo es obligatorio."]);
  });

  it("rechaza un campo que falta", () => {
    const withoutBody: Partial<typeof valid> = { ...valid };
    delete withoutBody.body;
    expect(fieldErrors(withoutBody).body).toBeDefined();
  });

  it.each(["sin-arroba", "dos@@agencia.example", "agencia@", "con espacio@agencia.example"])(
    "rechaza el correo mal formado %s",
    (email) => {
      expect(fieldErrors({ ...valid, from_email: email }).from_email).toEqual(["El correo no es válido."]);
    },
  );

  it("rechaza textos demasiado largos", () => {
    const errors = fieldErrors({ ...valid, subject: "a".repeat(201), body: "a".repeat(10001) });

    expect(errors.subject).toEqual(["Como máximo 200 caracteres."]);
    expect(errors.body).toEqual(["Como máximo 10000 caracteres."]);
  });

  it("muestra a la vez los errores de varios campos", () => {
    expect(Object.keys(fieldErrors({ from_name: "", from_email: "x", subject: "", body: "" }))).toEqual([
      "from_name",
      "from_email",
      "subject",
      "body",
    ]);
  });
});
