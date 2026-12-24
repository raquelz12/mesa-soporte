import Link from "next/link";
import { MessagePage } from "../../ui/shell";

// El mismo aviso si el ticket no existe o si es de otro responsable: así no se
// revela que existe. "/" lleva a cada uno a su página de inicio.
export default function TicketNotFound() {
  return (
    <MessagePage title="Ticket no encontrado">
      <p className="mb-6 text-muted">Este ticket no existe o no lo puedes ver.</p>
      <Link href="/" className="btn">
        Volver al inicio
      </Link>
    </MessagePage>
  );
}
