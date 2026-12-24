import type { CategoryId } from "@/lib/classifier/schema";
import { categoryLabel } from "@/lib/labels";

// Clases escritas enteras: Tailwind solo genera las que encuentra en el código.
const TINT: Record<CategoryId, string> = {
  reservas: "bg-reservas-soft text-reservas",
  facturacion: "bg-facturacion-soft text-facturacion",
  incidencias: "bg-incidencias-soft text-incidencias",
  soporte: "bg-soporte-soft text-soporte",
};

const FILL: Record<CategoryId, string> = {
  reservas: "bg-reservas",
  facturacion: "bg-facturacion",
  incidencias: "bg-incidencias",
  soporte: "bg-soporte",
};

// Fondo pastel y texto del color de la categoría. Sin categoría, ámbar.
export function categoryTint(id: string | null): string {
  return TINT[id as CategoryId] ?? "bg-attention text-attention-ink";
}

// El color pleno, para barras y puntos.
export function categoryFill(id: string | null): string {
  return FILL[id as CategoryId] ?? "bg-attention-ink";
}

// El color va siempre con el nombre. Sin categoría, la etiqueta ámbar.
export function CategoryTag({ id }: { id: string | null }) {
  return <span className={`pill ${categoryTint(id)}`}>{categoryLabel(id)}</span>;
}

export function UnclassifiedTag() {
  return <CategoryTag id={null} />;
}
