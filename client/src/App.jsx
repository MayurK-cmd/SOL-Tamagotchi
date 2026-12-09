import { useEffect, useRef } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useSession } from './hooks/useSession.js';
import Nav from './components/Nav.jsx';
import LoadingHabitat from './components/LoadingHabitat.jsx';
import SignIn from './pages/SignIn.jsx';
import Home from './pages/Home.jsx';
import HatchPet from './pages/HatchPet.jsx';
import PetPage from './pages/PetPage.jsx';
import DuelLobby from './pages/DuelLobby.jsx';
import DuelBattle from './pages/DuelBattle.jsx';

export default function App() {
  const { me, loading, reload, logout } = useSession();
  const { connected, connecting, publicKey } = useWallet();
  const wasConnected = useRef(false);
  const loggingOut = useRef(false);

  // The wallet is the identity: the session must always belong to the connected wallet.
  useEffect(() => {
    const dropped = wasConnected.current && !connected;
    wasConnected.current = connected;
    if (loading || !me || loggingOut.current) return;

    const end = () => {
      loggingOut.current = true;
      logout().finally(() => { loggingOut.current = false; });
    };

    // Switched to a different wallet: end the old session; SignIn then signs in the new one.
    // The server stores wallets lowercased, so compare case-insensitively.
    if (connected && publicKey && publicKey.toBase58().toLowerCase() !== String(me.wallet).toLowerCase()) { end(); return; }

    if (!connected && !connecting) {
      // Explicit disconnect: leave right away. Otherwise (page load with a leftover
      // cookie) give wallet autoConnect a moment before treating it as signed out.
      if (dropped) { end(); return; }
      const t = setTimeout(end, 1500);
      return () => clearTimeout(t);
    }
  }, [connected, connecting, publicKey, me, loading, logout]);

  if (loading) return <div className="app-shell"><LoadingHabitat /></div>;

  return (
    <div className="app-shell">
      <Nav me={me} reload={reload} />
      <main className="page">
        <Routes>
          <Route path="/" element={me ? <Home me={me} reload={reload} /> : <SignIn reload={reload} />} />
          <Route path="/hatch" element={me ? <HatchPet reload={reload} /> : <Navigate to="/" />} />
          <Route path="/pet/:id" element={me ? <PetPage /> : <Navigate to="/" />} />
          <Route path="/duel" element={me ? <DuelLobby /> : <Navigate to="/" />} />
          <Route path="/duel/:id" element={me ? <DuelBattle /> : <Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  );
}
