import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { formatDate } from "@/lib/labels";
import { homeForRole } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatConfidence, LOW_CONFIDENCE } from "@/lib/tickets/review";
import { Avatar } from "../../ui/avatar";
import { CategoryTag } from "../../ui/category";
import { ProgressBar } from "../../ui/progress-bar";
import { AppShell } from "../../ui/shell";
import { StatusLabel } from "../../ui/status-icon";
import { TicketHistory } from "./history";

// Detalle del ticket, solo lectura: el correo completo, la clasificación y el historial.
export default async function TicketPage({ params }: PageProps<"/tickets/[id]">) {
  const profile = await requireProfile();

  // Un id que no es un UUID daría un error de Postgres: es un 404 más.
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  // Con la sesión de quien mira: RLS deja al administrador leerlo todo y a cada
  // responsable, solo lo suyo.
  const supabase = await createSupabaseServerClient();
  const { data: ticket, error } = await supabase
    .from("tickets")
    .select(
      "subject, from_name, from_email, received_at, source, body, category_id, status, ai_category_id, ai_confidence, ai_reason, assignee:profiles(full_name)",
    )
    .eq("id", id.data)
    .maybeSingle();

  // No existe o es de otro responsable: el mismo 404 para los dos casos.
  if (!error && !ticket) notFound();

  return (
    <AppShell role={profile.role} name={profile.full_name}>
      <main id="contenido" tabIndex={-1} className="page max-w-7xl">
        <Link href={homeForRole(profile.role)} className="back-link">
          ← {profile.role === "admin" ? "Volver a la lista" : "Volver al tablero"}
        </Link>

        {!ticket ? (
          <p role="alert" className="alert mt-4">
            No se pudo cargar el ticket: {error?.message}
          </p>
        ) : (
          <>
            <div className="mt-5 mb-6 flex flex-col items-start gap-3">
              <CategoryTag id={ticket.category_id} />
              <h1 className="page-title wrap-anywhere">{ticket.subject}</h1>
            </div>

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
              <section aria-labelledby="correo" className="card">
                <h2 id="correo" className="sr-only">
                  Correo
                </h2>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line p-5 text-sm sm:px-7">
                  <Avatar name={ticket.from_name} className="bg-surface text-muted" />
                  <div className="min-w-0 grow">
                    <div className="font-semibold">{ticket.from_name}</div>
                    <div className="wrap-anywhere text-muted">{ticket.from_email}</div>
                  </div>
                  <div className="text-muted sm:text-right">
                    <div>{formatDate(ticket.received_at)}</div>
                    <div>{ticket.source === "email" ? "Correo importado" : "Alta manual"}</div>
                  </div>
                </div>
                {/* Texto de fuera: React lo escapa, nunca se pinta como HTML.
                    pre-wrap conserva los saltos de línea. */}
                <div className="max-w-[75ch] p-5 leading-relaxed whitespace-pre-wrap wrap-anywhere sm:p-7">
                  {ticket.body}
                </div>
              </section>

              <div className="flex flex-col gap-5">
                <section aria-labelledby="clasificacion" className="card p-5">
                  <h2 id="clasificacion" className="mb-4 text-lg font-bold">
                    Clasificación
                  </h2>
                  {/* Un «Sin clasificar» no tiene aún estado, responsable ni propuesta. */}
                  {ticket.category_id === null ? (
                    <p className="text-sm text-muted">
                      El modelo no ha podido clasificarlo. El administrador puede reintentarlo desde la lista.
                    </p>
                  ) : (
                    <>
                      {ticket.ai_confidence !== null && (
                        <div className="mb-4">
                          <p className="mb-2 flex items-baseline justify-between text-sm text-muted">
                            Confianza del modelo
                            <span className="text-2xl font-bold tracking-tight text-ink">
                              {formatConfidence(ticket.ai_confidence)}
                            </span>
                          </p>
                          <ProgressBar
                            value={ticket.ai_confidence}
                            max={1}
                            fill={ticket.ai_confidence < LOW_CONFIDENCE ? "bg-attention" : "bg-primary"}
                          />
                          {/* Con texto, además del color de la barra. */}
                          {ticket.ai_confidence < LOW_CONFIDENCE && (
                            <span className="pill mt-3 bg-attention-soft text-attention-ink ring-1 ring-attention">
                              Confianza baja
                            </span>
                          )}
                        </div>
                      )}
                      <dl className="flex flex-col gap-4 text-sm">
                        <Field label="Motivo del modelo">{ticket.ai_reason ?? "—"}</Field>
                        {ticket.ai_category_id !== null && ticket.ai_category_id !== ticket.category_id && (
                          <Field label="Propuesta del modelo">
                            <CategoryTag id={ticket.ai_category_id} />
                          </Field>
                        )}
                        <Field label="Estado">
                          <StatusLabel status={ticket.status} />
                        </Field>
                        <Field label="Responsable">{ticket.assignee?.full_name ?? "—"}</Field>
                      </dl>
                    </>
                  )}
                </section>

                <TicketHistory ticketId={id.data} />
              </div>
            </div>
          </>
        )}
      </main>
    </AppShell>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="mb-1 text-muted">{label}</dt>
      <dd className="font-medium wrap-anywhere">{children}</dd>
    </div>
  );
}
