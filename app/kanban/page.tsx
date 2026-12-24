import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LiveRefresh } from "../live-refresh";
import { UserBar } from "../user-bar";
import { Board } from "./board";

export default async function KanbanPage() {
  const profile = await requireOwner();

  // Con la sesión del responsable: RLS solo le devuelve sus tickets.
  // El filtro por assignee_id es redundante, pero deja escrita la intención.
  const supabase = await createSupabaseServerClient();
  const [{ data: tickets, error }, { data: categories }] = await Promise.all([
    supabase
      .from("tickets")
      .select("id, subject, from_name, from_email, received_at, status, board_position")
      .eq("assignee_id", profile.id),
    // Su categoría, de la misma tabla que decide la asignación.
    supabase.from("categories").select("name").eq("owner_id", profile.id),
  ]);

  const categoryNames = (categories ?? []).map((c) => c.name).join(", ");

  return (
    <>
      <UserBar profile={profile} />
      <LiveRefresh channel={`tickets:${profile.id}`} />
      <main className="px-6 py-8">
        <h1 className="text-2xl font-semibold">Hola, {profile.full_name}</h1>
        {categoryNames && <p className="mb-6 text-gray-600">Tus tickets de {categoryNames}</p>}

        {error ? (
          <p role="alert" className="text-red-700">
            No se pudieron cargar los tickets: {error.message}
          </p>
        ) : (
          <Board tickets={tickets} />
        )}
      </main>
    </>
  );
}
