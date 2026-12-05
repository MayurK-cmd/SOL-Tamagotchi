// LCD-style segmented meter. Value is always shown as text too, so state is never colour-only.
const CELLS = 10;

export default function StatBar({ label, value, variant = 'health', valueText }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const on = Math.round((pct / 100) * CELLS);
  const text = valueText ?? `${Math.round(pct)}%`;
  return (
    <div className="lcd__row">
      <span className="lcd__label">{label}</span>
      <div
        className={`stat-meter stat-meter--${variant}`}
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        aria-valuetext={text}
      >
        {Array.from({ length: CELLS }, (_, i) => (
          <span key={i} className={`stat-meter__cell${i < on ? ' stat-meter__cell--on' : ''}`} />
        ))}
      </div>
      <span className="lcd__value">{text}</span>
    </div>
  );
}
