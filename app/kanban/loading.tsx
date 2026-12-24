import { STATUSES } from "@/lib/labels";
import { AppShell } from "../ui/shell";

// Silueta del tablero mientras llegan los tickets.
export default function KanbanLoading() {
  return (
    <AppShell role="owner">
      <main id="contenido" tabIndex={-1} className="page">
        <p role="status" className="mb-6 text-muted">
          Cargando el tablero…
        </p>
        <div
          aria-hidden="true"
          className="grid gap-3 motion-safe:animate-pulse sm:grid-cols-2 xl:grid-cols-4"
        >
          {STATUSES.map((s) => (
            <div key={s} className="flex flex-col gap-2 rounded-2xl bg-surface p-3">
              <div className="mb-1 h-5 w-2/3 rounded-full bg-line" />
              <div className="h-36 rounded-xl bg-white" />
              <div className="h-36 rounded-xl bg-white" />
            </div>
          ))}
        </div>
      </main>
    </AppShell>
  );
}
