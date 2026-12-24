import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";

// Cliente para el navegador: clave pública y la sesión de las cookies. Solo se usa
// para escuchar avisos (tiempo real); los datos se leen y se escriben en el servidor.
// createBrowserClient devuelve siempre la misma instancia.
export function createSupabaseBrowserClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
