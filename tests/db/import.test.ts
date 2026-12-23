import { MockLanguageModelV4 } from "ai/test";
import { afterEach, describe, expect, it } from "vitest";
import type { Email } from "@/lib/emails";
import { getImportPlan, importEmail } from "@/lib/tickets/import";
import { deleteTestTickets, serviceClient } from "./helpers";

// Con el modelo simulado y la base de datos de verdad (Supabase dev).
// Correos inventados "TEST-5xx": nunca se tocan los MAIL- reales.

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

const goodModel = () =>
  modelReplying(JSON.stringify({ category: "reservas", confidence: 0.9, reason: "Pide un cambio de fechas." }));
// No cumple el esquema: falla sin reintentos ni esperas.
const badModel = () => modelReplying('{"category":"ventas"}');

function testEmail(n: number): Email {
  return {
    id: `TEST-5${String(n).padStart(2, "0")}`,
    received_at: `2026-02-0${n}T09:00:00+01:00`,
    from_name: `Agencia ${n}`,
    from_email: `agencia${n}@viajes.example`,
    subject: `Asunto ${n}`,
    body: `Cuerpo del correo ${n}`,
  };
}

async function storedTickets() {
  const { data } = await serviceClient()
    .from("tickets")
    .select("email_id, source, from_name, from_email, subject, body, received_at, category_id")
    .like("email_id", "TEST-5%")
    .order("email_id");
  return data ?? [];
}

describe("importEmail", () => {
  it("importar dos veces no duplica y la segunda vez no llama al modelo", async () => {
    const emails = [testEmail(1), testEmail(2), testEmail(3)];

    const first = goodModel();
    for (const e of emails) {
      expect(await importEmail(e, { model: first })).toEqual({
        emailId: e.id,
        created: true,
        classified: true,
        usedModel: true,
      });
    }

    const second = goodModel();
    for (const e of emails) {
      expect(await importEmail(e, { model: second })).toEqual({
        emailId: e.id,
        created: false,
        classified: true,
        usedModel: false,
      });
    }

    expect(first.doGenerateCalls).toHaveLength(3);
    expect(second.doGenerateCalls).toHaveLength(0);
    expect(await storedTickets()).toHaveLength(3);
  });

  it("el ticket conserva el correo original y su origen es email", async () => {
    const email = testEmail(4);

    await importEmail(email, { model: goodModel() });

    const [ticket] = await storedTickets();
    expect(ticket).toMatchObject({
      email_id: email.id,
      source: "email",
      from_name: email.from_name,
      from_email: email.from_email,
      subject: email.subject,
      body: email.body,
      category_id: "reservas",
    });
    expect(new Date(ticket!.received_at).getTime()).toBe(new Date(email.received_at).getTime());
  });

  it("si la clasificación falla queda sin clasificar, y al reimportarlo se clasifica", async () => {
    const email = testEmail(5);

    const failed = await importEmail(email, { model: badModel() });
    expect(failed).toEqual({
      emailId: email.id,
      created: true,
      classified: false,
      usedModel: true,
      error: "La respuesta del modelo no cumple el esquema",
    });
    expect(await storedTickets()).toMatchObject([{ email_id: email.id, category_id: null }]);

    const retried = await importEmail(email, { model: goodModel() });
    expect(retried).toEqual({ emailId: email.id, created: false, classified: true, usedModel: true });
    expect(await storedTickets()).toMatchObject([{ email_id: email.id, category_id: "reservas" }]);
  });
});

describe("getImportPlan", () => {
  it("devuelve, en orden, los que faltan por crear o por clasificar", async () => {
    const emails = [testEmail(1), testEmail(2), testEmail(3), testEmail(4)];
    await importEmail(emails[0]!, { model: goodModel() }); // hecho
    await importEmail(emails[2]!, { model: badModel() }); // creado, sin clasificar

    const plan = await getImportPlan(emails);

    expect(plan).toEqual({ pending: ["TEST-502", "TEST-503", "TEST-504"], total: 4 });
  });
});
