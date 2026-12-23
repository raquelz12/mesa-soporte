// Marca de baja confianza. El ticket se asigna igual (el cliente no espera),
// pero el administrador ve que conviene revisarlo. Lógica pura.

export const LOW_CONFIDENCE = 0.7;

export type ReviewTicket = {
  category_id: string | null;
  ai_confidence: number | null;
  reviewed: boolean;
};

// Clasificado, con confianza menor que 0,7 y sin revisar. La marca se quita
// pulsando «Revisado» o corrigiendo la categoría (el trigger pone reviewed = true).
// Un «Sin clasificar» no la lleva: no tiene confianza, lo suyo es reintentar.
export function needsReview(t: ReviewTicket): boolean {
  return (
    t.category_id !== null &&
    t.ai_confidence !== null &&
    t.ai_confidence < LOW_CONFIDENCE &&
    !t.reviewed
  );
}

// 0.55 → «55 %»
export function formatConfidence(confidence: number): string {
  return `${Math.round(confidence * 100)} %`;
}
