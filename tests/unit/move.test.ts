import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@/lib/auth";

// La acción, con requireOwner, Supabase y refresh simulados.
// Los permisos de verdad (no mover tickets de otro, el autor en el historial)
// ya los prueba tests/db/rls.test.ts con sesiones reales.

let profile: Profile | null = null;
let updateResult: { data: unknown[] | null; error: { code: string; message: string } | null };
let rpcResult: { data: unknown; error: { code: string; message: string } | null };
const update = vi.fn();
const rpc = vi.fn();
const refresh = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireOwner: async () => {
    if (profile?.role !== "owner") throw new Error(`REDIRECT ${profile ? "/admin" : "/login"}`);
    return profile;
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    from: () => ({
      update: (values: unknown) => {
        update(values);
        return { eq: () => ({ select: async () => updateResult }) };
      },
    }),
    rpc: async (name: string, args: unknown) => {
      rpc(name, args);
      return rpcResult;
    },
  }),
}));

vi.mock("next/cache", () => ({ refresh }));

const { moveTicketAction, reorderColumnAction } = await import("@/app/kanban/actions");

const TICKET_ID = "8a4f2c1e-3b6d-4e7f-9a0b-1c2d3e4f5a6b";
const OTHER_ID = "1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d";

beforeEach(() => {
  profile = { id: "irene-id", full_name: "Irene Salas", role: "owner" };
  updateResult = { data: [{ id: TICKET_ID }], error: null };
  rpcResult = { data: 2, error: null };
  update.mockClear();
  rpc.mockClear();
  refresh.mockClear();
});

describe("moveTicketAction", () => {
  it("mueve el ticket y refresca el tablero", async () => {
    const result = await moveTicketAction(TICKET_ID, "en_curso");

    expect(result).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith({ status: "en_curso" });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it.each([
    ["un estado inventado", TICKET_ID, "cerrado"],
    ["la etiqueta en vez del estado", TICKET_ID, "En curso"],
    ["un estado vacío", TICKET_ID, ""],
    ["un id que no es un uuid", "MAIL-001", "en_curso"],
  ])("rechaza %s sin tocar la base de datos", async (_case, id, status) => {
    const result = await moveTicketAction(id, status);

    expect(result).toEqual({ ok: false, error: "Ticket o estado no válidos." });
    expect(update).not.toHaveBeenCalled();
  });

  it("el administrador no mueve tickets: no llega a la base de datos", async () => {
    profile = { id: "admin-id", full_name: "Administración Nomadia", role: "admin" };

    await expect(moveTicketAction(TICKET_ID, "en_curso")).rejects.toThrow("REDIRECT /admin");
    expect(update).not.toHaveBeenCalled();
  });

  it("sin sesión tampoco", async () => {
    profile = null;

    await expect(moveTicketAction(TICKET_ID, "en_curso")).rejects.toThrow("REDIRECT /login");
    expect(update).not.toHaveBeenCalled();
  });

  it("0 filas (no es suyo o ya no lo es): avisa y no refresca", async () => {
    updateResult = { data: [], error: null };

    const result = await moveTicketAction(TICKET_ID, "en_curso");

    expect(result).toEqual({ ok: false, error: "Este ticket ya no está en tu tablero." });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("un error de la base de datos se devuelve sin refrescar", async () => {
    updateResult = { data: null, error: { code: "42501", message: "permission denied" } };

    const result = await moveTicketAction(TICKET_ID, "en_curso");

    expect(result).toEqual({ ok: false, error: "No se pudo guardar: permission denied" });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("reorderColumnAction", () => {
  it("guarda el orden con reorder_tickets y refresca el tablero", async () => {
    const result = await reorderColumnAction("en_curso", [OTHER_ID, TICKET_ID]);

    expect(result).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("reorder_tickets", { p_status: "en_curso", p_ids: [OTHER_ID, TICKET_ID] });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it.each([
    ["un estado inventado", "cerrado", [TICKET_ID]],
    ["un id que no es un uuid", "en_curso", [TICKET_ID, "MAIL-001"]],
    ["una lista enorme", "en_curso", Array.from({ length: 201 }, () => TICKET_ID)],
  ])("rechaza %s sin tocar la base de datos", async (_case, status, ids) => {
    const result = await reorderColumnAction(status, ids);

    expect(result).toEqual({ ok: false, error: "Columna u orden no válidos." });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("el administrador no reordena: no llega a la base de datos", async () => {
    profile = { id: "admin-id", full_name: "Administración Nomadia", role: "admin" };

    await expect(reorderColumnAction("nuevo", [TICKET_ID])).rejects.toThrow("REDIRECT /admin");
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(["40001", "22023"])("si la columna ya no es la que ve (%s), pide reintentar y no refresca", async (code) => {
    rpcResult = { data: null, error: { code, message: "La columna ha cambiado" } };

    const result = await reorderColumnAction("nuevo", [TICKET_ID]);

    expect(result).toEqual({
      ok: false,
      error: "El tablero había cambiado: se ha recargado. Vuelve a intentarlo.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("otro error de la base de datos se devuelve tal cual", async () => {
    rpcResult = { data: null, error: { code: "42501", message: "permission denied" } };

    const result = await reorderColumnAction("nuevo", [TICKET_ID]);

    expect(result).toEqual({ ok: false, error: "No se pudo guardar el orden: permission denied" });
  });
});
