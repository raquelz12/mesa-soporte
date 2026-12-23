import { z } from "zod";

// Ids de las cuatro categorías. El conjunto cerrado tiene que estar en el código
// para el esquema del modelo; el responsable de cada una vive solo en la base de datos.
export const CATEGORY_IDS = ["reservas", "facturacion", "incidencias", "soporte"] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

// Lo que devuelve el modelo. Se envía a Gemini como formato de salida y el
// AI SDK valida la respuesta con él: lo que no lo cumple no sale del clasificador.
export const classificationSchema = z.object({
  category: z.enum(CATEGORY_IDS).describe("Id de la categoría"),
  confidence: z.number().min(0).max(1).describe("Confianza de 0 a 1"),
  reason: z.string().min(1).max(300).describe("Motivo breve, siempre en español"),
});

export type Classification = z.infer<typeof classificationSchema>;
