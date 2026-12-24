import type { ReactNode } from "react";
import type { Role } from "@/lib/roles";
import { UserBar } from "../user-bar";

// Marco de las páginas con sesión: barra oscura a un lado y el contenido en un
// panel blanco. Se desplaza la ventana, no el panel: el arrastre del kanban cuenta con ello.
export function AppShell({ role, name, children }: { role: Role; name?: string; children: ReactNode }) {
  return (
    <div className="relative lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <UserBar role={role} name={name} />
      <div className="min-h-dvh min-w-0 bg-white max-lg:rounded-t-3xl lg:my-2.5 lg:mr-2.5 lg:min-h-[calc(100dvh-1.25rem)] lg:rounded-3xl">
        {children}
      </div>
    </div>
  );
}

// Mensaje a pantalla completa, sin barra: errores y páginas que no existen.
export function MessagePage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main id="contenido" tabIndex={-1} className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-8">
        <h1 className="mb-2 text-2xl font-bold">{title}</h1>
        {children}
      </div>
    </main>
  );
}
