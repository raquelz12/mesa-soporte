import { describe, expect, it } from "vitest";
import type { TicketStatus } from "@/lib/labels";
import { groupByStatus } from "@/lib/tickets/group";

const ticket = (id: string, status: TicketStatus, received_at: string) => ({ id, status, received_at });

describe("groupByStatus", () => {
  it("sin tickets devuelve las cuatro columnas vacías y en orden", () => {
    const columns = groupByStatus([]);

    expect(columns.map((c) => [c.status, c.label, c.tickets.length])).toEqual([
      ["nuevo", "Nuevo", 0],
      ["en_curso", "En curso", 0],
      ["esperando_cliente", "Esperando al cliente", 0],
      ["resuelto", "Resuelto", 0],
    ]);
  });

  it("cada ticket cae en su columna y las vacías siguen saliendo", () => {
    const columns = groupByStatus([
      ticket("a", "resuelto", "2026-02-01T09:00:00+01:00"),
      ticket("b", "nuevo", "2026-02-02T09:00:00+01:00"),
    ]);

    expect(columns.map((c) => c.tickets.map((t) => t.id))).toEqual([["b"], [], [], ["a"]]);
  });

  it("dentro de una columna, el más antiguo arriba", () => {
    const columns = groupByStatus([
      // 17:30 UTC = 18:30 en Madrid: es posterior a la de abajo (17:00 UTC),
      // aunque como texto "17:30Z" iría antes que "18:00+01:00". Compara instantes.
      ticket("tarde", "nuevo", "2026-02-03T17:30:00Z"),
      ticket("pronto", "nuevo", "2026-02-01T08:00:00+01:00"),
      ticket("medio", "nuevo", "2026-02-03T18:00:00+01:00"),
    ]);

    expect(columns[0]?.tickets.map((t) => t.id)).toEqual(["pronto", "medio", "tarde"]);
  });

  it("no pierde ni repite ningún ticket, y no cambia el array recibido", () => {
    const tickets = [
      ticket("1", "en_curso", "2026-02-05T09:00:00+01:00"),
      ticket("2", "nuevo", "2026-02-04T09:00:00+01:00"),
      ticket("3", "esperando_cliente", "2026-02-03T09:00:00+01:00"),
      ticket("4", "en_curso", "2026-02-02T09:00:00+01:00"),
    ];
    const before = tickets.map((t) => t.id);

    const ids = groupByStatus(tickets).flatMap((c) => c.tickets.map((t) => t.id));

    expect([...ids].sort()).toEqual(["1", "2", "3", "4"]);
    expect(tickets.map((t) => t.id)).toEqual(before);
  });
});
