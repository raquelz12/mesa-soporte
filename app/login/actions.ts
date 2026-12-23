"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { homeForRole } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SignInState = { error: string; email: string } | undefined;

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

// Firma de useActionState: estado anterior y datos del formulario.
export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const parsed = credentialsSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: "Escribe un correo válido y la contraseña.", email };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  // Sin decir cuál de los dos está mal.
  if (error) return { error: "Correo o contraseña incorrectos.", email };

  // El mismo cliente ya tiene la sesión: lee el rol sin releer las cookies.
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  // redirect() lanza por dentro: va fuera de cualquier try/catch.
  redirect(homeForRole(profile?.role));
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
