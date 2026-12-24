"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/roles";
import { BoardIcon, InboxIcon, PeopleIcon, TargetIcon } from "./icons";

const LINKS = {
  admin: [
    { href: "/admin", label: "Tickets", Icon: InboxIcon },
    { href: "/admin/aciertos", label: "Aciertos del modelo", Icon: TargetIcon },
    { href: "/admin/responsables", label: "Responsables", Icon: PeopleIcon },
  ],
  owner: [{ href: "/kanban", label: "Mi tablero", Icon: BoardIcon }],
} as const;

// Páginas de cada rol. El detalle de un ticket cuenta como parte de la primera.
export function Nav({ role }: { role: Role }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Principal" className="flex gap-1 max-lg:-mx-1 max-lg:overflow-x-auto max-lg:p-1 lg:flex-col">
      {LINKS[role].map(({ href, label, Icon }, i) => {
        const active = pathname === href || (i === 0 && pathname.startsWith("/tickets/"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-white ${
              active ? "bg-white text-ink" : "text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
