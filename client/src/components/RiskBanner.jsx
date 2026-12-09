// RiskBanner – shown on the pet screen when a token is at risk of rugging.
// Amber on near-black, matches existing warning colour scheme.
export default function RiskBanner({ warnings }) {
  if (!warnings || warnings.length === 0) return null;
  return (
    <div className="risk-banner" role="alert" aria-live="assertive">
      <span className="risk-banner__icon" aria-hidden="true">⚠️</span>
      <div>
        {warnings.map((w, i) => (
          <p key={i} className="risk-banner__line">
            <strong>{w.symbol}</strong> is down {w.dropPct}%
            {w.reason === 'liquidity' ? ' (liquidity almost gone)' : ' in 24h'} — your pet is at risk of dying.
          </p>
        ))}
        <p className="risk-banner__hint">Care for your pet now to keep it healthy.</p>
      </div>
    </div>
  );
}
