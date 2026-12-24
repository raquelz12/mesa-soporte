import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { anonClient, deleteTestTickets, serviceClient, testTicket, userClient } from "./helpers";

// Cambiar el responsable de una categoría (migración category_owner), con la sesión
// real de cada usuario. Usa «incidencias» de dev, así que mueve de verdad sus tickets
// abiertos: después de cada test se restauran el responsable y el orden del tablero.

const PERMISSION_DENIED = "42501";
const INVALID_OWNER = "23514";
const CATEGORY = "incidencias";

type User = { client: SupabaseClient; userId: string };
let admin: User;
let irene: User; // Incidencias
let marc: User; // Facturación
let positionsBefore: { id: string; board_position: number }[] = [];

beforeAll(async () => {
  admin = await userClient("admin@nomadia.example");
  irene = await userClient("irene@nomadia.example");
  marc = await userClient("marc@nomadia.example");
});

beforeEach(async () => {
  const { data, error } = await serviceClient()
    .from("tickets")
    .select("id, board_position")
    .eq("category_id", CATEGORY)
    .not("board_position", "is", null);
  if (error) throw new Error(error.message);
  positionsBefore = data;
});

afterEach(async () => {
  const db = serviceClient();
  const { error } = await db.from("categories").update({ owner_id: irene.userId }).eq("id", CATEGORY);
  if (error) throw new Error(`No se pudo restaurar el responsable: ${error.message}`);
  for (const { id, board_position } of positionsBefore) {
    const restored = await db.from("tickets").update({ board_position }).eq("id", id);
    if (restored.error) throw new Error(`No se pudo restaurar el orden: ${restored.error.message}`);
  }
  await deleteTestTickets();
});

// Ticket de prueba clasificado y en el estado indicado, con la clave secreta.
async function createTicket(emailId: string, category = CATEGORY, status = "nuevo") {
  const db = serviceClient();
  const { data, error } = await db.from("tickets").insert(testTicket(emailId)).select("id").single();
  if (error) throw new Error(`No se pudo crear ${emailId}: ${error.message}`);
  const id = data.id as string;
  for (const values of [{ category_id: category, ai_category_id: category }, { status }]) {
    const updated = await db.from("tickets").update(values).eq("id", id);
    if (updated.error) throw new Error(updated.error.message);
  }
  return id;
}

async function stored(id: string) {
  const { data } = await serviceClient()
    .from("tickets")
    .select("status, category_id, assignee_id, board_position, reviewed")
    .eq("id", id)
    .single();
  return data;
}

async function currentOwner() {
  const { data } = await serviceClient().from("categories").select("owner_id").eq("id", CATEGORY).single();
  return data?.owner_id;
}

const changeOwner = (client: SupabaseClient, ownerId: string | null) =>
  client.from("categories").update({ owner_id: ownerId }).eq("id", CATEGORY).select("id");

describe("cambiar el responsable de una categoría", () => {
  it("los abiertos pasan al nuevo con su estado y sin posición; los resueltos se quedan", async () => {
    const open = await createTicket("TEST-701", CATEGORY, "en_curso");
    const resolved = await createTicket("TEST-702", CATEGORY, "resuelto");
    const other = await createTicket("TEST-703", "reservas");
    const otherBefore = await stored(other);
    await serviceClient().from("tickets").update({ board_position: 1 }).eq("id", open);

    const { data, error } = await changeOwner(admin.client, marc.userId);

    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(await currentOwner()).toBe(marc.userId);
    expect(await stored(open)).toEqual({
      status: "en_curso",
      category_id: CATEGORY,
      assignee_id: marc.userId,
      board_position: null,
      reviewed: false,
    });
    expect(await stored(resolved)).toMatchObject({ status: "resuelto", assignee_id: irene.userId });
    expect(await stored(other)).toEqual(otherBefore);
  });

  it("el nuevo responsable lo ve y el anterior deja de verlo", async () => {
    const id = await createTicket("TEST-704");
    await changeOwner(admin.client, marc.userId);

    const seenBy = async (u: User) =>
      (await u.client.from("tickets").select("id").eq("id", id)).data?.length;

    expect(await seenBy(marc)).toBe(1);
    expect(await seenBy(irene)).toBe(0);
  });

  it("no genera eventos en el historial", async () => {
    const id = await createTicket("TEST-705");
    const count = async () =>
      (await serviceClient().from("ticket_events").select("id").eq("ticket_id", id)).data?.length;
    const before = await count();

    await changeOwner(admin.client, marc.userId);

    expect(await count()).toBe(before);
  });
});

describe("quién puede y qué se acepta", () => {
  it("un responsable no puede (0 filas)", async () => {
    const { data, error } = await changeOwner(marc.client, marc.userId);

    expect(error).toBeNull();
    expect(data).toEqual([]);
    expect(await currentOwner()).toBe(irene.userId);
  });

  it("sin sesión tampoco", async () => {
    const { error } = await changeOwner(anonClient(), marc.userId);

    expect(error?.code).toBe(PERMISSION_DENIED);
    expect(await currentOwner()).toBe(irene.userId);
  });

  it("ni el administrador ni un valor vacío valen como responsable", async () => {
    expect((await changeOwner(admin.client, admin.userId)).error?.code).toBe(INVALID_OWNER);
    expect((await changeOwner(admin.client, null)).error?.code).toBe(INVALID_OWNER);
    expect(await currentOwner()).toBe(irene.userId);
  });

  it("el administrador no puede cambiar otra columna de la categoría", async () => {
    // El mismo valor que ya tiene: si el permiso fallara, no se cambiaría nada.
    const { error } = await admin.client
      .from("categories")
      .update({ name: "Incidencias en destino" })
      .eq("id", CATEGORY);

    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("el administrador sigue sin poder cambiar el responsable de un ticket a mano", async () => {
    const id = await createTicket("TEST-706");

    const { error } = await admin.client.from("tickets").update({ assignee_id: marc.userId }).eq("id", id);

    expect(error?.code).toBe(PERMISSION_DENIED);
    expect((await stored(id))?.assignee_id).toBe(irene.userId);
  });
});
