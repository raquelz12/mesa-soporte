import Link from "next/link";
import { CATEGORY_IDS, type CategoryId } from "@/lib/classifier/schema";
import { CATEGORY_LABELS, type TicketStatus } from "@/lib/labels";
import { categoryFill, categoryTint } from "../ui/category";
import { ProgressBar } from "../ui/progress-bar";

type Counted = { category_id: string | null; status: TicketStatus };

// Un recuadro por categoría, sobre todos los tickets. Pulsarlo filtra la lista por ella.
export function CategoryTiles({ tickets, selected }: { tickets: Counted[]; selected?: CategoryId }) {
  return (
    <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {CATEGORY_IDS.map((id) => {
        const own = tickets.filter((t) => t.category_id === id);
        const resolved = own.filter((t) => t.status === "resuelto").length;
        const active = selected === id;
        return (
          <li key={id}>
            <Link
              href={active ? "/admin" : `/admin?categoria=${id}`}
              aria-current={active ? "true" : undefined}
              className={`flex h-full min-h-36 flex-col rounded-2xl p-4 transition-shadow hover:shadow-lift ${categoryTint(id)} ${active ? "ring-2 ring-current" : ""}`}
            >
              <span className="text-sm leading-snug font-semibold">{CATEGORY_LABELS[id]}</span>
              <span className="mt-auto pt-3 text-4xl font-bold tracking-tight text-ink">{own.length}</span>
              <span className="mt-2">
                <ProgressBar value={resolved} max={own.length} track="bg-white/80" fill={categoryFill(id)} />
              </span>
              <span className="mt-2 text-xs font-medium">
                {resolved} {resolved === 1 ? "resuelto" : "resueltos"}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
