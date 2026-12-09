import { useState } from 'react';
import { api } from '../lib/api.js';

// DemoPanel – visible only when DEMO_MODE=true on the server.
// Gives judges a pre-aged Adult pet, 60x speed, and a forced rug button.
export default function DemoPanel({ onDemoPet }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function run(action) {
    setBusy(true);
    setMsg('');
    try {
      if (action === 'pet') {
        const { pet } = await api.post('/api/demo/pet', {});
        setMsg('Adult demo pet created!');
        onDemoPet?.(pet);
      } else if (action === 'rug') {
        const data = await api.post('/api/demo/rug', {});
        setMsg(data.message || 'Rug triggered!');
      }
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="demo-panel" role="complementary" aria-label="Demo controls">
      <span className="demo-panel__badge pixel-font">DEMO</span>
      <div className="demo-panel__actions">
        <button
          className="btn btn--small"
          disabled={busy}
          onClick={() => run('pet')}
          title="Create a pre-aged Adult pet with 3 tokens already assigned"
        >
          {busy ? '…' : '🥚 Instant Adult'}
        </button>
        <button
          className="btn btn--small btn--danger"
          disabled={busy}
          onClick={() => run('rug')}
          title="Crash the CORE token to trigger the death screen"
        >
          {busy ? '…' : '💀 Simulate Rug'}
        </button>
      </div>
      {msg && <p className="demo-panel__msg">{msg}</p>}
    </div>
  );
}
