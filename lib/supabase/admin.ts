import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name}`);
  return value;
}

// Cliente con la clave secreta: se salta RLS y escribe como «Sistema»
// (auth.uid() nulo). Solo para clasificar e importar, y siempre después de
// comprobar que quien llama es administrador. "server-only" hace que el build
// falle si este fichero acaba en el navegador.
export function createAdminClient() {
  return createClient<Database>(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("SUPABASE_SECRET_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
