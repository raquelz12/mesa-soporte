"use client"; // Next.js exige que los límites de error sean de cliente.

import { useEffect } from "react";
import { MessagePage } from "./ui/shell";

// Fallo inesperado al pintar una página.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MessagePage title="No se pudo cargar la página">
      <p role="alert" className="mb-6 text-muted">
        Tus tickets siguen guardados. Vuelve a intentarlo; si se repite, espera unos minutos.
      </p>
      <button type="button" onClick={() => retry()} className="btn-primary">
        Reintentar
      </button>
    </MessagePage>
  );
}
