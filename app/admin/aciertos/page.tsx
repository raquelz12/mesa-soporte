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
import { categoryFill, CategoryTag, categoryTint } from "../../ui/category";
import { ProgressBar } from "../../ui/progress-bar";
import { AppShell } from "../../ui/shell";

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
    <AppShell role={profile.role} name={profile.full_name}>
      <main id="contenido" tabIndex={-1} className="page">
        <h1 className="page-title mb-2">Aciertos del modelo</h1>

        {error ? (
          <p role="alert" className="alert">
            No se pudieron cargar los tickets: {error.message}
          </p>
        ) : (
          <>
            <p className="mb-6 max-w-2xl text-muted">
              Compara la categoría que propuso el modelo con la actual. «Sin corregir» no significa
              que alguien la haya comprobado, solo que nadie la ha cambiado. Los «Sin clasificar» no
              cuentan.
            </p>

            <ul className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <AccuracyTile label="Total" accuracy={report} className="bg-ink text-white" track="bg-white/20" fill="bg-white" />
              {report.byCategory.map((c) => (
                <AccuracyTile
                  key={c.categoryId}
                  label={categoryLabel(c.categoryId)}
                  accuracy={c}
                  className={categoryTint(c.categoryId)}
                  numberClass="text-ink"
                  track="bg-white/80"
                  fill={categoryFill(c.categoryId)}
                />
              ))}
            </ul>

            <section>
              <h2 className="mb-3 text-lg font-bold">Corregidos</h2>
              {corrected.length === 0 ? (
                <p className="text-sm text-muted">Ningún ticket corregido.</p>
              ) : (
                <ul className="flex flex-col gap-3 text-sm">
                  {corrected.map((t) => (
                    <li key={t.id} className="card p-4">
                      <Link href={`/tickets/${t.id}`} className="rounded text-base font-semibold underline-offset-4 hover:underline">
                        {t.subject}
                      </Link>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-muted">
                        Propuesta <CategoryTag id={t.ai_category_id} />
                        Actual <CategoryTag id={t.category_id} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </AppShell>
  );
}

// Porcentaje sin corregir de una categoría propuesta, con las cifras de las que sale.
function AccuracyTile({
  label,
  accuracy,
  className,
  numberClass = "",
  track,
  fill,
}: {
  label: string;
  accuracy: Accuracy;
  className: string;
  numberClass?: string;
  track: string;
  fill: string;
}) {
  return (
    <li className={`flex min-h-44 flex-col rounded-2xl p-5 ${className}`}>
      <span className="text-sm leading-snug font-semibold">{label}</span>
      <span className={`mt-auto pt-4 text-4xl font-bold tracking-tight ${numberClass}`}>
        {formatPercent(accuracy.percent)}
      </span>
      <span className="mb-2 text-xs font-medium">sin corregir</span>
      <ProgressBar value={accuracy.total - accuracy.corrected} max={accuracy.total} track={track} fill={fill} />
      <span className="mt-2 text-xs font-medium">
        Clasificados: {accuracy.total}. Corregidos: {accuracy.corrected}.
      </span>
    </li>
  );
}
