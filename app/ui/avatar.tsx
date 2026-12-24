// Iniciales de una persona. Decorativo: el nombre completo va siempre al lado.
export function Avatar({ name, className = "bg-surface text-ink" }: { name: string; className?: string }) {
  const words = name.trim().split(/\s+/);
  const initials = [words[0], words.length > 1 ? words.at(-1) : ""].map((w) => w?.charAt(0) ?? "").join("");

  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold uppercase ${className}`}
    >
      {initials}
    </span>
  );
}
