import { afterEach, describe, expect, it } from "vitest";
import { deleteTestTickets, serviceClient, testTicket } from "./helpers";

// Todo con la clave secreta, como la clasificación: actor_id nulo («Sistema»).
// Que se guarde el usuario real se prueba con sesión en rls.test.ts (T08).

afterEach(deleteTestTickets);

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
  const { error } = await serviceClient().from("tickets").update(changes).eq("id", id);
  expect(error).toBeNull();
}

// Eventos del ticket en el orden en que se escribieron.
async function events(id: string) {
  const { data, error } = await serviceClient()
    .from("ticket_events")
    .select("kind, old_value, new_value, actor_id")
    .eq("ticket_id", id)
    .order("id");
  expect(error).toBeNull();
  return data;
}

describe("historial de un ticket", () => {
  it("al crear un ticket se registra su origen, como «Sistema»", async () => {
    const id = await createTicket("TEST-201");

    expect(await events(id)).toEqual([
      { kind: "creado", old_value: null, new_value: "email", actor_id: null },
    ]);
  });

  it("al clasificarlo se registra la categoría, también como «Sistema»", async () => {
    const id = await createTicket("TEST-202");
    await update(id, { category_id: "incidencias", ai_category_id: "incidencias" });

    expect(await events(id)).toEqual([
      { kind: "creado", old_value: null, new_value: "email", actor_id: null },
      { kind: "categoria", old_value: null, new_value: "incidencias", actor_id: null },
    ]);
  });

  it("cada cambio de estado genera su evento", async () => {
    const id = await createTicket("TEST-203");
    await update(id, { category_id: "reservas" });
    await update(id, { status: "en_curso" });
    await update(id, { status: "resuelto" });

    const states = (await events(id))?.filter((e) => e.kind === "estado");
    expect(states).toEqual([
      { kind: "estado", old_value: "nuevo", new_value: "en_curso", actor_id: null },
      { kind: "estado", old_value: "en_curso", new_value: "resuelto", actor_id: null },
    ]);
  });

  it("corregir un ticket en curso registra la categoría y después la vuelta a nuevo", async () => {
    const id = await createTicket("TEST-204");
    await update(id, { category_id: "reservas" });
    await update(id, { status: "en_curso" });
    await update(id, { category_id: "facturacion" });

    expect((await events(id))?.slice(-2)).toEqual([
      { kind: "categoria", old_value: "reservas", new_value: "facturacion", actor_id: null },
      { kind: "estado", old_value: "en_curso", new_value: "nuevo", actor_id: null },
    ]);
  });

  it("cambiar reviewed o repetir el mismo estado no genera eventos", async () => {
    const id = await createTicket("TEST-205");
    await update(id, { category_id: "soporte" });
    const before = await events(id);

    await update(id, { reviewed: true });
    await update(id, { status: "nuevo" });

    expect(await events(id)).toEqual(before);
  });
});
