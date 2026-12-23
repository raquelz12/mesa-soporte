"use client";

import { useActionState } from "react";
import { createTicketAction, type NewTicketField, type NewTicketState } from "./ticket-actions";

const inputClass = "rounded border border-gray-300 px-3 py-2 font-normal";
const toneClass = { ok: "text-green-700", warning: "text-amber-700", error: "text-red-700" };

// Alta manual sin elegir categoría: la decide el modelo.
// El navegador ya avisa de campos vacíos o correos mal escritos; la validación
// que cuenta es la del servidor (newTicketSchema), cuyos mensajes salen bajo cada campo.
export function NewTicketForm() {
  const [state, action, pending] = useActionState(createTicketAction, {} as NewTicketState);

  function field(name: NewTicketField, label: string, input: React.ReactNode) {
    const errors = state.fieldErrors?.[name];
    return (
      <label className="flex flex-col gap-1 text-sm font-medium">
        {label}
        {input}
        {errors?.map((e) => (
          <span key={e} className="font-normal text-red-700">
            {e}
          </span>
        ))}
      </label>
    );
  }

  return (
    <details className="mb-6 rounded border border-gray-200 p-4">
      <summary className="cursor-pointer text-sm font-medium">Nuevo ticket</summary>

      <form action={action} className="mt-4 flex max-w-2xl flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {field(
            "from_name",
            "Remitente",
            <input name="from_name" required maxLength={200} defaultValue={state.values?.from_name} className={inputClass} />,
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
          <input name="subject" required maxLength={200} defaultValue={state.values?.subject} className={inputClass} />,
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

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={pending}
            className="rounded bg-gray-900 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {pending ? "Creando…" : "Crear ticket"}
          </button>
          <span className="text-sm text-gray-600">La categoría y el responsable los decide el modelo.</span>
        </div>

        {state.message && state.tone && (
          <p role={state.tone === "ok" ? "status" : "alert"} className={`text-sm ${toneClass[state.tone]}`}>
            {state.message}
          </p>
        )}
      </form>
    </details>
  );
}
