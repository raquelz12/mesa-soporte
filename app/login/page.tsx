import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { homeForRole } from "@/lib/roles";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  // Con sesión y perfil, directo a su página. Sin perfil se queda aquí (sin bucle).
  const profile = await getProfile();
  if (profile) redirect(homeForRole(profile.role));

  return (
    <main className="mx-auto mt-24 max-w-sm px-4">
      <h1 className="mb-6 text-2xl font-semibold">Mesa de soporte Nomadia</h1>
      <LoginForm />
    </main>
  );
}
