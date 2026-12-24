import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LiveRefresh } from "../live-refresh";
import { CategoryTag } from "../ui/category";
import { ProgressBar } from "../ui/progress-bar";
import { AppShell } from "../ui/shell";
import { Board } from "./board";

export default async function KanbanPage() {
  const profile = await requireOwner();

  // Con la sesión del responsable: RLS solo le devuelve sus tickets.
  // El filtro por assignee_id es redundante, pero deja escrita la intención.
  const supabase = await createSupabaseServerClient();
  const [{ data: tickets, error }, { data: categories }] = await Promise.all([
    supabase
      .from("tickets")
      .select("id, subject, from_name, from_email, received_at, status, category_id, board_position")
      .eq("assignee_id", profile.id),
    // Su categoría, de la misma tabla que decide la asignación.
    supabase.from("categories").select("id").eq("owner_id", profile.id).order("name"),
  ]);

  const total = tickets?.length ?? 0;
  const resolved = tickets?.filter((t) => t.status === "resuelto").length ?? 0;

  return (
    <AppShell role={profile.role} name={profile.full_name}>
      <LiveRefresh channel={`tickets:${profile.id}`} />
      <main id="contenido" tabIndex={-1} className="page">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <h1 className="page-title">Hola, {profile.full_name}</h1>
            {categories && categories.length > 0 && (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-muted">
                Tus tickets de
                {categories.map((c) => (
                  <CategoryTag key={c.id} id={c.id} />
                ))}
              </p>
            )}
          </div>
          {total > 0 && (
            <div className="w-full sm:w-64">
              <p className="mb-2 flex justify-between text-sm font-medium text-muted">
                Resueltos
                <span className="font-bold text-ink tabular-nums">
                  {resolved} de {total}
                </span>
              </p>
              <ProgressBar value={resolved} max={total} />
            </div>
          )}
        </div>

        {error ? (
          <p role="alert" className="alert">
            No se pudieron cargar los tickets: {error.message}
          </p>
        ) : (
          <Board tickets={tickets} />
        )}
      </main>
    </AppShell>
  );
}
