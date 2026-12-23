import { afterEach, describe, expect, it } from "vitest";
import { anonClient, deleteTestTickets, serviceClient, testTicket } from "./helpers";

// Códigos de error de Postgres
const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";
const PERMISSION_DENIED = "42501";

afterEach(deleteTestTickets);

describe("categories", () => {
  it("existen las cuatro categorías, con su nombre y sin responsable", async () => {
    const { data, error } = await serviceClient()
      .from("categories")
      .select("id, name, owner_id")
      .order("id");

    expect(error).toBeNull();
    expect(data).toEqual([
      { id: "facturacion", name: "Facturación y pagos", owner_id: null },
      { id: "incidencias", name: "Incidencias en destino", owner_id: null },
      { id: "reservas", name: "Reservas y modificaciones", owner_id: null },
      { id: "soporte", name: "Acceso y soporte técnico", owner_id: null },
    ]);
  });
});

describe("tickets", () => {
  it("no admite dos tickets con el mismo email_id", async () => {
    const db = serviceClient();
    const first = await db.from("tickets").insert(testTicket("TEST-001"));
    expect(first.error).toBeNull();

    const second = await db.from("tickets").insert(testTicket("TEST-001"));
    expect(second.error?.code).toBe(UNIQUE_VIOLATION);
  });

  it("un alta manual no puede llevar email_id", async () => {
    const manual = { ...testTicket("TEST-002"), source: "manual" };
    const { error } = await serviceClient().from("tickets").insert(manual);
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("un correo importado no puede ir sin email_id", async () => {
    const withoutId = { ...testTicket("TEST-003"), email_id: null };
    const { error } = await serviceClient().from("tickets").insert(withoutId);
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("un ticket nuevo empieza en estado nuevo, sin categoría y sin revisar", async () => {
    const { data, error } = await serviceClient()
      .from("tickets")
      .insert(testTicket("TEST-004"))
      .select("status, category_id, assignee_id, reviewed")
      .single();

    expect(error).toBeNull();
    expect(data).toEqual({ status: "nuevo", category_id: null, assignee_id: null, reviewed: false });
  });
});

describe("permisos sin sesión", () => {
  it("la clave pública sin sesión no puede leer tickets ni categorías", async () => {
    const db = anonClient();
    const tickets = await db.from("tickets").select("id");
    const categories = await db.from("categories").select("id");

    expect(tickets.data).toBeNull();
    expect(tickets.error?.code).toBe(PERMISSION_DENIED);
    expect(categories.data).toBeNull();
    expect(categories.error?.code).toBe(PERMISSION_DENIED);
  });
});
