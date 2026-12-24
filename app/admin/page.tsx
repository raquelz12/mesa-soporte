import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { filterConditions, hasFilters, parseFilters } from "@/lib/tickets/filters";
import { summarize } from "@/lib/tickets/summary";
import { LiveRefresh } from "../live-refresh";
import { AppShell } from "../ui/shell";
import { CategoryTiles } from "./category-tiles";
import { TicketFilters } from "./filters";
import { ImportButton } from "./import-button";
import { NewTicketForm } from "./new-ticket-form";
import { RetryAllButton } from "./retry-button";
import { AttentionCard, TicketSummary } from "./summary";
import { TicketTable } from "./ticket-table";

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const profile = await requireAdmin();
  const filters = parseFilters(await searchParams);

  // Con la sesión del administrador: es RLS quien le deja leerlo todo.
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("tickets")
    .select(
      "id, subject, from_name, from_email, received_at, category_id, status, ai_confidence, ai_reason, reviewed, assignee:profiles(full_name)",
    )
    .order("received_at", { ascending: false });

  for (const c of filterConditions(filters)) {
    if (c.op === "eq") query = query.eq(c.column, c.value);
    else if (c.op === "is null") query = query.is(c.column, null);
    else query = query.not(c.column, "is", null);
  }

  const [{ data: tickets, error }, { data: owners }, { data: all }] = await Promise.all([
    query,
    supabase.from("profiles").select("id, full_name").eq("role", "owner").order("full_name"),
    // Para el resumen: todos los tickets, sin filtros, solo lo que hace falta contar.
    supabase.from("tickets").select("status, category_id, assignee_id, ai_confidence, reviewed"),
  ]);
  const summary = all ? summarize(all, owners ?? []) : null;

  return (
    <AppShell role={profile.role} name={profile.full_name}>
      <LiveRefresh channel="tickets:admin" />
      <main id="contenido" tabIndex={-1} className="page flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="page-title">Tickets</h1>
            <p className="mt-1 text-muted">Todo lo que ha llegado al buzón de soporte y quién lo lleva.</p>
          </div>
          <div className="flex flex-wrap items-start gap-3">
            <ImportButton />
            <NewTicketForm />
          </div>
        </div>

        {all && summary && (
          <>
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_17rem]">
              <CategoryTiles tickets={all} selected={filters.category} />
              <AttentionCard summary={summary} />
            </div>
            <TicketSummary summary={summary} />
          </>
        )}

        <section aria-labelledby="lista" className="card">
          <div className="border-b border-line p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <h2 id="lista" className="flex items-center gap-2 text-lg font-bold">
                Lista
                {tickets && <span className="pill bg-surface text-muted tabular-nums">{tickets.length}</span>}
              </h2>
              <RetryAllButton count={summary?.unclassified ?? 0} />
            </div>
            <TicketFilters filters={filters} owners={owners ?? []} />
          </div>

          {error ? (
            <p role="alert" className="alert m-5">
              No se pudieron cargar los tickets: {error.message}
            </p>
          ) : tickets.length === 0 ? (
            <div className="px-5 py-12 text-center">
              {hasFilters(filters) ? (
                <>
                  <p className="mb-4">Ningún ticket con estos filtros.</p>
                  <Link href="/admin" className="btn">
                    Quitar filtros
                  </Link>
                </>
              ) : (
                <p>Todavía no hay tickets. Importa los correos o crea uno nuevo, aquí arriba.</p>
              )}
            </div>
          ) : (
            <TicketTable tickets={tickets} />
          )}
        </section>
      </main>
    </AppShell>
  );
}
