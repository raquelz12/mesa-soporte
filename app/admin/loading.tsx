import { AppShell } from "../ui/shell";

// Silueta de las páginas del administrador mientras llegan los datos.
export default function AdminLoading() {
  return (
    <AppShell role="admin">
      <main id="contenido" tabIndex={-1} className="page">
        <p role="status" className="mb-6 text-muted">
          Cargando…
        </p>
        <div aria-hidden="true" className="flex flex-col gap-3 motion-safe:animate-pulse">
          <div className="h-36 rounded-2xl bg-surface" />
          <div className="mb-4 h-64 rounded-2xl bg-surface" />
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-16 rounded-2xl bg-surface" />
          ))}
        </div>
      </main>
    </AppShell>
  );
}
