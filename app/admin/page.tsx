import { requireAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { UserBar } from "../user-bar";
import { TicketTable } from "./ticket-table";

export default async function AdminPage() {
  const profile = await requireAdmin();

  // Con la sesión del administrador: es RLS quien le deja leerlo todo.
  const supabase = await createSupabaseServerClient();
  const { data: tickets, error } = await supabase
    .from("tickets")
    .select(
      "id, subject, from_name, from_email, received_at, category_id, status, assignee:profiles(full_name)",
    )
    .order("received_at", { ascending: false });

  return (
    <>
      <UserBar profile={profile} />
      <main className="px-6 py-8">
        <h1 className="mb-6 text-2xl font-semibold">Tickets</h1>
        {error ? (
          <p role="alert" className="text-red-700">
            No se pudieron cargar los tickets: {error.message}
          </p>
        ) : (
          <TicketTable tickets={tickets} />
        )}
      </main>
    </>
  );
}
