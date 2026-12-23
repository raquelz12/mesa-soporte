"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { getImportPlanAction, importEmailAction } from "./import-actions";

// Pausa después de cada llamada a Gemini: 12 por minuto, dentro del límite gratuito.
const PAUSE_MS = 5000;

type Failure = { emailId: string; error: string };
type Phase = "idle" | "running" | "stopping";

// Importa los correos de uno en uno: cada Server Action crea y clasifica uno,
// así ninguna petición se acerca al tiempo máximo y el progreso se ve en directo.
// Si se cierra la pestaña, lo ya importado queda guardado y la próxima vez sigue.
export function ImportButton() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [failures, setFailures] = useState<Failure[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const stopRequested = useRef(false);
  const cancelPause = useRef<(() => void) | null>(null);

  function pause(ms: number) {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      cancelPause.current = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }

  async function start() {
    stopRequested.current = false;
    setFailures([]);
    setMessage(null);
    setPhase("running");

    try {
      const plan = await getImportPlanAction();
      if ("error" in plan) {
        setMessage(plan.error);
        return;
      }
      if (plan.pending.length === 0) {
        setMessage(`Los ${plan.total} correos ya están importados y clasificados.`);
        return;
      }

      setProgress({ done: 0, total: plan.pending.length });
      for (const [i, emailId] of plan.pending.entries()) {
        if (stopRequested.current) break;

        let usedModel = false;
        try {
          const result = await importEmailAction(emailId);
          usedModel = result.usedModel;
          if (result.error) setFailures((f) => [...f, { emailId, error: result.error! }]);
        } catch {
          // Un fallo de red o del servidor: se anota y se sigue con el siguiente.
          setFailures((f) => [...f, { emailId, error: "No se pudo contactar con el servidor" }]);
        }
        setProgress({ done: i + 1, total: plan.pending.length });

        const isLast = i === plan.pending.length - 1;
        if (usedModel && !isLast && !stopRequested.current) await pause(PAUSE_MS);
      }
      setMessage(stopRequested.current ? "Importación detenida." : "Importación terminada.");
    } catch {
      setMessage("No se pudo contactar con el servidor.");
    } finally {
      setPhase("idle");
      // Una sola vez al final: la lista y el resumen muestran los tickets nuevos.
      router.refresh();
    }
  }

  function stop() {
    stopRequested.current = true;
    setPhase("stopping");
    cancelPause.current?.();
  }

  const running = phase !== "idle";

  return (
    <section className="mb-6 text-sm">
      <div className="flex items-center gap-4">
        {running ? (
          <button
            type="button"
            onClick={stop}
            disabled={phase === "stopping"}
            className="rounded border border-gray-300 px-3 py-1 disabled:opacity-50"
          >
            {phase === "stopping" ? "Deteniendo…" : "Detener"}
          </button>
        ) : (
          <button type="button" onClick={start} className="rounded bg-gray-900 px-3 py-1 text-white">
            Importar correos
          </button>
        )}

        {running && progress.total > 0 && (
          <div className="flex items-center gap-2">
            <progress value={progress.done} max={progress.total} className="w-48" />
            <span aria-live="polite">
              {progress.done} de {progress.total}
            </span>
          </div>
        )}
      </div>

      {message && <p className="mt-2 text-gray-600">{message}</p>}

      {failures.length > 0 && (
        <div role="alert" className="mt-2 text-red-700">
          <p>
            {failures.length} {failures.length === 1 ? "correo ha quedado" : "correos han quedado"} sin
            clasificar. Vuelve a pulsar «Importar correos» para reintentarlo.
          </p>
          <ul className="mt-1 list-disc pl-5">
            {failures.map((f) => (
              <li key={f.emailId}>
                {f.emailId}: {f.error}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
