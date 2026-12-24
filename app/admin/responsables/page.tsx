import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { UserBar } from "../../user-bar";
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
    <>
      <UserBar profile={profile} />
      <main className="px-6 py-8">
        <Link href="/admin" className="text-sm text-gray-600 hover:underline">
          ← Volver a la lista
        </Link>
        <h1 className="mt-4 mb-2 text-2xl font-semibold">Responsables</h1>
        <p className="mb-6 max-w-2xl text-sm text-gray-600">
          Al cambiar el responsable de una categoría, sus tickets abiertos pasan a la nueva persona
          con el mismo estado. Los resueltos se quedan con quien los tenía.
        </p>

        {error ? (
          <p role="alert" className="text-red-700">
            No se pudieron cargar los responsables: {error.message}
          </p>
        ) : (
          <table className="text-left text-sm">
            <thead className="border-b border-gray-300 text-gray-600">
              <tr>
                <th className="py-2 pr-6 font-medium">Categoría</th>
                <th className="py-2 pr-6 text-right font-medium">Tickets abiertos</th>
                <th className="py-2 font-medium">Responsable</th>
              </tr>
            </thead>
            <tbody>
              {(categories.data ?? []).map((c) => {
                const openTickets = (open.data ?? []).filter((t) => t.category_id === c.id).length;
                return (
                  <tr key={c.id} className="border-b border-gray-100 align-top">
                    <td className="py-2 pr-6">{c.name}</td>
                    <td className="py-2 pr-6 text-right tabular-nums">{openTickets}</td>
                    <td className="py-2">
                      <OwnerSelect
                        key={c.owner_id}
                        categoryId={c.id}
                        categoryName={c.name}
                        current={c.owner_id}
                        owners={owners.data ?? []}
                        openTickets={openTickets}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </main>
    </>
  );
}
