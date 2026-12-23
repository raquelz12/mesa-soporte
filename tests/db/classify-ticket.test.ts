import { MockLanguageModelV4 } from "ai/test";
import { afterEach, describe, expect, it } from "vitest";
import { classifyTicket } from "@/lib/tickets/classify-ticket";
import { deleteTestTickets, serviceClient, testTicket } from "./helpers";

// Con el modelo simulado y la base de datos de verdad (Supabase dev).
// classifyTicket usa su cliente por defecto, el de lib/supabase/admin.ts.

afterEach(deleteTestTickets);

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

const INCIDENCIAS = { category: "incidencias", confidence: 0.82, reason: "El hotel no tiene la reserva." };
const goodModel = () => modelReplying(JSON.stringify(INCIDENCIAS));
// Una respuesta que no cumple el esquema: falla sin reintentos ni esperas.
const badModel = () => modelReplying('{"category":"ventas"}');

async function createTicket(emailId: string) {
  const { data, error } = await serviceClient()
    .from("tickets")
    .insert(testTicket(emailId))
    .select("id")
    .single();
  if (error) throw new Error(`No se pudo crear ${emailId}: ${error.message}`);
  return data.id as string;
}

async function stored(id: string) {
  const { data } = await serviceClient()
    .from("tickets")
    .select(
      "category_id, status, ai_category_id, ai_confidence, ai_reason, classified_at, assignee:profiles(full_name)",
    )
    .eq("id", id)
    .single();
  return data;
}

const UNCLASSIFIED = {
  category_id: null,
  assignee: null,
  ai_category_id: null,
  ai_confidence: null,
  ai_reason: null,
  classified_at: null,
};

describe("classifyTicket", () => {
  it("con éxito deja categoría, responsable, estado nuevo y evento de «Sistema»", async () => {
    const id = await createTicket("TEST-401");

    const result = await classifyTicket(id, { model: goodModel() });

    expect(result).toEqual({ ok: true, classification: INCIDENCIAS });
    expect(await stored(id)).toMatchObject({
      category_id: "incidencias",
      status: "nuevo",
      ai_category_id: "incidencias",
      ai_confidence: 0.82,
      ai_reason: "El hotel no tiene la reserva.",
      classified_at: expect.any(String),
      assignee: { full_name: "Irene Salas" },
    });

    const { data: events } = await serviceClient()
      .from("ticket_events")
      .select("kind, old_value, new_value, actor_id")
      .eq("ticket_id", id)
      .eq("kind", "categoria");
    expect(events).toEqual([
      { kind: "categoria", old_value: null, new_value: "incidencias", actor_id: null },
    ]);
  });

  it("si el modelo falla, el ticket queda sin categoría y sin responsable", async () => {
    const id = await createTicket("TEST-402");

    const result = await classifyTicket(id, { model: badModel() });

    expect(result).toEqual({ ok: false, error: "La respuesta del modelo no cumple el esquema" });
    expect(await stored(id)).toMatchObject(UNCLASSIFIED);
  });

  it("un reintento con éxito después de un fallo lo clasifica", async () => {
    const id = await createTicket("TEST-403");

    await classifyTicket(id, { model: badModel() });
    const retry = await classifyTicket(id, { model: goodModel() });

    expect(retry.ok).toBe(true);
    expect(await stored(id)).toMatchObject({
      category_id: "incidencias",
      assignee: { full_name: "Irene Salas" },
    });
  });

  it("no toca un ticket ya clasificado ni llama al modelo", async () => {
    const id = await createTicket("TEST-404");
    await classifyTicket(id, { model: goodModel() });
    // El administrador lo corrigió a facturación.
    await serviceClient().from("tickets").update({ category_id: "facturacion" }).eq("id", id);

    const model = goodModel();
    const result = await classifyTicket(id, { model });

    expect(result).toEqual({ ok: false, error: "El ticket ya está clasificado" });
    expect(model.doGenerateCalls).toHaveLength(0);
    expect(await stored(id)).toMatchObject({
      category_id: "facturacion",
      ai_category_id: "incidencias",
    });
  });

  it("un id que no existe devuelve error", async () => {
    const model = goodModel();

    const result = await classifyTicket("00000000-0000-0000-0000-000000000000", { model });

    expect(result).toEqual({ ok: false, error: "El ticket no existe" });
    expect(model.doGenerateCalls).toHaveLength(0);
  });
});
