import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { categoryLabel } from "@/lib/labels";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  formatPercent,
  isCorrected,
  measureAccuracy,
  type Accuracy,
} from "@/lib/tickets/accuracy";
import { UserBar } from "../../user-bar";

const cell = "py-1 px-3 text-right tabular-nums";

// Aciertos del modelo: qué propuestas ha corregido el administrador.
export default async function AccuracyPage() {
  const profile = await requireAdmin();

  // Con la sesión del administrador: es RLS quien le deja leerlo todo.
  const supabase = await createSupabaseServerClient();
  const { data: tickets, error } = await supabase
    .from("tickets")
    .select("id, subject, category_id, ai_category_id")
    .order("received_at", { ascending: false });

  const report = measureAccuracy(tickets ?? []);
  const corrected = (tickets ?? []).filter(isCorrected);

  return (
    <>
      <UserBar profile={profile} />
      <main className="px-6 py-8">
        <Link href="/admin" className="text-sm text-gray-600 hover:underline">
          ← Volver a la lista
        </Link>
        <h1 className="mt-4 mb-2 text-2xl font-semibold">Aciertos del modelo</h1>

        {error ? (
          <p role="alert" className="text-red-700">
            No se pudieron cargar los tickets: {error.message}
          </p>
        ) : (
          <>
            <p className="mb-6 max-w-2xl text-sm text-gray-600">
              Compara la categoría que propuso el modelo con la actual. «Sin corregir» no significa
              que alguien la haya comprobado, solo que nadie la ha cambiado. Los «Sin clasificar» no
              cuentan.
            </p>

            <section className="mb-8 overflow-x-auto">
              <table className="text-sm">
                <thead className="border-b border-gray-300 text-gray-600">
                  <tr>
                    <th className="py-1 pr-3 text-left font-medium">Categoría propuesta</th>
                    <th className="px-3 py-1 text-right font-medium">Clasificados</th>
                    <th className="px-3 py-1 text-right font-medium">Corregidos</th>
                    <th className="px-3 py-1 text-right font-medium">Sin corregir</th>
                  </tr>
                </thead>
                <tbody>
                  {report.byCategory.map((c) => (
                    <tr key={c.categoryId} className="border-b border-gray-100">
                      <td className="py-1 pr-3">{categoryLabel(c.categoryId)}</td>
                      <AccuracyCells accuracy={c} />
                    </tr>
                  ))}
                </tbody>
                <tfoot className="font-semibold">
                  <tr>
                    <td className="py-1 pr-3">Total</td>
                    <AccuracyCells accuracy={report} />
                  </tr>
                </tfoot>
              </table>
            </section>

            <section>
              <h2 className="mb-2 text-lg font-semibold">Corregidos</h2>
              {corrected.length === 0 ? (
                <p className="text-sm text-gray-600">Ningún ticket corregido.</p>
              ) : (
                <ul className="flex flex-col gap-3 text-sm">
                  {corrected.map((t) => (
                    <li key={t.id}>
                      <Link href={`/tickets/${t.id}`} className="font-medium hover:underline">
                        {t.subject}
                      </Link>
                      <div className="text-gray-600">
                        {categoryLabel(t.ai_category_id)} → {categoryLabel(t.category_id)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}

function AccuracyCells({ accuracy }: { accuracy: Accuracy }) {
  return (
    <>
      <td className={cell}>{accuracy.total}</td>
      <td className={cell}>{accuracy.corrected}</td>
      <td className={cell}>{formatPercent(accuracy.percent)}</td>
    </>
  );
}
