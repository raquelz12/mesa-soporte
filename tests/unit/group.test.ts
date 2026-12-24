import { describe, expect, it } from "vitest";
import type { TicketStatus } from "@/lib/labels";
import { groupByStatus, moveWithinColumn, placeInColumn } from "@/lib/tickets/group";

const ticket = (id: string, status: TicketStatus, received_at: string, board_position: number | null = null) => ({
  id,
  status,
  received_at,
  board_position,
});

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

  it("sin orden guardado, el más antiguo arriba", () => {
    const columns = groupByStatus([
      // 17:30 UTC = 18:30 en Madrid: es posterior a la de abajo (17:00 UTC),
      // aunque como texto "17:30Z" iría antes que "18:00+01:00". Compara instantes.
      ticket("tarde", "nuevo", "2026-02-03T17:30:00Z"),
      ticket("pronto", "nuevo", "2026-02-01T08:00:00+01:00"),
      ticket("medio", "nuevo", "2026-02-03T18:00:00+01:00"),
    ]);

    expect(columns[0]?.tickets.map((t) => t.id)).toEqual(["pronto", "medio", "tarde"]);
  });

  it("primero los ordenados por el responsable; debajo el resto, del más antiguo al más reciente", () => {
    const columns = groupByStatus([
      ticket("viejo-sin-orden", "nuevo", "2026-01-01T09:00:00+01:00"),
      ticket("segundo", "nuevo", "2026-02-05T09:00:00+01:00", 2),
      ticket("reciente-sin-orden", "nuevo", "2026-03-01T09:00:00+01:00"),
      ticket("primero", "nuevo", "2026-02-09T09:00:00+01:00", 1),
    ]);

    expect(columns[0]?.tickets.map((t) => t.id)).toEqual([
      "primero",
      "segundo",
      "viejo-sin-orden",
      "reciente-sin-orden",
    ]);
  });

  it("no pierde ni repite ningún ticket, y no cambia el array recibido", () => {
    const tickets = [
      ticket("1", "en_curso", "2026-02-05T09:00:00+01:00", 1),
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

describe("placeInColumn", () => {
  const column = ["a", "b", "c", "d"];

  it("subir dentro de la columna: «c» al hueco de arriba del todo", () => {
    expect(placeInColumn(column, "c", 0)).toEqual(["c", "a", "b", "d"]);
  });

  it("bajar dentro de la columna: «a» al hueco entre «c» y «d»", () => {
    // El hueco 3 es «justo antes de d», contado con «a» todavía en su sitio.
    expect(placeInColumn(column, "a", 3)).toEqual(["b", "c", "a", "d"]);
  });

  it("al final de la columna", () => {
    expect(placeInColumn(column, "b", 4)).toEqual(["a", "c", "d", "b"]);
  });

  it("soltar en su propio sitio no cambia nada", () => {
    expect(placeInColumn(column, "b", 1)).toEqual(column);
    expect(placeInColumn(column, "b", 2)).toEqual(column);
  });

  it("una tarjeta que llega de otra columna se inserta en el hueco", () => {
    expect(placeInColumn(column, "x", 2)).toEqual(["a", "b", "x", "c", "d"]);
  });

  it("en una columna vacía y con huecos fuera de rango", () => {
    expect(placeInColumn([], "x", 0)).toEqual(["x"]);
    expect(placeInColumn(column, "x", 99)).toEqual(["a", "b", "c", "d", "x"]);
    expect(placeInColumn(column, "x", -5)).toEqual(["x", "a", "b", "c", "d"]);
  });
});

describe("moveWithinColumn", () => {
  const column = ["a", "b", "c"];

  it("▲ y ▼ intercambian con la vecina", () => {
    expect(moveWithinColumn(column, "b", -1)).toEqual(["b", "a", "c"]);
    expect(moveWithinColumn(column, "b", 1)).toEqual(["a", "c", "b"]);
  });

  it("en los bordes no cambia nada", () => {
    expect(moveWithinColumn(column, "a", -1)).toEqual(column);
    expect(moveWithinColumn(column, "c", 1)).toEqual(column);
  });

  it("un id que no está en la columna no cambia nada", () => {
    expect(moveWithinColumn(column, "x", 1)).toEqual(column);
  });
});
