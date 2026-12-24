"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { STATUSES } from "@/lib/labels";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const moveSchema = z.object({
  ticketId: z.uuid(),
  status: z.enum(STATUSES),
});

export type MoveResult = { ok: true } | { ok: false; error: string };

// Mover un ticket de estado. Solo un responsable (el administrador no mueve
// tickets) y con su sesión: RLS solo le deja tocar los suyos, la guarda solo
// le deja cambiar el estado y el trigger del historial guarda su nombre.
export async function moveTicketAction(ticketId: string, status: string): Promise<MoveResult> {
  await requireOwner();

  const parsed = moveSchema.safeParse({ ticketId, status });
  if (!parsed.success) return { ok: false, error: "Ticket o estado no válidos." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.ticketId)
    .select("id");

  if (error) return { ok: false, error: `No se pudo guardar: ${error.message}` };
  // RLS no lo encuentra: no es suyo, o el administrador lo ha corregido a otra categoría.
  if (data.length === 0) return { ok: false, error: "Este ticket ya no está en tu tablero." };

  refresh();
  return { ok: true };
}

const reorderSchema = z.object({
  status: z.enum(STATUSES),
  ids: z.array(z.uuid()).max(200),
});

// Errores de reorder_tickets que significan «tu tablero no es el de la base de
// datos» (otra pestaña movió algo, el administrador corrigió un ticket…).
const STALE_BOARD = new Set(["40001", "22023"]);

// Guarda el orden de una columna entera. reorder_tickets() corre con la sesión
// del responsable: RLS y la guarda deciden, y si la lista no es exactamente su
// columna falla sin cambiar nada. No genera eventos en el historial.
export async function reorderColumnAction(status: string, ids: string[]): Promise<MoveResult> {
  await requireOwner();

  const parsed = reorderSchema.safeParse({ status, ids });
  if (!parsed.success) return { ok: false, error: "Columna u orden no válidos." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("reorder_tickets", {
    p_status: parsed.data.status,
    p_ids: parsed.data.ids,
  });

  if (error) {
    if (STALE_BOARD.has(error.code)) {
      return { ok: false, error: "El tablero había cambiado: se ha recargado. Vuelve a intentarlo." };
    }
    return { ok: false, error: `No se pudo guardar el orden: ${error.message}` };
  }

  refresh();
  return { ok: true };
}
