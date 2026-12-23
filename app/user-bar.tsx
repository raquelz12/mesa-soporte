import type { Profile } from "@/lib/auth";
import { signOut } from "./login/actions";

// Cabecera con el nombre de quien ha entrado y el botón para salir.
export function UserBar({ profile }: { profile: Profile }) {
  return (
    <header className="flex items-center justify-between border-b border-gray-200 px-6 py-3">
      <span className="font-semibold">Mesa de soporte Nomadia</span>
      <form action={signOut} className="flex items-center gap-4 text-sm">
        <span>{profile.full_name}</span>
        <button type="submit" className="rounded border border-gray-300 px-3 py-1">
          Salir
        </button>
      </form>
    </header>
  );
}
