import Link from "next/link";
import { CATEGORY_IDS } from "@/lib/classifier/schema";
import { CATEGORY_LABELS, STATUS_LABELS, STATUSES } from "@/lib/labels";
import type { Filters } from "@/lib/tickets/filters";

type Owner = { id: string; full_name: string };

const selectClass = "field py-1.5 font-normal";

// Formulario GET: al enviarlo, el navegador va a /admin?… sin JavaScript.
// Cada control muestra el valor que hay ahora en la URL.
export function TicketFilters({ filters, owners }: { filters: Filters; owners: Owner[] }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-x-4 gap-y-3 text-sm">
      <label className="flex flex-col gap-1.5 font-medium text-muted max-sm:w-full">
        Estado
        <select name="estado" defaultValue={filters.status ?? ""} className={selectClass}>
          <option value="">Todos</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5 font-medium text-muted max-sm:w-full">
        Categoría
        <select name="categoria" defaultValue={filters.category ?? ""} className={selectClass}>
          <option value="">Todas</option>
          {CATEGORY_IDS.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5 font-medium text-muted max-sm:w-full">
        Responsable
        <select name="responsable" defaultValue={filters.assigneeId ?? ""} className={selectClass}>
          <option value="">Todos</option>
          {owners.map((o) => (
            <option key={o.id} value={o.id}>
              {o.full_name}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-2 py-2 font-medium">
        <input
          type="checkbox"
          name="sin_clasificar"
          value="1"
          defaultChecked={filters.unclassified}
          className="size-4 accent-primary"
        />
        Solo sin clasificar
      </label>

      <button type="submit" className="btn">
        Filtrar
      </button>
      <Link href="/admin" className="back-link py-2">
        Quitar filtros
      </Link>
    </form>
  );
}
