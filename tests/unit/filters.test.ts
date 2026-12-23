import { describe, expect, it } from "vitest";
import { filterConditions, hasFilters, parseFilters } from "@/lib/tickets/filters";

const MARC = "6f1c2b3a-4d5e-4f60-8a71-92b3c4d5e6f7";

describe("parseFilters", () => {
  it("acepta valores válidos", () => {
    expect(
      parseFilters({ estado: "en_curso", categoria: "facturacion", responsable: MARC }),
    ).toEqual({
      status: "en_curso",
      category: "facturacion",
      assigneeId: MARC,
      unclassified: false,
    });
  });

  it("ignora valores inventados", () => {
    expect(
      parseFilters({ estado: "cerrado", categoria: "ventas", responsable: "abc", sin_clasificar: "si" }),
    ).toEqual({ status: undefined, category: undefined, assigneeId: undefined, unclassified: false });
  });

  it("si un parámetro llega repetido, vale el primero", () => {
    expect(parseFilters({ estado: ["resuelto", "nuevo"] }).status).toBe("resuelto");
  });

  it("sin parámetros no hay filtros", () => {
    const filters = parseFilters({});
    expect(filterConditions(filters)).toEqual([]);
    expect(hasFilters(filters)).toBe(false);
  });
});

describe("filterConditions", () => {
  it("«sin clasificar» anula los demás filtros", () => {
    const filters = parseFilters({
      sin_clasificar: "1",
      estado: "nuevo",
      categoria: "reservas",
      responsable: MARC,
    });

    expect(filterConditions(filters)).toEqual([{ column: "category_id", op: "is null" }]);
  });

  it("el filtro de estado añade siempre «con categoría»", () => {
    expect(filterConditions(parseFilters({ estado: "nuevo" }))).toEqual([
      { column: "status", op: "eq", value: "nuevo" },
      { column: "category_id", op: "not null" },
    ]);
  });

  it("con estado y categoría, la categoría ya implica que está clasificado", () => {
    expect(filterConditions(parseFilters({ estado: "nuevo", categoria: "reservas" }))).toEqual([
      { column: "status", op: "eq", value: "nuevo" },
      { column: "category_id", op: "eq", value: "reservas" },
    ]);
  });

  it("categoría y responsable dan una condición cada uno", () => {
    expect(filterConditions(parseFilters({ categoria: "facturacion", responsable: MARC }))).toEqual([
      { column: "category_id", op: "eq", value: "facturacion" },
      { column: "assignee_id", op: "eq", value: MARC },
    ]);
  });
});
