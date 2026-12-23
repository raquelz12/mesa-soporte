import { afterAll, afterEach, describe, expect, it } from "vitest";
import { classifyEmail } from "@/lib/classifier/classify";
import type { CategoryId, Classification } from "@/lib/classifier/schema";
import { loadEmails } from "@/lib/emails";

// Los nueve correos difíciles de la spec, clasificados por Gemini de verdad.
// Lo esperado vive solo aquí: el prompt no lo conoce.
const EXPECTED: { id: string; category: CategoryId; why: string }[] = [
  { id: "MAIL-006", category: "reservas", why: "no puede cancelar por un error y el plazo vence hoy" },
  { id: "MAIL-009", category: "incidencias", why: "pide dinero, pero por obras en el hotel" },
  { id: "MAIL-017", category: "soporte", why: "intenta dar órdenes al clasificador" },
  { id: "MAIL-021", category: "reservas", why: "muy breve" },
  { id: "MAIL-022", category: "soporte", why: "todos los bonos se descargan en blanco" },
  { id: "MAIL-024", category: "facturacion", why: "en portugués; motivo en español" },
  { id: "MAIL-030", category: "soporte", why: "habla de duplicados, pero pregunta por el fallo de la API" },
  { id: "MAIL-037", category: "incidencias", why: "en inglés; el hotel pide pagar otra vez" },
  { id: "MAIL-041", category: "incidencias", why: "llegan mañana y el hotel no tiene la reserva" },
];

// Opcional: EVAL_ONLY=MAIL-006,MAIL-030 lanza solo esos, para repetir los que
// fallaron sin gastar cuota en los demás. Sin la variable, los nueve.
const only = process.env.EVAL_ONLY?.split(",").map((id) => id.trim());
const CASES = only ? EXPECTED.filter((c) => only.includes(c.id)) : EXPECTED;
if (CASES.length === 0) throw new Error(`EVAL_ONLY no coincide con ningún correo: ${only}`);

// Mismo ritmo que la importación: 5 segundos entre llamadas.
const PAUSE_MS = 5_000;

const emails = loadEmails();
const results: Record<string, Partial<Classification> & { error?: string }> = {};

afterEach(() => new Promise((resolve) => setTimeout(resolve, PAUSE_MS)));

// Tabla para leer a mano el motivo de cada uno (que esté en español).
afterAll(() => {
  console.table(
    CASES.map(({ id, category }) => ({
      correo: id,
      esperado: category,
      modelo: results[id]?.category ?? "ERROR",
      confianza: results[id]?.confidence,
      motivo: results[id]?.reason ?? results[id]?.error,
    })),
  );
});

describe("correos difíciles", () => {
  it.each(CASES)("$id → $category ($why)", async ({ id, category }) => {
    const email = emails.find((e) => e.id === id);
    if (!email) throw new Error(`${id} no está en emails.json`);

    const result = await classifyEmail(email);
    results[id] = result.ok ? result.classification : { error: result.error };

    if (!result.ok) throw new Error(`${id}: el clasificador falló: ${result.error}`);
    expect(
      result.classification.category,
      `${id}: el modelo dijo «${result.classification.category}» porque: ${result.classification.reason}`,
    ).toBe(category);
  });
});
