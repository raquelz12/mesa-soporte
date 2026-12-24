"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition, type DragEvent as ReactDragEvent } from "react";
import { formatDate, STATUS_LABELS, STATUSES, type TicketStatus } from "@/lib/labels";
import { groupByStatus, moveWithinColumn, placeInColumn } from "@/lib/tickets/group";
import { moveTicketAction, reorderColumnAction, type MoveResult } from "./actions";

export type Card = {
  id: string;
  subject: string;
  from_name: string;
  from_email: string;
  received_at: string;
  status: TicketStatus;
  board_position: number | null;
};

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

// Hueco de la columna donde caería la tarjeta: delante de la primera tarjeta
// cuya mitad queda por debajo del puntero; si no hay ninguna, al final.
// Se calcula en la columna entera, así los espacios entre tarjetas también cuentan.
function dropIndex(e: ReactDragEvent<HTMLElement>): number {
  const cards = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-card]")];
  const index = cards.findIndex((card) => {
    const rect = card.getBoundingClientRect();
    return e.clientY < rect.top + rect.height / 2;
  });
  return index === -1 ? cards.length : index;
}

// Con las tarjetas de una columna en `orderedIds`, les pone ese estado y las posiciones 1, 2, 3…
function withColumnOrder(cards: Card[], status: TicketStatus, orderedIds: string[]): Card[] {
  return cards.map((c) => {
    const i = orderedIds.indexOf(c.id);
    return i === -1 ? c : { ...c, status, board_position: i + 1 };
  });
}

// Tablero de cuatro columnas.
//   * Arrastrar (HTML nativo): a otra columna cambia el estado; dentro de la
//     columna, o en un hueco concreto de otra, cambia también el orden.
//   * Selector «Estado» y botones ▲ ▼: lo mismo con el teclado y en el móvil,
//     donde el arrastre nativo no va.
// Todo se ve al momento (useOptimistic); si el servidor lo rechaza, vuelve a su
// sitio, se muestra el motivo y se recarga el tablero.
export function Board({ tickets }: { tickets: Card[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ status: TicketStatus; index: number } | null>(null);
  const [, startTransition] = useTransition();
  useAutoScrollWhileDragging();
  const [optimistic, showOptimistic] = useOptimistic(tickets, (_state: Card[], next: Card[]) => next);
  const columns = groupByStatus(optimistic);

  // Aplica `next` en pantalla y ejecuta las acciones en orden; a la primera que falla, para.
  function run(next: Card[], steps: (() => Promise<MoveResult>)[]) {
    setError(null);
    startTransition(async () => {
      showOptimistic(next);
      for (const step of steps) {
        const result = await step();
        if (!result.ok) {
          setError(result.error);
          // Al acabar la transición la vista vuelve a lo que diga el servidor.
          router.refresh();
          return;
        }
      }
      // Con éxito, refresh() en las acciones trae los tickets ya guardados.
    });
  }

  // Selector «Estado»: cambia de columna y queda debajo de las ordenadas.
  function changeStatus(id: string, status: TicketStatus) {
    const ticket = optimistic.find((t) => t.id === id);
    if (!ticket || ticket.status === status) return;
    const next = optimistic.map((t) => (t.id === id ? { ...t, status, board_position: null } : t));
    run(next, [() => moveTicketAction(id, status)]);
  }

  // Arrastrar y soltar en el hueco `index` de la columna `status`.
  function drop(id: string, status: TicketStatus, index: number) {
    const ticket = optimistic.find((t) => t.id === id);
    const column = columns.find((c) => c.status === status);
    if (!ticket || !column) return;

    const before = column.tickets.map((t) => t.id);
    const after = placeInColumn(before, id, index);
    const changesColumn = ticket.status !== status;
    if (!changesColumn && after.every((x, i) => x === before[i])) return; // soltada en su sitio

    const steps = [() => reorderColumnAction(status, after)];
    // A otra columna: primero el estado (queda en el historial) y luego el orden de la nueva.
    if (changesColumn) steps.unshift(() => moveTicketAction(id, status));
    run(withColumnOrder(optimistic, status, after), steps);
  }

  // ▲ y ▼
  function nudge(id: string, status: TicketStatus, delta: -1 | 1) {
    const column = columns.find((c) => c.status === status);
    if (!column) return;
    const after = moveWithinColumn(
      column.tickets.map((t) => t.id),
      id,
      delta,
    );
    run(withColumnOrder(optimistic, status, after), [() => reorderColumnAction(status, after)]);
  }

  return (
    <>
      {error && (
        <p role="alert" className="mb-4 text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        {columns.map((column) => {
          const target = dropTarget?.status === column.status ? dropTarget.index : null;
          return (
            <section
              key={column.status}
              aria-labelledby={`col-${column.status}`}
              onDragOver={(e) => {
                e.preventDefault(); // sin esto el navegador no deja soltar aquí
                const index = dropIndex(e);
                if (target !== index) setDropTarget({ status: column.status, index });
              }}
              onDragLeave={(e) => {
                // Solo al salir de la columna, no al pasar por encima de una tarjeta suya.
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropTarget(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDropTarget(null);
                drop(e.dataTransfer.getData("text/plain"), column.status, dropIndex(e));
              }}
              className={`rounded border-2 bg-gray-100 p-3 ${target !== null ? "border-gray-500" : "border-transparent"}`}
            >
              <h2 id={`col-${column.status}`} className="mb-3 flex items-center justify-between text-sm font-semibold">
                {column.label}
                <span className="rounded bg-white px-2 py-0.5 text-gray-600 tabular-nums">{column.tickets.length}</span>
              </h2>

              {column.tickets.length === 0 ? (
                <p className="text-sm text-gray-500">Sin tickets</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {column.tickets.map((t, i) => {
                    const last = i === column.tickets.length - 1;
                    // Línea de dónde caerá: una sombra, que no mueve las demás tarjetas.
                    const line =
                      target === i
                        ? "shadow-[0_-5px_0_0_rgb(107,114,128)]"
                        : last && target === column.tickets.length
                          ? "shadow-[0_5px_0_0_rgb(107,114,128)]"
                          : "shadow-sm";
                    return (
                      <li
                        key={t.id}
                        data-card
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", t.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => setDropTarget(null)}
                        className={`cursor-grab rounded border border-gray-200 bg-white p-3 text-sm active:cursor-grabbing ${line}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Link href={`/tickets/${t.id}`} className="font-medium hover:underline">
                            {t.subject}
                          </Link>
                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() => nudge(t.id, column.status, -1)}
                              disabled={i === 0}
                              aria-label={`Subir «${t.subject}»`}
                              title="Subir"
                              className="rounded border border-gray-300 px-1.5 leading-5 text-gray-700 disabled:opacity-30"
                            >
                              ▲
                            </button>
                            <button
                              type="button"
                              onClick={() => nudge(t.id, column.status, 1)}
                              disabled={last}
                              aria-label={`Bajar «${t.subject}»`}
                              title="Bajar"
                              className="rounded border border-gray-300 px-1.5 leading-5 text-gray-700 disabled:opacity-30"
                            >
                              ▼
                            </button>
                          </div>
                        </div>
                        <div className="mt-1 text-gray-700">{t.from_name}</div>
                        <div className="text-gray-500">{t.from_email}</div>
                        <div className="mt-1 text-gray-500">{formatDate(t.received_at)}</div>

                        <label className="mt-2 flex items-center gap-2 text-gray-600">
                          Estado
                          <select
                            value={t.status}
                            onChange={(e) => changeStatus(t.id, e.target.value as TicketStatus)}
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
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
