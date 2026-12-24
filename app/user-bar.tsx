import type { Role } from "@/lib/roles";
import { signOut } from "./login/actions";
import { Avatar } from "./ui/avatar";
import { ExitIcon } from "./ui/icons";
import { LogoMark } from "./ui/logo";
import { Nav } from "./ui/nav";

// Barra lateral (arriba en pantallas estrechas): marca, páginas, quién ha entrado y salir.
export function UserBar({ role, name }: { role: Role; name?: string }) {
  return (
    <header className="flex flex-col gap-3 px-4 py-3 text-white lg:sticky lg:top-0 lg:h-dvh lg:gap-8 lg:px-3 lg:py-6">
      <div className="flex items-center gap-3 lg:px-2">
        <LogoMark />
        <span className="leading-tight font-bold">
          Nomadia
          <span className="block text-xs font-medium text-white/65">Mesa de soporte</span>
        </span>
      </div>

      <Nav role={role} />

      <form
        action={signOut}
        className="flex items-center gap-3 max-lg:absolute max-lg:top-3 max-lg:right-4 lg:mt-auto lg:rounded-2xl lg:bg-white/8 lg:p-3"
      >
        {name && (
          <span className="flex min-w-0 items-center gap-3 max-sm:sr-only">
            <Avatar name={name} className="bg-white/15 text-white max-lg:hidden" />
            <span className="min-w-0 text-sm leading-tight font-semibold">
              <span className="block truncate">{name}</span>
              <span className="block text-xs font-medium text-white/65 max-lg:hidden">
                {role === "admin" ? "Administración" : "Responsable"}
              </span>
            </span>
          </span>
        )}
        <button
          type="submit"
          aria-label="Salir"
          title="Salir"
          className="ml-auto rounded-lg p-2 text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-white"
        >
          <ExitIcon />
        </button>
      </form>
    </header>
  );
}
