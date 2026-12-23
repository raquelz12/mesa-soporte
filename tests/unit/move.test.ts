import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@/lib/auth";

// La acción, con requireOwner, Supabase y refresh simulados.
// Los permisos de verdad (no mover tickets de otro, el autor en el historial)
// ya los prueba tests/db/rls.test.ts con sesiones reales.

let profile: Profile | null = null;
let updateResult: { data: unknown[] | null; error: { code: string; message: string } | null };
const update = vi.fn();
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
  }),
}));

vi.mock("next/cache", () => ({ refresh }));

const { moveTicketAction } = await import("@/app/kanban/actions");

const TICKET_ID = "8a4f2c1e-3b6d-4e7f-9a0b-1c2d3e4f5a6b";

beforeEach(() => {
  profile = { id: "irene-id", full_name: "Irene Salas", role: "owner" };
  updateResult = { data: [{ id: TICKET_ID }], error: null };
  update.mockClear();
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
