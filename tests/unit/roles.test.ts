import { describe, expect, it } from "vitest";
import { homeForRole } from "@/lib/roles";

describe("homeForRole", () => {
  it("el administrador va a /admin", () => {
    expect(homeForRole("admin")).toBe("/admin");
  });

  it("un responsable va a /kanban", () => {
    expect(homeForRole("owner")).toBe("/kanban");
  });

  it.each([null, undefined])("sin rol (%s) va a /login", (role) => {
    expect(homeForRole(role)).toBe("/login");
  });
});
