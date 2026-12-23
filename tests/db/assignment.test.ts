import { afterEach, describe, expect, it } from "vitest";
import { deleteTestTickets, serviceClient, testTicket } from "./helpers";

// Todo con la clave secreta: aquí se prueba el trigger, no los permisos (T08).

afterEach(deleteTestTickets);

const COLUMNS = "status, reviewed, category_id, ai_category_id, assignee:profiles(full_name)";

async function createTicket(emailId: string) {
  const { data, error } = await serviceClient()
    .from("tickets")
    .insert(testTicket(emailId))
    .select("id")
    .single();
  if (error) throw new Error(`No se pudo crear ${emailId}: ${error.message}`);
  return data.id as string;
}

async function update(id: string, changes: Record<string, unknown>) {
  const { data, error } = await serviceClient()
    .from("tickets")
    .update(changes)
    .eq("id", id)
    .select(COLUMNS)
    .single();
  expect(error).toBeNull();
  return data;
}

// Primera clasificación, como la hará el clasificador: categoría y propuesta del modelo.
async function classify(id: string, category: string) {
  return update(id, { category_id: category, ai_category_id: category });
}

describe("asignación por categoría", () => {
  it("al clasificar un ticket, el responsable es el de su categoría", async () => {
    const id = await createTicket("TEST-101");

    const ticket = await classify(id, "incidencias");

    expect(ticket).toMatchObject({
      assignee: { full_name: "Irene Salas" },
      status: "nuevo",
      reviewed: false,
    });
  });

  it("al corregir un ticket en curso, cambia el responsable y vuelve a nuevo", async () => {
    const id = await createTicket("TEST-102");
    await classify(id, "reservas");
    await update(id, { status: "en_curso" });

    const ticket = await update(id, { category_id: "facturacion" });

    expect(ticket).toMatchObject({
      assignee: { full_name: "Marc Oliver" },
      status: "nuevo",
      reviewed: true,
    });
  });

  it("al corregir un ticket resuelto, cambia el responsable y sigue resuelto", async () => {
    const id = await createTicket("TEST-103");
    await classify(id, "reservas");
    await update(id, { status: "resuelto" });

    const ticket = await update(id, { category_id: "soporte" });

    expect(ticket).toMatchObject({
      assignee: { full_name: "Dani Pons" },
      status: "resuelto",
      reviewed: true,
    });
  });

  it("la propuesta del modelo se conserva al corregir", async () => {
    const id = await createTicket("TEST-104");
    await classify(id, "reservas");

    const ticket = await update(id, { category_id: "incidencias" });

    expect(ticket).toMatchObject({ category_id: "incidencias", ai_category_id: "reservas" });
  });

  it("cambiar solo el estado no toca el responsable", async () => {
    const id = await createTicket("TEST-105");
    await classify(id, "facturacion");

    const ticket = await update(id, { status: "esperando_cliente" });

    expect(ticket).toMatchObject({
      assignee: { full_name: "Marc Oliver" },
      status: "esperando_cliente",
      reviewed: false,
    });
  });

  it("escribir la misma categoría no cuenta como corrección", async () => {
    const id = await createTicket("TEST-106");
    await classify(id, "soporte");
    await update(id, { status: "en_curso" });

    const ticket = await update(id, { category_id: "soporte" });

    expect(ticket).toMatchObject({
      assignee: { full_name: "Dani Pons" },
      status: "en_curso",
      reviewed: false,
    });
  });
});
