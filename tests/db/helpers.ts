import { createClient } from "@supabase/supabase-js";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta ${name} en .env.local`);
  return value;
}

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

// Cliente con la clave secreta: se salta RLS, como la clasificación en servidor.
export function serviceClient() {
  return createClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("SUPABASE_SECRET_KEY"),
    clientOptions,
  );
}

// Cliente con la clave pública y sin sesión: lo que tendría cualquiera.
export function anonClient() {
  return createClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    clientOptions,
  );
}

// Cliente con la clave pública y la sesión de un usuario demo: lo que tendría
// ese usuario en el navegador. Devuelve también su id.
export async function userClient(email: string) {
  const client = anonClient();
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: requireEnv("DEMO_PASSWORD"),
  });
  if (error) throw new Error(`No se pudo iniciar sesión como ${email}: ${error.message}`);
  return { client, userId: data.user.id };
}

// Los tests solo crean tickets con ids "TEST-…", nunca con los MAIL- reales.
export function testTicket(emailId: string) {
  return {
    email_id: emailId,
    source: "email",
    from_name: "Prueba",
    from_email: "prueba@agencia.example",
    subject: "Asunto de prueba",
    body: "Cuerpo de prueba",
    received_at: "2026-02-02T08:58:00+01:00",
  };
}

export async function deleteTestTickets() {
  const { error } = await serviceClient().from("tickets").delete().like("email_id", "TEST-%");
  if (error) throw new Error(`No se pudieron borrar los tickets de prueba: ${error.message}`);
}
