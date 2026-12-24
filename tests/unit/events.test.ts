import { describe, expect, it } from "vitest";
import { describeEvent } from "@/lib/tickets/events";

const dani = { full_name: "Dani Pons" };

describe("describeEvent", () => {
  it("sin autor, «Sistema»", () => {
    const e = describeEvent({ kind: "creado", old_value: null, new_value: "email", actor: null });
    expect(e).toEqual({ actor: "Sistema", text: "Ticket creado (correo importado)" });
  });

  it("un alta manual lo dice", () => {
    const e = describeEvent({ kind: "creado", old_value: null, new_value: "manual", actor: null });
    expect(e.text).toBe("Ticket creado (alta manual)");
  });

  it("la primera clasificación parte de «Sin clasificar»", () => {
    const e = describeEvent({
      kind: "categoria",
      old_value: null,
      new_value: "facturacion",
      actor: null,
    });
    expect(e).toEqual({
      actor: "Sistema",
      text: "Categoría: Sin clasificar → Facturación y pagos",
    });
  });

  it("una corrección lleva el nombre de quien la hizo y las dos categorías", () => {
    const e = describeEvent({
      kind: "categoria",
      old_value: "facturacion",
      new_value: "reservas",
      actor: { full_name: "Administración Nomadia" },
    });
    expect(e).toEqual({
      actor: "Administración Nomadia",
      text: "Categoría: Facturación y pagos → Reservas y modificaciones",
    });
  });

  it("traduce los estados", () => {
    const e = describeEvent({
      kind: "estado",
      old_value: "nuevo",
      new_value: "esperando_cliente",
      actor: dani,
    });
    expect(e).toEqual({ actor: "Dani Pons", text: "Estado: Nuevo → Esperando al cliente" });
  });

  it("un estado que no reconoce se muestra tal cual", () => {
    const e = describeEvent({
      kind: "estado",
      old_value: "archivado",
      new_value: "nuevo",
      actor: dani,
    });
    expect(e.text).toBe("Estado: archivado → Nuevo");
  });
});
