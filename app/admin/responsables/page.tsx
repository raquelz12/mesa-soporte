import { requireAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CategoryTag } from "../../ui/category";
import { AppShell } from "../../ui/shell";
import { OwnerSelect } from "./owner-select";

// Quién lleva cada categoría. La relación vive en categories.owner_id.
export default async function OwnersPage() {
  const profile = await requireAdmin();

  const supabase = await createSupabaseServerClient();
  const [categories, owners, open] = await Promise.all([
    supabase.from("categories").select("id, name, owner_id").order("name"),
    supabase.from("profiles").select("id, full_name").eq("role", "owner").order("full_name"),
    // Los que cambiarían de manos: clasificados y sin resolver.
    supabase
      .from("tickets")
      .select("category_id")
      .not("category_id", "is", null)
      .neq("status", "resuelto"),
  ]);
  const error = categories.error ?? owners.error ?? open.error;

  return (
    <AppShell role={profile.role} name={profile.full_name}>
      <main id="contenido" tabIndex={-1} className="page">
        <h1 className="page-title mb-2">Responsables</h1>
        <p className="mb-6 max-w-2xl text-muted">
          Al cambiar el responsable de una categoría, sus tickets abiertos pasan a la nueva persona
          con el mismo estado. Los resueltos se quedan con quien los tenía.
        </p>

        {error ? (
          <p role="alert" className="alert">
            No se pudieron cargar los responsables: {error.message}
          </p>
        ) : (
          <ul className="grid max-w-5xl gap-3 md:grid-cols-2">
            {(categories.data ?? []).map((c) => {
              const openTickets = (open.data ?? []).filter((t) => t.category_id === c.id).length;
              return (
                <li key={c.id} className="card flex flex-col items-start gap-5 p-5">
                  <div className="flex w-full items-start justify-between gap-4">
                    <CategoryTag id={c.id} />
                    <span className="text-right text-xs font-medium text-muted">
                      <span className="block text-3xl leading-none font-bold tracking-tight text-ink">
                        {openTickets}
                      </span>
                      {openTickets === 1 ? "ticket abierto" : "tickets abiertos"}
                    </span>
                  </div>
                  <OwnerSelect
                    key={c.owner_id}
                    categoryId={c.id}
                    categoryName={c.name}
                    current={c.owner_id}
                    owners={owners.data ?? []}
                    openTickets={openTickets}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </AppShell>
  );
}
