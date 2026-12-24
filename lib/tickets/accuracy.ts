import type { CategoryId } from "@/lib/classifier/schema";
import { CATEGORY_LABELS } from "@/lib/labels";

// Cuántas propuestas del modelo siguen en pie y cuántas se han corregido.
// «Sin corregir» no es lo mismo que «acertado»: puede que nadie lo haya mirado.
// Lógica pura: solo cuenta.

export type AccuracyTicket = {
  category_id: string | null;
  ai_category_id: string | null;
};

// percent: porcentaje sin corregir; null si no hay nada que contar.
export type Accuracy = { total: number; corrected: number; percent: number | null };

export type AccuracyReport = Accuracy & {
  // Según la categoría que propuso el modelo, no la actual: así se ve en cuál falla.
  byCategory: (Accuracy & { categoryId: CategoryId })[];
};

const CATEGORY_IDS = Object.keys(CATEGORY_LABELS) as CategoryId[];

// Un «Sin clasificar» no tiene propuesta que comparar.
function hasProposal(t: AccuracyTicket): boolean {
  return t.category_id !== null && t.ai_category_id !== null;
}

export function isCorrected(t: AccuracyTicket): boolean {
  return hasProposal(t) && t.category_id !== t.ai_category_id;
}

function measure(tickets: AccuracyTicket[]): Accuracy {
  const total = tickets.length;
  const corrected = tickets.filter(isCorrected).length;
  // Hacia abajo: el 100 % solo sale si no hay ninguna corrección (299 de 300 es 99).
  const percent = total === 0 ? null : Math.floor(((total - corrected) * 100) / total);
  return { total, corrected, percent };
}

export function measureAccuracy(tickets: AccuracyTicket[]): AccuracyReport {
  const proposed = tickets.filter(hasProposal);
  return {
    ...measure(proposed),
    byCategory: CATEGORY_IDS.map((categoryId) => ({
      categoryId,
      ...measure(proposed.filter((t) => t.ai_category_id === categoryId)),
    })),
  };
}

// 96 → «96 %»; sin tickets, «—».
export function formatPercent(percent: number | null): string {
  return percent === null ? "—" : `${percent} %`;
}
