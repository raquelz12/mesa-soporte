import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { categoryLabel, formatDate, STATUS_LABELS } from "@/lib/labels";
import { homeForRole } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatConfidence } from "@/lib/tickets/review";
import { UserBar } from "../../user-bar";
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
    <>
      <UserBar profile={profile} />
      <main className="max-w-3xl px-6 py-8">
        <Link href={homeForRole(profile.role)} className="text-sm text-gray-600 hover:underline">
          ← {profile.role === "admin" ? "Volver a la lista" : "Volver al tablero"}
        </Link>

        {!ticket ? (
          <p role="alert" className="mt-4 text-red-700">
            No se pudo cargar el ticket: {error?.message}
          </p>
        ) : (
          <>
            <h1 className="mt-4 mb-6 text-2xl font-semibold wrap-anywhere">{ticket.subject}</h1>

            <section aria-labelledby="correo" className="mb-8">
              <h2 id="correo" className="mb-3 text-lg font-semibold">
                Correo
              </h2>
              <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                <Field label="Remitente">
                  {ticket.from_name} <span className="text-gray-500">({ticket.from_email})</span>
                </Field>
                <Field label="Recibido">{formatDate(ticket.received_at)}</Field>
                <Field label="Origen">
                  {ticket.source === "email" ? "Correo importado" : "Alta manual"}
                </Field>
              </dl>
              {/* Texto de fuera: React lo escapa, nunca se pinta como HTML.
                  pre-wrap conserva los saltos de línea. */}
              <div className="rounded border border-gray-200 p-4 whitespace-pre-wrap wrap-anywhere">
                {ticket.body}
              </div>
            </section>

            <section aria-labelledby="clasificacion">
              <h2 id="clasificacion" className="mb-3 text-lg font-semibold">
                Clasificación
              </h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                <Field label="Categoría">{categoryLabel(ticket.category_id)}</Field>
                {/* Un «Sin clasificar» no tiene aún estado, responsable ni propuesta. */}
                {ticket.category_id !== null && (
                  <>
                    {ticket.ai_category_id !== null &&
                      ticket.ai_category_id !== ticket.category_id && (
                        <Field label="Propuesta del modelo">
                          {categoryLabel(ticket.ai_category_id)}
                        </Field>
                      )}
                    <Field label="Estado">{STATUS_LABELS[ticket.status]}</Field>
                    <Field label="Responsable">{ticket.assignee?.full_name ?? "—"}</Field>
                    <Field label="Confianza del modelo">
                      {ticket.ai_confidence !== null ? formatConfidence(ticket.ai_confidence) : "—"}
                    </Field>
                    <Field label="Motivo del modelo">{ticket.ai_reason ?? "—"}</Field>
                  </>
                )}
              </dl>
            </section>

            <TicketHistory ticketId={id.data} />
          </>
        )}
      </main>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-gray-600">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </>
  );
}
