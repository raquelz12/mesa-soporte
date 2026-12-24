import { STATUS_LABELS, type TicketStatus } from "@/lib/labels";

// Icono de estado: se va completando de Nuevo a Resuelto. La forma basta para
// distinguirlos; el color queda para las categorías.
export function StatusIcon({ status }: { status: TicketStatus }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 shrink-0">
      <circle
        cx="8"
        cy="8"
        r="6.5"
        fill={status === "resuelto" ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.75"
      />
      {status === "en_curso" && <path d="M8 1.5a6.5 6.5 0 0 1 0 13Z" fill="currentColor" />}
      {status === "esperando_cliente" && (
        <path d="M6.25 5.25v5.5M9.75 5.25v5.5" stroke="currentColor" strokeWidth="1.75" />
      )}
      {status === "resuelto" && (
        <path d="m5 8.2 2.1 2.1L11 6.2" fill="none" stroke="white" strokeWidth="1.75" />
      )}
    </svg>
  );
}

export function StatusLabel({ status }: { status: TicketStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 align-middle whitespace-nowrap">
      <StatusIcon status={status} />
      {STATUS_LABELS[status]}
    </span>
  );
}
