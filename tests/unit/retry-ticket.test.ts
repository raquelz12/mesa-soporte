import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@/lib/auth";
import type { ClassifyResult } from "@/lib/classifier/classify";

// La acción, con requireAdmin, classifyTicket y refresh simulados.
// Lo que hace classifyTicket en la base de datos ya lo prueban tests/db/classify-ticket.test.ts e import.test.ts.

let profile: Profile | null = null;
let classifyResult: ClassifyResult;
const classifyTicket = vi.fn(async () => classifyResult);
const refresh = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireAdmin: async () => {
    if (profile?.role !== "admin") throw new Error(`REDIRECT ${profile ? "/kanban" : "/login"}`);
    return profile;
  },
}));
vi.mock("@/lib/tickets/classify-ticket", () => ({ classifyTicket }));
vi.mock("next/cache", () => ({ refresh }));

const { retryTicketAction } = await import("@/app/admin/ticket-actions");

const TICKET_ID = "8a4f2c1e-3b6d-4e7f-9a0b-1c2d3e4f5a6b";

beforeEach(() => {
  profile = { id: "admin-id", full_name: "Administración Nomadia", role: "admin" };
  classifyResult = {
    ok: true,
    classification: { category: "soporte", confidence: 0.9, reason: "No puede entrar al portal." },
  };
  classifyTicket.mockClear();
  refresh.mockClear();
});

describe("retryTicketAction", () => {
  it("clasifica el ticket y refresca la página", async () => {
    const result = await retryTicketAction(TICKET_ID);

    expect(result).toEqual({ ok: true });
    expect(classifyTicket).toHaveBeenCalledWith(TICKET_ID);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("si vuelve a fallar devuelve el motivo y no refresca", async () => {
    classifyResult = { ok: false, error: "Servicio no disponible (3 intentos)" };

    const result = await retryTicketAction(TICKET_ID);

    expect(result).toEqual({ ok: false, error: "Servicio no disponible (3 intentos)" });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("un responsable no llega a llamar al clasificador", async () => {
    profile = { id: "owner-id", full_name: "Dani Pons", role: "owner" };

    await expect(retryTicketAction(TICKET_ID)).rejects.toThrow("REDIRECT /kanban");
    expect(classifyTicket).not.toHaveBeenCalled();
  });

  it("sin sesión tampoco", async () => {
    profile = null;

    await expect(retryTicketAction(TICKET_ID)).rejects.toThrow("REDIRECT /login");
    expect(classifyTicket).not.toHaveBeenCalled();
  });

  it("rechaza un id que no es un uuid sin llamar al clasificador", async () => {
    const result = await retryTicketAction("MAIL-001");

    expect(result).toEqual({ ok: false, error: "Ticket no válido." });
    expect(classifyTicket).not.toHaveBeenCalled();
  });
});
