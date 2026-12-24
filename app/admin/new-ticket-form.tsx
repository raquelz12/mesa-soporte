"use client";

import { useActionState, useRef } from "react";
import { CloseIcon, PlusIcon } from "../ui/icons";
import { createTicketAction, type NewTicketField, type NewTicketState } from "./ticket-actions";

const inputClass = "field py-2.5 font-normal";
const toneClass = {
  ok: "rounded-xl bg-success/8 px-4 py-3 text-success",
  warning: "rounded-xl bg-attention-soft px-4 py-3 text-attention-ink",
  error: "alert",
};

// Alta manual en una ventana, sin elegir categoría: la decide el modelo.
// Al cerrarla no se pierde lo escrito.
// El navegador ya avisa de campos vacíos o correos mal escritos; la validación
// que cuenta es la del servidor (newTicketSchema), cuyos mensajes salen bajo cada campo.
export function NewTicketForm() {
  const [state, action, pending] = useActionState(createTicketAction, {} as NewTicketState);
  const dialog = useRef<HTMLDialogElement>(null);

  function field(name: NewTicketField, label: string, input: React.ReactNode) {
    const errors = state.fieldErrors?.[name];
    return (
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {label}
        {input}
        {errors?.map((e) => (
          <span key={e} className="font-normal text-danger">
            {e}
          </span>
        ))}
      </label>
    );
  }

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="btn-primary">
        <PlusIcon />
        Nuevo ticket
      </button>

      <dialog ref={dialog} aria-labelledby="nuevo-ticket" className="modal">
        <div className="flex items-center justify-between px-6 pt-6">
          <h2 id="nuevo-ticket" className="text-xl font-bold">
            Nuevo ticket
          </h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label="Cerrar"
            className="rounded-lg p-2 text-muted transition-colors hover:bg-surface hover:text-ink"
          >
            <CloseIcon />
          </button>
        </div>

        <form action={action} className="flex flex-col gap-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {field(
              "from_name",
              "Remitente",
              <input
                name="from_name"
                required
                maxLength={200}
                defaultValue={state.values?.from_name}
                className={inputClass}
              />,
            )}
            {field(
              "from_email",
              "Correo del remitente",
              <input
                name="from_email"
                type="email"
                required
                maxLength={200}
                defaultValue={state.values?.from_email}
                className={inputClass}
              />,
            )}
          </div>
          {field(
            "subject",
            "Asunto",
            <input
              name="subject"
              required
              maxLength={200}
              defaultValue={state.values?.subject}
              className={inputClass}
            />,
          )}
          {field(
            "body",
            "Mensaje",
            <textarea
              name="body"
              required
              maxLength={10000}
              rows={6}
              defaultValue={state.values?.body}
              className={inputClass}
            />,
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="submit" disabled={pending} className="btn-primary">
              {pending ? "Creando…" : "Crear ticket"}
            </button>
            <span className="text-sm text-muted">La categoría y el responsable los decide el modelo.</span>
          </div>

          {state.message && state.tone && (
            <p role={state.tone === "ok" ? "status" : "alert"} className={`text-sm ${toneClass[state.tone]}`}>
              {state.message}
            </p>
          )}
        </form>
      </dialog>
    </>
  );
}
