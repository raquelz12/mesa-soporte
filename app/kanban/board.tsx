"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { formatDate, STATUS_LABELS, STATUSES, type TicketStatus } from "@/lib/labels";
import { groupByStatus } from "@/lib/tickets/group";
import { moveTicketAction } from "./actions";

export type Card = {
  id: string;
  subject: string;
  from_name: string;
  from_email: string;
  received_at: string;
  status: TicketStatus;
};

type Move = { id: string; status: TicketStatus };

// Franja junto al borde de la ventana que desplaza la página al arrastrar, y
// píxeles por fotograma en el mismo borde (más despacio cuanto más lejos).
const EDGE_PX = 80;
const MAX_SPEED_PX = 20;

// Mientras se arrastra, los navegadores no dejan usar la rueda y no siempre
// desplazan la página solos: con las columnas una debajo de otra (pantallas
// estrechas) no se llegaría a las de abajo. Si el puntero se acerca al borde de
// arriba o de abajo, la página se desplaza hacia ese lado.
function useAutoScrollWhileDragging() {
  useEffect(() => {
    let pointerY: number | null = null;
    let frame = 0;

    function tick() {
      if (pointerY !== null) {
        const bottomEdge = window.innerHeight - EDGE_PX;
        let speed = 0;
        if (pointerY < EDGE_PX) speed = -((EDGE_PX - pointerY) / EDGE_PX) * MAX_SPEED_PX;
        else if (pointerY > bottomEdge) speed = ((pointerY - bottomEdge) / EDGE_PX) * MAX_SPEED_PX;
        if (speed !== 0) window.scrollBy(0, Math.sign(speed) * Math.max(1, Math.abs(speed)));
      }
      frame = requestAnimationFrame(tick);
    }
    function start() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    }
    // dragover llega varias veces por segundo aunque el puntero esté quieto.
    function track(e: DragEvent) {
      pointerY = e.clientY;
    }
    function stop() {
      pointerY = null;
      cancelAnimationFrame(frame);
    }

    document.addEventListener("dragstart", start);
    document.addEventListener("dragover", track);
    document.addEventListener("drop", stop);
    document.addEventListener("dragend", stop); // también si se suelta fuera o se cancela con Esc
    return () => {
      stop();
      document.removeEventListener("dragstart", start);
      document.removeEventListener("dragover", track);
      document.removeEventListener("drop", stop);
      document.removeEventListener("dragend", stop);
    };
  }, []);
}

// Tablero de cuatro columnas. Se mueve una tarjeta arrastrándola (HTML nativo)
// o con el selector «Estado» (teclado y móvil, donde el arrastre nativo no va).
// La tarjeta cambia de columna al momento (useOptimistic); si el servidor lo
// rechaza, vuelve a su sitio y se muestra el motivo.
export function Board({ tickets }: { tickets: Card[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<TicketStatus | null>(null);
  const [, startTransition] = useTransition();
  useAutoScrollWhileDragging();
  const [optimistic, applyMove] = useOptimistic(tickets, (state: Card[], move: Move) =>
    state.map((t) => (t.id === move.id ? { ...t, status: move.status } : t)),
  );

  function move(id: string, status: TicketStatus) {
    const ticket = optimistic.find((t) => t.id === id);
    if (!ticket || ticket.status === status) return;

    setError(null);
    startTransition(async () => {
      applyMove({ id, status });
      const result = await moveTicketAction(id, status);
      if (!result.ok) {
        setError(result.error);
        // Al acabar la transición la tarjeta vuelve a su columna; se recarga
        // por si el tablero ya no es el que se ve (p. ej., el ticket cambió de responsable).
        router.refresh();
      }
      // Con éxito, refresh() en la acción trae los tickets ya movidos.
    });
  }

  return (
    <>
      {error && (
        <p role="alert" className="mb-4 text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        {groupByStatus(optimistic).map((column) => (
          <section
            key={column.status}
            aria-labelledby={`col-${column.status}`}
            onDragOver={(e) => {
              e.preventDefault(); // sin esto el navegador no deja soltar aquí
              setOverColumn(column.status);
            }}
            onDragLeave={(e) => {
              // Solo al salir de la columna, no al pasar por encima de una tarjeta suya.
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverColumn(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setOverColumn(null);
              move(e.dataTransfer.getData("text/plain"), column.status);
            }}
            className={`rounded border-2 bg-gray-100 p-3 ${
              overColumn === column.status ? "border-gray-500" : "border-transparent"
            }`}
          >
            <h2 id={`col-${column.status}`} className="mb-3 flex items-center justify-between text-sm font-semibold">
              {column.label}
              <span className="rounded bg-white px-2 py-0.5 text-gray-600 tabular-nums">{column.tickets.length}</span>
            </h2>

            {column.tickets.length === 0 ? (
              <p className="text-sm text-gray-500">Sin tickets</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {column.tickets.map((t) => (
                  <li
                    key={t.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", t.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    className="cursor-grab rounded border border-gray-200 bg-white p-3 text-sm shadow-sm active:cursor-grabbing"
                  >
                    <Link href={`/tickets/${t.id}`} className="font-medium hover:underline">
                      {t.subject}
                    </Link>
                    <div className="mt-1 text-gray-700">{t.from_name}</div>
                    <div className="text-gray-500">{t.from_email}</div>
                    <div className="mt-1 text-gray-500">{formatDate(t.received_at)}</div>

                    <label className="mt-2 flex items-center gap-2 text-gray-600">
                      Estado
                      <select
                        value={t.status}
                        onChange={(e) => move(t.id, e.target.value as TicketStatus)}
                        className="rounded border border-gray-300 px-1 py-0.5 text-gray-900"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
