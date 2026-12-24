import Link from "next/link";

// El mismo aviso si el ticket no existe o si es de otro responsable: así no se
// revela que existe. "/" lleva a cada uno a su página de inicio.
export default function TicketNotFound() {
  return (
    <main className="px-6 py-8">
      <h1 className="mb-2 text-2xl font-semibold">Ticket no encontrado</h1>
      <p className="mb-4 text-gray-600">Este ticket no existe o no lo puedes ver.</p>
      <Link href="/" className="underline">
        Volver al inicio
      </Link>
    </main>
  );
}
