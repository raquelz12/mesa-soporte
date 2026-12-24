// Barra de proporción. Decorativa: la cifra va siempre escrita al lado.
export function ProgressBar({
  value,
  max,
  track = "bg-line",
  fill = "bg-primary",
}: {
  value: number;
  max: number;
  track?: string;
  fill?: string;
}) {
  const percent = max === 0 ? 0 : (value / max) * 100;
  return (
    <span aria-hidden="true" className={`block h-1.5 w-full overflow-hidden rounded-full ${track}`}>
      <span className={`block h-full rounded-full ${fill}`} style={{ width: `${percent}%` }} />
    </span>
  );
}
