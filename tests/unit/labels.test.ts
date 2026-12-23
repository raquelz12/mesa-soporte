import { describe, expect, it } from "vitest";
import { CATEGORY_IDS } from "@/lib/classifier/schema";
import {
  CATEGORY_LABELS,
  categoryLabel,
  formatDate,
  STATUS_LABELS,
  STATUSES,
} from "@/lib/labels";

describe("etiquetas", () => {
  it.each(STATUSES)("el estado %s tiene etiqueta", (status) => {
    expect(STATUS_LABELS[status]).toBeTruthy();
  });

  it.each(CATEGORY_IDS)("la categoría %s tiene etiqueta", (id) => {
    expect(CATEGORY_LABELS[id]).toBeTruthy();
  });

  it("los estados van en el orden del kanban", () => {
    expect(STATUSES.map((s) => STATUS_LABELS[s])).toEqual([
      "Nuevo",
      "En curso",
      "Esperando al cliente",
      "Resuelto",
    ]);
  });

  it("sin categoría es «Sin clasificar»", () => {
    expect(categoryLabel(null)).toBe("Sin clasificar");
    expect(categoryLabel("incidencias")).toBe("Incidencias en destino");
  });
});

describe("formatDate", () => {
  it("da la hora de Madrid, sea cual sea la zona del servidor", () => {
    // 07:58 en UTC son las 08:58 en Madrid (hora de invierno).
    const text = formatDate("2026-02-02T07:58:00Z");
    expect(text).toContain("08:58");
    expect(text).toContain("2026");
  });

  it("tiene en cuenta el horario de verano", () => {
    // 06:30 en UTC son las 08:30 en Madrid en julio.
    expect(formatDate("2026-07-15T06:30:00Z")).toContain("08:30");
  });
});
