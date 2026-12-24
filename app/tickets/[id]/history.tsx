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
    <section aria-labelledby="historial" className="card p-5">
      <h2 id="historial" className="mb-4 text-lg font-bold">
        Historial
      </h2>
      {error ? (
        <p role="alert" className="alert">
          No se pudo cargar el historial: {error.message}
        </p>
      ) : events.length === 0 ? (
        <p className="text-sm text-muted">Sin cambios.</p>
      ) : (
        <ol className="text-sm">
          {events.map((e) => {
            const { actor, text } = describeEvent(e);
            return (
              <li key={e.id} className="relative border-l-2 border-line pb-5 pl-5 last:border-transparent last:pb-0 before:absolute before:top-1 before:-left-[7px] before:size-3 before:rounded-full before:border-2 before:border-primary before:bg-white">
                <div className="font-medium">{text}</div>
                <div className="mt-0.5 text-xs text-muted">
                  {actor}, {formatDate(e.created_at)}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
