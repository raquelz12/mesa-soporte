import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { homeForRole, type Role } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Capa de acceso: la comprobación de verdad, en cada página y Server Action.
// El proxy solo evita pintar páginas a quien no tiene sesión.

export type Profile = { id: string; full_name: string; role: Role };

// Usuario con sesión válida y su perfil, o null. getClaims() verifica la firma
// del token (getSession() no, y no sirve para autorizar en el servidor).
// cache() evita repetir la consulta en un mismo renderizado.
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", userId)
    .maybeSingle();
  return profile;
});

// Solo el administrador. Sin sesión, al login; un responsable, a su kanban.
export async function requireAdmin(): Promise<Profile> {
  const profile = await getProfile();
  if (profile?.role !== "admin") redirect(homeForRole(profile?.role));
  return profile;
}

// Solo un responsable. Sin sesión, al login; el administrador, a /admin.
export async function requireOwner(): Promise<Profile> {
  const profile = await getProfile();
  if (profile?.role !== "owner") redirect(homeForRole(profile?.role));
  return profile;
}

// Cualquiera de los dos roles (el detalle del ticket). Sin sesión o sin perfil,
// al login. Qué tickets puede ver cada uno lo decide RLS.
export async function requireProfile(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect(homeForRole(null));
  return profile;
}
