import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { anonClient, deleteTestTickets, serviceClient, testTicket, userClient } from "./helpers";

// Orden dentro de cada columna del kanban (migración board_position), con la
// sesión real de cada usuario. Se usa la columna «Esperando al cliente» de Lucía;
// reorder_tickets exige la columna completa, así que se incluye lo que ya hubiera.

const PERMISSION_DENIED = "42501";
const STALE_COLUMN = "40001";
const REPEATED = "22023";
const COLUMN = "esperando_cliente";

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

// Ticket de prueba clasificado y en la columna indicada, con la clave secreta.
async function createTicket(emailId: string, category = "reservas", status = COLUMN) {
  const db = serviceClient();
  const { data, error } = await db.from("tickets").insert(testTicket(emailId)).select("id").single();
  if (error) throw new Error(`No se pudo crear ${emailId}: ${error.message}`);
  const id = data.id as string;
  const updated = await db.from("tickets").update({ category_id: category, ai_category_id: category }).eq("id", id);
  if (updated.error) throw new Error(updated.error.message);
  const moved = await db.from("tickets").update({ status }).eq("id", id);
  if (moved.error) throw new Error(moved.error.message);
  return id;
}

// Lo que ya hubiera en esa columna de Lucía que no sea de prueba.
async function existingColumn() {
  const { data } = await serviceClient()
    .from("tickets")
    .select("id")
    .eq("assignee_id", lucia.userId)
    .eq("status", COLUMN)
    .not("email_id", "like", "TEST-%");
  return (data ?? []).map((t) => t.id as string);
}

async function positions(ids: string[]) {
  const { data } = await serviceClient().from("tickets").select("id, board_position").in("id", ids);
  return Object.fromEntries((data ?? []).map((t) => [t.id, t.board_position]));
}

async function stored(id: string) {
  const { data } = await serviceClient()
    .from("tickets")
    .select("status, category_id, assignee_id, board_position")
    .eq("id", id)
    .single();
  return data;
}

describe("reorder_tickets", () => {
  it("un responsable guarda el orden de su columna", async () => {
    const a = await createTicket("TEST-601");
    const b = await createTicket("TEST-602");
    const c = await createTicket("TEST-603");
    const order = [c, a, b, ...(await existingColumn())];

    const { data, error } = await lucia.client.rpc("reorder_tickets", { p_status: COLUMN, p_ids: order });

    expect(error).toBeNull();
    expect(data).toBe(order.length);
    expect(await positions([a, b, c])).toEqual({ [c]: 1, [a]: 2, [b]: 3 });
  });

  it("reordenar no genera eventos en el historial", async () => {
    const a = await createTicket("TEST-604");
    const b = await createTicket("TEST-605");
    const count = async () =>
      (await serviceClient().from("ticket_events").select("id").in("ticket_id", [a, b])).data?.length;
    const before = await count();

    await lucia.client.rpc("reorder_tickets", { p_status: COLUMN, p_ids: [b, a, ...(await existingColumn())] });

    expect(await count()).toBe(before);
  });

  it("con un ticket de otro responsable falla y no cambia nada", async () => {
    const mine = await createTicket("TEST-606");
    const marcs = await createTicket("TEST-607", "facturacion");

    const { error } = await lucia.client.rpc("reorder_tickets", {
      p_status: COLUMN,
      p_ids: [marcs, mine, ...(await existingColumn())],
    });

    expect(error?.code).toBe(STALE_COLUMN);
    expect(await positions([mine, marcs])).toEqual({ [mine]: null, [marcs]: null });
  });

  it("si falta un ticket de la columna (otra pestaña lo movió) falla y no cambia nada", async () => {
    const a = await createTicket("TEST-608");
    const b = await createTicket("TEST-609");

    const { error } = await lucia.client.rpc("reorder_tickets", {
      p_status: COLUMN,
      p_ids: [a, ...(await existingColumn())], // falta b
    });

    expect(error?.code).toBe(STALE_COLUMN);
    expect(await positions([a, b])).toEqual({ [a]: null, [b]: null });
  });

  it("con un ticket repetido falla", async () => {
    const a = await createTicket("TEST-610");

    const { error } = await lucia.client.rpc("reorder_tickets", {
      p_status: COLUMN,
      p_ids: [a, a, ...(await existingColumn())],
    });

    expect(error?.code).toBe(REPEATED);
  });

  it("sin sesión no se puede llamar", async () => {
    const a = await createTicket("TEST-611");

    const { error } = await anonClient().rpc("reorder_tickets", { p_status: COLUMN, p_ids: [a] });

    expect(error).not.toBeNull();
    expect((await stored(a))?.board_position).toBeNull();
  });
});

describe("la posición y la guarda", () => {
  it("el administrador no puede cambiar la posición", async () => {
    const a = await createTicket("TEST-612");

    const { error } = await admin.client.from("tickets").update({ board_position: 1 }).eq("id", a);

    expect(error?.code).toBe(PERMISSION_DENIED);
    expect((await stored(a))?.board_position).toBeNull();
  });

  it("un responsable sigue sin poder cambiar la categoría", async () => {
    const a = await createTicket("TEST-613");

    const { error } = await lucia.client.from("tickets").update({ category_id: "soporte" }).eq("id", a);

    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("al mover de columna se borra la posición", async () => {
    const a = await createTicket("TEST-614");
    await lucia.client.rpc("reorder_tickets", { p_status: COLUMN, p_ids: [a, ...(await existingColumn())] });
    expect((await stored(a))?.board_position).toBe(1);

    const { error } = await lucia.client.from("tickets").update({ status: "en_curso" }).eq("id", a);

    expect(error).toBeNull();
    expect(await stored(a)).toMatchObject({ status: "en_curso", board_position: null });
  });

  it("al corregir la categoría (cambia el responsable) se borra la posición", async () => {
    const a = await createTicket("TEST-615");
    await lucia.client.rpc("reorder_tickets", { p_status: COLUMN, p_ids: [a, ...(await existingColumn())] });

    const { error } = await admin.client.from("tickets").update({ category_id: "facturacion" }).eq("id", a);

    expect(error).toBeNull();
    expect(await stored(a)).toMatchObject({
      category_id: "facturacion",
      assignee_id: marc.userId,
      status: "nuevo",
      board_position: null,
    });
  });
});
