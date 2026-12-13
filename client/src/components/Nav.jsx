import { Link } from 'react-router-dom';
import MusicToggle from './MusicToggle.jsx';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import '@solana/wallet-adapter-react-ui/styles.css';

export default function Nav({ me }) {
  return (
    <header className="app-header">
      <Link to="/" className="brand" aria-label="Token Tots home">
        <img className="brand__logo" src={`${import.meta.env.BASE_URL}logo.png`} alt="" width="40" height="40" />
        <span>Token Tots</span>
      </Link>
      <div className="header-actions">
        {me && <a href="/duel" className="btn btn--small" style={{ marginRight: 4 }}>⚔️ Duel</a>}
        <MusicToggle me={me} />
        <WalletMultiButton />
      </div>
    </header>
  );
}
