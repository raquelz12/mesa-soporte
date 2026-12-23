// Sin dependencias de Next.js, para poder probarlo con un test unitario.

export type Role = "admin" | "owner";

// Página de inicio de cada rol. Sin rol (sin sesión o sin perfil), el login.
export function homeForRole(role: Role | null | undefined): "/admin" | "/kanban" | "/login" {
  if (role === "admin") return "/admin";
  if (role === "owner") return "/kanban";
  return "/login";
}
