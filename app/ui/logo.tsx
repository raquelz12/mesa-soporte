// Marca de la mesa de soporte: un ticket con su muesca.
export function LogoMark() {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white" aria-hidden="true">
      <svg viewBox="0 0 24 24" className="size-6" fill="currentColor">
        <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5V10a2 2 0 0 0 0 4v3.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5V14a2 2 0 0 0 0-4z" />
        <path d="M9 9.75h6M9 14.25h3.5" stroke="var(--color-primary)" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </span>
  );
}
