import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@/lib/auth";

// La acción, con requireAdmin, Supabase y refresh simulados.
// Lo que hace la base de datos al corregir ya lo prueban tests/db/rls.test.ts y assignment.test.ts.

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

const { correctCategoryAction } = await import("@/app/admin/ticket-actions");

const TICKET_ID = "8a4f2c1e-3b6d-4e7f-9a0b-1c2d3e4f5a6b";

beforeEach(() => {
  profile = { id: "admin-id", full_name: "Administración Nomadia", role: "admin" };
  updateResult = { data: [{ assignee: { full_name: "Dani Pons" } }], error: null };
  update.mockClear();
  refresh.mockClear();
});

describe("correctCategoryAction", () => {
  it("corrige, refresca la página y devuelve el nuevo responsable", async () => {
    const result = await correctCategoryAction(TICKET_ID, "soporte");

    expect(result).toEqual({ ok: true, assignee: "Dani Pons" });
    expect(update).toHaveBeenCalledWith({ category_id: "soporte" });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("un responsable no llega a tocar la base de datos", async () => {
    profile = { id: "owner-id", full_name: "Dani Pons", role: "owner" };

    await expect(correctCategoryAction(TICKET_ID, "soporte")).rejects.toThrow("REDIRECT /kanban");
    expect(update).not.toHaveBeenCalled();
  });

  it("sin sesión tampoco", async () => {
    profile = null;

    await expect(correctCategoryAction(TICKET_ID, "soporte")).rejects.toThrow("REDIRECT /login");
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    ["una categoría inventada", TICKET_ID, "ventas"],
    ["una categoría vacía", TICKET_ID, ""],
    ["un id que no es un uuid", "MAIL-001", "soporte"],
  ])("rechaza %s sin tocar la base de datos", async (_case, id, category) => {
    const result = await correctCategoryAction(id, category);

    expect(result).toEqual({ ok: false, error: "Ticket o categoría no válidos." });
    expect(update).not.toHaveBeenCalled();
  });

  it("traduce el rechazo de la guarda (ticket sin clasificar)", async () => {
    updateResult = { data: null, error: { code: "42501", message: "permission denied" } };

    const result = await correctCategoryAction(TICKET_ID, "soporte");

    expect(result).toEqual({ ok: false, error: "Solo se puede corregir un ticket ya clasificado." });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("0 filas actualizadas: el ticket no existe", async () => {
    updateResult = { data: [], error: null };

    const result = await correctCategoryAction(TICKET_ID, "soporte");

    expect(result).toEqual({ ok: false, error: "El ticket no existe." });
    expect(refresh).not.toHaveBeenCalled();
  });
});
