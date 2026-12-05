import { useState } from 'react';

// Token logo with a pixel-letter fallback when there is no logo or it fails to load.
export default function TokenLogo({ src, symbol, size = 28 }) {
  const [failed, setFailed] = useState(false);
  const letter = (symbol || '?').trim().charAt(0).toUpperCase() || '?';
  if (!src || failed) {
    return <span className="token-logo token-logo--fallback" style={{ width: size, height: size }} aria-hidden="true">{letter}</span>;
  }
  return (
    <img
      className="token-logo"
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
