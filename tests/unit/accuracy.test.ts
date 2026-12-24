import { describe, expect, it } from "vitest";
import {
  formatPercent,
  isCorrected,
  measureAccuracy,
  type AccuracyTicket,
} from "@/lib/tickets/accuracy";

function ticket(proposed: string | null, current: string | null = proposed): AccuracyTicket {
  return { ai_category_id: proposed, category_id: current };
}

describe("isCorrected", () => {
  it("solo si la categoría actual es distinta de la propuesta", () => {
    expect(isCorrected(ticket("reservas", "soporte"))).toBe(true);
    expect(isCorrected(ticket("reservas"))).toBe(false);
  });

  it("un «Sin clasificar» no está corregido", () => {
    expect(isCorrected(ticket(null))).toBe(false);
  });
});

describe("measureAccuracy", () => {
  it("sin tickets, todo a 0 y sin porcentaje", () => {
    const r = measureAccuracy([]);

    expect(r).toMatchObject({ total: 0, corrected: 0, percent: null });
    expect(r.byCategory).toHaveLength(4);
    expect(r.byCategory.every((c) => c.total === 0 && c.percent === null)).toBe(true);
  });

  it("sin correcciones, 100", () => {
    const r = measureAccuracy([ticket("reservas"), ticket("soporte")]);

    expect(r).toMatchObject({ total: 2, corrected: 0, percent: 100 });
  });

  it("la corrección cuenta en la categoría que propuso el modelo, no en la actual", () => {
    const r = measureAccuracy([
      ticket("facturacion", "soporte"),
      ticket("facturacion"),
      ticket("soporte"),
    ]);
    const of = (id: string) => r.byCategory.find((c) => c.categoryId === id);

    expect(r).toMatchObject({ total: 3, corrected: 1, percent: 66 });
    expect(of("facturacion")).toMatchObject({ total: 2, corrected: 1, percent: 50 });
    expect(of("soporte")).toMatchObject({ total: 1, corrected: 0, percent: 100 });
    expect(of("reservas")).toMatchObject({ total: 0, corrected: 0, percent: null });
  });

  it("los «Sin clasificar» no cuentan", () => {
    const r = measureAccuracy([ticket(null), ticket(null), ticket("incidencias")]);

    expect(r).toMatchObject({ total: 1, corrected: 0, percent: 100 });
  });

  it("con una sola corrección nunca sale 100", () => {
    const tickets = Array.from({ length: 299 }, () => ticket("reservas"));
    const r = measureAccuracy([...tickets, ticket("reservas", "soporte")]);

    expect(r).toMatchObject({ total: 300, corrected: 1, percent: 99 });
  });

  it("las filas suman el total", () => {
    const r = measureAccuracy([
      ticket("reservas", "soporte"),
      ticket("facturacion"),
      ticket("incidencias", "reservas"),
      ticket("soporte"),
      ticket(null),
    ]);
    const sum = (key: "total" | "corrected") => r.byCategory.reduce((n, c) => n + c[key], 0);

    expect(sum("total")).toBe(r.total);
    expect(sum("corrected")).toBe(r.corrected);
  });
});

describe("formatPercent", () => {
  it("con número y sin tickets", () => {
    expect(formatPercent(96)).toBe("96 %");
    expect(formatPercent(0)).toBe("0 %");
    expect(formatPercent(null)).toBe("—");
  });
});
