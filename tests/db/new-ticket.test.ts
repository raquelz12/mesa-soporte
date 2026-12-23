import { MockLanguageModelV4 } from "ai/test";
import { afterEach, describe, expect, it } from "vitest";
import { createManualTicket } from "@/lib/tickets/new-ticket";
import { serviceClient } from "./helpers";

// Con el modelo simulado y la base de datos de verdad (Supabase dev).
// Las altas manuales no tienen email_id: se reconocen por el remitente de prueba.
const TEST_SENDER = "alta-manual@test.example";

afterEach(async () => {
  const { error } = await serviceClient().from("tickets").delete().eq("from_email", TEST_SENDER);
  if (error) throw new Error(`No se pudieron borrar las altas de prueba: ${error.message}`);
});

function modelReplying(text: string) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text }],
      finishReason: { unified: "stop", raw: undefined },
      usage: {
        inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
        outputTokens: { total: 20, text: 20, reasoning: undefined },
      },
      warnings: [],
    }),
  });
}

const ticket = {
  from_name: "Viajes Sol",
  from_email: TEST_SENDER,
  subject: "No puedo entrar al portal",
  body: "Desde esta mañana el portal me dice que la contraseña no es válida.",
};

async function stored(id: string) {
  const { data } = await serviceClient()
    .from("tickets")
    .select("source, email_id, from_name, subject, received_at, category_id, assignee:profiles(full_name)")
    .eq("id", id)
    .single();
  return data;
}

describe("createManualTicket", () => {
  it("crea el ticket manual, lo clasifica y lo asigna", async () => {
    const model = modelReplying(
      JSON.stringify({ category: "soporte", confidence: 0.95, reason: "No puede acceder al portal." }),
    );
    const before = Date.now();

    const result = await createManualTicket(ticket, { model });

    expect(result).toEqual({
      ok: true,
      ticketId: expect.any(String),
      classified: true,
      category: "soporte",
      assignee: "Dani Pons",
    });
    if (!result.ok) return;

    const row = await stored(result.ticketId);
    expect(row).toMatchObject({
      source: "manual",
      email_id: null,
      from_name: ticket.from_name,
      subject: ticket.subject,
      category_id: "soporte",
      assignee: { full_name: "Dani Pons" },
    });
    // La fecha es la de creación (margen por la diferencia de reloj con Supabase).
    expect(Math.abs(new Date(row!.received_at).getTime() - before)).toBeLessThan(60_000);

    const { data: events } = await serviceClient()
      .from("ticket_events")
      .select("kind, new_value")
      .eq("ticket_id", result.ticketId)
      .eq("kind", "creado");
    expect(events).toEqual([{ kind: "creado", new_value: "manual" }]);
  });

  it("si el modelo falla, el ticket queda creado y «Sin clasificar»", async () => {
    const result = await createManualTicket(ticket, { model: modelReplying('{"category":"ventas"}') });

    expect(result).toEqual({
      ok: true,
      ticketId: expect.any(String),
      classified: false,
      error: "La respuesta del modelo no cumple el esquema",
    });
    if (!result.ok) return;
    expect(await stored(result.ticketId)).toMatchObject({ category_id: null, assignee: null });
  });
});
