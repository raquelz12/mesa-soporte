import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { homeForRole } from "@/lib/roles";

// La raíz manda a cada uno a su página: /admin, /kanban o /login.
export default async function Home() {
  const profile = await getProfile();
  redirect(homeForRole(profile?.role));
}
