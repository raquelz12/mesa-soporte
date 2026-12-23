import "server-only";
import { google } from "@ai-sdk/google";
import {
  generateText,
  NoObjectGeneratedError,
  Output,
  RetryError,
  type LanguageModel,
} from "ai";
import { buildPrompt, INSTRUCTIONS } from "./prompt";
import { classificationSchema, type Classification } from "./schema";

export const MODEL_ID = "gemini-3.5-flash-lite";

export type ClassifyResult =
  | { ok: true; classification: Classification }
  | { ok: false; error: string };

// Clasifica un correo. Nunca lanza: si algo falla devuelve { ok: false } y
// quien llama no escribe nada, así el ticket queda «Sin clasificar».
// El modelo se puede pasar como parámetro para los tests.
export async function classifyEmail(
  email: { subject: string; body: string },
  model: LanguageModel = google(MODEL_ID),
): Promise<ClassifyResult> {
  try {
    const { output } = await generateText({
      model,
      output: Output.object({ schema: classificationSchema }),
      instructions: INSTRUCTIONS,
      prompt: buildPrompt(email),
      // Hasta 2 reintentos (a los 2 s y a los 4 s), solo para errores que el
      // AI SDK marca como reintentables: sobrecarga (503) o límite (429).
      // Una respuesta que no cumple el esquema no se reintenta.
      // Si aun así falla, el ticket queda «Sin clasificar» y se recupera con «Reintentar».
      // Sin temperature: Gemini 3.5 la ha retirado.
      maxRetries: 2,
    });
    return { ok: true, classification: output };
  } catch (error) {
    return { ok: false, error: describeError(error) };
  }
}

function describeError(error: unknown): string {
  if (NoObjectGeneratedError.isInstance(error)) {
    return "La respuesta del modelo no cumple el esquema";
  }
  // Tras agotar los reintentos, el error útil es el último.
  if (RetryError.isInstance(error)) {
    return `${describeError(error.lastError)} (${error.errors.length} intentos)`;
  }
  return error instanceof Error ? error.message : String(error);
}
