import { requireAdmin } from "@/lib/auth";
import { UserBar } from "../user-bar";

export default async function AdminPage() {
  const profile = await requireAdmin();

  return (
    <>
      <UserBar profile={profile} />
      <main className="px-6 py-8">
        <h1 className="text-2xl font-semibold">Hola, {profile.full_name}</h1>
      </main>
    </>
  );
}
