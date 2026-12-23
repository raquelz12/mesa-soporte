import Link from "next/link";
import { CATEGORY_IDS } from "@/lib/classifier/schema";
import { CATEGORY_LABELS, STATUS_LABELS, STATUSES } from "@/lib/labels";
import type { Filters } from "@/lib/tickets/filters";

type Owner = { id: string; full_name: string };

const selectClass = "rounded border border-gray-300 px-2 py-1";

// Formulario GET: al enviarlo, el navegador va a /admin?… sin JavaScript.
// Cada control muestra el valor que hay ahora en la URL.
export function TicketFilters({ filters, owners }: { filters: Filters; owners: Owner[] }) {
  return (
    <form method="get" className="mb-6 flex flex-wrap items-end gap-4 text-sm">
      <label className="flex flex-col gap-1">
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

      <label className="flex flex-col gap-1">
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

      <label className="flex flex-col gap-1">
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

      <label className="flex items-center gap-2 py-1">
        <input
          type="checkbox"
          name="sin_clasificar"
          value="1"
          defaultChecked={filters.unclassified}
        />
        Solo sin clasificar
      </label>

      <button type="submit" className="rounded bg-gray-900 px-3 py-1 text-white">
        Filtrar
      </button>
      <Link href="/admin" className="py-1 text-gray-600 hover:underline">
        Quitar filtros
      </Link>
    </form>
  );
}
