import { Routes, Route, Navigate } from 'react-router-dom';
import { useSession } from './hooks/useSession.js';
import Nav from './components/Nav.jsx';
import SignIn from './pages/SignIn.jsx';
import Home from './pages/Home.jsx';
import HatchPet from './pages/HatchPet.jsx';
import PetPage from './pages/PetPage.jsx';

export default function App() {
  const { me, loading, reload } = useSession();
  if (loading) return <main style={{ padding: 24 }}>Loading…</main>;

  return (
    <>
      <Nav me={me} reload={reload} />
      <Routes>
        <Route path="/" element={me ? <Home me={me} reload={reload} /> : <SignIn reload={reload} />} />
        <Route path="/hatch" element={me ? <HatchPet reload={reload} /> : <Navigate to="/" />} />
        <Route path="/pet/:id" element={me ? <PetPage /> : <Navigate to="/" />} />
      </Routes>
    </>
  );
}
