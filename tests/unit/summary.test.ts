import { describe, expect, it } from "vitest";
import { summarize, type SummaryTicket } from "@/lib/tickets/summary";

const IRENE = { id: "irene", full_name: "Irene Salas" };
const LUCIA = { id: "lucia", full_name: "Lucía Ferrer" };
const MARC = { id: "marc", full_name: "Marc Oliver" };
const OWNERS = [IRENE, LUCIA, MARC];

function ticket(
  status: SummaryTicket["status"],
  assignee: string | null,
  category: string | null = "x",
  review: { ai_confidence: number | null; reviewed: boolean } = { ai_confidence: 0.95, reviewed: false },
): SummaryTicket {
  return { status, assignee_id: assignee, category_id: category, ...review };
}

const TICKETS: SummaryTicket[] = [
  ticket("nuevo", "irene"),
  ticket("en_curso", "irene"),
  ticket("resuelto", "irene"),
  ticket("en_curso", "marc"),
  ticket("nuevo", null, null), // sin clasificar
  ticket("nuevo", null, null), // sin clasificar
];

describe("summarize", () => {
  it("los «Sin clasificar» no cuentan en ningún estado", () => {
    const s = summarize(TICKETS, OWNERS);

    expect(s.unclassified).toBe(2);
    expect(s.byStatus).toEqual({ nuevo: 1, en_curso: 2, esperando_cliente: 0, resuelto: 1 });
  });

  it("cuenta por responsable y estado, con los que no tienen tickets a 0 y en orden", () => {
    const s = summarize(TICKETS, OWNERS);

    expect(s.rows.map((r) => [r.owner.full_name, r.total])).toEqual([
      ["Irene Salas", 3],
      ["Lucía Ferrer", 0],
      ["Marc Oliver", 1],
    ]);
    expect(s.rows[0]?.byStatus).toEqual({ nuevo: 1, en_curso: 1, esperando_cliente: 0, resuelto: 1 });
    expect(s.rows[1]?.byStatus).toEqual({ nuevo: 0, en_curso: 0, esperando_cliente: 0, resuelto: 0 });
  });

  it("las sumas cuadran", () => {
    const s = summarize(TICKETS, OWNERS);

    const rowsTotal = s.rows.reduce((n, r) => n + r.total, 0) + s.unassigned.total;
    const statusTotal = Object.values(s.byStatus).reduce((n, v) => n + v, 0);
    expect(rowsTotal).toBe(s.classified);
    expect(statusTotal).toBe(s.classified);
    expect(s.classified + s.unclassified).toBe(s.total);
    expect(s.total).toBe(6);
  });

  it("un clasificado sin responsable va a «Sin responsable»", () => {
    const s = summarize([ticket("en_curso", null), ticket("nuevo", "desconocido")], OWNERS);

    expect(s.unassigned.total).toBe(2);
    expect(s.unassigned.byStatus.en_curso).toBe(1);
    expect(s.rows.every((r) => r.total === 0)).toBe(true);
  });

  it("sin tickets, todo a 0", () => {
    const s = summarize([], OWNERS);

    expect(s.total).toBe(0);
    expect(s.unclassified).toBe(0);
    expect(s.toReview).toBe(0);
    expect(s.rows).toHaveLength(3);
  });

  it("«Por revisar» cuenta solo los de confianza baja sin revisar", () => {
    const s = summarize(
      [
        ticket("nuevo", "irene", "x", { ai_confidence: 0.55, reviewed: false }), // por revisar
        ticket("en_curso", "marc", "x", { ai_confidence: 0.4, reviewed: false }), // por revisar
        ticket("nuevo", "irene", "x", { ai_confidence: 0.55, reviewed: true }), // ya revisado
        ticket("nuevo", "marc", "x", { ai_confidence: 0.95, reviewed: false }), // confianza alta
        ticket("nuevo", null, null, { ai_confidence: null, reviewed: false }), // sin clasificar
      ],
      OWNERS,
    );

    expect(s.toReview).toBe(2);
    // Siguen contando en su responsable y su estado como cualquier otro.
    expect(s.classified).toBe(4);
  });
});
