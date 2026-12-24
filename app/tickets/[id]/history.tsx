import { formatDate } from "@/lib/labels";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { describeEvent } from "@/lib/tickets/events";

// Historial del ticket: cuándo, quién y qué cambió. Con la sesión de quien mira:
// RLS solo devuelve los eventos de los tickets que puede ver.
export async function TicketHistory({ ticketId }: { ticketId: string }) {
  const supabase = await createSupabaseServerClient();
  const { data: events, error } = await supabase
    .from("ticket_events")
    .select("id, kind, old_value, new_value, created_at, actor:profiles(full_name)")
    .eq("ticket_id", ticketId)
    // Por id y no por fecha: corregir guarda dos eventos con la misma fecha.
    .order("id");

  return (
    <section aria-labelledby="historial" className="mt-8">
      <h2 id="historial" className="mb-3 text-lg font-semibold">
        Historial
      </h2>
      {error ? (
        <p role="alert" className="text-red-700">
          No se pudo cargar el historial: {error.message}
        </p>
      ) : events.length === 0 ? (
        <p className="text-gray-600">Sin cambios.</p>
      ) : (
        <ol className="flex flex-col gap-3 text-sm">
          {events.map((e) => {
            const { actor, text } = describeEvent(e);
            return (
              <li key={e.id} className="border-l-2 border-gray-200 pl-3">
                <div>{text}</div>
                <div className="text-gray-500">
                  {formatDate(e.created_at)} · {actor}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
