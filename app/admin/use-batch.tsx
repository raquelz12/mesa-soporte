"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

// Pausa después de cada llamada a Gemini: 12 por minuto, dentro del límite gratuito.
const PAUSE_MS = 5000;

export type BatchStep = { error?: string; usedModel: boolean };
// Lo que hay que recorrer, o un mensaje si no hay nada que hacer (o no se pudo leer).
export type BatchPlan = { ids: string[] } | { message: string };

type Failure = { id: string; error: string };
type Phase = "idle" | "running" | "stopping";

// Bucle de la importación (T17) y de «Reintentar todos» (T20): una Server Action
// por elemento, de una en una, así ninguna petición se acerca al tiempo máximo y el
// progreso se ve en directo. Los errores se anotan sin parar el bucle.
export function useBatch({
  runOne,
  doneMessage,
  stoppedMessage,
}: {
  runOne: (id: string) => Promise<BatchStep>;
  doneMessage: string;
  stoppedMessage: string;
}) {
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

  async function start(getPlan: () => Promise<BatchPlan>) {
    stopRequested.current = false;
    setFailures([]);
    setMessage(null);
    setProgress({ done: 0, total: 0 });
    setPhase("running");

    try {
      const plan = await getPlan();
      if ("message" in plan) {
        setMessage(plan.message);
        return;
      }

      const { ids } = plan;
      setProgress({ done: 0, total: ids.length });
      for (const [i, id] of ids.entries()) {
        if (stopRequested.current) break;

        let usedModel = false;
        try {
          const step = await runOne(id);
          usedModel = step.usedModel;
          if (step.error) setFailures((f) => [...f, { id, error: step.error! }]);
        } catch {
          // Un fallo de red o del servidor: se anota y se sigue con el siguiente.
          setFailures((f) => [...f, { id, error: "No se pudo contactar con el servidor" }]);
        }
        setProgress({ done: i + 1, total: ids.length });

        const isLast = i === ids.length - 1;
        if (usedModel && !isLast && !stopRequested.current) await pause(PAUSE_MS);
      }
      setMessage(stopRequested.current ? stoppedMessage : doneMessage);
    } catch {
      setMessage("No se pudo contactar con el servidor.");
    } finally {
      setPhase("idle");
      // Una vez al final: la lista y el resumen muestran el resultado.
      router.refresh();
    }
  }

  function stop() {
    stopRequested.current = true;
    setPhase("stopping");
    cancelPause.current?.();
  }

  return { phase, progress, failures, message, start, stop };
}

export type Batch = ReturnType<typeof useBatch>;

// Botón de arranque (o «Detener»), barra «n de m», mensaje final y lista de errores.
export function BatchControls({
  batch,
  label,
  onStart,
  failureHint,
  labelFor = (id) => id,
}: {
  batch: Batch;
  label: string;
  onStart: () => void;
  failureHint: string;
  labelFor?: (id: string) => string;
}) {
  const { phase, progress, failures, message, stop } = batch;
  const running = phase !== "idle";

  return (
    <div className="text-sm">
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
          <button type="button" onClick={onStart} className="rounded bg-gray-900 px-3 py-1 text-white">
            {label}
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
            {failures.length} {failures.length === 1 ? "ha quedado" : "han quedado"} sin clasificar.{" "}
            {failureHint}
          </p>
          <ul className="mt-1 list-disc pl-5">
            {failures.map((f) => (
              <li key={f.id}>
                {labelFor(f.id)}: {f.error}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
