import { describe, expect, it } from "vitest";
import { anonClient, serviceClient } from "./helpers";

const DEMO_USERS = [
  { email: "admin@nomadia.example", full_name: "Administración Nomadia", role: "admin" },
  { email: "lucia@nomadia.example", full_name: "Lucía Ferrer", role: "owner" },
  { email: "marc@nomadia.example", full_name: "Marc Oliver", role: "owner" },
  { email: "irene@nomadia.example", full_name: "Irene Salas", role: "owner" },
  { email: "dani@nomadia.example", full_name: "Dani Pons", role: "owner" },
];

describe("usuarios demo", () => {
  it("existen los cinco perfiles con su nombre y su rol", async () => {
    const { data, error } = await serviceClient()
      .from("profiles")
      .select("full_name, role")
      .order("full_name");

    expect(error).toBeNull();
    const expected = DEMO_USERS.map(({ full_name, role }) => ({ full_name, role }));
    expect(data).toEqual(expected.sort((a, b) => a.full_name.localeCompare(b.full_name)));
  });

  it("cada categoría tiene el responsable que le toca", async () => {
    const { data, error } = await serviceClient()
      .from("categories")
      .select("id, owner:profiles(full_name)")
      .order("id");

    expect(error).toBeNull();
    expect(data).toEqual([
      { id: "facturacion", owner: { full_name: "Marc Oliver" } },
      { id: "incidencias", owner: { full_name: "Irene Salas" } },
      { id: "reservas", owner: { full_name: "Lucía Ferrer" } },
      { id: "soporte", owner: { full_name: "Dani Pons" } },
    ]);
  });

  it.each(DEMO_USERS)("$email inicia sesión y su sesión corresponde a su perfil", async (user) => {
    const password = process.env.DEMO_PASSWORD;
    if (!password) throw new Error("Falta DEMO_PASSWORD en .env.local");

    const { data, error } = await anonClient().auth.signInWithPassword({
      email: user.email,
      password,
    });
    expect(error).toBeNull();

    const profile = await serviceClient()
      .from("profiles")
      .select("full_name")
      .eq("id", data.user!.id)
      .single();
    expect(profile.data).toEqual({ full_name: user.full_name });
  });
});
