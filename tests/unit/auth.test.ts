import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Role } from "@/lib/roles";

// Sesión simulada: quién ha iniciado sesión y con qué rol.
let session: { userId: string; role: Role } | null = null;

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getClaims: async () => ({ data: session ? { claims: { sub: session.userId } } : null }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: session ? { id: session.userId, full_name: "Usuario", role: session.role } : null,
          }),
        }),
      }),
    }),
  }),
}));

// redirect() de Next.js lanza una excepción para cortar la ejecución; aquí también.
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

const { requireAdmin, requireOwner } = await import("@/lib/auth");

beforeEach(() => {
  session = null;
});

describe("requireAdmin", () => {
  it("deja pasar al administrador y devuelve su perfil", async () => {
    session = { userId: "admin-id", role: "admin" };

    await expect(requireAdmin()).resolves.toMatchObject({ id: "admin-id", role: "admin" });
  });

  it("manda a un responsable a su kanban", async () => {
    session = { userId: "owner-id", role: "owner" };

    await expect(requireAdmin()).rejects.toThrow("REDIRECT /kanban");
  });

  it("manda al login a quien no tiene sesión", async () => {
    await expect(requireAdmin()).rejects.toThrow("REDIRECT /login");
  });
});

describe("requireOwner", () => {
  it("deja pasar a un responsable", async () => {
    session = { userId: "owner-id", role: "owner" };

    await expect(requireOwner()).resolves.toMatchObject({ role: "owner" });
  });

  it("manda al administrador a /admin", async () => {
    session = { userId: "admin-id", role: "admin" };

    await expect(requireOwner()).rejects.toThrow("REDIRECT /admin");
  });
});
