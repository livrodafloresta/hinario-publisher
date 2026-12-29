/**
 * Lightweight loading indicator (no extra deps).
 */
export default function Spinner({
  className = "",
  onAccent = false,
  label = "Loading",
}: {
  className?: string;
  onAccent?: boolean;
  label?: string;
}) {
  return (
    <span
      className={
        "hp-spinner" +
        (onAccent ? " hp-spinner--on-accent" : "") +
        (className ? ` ${className}` : "")
      }
      role="status"
      aria-label={label}
    >
      <span className="hp-spinner__ring" aria-hidden />
    </span>
  );
}
