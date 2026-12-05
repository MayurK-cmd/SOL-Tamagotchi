import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { Pet } from './models/Pet.js';

// WebSocket push (GAME_LOGIC section 4). Auth: same JWT cookie as HTTP, on upgrade.
// Client messages: {type:'sub', petId}, {type:'unsub', petId}, {type:'ping'}.

let wss = null;
const byPet = new Map(); // petId -> Set<ws>

function send(ws, obj) {
  if (ws.readyState === 1) ws.send(JSON.stringify(obj));
}

export function attachWs(server) {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    // token from cookie (same-origin via vite proxy, so cookies ride along)
    const cookie = req.headers.cookie || '';
    const m = /(?:^|;\s*)token=([^;]+)/.exec(cookie);
    let wallet = null;
    if (m) {
      try {
        wallet = jwt.verify(decodeURIComponent(m[1]), config.jwtSecret).wallet;
      } catch {
        // fall through: unauthenticated socket can only ping
      }
    }
    ws._wallet = wallet;
    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (msg.type === 'ping') return send(ws, { type: 'pong' });
      if (msg.type === 'sub' && msg.petId && wallet) {
        Pet.findById(msg.petId).then(pet => {
          if (!pet || pet.owner !== wallet) return send(ws, { type: 'error', code: 'not_your_pet' });
          ws._petId = msg.petId;
          if (!byPet.has(msg.petId)) byPet.set(msg.petId, new Set());
          byPet.get(msg.petId).add(ws);
          send(ws, { type: 'sub_ok', petId: msg.petId });
        }).catch(() => send(ws, { type: 'error', code: 'pet_lookup_failed' }));
      }
      if (msg.type === 'unsub' && ws._petId) {
        const set = byPet.get(ws._petId);
        if (set) set.delete(ws);
        ws._petId = null;
      }
    });
    ws.on('close', () => {
      for (const set of byPet.values()) set.delete(ws);
    });
  });
  return wss;
}

// Push one pet's live state to everyone watching it.
export function broadcastPet(petId, payload) {
  const set = byPet.get(String(petId));
  if (!set) return;
  for (const ws of set) send(ws, payload);
}

export function watcherCount(petId) {
  return byPet.get(String(petId))?.size || 0;
}
