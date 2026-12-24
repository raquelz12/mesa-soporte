import type { ReactNode } from "react";

// Iconos de la interfaz, todos con el mismo trazo. Decorativos: el texto va siempre al lado.
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const InboxIcon = () => (
  <Icon>
    <path d="M3 11.5 5 4.5h10l2 7v4H3zM3 11.5h4l1 2h4l1-2h4" />
  </Icon>
);

export const TargetIcon = () => (
  <Icon>
    <circle cx="10" cy="10" r="7" />
    <path d="m7 10.2 2.1 2.1L13.2 8" />
  </Icon>
);

export const PeopleIcon = () => (
  <Icon>
    <circle cx="7.5" cy="7" r="2.75" />
    <path d="M2.5 16c.4-2.8 2.3-4.5 5-4.5s4.6 1.7 5 4.5M13 4.6a2.5 2.5 0 0 1 0 4.8M15 12c1.5.7 2.3 2.1 2.5 4" />
  </Icon>
);

export const BoardIcon = () => (
  <Icon>
    <rect x="3" y="3.5" width="3.8" height="13" rx="1.2" />
    <rect x="8.1" y="3.5" width="3.8" height="8" rx="1.2" />
    <rect x="13.2" y="3.5" width="3.8" height="10.5" rx="1.2" />
  </Icon>
);

export const ExitIcon = () => (
  <Icon>
    <path d="M8 3.5H4.5v13H8M12.5 6.5 16 10l-3.5 3.5M16 10H8" />
  </Icon>
);

export const PlusIcon = () => (
  <Icon>
    <path d="M10 4.5v11M4.5 10h11" />
  </Icon>
);

export const CloseIcon = () => (
  <Icon>
    <path d="m5.5 5.5 9 9M14.5 5.5l-9 9" />
  </Icon>
);

export const ArrowIcon = () => (
  <Icon>
    <path d="M4.5 10h11M11 5.5l4.5 4.5-4.5 4.5" />
  </Icon>
);
