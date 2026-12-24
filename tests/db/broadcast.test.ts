import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { anonClient, deleteTestTickets, serviceClient, testTicket, userClient } from "./helpers";

// Avisos en tiempo real (migración ticket_broadcast), con conexiones reales a dev.

type User = { client: SupabaseClient; userId: string };
let admin: User;
let lucia: User; // Reservas
let marc: User; // Facturación
let dani: User; // Soporte

beforeAll(async () => {
  [admin, lucia, marc, dani] = await Promise.all(
    ["admin", "lucia", "marc", "dani"].map((n) => userClient(`${n}@nomadia.example`)),
  ) as [User, User, User, User];
});

afterEach(async () => {
  await Promise.all([admin, lucia, marc, dani].map((u) => u.client.removeAllChannels()));
  await deleteTestTickets();
});

afterAll(() => {
  for (const u of [admin, lucia, marc, dani]) void u.client.realtime.disconnect();
});

// Entra en un canal privado. Devuelve si entró, el motivo si lo rechazan y los avisos
// que llegan. Otros errores (el servicio arrancando) no cuentan: la librería reintenta sola.
async function listen(client: SupabaseClient, topic: string) {
  const received: Record<string, unknown>[] = [];
  await client.realtime.setAuth();
  const outcome = await new Promise<string>((resolve) => {
    const timer = setTimeout(() => resolve("sin respuesta"), 20_000);
    const finish = (value: string) => {
      clearTimeout(timer);
      resolve(value);
    };
    client
      .channel(topic, { config: { private: true } })
      .on("broadcast", { event: "cambio" }, (message) => received.push(message.payload ?? {}))
      .subscribe((status, error) => {
        if (status === "SUBSCRIBED") finish("dentro");
        else if (error && /unauthorized/i.test(error.message)) finish("rechazado");
      });
  });
  return { outcome, received };
}

const own = (u: User) => `tickets:${u.userId}`;
const arrives = (r: unknown[]) => expect.poll(() => r.length, { timeout: 8000 }).toBeGreaterThan(0);
const settle = () => new Promise((resolve) => setTimeout(resolve, 1500));

async function createTicket(emailId: string) {
  const db = serviceClient();
  const { data, error } = await db.from("tickets").insert(testTicket(emailId)).select("id").single();
  if (error) throw new Error(error.message);
  const updated = await db
    .from("tickets")
    .update({ category_id: "reservas", ai_category_id: "reservas" })
    .eq("id", data.id);
  if (updated.error) throw new Error(updated.error.message);
  return data.id as string;
}

describe("avisos de cambios en los tickets", () => {
  it("al corregir avisa al responsable nuevo, al anterior y al administrador, y a nadie más", async () => {
    const id = await createTicket("TEST-801");
    await settle(); // que pasen los avisos de crearlo
    const [a, before, after, other] = await Promise.all([
      listen(admin.client, "tickets:admin"),
      listen(lucia.client, own(lucia)),
      listen(marc.client, own(marc)),
      listen(dani.client, own(dani)),
    ]);
    expect([a, before, after, other].map((l) => l.outcome)).toEqual(Array(4).fill("dentro"));

    const { error } = await admin.client.from("tickets").update({ category_id: "facturacion" }).eq("id", id);

    expect(error).toBeNull();
    await Promise.all([arrives(a.received), arrives(before.received), arrives(after.received)]);
    expect(other.received).toEqual([]);
    // Sin datos del ticket (Realtime puede añadir el id del propio mensaje).
    for (const message of [...a.received, ...before.received, ...after.received]) {
      expect(Object.keys(message).filter((k) => k !== "id")).toEqual([]);
      expect(message.id).not.toBe(id);
    }
  }, 30_000);

  it("reordenar solo avisa a su responsable", async () => {
    const id = await createTicket("TEST-802");
    await settle();
    const [a, l] = await Promise.all([
      listen(admin.client, "tickets:admin"),
      listen(lucia.client, own(lucia)),
    ]);
    expect([a.outcome, l.outcome]).toEqual(["dentro", "dentro"]);

    await serviceClient().from("tickets").update({ board_position: 1 }).eq("id", id);

    await arrives(l.received);
    await settle();
    expect(a.received).toEqual([]);
  }, 30_000);
});

describe("quién puede escuchar", () => {
  it("nadie escucha el canal de otro, ni un responsable el del administrador, ni nadie sin sesión", async () => {
    const anon = anonClient();
    const results = await Promise.all([
      listen(marc.client, own(lucia)),
      listen(dani.client, "tickets:admin"),
      listen(anon, own(lucia)),
    ]);
    await anon.removeAllChannels();

    expect(results.map((r) => r.outcome)).toEqual(Array(3).fill("rechazado"));
  }, 30_000);
});
