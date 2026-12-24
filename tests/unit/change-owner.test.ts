import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@/lib/auth";

// La acción, con requireAdmin, Supabase y refresh simulados.
// Permisos y reasignación de tickets: tests/db/category-owner.test.ts.

let profile: Profile | null = null;
let updateResult: { data: unknown[] | null; error: { code: string; message: string } | null };
const update = vi.fn();
const eq = vi.fn();
const refresh = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireAdmin: async () => {
    if (profile?.role !== "admin") throw new Error(`REDIRECT ${profile ? "/kanban" : "/login"}`);
    return profile;
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    from: (table: string) => ({
      update: (values: unknown) => {
        update(table, values);
        return {
          eq: (column: string, value: string) => {
            eq(column, value);
            return { select: async () => updateResult };
          },
        };
      },
    }),
  }),
}));

vi.mock("next/cache", () => ({ refresh }));

const { changeOwnerAction } = await import("@/app/admin/responsables/actions");

const OWNER_ID = "8a4f2c1e-3b6d-4e7f-9a0b-1c2d3e4f5a6b";

beforeEach(() => {
  profile = { id: "admin-id", full_name: "Administración Nomadia", role: "admin" };
  updateResult = { data: [{ id: "soporte" }], error: null };
  update.mockClear();
  eq.mockClear();
  refresh.mockClear();
});

describe("changeOwnerAction", () => {
  it("cambia solo el responsable de esa categoría y refresca", async () => {
    expect(await changeOwnerAction("soporte", OWNER_ID)).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith("categories", { owner_id: OWNER_ID });
    expect(eq).toHaveBeenCalledWith("id", "soporte");
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("un responsable o alguien sin sesión no llegan a la base de datos", async () => {
    profile = { id: "owner-id", full_name: "Dani Pons", role: "owner" };
    await expect(changeOwnerAction("soporte", OWNER_ID)).rejects.toThrow("REDIRECT /kanban");
    profile = null;
    await expect(changeOwnerAction("soporte", OWNER_ID)).rejects.toThrow("REDIRECT /login");
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    ["una categoría inventada", "ventas", OWNER_ID],
    ["un responsable vacío", "soporte", ""],
  ])("rechaza %s sin tocar la base de datos", async (_case, category, ownerId) => {
    expect(await changeOwnerAction(category, ownerId)).toEqual({
      ok: false,
      error: "Categoría o responsable no válidos.",
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("traduce el rechazo de quien no es responsable", async () => {
    updateResult = { data: null, error: { code: "23514", message: "check" } };

    expect(await changeOwnerAction("soporte", OWNER_ID)).toEqual({
      ok: false,
      error: "Esa persona no puede llevar una categoría.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("0 filas: no se guardó nada", async () => {
    updateResult = { data: [], error: null };

    expect(await changeOwnerAction("soporte", OWNER_ID)).toEqual({
      ok: false,
      error: "La categoría no existe.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});
