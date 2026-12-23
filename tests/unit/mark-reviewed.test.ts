import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@/lib/auth";

// La acción, con requireAdmin, Supabase y refresh simulados.
// Que el administrador puede cambiar reviewed con su sesión ya lo prueba tests/db/rls.test.ts.

let profile: Profile | null = null;
let updateResult: { data: unknown[] | null; error: { code: string; message: string } | null };
const update = vi.fn();
const refresh = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireAdmin: async () => {
    if (profile?.role !== "admin") throw new Error(`REDIRECT ${profile ? "/kanban" : "/login"}`);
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

const { markReviewedAction } = await import("@/app/admin/ticket-actions");

const TICKET_ID = "8a4f2c1e-3b6d-4e7f-9a0b-1c2d3e4f5a6b";

beforeEach(() => {
  profile = { id: "admin-id", full_name: "Administración Nomadia", role: "admin" };
  updateResult = { data: [{ id: TICKET_ID }], error: null };
  update.mockClear();
  refresh.mockClear();
});

describe("markReviewedAction", () => {
  it("marca el ticket como revisado y refresca la página", async () => {
    const result = await markReviewedAction(TICKET_ID);

    expect(result).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith({ reviewed: true });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("un responsable no llega a tocar la base de datos", async () => {
    profile = { id: "owner-id", full_name: "Dani Pons", role: "owner" };

    await expect(markReviewedAction(TICKET_ID)).rejects.toThrow("REDIRECT /kanban");
    expect(update).not.toHaveBeenCalled();
  });

  it("rechaza un id que no es un uuid sin tocar la base de datos", async () => {
    const result = await markReviewedAction("MAIL-001");

    expect(result).toEqual({ ok: false, error: "Ticket no válido." });
    expect(update).not.toHaveBeenCalled();
  });

  it("0 filas actualizadas: el ticket no existe", async () => {
    updateResult = { data: [], error: null };

    const result = await markReviewedAction(TICKET_ID);

    expect(result).toEqual({ ok: false, error: "El ticket no existe." });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("un error de la base de datos se devuelve sin refrescar", async () => {
    updateResult = { data: null, error: { code: "42501", message: "permission denied" } };

    const result = await markReviewedAction(TICKET_ID);

    expect(result).toEqual({ ok: false, error: "No se pudo guardar: permission denied" });
    expect(refresh).not.toHaveBeenCalled();
  });
});
