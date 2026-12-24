import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { CATEGORY_IDS } from "@/lib/classifier/schema";
import { homeForRole } from "@/lib/roles";
import { CategoryTag } from "../ui/category";
import { LogoMark } from "../ui/logo";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  // Con sesión y perfil, directo a su página. Sin perfil se queda aquí (sin bucle).
  const profile = await getProfile();
  if (profile) redirect(homeForRole(profile.role));

  return (
    <main id="contenido" tabIndex={-1} className="flex min-h-dvh items-center justify-center p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white md:grid-cols-2">
        <div className="p-8 sm:p-12">
          <LogoMark />
          <h1 className="mt-6 mb-1 text-3xl font-bold">Mesa de soporte Nomadia</h1>
          <p className="mb-8 text-muted">Entra para ver tus tickets.</p>
          <LoginForm />
        </div>

        {/* Lo que hace la herramienta, en un dibujo: un correo que acaba en uno de cuatro equipos. */}
        <div aria-hidden="true" className="flex flex-col justify-center gap-3 bg-surface p-12 max-md:hidden">
          <div className="mb-3 rounded-2xl bg-white p-5 shadow-lift">
            <div className="mb-3 h-2.5 w-2/3 rounded-full bg-ink" />
            <div className="mb-2 h-2 w-full rounded-full bg-line" />
            <div className="h-2 w-4/5 rounded-full bg-line" />
          </div>
          {CATEGORY_IDS.map((id, i) => (
            <div key={id} className={["ml-0", "ml-6", "ml-12", "ml-18"][i]}>
              <CategoryTag id={id} />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
