"use client";

import { getImportPlanAction, importEmailAction } from "./import-actions";
import { BatchControls, useBatch } from "./use-batch";

// Importa los correos de emails.json de uno en uno (el bucle está en use-batch).
// Si se cierra la pestaña, lo ya importado queda guardado y la próxima vez sigue.
export function ImportButton() {
  const batch = useBatch({
    runOne: importEmailAction,
    doneMessage: "Importación terminada.",
    stoppedMessage: "Importación detenida.",
  });

  async function getPlan() {
    const plan = await getImportPlanAction();
    if ("error" in plan) return { message: plan.error };
    if (plan.pending.length === 0) {
      return { message: `Los ${plan.total} correos ya están importados y clasificados.` };
    }
    return { ids: plan.pending };
  }

  return (
    <section className="mb-6">
      <BatchControls
        batch={batch}
        label="Importar correos"
        onStart={() => batch.start(getPlan)}
        failureHint="Vuelve a pulsar «Importar correos» para reintentarlo."
      />
    </section>
  );
}
