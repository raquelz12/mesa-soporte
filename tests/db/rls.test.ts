import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { anonClient, deleteTestTickets, serviceClient, testTicket, userClient } from "./helpers";

// Los tickets se preparan con la clave secreta y se prueban con la sesión
// de cada usuario, con la clave pública: lo que tendría en el navegador.

const PERMISSION_DENIED = "42501";

type User = { client: SupabaseClient; userId: string };
let admin: User;
let lucia: User; // Reservas
let marc: User; // Facturación

beforeAll(async () => {
  admin = await userClient("admin@nomadia.example");
  lucia = await userClient("lucia@nomadia.example");
  marc = await userClient("marc@nomadia.example");
});

afterEach(deleteTestTickets);

// Crea un ticket con la clave secreta y, si se indica, lo clasifica y lo mueve.
async function createTicket(emailId: string, category?: string, status?: string) {
  const db = serviceClient();
  const { data, error } = await db.from("tickets").insert(testTicket(emailId)).select("id").single();
  if (error) throw new Error(`No se pudo crear ${emailId}: ${error.message}`);
  const id = data.id as string;

  if (category) {
    const classified = await db
      .from("tickets")
      .update({ category_id: category, ai_category_id: category, ai_confidence: 0.9 })
      .eq("id", id);
    if (classified.error) throw new Error(classified.error.message);
  }
  if (status) {
    const moved = await db.from("tickets").update({ status }).eq("id", id);
    if (moved.error) throw new Error(moved.error.message);
  }
  return id;
}

// Lo que hay de verdad en la base de datos, sin pasar por RLS.
async function stored(id: string) {
  const { data } = await serviceClient()
    .from("tickets")
    .select("status, category_id, assignee_id")
    .eq("id", id)
    .single();
  return data;
}

async function storedEvents(id: string) {
  const { data } = await serviceClient()
    .from("ticket_events")
    .select("kind, old_value, new_value, actor_id")
    .eq("ticket_id", id)
    .order("id");
  return data ?? [];
}

describe("un responsable", () => {
  it("solo lee sus tickets y los eventos de sus tickets", async () => {
    const own = await createTicket("TEST-301", "reservas");
    const other = await createTicket("TEST-302", "facturacion");

    const tickets = await lucia.client.from("tickets").select("id, assignee_id");
    expect(tickets.error).toBeNull();
    const ids = tickets.data?.map((t) => t.id);
    expect(ids).toContain(own);
    expect(ids).not.toContain(other);
    expect(tickets.data?.every((t) => t.assignee_id === lucia.userId)).toBe(true);

    const ownEvents = await lucia.client.from("ticket_events").select("id").eq("ticket_id", own);
    const otherEvents = await lucia.client.from("ticket_events").select("id").eq("ticket_id", other);
    expect(ownEvents.data?.length).toBeGreaterThan(0);
    expect(otherEvents.data).toEqual([]);
  });

  it("no puede mover un ticket de otro: 0 filas actualizadas", async () => {
    const other = await createTicket("TEST-303", "facturacion");

    const { data, error } = await lucia.client
      .from("tickets")
      .update({ status: "en_curso" })
      .eq("id", other)
      .select("id");

    expect(error).toBeNull();
    expect(data).toEqual([]);
    expect(await stored(other)).toMatchObject({ status: "nuevo" });
  });

  it("mueve uno suyo y el historial guarda quién lo movió", async () => {
    const own = await createTicket("TEST-304", "reservas");

    const { data, error } = await lucia.client
      .from("tickets")
      .update({ status: "en_curso" })
      .eq("id", own)
      .select("status");

    expect(error).toBeNull();
    expect(data).toEqual([{ status: "en_curso" }]);
    expect((await storedEvents(own)).at(-1)).toEqual({
      kind: "estado",
      old_value: "nuevo",
      new_value: "en_curso",
      actor_id: lucia.userId,
    });
  });

  it("no puede cambiar la categoría de uno suyo", async () => {
    const own = await createTicket("TEST-305", "reservas");

    const { error } = await lucia.client
      .from("tickets")
      .update({ category_id: "facturacion" })
      .eq("id", own);

    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await stored(own)).toMatchObject({ category_id: "reservas" });
  });
});

describe("el administrador", () => {
  it("lee los tickets de todos", async () => {
    const ofLucia = await createTicket("TEST-311", "reservas");
    const ofMarc = await createTicket("TEST-312", "facturacion");
    const unclassified = await createTicket("TEST-313");

    const { data, error } = await admin.client.from("tickets").select("id");

    expect(error).toBeNull();
    const ids = data?.map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining([ofLucia, ofMarc, unclassified]));
  });

  it("no puede cambiar el estado directamente", async () => {
    const id = await createTicket("TEST-314", "reservas");

    const { error } = await admin.client.from("tickets").update({ status: "resuelto" }).eq("id", id);

    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await stored(id)).toMatchObject({ status: "nuevo" });
  });

  it.each([
    { column: "subject", value: "Asunto cambiado" },
    { column: "assignee_id", value: null },
    { column: "ai_category_id", value: "soporte" },
    { column: "ai_confidence", value: 0.1 },
  ])("no puede cambiar $column", async ({ column, value }) => {
    const id = await createTicket(`TEST-315-${column}`, "reservas");

    const { error } = await admin.client
      .from("tickets")
      .update({ [column]: value })
      .eq("id", id);

    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("no puede dar categoría a un ticket sin clasificar", async () => {
    const id = await createTicket("TEST-316");

    const { error } = await admin.client
      .from("tickets")
      .update({ category_id: "reservas" })
      .eq("id", id);

    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await stored(id)).toMatchObject({ category_id: null, assignee_id: null });
  });

  it("no puede quitar la categoría a un ticket clasificado", async () => {
    const id = await createTicket("TEST-317", "reservas");

    const { error } = await admin.client.from("tickets").update({ category_id: null }).eq("id", id);

    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await stored(id)).toMatchObject({ category_id: "reservas" });
  });

  it("corrige un ticket en curso: cambia el responsable, vuelve a nuevo y queda en el historial", async () => {
    const id = await createTicket("TEST-318", "reservas", "en_curso");

    const { data, error } = await admin.client
      .from("tickets")
      .update({ category_id: "facturacion" })
      .eq("id", id)
      .select("status, assignee_id, reviewed");

    expect(error).toBeNull();
    expect(data).toEqual([{ status: "nuevo", assignee_id: marc.userId, reviewed: true }]);
    expect((await storedEvents(id)).slice(-2)).toEqual([
      { kind: "categoria", old_value: "reservas", new_value: "facturacion", actor_id: admin.userId },
      { kind: "estado", old_value: "en_curso", new_value: "nuevo", actor_id: admin.userId },
    ]);
  });

  it("marca un ticket como revisado", async () => {
    const id = await createTicket("TEST-319", "reservas");

    const { data, error } = await admin.client
      .from("tickets")
      .update({ reviewed: true })
      .eq("id", id)
      .select("reviewed");

    expect(error).toBeNull();
    expect(data).toEqual([{ reviewed: true }]);
  });
});

describe("nadie con sesión", () => {
  it("puede crear tickets", async () => {
    const { error } = await admin.client.from("tickets").insert(testTicket("TEST-321"));
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("puede borrar tickets", async () => {
    const own = await createTicket("TEST-322", "reservas");

    const { error } = await lucia.client.from("tickets").delete().eq("id", own);

    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await stored(own)).not.toBeNull();
  });
});

describe("sin sesión", () => {
  it.each(["profiles", "categories", "tickets", "ticket_events"])(
    "no se lee nada de %s",
    async (table) => {
      const { data, error } = await anonClient().from(table).select("*");
      expect(data).toBeNull();
      expect(error?.code).toBe(PERMISSION_DENIED);
    },
  );
});
