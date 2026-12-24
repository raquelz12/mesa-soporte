import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { filterConditions, hasFilters, parseFilters } from "@/lib/tickets/filters";
import { summarize } from "@/lib/tickets/summary";
import { LiveRefresh } from "../live-refresh";
import { UserBar } from "../user-bar";
import { TicketFilters } from "./filters";
import { ImportButton } from "./import-button";
import { NewTicketForm } from "./new-ticket-form";
import { RetryAllButton } from "./retry-button";
import { TicketSummary } from "./summary";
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
    <>
      <UserBar profile={profile} />
      <LiveRefresh channel="tickets:admin" />
      <main className="px-6 py-8">
        <div className="mb-6 flex items-baseline gap-6">
          <h1 className="text-2xl font-semibold">Tickets</h1>
          <Link href="/admin/aciertos" className="text-sm underline">
            Aciertos del modelo
          </Link>
          <Link href="/admin/responsables" className="text-sm underline">
            Responsables
          </Link>
        </div>
        <ImportButton />
        <NewTicketForm />
        {summary && <TicketSummary summary={summary} />}
        <TicketFilters filters={filters} owners={owners ?? []} />
        <RetryAllButton count={summary?.unclassified ?? 0} />

        {error ? (
          <p role="alert" className="text-red-700">
            No se pudieron cargar los tickets: {error.message}
          </p>
        ) : tickets.length === 0 ? (
          <p className="text-gray-600">
            {hasFilters(filters) ? "Ningún ticket con estos filtros." : "Todavía no hay tickets."}
          </p>
        ) : (
          <>
            <p className="mb-3 text-sm text-gray-600">
              {tickets.length} {tickets.length === 1 ? "ticket" : "tickets"}
            </p>
            <TicketTable tickets={tickets} />
          </>
        )}
      </main>
    </>
  );
}
