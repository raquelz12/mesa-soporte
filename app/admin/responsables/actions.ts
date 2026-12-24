"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { CATEGORY_IDS } from "@/lib/classifier/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Código de error de check_category_owner (check_violation).
const INVALID_OWNER = "23514";

const ownerSchema = z.object({
  category: z.enum(CATEGORY_IDS),
  ownerId: z.uuid(),
});

export type ChangeOwnerResult = { ok: true } | { ok: false; error: string };

// Cambia el responsable de una categoría con la sesión del administrador: RLS
// decide si puede. Un trigger pasa los tickets abiertos al nuevo responsable en
// la misma transacción; los resueltos se quedan donde están.
export async function changeOwnerAction(
  category: string,
  ownerId: string,
): Promise<ChangeOwnerResult> {
  await requireAdmin();

  const parsed = ownerSchema.safeParse({ category, ownerId });
  if (!parsed.success) return { ok: false, error: "Categoría o responsable no válidos." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("categories")
    .update({ owner_id: parsed.data.ownerId })
    .eq("id", parsed.data.category)
    .select("id");

  if (error) {
    if (error.code === INVALID_OWNER) {
      return { ok: false, error: "Esa persona no puede llevar una categoría." };
    }
    return { ok: false, error: `No se pudo guardar: ${error.message}` };
  }
  if (data.length === 0) return { ok: false, error: "La categoría no existe." };

  refresh();
  return { ok: true };
}
